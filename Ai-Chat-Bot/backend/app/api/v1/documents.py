from fastapi import APIRouter, Depends, Query, UploadFile, File, BackgroundTasks, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional, List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.document import (
    DocumentResponse, PaginatedDocumentResponse,
    DocumentPageResponse, DocumentChunkResponse, ProcessingJobResponse
)
from app.services.document_service import document_service
from app.repositories.document_repository import (
    document_repository, document_page_repository,
    document_chunk_repository, processing_job_repository
)

router = APIRouter(prefix="/documents", tags=["Documents"])

@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    workspace_id: Optional[UUID] = None,
    title: Optional[str] = None,
    description: Optional[str] = None,
    category_id: Optional[UUID] = None,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return document_service.upload_document(
        db, organization_id=membership.organization_id,
        uploader_id=membership.user_id, file=file,
        background_tasks=background_tasks,
        workspace_id=workspace_id, title=title,
        description=description, category_id=category_id
    )

@router.post("/upload-multiple", response_model=List[DocumentResponse], status_code=status.HTTP_201_CREATED)
def upload_multiple_documents(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    results = []
    for f in files:
        try:
            doc = document_service.upload_document(
                db, organization_id=membership.organization_id,
                uploader_id=membership.user_id, file=f,
                background_tasks=background_tasks
            )
            results.append(doc)
        except Exception:
            continue  # Skip failed uploads in batch
    return results

@router.get("/", response_model=PaginatedDocumentResponse)
def list_documents(
    file_type: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    category_id: Optional[UUID] = None,
    query: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    items = document_repository.get_by_org(
        db, membership.organization_id,
        file_type=file_type, status=status_filter,
        category_id=category_id, query=query,
        skip=skip, limit=limit
    )
    total = document_repository.count_by_org(db, membership.organization_id, status=status_filter)
    return PaginatedDocumentResponse(items=items, total=total, skip=skip, limit=limit)

@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return document_service.get_document_by_org(db, membership.organization_id, document_id)

@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    document_service.delete_document(db, membership.organization_id, document_id)
    return None

@router.get("/{document_id}/pages", response_model=List[DocumentPageResponse])
def get_document_pages(
    document_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    document_service.get_document_by_org(db, membership.organization_id, document_id)
    return document_page_repository.get_by_document(db, document_id)

@router.get("/{document_id}/chunks", response_model=List[DocumentChunkResponse])
def get_document_chunks(
    document_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    document_service.get_document_by_org(db, membership.organization_id, document_id)
    return document_chunk_repository.get_by_document(db, document_id)

@router.get("/{document_id}/processing-jobs", response_model=List[ProcessingJobResponse])
def get_processing_jobs(
    document_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    document_service.get_document_by_org(db, membership.organization_id, document_id)
    return processing_job_repository.get_by_document(db, document_id)

@router.post("/{document_id}/reprocess", response_model=DocumentResponse)
def reprocess_document(
    document_id: UUID,
    background_tasks: BackgroundTasks,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    document_service.get_document_by_org(db, membership.organization_id, document_id)
    return document_service.reprocess_document(db, document_id, background_tasks)
