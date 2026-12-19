from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import PermissionChecker
from app.models.models import Permission
from app.repositories.role_repository import permission_repository
from app.schemas.role import PermissionResponse

router = APIRouter(prefix="/permissions", tags=["Permissions Management"])

@router.get("/", response_model=List[PermissionResponse])
def get_permissions(
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    return permission_repository.get_multi(db, limit=100)

@router.post("/", response_model=PermissionResponse, status_code=status.HTTP_201_CREATED)
def create_permission(
    name: str,
    description: str = None,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    existing = permission_repository.get_by_name(db, name)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Permission already exists"
        )
    perm = Permission(name=name.lower(), description=description)
    return permission_repository.create(db, obj_in=perm)

@router.delete("/{permission_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_permission(
    permission_id: UUID,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    perm = permission_repository.remove(db, id=permission_id)
    if not perm:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permission not found"
        )
