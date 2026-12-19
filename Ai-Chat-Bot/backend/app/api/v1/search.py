from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from uuid import UUID
from datetime import datetime
from typing import Optional, List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.search import SearchResponse, SearchHistoryResponse
from app.services.search_service import search_service

router = APIRouter(prefix="/search", tags=["Search"])

@router.get("/", response_model=SearchResponse)
def search(
    query: str = Query(..., min_length=1),
    file_type: Optional[str] = None,
    category_id: Optional[UUID] = None,
    tag_name: Optional[str] = None,
    collection_id: Optional[UUID] = None,
    author_id: Optional[UUID] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    language: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    items, total = search_service.search(
        db, organization_id=membership.organization_id,
        user_id=membership.user_id,
        query=query, file_type=file_type,
        category_id=category_id, tag_name=tag_name,
        collection_id=collection_id, author_id=author_id,
        status_filter=status_filter, language=language,
        date_from=date_from, date_to=date_to,
        skip=skip, limit=limit
    )
    return SearchResponse(items=items, total=total, query=query)

@router.get("/history", response_model=List[SearchHistoryResponse])
def search_history(
    limit: int = Query(20, ge=1, le=100),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return search_service.get_search_history(db, membership.user_id, limit=limit)
