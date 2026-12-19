from sqlalchemy.orm import Session
from app.models.models import AuditLog
from typing import Optional
from uuid import UUID

class AuditService:
    @staticmethod
    def log(
        db: Session,
        *,
        user_id: Optional[UUID] = None,
        action: str,
        ip_address: Optional[str] = None,
        details: Optional[str] = None
    ) -> AuditLog:
        audit_log = AuditLog(
            user_id=user_id,
            action=action,
            ip_address=ip_address,
            details=details
        )
        db.add(audit_log)
        db.commit()
        db.refresh(audit_log)
        return audit_log

audit_service = AuditService()
