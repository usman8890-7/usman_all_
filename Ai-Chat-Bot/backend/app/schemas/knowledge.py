from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List


# ---- Categories ----
class CategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    parent_id: Optional[UUID] = None
    color: Optional[str] = "#6366f1"
    icon: Optional[str] = "folder"

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    parent_id: Optional[UUID] = None
    color: Optional[str] = None
    icon: Optional[str] = None

class CategoryResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: str
    description: Optional[str] = None
    parent_id: Optional[UUID] = None
    color: str
    icon: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

# ---- Tags ----
class TagCreate(BaseModel):
    name: str

class TagResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

# ---- Collections ----
class CollectionCreate(BaseModel):
    name: str
    description: Optional[str] = None

class CollectionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class CollectionResponse(BaseModel):
    id: UUID
    organization_id: UUID
    name: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

# ---- Articles ----
class ArticleCreate(BaseModel):
    title: str
    content: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[UUID] = None
    workspace_id: Optional[UUID] = None
    language: Optional[str] = "en"
    keywords: Optional[str] = None
    source: Optional[str] = "manual"
    tag_names: Optional[List[str]] = []
    collection_ids: Optional[List[UUID]] = []

class ArticleUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    description: Optional[str] = None
    category_id: Optional[UUID] = None
    language: Optional[str] = None
    keywords: Optional[str] = None
    change_summary: Optional[str] = None
    tag_names: Optional[List[str]] = None
    collection_ids: Optional[List[UUID]] = None

class ArticleResponse(BaseModel):
    id: UUID
    organization_id: UUID
    workspace_id: Optional[UUID] = None
    category_id: Optional[UUID] = None
    title: str
    content: Optional[str] = None
    description: Optional[str] = None
    author_id: Optional[UUID] = None
    language: str
    keywords: Optional[str] = None
    source: Optional[str] = None
    status: str
    version: int
    created_at: datetime
    updated_at: datetime
    tags: List[TagResponse] = []
    collections: List[CollectionResponse] = []
    model_config = ConfigDict(from_attributes=True)

class PaginatedArticleResponse(BaseModel):
    items: List[ArticleResponse]
    total: int
    skip: int
    limit: int

# ---- Versions ----
class VersionResponse(BaseModel):
    id: UUID
    article_id: UUID
    version_number: int
    title: str
    content: Optional[str] = None
    editor_id: Optional[UUID] = None
    change_summary: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
