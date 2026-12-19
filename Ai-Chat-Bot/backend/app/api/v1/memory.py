from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Dict, Any, Optional

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.services.ai_engine.memory import ConversationMemory, LongTermMemory
from app.services.ai_engine.llm import get_llm_provider
from app.repositories.chat_repository import conversation_repository, message_repository

router = APIRouter(prefix="/memory", tags=["Memory"])
memory_service = ConversationMemory()


@router.get("/{conversation_id}", response_model=Dict[str, Any])
def get_conversation_memory(
    conversation_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    """
    Retrieves recent short-term messages and long-term summarized memory for a conversation.
    """
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied."
        )

    recent_messages = memory_service.short_term.get_recent_messages(db, str(conversation_id))
    summary = LongTermMemory.get_summary(db, str(conversation_id))

    return {
        "conversation_id": conversation_id,
        "short_term_count": len(recent_messages),
        "recent_messages": recent_messages,
        "long_term_summary": summary,
    }


@router.post("/{conversation_id}/summarize", response_model=Dict[str, Any])
def trigger_memory_summarization(
    conversation_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    """
    Triggers an on-demand summarization of conversation history and saves it to long-term memory.
    """
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied."
        )

    llm_provider = get_llm_provider()
    summary = memory_service.summarize_history(
        db=db,
        conversation_id=str(conversation_id),
        llm_provider=llm_provider,
        model_name=conv.model or "qwen2.5-coder:1.5b"
    )

    return {
        "conversation_id": conversation_id,
        "summary": summary or "Not enough messages to summarize yet (requires at least 6 messages)."
    }


@router.delete("/{conversation_id}", response_model=Dict[str, Any])
def clear_conversation_memory(
    conversation_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    """
    Clears all messages and metadata associated with a conversation's history.
    """
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied."
        )

    # 1. Reset system prompt (clear summary)
    conv.system_prompt = None
    
    # 2. Delete messages
    messages = message_repository.get_by_conversation(db, conversation_id)
    for msg in messages:
        message_repository.remove(db, id=msg.id)

    db.commit()

    return {
        "conversation_id": conversation_id,
        "status": "cleared",
        "detail": "Conversation messages and summary cleared successfully."
    }
