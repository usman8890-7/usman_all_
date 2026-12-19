from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.document import UploadResponse
from app.repositories.document_repository import upload_repository

router = APIRouter(prefix="/uploads", tags=["Uploads"])

@router.get("/", response_model=List[UploadResponse])
def list_uploads(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return upload_repository.get_by_org(db, membership.organization_id)
