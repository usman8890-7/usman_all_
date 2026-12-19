from pydantic import BaseModel, EmailStr, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List

class CustomerTagSchema(BaseModel):
    name: str

    model_config = ConfigDict(from_attributes=True)

class CustomerNoteCreate(BaseModel):
    content: str

class CustomerNoteResponse(BaseModel):
    id: UUID
    customer_id: UUID
    content: str
    created_by_id: Optional[UUID] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CustomerCreate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    company: Optional[str] = None
    source: Optional[str] = "website_chat"
    tags: Optional[List[str]] = []

class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    company: Optional[str] = None
    source: Optional[str] = None
    status: Optional[str] = None
    tags: Optional[List[str]] = None

class CustomerResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    country: Optional[str] = None
    city: Optional[str] = None
    company: Optional[str] = None
    source: str
    status: str
    last_seen: datetime
    total_chats: int
    created_at: datetime
    updated_at: datetime
    tags: List[CustomerTagSchema] = []
    notes: List[CustomerNoteResponse] = []

    model_config = ConfigDict(from_attributes=True)

class PaginatedCustomerResponse(BaseModel):
    items: List[CustomerResponse]
    total: int
    skip: int
    limit: int
