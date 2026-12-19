from sqlalchemy.orm import Session
from app.models.models import ApprovalRequest
from datetime import datetime, timezone
from typing import Dict, Any, Optional

class ApprovalService:
    @staticmethod
    def request_approval(
        db: Session,
        organization_id: str,
        action_type: str,
        payload: Dict[str, Any],
        workflow_run_id: Optional[str] = None
    ) -> ApprovalRequest:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        if isinstance(workflow_run_id, str):
            workflow_run_id = uuid.UUID(workflow_run_id)

        req = ApprovalRequest(
            organization_id=organization_id,
            workflow_run_id=workflow_run_id,
            action_type=action_type,
            payload=payload,
            status="pending"
        )
        db.add(req)
        db.commit()
        db.refresh(req)
        return req

    @staticmethod
    def review_request(
        db: Session,
        request_id: str,
        reviewer_member_id: str,
        approved: bool,
        comment: Optional[str] = None
    ) -> Optional[ApprovalRequest]:
        import uuid
        req_uuid = uuid.UUID(request_id) if isinstance(request_id, str) else request_id
        rev_uuid = uuid.UUID(reviewer_member_id) if isinstance(reviewer_member_id, str) else reviewer_member_id

        req = db.query(ApprovalRequest).filter(ApprovalRequest.id == req_uuid).first()
        if not req:
            return None

        req.status = "approved" if approved else "rejected"
        req.reviewer_id = rev_uuid
        req.review_comment = comment
        req.reviewed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(req)
        return req

approval_service = ApprovalService()
