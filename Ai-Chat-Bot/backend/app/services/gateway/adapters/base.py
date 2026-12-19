from abc import ABC, abstractmethod
from typing import Dict, Any, Optional

class BaseChannelAdapter(ABC):
    @abstractmethod
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        """Establish connection or register webhook for the channel."""
        pass

    @abstractmethod
    async def disconnect(self, channel_id: str) -> bool:
        """Disconnect channel or tear down hooks."""
        pass

    @abstractmethod
    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """Send message (text, media, buttons, quick replies) to the external user."""
        pass

    @abstractmethod
    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        """Send a typing indicator status update."""
        pass

    @abstractmethod
    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        """Send message read status verification."""
        pass
