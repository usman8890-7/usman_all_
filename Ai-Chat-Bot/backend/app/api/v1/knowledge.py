from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional, List
from app.core.database import get_db
from app.dependencies.auth import get_current_user, get_current_org_membership
from app.models.models import OrganizationMember, User
from app.schemas.knowledge import (
    ArticleCreate, ArticleUpdate, ArticleResponse,
    PaginatedArticleResponse, VersionResponse
)
from app.services.knowledge_service import knowledge_service
from app.repositories.knowledge_repository import knowledge_article_repository

router = APIRouter(prefix="/knowledge", tags=["Knowledge Articles"])

@router.post("/", response_model=ArticleResponse, status_code=status.HTTP_201_CREATED)
def create_article(
    payload: ArticleCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.create_article(
        db, organization_id=membership.organization_id,
        author_id=membership.user_id, obj_in=payload
    )

@router.get("/", response_model=PaginatedArticleResponse)
def list_articles(
    status_filter: Optional[str] = Query(None, alias="status"),
    category_id: Optional[UUID] = None,
    language: Optional[str] = None,
    query: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    items = knowledge_article_repository.get_by_org(
        db, membership.organization_id,
        status=status_filter, category_id=category_id,
        language=language, query=query, skip=skip, limit=limit
    )
    total = knowledge_article_repository.count_by_org(db, membership.organization_id, status=status_filter)
    return PaginatedArticleResponse(items=items, total=total, skip=skip, limit=limit)

@router.get("/{article_id}", response_model=ArticleResponse)
def get_article(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    article = knowledge_service.get_article(db, article_id)
    if article.organization_id != membership.organization_id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Article not found in this organization")
    return article

@router.put("/{article_id}", response_model=ArticleResponse)
def update_article(
    article_id: UUID,
    payload: ArticleUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.update_article(db, article_id, editor_id=membership.user_id, obj_in=payload)

@router.post("/{article_id}/publish", response_model=ArticleResponse)
def publish_article(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.publish_article(db, article_id)

@router.post("/{article_id}/archive", response_model=ArticleResponse)
def archive_article(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.archive_article(db, article_id)

@router.post("/{article_id}/restore", response_model=ArticleResponse)
def restore_article(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.restore_article(db, article_id)

@router.delete("/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_article(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    knowledge_service.delete_article(db, article_id)
    return None

@router.get("/{article_id}/versions", response_model=List[VersionResponse])
def list_versions(
    article_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.get_versions(db, article_id)

@router.post("/{article_id}/versions/{version_id}/restore", response_model=ArticleResponse)
def restore_version(
    article_id: UUID,
    version_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_service.restore_version(db, article_id, version_id, editor_id=membership.user_id)
