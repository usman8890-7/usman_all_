from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional

class PlanResponse(BaseModel):
    id: UUID
    name: str
    price: float
    currency: str
    limit_documents: int
    limit_chatbots: int
    limit_storage_mb: int
    limit_users: int
    limit_messages: int

    model_config = ConfigDict(from_attributes=True)

class BillingProfileResponse(BaseModel):
    id: UUID
    organization_id: UUID
    billing_email: Optional[str] = None
    card_brand: Optional[str] = None
    card_last4: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class SubscriptionResponse(BaseModel):
    id: UUID
    organization_id: UUID
    plan_id: UUID
    status: str
    start_date: datetime
    current_period_start: datetime
    current_period_end: datetime
    plan: Optional[PlanResponse] = None

    model_config = ConfigDict(from_attributes=True)

class InvoiceResponse(BaseModel):
    id: UUID
    organization_id: UUID
    invoice_number: str
    plan_name: str
    amount: float
    currency: str
    status: str
    due_date: datetime
    paid_date: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class UsageStatisticResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    messages_count: int
    storage_bytes: int
    documents_count: int
    api_calls_count: int
    training_jobs_count: int
    chatbots_count: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
