from fastapi import APIRouter, Depends, status, Query
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List, Optional
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse, CustomerNoteCreate, CustomerNoteResponse, PaginatedCustomerResponse
from app.services.customer_service import customer_service
from app.repositories.customer_repository import customer_repository

router = APIRouter(prefix="/customers", tags=["Customers"])

@router.post("/", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return customer_service.create_customer(db, organization_id=membership.organization_id, obj_in=payload)

@router.get("/", response_model=PaginatedCustomerResponse)
def list_customers(
    query: Optional[str] = Query(None, description="Search term for name/email/phone/company"),
    status: Optional[str] = Query(None, description="Filter by status (active, blocked)"),
    source: Optional[str] = Query(None, description="Filter by source (website_chat, widget, api)"),
    country: Optional[str] = Query(None, description="Filter by country"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    sort_by: str = Query("created_at"),
    sort_desc: bool = Query(True),
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    items = customer_repository.search_and_filter(
        db,
        organization_id=membership.organization_id,
        query=query,
        status=status,
        source=source,
        country=country,
        skip=skip,
        limit=limit,
        sort_by=sort_by,
        sort_desc=sort_desc
    )
    total = customer_repository.count_search_and_filter(
        db,
        organization_id=membership.organization_id,
        query=query,
        status=status,
        source=source,
        country=country
    )
    return PaginatedCustomerResponse(items=items, total=total, skip=skip, limit=limit)

@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(
    customer_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return customer_service.get_customer_by_org(db, organization_id=membership.organization_id, customer_id=customer_id)

@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(
    customer_id: UUID,
    payload: CustomerUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    customer_service.get_customer_by_org(db, organization_id=membership.organization_id, customer_id=customer_id)
    return customer_service.update_customer(db, customer_id=customer_id, obj_in=payload)

@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    customer_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    customer_service.get_customer_by_org(db, organization_id=membership.organization_id, customer_id=customer_id)
    customer_service.delete_customer(db, customer_id=customer_id)
    return None

# Notes
@router.post("/{customer_id}/notes", response_model=CustomerNoteResponse, status_code=status.HTTP_201_CREATED)
def add_customer_note(
    customer_id: UUID,
    payload: CustomerNoteCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    customer_service.get_customer_by_org(db, organization_id=membership.organization_id, customer_id=customer_id)
    return customer_service.add_customer_note(db, customer_id=customer_id, creator_id=membership.user_id, obj_in=payload)

@router.delete("/{customer_id}/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer_note(
    customer_id: UUID,
    note_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    customer_service.get_customer_by_org(db, organization_id=membership.organization_id, customer_id=customer_id)
    customer_service.delete_customer_note(db, note_id=note_id)
    return None
