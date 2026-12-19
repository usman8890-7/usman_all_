from fastapi import APIRouter, Depends, status, Request
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_user, get_current_org_membership, OrgRoleChecker
from app.models.models import User, OrganizationMember
from app.schemas.organization import OrganizationCreate, OrganizationUpdate, OrganizationResponse, OrganizationMemberResponse, InvitationCreate, InvitationResponse
from app.services.organization_service import organization_service

router = APIRouter(prefix="/organizations", tags=["Organizations"])

@router.post("/", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return organization_service.create_organization(db, obj_in=payload, owner_id=current_user.id)

@router.get("/", response_model=List[OrganizationResponse])
def list_organizations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return organization_service.list_user_organizations(db, user_id=current_user.id)

@router.get("/{org_id}", response_model=OrganizationResponse)
def get_organization(
    org_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify access
    organization_service.get_member(db, organization_id=org_id, user_id=current_user.id)
    return organization_service.get_organization(db, organization_id=org_id)

@router.put("/{org_id}", response_model=OrganizationResponse)
def update_organization(
    org_id: UUID,
    payload: OrganizationUpdate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return organization_service.update_organization(db, organization_id=org_id, obj_in=payload)

@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_organization(
    org_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner"])),
    db: Session = Depends(get_db)
):
    organization_service.remove_organization(db, organization_id=org_id)
    return None

# Members & Invitation routing
@router.get("/{org_id}/members", response_model=List[OrganizationMemberResponse])
def list_organization_members(
    org_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify access
    organization_service.get_member(db, organization_id=org_id, user_id=current_user.id)
    from app.repositories.organization_repository import organization_member_repository
    return organization_member_repository.get_members(db, organization_id=org_id)

@router.post("/{org_id}/invitations", response_model=InvitationResponse, status_code=status.HTTP_201_CREATED)
def invite_member(
    org_id: UUID,
    payload: InvitationCreate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return organization_service.invite_member(
        db,
        organization_id=org_id,
        invited_by_id=membership.user_id,
        obj_in=payload
    )
