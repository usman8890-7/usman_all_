import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.orm import Session
from uuid import UUID
from loguru import logger

from app.core.database import SessionLocal
from app.core.security import decode_token
from app.repositories.user_repository import user_repository
from app.repositories.organization_repository import organization_member_repository
from app.repositories.chat_repository import conversation_repository
from app.services.ai_engine.rag_service import rag_engine
from app.schemas.chat import AISettings

router = APIRouter()


@router.websocket("/ws")
async def chat_websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(...),
    organization_id: str = Query(...)
):
    """
    WebSocket endpoint for real-time streaming chat.
    URL: ws://localhost:8000/api/v1/chat/ws?token=JWT_TOKEN&organization_id=ORG_ID
    """
    await websocket.accept()

    db = SessionLocal()
    try:
        # 1. Authenticate Token
        user_id_str = decode_token(token)
        if not user_id_str:
            await websocket.send_json({"event": "error", "content": "Authentication failed: Invalid JWT token."})
            await websocket.close(code=1008)
            return

        user_id = UUID(user_id_str)
        user = user_repository.get(db, user_id)
        if not user or user.is_deleted or not user.is_active:
            await websocket.send_json({"event": "error", "content": "Authentication failed: Inactive or missing user."})
            await websocket.close(code=1008)
            return

        # 2. Authenticate Org membership
        try:
            org_id = UUID(organization_id)
        except ValueError:
            await websocket.send_json({"event": "error", "content": "Invalid Organization ID format."})
            await websocket.close(code=1008)
            return

        # Bypass membership check for super admin
        is_member = False
        if user.role and user.role.name == "super_admin":
            is_member = True
        else:
            member = organization_member_repository.get_membership(db, org_id, user.id)
            if member and member.status == "active":
                is_member = True

        if not is_member:
            await websocket.send_json({"event": "error", "content": "Access Denied: Not a member of this organization."})
            await websocket.close(code=1008)
            return

        # 3. Connection lifecycle loop
        logger.info(f"WebSocket connected for user {user.email} in org {org_id}")
        await websocket.send_json({"event": "connected", "content": "Session authorized and established."})

        while True:
            raw_data = await websocket.receive_text()
            try:
                data = json.loads(raw_data)
            except json.JSONDecodeError:
                await websocket.send_json({"event": "error", "content": "Invalid JSON format."})
                continue

            # Heartbeat ping/pong check
            if data.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
                continue

            # Parse chat request parameters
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
                await websocket.send_json({"event": "error", "content": "Invalid UUID format for parameters."})
                continue

            # Verify conversation belongs to this organization
            conv = conversation_repository.get_by_org_and_id(db, org_id, conv_id)
            if not conv:
                await websocket.send_json({"event": "error", "content": "Conversation not found in this organization."})
                continue

            # Map settings dictionary to Pydantic AISettings
            settings = AISettings(**settings_dict) if settings_dict else AISettings()

            # Yield typing indicator event
            await websocket.send_json({
                "event": "typing",
                "content": "Assistant is typing...",
                "conversation_id": str(conv_id)
            })

            # Stream RAG pipeline execution
            try:
                async for stream_event in rag_engine.process_chat_message_stream(
                    db=db,
                    organization_id=org_id,
                    conversation_id=conv_id,
                    question=question,
                    settings=settings,
                    workspace_id=workspace_id
                ):
                    try:
                        await websocket.send_json(stream_event)
                    except WebSocketDisconnect:
                        logger.info("WebSocket disconnected while sending stream tokens.")
                        break
                    except Exception as send_err:
                        if any(term in str(send_err).lower() for term in ["closed", "asgi", "websocket"]):
                            logger.info("WebSocket connection closed by client during streaming.")
                            break
                        raise
            except WebSocketDisconnect:
                logger.info("WebSocket disconnected gracefully during stream processing.")
            except Exception as stream_err:
                err_str = str(stream_err).lower()
                if any(term in err_str for term in ["closed", "asgi", "websocket"]):
                    logger.info(f"WebSocket stream aborted due to disconnect: {stream_err}")
                else:
                    logger.error(f"WebSocket streaming error: {stream_err}")
                    try:
                        await websocket.send_json({"event": "error", "content": f"Streaming pipeline error: {str(stream_err)}"})
                    except Exception:
                        pass

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected gracefully.")
    except Exception as e:
        err_str = str(e).lower()
        if any(term in err_str for term in ["closed", "asgi", "websocket"]):
            logger.info(f"WebSocket connection closed: {e}")
        else:
            logger.error(f"WebSocket connection error: {e}")
    finally:
        db.close()
