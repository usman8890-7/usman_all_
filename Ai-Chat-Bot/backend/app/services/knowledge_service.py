"""
Knowledge article service.
Handles: create, edit, publish, archive, restore, version tracking, tag/collection assignment.
"""
from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import (
    KnowledgeArticle, KnowledgeCategory, KnowledgeTag,
    KnowledgeCollection, KnowledgeVersion
)
from app.repositories.knowledge_repository import (
    knowledge_article_repository, knowledge_category_repository,
    knowledge_tag_repository, knowledge_collection_repository,
    knowledge_version_repository
)
from app.schemas.knowledge import ArticleCreate, ArticleUpdate


class KnowledgeService:
    # ---- Articles ----
    def create_article(self, db: Session, organization_id: UUID, author_id: UUID, *, obj_in: ArticleCreate) -> KnowledgeArticle:
        article = KnowledgeArticle(
            organization_id=organization_id,
            workspace_id=obj_in.workspace_id,
            category_id=obj_in.category_id,
            title=obj_in.title,
            content=obj_in.content,
            description=obj_in.description,
            author_id=author_id,
            language=obj_in.language or "en",
            keywords=obj_in.keywords,
            source=obj_in.source or "manual",
            status="draft",
            version=1
        )
        article = knowledge_article_repository.create(db, obj_in=article)

        # Assign tags
        if obj_in.tag_names:
            self._sync_tags(db, article, organization_id, obj_in.tag_names)

        # Assign collections
        if obj_in.collection_ids:
            self._sync_collections(db, article, obj_in.collection_ids)

        # Create initial version
        version = KnowledgeVersion(
            article_id=article.id,
            version_number=1,
            title=article.title,
            content=article.content,
            editor_id=author_id,
            change_summary="Initial creation"
        )
        knowledge_version_repository.create(db, obj_in=version)

        db.refresh(article)
        return article

    def get_article(self, db: Session, article_id: UUID) -> KnowledgeArticle:
        article = knowledge_article_repository.get(db, article_id)
        if not article:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found")
        return article

    def update_article(self, db: Session, article_id: UUID, editor_id: UUID, *, obj_in: ArticleUpdate) -> KnowledgeArticle:
        article = self.get_article(db, article_id)

        # Save version snapshot before editing
        article.version += 1
        version = KnowledgeVersion(
            article_id=article.id,
            version_number=article.version,
            title=obj_in.title or article.title,
            content=obj_in.content if obj_in.content is not None else article.content,
            editor_id=editor_id,
            change_summary=obj_in.change_summary or "Updated"
        )
        knowledge_version_repository.create(db, obj_in=version)

        # Apply updates
        update_data = obj_in.model_dump(exclude_unset=True, exclude={"tag_names", "collection_ids", "change_summary"})
        article = knowledge_article_repository.update(db, db_obj=article, obj_in=update_data)

        # Sync tags
        if obj_in.tag_names is not None:
            self._sync_tags(db, article, article.organization_id, obj_in.tag_names)

        # Sync collections
        if obj_in.collection_ids is not None:
            self._sync_collections(db, article, obj_in.collection_ids)

        db.refresh(article)
        return article

    def publish_article(self, db: Session, article_id: UUID) -> KnowledgeArticle:
        article = self.get_article(db, article_id)
        article.status = "published"
        db.commit()
        db.refresh(article)
        return article

    def archive_article(self, db: Session, article_id: UUID) -> KnowledgeArticle:
        article = self.get_article(db, article_id)
        article.status = "archived"
        db.commit()
        db.refresh(article)
        return article

    def restore_article(self, db: Session, article_id: UUID) -> KnowledgeArticle:
        article = self.get_article(db, article_id)
        article.status = "draft"
        db.commit()
        db.refresh(article)
        return article

    def delete_article(self, db: Session, article_id: UUID):
        return knowledge_article_repository.remove(db, id=article_id)

    def get_versions(self, db: Session, article_id: UUID) -> List[KnowledgeVersion]:
        return knowledge_version_repository.get_by_article(db, article_id)

    def restore_version(self, db: Session, article_id: UUID, version_id: UUID, editor_id: UUID) -> KnowledgeArticle:
        version = knowledge_version_repository.get(db, version_id)
        if not version or version.article_id != article_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found")
        article = self.get_article(db, article_id)
        article.title = version.title
        article.content = version.content
        article.version += 1
        db.commit()

        # Record restore as new version
        new_version = KnowledgeVersion(
            article_id=article.id,
            version_number=article.version,
            title=version.title,
            content=version.content,
            editor_id=editor_id,
            change_summary=f"Restored from version {version.version_number}"
        )
        knowledge_version_repository.create(db, obj_in=new_version)
        db.refresh(article)
        return article

    # ---- Tag/Collection helpers ----
    def _sync_tags(self, db: Session, article: KnowledgeArticle, organization_id, tag_names: List[str]):
        article.tags.clear()
        for name in tag_names:
            tag = knowledge_tag_repository.get_by_name(db, organization_id, name)
            if not tag:
                tag = KnowledgeTag(organization_id=organization_id, name=name)
                knowledge_tag_repository.create(db, obj_in=tag)
            article.tags.append(tag)
        db.commit()

    def _sync_collections(self, db: Session, article: KnowledgeArticle, collection_ids: List[UUID]):
        article.collections.clear()
        for cid in collection_ids:
            col = knowledge_collection_repository.get(db, cid)
            if col:
                article.collections.append(col)
        db.commit()


knowledge_service = KnowledgeService()
