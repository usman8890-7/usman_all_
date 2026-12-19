import hmac
import hashlib
import json
import logging
import httpx
from typing import Dict, Any, Optional
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models.models import WebhookConfiguration, WebhookLog

logger = logging.getLogger(__name__)

class WebhookManager:
    def verify_signature(self, payload_bytes: bytes, secret_key: str, signature_header: str) -> bool:
        """Verifies incoming webhook signature match."""
        if not secret_key or not signature_header:
            return False
        computed = hmac.new(secret_key.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(computed, signature_header)

    def calculate_signature(self, payload_str: str, secret_key: str) -> str:
        """Generates SHA-256 HMAC signature for outgoing payloads."""
        return hmac.new(secret_key.encode("utf-8"), payload_str.encode("utf-8"), hashlib.sha256).hexdigest()

    async def dispatch_event(
        self,
        db: Session,
        organization_id: UUID,
        event_type: str,
        payload: Dict[str, Any]
    ):
        """Finds active webhook configurations and schedules outgoing delivery logs."""
        configs = db.query(WebhookConfiguration).filter(
            WebhookConfiguration.organization_id == organization_id,
            WebhookConfiguration.is_enabled == True
        ).all()

        for config in configs:
            # Check if subscribed to event
            if event_type not in config.events and "*" not in config.events:
                continue

            # Create log entry
            log_entry = WebhookLog(
                organization_id=organization_id,
                webhook_config_id=config.id,
                event_type=event_type,
                payload=payload,
                status="pending",
                retry_count=0
            )
            db.add(log_entry)
            db.commit()
            db.refresh(log_entry)

            # Fire off dispatch background task
            await self._deliver_webhook_async(db, log_entry, config.url, config.secret_key)

    async def _deliver_webhook_async(
        self,
        db: Session,
        log_entry: WebhookLog,
        url: str,
        secret_key: str
    ):
        payload_str = json.dumps(log_entry.payload)
        sig = self.calculate_signature(payload_str, secret_key)
        
        headers = {
            "Content-Type": "application/json",
            "X-Enterprise-Signature": sig,
            "X-Enterprise-Event": log_entry.event_type
        }

        async with httpx.AsyncClient(timeout=4.0) as client:
            success = False
            resp_status = None
            resp_body = ""
            
            for attempt in range(1, 4):
                try:
                    log_entry.retry_count = attempt - 1
                    db.commit()

                    resp = await client.post(url, data=payload_str, headers=headers)
                    resp_status = resp.status_code
                    resp_body = resp.text[:1000]
                    
                    if resp.status_code >= 200 and resp.status_code < 300:
                        success = True
                        break
                except Exception as err:
                    resp_body = f"Connection error: {str(err)}"
            
            log_entry.response_status = resp_status
            log_entry.response_body = resp_body
            log_entry.status = "success" if success else "failed"
            db.commit()
            
            logger.info(f"Webhook event {log_entry.event_type} dispatched to {url}. Status: {log_entry.status}")

webhook_manager = WebhookManager()
