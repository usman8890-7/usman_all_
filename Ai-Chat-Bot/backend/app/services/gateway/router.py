import logging
from typing import Dict, Any, Optional
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models.models import Channel, Contact, Conversation, Message
from app.services.ai_engine.rag_service import rag_engine
from app.schemas.chat import AISettings

logger = logging.getLogger(__name__)

# Forward-declare webhook dispatcher to avoid circular import issues
async def dispatch_webhook(db: Session, organization_id: UUID, event_type: str, payload: Dict[str, Any]):
    try:
        from app.services.webhooks.manager import webhook_manager
        await webhook_manager.dispatch_event(db, organization_id, event_type, payload)
    except Exception as err:
        logger.error(f"Failed to dispatch webhook event {event_type}: {err}")


def get_or_create_contact(
    db: Session, 
    org_id: UUID, 
    workspace_id: Optional[UUID], 
    channel: str, 
    external_id: str, 
    display_name: Optional[str] = None
) -> Contact:
    contact = db.query(Contact).filter(
        Contact.organization_id == org_id,
        Contact.channel == channel,
        Contact.external_id == external_id
    ).first()
    
    if not contact:
        contact = Contact(
            organization_id=org_id,
            workspace_id=workspace_id,
            channel=channel,
            external_id=external_id,
            display_name=display_name or f"User-{external_id[:8]}",
            status="online"
        )
        db.add(contact)
        db.commit()
        db.refresh(contact)
    return contact


def get_or_create_conversation(
    db: Session, 
    org_id: UUID, 
    workspace_id: Optional[UUID], 
    contact: Contact, 
    channel_id: Optional[UUID]
) -> Conversation:
    conv = db.query(Conversation).filter(
        Conversation.organization_id == org_id,
        Conversation.contact_id == contact.id,
        Conversation.status == "active"
    ).order_by(Conversation.created_at.desc()).first()

    if not conv:
        conv = Conversation(
            organization_id=org_id,
            workspace_id=workspace_id,
            contact_id=contact.id,
            channel_id=channel_id,
            title=f"Chat via {contact.channel.capitalize()}",
            mode="ai",
            status="active"
        )
        db.add(conv)
        contact.conversation_count += 1
        db.commit()
        db.refresh(conv)
    return conv


class ConversationRouter:
    async def handle_incoming_message(
        self,
        db: Session,
        organization_id: UUID,
        workspace_id: Optional[UUID],
        channel_type: str,
        external_id: str,
        content: str,
        display_name: Optional[str] = None
    ) -> Dict[str, Any]:
        # 1. Resolve Channel Config
        channel = db.query(Channel).filter(
            Channel.organization_id == organization_id,
            Channel.type == channel_type,
            Channel.is_enabled == True
        ).first()

        # 2. Resolve Contact
        contact = get_or_create_contact(db, organization_id, workspace_id, channel_type, external_id, display_name)
        contact.last_seen = datetime.now(timezone.utc)
        db.commit()

        # 3. Resolve Conversation Thread
        conv = get_or_create_conversation(db, organization_id, workspace_id, contact, channel.id if channel else None)

        # 4. Save user message to database
        user_msg = Message(
            conversation_id=conv.id,
            role="user",
            content=content
        )
        db.add(user_msg)
        db.commit()
        db.refresh(user_msg)

        # 5. Dispatch Webhook Event (incoming)
        await dispatch_webhook(db, organization_id, "message.received", {
            "message_id": str(user_msg.id),
            "conversation_id": str(conv.id),
            "contact_id": str(contact.id),
            "role": "user",
            "content": content,
            "channel": channel_type
        })

        # 6. If conversation mode is Human, do not respond automatically
        if conv.mode == "human":
            logger.info(f"Conversation {conv.id} is in human mode. Skipping AI reply.")
            return {
                "status": "received",
                "conversation_id": str(conv.id),
                "mode": "human",
                "response": None
            }

        # 7. Execute RAG query (using default AISettings)
        settings = AISettings()
        bot_response_msg = rag_engine.process_chat_message(
            db=db,
            organization_id=organization_id,
            user_id=None,  # System bot response
            conversation_id=conv.id,
            question=content,
            settings=settings,
            workspace_id=workspace_id
        )

        # 8. Send reply via channel adapter if not website
        if channel_type.lower() != "website":
            try:
                from app.services.gateway.adapters.plugins import get_channel_adapter
                adapter = get_channel_adapter(channel_type)
                await adapter.send_message(
                    channel_id=str(channel.id) if channel else "mock",
                    to_external_id=external_id,
                    content=bot_response_msg.content
                )
            except Exception as err:
                logger.error(f"Error executing channel adapter send: {err}")

        # 9. Dispatch Webhook Event (outgoing reply)
        await dispatch_webhook(db, organization_id, "message.sent", {
            "message_id": str(bot_response_msg.id),
            "conversation_id": str(conv.id),
            "contact_id": str(contact.id),
            "role": "assistant",
            "content": bot_response_msg.content,
            "channel": channel_type
        })

        return {
            "status": "replied",
            "conversation_id": str(conv.id),
            "mode": "ai",
            "response": bot_response_msg.content
        }

conversation_router = ConversationRouter()
