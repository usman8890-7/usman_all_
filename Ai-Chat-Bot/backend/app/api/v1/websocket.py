import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from uuid import UUID
from loguru import logger
from typing import List, Dict, Any

from app.core.database import SessionLocal
from app.core.security import decode_token
from app.repositories.user_repository import user_repository
from app.repositories.organization_repository import organization_member_repository
from app.repositories.chat_repository import conversation_repository
from app.services.ai_engine.rag_service import rag_engine
from app.schemas.chat import AISettings

router = APIRouter(prefix="/ws", tags=["WebSockets"])


class EventManager:
    """
    Manages active event WebSocket connections and broadcasts system updates.
    """
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"Events WebSocket client connected. Active count: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            logger.info(f"Events WebSocket client disconnected. Active count: {len(self.active_connections)}")

    async def broadcast(self, event_data: Dict[str, Any]):
        for connection in self.active_connections:
            try:
                await connection.send_json(event_data)
            except Exception as e:
                logger.warning(f"Failed to send event to client: {e}")


event_manager = EventManager()


async def authenticate_ws(websocket: WebSocket, token: str, organization_id: str, db: Session) -> bool:
    """
    Authenticates the WebSocket connection.
    Sends errors and closes the connection if verification fails.
    """
    # 1. Decode JWT Token
    user_id_str = decode_token(token)
    if not user_id_str:
        await websocket.send_json({"event": "error", "content": "Authentication failed: Invalid token."})
        await websocket.close(code=1008)
        return False

    user_id = UUID(user_id_str)
    user = user_repository.get(db, user_id)
    if not user or user.is_deleted or not user.is_active:
        await websocket.send_json({"event": "error", "content": "Authentication failed: Inactive or missing user."})
        await websocket.close(code=1008)
        return False

    # 2. Check Org Membership
    try:
        org_id = UUID(organization_id)
    except ValueError:
        await websocket.send_json({"event": "error", "content": "Invalid Organization ID format."})
        await websocket.close(code=1008)
        return False

    is_member = False
    if user.role and user.role.name == "super_admin":
        is_member = True
    else:
        member = organization_member_repository.get_membership(db, org_id, user.id)
        if member and member.status == "active":
            is_member = True

    if not is_member:
        await websocket.send_json({"event": "error", "content": "Access Denied: Not an active member of this organization."})
        await websocket.close(code=1008)
        return False

    return True


@router.websocket("/chat")
async def chat_websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    organization_id: str = Query(...)
):
    """
    URL: ws://localhost:8000/ws/chat?token=JWT_TOKEN&organization_id=ORG_ID
    Handles full conversation flow, including memory context and typing indicators.
    """
    await websocket.accept()
    db = SessionLocal()
    try:
        is_valid = await authenticate_ws(websocket, token, organization_id, db)
        if not is_valid:
            return

        org_id = UUID(organization_id)
        await websocket.send_json({"event": "connected", "content": "Chat stream authorized."})

        while True:
            raw_data = await websocket.receive_text()
            try:
                data = json.loads(raw_data)
            except json.JSONDecodeError:
                await websocket.send_json({"event": "error", "content": "Invalid JSON format."})
                continue

            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            conv_id_str = data.get("conversation_id")
            question = data.get("question")
            workspace_id_str = data.get("workspace_id")
            settings_dict = data.get("settings", {})

            if not conv_id_str or not question:
                await websocket.send_json({"event": "error", "content": "Missing conversation_id or question."})
                continue

            try:
                conv_id = UUID(conv_id_str)
                workspace_id = UUID(workspace_id_str) if workspace_id_str else None
            except ValueError:
                await websocket.send_json({"event": "error", "content": "Invalid UUID parameter format."})
                continue

            conv = conversation_repository.get_by_org_and_id(db, org_id, conv_id)
            if not conv:
                await websocket.send_json({"event": "error", "content": "Conversation not found in organization."})
                continue

            settings = AISettings(**settings_dict) if settings_dict else AISettings()

            # Broadcast typing indicator to this client and events manager
            await websocket.send_json({
                "event": "typing",
                "content": "Assistant is typing...",
                "conversation_id": str(conv_id)
            })
            await event_manager.broadcast({"event": "user_typing", "conversation_id": conv_id_str})

            try:
                async for stream_event in rag_engine.process_chat_message_stream(
                    db=db,
                    organization_id=org_id,
                    conversation_id=conv_id,
                    question=question,
                    settings=settings,
                    workspace_id=workspace_id
                ):
                    await websocket.send_json(stream_event)
            except Exception as stream_err:
                logger.error(f"WebSocket RAG pipeline stream failed: {stream_err}")
                await websocket.send_json({"event": "error", "content": f"Stream pipeline failure: {stream_err}"})

    except WebSocketDisconnect:
        logger.info("Chat WebSocket disconnected.")
    except Exception as e:
        logger.error(f"Chat WebSocket error: {e}")
    finally:
        db.close()


@router.websocket("/stream")
async def raw_stream_websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    organization_id: str = Query(...)
):
    """
    URL: ws://localhost:8000/ws/stream?token=JWT_TOKEN&organization_id=ORG_ID
    Dedicated lightweight WebSocket strictly yielding raw generated tokens.
    """
    await websocket.accept()
    db = SessionLocal()
    try:
        is_valid = await authenticate_ws(websocket, token, organization_id, db)
        if not is_valid:
            return

        org_id = UUID(organization_id)
        await websocket.send_json({"event": "connected", "content": "Raw stream authorized."})

        while True:
            raw_data = await websocket.receive_text()
            data = json.loads(raw_data)
            
            conv_id_str = data.get("conversation_id")
            question = data.get("question")
            settings_dict = data.get("settings", {})

            if not conv_id_str or not question:
                await websocket.send_json({"event": "error", "content": "Missing conversation_id or question."})
                continue

            conv_id = UUID(conv_id_str)
            settings = AISettings(**settings_dict) if settings_dict else AISettings()

            async for stream_event in rag_engine.process_chat_message_stream(
                db=db,
                organization_id=org_id,
                conversation_id=conv_id,
                question=question,
                settings=settings
            ):
                if stream_event["event"] == "token":
                    await websocket.send_json({"token": stream_event["token"]})
                elif stream_event["event"] == "completed":
                    await websocket.send_json({"status": "completed", "message_id": stream_event["message_id"]})

    except WebSocketDisconnect:
        logger.info("Raw stream WebSocket disconnected.")
    except Exception as e:
        logger.error(f"Raw stream WebSocket error: {e}")
    finally:
        db.close()


@router.websocket("/events")
async def events_websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    organization_id: str = Query(...)
):
    """
    URL: ws://localhost:8000/ws/events?token=JWT_TOKEN&organization_id=ORG_ID
    Broadcasting agent/system updates and global client events.
    """
    db = SessionLocal()
    try:
        # Authenticate first before adding to pool
        user_id_str = decode_token(token)
        if not user_id_str:
            await websocket.accept()
            await websocket.send_json({"event": "error", "content": "Authentication failed."})
            await websocket.close(code=1008)
            return

        await event_manager.connect(websocket)

        while True:
            # Keep connection alive, listen for messages or ping/pong
            raw_data = await websocket.receive_text()
            data = json.loads(raw_data)
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        event_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"Events WebSocket error: {e}")
        event_manager.disconnect(websocket)
    finally:
        db.close()
