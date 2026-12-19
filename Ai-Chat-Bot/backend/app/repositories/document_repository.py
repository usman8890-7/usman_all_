from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import or_
from uuid import UUID
from app.repositories.base import BaseRepository
from app.models.models import Document, DocumentPage, DocumentChunk, DocumentProcessingJob, Upload


def _to_uuid(val):
    if not val:
        return val
    if isinstance(val, UUID):
        return val
    try:
        return UUID(str(val))
    except ValueError:
        return val


class DocumentRepository(BaseRepository[Document]):
    def __init__(self):
        super().__init__(Document)

    def get_by_org(
        self,
        db: Session,
        organization_id,
        *,
        file_type: Optional[str] = None,
        status: Optional[str] = None,
        category_id = None,
        query: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
        sort_by: str = "created_at",
        sort_desc: bool = True
    ) -> List[Document]:
        org_id = _to_uuid(organization_id)
        q = db.query(Document).filter(Document.organization_id == org_id)
        if file_type:
            q = q.filter(Document.file_type == file_type)
        if status:
            q = q.filter(Document.status == status)
        if category_id:
            cat_id = _to_uuid(category_id)
            q = q.filter(Document.category_id == cat_id)
        if query:
            search = f"%{query}%"
            q = q.filter(or_(
                Document.original_name.ilike(search),
                Document.title.ilike(search),
                Document.keywords.ilike(search)
            ))
        sort_attr = getattr(Document, sort_by, Document.created_at)
        q = q.order_by(sort_attr.desc() if sort_desc else sort_attr.asc())
        return q.offset(skip).limit(limit).all()

    def count_by_org(self, db: Session, organization_id, *, status: Optional[str] = None) -> int:
        org_id = _to_uuid(organization_id)
        q = db.query(Document).filter(Document.organization_id == org_id)
        if status:
            q = q.filter(Document.status == status)
        return q.count()

    def get_by_checksum(self, db: Session, organization_id, checksum: str) -> Optional[Document]:
        org_id = _to_uuid(organization_id)
        return db.query(Document).filter(
            Document.organization_id == org_id,
            Document.checksum == checksum
        ).first()


class DocumentPageRepository(BaseRepository[DocumentPage]):
    def __init__(self):
        super().__init__(DocumentPage)

    def get_by_document(self, db: Session, document_id) -> List[DocumentPage]:
        doc_id = _to_uuid(document_id)
        return db.query(DocumentPage).filter(
            DocumentPage.document_id == doc_id
        ).order_by(DocumentPage.page_number.asc()).all()


class DocumentChunkRepository(BaseRepository[DocumentChunk]):
    def __init__(self):
        super().__init__(DocumentChunk)

    def get_by_document(self, db: Session, document_id) -> List[DocumentChunk]:
        doc_id = _to_uuid(document_id)
        return db.query(DocumentChunk).filter(
            DocumentChunk.document_id == doc_id
        ).order_by(DocumentChunk.chunk_index.asc()).all()

    def search_chunks(self, db: Session, organization_id, query: str, *, limit: int = 50) -> List[DocumentChunk]:
        org_id = _to_uuid(organization_id)
        search = f"%{query}%"
        return db.query(DocumentChunk).join(Document).filter(
            Document.organization_id == org_id,
            DocumentChunk.content.ilike(search)
        ).limit(limit).all()


class DocumentProcessingJobRepository(BaseRepository[DocumentProcessingJob]):
    def __init__(self):
        super().__init__(DocumentProcessingJob)

    def get_by_document(self, db: Session, document_id) -> List[DocumentProcessingJob]:
        doc_id = _to_uuid(document_id)
        return db.query(DocumentProcessingJob).filter(
            DocumentProcessingJob.document_id == doc_id
        ).order_by(DocumentProcessingJob.created_at.desc()).all()

    def get_latest_by_document(self, db: Session, document_id) -> Optional[DocumentProcessingJob]:
        doc_id = _to_uuid(document_id)
        return db.query(DocumentProcessingJob).filter(
            DocumentProcessingJob.document_id == doc_id
        ).order_by(DocumentProcessingJob.created_at.desc()).first()


class UploadRepository(BaseRepository[Upload]):
    def __init__(self):
        super().__init__(Upload)

    def get_by_org(self, db: Session, organization_id) -> List[Upload]:
        org_id = _to_uuid(organization_id)
        return db.query(Upload).filter(
            Upload.organization_id == org_id
        ).order_by(Upload.created_at.desc()).all()


document_repository = DocumentRepository()
document_page_repository = DocumentPageRepository()
document_chunk_repository = DocumentChunkRepository()
processing_job_repository = DocumentProcessingJobRepository()
upload_repository = UploadRepository()
