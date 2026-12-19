from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from app.models.models import User, Role
from app.repositories.user_repository import user_repository
from app.repositories.role_repository import role_repository
from app.core.security import get_password_hash
from app.schemas.user import UserCreate, UserUpdate
from fastapi import HTTPException, status

class UserService:
    def get_users(
        self,
        db: Session,
        *,
        role_name: Optional[str] = None,
        status: Optional[str] = None,
        query: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> List[User]:
        return user_repository.get_users_with_filters(
            db, role_name=role_name, status=status, query=query, skip=skip, limit=limit
        )

    def count_users(
        self,
        db: Session,
        *,
        role_name: Optional[str] = None,
        status: Optional[str] = None,
        query: Optional[str] = None
    ) -> int:
        return user_repository.count_users_with_filters(
            db, role_name=role_name, status=status, query=query
        )

    def get_user_by_id(self, db: Session, user_id: UUID) -> User:
        user = user_repository.get(db, user_id)
        if not user or user.is_deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found or deleted"
            )
        return user

    def create_user(self, db: Session, *, obj_in: UserCreate) -> User:
        existing = user_repository.get_by_email(db, obj_in.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
            
        role = role_repository.get_by_name(db, obj_in.role_name or "user")
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role '{obj_in.role_name}' does not exist"
            )
            
        hashed_password = get_password_hash(obj_in.password)
        db_obj = User(
            first_name=obj_in.first_name,
            last_name=obj_in.last_name,
            email=obj_in.email,
            company=obj_in.company,
            job_title=obj_in.job_title,
            password_hash=hashed_password,
            role_id=role.id,
            status=obj_in.status or "active",
            is_active=True,
            is_deleted=False
        )
        return user_repository.create(db, obj_in=db_obj)

    def update_user(self, db: Session, *, user_id: UUID, obj_in: UserUpdate) -> User:
        user = self.get_user_by_id(db, user_id)
        
        # Exclude None values
        update_dict = obj_in.model_dump(exclude_unset=True)
        return user_repository.update(db, db_obj=user, obj_in=update_dict)

    def deactivate_user(self, db: Session, user_id: UUID) -> User:
        user = self.get_user_by_id(db, user_id)
        user.is_active = False
        user.status = "inactive"
        db.commit()
        db.refresh(user)
        return user

    def activate_user(self, db: Session, user_id: UUID) -> User:
        user = self.get_user_by_id(db, user_id)
        user.is_active = True
        user.status = "active"
        db.commit()
        db.refresh(user)
        return user

    def delete_user(self, db: Session, user_id: UUID) -> User:
        user = self.get_user_by_id(db, user_id)
        user.is_deleted = True
        db.commit()
        db.refresh(user)
        return user

    def restore_user(self, db: Session, user_id: UUID) -> User:
        user = user_repository.get(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        user.is_deleted = False
        db.commit()
        db.refresh(user)
        return user

    def assign_role(self, db: Session, *, user_id: UUID, role_name: str) -> User:
        user = self.get_user_by_id(db, user_id)
        role = role_repository.get_by_name(db, role_name)
        if not role:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Role '{role_name}' does not exist"
            )
        user.role_id = role.id
        db.commit()
        db.refresh(user)
        return user

    def remove_role(self, db: Session, *, user_id: UUID) -> User:
        user = self.get_user_by_id(db, user_id)
        user.role_id = None
        db.commit()
        db.refresh(user)
        return user

user_service = UserService()
