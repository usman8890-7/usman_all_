from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, SyncJob
from app.schemas.sync import SyncJobResponse

router = APIRouter(prefix="/jobs", tags=["Sync Jobs"])

@router.get("/", response_model=List[SyncJobResponse])
def list_jobs(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return db.query(SyncJob).filter(SyncJob.organization_id == membership.organization_id).order_by(SyncJob.started_at.desc()).all()

@router.get("/{job_id}", response_model=SyncJobResponse)
def get_job(
    job_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    job = db.query(SyncJob).filter(
        SyncJob.id == job_id,
        SyncJob.organization_id == membership.organization_id
    ).first()
    if not job:
        raise HTTPException(status_code=404, detail="Sync Job not found")
    return job
