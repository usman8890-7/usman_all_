"""
Authentication utilities: JWT creation/decoding, bcrypt hashing,
FastAPI dependencies for current user and role checking, audit logging.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import JWTError, jwt
from fastapi import Depends, HTTPException, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database.models import AuditLog, User
from app.database.session import get_db

ALGORITHM = "HS256"

# Optional bearer — returns None instead of 401 if no token provided.
# This enables backward-compatible mode where old clients without auth still work.
_bearer_optional = HTTPBearer(auto_error=False)


async def resolve_effective_user(
    current_user: Optional[User],
    x_impersonate_user_id: Optional[str] = Header(None, alias="X-Impersonate-User-Id"),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """
    If a FOUNDER/CEO/ADMIN provides X-Impersonate-User-Id header, return that user's
    object instead of the caller's. Regular users cannot impersonate.
    Impersonation obeys strict role weights hierarchy.
    """
    if not x_impersonate_user_id or not current_user:
        return current_user
    # Only governance roles can impersonate lower roles.
    if current_user.role not in ("FOUNDER", "CO_FOUNDER", "CEO", "ADMIN"):
        return current_user
    try:
        target_id = int(x_impersonate_user_id)
    except ValueError:
        return current_user
    target_user = await db.get(User, target_id)
    if not target_user:
        return current_user

    # Strict hierarchy weight check for impersonation
    weights = {
        "FOUNDER": 100,
        "CO_FOUNDER": 90,
        "CEO": 80,
        "ADMIN": 60,
        "MANAGER": 40,
        "USER": 20,
        "VISITOR": 10
    }
    op_weight = weights.get(current_user.role.upper(), 0)
    tg_weight = weights.get(target_user.role.upper(), 0)
    # Operator can only impersonate users of strictly lower role weight
    if op_weight <= tg_weight and current_user.id != target_user.id:
        raise HTTPException(
            status_code=403,
            detail="Impersonation hierarchy violation: cannot impersonate equal or higher role."
        )

    return target_user


# ── Password hashing ─────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    """Hash a plaintext password with bcrypt."""
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plaintext password against its bcrypt hash."""
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


# ── Token utilities ──────────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.JWT_ACCESS_EXPIRE_MIN)
    )
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token_raw() -> str:
    """Generate a cryptographically secure random refresh token string."""
    return secrets.token_urlsafe(64)


def hash_token(token: str) -> str:
    """SHA-256 hash a token for safe DB storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token. Raises 401 on failure."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        return payload
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired access token")


# ── FastAPI dependencies ──────────────────────────────────────────────────────

async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_optional),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    FastAPI dependency — returns the authenticated user.
    Raises HTTP 401 if no valid token is provided.
    """
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated. Please log in.")
    payload = decode_access_token(credentials.credentials)
    user_id: Optional[str] = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Malformed token: missing user id")
    user = await db.get(User, int(user_id))
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account suspended")
    return user


async def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_optional),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """
    FastAPI dependency — returns user if authenticated, None otherwise.
    Used for backward-compatible endpoints that work both with and without auth.
    """
    if not credentials:
        return None
    try:
        return await get_current_user(credentials, db)
    except HTTPException:
        return None


def require_role(*roles: str):
    """
    FastAPI dependency factory — requires one of the given roles.
    FOUNDER role has absolute bypass and is always allowed.
    Usage:  router.get("/admin", dependencies=[Depends(require_role("CEO", "ADMIN"))])
    """
    async def _check(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role == "FOUNDER" or current_user.role in roles:
            return current_user
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required role: {' or '.join(roles)}. Your role: {current_user.role}",
        )
    return _check


async def get_role_permissions(role: str, db: AsyncSession) -> dict:
    """
    Resolve dynamic permissions for the given role from the database.
    FOUNDER hardsafe-override ensures absolute immutable power.
    CEO and other roles are loaded dynamically from the database.
    """
    role_upper = role.upper()
    if role_upper == "FOUNDER":
        return {
            "can_view_dashboard": True,
            "can_run_backtest": True,
            "can_spot_backtest": True,
            "can_access_admin": True,
            "can_manage_bots": True,
            "can_modify_settings": True,
            "can_manage_users": True,
            "can_configure_permissions": True,
        }

    from app.database.models import RolePermission
    try:
        result = await db.execute(select(RolePermission).where(RolePermission.role == role_upper))
        perm = result.scalar_one_or_none()
        if perm:
            return {
                "can_view_dashboard": perm.can_view_dashboard,
                "can_run_backtest": perm.can_run_backtest,
                "can_spot_backtest": perm.can_spot_backtest,
                "can_access_admin": perm.can_access_admin,
                "can_manage_bots": perm.can_manage_bots,
                "can_modify_settings": perm.can_modify_settings,
                "can_manage_users": perm.can_manage_users,
                "can_configure_permissions": perm.can_configure_permissions if role_upper == "FOUNDER" else False,
            }
    except Exception:
        pass

    # Dynamic defaults fallback (failsafe if database record is missing or not seeded yet)
    defaults = {
        "CEO": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
            "can_access_admin": True, "can_manage_bots": True, "can_modify_settings": True,
            "can_manage_users": True, "can_configure_permissions": False
        },
        "CO_FOUNDER": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
            "can_access_admin": True, "can_manage_bots": True, "can_modify_settings": True,
            "can_manage_users": True, "can_configure_permissions": False
        },
        "ADMIN": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
            "can_access_admin": True, "can_manage_bots": True, "can_modify_settings": True,
            "can_manage_users": True, "can_configure_permissions": False
        },
        "MANAGER": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
            "can_access_admin": True, "can_manage_bots": True, "can_modify_settings": False,
            "can_manage_users": False, "can_configure_permissions": False
        },
        "VISITOR": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": False,
            "can_access_admin": False, "can_manage_bots": False, "can_modify_settings": False,
            "can_manage_users": False, "can_configure_permissions": False
        },
        "USER": {
            "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
            "can_access_admin": False, "can_manage_bots": True, "can_modify_settings": True,
            "can_manage_users": False, "can_configure_permissions": False
        }
    }
    return defaults.get(role_upper, {
        "can_view_dashboard": True, "can_run_backtest": True, "can_spot_backtest": True,
        "can_access_admin": False, "can_manage_bots": True, "can_modify_settings": True,
        "can_manage_users": False, "can_configure_permissions": False
    })


def require_permission(permission_name: str):
    """
    FastAPI dependency factory — requires the authenticated user's role to possess
    the specified dynamic permission (resolved from DB or failsafe defaults).
    """
    async def _check(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> User:
        perms = await get_role_permissions(current_user.role, db)
        if not perms.get(permission_name, False):
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Required permission: '{permission_name}' for role '{current_user.role}'."
            )
        return current_user
    return _check


# ── Audit logging ─────────────────────────────────────────────────────────────


async def log_audit(
    db: AsyncSession,
    user_id: Optional[int],
    action: str,
    resource: str = "",
    resource_id: str = "",
    details: Optional[dict] = None,
    ip_address: str = "",
) -> None:
    """Write an audit log entry. Fire-and-forget — errors are silently swallowed."""
    try:
        db.add(AuditLog(
            user_id=user_id,
            action=action,
            resource=resource,
            resource_id=str(resource_id) if resource_id else "",
            details=details or {},
            ip_address=ip_address,
        ))
        await db.commit()
    except Exception:
        pass  # Audit failures must never crash the main flow
