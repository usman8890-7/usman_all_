import os
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from unittest.mock import patch, MagicMock

from app.models.models import Channel, Contact, Conversation, Message, WebhookConfiguration, User
from app.services.gateway.adapters.plugins import get_channel_adapter
from app.services.voice.processor import voice_processor
from app.services.email.gateway import email_gateway
from app.services.webhooks.manager import webhook_manager
from app.core.config import settings

def get_auth_header(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        }
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}

def setup_org(client: TestClient, auth_headers: dict) -> str:
    response = client.post(
        "/api/v1/organizations/",
        json={"name": "Omnichannel Test Org"},
        headers=auth_headers
    )
    return response.json()["id"]

# ==========================================
# 1. Adapter & Webhook Unit Tests
# ==========================================

def test_channel_adapter_lookup():
    adapter = get_channel_adapter("telegram")
    assert adapter is not None
    
    with pytest.raises(ValueError):
        get_channel_adapter("unsupported_channel_name")


def test_webhook_signature_calculation():
    payload = '{"event": "message.received", "data": "hello"}'
    secret = "supersecret"
    sig = webhook_manager.calculate_signature(payload, secret)
    
    # Verify signature
    assert webhook_manager.verify_signature(payload.encode("utf-8"), secret, sig) is True
    assert webhook_manager.verify_signature(payload.encode("utf-8"), "wrongsecret", sig) is False


def test_email_categorization():
    assert email_gateway.categorize_inquiry("Billing Inquiry", "I was double charged.") == "billing"
    assert email_gateway.categorize_inquiry("App Crashed", "My console is showing code 500.") == "technical"
    assert email_gateway.categorize_inquiry("Bulk Quote Request", "We need custom enterprise pricing.") == "sales"
    assert email_gateway.categorize_inquiry("Hello!", "Just wanted to say hi.") == "generic"


# ==========================================
# 2. API Integration Tests (using FastAPI TestClient)
# ==========================================

def test_channels_api_crud(client: TestClient, db_session: Session):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # Create channel
    channel_payload = {
        "name": "My Business Telegram Bot",
        "type": "telegram",
        "config": {"token": "123456:ABC-DEF1234ghIkl-zyx987wuv-XYZ"}
    }
    
    resp = client.post("/api/v1/channels", json=channel_payload, headers=ctx)
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "My Business Telegram Bot"
    assert data["type"] == "telegram"
    channel_id = data["id"]

    # List channels
    resp_list = client.get("/api/v1/channels", headers=ctx)
    assert resp_list.status_code == 200
    assert len(resp_list.json()) >= 1

    # Test connection endpoint
    resp_test = client.post(f"/api/v1/channels/{channel_id}/test", headers=ctx)
    assert resp_test.status_code == 200
    assert resp_test.json()["success"] is True

    # Delete channel
    resp_del = client.delete(f"/api/v1/channels/{channel_id}", headers=ctx)
    assert resp_del.status_code == 204


@patch("app.services.ai_engine.rag_service.rag_engine.process_chat_message")
def test_messages_incoming_routing(mock_rag, client: TestClient, db_session: Session):
    # Mock RAG response
    mock_msg = Message(id=uuid.uuid4(), role="assistant", content="AI response back to you.")
    mock_rag.return_value = mock_msg

    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # First, create/enable Telegram channel config for this organization so it routes correctly
    ch = Channel(
        organization_id=uuid.UUID(org_id),
        name="Telegram Support",
        type="telegram",
        is_enabled=True,
        config={}
    )
    db_session.add(ch)
    db_session.commit()

    # Simulate message from Telegram
    payload = {
        "channel": "telegram",
        "external_id": "T12345TELEGRAM",
        "content": "Is there a downtime scheduled today?",
        "display_name": "Alice Telegram"
    }

    resp = client.post("/api/v1/messages", json=payload, headers=ctx)
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "replied"
    assert data["mode"] == "ai"
    assert data["response"] == "AI response back to you."

    # Verify contact was saved in DB
    contact = db_session.query(Contact).filter(Contact.external_id == "T12345TELEGRAM").first()
    assert contact is not None
    assert contact.display_name == "Alice Telegram"

    # Verify conversation was saved in DB
    conv = db_session.query(Conversation).filter(Conversation.contact_id == contact.id).first()
    assert conv is not None
    assert conv.mode == "ai"


def test_livechat_takeover_api(client: TestClient, db_session: Session):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    user = db_session.query(User).first()
    assert user is not None

    conv = Conversation(
        organization_id=uuid.UUID(org_id),
        title="Escalation Test Chat",
        mode="ai"
    )
    db_session.add(conv)
    db_session.commit()
    db_session.refresh(conv)

    # 1. Escalate to human
    resp = client.post(f"/api/v1/livechat/{conv.id}/escalate", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["mode"] == "human"

    # 2. Assign agent
    resp_assign = client.post(
        f"/api/v1/livechat/{conv.id}/assign",
        data={"agent_id": str(user.id)},
        headers=ctx
    )
    assert resp_assign.status_code == 200, f"Assign failed: {resp_assign.text}"
    assert resp_assign.json()["assigned_to"] == str(user.id)

    # 3. Restore to AI takeover
    resp_restore = client.post(f"/api/v1/livechat/{conv.id}/restore-ai", headers=ctx)
    assert resp_restore.status_code == 200
    assert resp_restore.json()["mode"] == "ai"


def test_voice_ai_api(client: TestClient, db_session: Session):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # TTS synthesize
    payload = {"text": "Process this vocal command."}
    resp_tts = client.post("/api/v1/voice/synthesize", data=payload, headers=ctx)
    assert resp_tts.status_code == 200
    assert resp_tts.json()["success"] is True
    assert "tts_" in resp_tts.json()["audio_path"]
    
    # Cleanup dummy wav file generated
    audio_path = resp_tts.json()["audio_path"]
    if os.path.exists(audio_path):
        os.remove(audio_path)
