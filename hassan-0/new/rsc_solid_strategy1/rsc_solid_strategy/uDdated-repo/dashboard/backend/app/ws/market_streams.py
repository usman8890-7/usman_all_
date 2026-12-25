"""
Market Streams: Background asyncio service that connects to Binance WebSocket combined streams
and streams real-time order books, trade tapes, and tickers using connection pooling/multiplexing.
"""
from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Dict, Set, List, Any

import websockets
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)


class MarketStreamer:
    """
    Manages a pool of persistent WebSocket connections to Binance to receive depth,
    trades, and ticker updates, multiplexing them to keep active streams per connection below limits.
    """

    def __init__(self) -> None:
        self._running = False
        self._connection_pool: List[Dict[str, Any]] = []
        self._sub_counts: Dict[str, int] = {}
        self._lock = asyncio.Lock()
        self._msg_id = 1
        self._max_streams_per_connection = 200  # Conservative safe limit well below 1024

    def _get_binance_param(self, stream: str, symbol: str) -> str:
        sym = symbol.lower()
        if stream == "depth":
            return f"{sym}@depth20@100ms"
        elif stream == "trades":
            return f"{sym}@trade"
        elif stream == "ticker":
            return f"{sym}@ticker"
        return ""

    async def _spawn_connection(self, initial_streams: Set[str] = None) -> Dict[str, Any]:
        """Spawn a new connection and insert it into the pool."""
        stop_event = asyncio.Event()
        streams = initial_streams or set()
        conn = {
            "ws": None,
            "streams": streams,
            "stop_event": stop_event,
            "task": None
        }
        
        # Create run task for this connection
        conn_index = len(self._connection_pool)
        task = asyncio.create_task(
            self._run_loop(conn),
            name=f"market-streamer-conn-{conn_index}"
        )
        conn["task"] = task
        self._connection_pool.append(conn)
        logger.info(f"[MarketStreamer] Spawned new connection. Active pool size: {len(self._connection_pool)}")
        return conn

    async def _close_connection(self, conn: Dict[str, Any]) -> None:
        """Gracefully close and discard a connection from the pool."""
        conn["stop_event"].set()
        ws = conn["ws"]
        if ws:
            try:
                await ws.close()
            except Exception:
                pass
        task = conn["task"]
        if task and not task.done():
            task.cancel()
        
        if conn in self._connection_pool:
            self._connection_pool.remove(conn)
        logger.info(f"[MarketStreamer] Closed connection. Active pool size: {len(self._connection_pool)}")

    async def subscribe(self, stream: str, symbol: str) -> None:
        """Increment client count and subscribe in the connection pool."""
        sym_upper = symbol.upper()
        channel = f"{stream}:{sym_upper}"
        param = self._get_binance_param(stream, sym_upper)
        if not param:
            return

        async with self._lock:
            count = self._sub_counts.get(channel, 0)
            self._sub_counts[channel] = count + 1
            logger.info(f"[MarketStreamer] Subscribed to {channel}. Count: {count + 1}")

            if count == 0:
                # Find an existing connection that already has this stream parameter
                target_conn = None
                for conn in self._connection_pool:
                    if param in conn["streams"]:
                        target_conn = conn
                        break
                
                # If not found, find a connection with available space
                if not target_conn:
                    for conn in self._connection_pool:
                        if len(conn["streams"]) < self._max_streams_per_connection:
                            target_conn = conn
                            break

                # If no connection has space, spawn a new one
                if not target_conn:
                    target_conn = await self._spawn_connection()

                target_conn["streams"].add(param)
                ws = target_conn["ws"]
                if ws and ws.open:
                    await self._send_command(ws, "SUBSCRIBE", [param])

    async def unsubscribe(self, stream: str, symbol: str) -> None:
        """Decrement client count and unsubscribe from Binance if last subscriber."""
        sym_upper = symbol.upper()
        channel = f"{stream}:{sym_upper}"
        param = self._get_binance_param(stream, sym_upper)
        if not param:
            return

        async with self._lock:
            count = self._sub_counts.get(channel, 0)
            if count <= 1:
                self._sub_counts.pop(channel, None)
                
                # Find the connection holding this stream
                for conn in self._connection_pool:
                    if param in conn["streams"]:
                        conn["streams"].discard(param)
                        ws = conn["ws"]
                        if ws and ws.open:
                            await self._send_command(ws, "UNSUBSCRIBE", [param])
                        
                        # Close connection if empty, but keep at least 1 alive
                        if len(conn["streams"]) == 0 and len(self._connection_pool) > 1:
                            await self._close_connection(conn)
                        break
            else:
                self._sub_counts[channel] = count - 1
                logger.info(f"[MarketStreamer] Unsubscribed from {channel}. Count: {count - 1}")

    async def force_unsubscribe_all_for_client(self, channels: List[str]) -> None:
        """Utility called when client disconnects to clean up reference counts."""
        for channel in channels:
            if ":" not in channel:
                continue
            try:
                stream, symbol = channel.split(":", 1)
                await self.unsubscribe(stream, symbol)
            except Exception as e:
                logger.error(f"[MarketStreamer] Error in dynamic cleanup of {channel}: {e}")

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        
        # Pre-seed default terminal symbols
        default_streams = set()
        for sym in ["BTCUSDT", "ETHUSDT", "SOLUSDT"]:
            default_streams.add(self._get_binance_param("depth", sym))
            default_streams.add(self._get_binance_param("trades", sym))
            default_streams.add(self._get_binance_param("ticker", sym))
            self._sub_counts[f"depth:{sym}"] = 1
            self._sub_counts[f"trades:{sym}"] = 1
            self._sub_counts[f"ticker:{sym}"] = 1

        async with self._lock:
            # Spawn initial connection holding default streams
            await self._spawn_connection(default_streams)

        logger.info("[MarketStreamer] Service started")

    async def stop(self) -> None:
        self._running = False
        async with self._lock:
            # Shutdown and discard all pool connections
            for conn in list(self._connection_pool):
                await self._close_connection(conn)
        logger.info("[MarketStreamer] Service stopped")

    async def _send_command(self, ws: websockets.WebSocketClientProtocol, method: str, params: list[str]) -> None:
        if not ws or not ws.open:
            return
        payload = {
            "method": method,
            "params": params,
            "id": self._msg_id
        }
        self._msg_id += 1
        try:
            await ws.send(json.dumps(payload))
            logger.debug(f"[MarketStreamer] Sent Binance WS command: {method} {params}")
        except Exception as e:
            logger.error(f"[MarketStreamer] Failed to send {method} command: {e}")

    async def _run_loop(self, conn: Dict[str, Any]) -> None:
        url = "wss://stream.binance.com:9443/stream"
        retry_delay = 1.0
        stop_event = conn["stop_event"]

        while self._running and not stop_event.is_set():
            try:
                logger.info(f"[MarketStreamer] Connecting WebSocket to: {url}")
                async with websockets.connect(url, ping_interval=20, ping_timeout=10) as ws:
                    conn["ws"] = ws
                    retry_delay = 1.0  # Reset retry delay

                    # Subscribe connection to its assigned streams
                    async with self._lock:
                        streams = list(conn["streams"])
                    if streams:
                        await self._send_command(ws, "SUBSCRIBE", streams)

                    async for raw_msg in ws:
                        if not self._running or stop_event.is_set():
                            break
                        try:
                            msg = json.loads(raw_msg)
                            await self._handle_binance_message(msg)
                        except json.JSONDecodeError:
                            pass
                        except Exception as e:
                            logger.error(f"[MarketStreamer] Error processing message: {e}")

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"[MarketStreamer] Connection pool socket error: {e}")
                conn["ws"] = None
                
                if stop_event.is_set() or not self._running:
                    break
                
                await asyncio.sleep(retry_delay)
                retry_delay = min(retry_delay * 2, 60.0)

    async def _handle_binance_message(self, wrapper: dict) -> None:
        if "stream" not in wrapper or "data" not in wrapper:
            return

        stream_name = wrapper["stream"]  # e.g., "btcusdt@depth20@100ms"
        data = wrapper["data"]

        parts = stream_name.split("@")
        if len(parts) < 2:
            return

        symbol_lower = parts[0]
        symbol_upper = symbol_lower.upper()
        stream_type = parts[1]

        if "depth" in stream_type:
            await ws_manager.broadcast({
                "type": "depth_update",
                "symbol": symbol_upper,
                "bids": [[float(p), float(q)] for p, q in data.get("bids", [])],
                "asks": [[float(p), float(q)] for p, q in data.get("asks", [])],
                "timestamp": int(time.time() * 1000)
            })
        elif stream_type == "trade":
            await ws_manager.broadcast({
                "type": "trade_update",
                "symbol": symbol_upper,
                "price": float(data["p"]),
                "size": float(data["q"]),
                "time": data["E"],
                "is_buyer_maker": data["m"]
            })
        elif stream_type == "ticker":
            await ws_manager.broadcast({
                "type": "ticker_update",
                "symbol": symbol_upper,
                "price": float(data["c"]),
                "high": float(data["h"]),
                "low": float(data["l"]),
                "volume": float(data["v"]),
                "timestamp": data["E"]
            })


# Global singleton instance
market_streamer = MarketStreamer()

