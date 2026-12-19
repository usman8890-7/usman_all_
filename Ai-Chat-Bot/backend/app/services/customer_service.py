from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import Customer, CustomerTag, CustomerNote
from app.repositories.customer_repository import customer_repository, customer_tag_repository, customer_note_repository
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerNoteCreate

class CustomerService:
    def create_customer(self, db: Session, organization_id: UUID, *, obj_in: CustomerCreate) -> Customer:
        # Create Customer
        db_obj = Customer(
            organization_id=organization_id,
            name=obj_in.name,
            email=obj_in.email,
            phone=obj_in.phone,
            country=obj_in.country,
            city=obj_in.city,
            company=obj_in.company,
            source=obj_in.source or "website_chat",
            status="active"
        )
        customer = customer_repository.create(db, obj_in=db_obj)

        # Create nested Tags
        if obj_in.tags:
            for tag_name in obj_in.tags:
                tag = CustomerTag(customer_id=customer.id, name=tag_name)
                customer_tag_repository.create(db, obj_in=tag)

        db.commit()
        db.refresh(customer)
        return customer

    def get_customer(self, db: Session, customer_id: UUID) -> Customer:
        customer = customer_repository.get(db, customer_id)
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Customer not found"
            )
        return customer

    def get_customer_by_org(self, db: Session, organization_id: UUID, customer_id: UUID) -> Customer:
        customer = self.get_customer(db, customer_id)
        if customer.organization_id != organization_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Customer not found in this organization"
            )
        return customer

    def update_customer(self, db: Session, customer_id: UUID, *, obj_in: CustomerUpdate) -> Customer:
        customer = self.get_customer(db, customer_id)
        
        # Extract fields to update
        update_data = obj_in.model_dump(exclude_unset=True)
        tags = update_data.pop("tags", None)

        customer = customer_repository.update(db, db_obj=customer, obj_in=update_data)

        # Update Tags if provided
        if tags is not None:
            # Delete old tags
            db.query(CustomerTag).filter(CustomerTag.customer_id == customer_id).delete()
            # Add new ones
            for tag_name in tags:
                tag = CustomerTag(customer_id=customer_id, name=tag_name)
                customer_tag_repository.create(db, obj_in=tag)

        db.commit()
        db.refresh(customer)
        return customer

    def delete_customer(self, db: Session, customer_id: UUID) -> Customer:
        return customer_repository.remove(db, id=customer_id)

    # Note Taking
    def add_customer_note(self, db: Session, customer_id: UUID, creator_id: UUID, *, obj_in: CustomerNoteCreate) -> CustomerNote:
        customer = self.get_customer(db, customer_id)
        note = CustomerNote(
            customer_id=customer_id,
            content=obj_in.content,
            created_by_id=creator_id
        )
        return customer_note_repository.create(db, obj_in=note)

    def delete_customer_note(self, db: Session, note_id: UUID) -> CustomerNote:
        note = customer_note_repository.get(db, note_id)
        if not note:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Note not found"
            )
        return customer_note_repository.remove(db, id=note_id)

customer_service = CustomerService()
