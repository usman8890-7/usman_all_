import re
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import User, RefreshToken, UserSession, Role
from app.repositories.user_repository import user_repository
from app.repositories.role_repository import role_repository
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token
from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse, ResetPasswordRequest
from app.schemas.user import PasswordUpdate
from app.services.audit_service import audit_service
from app.core.config import settings

PASSWORD_REGEX = r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$"

class AuthService:
    def validate_password_strength(self, password: str):
        if not re.match(PASSWORD_REGEX, password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character."
            )

    def register(self, db: Session, *, obj_in: RegisterRequest, ip_address: str = None) -> User:
        existing = user_repository.get_by_email(db, obj_in.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists."
            )

        self.validate_password_strength(obj_in.password)
        hashed_password = get_password_hash(obj_in.password)
        
        # Default role is user
        role = role_repository.get_by_name(db, "user")
        if not role:
            # Fallback seed role if database not fully seeded yet
            role = Role(name="user", description="Default platform user")
            db.add(role)
            db.commit()
            db.refresh(role)

        new_user = User(
            first_name=obj_in.first_name,
            last_name=obj_in.last_name,
            email=obj_in.email,
            company=obj_in.company,
            job_title=obj_in.job_title,
            password_hash=hashed_password,
            role_id=role.id,
            status="active",
            is_active=True,
            is_deleted=False
        )
        user = user_repository.create(db, obj_in=new_user)
        audit_service.log(db, user_id=user.id, action="register", ip_address=ip_address, details=f"Registered email: {user.email}")
        return user

    def login(self, db: Session, *, credentials: LoginRequest, ip_address: str = None, user_agent: str = None) -> TokenResponse:
        user = user_repository.get_by_email(db, credentials.email)
        if not user or not verify_password(credentials.password, user.password_hash):
            audit_service.log(db, action="failed_login", ip_address=ip_address, details=f"Failed login attempt for email: {credentials.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password"
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is deactivated"
            )

        # Log User Session
        user.last_login = datetime.now(timezone.utc)
        db.add(UserSession(user_id=user.id, ip_address=ip_address, user_agent=user_agent))
        db.commit()

        # Tokens creation
        access_token = create_access_token(user.id)
        refresh_token_str = create_refresh_token(user.id)

        # Save refresh token in database
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        db.add(RefreshToken(user_id=user.id, token=refresh_token_str, expires_at=expires_at))
        db.commit()

        audit_service.log(db, user_id=user.id, action="login", ip_address=ip_address)

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token_str,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=user
        )

    def logout(self, db: Session, *, refresh_token: str) -> None:
        db_token = db.query(RefreshToken).filter(RefreshToken.token == refresh_token).first()
        if db_token:
            db_token.is_blacklisted = True
            db.commit()
            audit_service.log(db, user_id=db_token.user_id, action="logout")

    def refresh_session(self, db: Session, *, refresh_token: str) -> TokenResponse:
        db_token = db.query(RefreshToken).filter(RefreshToken.token == refresh_token).first()
        if not db_token or db_token.is_blacklisted or db_token.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token"
            )

        # Token Rotation: Blacklist current token
        db_token.is_blacklisted = True
        db.commit()

        user = user_repository.get(db, db_token.user_id)
        if not user or not user.is_active or user.is_deleted:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account inactive or deleted"
            )

        # Generate new tokens
        new_access_token = create_access_token(user.id)
        new_refresh_token_str = create_refresh_token(user.id)

        # Save new refresh token
        new_expires_at = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        db.add(RefreshToken(user_id=user.id, token=new_refresh_token_str, expires_at=new_expires_at))
        db.commit()

        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_refresh_token_str,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=user
        )

    def change_password(self, db: Session, *, user: User, obj_in: PasswordUpdate) -> None:
        if not verify_password(obj_in.current_password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Incorrect current password"
            )

        if obj_in.new_password != obj_in.new_password_confirm:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="New password confirmation does not match"
            )

        self.validate_password_strength(obj_in.new_password)
        user.password_hash = get_password_hash(obj_in.new_password)
        db.commit()
        audit_service.log(db, user_id=user.id, action="change_password")

    def forgot_password(self, db: Session, *, email: str) -> None:
        # Prepare architecture
        user = user_repository.get_by_email(db, email)
        if user:
            audit_service.log(db, user_id=user.id, action="forgot_password_request")

    def reset_password(self, db: Session, *, obj_in: ResetPasswordRequest) -> None:
        user = user_repository.get_by_email(db, obj_in.email)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User email not found"
            )

        # For the mock reset token, we'll accept 'valid-mock-token' as standard
        if obj_in.token != "valid-mock-token":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset token"
            )

        if obj_in.new_password != obj_in.new_password_confirm:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Passwords do not match"
            )

        self.validate_password_strength(obj_in.new_password)
        user.password_hash = get_password_hash(obj_in.new_password)
        db.commit()
        audit_service.log(db, user_id=user.id, action="reset_password_completed")

auth_service = AuthService()
