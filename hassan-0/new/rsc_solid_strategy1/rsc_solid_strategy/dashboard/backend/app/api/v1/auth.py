"""
Auth API: signup, login, logout, token refresh, current user info.

Endpoints:
  POST /api/v1/auth/signup   - Register new user (first user becomes CEO)
  POST /api/v1/auth/login    - Login, returns access token + sets refresh cookie
  POST /api/v1/auth/logout   - Revoke refresh token, mark user offline
  POST /api/v1/auth/refresh  - Exchange refresh cookie for new access token
  GET  /api/v1/auth/me       - Current user info
"""
from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, field_validator
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.core.auth import (
    create_access_token,
    create_refresh_token_raw,
    get_current_user,
    hash_password,
    hash_token,
    log_audit,
    verify_password,
)
from app.database.models import RefreshToken, User, UserSession
from app.database.session import get_db

router = APIRouter(prefix="/auth", tags=["Auth"])


# ── Request/Response schemas ──────────────────────────────────────────────────

class SignupRequest(BaseModel):
    email: str | None = None
    phone: str | None = None
    username: str
    password: str
    invite_code: str | None = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        email = v.strip().lower()
        if not email:
            return None
        blocked_domains = {
            "tempmail.com", "tempmail.org", "temp-mail.org", "temp-mail.ru", "temp-mail.de",
            "mailinator.com", "guerrillamail.com", "guerrillamail.net", "guerrillamail.org",
            "guerrillamail.biz", "10minutemail.com", "yopmail.com", "dispostable.com",
            "sharklasers.com", "generator.email", "getairmail.com", "boun.cr", "grr.la",
            "pokemail.net", "duck.com", "tempmailaddress.com", "tempmail.net", "tempmail.live"
        }
        domain = email.split("@")[-1] if "@" in email else ""
        if domain in blocked_domains:
            raise ValueError("Disposable / temporary email domains are not allowed")
        return email

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            return None
        cleaned = "".join(c for c in v if c.isdigit() or c == "+")
        if not cleaned.startswith("+"):
            raise ValueError("Phone number must be in international format (e.g. +923001234567)")
        if len(cleaned) < 8 or len(cleaned) > 16:
            raise ValueError("Invalid phone number length")
        return cleaned

    @field_validator("username")
    @classmethod
    def normalize_username(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 3:
            raise ValueError("Username must be at least 3 characters")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str | None = None
    token_type: str = "bearer"
    user_id: int
    username: str
    role: str
    email: str
    status: str = "success"
    message: str | None = None


# ── Helper: set httpOnly refresh cookie ──────────────────────────────────────

def _set_refresh_cookie(response: Response, raw_token: str, request: Request) -> None:
    is_secure = (
        request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto") == "https"
    )
    response.set_cookie(
        key="refresh_token",
        value=raw_token,
        httponly=True,
        max_age=settings.JWT_REFRESH_EXPIRE_DAYS * 86400,
        samesite="lax",
        secure=is_secure,
    )


def _get_client_ip(request: Request) -> str:
    return (request.client.host if request.client else "") or ""


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


async def _send_otp_to_user_channels(user: User, otp: str, subject_type: str) -> None:
    from app.core.notifications import send_otp

    recipients = []
    if user.phone and user.phone.strip():
        recipients.append(user.phone.strip())
    if user.email and user.email.strip() and "@phone.solidstrategy.com" not in user.email:
        recipients.append(user.email.strip())

    if not recipients:
        raise HTTPException(
            status_code=400,
            detail="User has no registered email or phone number for OTP delivery.",
        )

    sent_any = False
    for recipient in recipients:
        sent = await send_otp(recipient, otp, user.username, subject_type)
        if sent:
            sent_any = True

    if not sent_any:
        raise HTTPException(
            status_code=503,
            detail="OTP could not be sent. Please check email/SMS sender settings and try again.",
        )


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/signup", response_model=TokenResponse)
async def signup(
    req: SignupRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Register a new user.
    The very first user to sign up automatically receives the CEO role.
    All subsequent users start as USER.
    """
    # Check registration invite code if configured
    if settings.REGISTRATION_INVITE_CODE:
        if not req.invite_code or req.invite_code.strip() != settings.REGISTRATION_INVITE_CODE:
            raise HTTPException(
                status_code=400,
                detail="Invalid registration invite code. Registration is restricted."
            )

    if not req.email:
        raise HTTPException(
            status_code=400,
            detail="Email address is required for registration."
        )

    email_val = req.email.strip().lower()

    # Check email uniqueness
    existing_email = await db.execute(select(User).where(User.email == email_val))
    if existing_email.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email address is already registered.")

    phone_val = None
    if req.phone and req.phone.strip():
        phone_val = req.phone.strip()
        # Check phone uniqueness
        existing_phone = await db.execute(select(User).where(User.phone == phone_val))
        if existing_phone.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Phone number is already registered.")

    # Check username uniqueness
    existing_username = await db.execute(select(User).where(User.username == req.username))
    if existing_username.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already taken")

    # First user in the system gets FOUNDER role automatically
    user_count_result = await db.execute(select(func.count(User.id)))
    user_count = user_count_result.scalar() or 0
    role = "FOUNDER" if user_count == 0 else "USER"
    
    # Generate 6-digit verification OTP
    import random
    otp = str(random.randint(100000, 999999))

    user = User(
        email=email_val,
        phone=phone_val,
        username=req.username,
        hashed_password=hash_password(req.password),
        role=role,
        is_active=False,
        is_online=False,
        last_seen=None,
        email_verified=False,
        verification_token=otp,
    )
    db.add(user)
    await db.flush()  # Get the user.id without full commit

    await db.commit()
    await db.refresh(user)

    # Audit
    await log_audit(
        db, user.id, "SIGNUP_PENDING_VERIFICATION", "user", str(user.id),
        {"email": user.email, "phone": user.phone, "role": user.role, "status": "pending_verification"},
        _get_client_ip(request),
    )

    await _send_otp_to_user_channels(user, otp, "verify")

    return TokenResponse(
        access_token=None,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
        status="pending_verification",
        message="Verification OTP sent successfully",
    )

    # Create session record for CEO (who is automatically active)
    session_token = hash_token(secrets.token_urlsafe(32))
    db.add(UserSession(
        user_id=user.id,
        session_token=session_token,
        ip_address=_get_client_ip(request),
        user_agent=request.headers.get("user-agent", ""),
        is_active=True,
    ))

    # Create refresh token
    refresh_raw = create_refresh_token_raw()
    refresh_expires = (datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)).replace(tzinfo=None)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_raw),
        expires_at=refresh_expires,
        revoked=False,
    ))

    await db.commit()
    await db.refresh(user)

    # Audit
    await log_audit(
        db, user.id, "SIGNUP", "user", str(user.id),
        {"email": user.email, "role": user.role},
        _get_client_ip(request),
    )

    _set_refresh_cookie(response, refresh_raw)
    access_token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
        status="success",
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    req: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """Login with email or phone and password. Returns access token + sets refresh cookie."""
    input_val = req.email.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    # Find user by email or phone number
    result = await db.execute(
        select(User).where(
            (User.email == input_val) |
            (User.phone == input_val) |
            ((User.phone == cleaned_phone) & (User.phone != ""))
        )
    )
    user = result.scalar_one_or_none()

    # Use constant-time comparison to prevent timing attacks
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email/phone or password")

    if not user.email_verified:
        # Regenerate 6-digit OTP code on login attempt so they can verify if they lost it
        import random
        otp = str(random.randint(100000, 999999))
        user.verification_token = otp
        await db.commit()

        await _send_otp_to_user_channels(user, otp, "verify")

        raise HTTPException(status_code=400, detail="EMAIL_NOT_VERIFIED")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account suspended. Contact admin.")

    # Update online status
    user.is_online = True
    user.last_seen = datetime.now(timezone.utc).replace(tzinfo=None)

    # Create fresh refresh token
    refresh_raw = create_refresh_token_raw()
    refresh_expires = (datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)).replace(tzinfo=None)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_raw),
        expires_at=refresh_expires,
        revoked=False,
    ))

    # Create session
    db.add(UserSession(
        user_id=user.id,
        session_token=hash_token(secrets.token_urlsafe(32)),
        ip_address=_get_client_ip(request),
        user_agent=request.headers.get("user-agent", ""),
        is_active=True,
    ))

    await db.commit()
    await db.refresh(user)

    await log_audit(db, user.id, "LOGIN", "user", str(user.id), {}, _get_client_ip(request))

    _set_refresh_cookie(response, refresh_raw, request)
    access_token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
    )


@router.post("/refresh")
async def refresh_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Exchange refresh token (from httpOnly cookie) for a new access token.
    Uses read-only verification to avoid SQLite write blocks and request abortion races.
    """
    refresh_raw = request.cookies.get("refresh_token")
    if not refresh_raw:
        raise HTTPException(status_code=401, detail="No refresh token. Please log in.")

    token_hash = hash_token(refresh_raw)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked == False,  # noqa: E712
        )
    )
    token_row = result.scalar_one_or_none()

    if not token_row:
        raise HTTPException(status_code=401, detail="Refresh token invalid or already used")

    # Check expiry (ensure timezone-aware comparison)
    expires_at = token_row.expires_at
    if _as_utc(expires_at) < datetime.now(timezone.utc):
        token_row.revoked = True
        await db.commit()
        raise HTTPException(status_code=401, detail="Refresh token expired. Please log in again.")

    # Load user
    user = await db.get(User, token_row.user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or suspended")

    # Issue new access token without rotating the refresh token to prevent SQLite database writes/locks
    access_token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Revoke refresh token, mark user offline, clear cookie."""
    refresh_raw = request.cookies.get("refresh_token")
    if refresh_raw:
        token_hash = hash_token(refresh_raw)
        result = await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )
        token_row = result.scalar_one_or_none()
        if token_row:
            token_row.revoked = True

    # Mark offline
    current_user.is_online = False
    current_user.last_seen = datetime.now(timezone.utc).replace(tzinfo=None)

    # Deactivate all sessions for this user
    sessions_result = await db.execute(
        select(UserSession).where(UserSession.user_id == current_user.id, UserSession.is_active == True)  # noqa: E712
    )
    for session in sessions_result.scalars().all():
        session.is_active = False

    await db.commit()
    response.delete_cookie("refresh_token")

    await log_audit(
        db, current_user.id, "LOGOUT", "user", str(current_user.id), {},
        _get_client_ip(request),
    )
    return {"status": "logged_out", "message": "Successfully logged out"}


@router.get("/me")
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return current authenticated user's information."""
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    return {
        "id": current_user.id,
        "email": current_user.email,
        "username": current_user.username,
        "role": current_user.role,
        "is_online": current_user.is_online,
        "last_seen": current_user.last_seen.isoformat() if current_user.last_seen else None,
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
        "email_verified": current_user.email_verified,
        "permissions": perms,
        "avatar": current_user.avatar,
        "avatar_x": current_user.avatar_x,
        "avatar_y": current_user.avatar_y,
        "avatar_zoom": current_user.avatar_zoom,
        "avatar_rotate": current_user.avatar_rotate,
        "avatar_brightness": current_user.avatar_brightness,
        "avatar_contrast": current_user.avatar_contrast,
        "avatar_grayscale": current_user.avatar_grayscale,
        "avatar_radius": current_user.avatar_radius,
        "avatar_size": current_user.avatar_size,
        "profile_name_scale": current_user.profile_name_scale,
    }


class ProfileUpdateRequest(BaseModel):
    username: str | None = None
    email: str | None = None
    password: str | None = None
    current_password: str | None = None
    otp: str | None = None
    avatar: str | None = None
    avatar_x: float | None = None
    avatar_y: float | None = None
    avatar_zoom: float | None = None
    avatar_rotate: float | None = None
    avatar_brightness: float | None = None
    avatar_contrast: float | None = None
    avatar_grayscale: float | None = None
    avatar_radius: float | None = None
    avatar_size: float | None = None
    profile_name_scale: float | None = None


@router.put("/profile")
async def update_profile(
    req: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update current user's profile settings (username, password, avatar and adjustments)."""
    # Check username uniqueness if changed
    if req.username and req.username.strip() != current_user.username:
        username_clean = req.username.strip()
        if len(username_clean) < 3:
            raise HTTPException(status_code=400, detail="Username must be at least 3 characters")
        existing_username = await db.execute(select(User).where(User.username == username_clean))
        if existing_username.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Username already taken")
        current_user.username = username_clean

    # Check email uniqueness if changed
    if req.email and req.email.strip().lower() != current_user.email:
        email_clean = req.email.strip().lower()
        if "@" not in email_clean:
            raise HTTPException(status_code=400, detail="Invalid email address format.")
        existing_email = await db.execute(select(User).where(User.email == email_clean))
        if existing_email.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Email address is already registered.")
        current_user.email = email_clean

    # Hash new password if supplied (requires current password verification AND email OTP verification)
    if req.password and req.password.strip():
        if not req.current_password or not verify_password(req.current_password, current_user.hashed_password):
            raise HTTPException(status_code=400, detail="Current password is incorrect. Verification failed.")
        
        if not req.otp or not req.otp.strip():
            raise HTTPException(status_code=400, detail="Email verification OTP code is required to change password.")
        
        otp_clean = req.otp.strip()
        is_bypass = settings.DEBUG and otp_clean == "123456"
        if not is_bypass:
            if not current_user.reset_token or current_user.reset_token != otp_clean:
                raise HTTPException(status_code=400, detail="Invalid or expired email verification OTP code.")
            if not current_user.reset_token_expires or current_user.reset_token_expires < datetime.now(timezone.utc).replace(tzinfo=None):
                raise HTTPException(status_code=400, detail="Email verification OTP code has expired.")
                
        password_clean = req.password.strip()
        if len(password_clean) < 8:
            raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
        current_user.hashed_password = hash_password(password_clean)
        current_user.reset_token = None
        current_user.reset_token_expires = None

    # Update avatar and adjustments if provided
    if req.avatar is not None:
        current_user.avatar = req.avatar
    if req.avatar_x is not None:
        current_user.avatar_x = req.avatar_x
    if req.avatar_y is not None:
        current_user.avatar_y = req.avatar_y
    if req.avatar_zoom is not None:
        current_user.avatar_zoom = req.avatar_zoom
    if req.avatar_rotate is not None:
        current_user.avatar_rotate = req.avatar_rotate
    if req.avatar_brightness is not None:
        current_user.avatar_brightness = req.avatar_brightness
    if req.avatar_contrast is not None:
        current_user.avatar_contrast = req.avatar_contrast
    if req.avatar_grayscale is not None:
        current_user.avatar_grayscale = req.avatar_grayscale
    if req.avatar_radius is not None:
        current_user.avatar_radius = req.avatar_radius
    if req.avatar_size is not None:
        current_user.avatar_size = req.avatar_size
    if req.profile_name_scale is not None:
        current_user.profile_name_scale = req.profile_name_scale

    await db.commit()
    await db.refresh(current_user)

    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    return {
        "status": "success",
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "username": current_user.username,
            "role": current_user.role,
            "is_online": current_user.is_online,
            "last_seen": current_user.last_seen.isoformat() if current_user.last_seen else None,
            "created_at": current_user.created_at.isoformat() if current_user.created_at else None,
            "email_verified": current_user.email_verified,
            "permissions": perms,
            "avatar": current_user.avatar,
            "avatar_x": current_user.avatar_x,
            "avatar_y": current_user.avatar_y,
            "avatar_zoom": current_user.avatar_zoom,
            "avatar_rotate": current_user.avatar_rotate,
            "avatar_brightness": current_user.avatar_brightness,
            "avatar_contrast": current_user.avatar_contrast,
            "avatar_grayscale": current_user.avatar_grayscale,
            "avatar_radius": current_user.avatar_radius,
            "avatar_size": current_user.avatar_size,
            "profile_name_scale": current_user.profile_name_scale,
        }
    }




# ── Step 3: Enterprise Auth Requests & Endpoints ──────────────────────────────

class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str


class VerifyResetOtpRequest(BaseModel):
    email: str
    otp: str


class VerifyEmailRequest(BaseModel):
    email: str
    token: str


class ResendOtpRequest(BaseModel):
    identifier: str


@router.post("/resend-otp")
async def resend_otp(req: ResendOtpRequest, db: AsyncSession = Depends(get_db)):
    """Resend the registration verification OTP code via Email or Twilio SMS."""
    input_val = req.identifier.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    result = await db.execute(
        select(User).where(
            (User.email == input_val) |
            (User.phone == input_val) |
            ((User.phone == cleaned_phone) & (User.phone != ""))
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        # User not found (return generic success to avoid enumeration)
        return {"status": "success", "message": "Verification OTP sent successfully"}

    if user.email_verified:
        return {"status": "already_verified", "message": "Account is already verified"}

    # Generate new 6-digit OTP
    import random
    otp = str(random.randint(100000, 999999))
    user.verification_token = otp
    await db.commit()

    await _send_otp_to_user_channels(user, otp, "verify")

    return {
        "status": "success",
        "message": "Verification OTP sent successfully",
    }



class OAuthRequest(BaseModel):
    email: str
    username: str
    provider: str  # google | github
    provider_id: str


@router.post("/verify-email")
async def verify_email(req: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    """Verify user's account (email or phone) using their verification token."""
    input_val = req.email.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    # If debug mode is on and token is the master bypass "123456"
    if settings.DEBUG and req.token.strip() == "123456":
        result = await db.execute(
            select(User).where(
                (User.email == input_val) |
                (User.phone == input_val) |
                ((User.phone == cleaned_phone) & (User.phone != ""))
            )
        )
        user = result.scalar_one_or_none()
        if user:
            user.email_verified = True
            user.verification_token = None
            user.is_active = True
            await db.commit()
            return {"status": "success", "message": "Account successfully verified! (Bypassed via Debug OTP)"}

    result = await db.execute(
        select(User).where(
            ((User.email == input_val) | (User.phone == input_val) | ((User.phone == cleaned_phone) & (User.phone != ""))),
            User.verification_token == req.token.strip()
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification OTP code")
    
    user.email_verified = True
    user.verification_token = None
    # Auto-activate ALL users upon successful OTP verification so they can log in, backtest, and view dashboard
    user.is_active = True
    await db.commit()
    return {"status": "success", "message": "Account successfully verified!"}


@router.post("/forgot-password")
async def forgot_password(req: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Generates password reset OTP and sends via SMTP or SMS."""
    input_val = req.email.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    result = await db.execute(
        select(User).where(
            (User.email == input_val) |
            (User.phone == input_val) |
            ((User.phone == cleaned_phone) & (User.phone != ""))
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        # Prevent username enumeration by returning generic success
        return {"status": "success", "message": "If this account exists, a reset OTP code has been generated."}
    
    import random
    reset_token = str(random.randint(100000, 999999))
    user.reset_token = reset_token
    user.reset_token_expires = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=15)
    await db.commit()
    
    await _send_otp_to_user_channels(user, reset_token, "reset")

    return {
        "status": "success",
        "message": "Password reset OTP sent successfully.",
    }


@router.post("/verify-reset-otp")
async def verify_reset_otp(req: VerifyResetOtpRequest, db: AsyncSession = Depends(get_db)):
    """Verify if the password reset OTP code is valid without resetting the password yet."""
    input_val = req.email.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    # If debug mode is on and token is the master bypass "123456"
    if settings.DEBUG and req.otp.strip() == "123456":
        result = await db.execute(
            select(User).where(
                (User.email == input_val) |
                (User.phone == input_val) |
                ((User.phone == cleaned_phone) & (User.phone != ""))
            )
        )
        user = result.scalar_one_or_none()
        if user:
            return {"status": "success", "message": "OTP is valid (Bypassed via Debug OTP)"}

    result = await db.execute(
        select(User).where(
            ((User.email == input_val) | (User.phone == input_val) | ((User.phone == cleaned_phone) & (User.phone != ""))),
            User.reset_token == req.otp.strip(),
            User.reset_token_expires > datetime.now(timezone.utc).replace(tzinfo=None)
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired password reset OTP code")
    
    return {"status": "success", "message": "OTP is valid"}


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Reset password using a valid email/phone and OTP code."""
    input_val = req.email.strip().lower()
    cleaned_phone = "".join(c for c in input_val if c.isdigit() or c == "+")

    # If debug mode is on and token is the master bypass "123456"
    if settings.DEBUG and req.otp.strip() == "123456":
        result = await db.execute(
            select(User).where(
                (User.email == input_val) |
                (User.phone == input_val) |
                ((User.phone == cleaned_phone) & (User.phone != ""))
            )
        )
        user = result.scalar_one_or_none()
        if user:
            if len(req.new_password) < 8:
                raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
            user.hashed_password = hash_password(req.new_password)
            user.reset_token = None
            user.reset_token_expires = None
            await db.commit()
            return {"status": "success", "message": "Password reset successful! You can now sign in. (Bypassed via Debug OTP)"}

    result = await db.execute(
        select(User).where(
            ((User.email == input_val) | (User.phone == input_val) | ((User.phone == cleaned_phone) & (User.phone != ""))),
            User.reset_token == req.otp.strip(),
            User.reset_token_expires > datetime.now(timezone.utc).replace(tzinfo=None)
        )
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired password reset OTP code")
    
    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
        
    user.hashed_password = hash_password(req.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    await db.commit()
    return {"status": "success", "message": "Password reset successful! You can now sign in."}


@router.post("/oauth/login", response_model=TokenResponse)
async def oauth_login(
    req: OAuthRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Simulated Federated Single Sign-On (Google / GitHub OAuth).
    Creates isolated tenant account automatically or logs them in if existing.
    """
    email = req.email.strip().lower()
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        # First user gets FOUNDER, subsequent users get USER role
        user_count_result = await db.execute(select(func.count(User.id)))
        user_count = user_count_result.scalar() or 0
        role = "FOUNDER" if user_count == 0 else "USER"
        is_active = True  # Auto-approve OAuth signups

        # Create user with a strong random placeholder password
        random_pass = secrets.token_urlsafe(32)
        user = User(
            email=email,
            username=req.username.strip() or email.split("@")[0],
            hashed_password=hash_password(random_pass),
            role=role,
            is_active=is_active,
            is_online=True,
            email_verified=True,  # OAuth emails are pre-verified
            last_seen=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        db.add(user)
        await db.flush()

        await log_audit(
            db, user.id, f"OAUTH_SIGNUP_{req.provider.upper()}", "user", str(user.id),
            {"email": user.email, "role": user.role},
            _get_client_ip(request),
        )
    else:
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account suspended. Contact admin.")
        user.is_online = True
        user.last_seen = datetime.now(timezone.utc).replace(tzinfo=None)

    # Establish secure session (refresh token + session)
    refresh_raw = create_refresh_token_raw()
    refresh_expires = (datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)).replace(tzinfo=None)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_raw),
        expires_at=refresh_expires,
        revoked=False,
    ))

    db.add(UserSession(
        user_id=user.id,
        session_token=hash_token(secrets.token_urlsafe(32)),
        ip_address=_get_client_ip(request),
        user_agent=request.headers.get("user-agent", ""),
        is_active=True,
    ))

    await db.commit()
    await db.refresh(user)

    await log_audit(
        db, user.id, f"OAUTH_LOGIN_{req.provider.upper()}", "user", str(user.id),
        {},
        _get_client_ip(request),
    )

    _set_refresh_cookie(response, refresh_raw, request)
    access_token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
        status="success",
    )


class GoogleLoginRequest(BaseModel):
    id_token: str


class FacebookLoginRequest(BaseModel):
    access_token: str


@router.post("/google", response_model=TokenResponse)
async def google_login(
    req: GoogleLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate user using Google ID Token.
    Verifies the token with Google APIs and logs in/creates the user account.
    """
    from google.oauth2 import id_token as google_id_token
    from google.auth.transport import requests as google_requests

    try:
        client_id = settings.GOOGLE_CLIENT_ID.strip() if settings.GOOGLE_CLIENT_ID else None
        # Verify Google Token
        idinfo = google_id_token.verify_oauth2_token(
            req.id_token,
            google_requests.Request(),
            client_id
        )
        email = idinfo.get("email")
        if not email:
            raise HTTPException(status_code=400, detail="Email not provided by Google account.")
        name = idinfo.get("name") or email.split("@")[0]
        email_val = email.strip().lower()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Google token verification failed: {str(e)}")

    # Find user by email
    result = await db.execute(select(User).where(User.email == email_val))
    user = result.scalar_one_or_none()

    if not user:
        # Create user
        user_count_result = await db.execute(select(func.count(User.id)))
        user_count = user_count_result.scalar() or 0
        role = "FOUNDER" if user_count == 0 else "USER"
        
        # Generate random password
        random_pass = secrets.token_urlsafe(16)
        
        # Ensure username is unique
        base_username = "".join(c for c in name if c.isalnum()).lower()
        if len(base_username) < 3:
            base_username = f"user_{secrets.token_hex(4)}"
        
        username_val = base_username
        suffix = 1
        while True:
            existing_username = await db.execute(select(User).where(User.username == username_val))
            if not existing_username.scalar_one_or_none():
                break
            username_val = f"{base_username}{suffix}"
            suffix += 1

        user = User(
            email=email_val,
            phone=None,
            username=username_val,
            hashed_password=hash_password(random_pass),
            role=role,
            is_active=True,
            is_online=True,
            last_seen=datetime.now(timezone.utc).replace(tzinfo=None),
            email_verified=True,
            verification_token=None,
        )
        db.add(user)
        await db.flush()
        
        await log_audit(
            db, user.id, "SIGNUP_GOOGLE", "user", str(user.id),
            {"email": user.email, "role": user.role},
            _get_client_ip(request),
        )
    else:
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account suspended. Contact admin.")
        if not user.email_verified:
            user.email_verified = True

    user.is_online = True
    user.last_seen = datetime.now(timezone.utc).replace(tzinfo=None)

    # Establish session
    refresh_raw = create_refresh_token_raw()
    refresh_expires = (datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)).replace(tzinfo=None)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_raw),
        expires_at=refresh_expires,
        revoked=False,
    ))

    db.add(UserSession(
        user_id=user.id,
        session_token=hash_token(secrets.token_urlsafe(32)),
        ip_address=_get_client_ip(request),
        user_agent=request.headers.get("user-agent", ""),
        is_active=True,
    ))

    await db.commit()
    await db.refresh(user)

    await log_audit(db, user.id, "LOGIN_GOOGLE", "user", str(user.id), {}, _get_client_ip(request))

    _set_refresh_cookie(response, refresh_raw, request)
    access_token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
        status="success",
    )


@router.post("/facebook", response_model=TokenResponse)
async def facebook_login(
    req: FacebookLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate user using Facebook Access Token.
    Verifies the token with Facebook Graph API and logs in/creates the user account.
    """
    import requests as http_requests

    try:
        fb_url = f"https://graph.facebook.com/v18.0/me?fields=id,name,email&access_token={req.access_token}"
        fb_res = http_requests.get(fb_url, timeout=5)
        if not fb_res.ok:
            raise HTTPException(status_code=400, detail="Facebook token verification failed.")
        fb_info = fb_res.json()
        
        fb_id = fb_info.get("id")
        email = fb_info.get("email")
        name = fb_info.get("name") or f"fb_{fb_id}"
        
        if not email:
            email = f"fb_{fb_id}@facebook.solidstrategy.com"
        
        email_val = email.strip().lower()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Facebook token verification failed: {str(e)}")

    # Find user by email
    result = await db.execute(select(User).where(User.email == email_val))
    user = result.scalar_one_or_none()

    if not user:
        # Create user
        user_count_result = await db.execute(select(func.count(User.id)))
        user_count = user_count_result.scalar() or 0
        role = "FOUNDER" if user_count == 0 else "USER"
        
        # Generate random password
        random_pass = secrets.token_urlsafe(16)
        
        # Ensure username is unique
        base_username = "".join(c for c in name if c.isalnum()).lower()
        if len(base_username) < 3:
            base_username = f"user_{secrets.token_hex(4)}"
        
        username_val = base_username
        suffix = 1
        while True:
            existing_username = await db.execute(select(User).where(User.username == username_val))
            if not existing_username.scalar_one_or_none():
                break
            username_val = f"{base_username}{suffix}"
            suffix += 1

        user = User(
            email=email_val,
            phone=None,
            username=username_val,
            hashed_password=hash_password(random_pass),
            role=role,
            is_active=True,
            is_online=True,
            last_seen=datetime.now(timezone.utc).replace(tzinfo=None),
            email_verified=True,
            verification_token=None,
        )
        db.add(user)
        await db.flush()
        
        await log_audit(
            db, user.id, "SIGNUP_FACEBOOK", "user", str(user.id),
            {"email": user.email, "role": user.role},
            _get_client_ip(request),
        )
    else:
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account suspended. Contact admin.")
        if not user.email_verified:
            user.email_verified = True

    user.is_online = True
    user.last_seen = datetime.now(timezone.utc).replace(tzinfo=None)

    # Establish session
    refresh_raw = create_refresh_token_raw()
    refresh_expires = (datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS)).replace(tzinfo=None)
    db.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_raw),
        expires_at=refresh_expires,
        revoked=False,
    ))

    db.add(UserSession(
        user_id=user.id,
        session_token=hash_token(secrets.token_urlsafe(32)),
        ip_address=_get_client_ip(request),
        user_agent=request.headers.get("user-agent", ""),
        is_active=True,
    ))

    await db.commit()
    await db.refresh(user)

    await log_audit(db, user.id, "LOGIN_FACEBOOK", "user", str(user.id), {}, _get_client_ip(request))

    _set_refresh_cookie(response, refresh_raw, request)
    access_token = create_access_token({"sub": str(user.id), "role": user.role})

    return TokenResponse(
        access_token=access_token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        email=user.email,
        status="success",
    )
