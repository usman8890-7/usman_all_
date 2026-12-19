from pydantic import BaseModel, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict, Any


class SearchQuery(BaseModel):
    query: str
    file_type: Optional[str] = None
    category_id: Optional[UUID] = None
    tag_name: Optional[str] = None
    collection_id: Optional[UUID] = None
    author_id: Optional[UUID] = None
    status: Optional[str] = None
    language: Optional[str] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    skip: int = 0
    limit: int = 50

class SearchResultItem(BaseModel):
    id: UUID
    item_type: str  # article, document
    title: str
    snippet: Optional[str] = None
    status: Optional[str] = None
    file_type: Optional[str] = None
    created_at: datetime

class SearchResponse(BaseModel):
    items: List[SearchResultItem]
    total: int
    query: str

class SearchHistoryResponse(BaseModel):
    id: UUID
    query: str
    results_count: int
    filters_used: Optional[Dict[str, Any]] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
