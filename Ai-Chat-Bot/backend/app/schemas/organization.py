from pydantic import BaseModel, EmailStr, HttpUrl, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict, Any
from app.schemas.user import UserResponse

class OrganizationCreate(BaseModel):
    name: str
    logo: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    country: Optional[str] = None
    timezone: Optional[str] = "UTC"
    language: Optional[str] = "en"

class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    logo: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    country: Optional[str] = None
    timezone: Optional[str] = None
    language: Optional[str] = None
    theme_color: Optional[str] = None
    theme_mode: Optional[str] = None
    email_preferences: Optional[Dict[str, Any]] = None

class OrganizationResponse(BaseModel):
    id: UUID
    name: str
    logo: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    country: Optional[str] = None
    timezone: str
    language: str
    status: str
    owner_id: Optional[UUID] = None
    theme_color: str
    theme_mode: str
    email_preferences: Dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class OrganizationMemberResponse(BaseModel):
    id: UUID
    organization_id: UUID
    user_id: UUID
    role_name: str
    status: str
    created_at: datetime
    updated_at: datetime
    user: Optional[UserResponse] = None

    model_config = ConfigDict(from_attributes=True)

class InvitationCreate(BaseModel):
    email: EmailStr
    role_name: Optional[str] = "member"
    workspace_id: Optional[UUID] = None

class InvitationResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    email: EmailStr
    role_name: str
    token: str
    status: str
    invited_by_id: Optional[UUID] = None
    expires_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
