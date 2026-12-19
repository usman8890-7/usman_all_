from typing import List, Dict, Any, Optional
from loguru import logger
from app.repositories.chat_repository import message_repository
from app.models.models import Message, Workspace, Organization
from sqlalchemy.orm import Session


class ShortTermMemory:
    """
    Manages short-term memory (window buffer) for immediate conversation context.
    """
    def __init__(self, window_size: int = 10):
        self.window_size = window_size

    def get_recent_messages(self, db: Session, conversation_id: str) -> List[Dict[str, str]]:
        db_messages = message_repository.get_by_conversation(db, conversation_id)
        recent_messages = db_messages[-self.window_size:] if len(db_messages) > self.window_size else db_messages
        
        return [
            {"role": msg.role, "content": msg.content}
            for msg in recent_messages
        ]


class LongTermMemory:
    """
    Manages summarization and compressed historical context for conversation.
    """
    @staticmethod
    def get_summary(db: Session, conversation_id: str) -> str:
        # In a production system, this could load from a conversation summary field or dedicated memory table.
        # We look for a system-generated summary in the messages or return empty.
        # Let's search if any message contains a summary or load from conversation metadata.
        from app.repositories.chat_repository import conversation_repository
        from uuid import UUID
        try:
            conv = conversation_repository.get(db, UUID(conversation_id))
            if conv and conv.system_prompt and "Summary of past:" in conv.system_prompt:
                return conv.system_prompt
        except Exception as e:
            logger.warning(f"Error loading long term summary: {e}")
        return ""

    @staticmethod
    def save_summary(db: Session, conversation_id: str, summary: str) -> None:
        from app.repositories.chat_repository import conversation_repository
        from uuid import UUID
        try:
            conv = conversation_repository.get(db, UUID(conversation_id))
            if conv:
                # Prepend or store the summary in system prompt or a metadata field
                conv.system_prompt = f"Summary of past: {summary}\n\n{conv.system_prompt or ''}"
                db.commit()
        except Exception as e:
            logger.error(f"Error saving conversation summary: {e}")


class SessionMemory:
    """
    Manages transient session-specific variables in memory or Redis cache.
    """
    def __init__(self):
        self._session_cache: Dict[str, Dict[str, Any]] = {}

    def get_session_data(self, session_id: str) -> Dict[str, Any]:
        return self._session_cache.get(session_id, {})

    def set_session_data(self, session_id: str, key: str, value: Any) -> None:
        if session_id not in self._session_cache:
            self._session_cache[session_id] = {}
        self._session_cache[session_id][key] = value

    def clear_session(self, session_id: str) -> None:
        self._session_cache.pop(session_id, None)


class WorkspaceMemory:
    """
    Injects contextual rules based on the active workspace.
    """
    @staticmethod
    def get_workspace_instructions(db: Session, workspace_id: Optional[str]) -> str:
        if not workspace_id:
            return ""
        from uuid import UUID
        try:
            ws = db.query(Workspace).filter(Workspace.id == UUID(workspace_id)).first()
            if ws:
                return f"Workspace Context: Active Workspace is '{ws.name}'. Policy language is {ws.language or 'en'}."
        except Exception as e:
            logger.warning(f"Error loading workspace memory: {e}")
        return ""


class OrganizationMemory:
    """
    Injects global organizational rules and constraints.
    """
    @staticmethod
    def get_organization_instructions(db: Session, organization_id: str) -> str:
        from uuid import UUID
        try:
            org = db.query(Organization).filter(Organization.id == UUID(organization_id)).first()
            if org:
                return (
                    f"Organization Context: Working under enterprise '{org.name}'. "
                    f"Company default language: {org.language or 'en'}. Industry: {org.industry or 'General'}."
                )
        except Exception as e:
            logger.warning(f"Error loading organization memory: {e}")
        return ""


class ConversationMemory:
    """
    Orchestrates Short-Term, Long-Term, Workspace, and Organization memories.
    """
    def __init__(self, window_size: int = 10):
        self.short_term = ShortTermMemory(window_size)
        self.session_memory = SessionMemory()

    def get_context_messages(
        self,
        db: Session,
        conversation_id: str,
        system_message: Dict[str, str],
        workspace_id: Optional[str] = None,
        organization_id: Optional[str] = None
    ) -> List[Dict[str, str]]:
        """
        Loads system message, historical message window, workspace context, and organization instructions.
        """
        messages_payload = []
        
        # 1. Start with the system message
        sys_content = system_message.get("content", "")

        # 2. Inject Organization memory if provided
        if organization_id:
            org_instr = OrganizationMemory.get_organization_instructions(db, organization_id)
            if org_instr:
                sys_content = f"{org_instr}\n\n{sys_content}"

        # 3. Inject Workspace memory if provided
        if workspace_id:
            ws_instr = WorkspaceMemory.get_workspace_instructions(db, workspace_id)
            if ws_instr:
                sys_content = f"{ws_instr}\n\n{sys_content}"

        # 4. Inject Long-term summary if it exists
        lt_summary = LongTermMemory.get_summary(db, conversation_id)
        if lt_summary:
            sys_content = f"{lt_summary}\n\n{sys_content}"

        messages_payload.append({"role": "system", "content": sys_content})

        # 5. Append short-term sliding window messages
        recent = self.short_term.get_recent_messages(db, conversation_id)
        messages_payload.extend(recent)
        
        return messages_payload

    def summarize_history(
        self,
        db: Session,
        conversation_id: str,
        llm_provider,
        model_name: str = "qwen2.5-coder:1.5b"
    ) -> str:
        """
        Generates a summary of all existing messages in the conversation to compress historical context.
        """
        db_messages = message_repository.get_by_conversation(db, conversation_id)
        if not db_messages or len(db_messages) < 6:
            return ""

        formatted_chat = []
        for msg in db_messages:
            formatted_chat.append(f"{msg.role.upper()}: {msg.content}")

        summarization_prompt = [
            {"role": "system", "content": "You are a precise AI summarizer. Condense the following chat transcript into a brief paragraph of context. Focus on names, facts, and agreed-upon actions."},
            {"role": "user", "content": "\n".join(formatted_chat)}
        ]

        logger.info(f"Summarizing conversation history for {conversation_id}")
        response = llm_provider.generate(summarization_prompt, {"model": model_name, "temperature": 0.3})
        summary_text = response.get("content", "")
        
        if summary_text:
            LongTermMemory.save_summary(db, conversation_id, summary_text)
            
        return summary_text
