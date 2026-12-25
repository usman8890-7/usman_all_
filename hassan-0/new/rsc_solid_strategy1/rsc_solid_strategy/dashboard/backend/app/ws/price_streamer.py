"""
Price Streamer: background asyncio task that pushes live prices to all WS clients.
Fetches prices from exchange every WS_PRICE_INTERVAL_MS and broadcasts.
"""
from __future__ import annotations

import asyncio
import logging
import time
import requests
from datetime import datetime, timezone
from typing import Dict, List, Set

from app.config import settings
from app.core.exchange_manager import ExchangeManager
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)


class PriceStreamer:
    """
    Background task that periodically fetches prices for watched symbols
    and broadcasts them via WebSocket.
    """

    def __init__(self, exchange_manager: ExchangeManager) -> None:
        self.exchange_manager = exchange_manager
        self._watched_symbols: Set[str] = set()
        self._running = False
        self._task: asyncio.Task | None = None
        self._price_cache: Dict[str, float] = {}
        self._callbacks: List[callable] = []

    def register_callback(self, cb) -> None:
        """Register a callback that receives a Dict[str, float] of prices when fetched."""
        self._callbacks.append(cb)

    def subscribe(self, symbol: str) -> None:
        """Add symbol to the watch list."""
        self._watched_symbols.add(symbol.upper())

    def unsubscribe(self, symbol: str) -> None:
        self._watched_symbols.discard(symbol.upper())

    def set_symbols(self, symbols: List[str]) -> None:
        """Replace the entire watch list."""
        self._watched_symbols = {s.upper() for s in symbols}

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._stream_loop(), name="price-streamer")
        logger.info("[PriceStreamer] Started")

    async def stop(self) -> None:
        self._running = False
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        logger.info("[PriceStreamer] Stopped")

    async def _stream_loop(self) -> None:
        interval = settings.WS_PRICE_INTERVAL_MS / 1000.0  # Convert to seconds
        last_bulk_fetch = 0.0

        while self._running:
            try:
                now = time.time()
                has_connections = ws_manager.connection_count > 0
                
                # Fetch if we have active WebSocket connections, OR once every 5 seconds to keep background cache warm
                if has_connections or (now - last_bulk_fetch >= 5.0):
                    prices = await self._fetch_prices()
                    last_bulk_fetch = now
                    
                    if prices:
                        for sym, price in prices.items():
                            self._price_cache[sym] = price

                        # Trigger registered callbacks (e.g. AlertEngine)
                        for cb in self._callbacks:
                            try:
                                if asyncio.iscoroutinefunction(cb):
                                    await cb(prices)
                                else:
                                    cb(prices)
                            except Exception as cb_err:
                                logger.error(f"[PriceStreamer] Callback error: {cb_err}")

                        # Broadcast to all WebSocket clients if they are connected
                        if has_connections:
                            await ws_manager.broadcast(
                                {
                                    "type": "prices",
                                    "data": prices,
                                    "timestamp": datetime.now(timezone.utc).isoformat(),
                                }
                            )
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"[PriceStreamer] Error in stream loop: {e}")

            await asyncio.sleep(interval)

    async def _fetch_prices(self) -> Dict[str, float]:
        """Fetch prices for watched symbols from Binance using high-performance bulk public endpoints."""
        prices: Dict[str, float] = {}
        loop = asyncio.get_event_loop()
        
        def _fetch_endpoints():
            futures_prices = {}
            spot_prices = {}
            # Fetch Binance Futures prices in bulk (1 call covers all futures pairs)
            try:
                r = requests.get("https://fapi.binance.com/fapi/v1/ticker/price", timeout=5)
                if r.status_code == 200:
                    for item in r.json():
                        futures_prices[item["symbol"].upper()] = float(item["price"])
            except Exception as e:
                logger.debug(f"[PriceStreamer] Futures bulk fetch failed: {e}")
                
            # Fetch Binance Spot prices in bulk (1 call covers all spot pairs)
            try:
                r = requests.get("https://api.binance.com/api/v3/ticker/price", timeout=5)
                if r.status_code == 200:
                    for item in r.json():
                        spot_prices[item["symbol"].upper()] = float(item["price"])
            except Exception as e:
                logger.debug(f"[PriceStreamer] Spot bulk fetch failed: {e}")
            return {"futures": futures_prices, "spot": spot_prices}

        try:
            bulk_prices = await loop.run_in_executor(None, _fetch_endpoints)
            if bulk_prices:
                futures_dict = bulk_prices.get("futures", {})
                spot_dict = bulk_prices.get("spot", {})
                
                from app.database.redis_client import set_realtime_price
                
                # 1. Cache futures in Redis & memory
                for sym, price in futures_dict.items():
                    clean_sym = sym.upper().replace("/", "").replace(":", "")
                    await set_realtime_price("binance", clean_sym, "futures", price)
                    
                # 2. Cache spot in market-scoped Redis & memory only
                for sym, price in spot_dict.items():
                    clean_sym = sym.upper().replace("/", "").replace(":", "")
                    await set_realtime_price("binance", clean_sym, "spot", price)
                    
                # 3. Populate return dictionary with market-scoped keys only.
                # Unscoped SYMBOL prices are ambiguous when spot and futures both exist
                # and can create fake PnL by mixing market types.
                for watched in self._watched_symbols:
                    clean_watched = watched.upper().replace("/", "").replace(":", "")
                    
                    futures_price = futures_dict.get(clean_watched)
                    spot_price = spot_dict.get(clean_watched)
                    
                    if futures_price is not None:
                        prices[f"FUTURES:{clean_watched}"] = futures_price
                    if spot_price is not None:
                        prices[f"SPOT:{clean_watched}"] = spot_price
        except Exception as e:
            logger.error(f"[PriceStreamer] Error in bulk price fetch: {e}")
            
        # Fallback to single-symbol requests if bulk fetch completely failed or symbols are missing
        missing = [w for w in self._watched_symbols if w not in prices]
        if missing:
            async def _fetch_one_fallback(symbol: str) -> list[tuple[str, float]]:
                results = []
                # Fetch futures fallback
                try:
                    price_f = await loop.run_in_executor(
                        None,
                        lambda: self.exchange_manager.fetch_price("binance", symbol, "futures")
                    )
                    if price_f and price_f > 0:
                        results.append((f"FUTURES:{symbol}", price_f))
                except Exception:
                    pass
                # Fetch spot fallback
                try:
                    price_s = await loop.run_in_executor(
                        None,
                        lambda: self.exchange_manager.fetch_price("binance", symbol, "spot")
                    )
                    if price_s and price_s > 0:
                        results.append((f"SPOT:{symbol}", price_s))
                except Exception:
                    pass
                return results

            fallback_results = await asyncio.gather(*(_fetch_one_fallback(sym) for sym in missing), return_exceptions=True)
            for res in fallback_results:
                if isinstance(res, list):
                    for key, val in res:
                        prices[key] = val
                        parts = key.split(":")
                        if len(parts) == 2:
                            mt = parts[0].lower()
                            sym_clean = parts[1]
                            from app.database.redis_client import set_realtime_price
                            await set_realtime_price("binance", sym_clean, mt, val)
                    
        return prices

    def get_cached_price(self, symbol: str) -> float:
        """Return last known price for a symbol."""
        return self._price_cache.get(symbol.upper(), 0.0)


# Global singleton
price_streamer: PriceStreamer | None = None


def get_price_streamer(exchange_manager: ExchangeManager | None = None) -> PriceStreamer:
    global price_streamer
    if price_streamer is None:
        if exchange_manager is None:
            raise RuntimeError("PriceStreamer not yet initialized")
        price_streamer = PriceStreamer(exchange_manager)
    return price_streamer
