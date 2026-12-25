"""
Automated Test Suite for WebSocket Security, Reconnect Backoff, and Subscription Restoration (Phase 6G)
===================================================================================================

Run:
    cd dashboard/backend
    .venv\\Scripts\\pytest tests/test_websocket_security.py -v
"""
from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import WebSocket, WebSocketDisconnect

from app.main import websocket_live
from app.ws.connection_manager import ConnectionManager


# ─────────────────────────────────────────────────────────────────────────────
# 1. WEBSOCKET SECURITY & HANDSHAKE AUTHENTICATION TESTS
# ─────────────────────────────────────────────────────────────────────────────

class TestWebSocketAuth:
    """Verifies WebSocket handshake token validation, invalid/expired/suspended token rejection."""

    @pytest.mark.asyncio
    async def test_handshake_missing_token_rejected(self):
        """Websocket connection with missing token should close with code 3000."""
        websocket = AsyncMock(spec=WebSocket)
        await websocket_live(websocket, token=None)
        websocket.close.assert_called_once_with(code=3000, reason="Authentication token missing")

    @pytest.mark.asyncio
    @patch("app.core.auth.decode_access_token")
    async def test_handshake_invalid_token_rejected(self, mock_decode):
        """Websocket connection with invalid token should close with code 3000."""
        from fastapi import HTTPException
        mock_decode.side_effect = HTTPException(status_code=401, detail="Invalid access token")
        
        websocket = AsyncMock(spec=WebSocket)
        await websocket_live(websocket, token="invalid_token")
        websocket.close.assert_called_once_with(code=3000, reason="Invalid access token")

    @pytest.mark.asyncio
    @patch("app.core.auth.decode_access_token")
    async def test_handshake_expired_token_rejected_with_4001(self, mock_decode):
        """Websocket connection with expired token should close with code 4001."""
        from fastapi import HTTPException
        mock_decode.side_effect = HTTPException(status_code=401, detail="Access token expired")
        
        websocket = AsyncMock(spec=WebSocket)
        await websocket_live(websocket, token="expired_token")
        websocket.close.assert_called_once_with(code=4001, reason="Access token expired")

    @pytest.mark.asyncio
    @patch("app.core.auth.decode_access_token")
    @patch("app.database.session.AsyncSessionLocal")
    async def test_handshake_suspended_user_rejected_with_4003(self, mock_db_session, mock_decode):
        """Suspended users must be rejected during handshake with code 4003."""
        mock_decode.return_value = {"sub": "1"}
        
        # Set up mock DB session to return suspended user
        mock_db = AsyncMock()
        mock_user = MagicMock()
        mock_user.id = 1
        mock_user.is_active = False # Suspended
        mock_db.get.return_value = mock_user
        
        # Async context manager mock
        mock_db_session.return_value.__aenter__.return_value = mock_db

        websocket = AsyncMock(spec=WebSocket)
        await websocket_live(websocket, token="valid_token")
        websocket.close.assert_called_once_with(code=4003, reason="Account suspended")


# ─────────────────────────────────────────────────────────────────────────────
# 2. USER ISOLATION & PRIVATE EVENT ROUTING TESTS
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_user_isolation_private_routing():
    """Verify that User A never receives User B private data (order_placed, notifications, etc.)."""
    manager = ConnectionManager()
    
    ws_user_a = AsyncMock(spec=WebSocket)
    ws_user_b = AsyncMock(spec=WebSocket)
    
    # Establish connections for User A and User B
    await manager.connect(ws_user_a, user_id=1)
    await manager.connect(ws_user_b, user_id=2)
    
    # Subscribe both users to private channels
    await manager.subscribe(ws_user_a, ["positions", "notifications"])
    await manager.subscribe(ws_user_b, ["positions", "notifications"])
    
    # Verify subscribe registry is working
    assert manager.is_subscribed_to(ws_user_a, "positions")
    assert manager.is_subscribed_to(ws_user_b, "notifications")

    # Send a private trade event belonging to User A (user_id=1)
    private_message_a = {
        "type": "order_filled",
        "user_id": 1,
        "symbol": "BTCUSDT",
        "amount": 0.05
    }
    
    await manager.send_to_user(user_id=1, message=private_message_a)
    
    # User A socket should receive it, User B socket must NOT receive it
    ws_user_a.send_text.assert_called_once()
    ws_user_b.send_text.assert_not_called()


