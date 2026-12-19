from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, KnowledgeCategory
from app.schemas.knowledge import CategoryCreate, CategoryUpdate, CategoryResponse
from app.repositories.knowledge_repository import knowledge_category_repository

router = APIRouter(prefix="/categories", tags=["Knowledge Categories"])

@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    cat = KnowledgeCategory(
        organization_id=membership.organization_id,
        name=payload.name,
        description=payload.description,
        parent_id=payload.parent_id,
        color=payload.color or "#6366f1",
        icon=payload.icon or "folder"
    )
    return knowledge_category_repository.create(db, obj_in=cat)

@router.get("/", response_model=List[CategoryResponse])
def list_categories(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return knowledge_category_repository.get_by_org(db, membership.organization_id)

@router.get("/{category_id}", response_model=CategoryResponse)
def get_category(
    category_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    cat = knowledge_category_repository.get(db, category_id)
    if not cat or cat.organization_id != membership.organization_id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Category not found")
    return cat

@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: UUID,
    payload: CategoryUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    cat = knowledge_category_repository.get(db, category_id)
    if not cat or cat.organization_id != membership.organization_id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Category not found")
    update_data = payload.model_dump(exclude_unset=True)
    return knowledge_category_repository.update(db, db_obj=cat, obj_in=update_data)

@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    knowledge_category_repository.remove(db, id=category_id)
    return None
