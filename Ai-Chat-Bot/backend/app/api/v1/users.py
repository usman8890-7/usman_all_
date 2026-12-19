from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional, Dict, Any
from app.core.database import get_db
from app.dependencies.auth import PermissionChecker
from app.models.models import User
from app.schemas.user import UserResponse, UserCreate, UserUpdate, PaginatedUserResponse
from app.services.user_service import user_service

router = APIRouter(prefix="/users", tags=["Users Management"])

@router.get("/", response_model=PaginatedUserResponse)
def get_users(
    role_name: Optional[str] = Query(None, description="Filter by Role name"),
    status: Optional[str] = Query(None, description="Filter by status (active, inactive, pending)"),
    query: Optional[str] = Query(None, description="Generic query search (name, email, company)"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    users = user_service.get_users(
        db, role_name=role_name, status=status, query=query, skip=skip, limit=limit
    )
    total = user_service.count_users(
        db, role_name=role_name, status=status, query=query
    )
    return {
        "items": users,
        "total": total,
        "skip": skip,
        "limit": limit
    }

@router.get("/{user_id}", response_model=UserResponse)
def get_user_by_id(
    user_id: UUID,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.get_user_by_id(db, user_id=user_id)

@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.create_user(db, obj_in=payload)

@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.update_user(db, user_id=user_id, obj_in=payload)

@router.delete("/{user_id}", response_model=UserResponse)
def delete_user(
    user_id: UUID,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.delete_user(db, user_id=user_id)

@router.post("/{user_id}/restore", response_model=UserResponse)
def restore_user(
    user_id: UUID,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.restore_user(db, user_id=user_id)

@router.post("/{user_id}/deactivate", response_model=UserResponse)
def deactivate_user(
    user_id: UUID,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.deactivate_user(db, user_id=user_id)

@router.post("/{user_id}/activate", response_model=UserResponse)
def activate_user(
    user_id: UUID,
    current_user: User = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    return user_service.activate_user(db, user_id=user_id)
