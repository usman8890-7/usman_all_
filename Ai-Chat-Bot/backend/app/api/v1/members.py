from fastapi import APIRouter, Depends, status, Query, HTTPException
from sqlalchemy.orm import Session
from uuid import UUID
from app.core.database import get_db
from app.dependencies.auth import get_current_user, get_current_org_membership, OrgRoleChecker
from app.models.models import OrganizationMember, User
from app.schemas.organization import OrganizationMemberResponse, OrganizationResponse
from app.services.organization_service import organization_service

router = APIRouter(prefix="/members", tags=["Members"])

@router.post("/accept", response_model=OrganizationMemberResponse)
def accept_invitation(
    token: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return organization_service.accept_invitation(db, token=token, user_id=current_user.id)

@router.put("/{user_id}/role", response_model=OrganizationMemberResponse)
def change_member_role(
    user_id: UUID,
    role_name: str = Query(..., description="owner, admin, manager, agent, member"),
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    member = organization_service.get_member(db, organization_id=membership.organization_id, user_id=user_id)
    if member.role_name == "owner":
        raise HTTPException(status_code=400, detail="Cannot modify the role of the owner directly")
    member.role_name = role_name
    db.commit()
    db.refresh(member)
    return member

@router.put("/{user_id}/suspend", response_model=OrganizationMemberResponse)
def suspend_member(
    user_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return organization_service.suspend_member(db, organization_id=membership.organization_id, user_id=user_id)

@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(
    user_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    organization_service.remove_member(db, organization_id=membership.organization_id, user_id=user_id)
    return None

@router.post("/transfer-ownership", response_model=OrganizationResponse)
def transfer_ownership(
    new_owner_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner"])),
    db: Session = Depends(get_db)
):
    return organization_service.transfer_ownership(
        db,
        organization_id=membership.organization_id,
        current_owner_id=membership.user_id,
        new_owner_id=new_owner_id
    )