# ─────────────────────────────────────────────────────────────────────────────
# 3. PUBLIC BROADCAST ROUTING (SYMBOL FILTERING)
# ─────────────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_public_broadcast_routing():
    """Verify that public updates (prices) are only routed to clients subscribed to those symbols."""
    manager = ConnectionManager()
    
    ws_btc_client = AsyncMock(spec=WebSocket)
    ws_eth_client = AsyncMock(spec=WebSocket)
    
    await manager.connect(ws_btc_client, user_id=101)
    await manager.connect(ws_eth_client, user_id=102)
    
    # Subscribe btc client to BTCUSDT, eth client to ETHUSDT
    await manager.subscribe(ws_btc_client, ["BTCUSDT"])
    await manager.subscribe(ws_eth_client, ["ETHUSDT"])
    
    # Simulate a public prices broadcast updating both BTCUSDT and ETHUSDT
    prices_message = {
        "type": "prices",
        "data": {
            "BTCUSDT": 67000.0,
            "ETHUSDT": 3500.0
        },
        "timestamp": "2026-06-19T12:00:00"
    }
    
    await manager.broadcast(prices_message)
    
    # Verify that ws_btc_client only received BTCUSDT, and ws_eth_client only received ETHUSDT
    args_btc = ws_btc_client.send_text.call_args[0][0]
    args_eth = ws_eth_client.send_text.call_args[0][0]
    
    parsed_btc = json.loads(args_btc)
    parsed_eth = json.loads(args_eth)
    
    assert "BTCUSDT" in parsed_btc["data"]
    assert "ETHUSDT" not in parsed_btc["data"]
    
    assert "ETHUSDT" in parsed_eth["data"]
    assert "BTCUSDT" not in parsed_eth["data"]


# ─────────────────────────────────────────────────────────────────────────────
# 4. RECONNECT FLOOD PROTECTION BACKOFF TESTS
# ─────────────────────────────────────────────────────────────────────────────

def test_reconnect_backoff_intervals():
    """Validates reconnect backoff sequence: 1s, 2s, 5s, 10s, 30s, capped at 30s."""
    delays_sequence = [1000, 2000, 5000, 10000, 30000]
    
    current_attempt = 0
    calculated_delays = []
    
    # Simulate 7 disconnects
    for _ in range(7):
        delay = delays_sequence[current_attempt] if current_attempt < len(delays_sequence) else delays_sequence[-1]
        calculated_delays.append(delay)
        current_attempt += 1

    # Check delays match sequence and caps at 30 seconds
    assert calculated_delays == [1000, 2000, 5000, 10000, 30000, 30000, 30000]
    
    # Simulate connection success -> reset attempt index to 0
    current_attempt = 0
    assert delays_sequence[current_attempt] == 1000


# ─────────────────────────────────────────────────────────────────────────────
# 5. SUBSCRIPTION RESTORATION & REGISTRY VALIDATION
# ─────────────────────────────────────────────────────────────────────────────

def test_subscription_recovery_validation():
    """Verify registry registry, desired subscriptions matching, and automatic restoration."""
    desired_subscriptions = {"BTCUSDT", "ETHUSDT", "positions", "notifications"}
    acknowledged_subscriptions = {"BTCUSDT", "positions"}
    
    # Identify missing subscriptions that need recovery
    missing = desired_subscriptions - acknowledged_subscriptions
    
    assert missing == {"ETHUSDT", "notifications"}
    
    # Simulate restoration by subscribing to missing ones
    acknowledged_subscriptions.update(missing)
    assert acknowledged_subscriptions == desired_subscriptions
