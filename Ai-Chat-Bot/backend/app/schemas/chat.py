from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from uuid import UUID


class AISettings(BaseModel):
    temperature: float = Field(0.7, ge=0.0, le=2.0)
    top_p: float = Field(0.9, ge=0.0, le=1.0)
    top_k: int = Field(40, ge=1)
    max_tokens: int = Field(1024, ge=1)
    context_window: int = Field(2048, ge=1)
    similarity_threshold: float = Field(0.4, ge=0.0, le=1.0)
    retrieval_count: int = Field(2, ge=1)
    streaming: bool = True
    answer_only_from_trusted_knowledge: bool = True



class ChatMessageCreate(BaseModel):
    content: str
    workspace_id: Optional[UUID] = None
    settings: Optional[AISettings] = None


class MessageResponse(BaseModel):
    id: UUID
    conversation_id: UUID
    role: str
    content: str
    citations: Optional[List[Dict[str, Any]]] = None
    latency_ms: Optional[float] = None
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    estimated_cost: float
    created_at: datetime

    class Config:
        from_attributes = True


class ConversationCreate(BaseModel):
    title: Optional[str] = "New Chat"
    model: str = "qwen2.5-coder:1.5b"
    workspace_id: Optional[UUID] = None
    system_prompt: Optional[str] = None


class ConversationUpdate(BaseModel):
    title: Optional[str] = None
    is_pinned: Optional[bool] = None
    is_favorite: Optional[bool] = None
    status: Optional[str] = None  # active, archived


class ConversationResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    user_id: Optional[UUID] = None
    title: str
    model: str
    system_prompt: Optional[str] = None
    is_pinned: bool
    is_favorite: bool
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ModelDownloadRequest(BaseModel):
    model_name: str


class ModelResponse(BaseModel):
    name: str
    size_bytes: Optional[int] = None
    status: str  # downloaded, downloading, failed, not_found
    details: Optional[Dict[str, Any]] = None
