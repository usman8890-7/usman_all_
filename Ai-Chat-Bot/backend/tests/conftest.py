import os
import sys

# Force testing configuration and in-memory SQLite before app imports
os.environ["DATABASE_URL"] = "sqlite:///test_temp.db"
os.environ["ENV"] = "testing"

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base, get_db, engine, SessionLocal as TestingSessionLocal
from app.database.seeder import seed_db
from app.main import app

@pytest.fixture(scope="session", autouse=True)
def setup_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        seed_db(db)
    finally:
        db.close()
    yield
    Base.metadata.drop_all(bind=engine)
    if os.path.exists("test_temp.db"):
        try:
            os.remove("test_temp.db")
        except Exception:
            pass

@pytest.fixture(scope="function")
def db_session():
    session = TestingSessionLocal()
    yield session
    session.close()
    
    # Drop and recreate tables to ensure isolation between test runs
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        seed_db(db)
    finally:
        db.close()

@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass
            
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()
