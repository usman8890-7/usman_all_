from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import or_
from uuid import UUID
from app.repositories.base import BaseRepository
from app.models.models import (
    KnowledgeArticle, KnowledgeCategory, KnowledgeTag,
    KnowledgeCollection, KnowledgeVersion
)


def _to_uuid(val):
    if not val:
        return val
    if isinstance(val, UUID):
        return val
    try:
        return UUID(str(val))
    except ValueError:
        return val


class KnowledgeArticleRepository(BaseRepository[KnowledgeArticle]):
    def __init__(self):
        super().__init__(KnowledgeArticle)

    def get_by_org(
        self,
        db: Session,
        organization_id,
        *,
        status: Optional[str] = None,
        category_id = None,
        author_id = None,
        language: Optional[str] = None,
        query: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
        sort_by: str = "created_at",
        sort_desc: bool = True
    ) -> List[KnowledgeArticle]:
        org_id = _to_uuid(organization_id)
        q = db.query(KnowledgeArticle).filter(KnowledgeArticle.organization_id == org_id)
        if status:
            q = q.filter(KnowledgeArticle.status == status)
        if category_id:
            cat_id = _to_uuid(category_id)
            q = q.filter(KnowledgeArticle.category_id == cat_id)
        if author_id:
            auth_id = _to_uuid(author_id)
            q = q.filter(KnowledgeArticle.author_id == auth_id)
        if language:
            q = q.filter(KnowledgeArticle.language == language)
        if query:
            search = f"%{query}%"
            q = q.filter(or_(
                KnowledgeArticle.title.ilike(search),
                KnowledgeArticle.content.ilike(search),
                KnowledgeArticle.keywords.ilike(search)
            ))
        sort_attr = getattr(KnowledgeArticle, sort_by, KnowledgeArticle.created_at)
        q = q.order_by(sort_attr.desc() if sort_desc else sort_attr.asc())
        return q.offset(skip).limit(limit).all()

    def count_by_org(self, db: Session, organization_id, *, status: Optional[str] = None) -> int:
        org_id = _to_uuid(organization_id)
        q = db.query(KnowledgeArticle).filter(KnowledgeArticle.organization_id == org_id)
        if status:
            q = q.filter(KnowledgeArticle.status == status)
        return q.count()


class KnowledgeCategoryRepository(BaseRepository[KnowledgeCategory]):
    def __init__(self):
        super().__init__(KnowledgeCategory)

    def get_by_org(self, db: Session, organization_id) -> List[KnowledgeCategory]:
        org_id = _to_uuid(organization_id)
        return db.query(KnowledgeCategory).filter(KnowledgeCategory.organization_id == org_id).all()

    def get_root_categories(self, db: Session, organization_id) -> List[KnowledgeCategory]:
        org_id = _to_uuid(organization_id)
        return db.query(KnowledgeCategory).filter(
            KnowledgeCategory.organization_id == org_id,
            KnowledgeCategory.parent_id == None
        ).all()


class KnowledgeTagRepository(BaseRepository[KnowledgeTag]):
    def __init__(self):
        super().__init__(KnowledgeTag)

    def get_by_org(self, db: Session, organization_id) -> List[KnowledgeTag]:
        org_id = _to_uuid(organization_id)
        return db.query(KnowledgeTag).filter(KnowledgeTag.organization_id == org_id).all()

    def get_by_name(self, db: Session, organization_id, name: str) -> Optional[KnowledgeTag]:
        org_id = _to_uuid(organization_id)
        return db.query(KnowledgeTag).filter(
            KnowledgeTag.organization_id == org_id,
            KnowledgeTag.name == name
        ).first()


class KnowledgeCollectionRepository(BaseRepository[KnowledgeCollection]):
    def __init__(self):
        super().__init__(KnowledgeCollection)

    def get_by_org(self, db: Session, organization_id) -> List[KnowledgeCollection]:
        org_id = _to_uuid(organization_id)
        return db.query(KnowledgeCollection).filter(KnowledgeCollection.organization_id == org_id).all()


class KnowledgeVersionRepository(BaseRepository[KnowledgeVersion]):
    def __init__(self):
        super().__init__(KnowledgeVersion)

    def get_by_article(self, db: Session, article_id) -> List[KnowledgeVersion]:
        art_id = _to_uuid(article_id)
        return db.query(KnowledgeVersion).filter(
            KnowledgeVersion.article_id == art_id
        ).order_by(KnowledgeVersion.version_number.desc()).all()



knowledge_article_repository = KnowledgeArticleRepository()
knowledge_category_repository = KnowledgeCategoryRepository()
knowledge_tag_repository = KnowledgeTagRepository()
knowledge_collection_repository = KnowledgeCollectionRepository()
knowledge_version_repository = KnowledgeVersionRepository()
