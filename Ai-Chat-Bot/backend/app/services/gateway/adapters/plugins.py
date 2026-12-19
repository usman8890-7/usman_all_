import httpx
import logging
from typing import Dict, Any, Optional
from app.services.gateway.adapters.base import BaseChannelAdapter

logger = logging.getLogger(__name__)

class TelegramAdapter(BaseChannelAdapter):
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        logger.info(f"Connecting Telegram channel {channel_id} with token: {config.get('token')[:6]}...")
        return True

    async def disconnect(self, channel_id: str) -> bool:
        logger.info(f"Disconnecting Telegram channel {channel_id}")
        return True

    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        logger.info(f"Telegram sending message to {to_external_id}: {content}")
        return {"status": "sent", "channel": "telegram", "external_id": to_external_id}

    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        logger.info(f"Telegram typing indicator: {is_typing} for {to_external_id}")
        return True

    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        return True


class SlackAdapter(BaseChannelAdapter):
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        logger.info(f"Connecting Slack channel {channel_id} with webhook/bot token.")
        return True

    async def disconnect(self, channel_id: str) -> bool:
        return True

    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        logger.info(f"Slack sending message to {to_external_id}: {content}")
        return {"status": "sent", "channel": "slack", "external_id": to_external_id}

    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        return True

    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        return True


class DiscordAdapter(BaseChannelAdapter):
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        logger.info(f"Connecting Discord channel {channel_id}")
        return True

    async def disconnect(self, channel_id: str) -> bool:
        return True

    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        logger.info(f"Discord sending message to {to_external_id}: {content}")
        return {"status": "sent", "channel": "discord", "external_id": to_external_id}

    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        return True

    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        return True


class WhatsAppAdapter(BaseChannelAdapter):
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        logger.info(f"Connecting WhatsApp channel {channel_id} with token.")
        return True

    async def disconnect(self, channel_id: str) -> bool:
        return True

    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        logger.info(f"WhatsApp sending message to {to_external_id}: {content}")
        return {"status": "sent", "channel": "whatsapp", "external_id": to_external_id}

    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        return True

    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        return True


class WebsiteAdapter(BaseChannelAdapter):
    async def connect(self, channel_id: str, config: Dict[str, Any]) -> bool:
        return True

    async def disconnect(self, channel_id: str) -> bool:
        return True

    async def send_message(
        self, 
        channel_id: str, 
        to_external_id: str, 
        content: str, 
        message_type: str = "text", 
        media_url: Optional[str] = None
    ) -> Dict[str, Any]:
        logger.info(f"Website sending message to session {to_external_id}: {content}")
        return {"status": "sent", "channel": "website", "external_id": to_external_id}

    async def send_typing_indicator(self, channel_id: str, to_external_id: str, is_typing: bool) -> bool:
        return True

    async def send_read_receipt(self, channel_id: str, to_external_id: str, message_id: str) -> bool:
        return True


# Factory registry for adapters
ADAPTER_REGISTRY: Dict[str, BaseChannelAdapter] = {
    "telegram": TelegramAdapter(),
    "slack": SlackAdapter(),
    "discord": DiscordAdapter(),
    "whatsapp": WhatsAppAdapter(),
    "website": WebsiteAdapter(),
}

def get_channel_adapter(channel_type: str) -> BaseChannelAdapter:
    adapter = ADAPTER_REGISTRY.get(channel_type.lower())
    if not adapter:
        raise ValueError(f"Unsupported channel type: {channel_type}")
    return adapter
