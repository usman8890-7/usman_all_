"""
Enterprise search service.
Searches across knowledge articles and documents with filters, sorting, pagination.
"""
from typing import List, Optional, Dict, Any
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import or_
from uuid import UUID
from app.models.models import KnowledgeArticle, Document, SearchHistory
from app.repositories.search_repository import search_history_repository
from app.schemas.search import SearchResultItem


class SearchService:
    def search(
        self,
        db: Session,
        organization_id: UUID,
        user_id: UUID,
        *,
        query: str,
        file_type: Optional[str] = None,
        category_id: Optional[UUID] = None,
        tag_name: Optional[str] = None,
        collection_id: Optional[UUID] = None,
        author_id: Optional[UUID] = None,
        status_filter: Optional[str] = None,
        language: Optional[str] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
        skip: int = 0,
        limit: int = 50
    ) -> tuple[List[SearchResultItem], int]:
        results = []
        search_str = f"%{query}%"

        # ---- Search Knowledge Articles ----
        aq = db.query(KnowledgeArticle).filter(
            KnowledgeArticle.organization_id == organization_id,
            or_(
                KnowledgeArticle.title.ilike(search_str),
                KnowledgeArticle.content.ilike(search_str),
                KnowledgeArticle.keywords.ilike(search_str)
            )
        )
        if category_id:
            aq = aq.filter(KnowledgeArticle.category_id == category_id)
        if author_id:
            aq = aq.filter(KnowledgeArticle.author_id == author_id)
        if status_filter:
            aq = aq.filter(KnowledgeArticle.status == status_filter)
        if language:
            aq = aq.filter(KnowledgeArticle.language == language)
        if date_from:
            aq = aq.filter(KnowledgeArticle.created_at >= date_from)
        if date_to:
            aq = aq.filter(KnowledgeArticle.created_at <= date_to)

        for article in aq.all():
            snippet = (article.content or "")[:200]
            results.append(SearchResultItem(
                id=article.id,
                item_type="article",
                title=article.title,
                snippet=snippet,
                status=article.status,
                file_type=None,
                created_at=article.created_at
            ))

        # ---- Search Documents ----
        dq = db.query(Document).filter(
            Document.organization_id == organization_id,
            or_(
                Document.original_name.ilike(search_str),
                Document.title.ilike(search_str),
                Document.keywords.ilike(search_str)
            )
        )
        if file_type:
            dq = dq.filter(Document.file_type == file_type)
        if category_id:
            dq = dq.filter(Document.category_id == category_id)
        if status_filter:
            dq = dq.filter(Document.status == status_filter)
        if language:
            dq = dq.filter(Document.language == language)
        if date_from:
            dq = dq.filter(Document.created_at >= date_from)
        if date_to:
            dq = dq.filter(Document.created_at <= date_to)

        for doc in dq.all():
            results.append(SearchResultItem(
                id=doc.id,
                item_type="document",
                title=doc.title or doc.original_name,
                snippet=f"{doc.file_type.upper()} • {doc.file_size} bytes • {doc.page_count} pages",
                status=doc.status,
                file_type=doc.file_type,
                created_at=doc.created_at
            ))

        # Sort by relevance (title match first), then by date
        results.sort(key=lambda r: r.created_at, reverse=True)
        total = len(results)
        results = results[skip:skip + limit]

        # Log search history
        filters_used: Dict[str, Any] = {}
        if file_type: filters_used["file_type"] = file_type
        if category_id: filters_used["category_id"] = str(category_id)
        if status_filter: filters_used["status"] = status_filter
        if language: filters_used["language"] = language

        history = SearchHistory(
            organization_id=organization_id,
            user_id=user_id,
            query=query,
            results_count=total,
            filters_used=filters_used if filters_used else None
        )
        search_history_repository.create(db, obj_in=history)

        return results, total

    def get_search_history(self, db: Session, user_id: UUID, *, limit: int = 20):
        return search_history_repository.get_by_user(db, user_id, limit=limit)


search_service = SearchService()
