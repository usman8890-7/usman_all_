from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List


class DocumentResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    original_name: str
    stored_name: str
    title: Optional[str] = None
    description: Optional[str] = None
    file_type: str
    mime_type: Optional[str] = None
    file_size: int
    checksum: str
    page_count: int
    chunk_count: int
    language: str
    author: Optional[str] = None
    keywords: Optional[str] = None
    category_id: Optional[UUID] = None
    uploader_id: Optional[UUID] = None
    status: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

class PaginatedDocumentResponse(BaseModel):
    items: List[DocumentResponse]
    total: int
    skip: int
    limit: int

class DocumentPageResponse(BaseModel):
    id: UUID
    document_id: UUID
    page_number: int
    content: Optional[str] = None
    word_count: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class DocumentChunkResponse(BaseModel):
    id: UUID
    document_id: UUID
    chunk_index: int
    content: str
    page_number: Optional[int] = None
    section: Optional[str] = None
    heading: Optional[str] = None
    word_count: int
    char_count: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class ProcessingJobResponse(BaseModel):
    id: UUID
    document_id: UUID
    status: str
    stage: Optional[str] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class UploadResponse(BaseModel):
    id: UUID
    organization_id: UUID
    document_id: Optional[UUID] = None
    original_name: str
    file_size: int
    file_type: str
    uploader_id: Optional[UUID] = None
    status: str
    error_message: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
