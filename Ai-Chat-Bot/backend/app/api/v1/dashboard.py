from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Dict, Any
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.services.dashboard_service import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/")
def get_dashboard_overview(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    return dashboard_service.get_dashboard_overview(db, organization_id=membership.organization_id)
