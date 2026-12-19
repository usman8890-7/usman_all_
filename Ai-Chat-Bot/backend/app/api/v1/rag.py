from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.services.ai_engine.retriever import retriever_service
from app.services.ai_engine.citations import CitationGenerator
from app.services.ai_engine.prompting import PromptBuilder
from app.services.ai_engine.moderation import SafetyModerator

router = APIRouter(prefix="/rag", tags=["RAG"])


class RetrieveRequest(BaseModel):
    query: str
    workspace_id: Optional[UUID] = None
    search_type: str = Field("hybrid", description="semantic, keyword, or hybrid")
    top_k: int = Field(5, ge=1, le=20)
    similarity_threshold: float = Field(0.4, ge=0.0, le=1.0)
    use_mmr: bool = False
    lambda_param: float = 0.5
    metadata_filters: Optional[Dict[str, Any]] = None


class RetrieveResponseItem(BaseModel):
    chunk_id: str
    document_id: Optional[str]
    article_id: Optional[str]
    content: str
    score: float
    source_name: Optional[str] = "Unknown Source"
    source_type: Optional[str] = "document"
    page_number: Optional[int] = None
    section: Optional[str] = None
    heading: Optional[str] = None


class PromptTestResponse(BaseModel):
    query: str
    is_safe: bool
    safety_reason: str
    retrieved_count: int
    system_prompt_built: str
    sanitization_logs: List[str]


@router.post("/retrieve", response_model=List[RetrieveResponseItem])
def retrieve_contexts(
    payload: RetrieveRequest,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    """
    Directly queries the vector database and SQL chunks. Returns matching context chunks with citation sources.
    """
    raw_chunks = retriever_service.retrieve(
        db=db,
        query=payload.query,
        organization_id=str(membership.organization_id),
        workspace_id=str(payload.workspace_id) if payload.workspace_id else None,
        search_type=payload.search_type,
        top_k=payload.top_k,
        similarity_threshold=payload.similarity_threshold,
        use_mmr=payload.use_mmr,
        lambda_param=payload.lambda_param,
        metadata_filters=payload.metadata_filters
    )

    # Decorate chunks with source names and metadata
    citations = CitationGenerator.generate_citations(db, raw_chunks)
    
    # Map to schema
    results = []
    for chunk, citation in zip(raw_chunks, citations):
        results.append(RetrieveResponseItem(
            chunk_id=chunk["chunk_id"],
            document_id=chunk.get("document_id"),
            article_id=chunk.get("article_id"),
            content=chunk["content"],
            score=chunk["score"],
            source_name=citation.get("source_name"),
            source_type=citation.get("source_type"),
            page_number=chunk.get("page_number"),
            section=chunk.get("section"),
            heading=chunk.get("heading")
        ))
    return results


@router.post("/test", response_model=PromptTestResponse)
def test_prompt_builder(
    payload: RetrieveRequest,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    """
    Tests prompt building: performs moderation check, retrieves context, runs sanitization, and returns final built prompt template.
    """
    # 1. Moderation check
    is_safe, safety_reason = SafetyModerator.is_safe_query(payload.query)
    
    # 2. Retrieve contexts
    raw_chunks = retriever_service.retrieve(
        db=db,
        query=payload.query,
        organization_id=str(membership.organization_id),
        workspace_id=str(payload.workspace_id) if payload.workspace_id else None,
        search_type=payload.search_type,
        top_k=payload.top_k,
        similarity_threshold=payload.similarity_threshold,
        use_mmr=payload.use_mmr,
        lambda_param=payload.lambda_param,
        metadata_filters=payload.metadata_filters
    )

    context_contents = [c["content"] for c in raw_chunks]
    sanitized_contexts = SafetyModerator.sanitize_retrieved_context(context_contents)

    # 3. Build Prompt
    system_msg = PromptBuilder.build_system_message(
        context_chunks=sanitized_contexts,
        preset_name="general"
    )

    sanitization_logs = []
    for orig, clean in zip(context_contents, sanitized_contexts):
        if orig != clean:
            sanitization_logs.append(f"Sanitized injection words in chunk: '{orig[:50]}...' -> '{clean[:50]}...'")

    return PromptTestResponse(
        query=payload.query,
        is_safe=is_safe,
        safety_reason=safety_reason,
        retrieved_count=len(raw_chunks),
        system_prompt_built=system_msg["content"],
        sanitization_logs=sanitization_logs
    )
