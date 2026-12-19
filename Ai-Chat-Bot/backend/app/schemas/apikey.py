from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List

class APIKeyCreate(BaseModel):
    name: str
    workspace_id: Optional[UUID] = None
    permissions: Optional[List[str]] = []
    expires_in_days: Optional[int] = None # None means never expires

class APIKeyResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    name: str
    key_prefix: str
    is_active: bool
    expires_at: Optional[datetime] = None
    created_at: datetime
    last_used_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class APIKeyRevealResponse(BaseModel):
    key_details: APIKeyResponse
    plain_text_key: str
