from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from app.repositories.base import BaseRepository
from app.models.models import User, Role

class UserRepository(BaseRepository[User]):
    def __init__(self):
        super().__init__(User)

    def get_by_email(self, db: Session, email: str) -> Optional[User]:
        return db.query(User).options(joinedload(User.role)).filter(User.email == email, User.is_deleted == False).first()

    def get_users_with_filters(
        self,
        db: Session,
        *,
        role_name: Optional[str] = None,
        status: Optional[str] = None,
        query: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> List[User]:
        q = db.query(User).options(joinedload(User.role)).filter(User.is_deleted == False)
        
        if role_name and role_name != "All":
            # Format to lowercase matching database roles e.g. "super_admin", "admin"
            formatted_role = role_name.lower().replace(" ", "_")
            q = q.join(Role).filter(Role.name == formatted_role)
            
        if status and status != "All":
            q = q.filter(User.status == status.lower())
            
        if query:
            search = f"%{query}%"
            q = q.filter(
                or_(
                    User.first_name.ilike(search),
                    User.last_name.ilike(search),
                    User.email.ilike(search),
                    User.company.ilike(search)
                )
            )
            
        return q.order_by(User.created_at.desc()).offset(skip).limit(limit).all()

    def count_users_with_filters(
        self,
        db: Session,
        *,
        role_name: Optional[str] = None,
        status: Optional[str] = None,
        query: Optional[str] = None
    ) -> int:
        q = db.query(User).filter(User.is_deleted == False)
        
        if role_name and role_name != "All":
            formatted_role = role_name.lower().replace(" ", "_")
            q = q.join(Role).filter(Role.name == formatted_role)
            
        if status and status != "All":
            q = q.filter(User.status == status.lower())
            
        if query:
            search = f"%{query}%"
            q = q.filter(
                or_(
                    User.first_name.ilike(search),
                    User.last_name.ilike(search),
                    User.email.ilike(search),
                    User.company.ilike(search)
                )
            )
            
        return q.count()

user_repository = UserRepository()
