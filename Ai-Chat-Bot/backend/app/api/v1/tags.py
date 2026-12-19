from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, KnowledgeTag
from app.schemas.knowledge import TagCreate, TagResponse
from app.repositories.knowledge_repository import knowledge_tag_repository

router = APIRouter(prefix="/tags", tags=["Knowledge Tags"])

@router.post("/", response_model=TagResponse, status_code=status.HTTP_201_CREATED)
def create_tag(
    payload: TagCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    existing = knowledge_tag_repository.get_by_name(db, membership.organization_id, payload.name)
    if existing:
        return existing
    tag = KnowledgeTag(organization_id=membership.organization_id, name=payload.name)
    return knowledge_tag_repository.create(db, obj_in=tag)

@router.get("/", response_model=List[TagResponse])
def list_tags(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_tag_repository.get_by_org(db, membership.organization_id)

@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(
    tag_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    knowledge_tag_repository.remove(db, id=tag_id)
    return None
