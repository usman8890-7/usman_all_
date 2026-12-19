from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List
from app.core.database import get_db
from app.dependencies.auth import PermissionChecker
from app.models.models import Role, Permission
from app.repositories.role_repository import role_repository, permission_repository
from app.schemas.role import RoleResponse, RoleCreate, RoleUpdate
from app.services.user_service import user_service

router = APIRouter(prefix="/roles", tags=["Roles Management"])

@router.get("/", response_model=List[RoleResponse])
def get_roles(
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    return role_repository.get_multi(db, limit=100)

@router.get("/{role_id}", response_model=RoleResponse)
def get_role_by_id(
    role_id: UUID,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    role = role_repository.get(db, role_id)
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found"
        )
    return role

@router.post("/", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RoleCreate,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    existing = role_repository.get_by_name(db, payload.name)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role name already exists"
        )
        
    permissions = []
    for perm_name in payload.permissions:
        perm = permission_repository.get_by_name(db, perm_name)
        if not perm:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Permission '{perm_name}' does not exist"
            )
        permissions.append(perm)
        
    role = Role(
        name=payload.name.lower().replace(" ", "_"),
        description=payload.description,
        permissions=permissions
    )
    return role_repository.create(db, obj_in=role)

@router.put("/{role_id}", response_model=RoleResponse)
def update_role(
    role_id: UUID,
    payload: RoleUpdate,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    role = role_repository.get(db, role_id)
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found"
        )
        
    permissions = []
    for perm_name in payload.permissions:
        perm = permission_repository.get_by_name(db, perm_name)
        if not perm:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Permission '{perm_name}' does not exist"
            )
        permissions.append(perm)
        
    role.description = payload.description or role.description
    role.permissions = permissions
    db.commit()
    db.refresh(role)
    return role

@router.delete("/{role_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_role(
    role_id: UUID,
    current_user = Depends(PermissionChecker(["manage_settings"])),
    db: Session = Depends(get_db)
):
    role = role_repository.remove(db, id=role_id)
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found"
        )

@router.post("/assign", response_model=RoleResponse)
def assign_role_to_user(
    user_id: UUID,
    role_name: str,
    current_user = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    user = user_service.assign_role(db, user_id=user_id, role_name=role_name)
    return user.role

@router.post("/remove")
def remove_role_from_user(
    user_id: UUID,
    current_user = Depends(PermissionChecker(["manage_users"])),
    db: Session = Depends(get_db)
):
    user_service.remove_role(db, user_id=user_id)
    return {"detail": "Role removed successfully from user."}
