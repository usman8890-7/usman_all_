from fastapi import APIRouter, Depends, status, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, Connector
from app.schemas.sync import ConnectorCreate, ConnectorUpdate, ConnectorResponse
from app.services.scheduler.sync_pipeline import run_sync_pipeline

router = APIRouter(prefix="/connectors", tags=["Connectors"])

@router.post("/", response_model=ConnectorResponse, status_code=status.HTTP_201_CREATED)
def create_connector(
    payload: ConnectorCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    connector = Connector(
        organization_id=membership.organization_id,
        workspace_id=payload.workspace_id,
        name=payload.name,
        type=payload.type,
        config=payload.config,
        schedule=payload.schedule,
        status="inactive"
    )
    db.add(connector)
    db.commit()
    db.refresh(connector)
    return connector

@router.get("/", response_model=List[ConnectorResponse])
def list_connectors(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return db.query(Connector).filter(Connector.organization_id == membership.organization_id).all()

@router.get("/{connector_id}", response_model=ConnectorResponse)
def get_connector(
    connector_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    connector = db.query(Connector).filter(
        Connector.id == connector_id,
        Connector.organization_id == membership.organization_id
    ).first()
    if not connector:
        raise HTTPException(status_code=404, detail="Connector not found")
    return connector

@router.put("/{connector_id}", response_model=ConnectorResponse)
def update_connector(
    connector_id: UUID,
    payload: ConnectorUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    connector = db.query(Connector).filter(
        Connector.id == connector_id,
        Connector.organization_id == membership.organization_id
    ).first()
    if not connector:
        raise HTTPException(status_code=404, detail="Connector not found")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(connector, k, v)
    
    db.commit()
    db.refresh(connector)
    return connector

@router.delete("/{connector_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connector(
    connector_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    connector = db.query(Connector).filter(
        Connector.id == connector_id,
        Connector.organization_id == membership.organization_id
    ).first()
    if not connector:
        raise HTTPException(status_code=404, detail="Connector not found")
    
    db.delete(connector)
    db.commit()
    return None

async def _bg_run_connector(connector_id: UUID):
    from app.core.database import SessionLocal
    db = SessionLocal()
    try:
        await run_sync_pipeline(db, connector_id=connector_id)
    except Exception as e:
        from loguru import logger
        logger.error(f"Background manual connector sync failed: {e}")
    finally:
        db.close()

@router.post("/{connector_id}/sync", status_code=status.HTTP_202_ACCEPTED)
def trigger_connector_sync(
    connector_id: UUID,
    background_tasks: BackgroundTasks,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    connector = db.query(Connector).filter(
        Connector.id == connector_id,
        Connector.organization_id == membership.organization_id
    ).first()
    if not connector:
        raise HTTPException(status_code=404, detail="Connector not found")

    if connector.status in ["crawling", "syncing"]:
        raise HTTPException(status_code=400, detail="Connector is already running")

    from app.core.config import settings
    if settings.ENV != "testing":
        background_tasks.add_task(_bg_run_connector, connector.id)
    return {"message": "Connector sync job triggered in background"}
