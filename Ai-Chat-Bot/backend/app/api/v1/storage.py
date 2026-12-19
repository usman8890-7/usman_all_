from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.storage import storage_backend
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.storage import StorageUsageResponse
from app.repositories.document_repository import document_repository
from app.repositories.billing_repository import subscription_repository

router = APIRouter(prefix="/storage", tags=["Storage"])

@router.get("/", response_model=StorageUsageResponse)
def get_storage_usage(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    org_id = membership.organization_id
    org_id_str = str(org_id)
    total_bytes = storage_backend.get_org_usage_bytes(org_id_str)
    doc_count = document_repository.count_by_org(db, org_id)

    # Get plan limit
    sub = subscription_repository.get_by_org(db, org_id)
    limit_mb = sub.plan.limit_storage_mb if sub and sub.plan else 100

    total_mb = round(total_bytes / (1024 * 1024), 2)
    usage_pct = min(100.0, (total_mb / limit_mb) * 100) if limit_mb > 0 else 0

    return StorageUsageResponse(
        organization_id=org_id_str,
        total_bytes=total_bytes,
        total_mb=total_mb,
        document_count=doc_count,
        limit_mb=limit_mb,
        usage_percentage=round(usage_pct, 2)
    )
