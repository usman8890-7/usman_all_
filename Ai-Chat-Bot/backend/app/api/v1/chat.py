from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership, get_current_user
from app.models.models import OrganizationMember, User
from app.repositories.chat_repository import conversation_repository, message_repository
from app.services.ai_engine.rag_service import rag_engine
from app.schemas.chat import (
    ConversationCreate, ConversationUpdate, ConversationResponse,
    MessageResponse, ChatMessageCreate, AISettings
)

router = APIRouter()


@router.post("/conversations", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from app.models.models import Conversation
    
    conv = Conversation(
        organization_id=membership.organization_id,
        workspace_id=payload.workspace_id,
        user_id=current_user.id,
        title=payload.title or "New Chat",
        model=payload.model,
        system_prompt=payload.system_prompt,
        status="active"
    )
    return conversation_repository.create(db, obj_in=conv)


@router.get("/conversations", response_model=List[ConversationResponse])
def list_conversations(
    membership: OrganizationMember = Depends(get_current_org_membership),
    current_user: User = Depends(get_current_user),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    # Only list conversations belonging to the active user in the active organization
    return conversation_repository.get_by_org(
        db,
        organization_id=membership.organization_id,
        user_id=current_user.id,
        skip=skip,
        limit=limit
    )


@router.get("/conversations/{id}", response_model=ConversationResponse)
def get_conversation(
    id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conv


@router.put("/conversations/{id}", response_model=ConversationResponse)
def update_conversation(
    id: UUID,
    payload: ConversationUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    
    update_data = payload.model_dump(exclude_unset=True)
    return conversation_repository.update(db, db_obj=conv, obj_in=update_data)


@router.delete("/conversations/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    conversation_repository.remove(db, id=id)


@router.get("/conversations/{id}/messages", response_model=List[MessageResponse])
def get_conversation_messages(
    id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return message_repository.get_by_conversation(db, id)


@router.post("/conversations/{id}/messages", response_model=MessageResponse)
def post_chat_message(
    id: UUID,
    payload: ChatMessageCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    conv = conversation_repository.get_by_org_and_id(db, membership.organization_id, id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    settings = payload.settings or AISettings()
    
    # Process blocking RAG response
    assistant_msg = rag_engine.process_chat_message(
        db=db,
        organization_id=membership.organization_id,
        user_id=current_user.id,
        conversation_id=id,
        question=payload.content,
        settings=settings,
        workspace_id=payload.workspace_id
    )
    return assistant_msg
