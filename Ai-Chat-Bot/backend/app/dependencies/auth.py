from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from uuid import UUID
from app.core.database import get_db
from app.core.security import decode_token
from app.models.models import User
from app.repositories.user_repository import user_repository
from typing import List

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/token")

def get_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    user_id_str = decode_token(token)
    if user_id_str is None:
        raise credentials_exception
        
    try:
        user_id = UUID(user_id_str)
    except ValueError:
        raise credentials_exception

    user = user_repository.get(db, user_id)
    if user is None or user.is_deleted:
        raise credentials_exception
        
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user"
        )
        
    return user

class PermissionChecker:
    def __init__(self, required_permissions: List[str]):
        self.required_permissions = required_permissions

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        if not current_user.role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No role assigned. Access denied."
            )
            
        # Super admin bypasses all permission checks
        if current_user.role.name == "super_admin":
            return current_user

        user_permissions = {p.name for p in current_user.role.permissions}
        for perm in self.required_permissions:
            if perm not in user_permissions:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Missing required permission: {perm}"
                )
                
        return current_user

from fastapi import Header
from app.repositories.organization_repository import organization_member_repository
from app.models.models import OrganizationMember

def get_current_org_membership(
    x_organization_id: UUID = Header(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> OrganizationMember:
    # Super admins bypass membership checks
    if current_user.role and current_user.role.name == "super_admin":
        member = organization_member_repository.get_membership(db, x_organization_id, current_user.id)
        if not member:
            member = OrganizationMember(
                organization_id=x_organization_id,
                user_id=current_user.id,
                role_name="owner",
                status="active"
            )
        return member

    member = organization_member_repository.get_membership(db, x_organization_id, current_user.id)
    if not member or member.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Not an active member of this organization."
        )
    return member

class OrgRoleChecker:
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, membership: OrganizationMember = Depends(get_current_org_membership)) -> OrganizationMember:
        if membership.role_name not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Action requires org roles: {self.allowed_roles}"
            )
        return membership
