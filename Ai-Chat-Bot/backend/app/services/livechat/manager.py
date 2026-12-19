import logging
from typing import Dict, Any, List, Optional
from uuid import UUID
from sqlalchemy.orm import Session

from app.models.models import Conversation, User

logger = logging.getLogger(__name__)

class LiveChatManager:
    async def escalate_to_human(self, db: Session, conversation_id: UUID) -> Conversation:
        """Puts conversation in manual human agent answering mode."""
        conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if not conv:
            raise ValueError("Conversation not found")
        
        conv.mode = "human"
        db.commit()
        db.refresh(conv)
        logger.info(f"Conversation {conversation_id} escalated to human agent.")
        return conv

    async def restore_ai_takeover(self, db: Session, conversation_id: UUID) -> Conversation:
        """Restores AI auto-reply functionality on the conversation."""
        conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if not conv:
            raise ValueError("Conversation not found")
        
        conv.mode = "ai"
        db.commit()
        db.refresh(conv)
        logger.info(f"Conversation {conversation_id} taken back by AI Engine.")
        return conv

    async def assign_agent(self, db: Session, conversation_id: UUID, agent_id: UUID) -> Conversation:
        """Assigns ticket responsibility to a specific user agent."""
        conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if not conv:
            raise ValueError("Conversation not found")
        
        agent = db.query(User).filter(User.id == agent_id).first()
        if not agent:
            raise ValueError("Agent user not found")
            
        conv.assigned_to = agent_id
        db.commit()
        db.refresh(conv)
        logger.info(f"Conversation {conversation_id} assigned to agent {agent.first_name} {agent.last_name}.")
        return conv

    def get_live_tickets(self, db: Session, org_id: UUID) -> List[Conversation]:
        """Lists active conversations configured in human mode or explicitly assigned."""
        return db.query(Conversation).filter(
            Conversation.organization_id == org_id,
            (Conversation.mode == "human") | (Conversation.assigned_to != None)
        ).all()

live_chat_manager = LiveChatManager()
