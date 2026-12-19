from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.repositories.base import BaseRepository
from app.models.models import Customer, CustomerTag, CustomerNote

class CustomerRepository(BaseRepository[Customer]):
    def __init__(self):
        super().__init__(Customer)

    def search_and_filter(
        self,
        db: Session,
        organization_id: str,
        *,
        query: Optional[str] = None,
        status: Optional[str] = None,
        source: Optional[str] = None,
        country: Optional[str] = None,
        skip: int = 0,
        limit: int = 100,
        sort_by: str = "created_at",
        sort_desc: bool = True
    ) -> List[Customer]:
        q = db.query(Customer).filter(Customer.organization_id == organization_id)
        if status:
            q = q.filter(Customer.status == status)
        if source:
            q = q.filter(Customer.source == source)
        if country:
            q = q.filter(Customer.country == country)
        if query:
            search_str = f"%{query}%"
            q = q.filter(
                or_(
                    Customer.name.ilike(search_str),
                    Customer.email.ilike(search_str),
                    Customer.phone.ilike(search_str),
                    Customer.company.ilike(search_str)
                )
            )
        
        # Sorting
        sort_attr = getattr(Customer, sort_by, Customer.created_at)
        if sort_desc:
            q = q.order_by(sort_attr.desc())
        else:
            q = q.order_by(sort_attr.asc())
            
        return q.offset(skip).limit(limit).all()

    def count_search_and_filter(
        self,
        db: Session,
        organization_id: str,
        *,
        query: Optional[str] = None,
        status: Optional[str] = None,
        source: Optional[str] = None,
        country: Optional[str] = None
    ) -> int:
        q = db.query(Customer).filter(Customer.organization_id == organization_id)
        if status:
            q = q.filter(Customer.status == status)
        if source:
            q = q.filter(Customer.source == source)
        if country:
            q = q.filter(Customer.country == country)
        if query:
            search_str = f"%{query}%"
            q = q.filter(
                or_(
                    Customer.name.ilike(search_str),
                    Customer.email.ilike(search_str),
                    Customer.phone.ilike(search_str),
                    Customer.company.ilike(search_str)
                )
            )
        return q.count()

class CustomerTagRepository(BaseRepository[CustomerTag]):
    def __init__(self):
        super().__init__(CustomerTag)

    def get_by_customer(self, db: Session, customer_id: str) -> List[CustomerTag]:
        return db.query(CustomerTag).filter(CustomerTag.customer_id == customer_id).all()

class CustomerNoteRepository(BaseRepository[CustomerNote]):
    def __init__(self):
        super().__init__(CustomerNote)

    def get_by_customer(self, db: Session, customer_id: str) -> List[CustomerNote]:
        return db.query(CustomerNote).filter(CustomerNote.customer_id == customer_id).all()

customer_repository = CustomerRepository()
customer_tag_repository = CustomerTagRepository()
customer_note_repository = CustomerNoteRepository()
