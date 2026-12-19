from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, KnowledgeCollection
from app.schemas.knowledge import CollectionCreate, CollectionUpdate, CollectionResponse
from app.repositories.knowledge_repository import knowledge_collection_repository

router = APIRouter(prefix="/collections", tags=["Knowledge Collections"])

@router.post("/", response_model=CollectionResponse, status_code=status.HTTP_201_CREATED)
def create_collection(
    payload: CollectionCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    col = KnowledgeCollection(
        organization_id=membership.organization_id,
        name=payload.name,
        description=payload.description
    )
    return knowledge_collection_repository.create(db, obj_in=col)

@router.get("/", response_model=List[CollectionResponse])
def list_collections(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_collection_repository.get_by_org(db, membership.organization_id)

@router.put("/{collection_id}", response_model=CollectionResponse)
def update_collection(
    collection_id: UUID,
    payload: CollectionUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    col = knowledge_collection_repository.get(db, collection_id)
    if not col or col.organization_id != membership.organization_id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Collection not found")
    update_data = payload.model_dump(exclude_unset=True)
    return knowledge_collection_repository.update(db, db_obj=col, obj_in=update_data)

@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_collection(
    collection_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    knowledge_collection_repository.remove(db, id=collection_id)
    return None
