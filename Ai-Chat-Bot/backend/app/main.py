from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import app.api.v1.system as system_module

from app.core.config import settings
from app.core.logging import setup_logging
from app.core.database import engine, Base, SessionLocal
from app.database.seeder import seed_db

from app.middleware.logging import RequestLoggingMiddleware
from app.middleware.telemetry import TelemetryMiddleware
from app.utils.exceptions import (
    global_exception_handler,
    http_exception_handler,
    validation_exception_handler,
)

from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.roles import router as roles_router
from app.api.v1.permissions import router as permissions_router
from app.api.v1.system import router as system_router
from app.api.v1.organizations import router as organizations_router
from app.api.v1.workspaces import router as workspaces_router
from app.api.v1.customers import router as customers_router
from app.api.v1.members import router as members_router
from app.api.v1.plans import router as plans_router
from app.api.v1.subscriptions import router as subscriptions_router
from app.api.v1.invoices import router as invoices_router
from app.api.v1.settings import router as settings_router
from app.api.v1.api_keys import router as api_keys_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.knowledge import router as knowledge_router
from app.api.v1.documents import router as documents_router
from app.api.v1.categories import router as categories_router
from app.api.v1.tags import router as tags_router
from app.api.v1.collections import router as collections_router
from app.api.v1.uploads import router as uploads_router
from app.api.v1.search import router as search_router
from app.api.v1.storage import router as storage_router
from app.api.v1.chat import router as chat_router
from app.api.v1.chat_ws import router as chat_ws_router
from app.api.v1.prompts import router as prompts_router
from app.api.v1.models import router as models_router
from app.api.v1.websocket import router as websocket_router
from app.api.v1.memory import router as memory_router
from app.api.v1.rag import router as rag_router
from app.api.v1.crawlers import router as crawlers_router
from app.api.v1.connectors import router as connectors_router
from app.api.v1.jobs import router as jobs_router
from app.api.v1.agents import router as agents_router
from app.api.v1.omnichannel import router as omnichannel_router

# Setup logger
setup_logging()

# Auto-create tables on startup
Base.metadata.create_all(bind=engine)

# Seed database
db = SessionLocal()
try:
    seed_db(db)
finally:
    db.close()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Enterprise AI Chatbot Platform Backend Service",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Register custom exception handlers
app.add_exception_handler(Exception, global_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/Response Logging & Telemetry middlewares
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(TelemetryMiddleware)

@app.middleware("http")
async def maintenance_mode_middleware(request: Request, call_next):
    exempt_paths = [
        "/api/v1/health",
        "/api/v1/admin/maintenance",
        "/docs",
        "/redoc",
        "/openapi.json"
    ]
    path = request.url.path
    if getattr(system_module, "MAINTENANCE_MODE", False) and not any(p in path for p in exempt_paths) and path != "/":
        return JSONResponse(
            status_code=503,
            content={
                "status": "maintenance",
                "message": "System is currently undergoing scheduled maintenance. Please try again later."
            }
        )
    return await call_next(request)

# Mounting API routers
api_prefix = "/api/v1"
app.include_router(auth_router, prefix=api_prefix)
app.include_router(users_router, prefix=api_prefix)
app.include_router(roles_router, prefix=api_prefix)
app.include_router(permissions_router, prefix=api_prefix)
app.include_router(system_router, prefix=api_prefix)
app.include_router(organizations_router, prefix=api_prefix)
app.include_router(workspaces_router, prefix=api_prefix)
app.include_router(customers_router, prefix=api_prefix)
app.include_router(members_router, prefix=api_prefix)
app.include_router(plans_router, prefix=api_prefix)
app.include_router(subscriptions_router, prefix=api_prefix)
app.include_router(invoices_router, prefix=api_prefix)
app.include_router(settings_router, prefix=api_prefix)
app.include_router(api_keys_router, prefix=api_prefix)
app.include_router(dashboard_router, prefix=api_prefix)
app.include_router(knowledge_router, prefix=api_prefix)
app.include_router(documents_router, prefix=api_prefix)
app.include_router(categories_router, prefix=api_prefix)
app.include_router(tags_router, prefix=api_prefix)
app.include_router(collections_router, prefix=api_prefix)
app.include_router(uploads_router, prefix=api_prefix)
app.include_router(search_router, prefix=api_prefix)
app.include_router(storage_router, prefix=api_prefix)
app.include_router(chat_router, prefix=f"{api_prefix}/chat")
app.include_router(chat_ws_router, prefix=f"{api_prefix}/chat")
app.include_router(prompts_router, prefix=f"{api_prefix}/prompts")
app.include_router(models_router, prefix=f"{api_prefix}/models")
app.include_router(websocket_router)
app.include_router(memory_router, prefix=api_prefix)
app.include_router(rag_router, prefix=api_prefix)
app.include_router(crawlers_router, prefix=api_prefix)
app.include_router(connectors_router, prefix=api_prefix)
app.include_router(jobs_router, prefix=api_prefix)
app.include_router(agents_router, prefix=api_prefix)
app.include_router(omnichannel_router, prefix=api_prefix)

@app.on_event("startup")
def startup_event():
    from app.services.scheduler.scheduler_service import scheduler_service
    scheduler_service.start()

@app.on_event("shutdown")
def shutdown_event():
    from app.services.scheduler.scheduler_service import scheduler_service
    scheduler_service.stop()

@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    from fastapi.responses import Response
    return Response(content=b"", media_type="image/x-icon")

@app.get("/")
def read_root():
    return {
        "message": f"Welcome to the {settings.PROJECT_NAME} API",
        "documentation": "/docs"
    }
