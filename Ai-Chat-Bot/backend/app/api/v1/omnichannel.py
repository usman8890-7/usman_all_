import os
import uuid
from typing import List, Dict, Any, Optional
from uuid import UUID
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import (
    OrganizationMember, Channel, Contact, Conversation, Message,
    Broadcast, WebhookConfiguration, WebhookLog, MessageTemplate, User
)
from app.services.gateway.router import conversation_router
from app.services.gateway.adapters.plugins import get_channel_adapter
from app.services.voice.processor import voice_processor
from app.services.email.gateway import email_gateway
from app.services.livechat.manager import live_chat_manager

router = APIRouter()

# ==========================================
# Pydantic Schemas
# ==========================================

class ChannelCreateSchema(BaseModel):
    name: str
    type: str  # website, whatsapp, telegram, slack, discord, email, sms
    config: Dict[str, Any] = {}

class ChannelOutSchema(BaseModel):
    id: UUID
    name: str
    type: str
    is_enabled: bool
    config: Dict[str, Any]
    created_at: datetime
    class Config:
        from_attributes = True

class ChannelUpdateSchema(BaseModel):
    name: Optional[str] = None
    is_enabled: Optional[bool] = None
    config: Optional[Dict[str, Any]] = None

class ContactCreateSchema(BaseModel):
    channel: str
    external_id: str
    display_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    language: Optional[str] = "en"
    timezone: Optional[str] = "UTC"

class ContactOutSchema(BaseModel):
    id: UUID
    channel: str
    external_id: str
    display_name: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    language: str
    timezone: str
    status: str
    conversation_count: int
    last_seen: datetime
    class Config:
        from_attributes = True

class MessageCreateSchema(BaseModel):
    channel: str
    external_id: str
    content: str
    display_name: Optional[str] = None

class MessageOutSchema(BaseModel):
    id: UUID
    conversation_id: UUID
    role: str
    content: str
    created_at: datetime
    class Config:
        from_attributes = True

class ConversationOutSchema(BaseModel):
    id: UUID
    title: str
    mode: str
    status: str
    contact_id: Optional[UUID]
    channel_id: Optional[UUID]
    assigned_to: Optional[UUID]
    created_at: datetime
    class Config:
        from_attributes = True

class ConversationUpdateSchema(BaseModel):
    title: Optional[str] = None
    mode: Optional[str] = None  # ai, human
    status: Optional[str] = None  # active, archived
    assigned_to: Optional[UUID] = None

class BroadcastCreateSchema(BaseModel):
    name: str
    channels: List[str]
    message_template: str
    recipients_filter: Dict[str, Any] = {}
    scheduled_at: Optional[datetime] = None

class BroadcastOutSchema(BaseModel):
    id: UUID
    name: str
    channels: List[str]
    message_template: str
    status: str
    scheduled_at: Optional[datetime]
    sent_at: Optional[datetime]
    created_at: datetime
    class Config:
        from_attributes = True

class WebhookConfigCreateSchema(BaseModel):
    url: str
    secret_key: str
    events: List[str]

class WebhookConfigOutSchema(BaseModel):
    id: UUID
    url: str
    secret_key: str
    events: List[str]
    is_enabled: bool
    created_at: datetime
    class Config:
        from_attributes = True

class WebhookLogOutSchema(BaseModel):
    id: UUID
    webhook_config_id: UUID
    event_type: str
    payload: Dict[str, Any]
    response_status: Optional[int]
    response_body: Optional[str]
    retry_count: int
    status: str
    created_at: datetime
    class Config:
        from_attributes = True

class MessageTemplateCreateSchema(BaseModel):
    name: str
    category: str
    content: str
    variables: List[str] = []

class MessageTemplateOutSchema(BaseModel):
    id: UUID
    name: str
    category: str
    language: str
    content: str
    variables: List[str]
    status: str
    created_at: datetime
    class Config:
        from_attributes = True

# ==========================================
# 1. Channels Endpoints
# ==========================================

