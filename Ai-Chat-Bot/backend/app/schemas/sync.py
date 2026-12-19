from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, Dict, Any

class CrawlerBase(BaseModel):
    name: str
    root_url: str
    depth_limit: int = 3
    page_limit: int = 100
    schedule: Optional[str] = None
    workspace_id: Optional[UUID] = None

class CrawlerCreate(CrawlerBase):
    pass

class CrawlerUpdate(BaseModel):
    name: Optional[str] = None
    root_url: Optional[str] = None
    depth_limit: Optional[int] = None
    page_limit: Optional[int] = None
    schedule: Optional[str] = None
    status: Optional[str] = None

class CrawlerResponse(CrawlerBase):
    id: UUID
    organization_id: UUID
    status: str
    last_run: Optional[datetime] = None
    next_run: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ConnectorBase(BaseModel):
    name: str
    type: str  # website, local_folder, REST_api, rss_feed
    config: Dict[str, Any] = Field(default_factory=dict)
    schedule: Optional[str] = None
    workspace_id: Optional[UUID] = None

class ConnectorCreate(ConnectorBase):
    pass

class ConnectorUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    config: Optional[Dict[str, Any]] = None
    schedule: Optional[str] = None
    status: Optional[str] = None

class ConnectorResponse(ConnectorBase):
    id: UUID
    organization_id: UUID
    status: str
    last_run: Optional[datetime] = None
    next_run: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SyncJobResponse(BaseModel):
    id: UUID
    crawler_id: Optional[UUID] = None
    connector_id: Optional[UUID] = None
    organization_id: UUID
    status: str
    pages_crawled: int
    pages_added: int
    pages_updated: int
    pages_deleted: int
    error_message: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True
