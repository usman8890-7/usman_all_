from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership, OrgRoleChecker
from app.models.models import OrganizationMember
from app.schemas.apikey import APIKeyCreate, APIKeyResponse, APIKeyRevealResponse
from app.services.apikey_service import apikey_service

router = APIRouter(prefix="/api-keys", tags=["API Keys"])

@router.post("/", response_model=APIKeyRevealResponse, status_code=status.HTTP_201_CREATED)
def generate_api_key(
    payload: APIKeyCreate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    created_key, plain_text_key = apikey_service.generate_api_key(
        db,
        organization_id=membership.organization_id,
        name=payload.name,
        workspace_id=payload.workspace_id,
        permissions=payload.permissions,
        expires_in_days=payload.expires_in_days
    )
    return APIKeyRevealResponse(
        key_details=created_key,
        plain_text_key=plain_text_key
    )

@router.get("/", response_model=List[APIKeyResponse])
def list_api_keys(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return apikey_service.list_api_keys(db, organization_id=membership.organization_id)

@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_api_key(
    key_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    apikey_service.revoke_api_key(db, key_id=key_id)
    return None