@router.post("/channels", response_model=ChannelOutSchema, status_code=status.HTTP_201_CREATED)
def create_channel(
    channel_in: ChannelCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    channel = Channel(
        organization_id=member.organization_id,
        workspace_id=None,
        name=channel_in.name,
        type=channel_in.type.lower(),
        config=channel_in.config,
        is_enabled=True
    )
    db.add(channel)
    db.commit()
    db.refresh(channel)
    return channel

@router.get("/channels", response_model=List[ChannelOutSchema])
def list_channels(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(Channel).filter(Channel.organization_id == member.organization_id).all()

@router.delete("/channels/{channel_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_channel(
    channel_id: UUID,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    channel = db.query(Channel).filter(
        Channel.id == channel_id,
        Channel.organization_id == member.organization_id
    ).first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")
    db.delete(channel)
    db.commit()
    return None

@router.post("/channels/{channel_id}/test", response_model=Dict[str, Any])
async def test_channel_connection(
    channel_id: UUID,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    channel = db.query(Channel).filter(
        Channel.id == channel_id,
        Channel.organization_id == member.organization_id
    ).first()
    if not channel:
        raise HTTPException(status_code=404, detail="Channel not found")
    try:
        adapter = get_channel_adapter(channel.type)
        success = await adapter.connect(str(channel.id), channel.config)
        return {"success": success, "message": f"Connection handshake success for {channel.type}."}
    except Exception as err:
        return {"success": False, "message": str(err)}

# ==========================================
# 2. Messages & Unified Routing Endpoints
# ==========================================

@router.post("/messages", response_model=Dict[str, Any])
async def receive_channel_message(
    msg_in: MessageCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    """Universal gateway hook endpoint for incoming channel payloads."""
    res = await conversation_router.handle_incoming_message(
        db=db,
        organization_id=member.organization_id,
        workspace_id=None,
        channel_type=msg_in.channel.lower(),
        external_id=msg_in.external_id,
        content=msg_in.content,
        display_name=msg_in.display_name
    )
    return res

# ==========================================
# 3. Conversations Endpoints
# ==========================================

@router.get("/conversations", response_model=List[ConversationOutSchema])
def list_conversations(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(Conversation).filter(Conversation.organization_id == member.organization_id).all()

@router.get("/conversations/{conversation_id}/messages", response_model=List[MessageOutSchema])
def list_conversation_messages(
    conversation_id: UUID,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.organization_id == member.organization_id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv.messages

@router.put("/conversations/{conversation_id}", response_model=ConversationOutSchema)
def update_conversation(
    conversation_id: UUID,
    conv_in: ConversationUpdateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.organization_id == member.organization_id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    if conv_in.title is not None:
        conv.title = conv_in.title
    if conv_in.mode is not None:
        conv.mode = conv_in.mode
    if conv_in.status is not None:
        conv.status = conv_in.status
    if conv_in.assigned_to is not None:
        conv.assigned_to = conv_in.assigned_to
        
    db.commit()
    db.refresh(conv)
    return conv

# ==========================================
# 4. Contacts Endpoints
# ==========================================

@router.post("/contacts", response_model=ContactOutSchema, status_code=status.HTTP_201_CREATED)
def create_contact(
    contact_in: ContactCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    contact = Contact(
        organization_id=member.organization_id,
        workspace_id=None,
        channel=contact_in.channel,
        external_id=contact_in.external_id,
        display_name=contact_in.display_name,
        phone=contact_in.phone,
        email=contact_in.email,
        language=contact_in.language,
        timezone=contact_in.timezone
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact

@router.get("/contacts", response_model=List[ContactOutSchema])
def list_contacts(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(Contact).filter(Contact.organization_id == member.organization_id).all()

# ==========================================
# 5. Templates Endpoints
# ==========================================

@router.post("/templates", response_model=MessageTemplateOutSchema, status_code=status.HTTP_201_CREATED)
def create_template(
    temp_in: MessageTemplateCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    temp = MessageTemplate(
        organization_id=member.organization_id,
        name=temp_in.name,
        category=temp_in.category,
        content=temp_in.content,
        variables=temp_in.variables
    )
    db.add(temp)
    db.commit()
    db.refresh(temp)
    return temp

@router.get("/templates", response_model=List[MessageTemplateOutSchema])
def list_templates(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(MessageTemplate).filter(MessageTemplate.organization_id == member.organization_id).all()

# ==========================================
# 6. Broadcast Endpoints
# ==========================================

@router.post("/broadcast", response_model=BroadcastOutSchema, status_code=status.HTTP_201_CREATED)
def create_broadcast(
    broad_in: BroadcastCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    broad = Broadcast(
        organization_id=member.organization_id,
        workspace_id=None,
        name=broad_in.name,
        channels=broad_in.channels,
        message_template=broad_in.message_template,
        recipients_filter=broad_in.recipients_filter,
        scheduled_at=broad_in.scheduled_at,
        status="scheduled" if broad_in.scheduled_at else "completed"
    )
    # Simulate blast sending if no schedule date is provided
    if not broad.scheduled_at:
        broad.sent_at = datetime.now()
    db.add(broad)
    db.commit()
    db.refresh(broad)
    return broad

@router.get("/broadcast", response_model=List[BroadcastOutSchema])
def list_broadcasts(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(Broadcast).filter(Broadcast.organization_id == member.organization_id).all()

# ==========================================
# 7. Webhooks Configuration Endpoints
# ==========================================

@router.post("/webhooks", response_model=WebhookConfigOutSchema, status_code=status.HTTP_201_CREATED)
def register_webhook(
    web_in: WebhookConfigCreateSchema,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    config = WebhookConfiguration(
        organization_id=member.organization_id,
        url=web_in.url,
        secret_key=web_in.secret_key,
        events=web_in.events,
        is_enabled=True
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    return config

@router.get("/webhooks", response_model=List[WebhookConfigOutSchema])
def list_webhooks(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(WebhookConfiguration).filter(WebhookConfiguration.organization_id == member.organization_id).all()

@router.get("/webhooks/logs", response_model=List[WebhookLogOutSchema])
def get_webhook_logs(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(WebhookLog).filter(WebhookLog.organization_id == member.organization_id).all()

# ==========================================
# 8. Voice AI Endpoints
# ==========================================

@router.post("/voice/transcribe", response_model=Dict[str, Any])
async def transcribe_voice_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    # Save audio temporarily
    temp_dir = "./uploads/voice_temp"
    os.makedirs(temp_dir, exist_ok=True)
    temp_file_path = os.path.join(temp_dir, f"{uuid.uuid4()}_{file.filename}")
    
    with open(temp_file_path, "wb") as buffer:
        buffer.write(await file.read())
        
    try:
        text = await voice_processor.transcribe_audio(temp_file_path)
        return {"text": text, "success": True}
    except Exception as err:
        raise HTTPException(status_code=500, detail=str(err))
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

@router.post("/voice/synthesize", response_model=Dict[str, Any])
async def synthesize_text_to_speech(
    text: str = Form(...),
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    temp_dir = "./uploads/voice_temp"
    os.makedirs(temp_dir, exist_ok=True)
    out_file = os.path.join(temp_dir, f"tts_{uuid.uuid4()}.wav")
    
    try:
        audio_path = await voice_processor.generate_speech(text, out_file)
        return {"audio_path": audio_path, "success": True}
    except Exception as err:
        raise HTTPException(status_code=500, detail=str(err))

# ==========================================
# 9. Live Chat Takeover Endpoints
# ==========================================

@router.post("/livechat/{conversation_id}/escalate", response_model=ConversationOutSchema)
async def escalate_conversation(
    conversation_id: UUID,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    try:
        return await live_chat_manager.escalate_to_human(db, conversation_id)
    except Exception as err:
        raise HTTPException(status_code=400, detail=str(err))

@router.post("/livechat/{conversation_id}/restore-ai", response_model=ConversationOutSchema)
async def restore_ai(
    conversation_id: UUID,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    try:
        return await live_chat_manager.restore_ai_takeover(db, conversation_id)
    except Exception as err:
        raise HTTPException(status_code=400, detail=str(err))

@router.post("/livechat/{conversation_id}/assign", response_model=ConversationOutSchema)
async def assign_livechat_agent(
    conversation_id: UUID,
    agent_id: UUID = Form(...),
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    try:
        return await live_chat_manager.assign_agent(db, conversation_id, agent_id)
    except Exception as err:
        raise HTTPException(status_code=400, detail=str(err))

@router.get("/livechat/tickets", response_model=List[ConversationOutSchema])
def get_escalated_tickets(
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_current_org_membership)
):
    return live_chat_manager.get_live_tickets(db, member.organization_id)
