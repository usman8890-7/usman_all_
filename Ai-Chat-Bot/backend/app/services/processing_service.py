"""
Background document processing pipeline.
Orchestrates: parser → page extraction → chunking.
Uses FastAPI BackgroundTasks (Redis-swappable).
"""
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from loguru import logger
from app.models.models import Document, DocumentPage, DocumentChunk, DocumentProcessingJob
from app.repositories.document_repository import (
    document_repository, document_page_repository,
    document_chunk_repository, processing_job_repository
)
from app.services.parser_service import get_parser
from app.services.chunking_service import ChunkingEngine
from app.core.database import SessionLocal


def process_document_background(document_id: str, file_path: str):
    """
    Background task that extracts text and generates chunks.
    Creates its own DB session (runs outside request lifecycle).
    """
    db = SessionLocal()
    try:
        _run_pipeline(db, document_id, file_path)
    except Exception as e:
        logger.error(f"Background processing error for document {document_id}: {e}")
    finally:
        db.close()


def _run_pipeline(db: Session, document_id: str, file_path: str):
    from uuid import UUID
    doc = document_repository.get(db, UUID(document_id))
    if not doc:
        logger.error(f"Document {document_id} not found")
        return

    # Create processing job
    job = DocumentProcessingJob(
        document_id=doc.id,
        status="extracting",
        stage="extraction",
        started_at=datetime.now(timezone.utc)
    )
    processing_job_repository.create(db, obj_in=job)

    # Update document status
    doc.status = "processing"
    db.commit()

    try:
        # Stage 1: Text extraction
        parser = get_parser(doc.file_type)
        pages = parser.extract(file_path)

        # Delete old pages/chunks if reprocessing
        db.query(DocumentPage).filter(DocumentPage.document_id == doc.id).delete()
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
        db.commit()

        # Store pages
        for page_content in pages:
            page = DocumentPage(
                document_id=doc.id,
                page_number=page_content.page_number,
                content=page_content.content,
                word_count=page_content.word_count
            )
            document_page_repository.create(db, obj_in=page)

        doc.page_count = len(pages)
        job.stage = "chunking"
        db.commit()

        # Stage 2: Chunking
        chunker = ChunkingEngine(chunk_size=500, overlap=50)
        all_chunks = []
        for page_content in pages:
            if not page_content.content.strip():
                continue
            chunks = chunker.chunk(
                page_content.content,
                strategy="paragraph",
                page_number=page_content.page_number
            )
            all_chunks.extend(chunks)

        # Store chunks
        stored_chunks_dicts = []
        for idx, chunk in enumerate(all_chunks):
            db_chunk = DocumentChunk(
                document_id=doc.id,
                chunk_index=idx,
                content=chunk.content,
                page_number=chunk.page_number,
                section=chunk.section,
                heading=chunk.heading,
                word_count=chunk.word_count,
                char_count=chunk.char_count
            )
            created_chunk = document_chunk_repository.create(db, obj_in=db_chunk)
            stored_chunks_dicts.append({
                "id": str(created_chunk.id),
                "document_id": str(doc.id),
                "content": created_chunk.content,
                "page_number": created_chunk.page_number,
                "section": created_chunk.section,
                "heading": created_chunk.heading,
                "workspace_id": str(doc.workspace_id) if doc.workspace_id else None
            })

        # Add to vector store in background
        try:
            from app.services.ai_engine.vectorstore import vector_store
            from app.services.ai_engine.embeddings import get_embedding_provider
            embedding_provider = get_embedding_provider()
            vector_store.add_chunks(str(doc.organization_id), stored_chunks_dicts, embedding_provider)
        except Exception as vec_err:
            logger.error(f"Vector store indexing failed: {vec_err}")

        doc.chunk_count = len(all_chunks)
        doc.status = "completed"
        job.status = "completed"
        job.completed_at = datetime.now(timezone.utc)
        db.commit()

        logger.info(f"Document {doc.id} processed: {len(pages)} pages, {len(all_chunks)} chunks indexed")

    except Exception as e:
        logger.error(f"Processing failed for document {doc.id}: {e}")
        doc.status = "failed"
        job.status = "failed"
        job.error_message = str(e)[:500]
        job.completed_at = datetime.now(timezone.utc)
        db.commit()
