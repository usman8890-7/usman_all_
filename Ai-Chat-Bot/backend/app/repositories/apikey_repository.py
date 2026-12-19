from typing import Optional, List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import APIKey

class APIKeyRepository(BaseRepository[APIKey]):
    def __init__(self):
        super().__init__(APIKey)

    def get_by_hash(self, db: Session, key_hash: str) -> Optional[APIKey]:
        return db.query(APIKey).filter(APIKey.key_hash == key_hash, APIKey.is_active == True).first()

    def get_by_org(self, db: Session, organization_id: str) -> List[APIKey]:
        return db.query(APIKey).filter(APIKey.organization_id == organization_id).all()

    def get_by_workspace(self, db: Session, workspace_id: str) -> List[APIKey]:
        return db.query(APIKey).filter(APIKey.workspace_id == workspace_id).all()

apikey_repository = APIKeyRepository()
