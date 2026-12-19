from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List
from app.schemas.user import UserResponse

class WorkspaceCreate(BaseModel):
    name: str
    description: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None

class WorkspaceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None

class WorkspaceResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: str
    description: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    members: List[UserResponse] = []

    model_config = ConfigDict(from_attributes=True)
