from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import Workspace, User, OrganizationMember
from app.repositories.workspace_repository import workspace_repository
from app.repositories.organization_repository import organization_member_repository
from app.schemas.workspace import WorkspaceCreate, WorkspaceUpdate

class WorkspaceService:
    def create_workspace(self, db: Session, organization_id: UUID, *, obj_in: WorkspaceCreate) -> Workspace:
        existing = workspace_repository.get_by_org_and_name(db, organization_id, obj_in.name)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Workspace '{obj_in.name}' already exists in this organization"
            )

        db_obj = Workspace(
            organization_id=organization_id,
            name=obj_in.name,
            description=obj_in.description,
            timezone=obj_in.timezone,
            language=obj_in.language
        )
        return workspace_repository.create(db, obj_in=db_obj)

    def get_workspace(self, db: Session, workspace_id: UUID) -> Workspace:
        ws = workspace_repository.get(db, workspace_id)
        if not ws:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace not found"
            )
        return ws

    def get_workspace_by_org(self, db: Session, organization_id: UUID, workspace_id: UUID) -> Workspace:
        ws = self.get_workspace(db, workspace_id)
        if ws.organization_id != organization_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace not found in this organization"
            )
        return ws

    def list_workspaces(self, db: Session, organization_id: UUID) -> List[Workspace]:
        return workspace_repository.get_by_org(db, organization_id)

    def update_workspace(self, db: Session, workspace_id: UUID, *, obj_in: WorkspaceUpdate) -> Workspace:
        ws = self.get_workspace(db, workspace_id)
        update_data = obj_in.model_dump(exclude_unset=True)
        return workspace_repository.update(db, db_obj=ws, obj_in=update_data)

    def delete_workspace(self, db: Session, workspace_id: UUID) -> Workspace:
        return workspace_repository.remove(db, id=workspace_id)

    # Workspace Members Management
    def add_workspace_member(self, db: Session, workspace_id: UUID, user_id: UUID) -> Workspace:
        ws = self.get_workspace(db, workspace_id)
        
        # Verify user is a member of the parent organization
        membership = organization_member_repository.get_membership(db, ws.organization_id, user_id)
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User must be a member of the organization before joining a workspace"
            )

        user = db.get(User, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )

        if user in ws.members:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is already a member of this workspace"
            )

        ws.members.append(user)
        db.commit()
        db.refresh(ws)
        return ws

    def remove_workspace_member(self, db: Session, workspace_id: UUID, user_id: UUID) -> Workspace:
        ws = self.get_workspace(db, workspace_id)
        user = db.get(User, user_id)
        if not user or user not in ws.members:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is not a member of this workspace"
            )

        ws.members.remove(user)
        db.commit()
        db.refresh(ws)
        return ws

workspace_service = WorkspaceService()
