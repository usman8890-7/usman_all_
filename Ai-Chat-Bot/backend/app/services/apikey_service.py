import secrets
import hashlib
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import APIKey
from app.repositories.apikey_repository import apikey_repository

class APIKeyService:
    def _hash_key(self, api_key: str) -> str:
        return hashlib.sha256(api_key.encode()).hexdigest()

    def generate_api_key(
        self,
        db: Session,
        organization_id: UUID,
        *,
        name: str,
        workspace_id: Optional[UUID] = None,
        permissions: Optional[List[str]] = None,
        expires_in_days: Optional[int] = None
    ) -> Tuple[APIKey, str]:
        # Generate raw key
        raw_token = secrets.token_hex(24)
        api_key_str = f"sk_live_{raw_token}"
        key_prefix = api_key_str[:12] # e.g. "sk_live_a1b2"
        key_hash = self._hash_key(api_key_str)

        expires_at = None
        if expires_in_days:
            expires_at = datetime.now(timezone.utc) + timedelta(days=expires_in_days)

        db_obj = APIKey(
            organization_id=organization_id,
            workspace_id=workspace_id,
            name=name,
            key_hash=key_hash,
            key_prefix=key_prefix,
            permissions=permissions or [],
            expires_at=expires_at,
            is_active=True
        )
        created_key = apikey_repository.create(db, obj_in=db_obj)
        return created_key, api_key_str

    def validate_api_key(self, db: Session, api_key_str: str) -> Optional[APIKey]:
        key_hash = self._hash_key(api_key_str)
        key = apikey_repository.get_by_hash(db, key_hash)
        if not key:
            return None

        # Check expiration
        if key.expires_at and key.expires_at < datetime.now(timezone.utc):
            key.is_active = False
            db.commit()
            return None

        # Update last used
        key.last_used_at = datetime.now(timezone.utc)
        db.commit()
        return key

    def revoke_api_key(self, db: Session, key_id: UUID) -> APIKey:
        key = apikey_repository.get(db, key_id)
        if not key:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="API Key not found"
            )
        key.is_active = False
        db.commit()
        db.refresh(key)
        return key

    def list_api_keys(self, db: Session, organization_id: UUID) -> List[APIKey]:
        return apikey_repository.get_by_org(db, organization_id)

    def delete_api_key(self, db: Session, key_id: UUID) -> APIKey:
        key = apikey_repository.get(db, key_id)
        if not key:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="API Key not found"
            )
        return apikey_repository.remove(db, id=key_id)

apikey_service = APIKeyService()
