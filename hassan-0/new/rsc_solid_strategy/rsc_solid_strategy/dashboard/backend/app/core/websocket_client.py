import asyncio
import logging
from typing import Dict, Optional, Set, Tuple
import ccxt.pro as ccxtpro
from sqlalchemy import select

from app.database.session import AsyncSessionLocal
from app.database.models import BotConfig
from app.core.exchange_manager import _normalize_symbol, clean_symbol_key
from app.database.redis_client import set_realtime_price

logger = logging.getLogger("websocket_client")

class WebSocketClientManager:
    """
    Centralized WebSocket Price Feed Client Manager.
    - Connects to Binance, Bybit, OKX, Bitget, etc. via ccxt.pro.
    - Queries active bots to dynamically resolve symbol list.
    - Spawns background stream tasks for each active pair.
    - Updates local and Redis caches with sub-second price updates.
    """
    def __init__(self) -> None:
        self._exchange_instances: Dict[Tuple[str, str], ccxtpro.Exchange] = {} # (exchange_name, market_type) -> ccxtpro instance
        self._streaming_tasks: Dict[Tuple[str, str, str, str], asyncio.Task] = {} # (exchange, symbol, market_type, ccxt_symbol) -> task
        self._running = False
        self._manager_task: Optional[asyncio.Task] = None

    def start(self) -> None:
        """Start the background manager loop."""
        if self._running:
            return
        self._running = True
        self._manager_task = asyncio.create_task(self._run_manager_loop(), name="websocket-manager")
        logger.info("[WebSocket Manager] Started background manager loop.")

    async def stop(self) -> None:
        """Stop all streams and close exchange connections."""
        self._running = False
        if self._manager_task:
            self._manager_task.cancel()
            try:
                await self._manager_task
            except asyncio.CancelledError:
                pass

        # Cancel all streaming tasks
        for key, task in self._streaming_tasks.items():
            task.cancel()
        
        if self._streaming_tasks:
            await asyncio.gather(*self._streaming_tasks.values(), return_exceptions=True)
        self._streaming_tasks.clear()

        # Close all ccxt.pro connections
        for key, ex in self._exchange_instances.items():
            try:
                await ex.close()
            except Exception as e:
                logger.error(f"[WebSocket Manager] Error closing exchange {key}: {e}")
        self._exchange_instances.clear()
        logger.info("[WebSocket Manager] Stopped and cleaned up all connections.")

    def _get_exchange_instance(self, exchange_name: str, market_type: str) -> ccxtpro.Exchange:
        """Get or initialize a cached ccxt.pro public exchange instance."""
        ex_key = (exchange_name.lower(), market_type.lower())
        if ex_key not in self._exchange_instances:
            cls = getattr(ccxtpro, exchange_name.lower())
            
            # Resolve exchange configurations
            default_type = "future"
            if market_type == "futures":
                if exchange_name.lower() in ("okx", "bybit", "bitget", "gate", "mexc"):
                    default_type = "swap"
            else:
                default_type = "spot"

            params = {
                "enableRateLimit": True,
                "options": {"defaultType": default_type},
            }
            # Handle DNS bypass for OKX if needed
            if exchange_name.lower() == "okx":
                params["hostname"] = "okx.cab"

            self._exchange_instances[ex_key] = cls(params)
        return self._exchange_instances[ex_key]

    async def _run_manager_loop(self) -> None:
        """Periodically sync active symbols from DB and spawn/cancel streams."""
        while self._running:
            try:
                # 1. Fetch active targets from Database
                active_targets: Set[Tuple[str, str, str, str]] = set() # (exchange, symbol, market_type, ccxt_symbol)
                async with AsyncSessionLocal() as db:
                    result = await db.execute(select(BotConfig).where(BotConfig.active == True))
                    active_bots = result.scalars().all()
                    
                    for bot in active_bots:
                        exchange = (bot.exchange or "binance").lower()
                        market_type = (bot.market_type or "futures").lower()
                        s_settings = bot.strategy_settings or {}
                        
                        # Handle multi-pair configurations
                        if s_settings.get("deploy_mode") == "single_multi" and "pairs" in s_settings:
                            for p in s_settings["pairs"]:
                                if p.get("enabled", True):
                                    symbol = p.get("symbol")
                                    if symbol:
                                        ccxt_symbol = _normalize_symbol(symbol, market_type)
                                        active_targets.add((exchange, symbol.upper(), market_type, ccxt_symbol))
                        else:
                            # Single symbol configuration
                            symbol = bot.symbol
                            if symbol:
                                ccxt_symbol = _normalize_symbol(symbol, market_type)
                                active_targets.add((exchange, symbol.upper(), market_type, ccxt_symbol))

                    # Dynamically add symbols of currently open trades to keep prices updated
                    from app.database.models import Trade
                    result_trades = await db.execute(select(Trade).where(Trade.status == "OPEN"))
                    open_trades = result_trades.scalars().all()
                    for trade in open_trades:
                        exchange = (trade.exchange or "binance").lower()
                        market_type = (trade.market_type or "futures").lower()
                        symbol = trade.symbol
                        if symbol:
                            ccxt_symbol = _normalize_symbol(symbol, market_type)
                            active_targets.add((exchange, symbol.upper(), market_type, ccxt_symbol))

                # 2. Cancel streams that are no longer active
                inactive_keys = [k for k in self._streaming_tasks.keys() if k not in active_targets]
                for key in inactive_keys:
                    logger.info(f"[WebSocket Manager] Stopping stream for {key[0]} {key[1]} ({key[2]})")
                    task = self._streaming_tasks.pop(key)
                    task.cancel()

                # 3. Spawn streams for newly active targets
                for target in active_targets:
                    if target not in self._streaming_tasks:
                        logger.info(f"[WebSocket Manager] Spawning stream for {target[0]} {target[1]} ({target[2]})")
                        self._streaming_tasks[target] = asyncio.create_task(
                            self._watch_ticker_loop(*target)
                        )

            except Exception as e:
                logger.error(f"[WebSocket Manager] Error in manager loop: {e}", exc_info=True)

            # Sync active bots list every 15 seconds
            await asyncio.sleep(15)

    async def _watch_ticker_loop(self, exchange_name: str, symbol: str, market_type: str, ccxt_symbol: str) -> None:
        """Stream real-time price updates for a single symbol using watch_ticker."""
        import random
        while self._running:
            try:
                ex = self._get_exchange_instance(exchange_name, market_type)
                ticker = await ex.watch_ticker(ccxt_symbol)
                
                if ticker:
                    price = float(ticker.get("last") or ticker.get("close") or 0.0)
                    if price > 0:
                        # Write directly to Redis / local price cache
                        await set_realtime_price(exchange_name, symbol, market_type, price)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.debug(f"[WebSocket Stream] Connection error for {exchange_name} {ccxt_symbol}: {e}")
                # Exponential backoff retry to prevent spamming reconnection on exchange downtime
                await asyncio.sleep(random.uniform(2, 6))

# Module-level singleton manager
websocket_manager = WebSocketClientManager()
