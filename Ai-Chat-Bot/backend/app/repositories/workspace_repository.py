from typing import Optional, List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import Workspace

class WorkspaceRepository(BaseRepository[Workspace]):
    def __init__(self):
        super().__init__(Workspace)

    def get_by_org_and_name(self, db: Session, organization_id: str, name: str) -> Optional[Workspace]:
        return db.query(Workspace).filter(
            Workspace.organization_id == organization_id,
            Workspace.name == name
        ).first()

    def get_by_org(self, db: Session, organization_id: str) -> List[Workspace]:
        return db.query(Workspace).filter(Workspace.organization_id == organization_id).all()

workspace_repository = WorkspaceRepository()
