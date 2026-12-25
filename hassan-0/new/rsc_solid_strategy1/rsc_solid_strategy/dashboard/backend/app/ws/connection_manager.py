"""
WebSocket Connection Manager: broadcast hub for all connected clients.
Maintains a registry of active WebSocket connections, user mappings, subscriptions, and handles private/public event routing.
"""
from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Set

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Thread-safe WebSocket hub supporting per-channel subscriptions and user-level isolation."""

    def __init__(self) -> None:
        self._connections: Set[WebSocket] = set()
        self._user_map: Dict[WebSocket, int] = {}
        self._subscriptions: Dict[WebSocket, Set[str]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, user_id: int) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)
            self._user_map[websocket] = user_id
            self._subscriptions[websocket] = set()
        logger.info(f"[WS] Client connected. User: {user_id}. Total: {len(self._connections)}")

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections.discard(websocket)
            self._user_map.pop(websocket, None)
            subs = self._subscriptions.pop(websocket, None)
        
        # Decrement backend market_streamer counts for this connection
        if subs:
            try:
                from app.ws.market_streams import market_streamer
                for sub in subs:
                    if ":" in sub:
                        parts = sub.split(":", 1)
                        if len(parts) == 2:
                            stream, symbol = parts
                            # Launch unsubscription in background
                            asyncio.create_task(market_streamer.unsubscribe(stream, symbol))
            except Exception as e:
                logger.error(f"[WS] Error in dynamic stream release during disconnect: {e}")

        logger.info(f"[WS] Client disconnected. Total: {len(self._connections)}")

    async def subscribe(self, websocket: WebSocket, symbols: List[str]) -> None:
        async with self._lock:
            if websocket in self._subscriptions:
                for sym in symbols:
                    self._subscriptions[websocket].add(sym)
        logger.debug(f"[WS] Client subscribed to symbols: {symbols}")

    async def unsubscribe(self, websocket: WebSocket, symbols: List[str]) -> None:
        async with self._lock:
            if websocket in self._subscriptions:
                for sym in symbols:
                    self._subscriptions[websocket].discard(sym)
        logger.debug(f"[WS] Client unsubscribed from symbols: {symbols}")

    async def broadcast(self, message: Dict[str, Any]) -> None:
        """
        Send JSON message to all connected clients.
        If it is a public price update, only route to clients subscribed to those symbols.
        """
        if not self._connections:
            return

        msg_type = message.get("type")

        async with self._lock:
            connections_snapshot = list(self._connections)

        for ws in connections_snapshot:
            # Check subscriptions for public feeds
            ws_subs = self._subscriptions.get(ws, set())
            
            if msg_type == "prices":
                prices_data = message.get("data", {})
                filtered_prices = {sym: val for sym, val in prices_data.items() if sym in ws_subs}
                if not filtered_prices:
                    continue
                
                filtered_msg = {
                    "type": "prices",
                    "data": filtered_prices,
                    "timestamp": message.get("timestamp")
                }
                raw = json.dumps(filtered_msg, default=str)
            elif msg_type in ("depth_update", "orderbook_snapshot", "orderbook_delta"):
                symbol = message.get("symbol")
                if symbol and f"depth:{symbol.upper()}" not in ws_subs:
                    continue
                raw = json.dumps(message, default=str)
            elif msg_type in ("trade_update", "trade", "trades"):
                symbol = message.get("symbol")
                if symbol and f"trades:{symbol.upper()}" not in ws_subs:
                    continue
                raw = json.dumps(message, default=str)
            elif msg_type in ("ticker_update", "ticker"):
                symbol = message.get("symbol")
                if symbol and f"ticker:{symbol.upper()}" not in ws_subs and symbol not in ws_subs:
                    continue
                raw = json.dumps(message, default=str)
            elif msg_type == "signal":
                symbol = message.get("symbol")
                if symbol and symbol not in ws_subs:
                    continue
                raw = json.dumps(message, default=str)
            else:
                raw = json.dumps(message, default=str)

            try:
                await ws.send_text(raw)
            except Exception:
                # Discard stale connection
                async with self._lock:
                    self._connections.discard(ws)
                    self._user_map.pop(ws, None)
                    self._subscriptions.pop(ws, None)

    async def send_to_user(self, user_id: int, message: Dict[str, Any]) -> None:
        """Send private JSON message only to the WebSocket connections belonging to user_id."""
        raw = json.dumps(message, default=str)
        dead: List[WebSocket] = []

        async with self._lock:
            user_sockets = [ws for ws, uid in self._user_map.items() if uid == user_id]

        for ws in user_sockets:
            # Check if user is subscribed to the specific stream (e.g. "positions" or "notifications")
            msg_type = message.get("type")
            ws_subs = self._subscriptions.get(ws, set())

            is_subscribed = False
            if msg_type == "notification" and "notifications" in ws_subs:
                is_subscribed = True
            elif msg_type in ("position_update", "order_placed", "order_filled", "order_cancelled", "trade_closed", "pnl") and "positions" in ws_subs:
                is_subscribed = True

            if not is_subscribed:
                continue

            try:
                await ws.send_text(raw)
            except Exception:
                dead.append(ws)

        if dead:
            async with self._lock:
                for ws in dead:
                    self._connections.discard(ws)
                    self._user_map.pop(ws, None)
                    self._subscriptions.pop(ws, None)

    async def send_personal(self, websocket: WebSocket, message: Dict[str, Any]) -> None:
        """Send JSON message to a single client."""
        try:
            await websocket.send_text(json.dumps(message, default=str))
        except Exception as e:
            logger.warning(f"[WS] Failed to send personal message: {e}")
            await self.disconnect(websocket)

    async def broadcast_to_admins(self, message: Dict[str, Any]) -> None:
        """Send JSON message to all logged-in users with ADMIN or CEO/FOUNDER roles."""
        if not self._connections:
            return

        from app.database.session import AsyncSessionLocal
        from app.database.models import User

        async with AsyncSessionLocal() as session:
            async with self._lock:
                snapshot = list(self._connections)

            raw = json.dumps(message, default=str)
            for ws in snapshot:
                uid = self._user_map.get(ws)
                if not uid:
                    continue
                try:
                    user = await session.get(User, uid)
                    if user and user.role in ("ADMIN", "CEO", "FOUNDER", "CO_FOUNDER"):
                        await ws.send_text(raw)
                except Exception:
                    pass

    async def revoke_user_connections(self, user_id: int) -> None:
        """Send a session_revoked event to all sockets of user_id, then disconnect them."""
        message = {
            "type": "session_revoked",
            "message": "Your session has been administratively revoked.",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        raw = json.dumps(message, default=str)

        async with self._lock:
            sockets = [ws for ws, uid in self._user_map.items() if uid == user_id]

        for ws in sockets:
            try:
                await ws.send_text(raw)
                await ws.close(code=4003, reason="Session administratively revoked")
            except Exception:
                pass
            finally:
                await self.disconnect(ws)

    @property
    def connection_count(self) -> int:
        return len(self._connections)

    def is_subscribed_to(self, websocket: WebSocket, channel: str) -> bool:
        """Helper to check if a WebSocket is subscribed to a channel (mainly for testing)."""
        return channel in self._subscriptions.get(websocket, set())


# Global singleton used across the application
manager = ConnectionManager()

