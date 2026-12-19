"""
Document service.
Handles upload, validation, checksum, duplicate detection, and triggers background processing.
"""
import uuid as uuid_module
from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, UploadFile, BackgroundTasks, status
from loguru import logger
from app.core.config import settings
from app.core.storage import storage_backend
from app.models.models import Document, Upload
from app.repositories.document_repository import document_repository, upload_repository
from app.services.processing_service import process_document_background


class DocumentService:
    def upload_document(
        self,
        db: Session,
        organization_id: UUID,
        uploader_id: UUID,
        file: UploadFile,
        background_tasks: BackgroundTasks,
        *,
        workspace_id: Optional[UUID] = None,
        title: Optional[str] = None,
        description: Optional[str] = None,
        category_id: Optional[UUID] = None
    ) -> Document:
        # 1. Validate extension
        original_name = file.filename or "unknown"
        extension = original_name.rsplit(".", 1)[-1].lower() if "." in original_name else ""
        if extension not in settings.allowed_extensions_list:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type: .{extension}. Allowed: {settings.ALLOWED_EXTENSIONS}"
            )

        # 2. Read content and validate size
        content = file.file.read()
        file_size = len(content)
        if file_size > settings.max_upload_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File too large ({file_size} bytes). Maximum: {settings.MAX_UPLOAD_SIZE_MB} MB"
            )
        if file_size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File is empty"
            )

        # 3. Checksum and duplicate detection
        checksum = storage_backend.compute_checksum(content)
        existing = document_repository.get_by_checksum(db, str(organization_id), checksum)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Duplicate file detected. Existing document: {existing.original_name} (ID: {existing.id})"
            )

        # 4. Save file to storage
        stored_name = f"{uuid_module.uuid4().hex}_{original_name}"
        file_path = storage_backend.save_file(str(organization_id), stored_name, content)

        # 5. Create document record
        doc = Document(
            organization_id=organization_id,
            workspace_id=workspace_id,
            original_name=original_name,
            stored_name=stored_name,
            title=title or original_name,
            description=description,
            file_type=extension,
            mime_type=file.content_type,
            file_size=file_size,
            checksum=checksum,
            language="en",
            category_id=category_id,
            uploader_id=uploader_id,
            status="uploaded"
        )
        doc = document_repository.create(db, obj_in=doc)

        # 6. Create upload record
        upload_record = Upload(
            organization_id=organization_id,
            document_id=doc.id,
            original_name=original_name,
            file_size=file_size,
            file_type=extension,
            uploader_id=uploader_id,
            status="completed"
        )
        upload_repository.create(db, obj_in=upload_record)

        # 7. Trigger background processing
        background_tasks.add_task(process_document_background, str(doc.id), file_path)

        return doc

    def get_document(self, db: Session, document_id: UUID) -> Document:
        doc = document_repository.get(db, document_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
        return doc

    def get_document_by_org(self, db: Session, organization_id: UUID, document_id: UUID) -> Document:
        doc = self.get_document(db, document_id)
        if doc.organization_id != organization_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found in this organization")
        return doc

    def delete_document(self, db: Session, organization_id: UUID, document_id: UUID):
        doc = self.get_document_by_org(db, organization_id, document_id)
        # Delete physical file
        storage_backend.delete_file(str(organization_id), doc.stored_name)
        # Delete from vector store
        try:
            from app.services.ai_engine.vectorstore import vector_store
            vector_store.delete_document_chunks(str(organization_id), str(document_id))
        except Exception as e:
            logger.error(f"Failed to delete document from vector index: {e}")
        return document_repository.remove(db, id=document_id)

    def reprocess_document(self, db: Session, document_id: UUID, background_tasks: BackgroundTasks) -> Document:
        doc = self.get_document(db, document_id)
        file_path = storage_backend.get_file_path(str(doc.organization_id), doc.stored_name)
        if not file_path:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source file not found on storage")
        doc.status = "uploaded"
        db.commit()
        background_tasks.add_task(process_document_background, str(doc.id), file_path)
        db.refresh(doc)
        return doc


document_service = DocumentService()
