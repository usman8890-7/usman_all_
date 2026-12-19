from typing import Optional, List
from sqlalchemy.orm import Session
from uuid import UUID
from app.repositories.base import BaseRepository
from app.models.models import Conversation, Message


def _to_uuid(val):
    if not val:
        return val
    if isinstance(val, UUID):
        return val
    try:
        return UUID(str(val))
    except ValueError:
        return val


class ConversationRepository(BaseRepository[Conversation]):
    def __init__(self):
        super().__init__(Conversation)

    def get_by_org(
        self,
        db: Session,
        organization_id,
        *,
        user_id = None,
        workspace_id = None,
        status: Optional[str] = "active",
        skip: int = 0,
        limit: int = 50
    ) -> List[Conversation]:
        org_id = _to_uuid(organization_id)
        q = db.query(Conversation).filter(Conversation.organization_id == org_id)
        
        if user_id:
            u_id = _to_uuid(user_id)
            q = q.filter(Conversation.user_id == u_id)
        if workspace_id:
            w_id = _to_uuid(workspace_id)
            q = q.filter(Conversation.workspace_id == w_id)
        if status:
            q = q.filter(Conversation.status == status)

        # Sort by pinned first, then updated_at descending
        return q.order_by(Conversation.is_pinned.desc(), Conversation.updated_at.desc()).offset(skip).limit(limit).all()

    def get_by_org_and_id(self, db: Session, organization_id, conversation_id) -> Optional[Conversation]:
        org_id = _to_uuid(organization_id)
        conv_id = _to_uuid(conversation_id)
        return db.query(Conversation).filter(
            Conversation.organization_id == org_id,
            Conversation.id == conv_id
        ).first()


class MessageRepository(BaseRepository[Message]):
    def __init__(self):
        super().__init__(Message)

    def get_by_conversation(self, db: Session, conversation_id) -> List[Message]:
        conv_id = _to_uuid(conversation_id)
        return db.query(Message).filter(
            Message.conversation_id == conv_id
        ).order_by(Message.created_at.asc()).all()


conversation_repository = ConversationRepository()
message_repository = MessageRepository()
