from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership, OrgRoleChecker
from app.models.models import OrganizationMember
from app.schemas.organization import OrganizationResponse, OrganizationUpdate
from app.services.organization_service import organization_service

router = APIRouter(prefix="/settings", tags=["Settings"])

@router.get("/", response_model=OrganizationResponse)
def get_settings(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return organization_service.get_organization(db, organization_id=membership.organization_id)

@router.put("/", response_model=OrganizationResponse)
def update_settings(
    payload: OrganizationUpdate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return organization_service.update_organization(db, organization_id=membership.organization_id, obj_in=payload)
