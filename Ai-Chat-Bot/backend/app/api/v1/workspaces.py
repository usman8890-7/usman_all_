from fastapi import APIRouter, Depends, status, Header
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership, OrgRoleChecker
from app.models.models import OrganizationMember
from app.schemas.workspace import WorkspaceCreate, WorkspaceUpdate, WorkspaceResponse
from app.services.workspace_service import workspace_service

router = APIRouter(prefix="/workspaces", tags=["Workspaces"])

@router.post("/", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
def create_workspace(
    payload: WorkspaceCreate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return workspace_service.create_workspace(db, organization_id=membership.organization_id, obj_in=payload)

@router.get("/", response_model=List[WorkspaceResponse])
def list_workspaces(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return workspace_service.list_workspaces(db, organization_id=membership.organization_id)

@router.get("/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(
    workspace_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return workspace_service.get_workspace_by_org(db, organization_id=membership.organization_id, workspace_id=workspace_id)

@router.put("/{workspace_id}", response_model=WorkspaceResponse)
def update_workspace(
    workspace_id: UUID,
    payload: WorkspaceUpdate,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    # Verify workspace belongs to organization
    workspace_service.get_workspace_by_org(db, organization_id=membership.organization_id, workspace_id=workspace_id)
    return workspace_service.update_workspace(db, workspace_id=workspace_id, obj_in=payload)

@router.delete("/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workspace(
    workspace_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    # Verify workspace belongs to organization
    workspace_service.get_workspace_by_org(db, organization_id=membership.organization_id, workspace_id=workspace_id)
    workspace_service.delete_workspace(db, workspace_id=workspace_id)
    return None

# Workspace members
@router.post("/{workspace_id}/members", response_model=WorkspaceResponse)
def add_workspace_member(
    workspace_id: UUID,
    user_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    workspace_service.get_workspace_by_org(db, organization_id=membership.organization_id, workspace_id=workspace_id)
    return workspace_service.add_workspace_member(db, workspace_id=workspace_id, user_id=user_id)

@router.delete("/{workspace_id}/members/{user_id}", response_model=WorkspaceResponse)
def remove_workspace_member(
    workspace_id: UUID,
    user_id: UUID,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    workspace_service.get_workspace_by_org(db, organization_id=membership.organization_id, workspace_id=workspace_id)
    return workspace_service.remove_workspace_member(db, workspace_id=workspace_id, user_id=user_id)
