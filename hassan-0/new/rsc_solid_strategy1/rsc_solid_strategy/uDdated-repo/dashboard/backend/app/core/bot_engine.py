# pyrefly: ignore-errors
"""
Bot Engine — terminal SMCStrategy; paper / demo / live execution.
Features:
- Auto-reconnect on internet disconnect (exponential backoff)
- Resume from DB on restart (no duplicate trades)
- 1m candle storage per tick in CandleStore table
- Per-pair trade deduplication via BotResumeState
"""
from __future__ import annotations

import asyncio
import ccxt
import logging
import os
import sys
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Tuple
import pandas as pd

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from sqlalchemy import select, and_, func
import sqlalchemy.exc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exchange_manager import ExchangeManager, _normalize_symbol
from app.core.strategy_builder import build_live_strategy
from app.database.models import BotConfig, BotResumeState, CandleStore, Trade, PendingSignal, UserEnvironmentBalance
from app.database.session import AsyncSessionLocal
from app.strategies.rsc_strategy_adapter import Config
from backtest.execution_rules import Candle, decide_exit
from app.core.notifications import (
    notify_trade_opened, notify_trade_closed, notify_trade_queued, notify_limit_reached, notify_margin_warning, send_notification
)


logger = logging.getLogger(__name__)


def normalize_signal_timestamp(signal_ts: Any) -> Optional[datetime]:
    if not signal_ts:
        return None
    try:
        import pandas as pd
        if isinstance(signal_ts, datetime):
            return signal_ts.replace(tzinfo=None)
        if isinstance(signal_ts, pd.Timestamp):
            return signal_ts.to_pydatetime().replace(tzinfo=None)
        dt = pd.to_datetime(signal_ts)
        if hasattr(dt, "to_pydatetime"):
            return dt.to_pydatetime().replace(tzinfo=None)
        return dt.replace(tzinfo=None)
    except Exception:
        return None

# Auto-reconnect settings
_RECONNECT_DELAYS = [5, 10, 30, 60, 120]   # seconds between retries
_MAX_RECONNECT_ATTEMPTS = 10
_MAX_TICK_ERRORS = max(1, int(os.getenv("RSC_BOT_MAX_TICK_ERRORS", "5")))

# Throttle cache for 1m database candle storage to reduce DB pressure
_last_stored_candles: Dict[str, float] = {}


def _is_minimum_order_size_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "min_notional" in msg
        or "minimum notional" in msg
        or "min notional" in msg
        or "minimum amount" in msg
        or "min amount" in msg
        or "less than minimum" in msg
        or "below exchange minimum" in msg
        or "filter failure: lot_size" in msg
    )


async def get_allocated_capital(
    db: AsyncSession,
    user_id: Optional[int],
    mode: str,
    market_type: str,
    fallback_amount: float,
) -> float:
    """Retrieve isolated balance per user, environment and market type."""
    if user_id:
        result = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(
                    UserEnvironmentBalance.user_id == user_id,
                    UserEnvironmentBalance.mode == mode,
                    UserEnvironmentBalance.market_type == market_type
                )
            )
        )
        row = result.scalar_one_or_none()
        if row:
            return float(row.balance)
    return float(fallback_amount)


def calculate_compounded_account_size(
    starting_capital: float,
    closed_trades: List[Trade],
    settings: Dict[str, Any],
    bot_created_at: datetime
) -> float:
    """
    Reconciles capital compounding period-by-period.
    Only completed periods (Daily/Weekly/Monthly/Custom) compound positive profits (at reinvest_pct).
    Any negative period loss directly reduces capital.
    """
    if not settings.get("compounding_enabled"):
        return starting_capital

    frequency = settings.get("compounding_frequency", "monthly")
    reinvest_pct = float(settings.get("compounding_reinvest_pct") or 50.0) / 100.0
    custom_days = int(settings.get("compounding_custom_days") or 15)
    compounding_cap = settings.get("compounding_cap")
    cap_val = float(compounding_cap) if compounding_cap is not None else None

    # Determine period duration in seconds
    if frequency == "daily":
        period_seconds = 24 * 3600
    elif frequency == "weekly":
        period_seconds = 7 * 24 * 3600
    elif frequency == "monthly":
        period_seconds = 30 * 24 * 3600
    elif frequency == "custom_days":
        period_seconds = custom_days * 24 * 3600
    else:
        period_seconds = 30 * 24 * 3600

    # Ensure bot_created_at is tz-aware UTC
    if bot_created_at.tzinfo is None:
        bot_created_at = bot_created_at.replace(tzinfo=timezone.utc)
    start_time = bot_created_at.timestamp()
    current_capital = starting_capital
    now_ts = datetime.now(timezone.utc).timestamp()

    # Group trade net PnLs by their period index
    period_pnls: Dict[int, List[float]] = {}
    for t in closed_trades:
        if not t.closed_at:
            continue
        closed_at = t.closed_at
        if closed_at.tzinfo is None:
            closed_at = closed_at.replace(tzinfo=timezone.utc)
        ts = closed_at.timestamp()
        if ts < start_time:
            continue
        period_idx = int((ts - start_time) // period_seconds)
        
        # Only compound completed periods
        if start_time + (period_idx + 1) * period_seconds <= now_ts:
            period_pnls.setdefault(period_idx, []).append(float(t.net_pnl or 0.0))

    # Apply compounding period by period in chronological order
    sorted_periods = sorted(period_pnls.keys())
    for p_idx in sorted_periods:
        pnl_sum = sum(period_pnls[p_idx])
        if pnl_sum > 0:
            current_capital += pnl_sum * reinvest_pct
        else:
            current_capital += pnl_sum # Deduct full loss

        # Apply cap if defined
        if cap_val is not None and current_capital > cap_val:
            current_capital = cap_val

    return max(0.01, current_capital)


def resolve_risk_base_capital(settings: Dict[str, Any], fallback_account_size: float) -> float:
    """Capital base used for position sizing: allocation first, total account fallback."""
    for key in (
        "fund_allocation",
        "max_fund_allocation",
        "allowed_trading_capital",
        "allocated_size",
        "account_size",
    ):
        raw = settings.get(key)
        if raw is None or raw == "":
            continue
        try:
            value = float(raw)
        except (TypeError, ValueError):
            continue
        if value > 0:
            return value
    return max(0.01, float(fallback_account_size))


async def realized_pnl_for_risk_budget(
    db: AsyncSession,
    bot: BotConfig,
    mode: str,
    market_type: str,
) -> float:
    """Closed PnL for the bot's risk budget across all configured symbols."""
    result = await db.execute(
        select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
            and_(
                Trade.bot_id == bot.id,
                Trade.mode == mode,
                Trade.market_type == market_type,
                Trade.status.in_(["WIN", "LOSS"]),
            )
        )
    )
    return float(result.scalar() or 0.0)


async def risk_budget_is_exhausted(
    db: AsyncSession,
    bot: BotConfig,
    mode: str,
    market_type: str,
    risk_base_capital: float,
) -> bool:
    if risk_base_capital <= 0:
        return False
    realized_pnl = await realized_pnl_for_risk_budget(db, bot, mode, market_type)
    return realized_pnl <= -abs(float(risk_base_capital))


def build_trade_strategy_snapshot(
    bot: BotConfig,
    symbol: str,
    timeframe: str,
    exchange: str,
    market_type: str,
    mode: str,
    settings: Dict[str, Any],
) -> Dict[str, Any]:
    """Immutable provenance saved on every bot trade."""
    strategy_id = settings.get("strategy_id")
    strategy_ids = settings.get("strategy_ids") or ([strategy_id] if strategy_id else [])
    return {
        "bot_id": bot.id,
        "bot_name": bot.name,
        "symbol": symbol,
        "timeframe": timeframe,
        "exchange": exchange,
        "market_type": market_type,
        "mode": mode,
        "strategy_id": strategy_id,
        "strategy_ids": strategy_ids,
        "fund_allocation": settings.get("fund_allocation"),
        "allowed_trading_capital": settings.get("allowed_trading_capital"),
        "allocated_size": settings.get("allocated_size"),
        "risk_pct": settings.get("risk_pct"),
        "risk_usd": settings.get("risk_usd"),
        "reward_ratio": settings.get("reward_ratio") or settings.get("take_profit_rr"),
        "max_trades_per_day": settings.get("max_trades_per_day"),
        "max_concurrent": settings.get("max_concurrent"),
        "direction": settings.get("direction"),
        "settings": dict(settings or {}),
    }


def calculate_dynamic_expiry_hours(timeframe: str) -> float:
    """Calculate expiration duration dynamically: 5m -> 15m, 15m -> 45m, 1h -> 3h."""
    tf = timeframe.lower().strip()
    if tf == "1m":
        return 5.0 / 60.0
    elif tf == "3m":
        return 9.0 / 60.0
    elif tf == "5m":
        return 15.0 / 60.0
    elif tf == "15m":
        return 45.0 / 60.0
    elif tf == "30m":
        return 1.5
    elif tf == "45m":
        return 2.25
    elif tf == "1h":
        return 3.0
    elif tf == "2h":
        return 6.0
    elif tf == "3h":
        return 9.0
    elif tf == "4h":
        return 12.0
    elif tf == "8h":
        return 24.0
    elif tf == "1d":
        return 72.0
    return 3.0


async def completed_setup_exists(
    db: AsyncSession,
    bot_id: int,
    symbol: str,
    mode: str,
    market_type: str,
    side: str,
    entry_price: float,
    stop_loss: float,
) -> bool:
    """Return True when this exact entry/SL setup was already finished in the same environment."""
    price_tolerance = max(abs(entry_price) * 0.0001, 1e-12)
    sl_tolerance = max(abs(stop_loss) * 0.0001, 1e-12)
    result = await db.execute(
        select(Trade).where(
            and_(
                Trade.bot_id == bot_id,
                Trade.symbol == symbol,
                Trade.mode == mode,
                Trade.market_type == market_type,
                Trade.side == side,
                Trade.status.in_(["WIN", "LOSS"]),
            )
        )
    )
    for trade in result.scalars().all():
        if (
            abs(float(trade.entry_price or 0.0) - entry_price) <= price_tolerance
            and abs(float(trade.stop_loss or 0.0) - stop_loss) <= sl_tolerance
        ):
            return True
    return False


async def enqueue_pending_signal(
    db: AsyncSession,
    bot: BotConfig,
    symbol: str,
    market_type: str,
    side: str,
    entry_price: float,
    stop_loss: float,
    take_profit: float,
    quantity: float,
    risk_amount_usd: float,
    settings: dict,
    score: float = 0.0,
) -> None:
    """Store strategy signal in the smart queue if it cannot execute due to capital or risk constraints."""
    from datetime import datetime, timezone, timedelta
    
    custom_expiry = settings.get("signal_expiry_hours")
    if custom_expiry is not None:
        expiry_hours = float(custom_expiry)
    else:
        expiry_hours = calculate_dynamic_expiry_hours(bot.timeframe)
            # Set signal expiry to exactly 8 days as requested by the user
    expiry_time = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=8)
    
    stop_dist = abs(entry_price - stop_loss)
    target_dist = abs(take_profit - entry_price)
    rr = target_dist / stop_dist if stop_dist > 0 else 0.0

    if await completed_setup_exists(db, bot.id, symbol, bot.mode, market_type, side, entry_price, stop_loss):
        logger.info(
            f"[Bot {bot.id}] Completed setup skipped: {symbol} {side} "
            f"entry={entry_price} SL={stop_loss}"
        )
        return
    
    # Avoid duplicate pending signals (tolerance-based float comparison)
    res = await db.execute(
        select(PendingSignal).where(
            and_(
                PendingSignal.bot_id == bot.id,
                PendingSignal.symbol == symbol,
                PendingSignal.mode == bot.mode,
                PendingSignal.market_type == market_type,
                PendingSignal.status == "PENDING",
            )
        )
    )
    existing_signals = res.scalars().all()
    price_tolerance = entry_price * 0.0001  # 0.01% tolerance
    for existing in existing_signals:
        if abs(existing.entry_price - entry_price) < price_tolerance:
            logger.debug(f"[Bot {bot.id}] Duplicate signal skipped: {symbol} @ {entry_price} (existing: {existing.entry_price})")
            return
        
    pending = PendingSignal(
        bot_id=bot.id,
        symbol=symbol,
        mode=bot.mode,
        market_type=market_type,
        strategy_name=settings.get("strategy_id", "Strategy"),
        side=side,
        entry_price=entry_price,
        stop_loss=stop_loss,
        take_profit=take_profit,
        quantity=quantity,
        risk_amount_usd=risk_amount_usd,
        risk_reward_ratio=rr,
        score=score,
        expiry=expiry_time,
        status="PENDING",
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(pending)
    try:
        await db.commit()
        await notify_trade_queued(bot.user_id, pending)
    except Exception as dup_err:
        await db.rollback()
        if "UNIQUE" in str(dup_err) or "IntegrityError" in type(dup_err).__name__:
            logger.warning(f"[Bot {bot.id}] Duplicate signal constraint hit for {symbol} @ {entry_price}: {dup_err}")
        else:
            logger.error(f"[Bot {bot.id}] Failed to commit pending signal: {dup_err}")
            raise



class BotRunner:

    def __init__(
        self,
        bot_id: int,
        exchange_manager: ExchangeManager,
        stop_event: asyncio.Event,
    ) -> None:
        self.bot_id = bot_id
        self.exchange_manager = exchange_manager
        self.stop_event = stop_event
        self._last_signal_ts: Dict[str, str] = {}
        self._trades_today: Dict[str, int] = {}
        self._reconnect_attempts = 0
        self._initialized = False
        # Per-bot lock: prevents two concurrent multi-pair ticks from both
        # passing the capital / margin guard at the same time and double-spending.
        self._capital_lock: asyncio.Lock = asyncio.Lock()

    async def _load_resume_state(self) -> None:
        """Load last signal timestamps from DB to prevent duplicate trades after restart."""
        async with AsyncSessionLocal() as db:
            bot_row = await db.get(BotConfig, self.bot_id)
            self.user_id = bot_row.user_id if bot_row else None
            self.profile_id = f"u_{self.user_id}" if self.user_id else "default"
            today = datetime.now(timezone.utc).date().isoformat()
            result = await db.execute(
                select(BotResumeState).where(BotResumeState.bot_id == self.bot_id)
            )
            rows = result.scalars().all()
            for row in rows:
                if row.last_signal_ts:
                    self._last_signal_ts[row.pair_key] = row.last_signal_ts
                # Only restore today's trade count
                if row.trade_date == today and row.trades_today:
                    day_key = f"{today}:{row.pair_key.split(':')[0]}"
                    self._trades_today[day_key] = row.trades_today
        logger.info(f"[Bot {self.bot_id}] Resumed state: {len(self._last_signal_ts)} pairs loaded")

    async def _save_resume_state(self, pair_key: str, signal_ts: str, trades_today: int) -> None:
        """Persist signal state to DB so next restart knows where we left off."""
        today = datetime.now(timezone.utc).date().isoformat()
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(BotResumeState).where(
                    and_(BotResumeState.bot_id == self.bot_id, BotResumeState.pair_key == pair_key)
                )
            )
            row = result.scalar_one_or_none()
            if row:
                row.last_signal_ts = signal_ts
                row.trades_today = trades_today
                row.trade_date = today
            else:
                db.add(BotResumeState(
                    bot_id=self.bot_id,
                    pair_key=pair_key,
                    last_signal_ts=signal_ts,
                    trades_today=trades_today,
                    trade_date=today,
                ))
            await db.commit()

    async def _store_candles(self, symbol: str, mode: str) -> None:
        """Fetch latest 1m candles from exchange and store in CandleStore DB."""
        # Throttle check: max once every 5 minutes (300 seconds) per symbol + mode
        cache_key = f"{symbol.upper()}:{mode.lower()}"
        now = datetime.now(timezone.utc).timestamp()
        if cache_key in _last_stored_candles:
            if now - _last_stored_candles[cache_key] < 300.0:
                return
        _last_stored_candles[cache_key] = now

        from sqlalchemy import delete as sa_delete
        from app.core.exchange_manager import clean_symbol_key

        try:
            async with AsyncSessionLocal() as db:
                bot_row = await db.get(BotConfig, self.bot_id)
                exchange = (bot_row.exchange if bot_row and bot_row.exchange else "binance").lower()
                market_type = (bot_row.market_type if bot_row and bot_row.market_type else "futures").lower()
                actual_mode = (bot_row.mode if bot_row and bot_row.mode else mode or "paper").lower()

            loop = asyncio.get_event_loop()
            df = await loop.run_in_executor(
                None,
                lambda: self.exchange_manager.fetch_ohlcv(
                    exchange,
                    symbol,
                    "1m",
                    limit=10,
                    market_type=market_type,
                ),
            )
            if df is None or df.empty:
                return

            clean_symbol = clean_symbol_key(symbol)
            rows = []
            for ts, row in df.tail(10).iterrows():
                if hasattr(ts, "to_pydatetime"):
                    ts_dt = ts.to_pydatetime()
                else:
                    ts_dt = pd.Timestamp(ts).to_pydatetime()
                if ts_dt.tzinfo is not None:
                    ts_dt = ts_dt.astimezone(timezone.utc).replace(tzinfo=None)
                rows.append(
                    {
                        "symbol": clean_symbol,
                        "timeframe": "1m",
                        "timestamp": ts_dt,
                        "open": float(row["open"]),
                        "high": float(row["high"]),
                        "low": float(row["low"]),
                        "close": float(row["close"]),
                        "volume": float(row.get("volume", 0.0) or 0.0),
                        "mode": actual_mode,
                    }
                )
            if not rows:
                return

            async with AsyncSessionLocal() as db:
                for data in rows:
                    existing = await db.execute(
                        select(CandleStore).where(
                            and_(
                                CandleStore.symbol == data["symbol"],
                                CandleStore.timeframe == data["timeframe"],
                                CandleStore.timestamp == data["timestamp"],
                                CandleStore.mode == data["mode"],
                            )
                        )
                    )
                    candle = existing.scalar_one_or_none()
                    if candle:
                        candle.open = data["open"]
                        candle.high = data["high"]
                        candle.low = data["low"]
                        candle.close = data["close"]
                        candle.volume = data["volume"]
                    else:
                        db.add(CandleStore(**data))

                cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=7)
                await db.execute(
                    sa_delete(CandleStore).where(
                        and_(
                            CandleStore.symbol == clean_symbol,
                            CandleStore.timeframe == "1m",
                            CandleStore.mode == actual_mode,
                            CandleStore.timestamp < cutoff,
                        )
                    )
                )
                await db.commit()
        except Exception as e:
            logger.debug(f"[Bot {self.bot_id}] CandleStore update failed for {symbol}: {e}")

    async def _try_reconnect(self, exchange: str, db: AsyncSession) -> bool:
        """Try to reconnect to exchange using saved credentials for bot mode."""
        from sqlalchemy import select as sa_select
        from app.database.models import Settings
        from app.core.credentials import get_credentials, profile_setting_key
        try:
            bot_row = await db.get(BotConfig, self.bot_id)
            user_id = bot_row.user_id if bot_row else None
            profile_id = f"u_{user_id}" if user_id else "default"
            mode = (bot_row.mode if bot_row and bot_row.mode else "paper")
            market_type = (bot_row.market_type if bot_row and bot_row.market_type else "spot")
            if not bot_row:
                result4 = await db.execute(
                    sa_select(Settings).where(Settings.key == profile_setting_key(profile_id, "trading_mode"))
                )
                mode_row = result4.scalar_one_or_none()
                mode = mode_row.value if mode_row and mode_row.value else "paper"
            api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)

            if mode == "paper":
                return True  # Paper mode always "connected"

            if not api_key or not secret:
                logger.warning(f"[Bot {self.bot_id}] No API credentials for reconnect")
                return False

            conn_key = f"{exchange.lower()}:{profile_id}:{mode}:{market_type}"
            success, msg = self.exchange_manager.connect(
                conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type,
            )
            if success:
                logger.info(f"[Bot {self.bot_id}] Reconnected to {exchange}")
                self._reconnect_attempts = 0
            else:
                logger.warning(f"[Bot {self.bot_id}] Reconnect failed: {msg}")
            return success
        except Exception as e:
            logger.error(f"[Bot {self.bot_id}] Reconnect error: {e}")
            return False

    def _is_exchange_ready(self, exchange: str, mode: str, market_type: str) -> bool:
        """Authenticated exchange must match the bot's exact mode and market."""
        if mode == "paper":
            return True
        profile_id = getattr(self, "profile_id", "default")
        conn_key = f"{exchange.lower()}:{profile_id}:{mode}:{market_type}"
        return (
            self.exchange_manager.is_connected(conn_key)
            and self.exchange_manager.get_connection_mode(conn_key) == mode
            and getattr(self.exchange_manager, "_market_types", {}).get(conn_key) == market_type
        )

    @staticmethod
    def _extract_spot_oco_order_ids(result: Dict[str, Any]) -> tuple[str | None, str | None]:
        tp_id = None
        sl_id = None
        for order in result.get("orderReports") or result.get("orders") or []:
            oid = order.get("orderId") or order.get("id")
            otype = str(order.get("type") or order.get("orderType") or "").lower()
            if not oid:
                continue
            if "stop" in otype:
                sl_id = str(oid)
            elif tp_id is None:
                tp_id = str(oid)
        return tp_id, sl_id

    async def _attach_spot_protection(
        self,
        db: AsyncSession,
        trade: Trade,
        conn_key: str,
        symbol: str,
    ) -> None:
        """Best-effort immediate Spot OCO protection after an exchange fill."""
        if (trade.market_type or "futures") != "spot" or trade.mode not in ("testnet", "live"):
            return
        qty = float(trade.filled_quantity or trade.quantity or 0.0)
        tp = float(trade.take_profit or 0.0)
        sl = float(trade.stop_loss or 0.0)
        if qty <= 0 or tp <= 0 or sl <= 0:
            return

        loop = asyncio.get_event_loop()
        close_side = "SELL" if trade.direction == "LONG" else "BUY"
        try:
            result_oco = await loop.run_in_executor(
                None,
                lambda: self.exchange_manager.create_spot_oco_order(
                    exchange_id=conn_key,
                    symbol=symbol,
                    side=close_side,
                    qty=qty,
                    take_profit=tp,
                    stop_loss=sl,
                ),
            )
            oco_tp_id, oco_sl_id = self._extract_spot_oco_order_ids(result_oco or {})
            trade.exchange_tp_order_id = oco_tp_id or str((result_oco or {}).get("listOrderId") or (result_oco or {}).get("orderListId") or "")
            trade.exchange_sl_order_id = oco_sl_id or trade.exchange_tp_order_id
            trade.tp_sl_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
            trade.tp_sl_recovery_count = 0
            await db.commit()
            logger.info(f"[Bot {self.bot_id}] Spot OCO protection attached for trade {trade.id} ({symbol}).")
        except Exception as protection_err:
            trade.notes = (
                f"{str(trade.notes or '').strip()} spot_protection_pending:{protection_err}"
            ).strip()
            await db.commit()
            logger.warning(
                f"[Bot {self.bot_id}] Spot OCO immediate attach failed for trade {trade.id} "
                f"({symbol}); verifier will retry: {protection_err}"
            )

    async def _cancel_trade_protection_orders(
        self,
        trade: Trade,
        conn_key: str,
        symbol: str,
    ) -> bool:
        """Cancel stored exchange TP/SL/OCO orders and keep IDs for any failed cancels."""
        order_ids = [trade.exchange_tp_order_id, trade.exchange_sl_order_id]
        seen: set[str] = set()
        cancelled: set[str] = set()
        failed: set[str] = set()
        loop = asyncio.get_event_loop()
        for order_id in order_ids:
            if not order_id or order_id in seen:
                continue
            seen.add(order_id)
            try:
                await loop.run_in_executor(
                    None, lambda order_id=order_id: self.exchange_manager.cancel_order(conn_key, order_id, symbol)
                )
                cancelled.add(order_id)
            except Exception as cancel_err:
                failed.add(order_id)
                logger.debug(
                    f"[Bot {self.bot_id}] Protection order cleanup skipped/failed for "
                    f"trade {trade.id} order {order_id}: {cancel_err}"
                )
        if trade.exchange_tp_order_id in cancelled:
            trade.exchange_tp_order_id = None
        if trade.exchange_sl_order_id in cancelled:
            trade.exchange_sl_order_id = None
        return not failed

    async def _adjust_cached_balance_after_close(
        self,
        db: AsyncSession,
        trade: Trade,
        mode: str,
        market_type: str,
        net_pnl: float,
    ) -> None:
        """Adjust cached balance after a live/testnet managed close.

        Live/testnet balances represent exchange account value snapshots. Since
        live spot entries are not deducted from this cache at entry time, only
        realized net PnL is applied here. Paper spot accounting is handled by the
        paper worker, which does deduct principal at entry.
        """
        if not trade.user_id:
            return
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(
                    UserEnvironmentBalance.user_id == trade.user_id,
                    UserEnvironmentBalance.mode == mode,
                    UserEnvironmentBalance.market_type == market_type,
                )
            )
        )
        bal_row = res_bal.scalar_one_or_none()
        if bal_row:
            bal_row.balance = float(bal_row.balance) + net_pnl

    async def stop_with_error(self, error_msg: str) -> None:
        """Deactivate the bot in the database, write the error message, send a notification, and set the stop event."""
        logger.error(f"[Bot {self.bot_id}] Stopping with error: {error_msg}")
        async with AsyncSessionLocal() as db:
            bot = await db.get(BotConfig, self.bot_id)
            if bot:
                bot.active = False
                settings = dict(bot.strategy_settings or {})
                settings["error"] = True
                settings["error_message"] = error_msg
                bot.strategy_settings = settings
                db.add(bot)
                await db.commit()
                
                # Send notification
                try:
                    await send_notification(
                        bot.user_id,
                        "BOT_ERROR",
                        f"Bot {self.bot_id} ({bot.symbol} {bot.timeframe}) stopped with error: {error_msg}"
                    )
                except Exception as ne:
                    logger.warning(f"Failed to send error notification: {ne}")

                # Send email notification
                try:
                    from app.database.models import User
                    from app.core.notifications import send_system_email
                    user_row = await db.get(User, bot.user_id) if bot.user_id else None
                    if user_row and user_row.email:
                        await send_system_email(
                            recipient_email=user_row.email,
                            subject=f"Bot {bot.name} Error Shutdown Alert",
                            message=(
                                f"Bot Name: {bot.name}\n"
                                f"Symbol: {bot.symbol}\n"
                                f"Timeframe: {bot.timeframe}\n"
                                f"Market Type: {bot.market_type}\n"
                                f"Mode: {bot.mode}\n\n"
                                f"The bot has encountered a critical failure and has been shut down with the following error:\n{error_msg}"
                            ),
                            username=user_row.username
                        )
                except Exception as em_err:
                    logger.warning(f"Failed to send error shutdown email: {em_err}")
        
        self.stop_event.set()

    async def run(self) -> None:
        logger.info(f"[Bot {self.bot_id}] Started")
        # Load resume state from DB before first tick
        try:
            await self._load_resume_state()
            self._initialized = True
        except Exception as e:
            await self.stop_with_error(f"Initialization failed: {str(e)}")
            return

        consecutive_tick_errors = 0
        while not self.stop_event.is_set():
            try:
                await self._tick()
                await self._touch_heartbeat()
                self._reconnect_attempts = 0  # Reset on success
                consecutive_tick_errors = 0
            except asyncio.CancelledError:
                break
            except ConnectionError as e:
                # Internet/exchange connection issue — try auto-reconnect
                logger.warning(f"[Bot {self.bot_id}] Connection error: {e}")
                await self._handle_reconnect()
            except sqlalchemy.exc.SQLAlchemyError as e:
                logger.warning(f"[Bot {self.bot_id}] Database query or connection error (will retry next tick): {e}")
                # Wait 10 seconds before next attempt, avoiding CPU spin if DB is down
                await asyncio.sleep(10)
            except Exception as e:
                consecutive_tick_errors += 1
                logger.error(
                    "[Bot %s] Tick error %s/%s: %s",
                    self.bot_id,
                    consecutive_tick_errors,
                    _MAX_TICK_ERRORS,
                    e,
                    exc_info=True,
                )
                if consecutive_tick_errors >= _MAX_TICK_ERRORS:
                    await self.stop_with_error(
                        f"{consecutive_tick_errors} consecutive tick errors: {str(e)}"
                    )
                    break
                await asyncio.sleep(min(30, 5 * consecutive_tick_errors))
                continue
            await asyncio.sleep(30)
        logger.info(f"[Bot {self.bot_id}] Stopped")

    async def _touch_heartbeat(self) -> None:
        """Mark the bot alive even when no trade signal opens on this tick."""
        try:
            async with AsyncSessionLocal() as db:
                bot = await db.get(BotConfig, self.bot_id)
                if bot:
                    bot.last_heartbeat = datetime.now(timezone.utc).replace(tzinfo=None)
                    await db.commit()
        except Exception as e:
            logger.debug(f"[Bot {self.bot_id}] Heartbeat update failed: {e}")

    async def _handle_reconnect(self) -> None:
        """Auto-reconnect with exponential backoff."""
        if self._reconnect_attempts >= _MAX_RECONNECT_ATTEMPTS:
            err_msg = f"Max reconnect attempts ({_MAX_RECONNECT_ATTEMPTS}) reached. Bot will stop."
            logger.error(f"[Bot {self.bot_id}] {err_msg}")
            await self.stop_with_error(err_msg)
            return

        delay = _RECONNECT_DELAYS[min(self._reconnect_attempts, len(_RECONNECT_DELAYS) - 1)]
        self._reconnect_attempts += 1
        logger.info(f"[Bot {self.bot_id}] Reconnect attempt {self._reconnect_attempts}/{_MAX_RECONNECT_ATTEMPTS} in {delay}s")
        await asyncio.sleep(delay)

        async with AsyncSessionLocal() as db:
            bot = await db.get(BotConfig, self.bot_id)
            if bot:
                await self._try_reconnect(bot.exchange, db)

    async def _handle_delisted_bot(self, bot: BotConfig, symbol: str, error: Exception) -> None:
        """Deactivate bot, send WebSocket notification and SMTP email when a symbol is invalid or delisted."""
        logger.warning(f"[Bot {self.bot_id}] Invalid or delisted symbol {symbol} caught: {error}")

        # De-duplicate: only notify once per symbol per bot session lifetime
        if not hasattr(self, "_notified_delist_symbols"):
            self._notified_delist_symbols: set = set()
        already_notified = symbol in self._notified_delist_symbols
        self._notified_delist_symbols.add(symbol)

        try:
            from app.database.session import AsyncSessionLocal
            from app.database.models import User
            from app.core.notifications import send_notification, send_system_email
            from sqlalchemy.orm.attributes import flag_modified

            async with AsyncSessionLocal() as db:
                local_bot = await db.get(BotConfig, bot.id)
                if local_bot:
                    local_bot.active = False
                    s = dict(local_bot.strategy_settings or {})
                    s["error"] = True
                    s["error_message"] = f"Coin Delisted/Invalid: {str(error)}"
                    local_bot.strategy_settings = s
                    flag_modified(local_bot, "strategy_settings")  # Force SQLAlchemy to detect JSONB mutation
                    db.add(local_bot)
                    await db.commit()

                # Get user details for notifications
                user_row = await db.get(User, bot.user_id) if bot.user_id else None
                user_email = user_row.email if user_row else None
                user_name = user_row.username if user_row else "User"

            if not already_notified:
                # 1. Send WebSocket notification
                await send_notification(
                    bot.user_id,
                    "BOT_ERROR",
                    f"Coin {symbol} has been delisted or is invalid on Binance. Bot has been deactivated."
                )

                # 2. Send email notification
                if user_email:
                    await send_system_email(
                        recipient_email=user_email,
                        subject=f"Delisted/Invalid Coin Alert for Bot {bot.name}",
                        message=(
                            f"Bot Name: {bot.name}\n"
                            f"Coin Symbol: {symbol}\n"
                            f"Market Type: {bot.market_type}\n"
                            f"Mode: {bot.mode}\n\n"
                            f"Binance returned an invalid symbol error for this pair. "
                            f"The bot has been automatically deactivated to prevent rate limit penalties and system lag."
                        ),
                        username=user_name
                    )
            else:
                logger.debug(f"[Bot {self.bot_id}] Skipping duplicate delist notification for {symbol}")
        except Exception as e:
            logger.error(f"[Bot {self.bot_id}] Failed to handle delisted bot for {symbol}: {e}")

    async def _handle_delisted_pair(self, pair_cfg: Dict[str, Any], symbol: str, error: Exception) -> None:
        """Deactivate specific pair in multi-pair configuration, notify user via WS and email."""
        logger.warning(f"[Bot {self.bot_id}] Invalid or delisted pair {symbol} caught: {error}")

        # De-duplicate: only notify once per symbol per bot session lifetime
        if not hasattr(self, "_notified_delist_symbols"):
            self._notified_delist_symbols: set = set()
        already_notified = symbol in self._notified_delist_symbols
        self._notified_delist_symbols.add(symbol)

        try:
            from app.database.session import AsyncSessionLocal
            from app.database.models import User
            from app.core.notifications import send_notification, send_system_email
            from sqlalchemy.orm.attributes import flag_modified

            async with AsyncSessionLocal() as db:
                local_bot = await db.get(BotConfig, self.bot_id)
                if local_bot:
                    s = dict(local_bot.strategy_settings or {})
                    pairs = s.get("pairs") or []
                    updated_pairs = []
                    for p in pairs:
                        if p.get("symbol") == symbol:
                            p["enabled"] = False
                            p["error"] = True
                            p["error_message"] = f"Coin Delisted/Invalid: {str(error)}"
                        updated_pairs.append(p)
                    s["pairs"] = updated_pairs
                    local_bot.strategy_settings = s
                    flag_modified(local_bot, "strategy_settings")  # Force SQLAlchemy to detect JSONB mutation
                    db.add(local_bot)
                    await db.commit()

                # Get user details for notifications
                user_row = await db.get(User, local_bot.user_id) if local_bot and local_bot.user_id else None
                user_email = user_row.email if user_row else None
                user_name = user_row.username if user_row else "User"

            # Only send notifications once per symbol per session
            if not already_notified:
                # 1. Send WebSocket notification
                await send_notification(
                    local_bot.user_id if local_bot else None,
                    "BOT_ERROR",
                    f"Pair {symbol} in bot {local_bot.name if local_bot else self.bot_id} is delisted or invalid on Binance. Pair has been deactivated."
                )

                # 2. Send email notification
                if user_email and local_bot:
                    await send_system_email(
                        recipient_email=user_email,
                        subject=f"Delisted/Invalid Pair Alert for Bot {local_bot.name}",
                        message=(
                            f"Bot Name: {local_bot.name}\n"
                            f"Pair Symbol: {symbol}\n"
                            f"Market Type: {local_bot.market_type}\n"
                            f"Mode: {local_bot.mode}\n\n"
                            f"Binance returned an invalid symbol error for this pair. "
                            f"The pair configuration has been automatically deactivated to prevent rate limit penalties and system lag."
                        ),
                        username=user_name
                    )
            else:
                logger.debug(f"[Bot {self.bot_id}] Skipping duplicate delist notification for {symbol}")
        except Exception as e:
            logger.error(f"[Bot {self.bot_id}] Failed to handle delisted pair for {symbol}: {e}")

    async def _tick(self) -> None:
        async with AsyncSessionLocal() as db:
            bot = await db.get(BotConfig, self.bot_id)
            if bot is None or not bot.active:
                self.stop_event.set()
                return

            self.user_id = bot.user_id
            self.profile_id = f"u_{bot.user_id}" if bot.user_id else "default"

            # Emergency Kill Switch check
            from app.core.kill_switch import is_kill_switch_active
            if await is_kill_switch_active(db):
                logger.warning(f"[Bot {self.bot_id}] Tick skipped: GLOBAL EMERGENCY KILL SWITCH IS ACTIVE.")
                return

            s = bot.strategy_settings or {}
            mode = bot.mode
            exchange = bot.exchange
            market_type = str(s.get("market_type") or bot.market_type or "futures")

            # Authenticated exchange instances are keyed by exchange name; always verify
            # the cached connection belongs to this bot's mode/market before any live/demo work.
            if not self._is_exchange_ready(exchange, mode, market_type):
                reconnected = await self._try_reconnect(exchange, db)
                if not reconnected:
                    logger.warning(
                        f"[Bot {self.bot_id}] {exchange} not connected for {mode}/{market_type}, skipping tick"
                    )
                    return

            pairs_cfg: List[Dict[str, Any]] = s.get("pairs") or []
            if s.get("deploy_mode") == "single_multi" and pairs_cfg:
                sem = asyncio.Semaphore(15)

                async def _tick_pair_with_sem(p):
                    async with sem:
                        try:
                            # Use new independent DB session to avoid session sharing conflict between parallel ticks
                            from app.database.session import AsyncSessionLocal
                            async with AsyncSessionLocal() as local_db:
                                # Fetch fresh copy of bot config for session safety
                                local_bot = await local_db.get(BotConfig, bot.id)
                                if local_bot and local_bot.active:
                                    await self._tick_pair(local_db, local_bot, p, mode, exchange, market_type)
                        except ccxt.BadSymbol as e:
                            symbol = p.get("symbol") or bot.symbol
                            await self._handle_delisted_pair(p, symbol, e)
                        except Exception as e:
                            logger.error(f"[Bot {self.bot_id}] Error in tick pair {p.get('symbol')}: {e}")

                tasks = []
                for p in pairs_cfg:
                    if not p.get("enabled", True):
                        continue
                    tasks.append(_tick_pair_with_sem(p))

                if tasks:
                    await asyncio.gather(*tasks)
                return

            try:
                await self._tick_pair(
                    db,
                    bot,
                    {
                        "symbol": bot.symbol,
                        "execution_timeframe": bot.timeframe,
                        **s,
                    },
                    mode,
                    exchange,
                    market_type,
                )
            except ccxt.BadSymbol as e:
                await self._handle_delisted_bot(bot, bot.symbol, e)
                return

    async def _queue_confirming_signal(
        self,
        db: AsyncSession,
        bot: BotConfig,
        symbol: str,
        market_type: str,
        side: str,
        entry_price: float,
        stop_loss: float,
        take_profit: float,
        quantity: float,
        risk_amount_usd: float,
        settings: dict,
        score: float = 0.0,
        signal_ts: str = "",
    ) -> None:
        """Queue a new strategy signal as CONFIRMING — awaiting candle close validation before execution."""
        from datetime import timedelta
        if await completed_setup_exists(db, bot.id, symbol, bot.mode, market_type, side, entry_price, stop_loss):
            logger.info(
                f"[Bot {self.bot_id}] Completed setup skipped before CONFIRMING: "
                f"{symbol} {side} entry={entry_price} SL={stop_loss}"
            )
            return
        # Avoid duplicate CONFIRMING/PENDING signals — use tolerance-based float comparison
        # to handle IEEE-754 precision issues that cause exact SQL float == to miss matches.
        res = await db.execute(
            select(PendingSignal).where(
                and_(
                    PendingSignal.bot_id == bot.id,
                    PendingSignal.symbol == symbol,
                    PendingSignal.mode == bot.mode,
                    PendingSignal.market_type == market_type,
                    PendingSignal.status.in_(["CONFIRMING", "PENDING"]),
                )
            )
        )
        existing_signals = res.scalars().all()
        price_tolerance = entry_price * 0.0001  # 0.01% tolerance
        for existing in existing_signals:
            entry_match = abs(existing.entry_price - entry_price) < price_tolerance
            side_match = existing.side == side
            if entry_match and side_match:
                logger.debug(
                    f"[Bot {self.bot_id}] Duplicate CONFIRMING signal skipped: "
                    f"{symbol} {side} @ {entry_price} (existing: {existing.entry_price})"
                )
                return

        stop_dist = abs(entry_price - stop_loss)
        target_dist = abs(take_profit - entry_price)
        rr = target_dist / stop_dist if stop_dist > 0 else 0.0
        # Set signal expiry to exactly 8 days as requested by the user
        expiry_time = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=8)
        # Default to True: signals must survive candle-close validation before execution,
        # matching backtest engine behavior that only acts on fully closed candles.
        confirm_on_close = bool(settings.get("confirm_on_close", True))
        pending_status = "CONFIRMING" if confirm_on_close else "PENDING"
        signal_dt = normalize_signal_timestamp(signal_ts)

        pending = PendingSignal(
            bot_id=bot.id,
            symbol=symbol,
            mode=bot.mode,
            market_type=market_type,
            strategy_name=settings.get("strategy_id", "Strategy"),
            side=side,
            entry_price=entry_price,
            stop_loss=stop_loss,
            take_profit=take_profit,
            quantity=quantity,
            risk_amount_usd=risk_amount_usd,
            risk_reward_ratio=rr,
            score=score,
            expiry=expiry_time,
            status=pending_status,
            signal_ts=signal_dt,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        db.add(pending)
        try:
            await db.commit()
            if confirm_on_close:
                logger.info(
                    f"[Bot {self.bot_id}] Signal CONFIRMING queued for {symbol} {side} @ {entry_price} "
                    f"SL={stop_loss} TP={take_profit} (awaiting candle close)"
                )
            else:
                logger.info(
                    f"[Bot {self.bot_id}] Signal PENDING queued for {symbol} {side} @ {entry_price} "
                    f"SL={stop_loss} TP={take_profit}; live worker will apply backtest-style fill rules"
                )
        except Exception as dup_err:
            await db.rollback()
            if "UNIQUE" in str(dup_err) or "IntegrityError" in type(dup_err).__name__:
                logger.warning(
                    f"[Bot {self.bot_id}] Duplicate CONFIRMING signal constraint hit for "
                    f"{symbol} @ {entry_price}: {dup_err}"
                )
            else:
                logger.error(f"[Bot {self.bot_id}] Failed to commit CONFIRMING signal: {dup_err}")
                raise

    async def _evaluate_confirming_signals(
        self,
        db: AsyncSession,
        bot: BotConfig,
        symbol: str,
        timeframe: str,
        mode: str,
        exchange: str,
        market_type: str,
        settings: dict,
        current_candle_df,
        current_price: float,
        signals_df=None,
    ) -> None:
        """
        Confirm the signal candle has closed, and re-verify if the strategy signal is still valid (Dual Check).
        If valid, move the setup to PENDING. If not valid (vanished), CANCEL it.
        """
        import pandas as pd

        res_confirming = await db.execute(
            select(PendingSignal).where(
                and_(
                    PendingSignal.bot_id == bot.id,
                    PendingSignal.symbol == symbol,
                    PendingSignal.mode == mode,
                    PendingSignal.market_type == market_type,
                    PendingSignal.status == "CONFIRMING",
                )
            )
        )
        confirming_signals = res_confirming.scalars().all()

        for sig in confirming_signals:
            # Expired?
            if datetime.now(timezone.utc).replace(tzinfo=None) > sig.expiry:
                sig.status = "EXPIRED"
                await db.commit()
                logger.info(f"[Bot {self.bot_id}] CONFIRMING signal {sig.id} expired for {symbol}.")
                continue

            # We need the signal's candle (the candle that contained the signal index) to have CLOSED.
            # We use the strategy df: if the last closed candle is strictly after the signal's created_at,
            # the signal candle has closed.
            if current_candle_df is None or len(current_candle_df) == 0:
                continue

            # Find the candle that corresponds to the signal's creation time
            sig_created = sig.created_at  # naive UTC
            last_candle_ts = current_candle_df.index[-1]
            if hasattr(last_candle_ts, 'to_pydatetime'):
                last_candle_ts = last_candle_ts.to_pydatetime().replace(tzinfo=None)

            # Resolve timeframe minutes to determine signal window
            tf_lower = timeframe.lower()
            if tf_lower.endswith("m"):
                timeframe_minutes = int(tf_lower[:-1])
            elif tf_lower.endswith("h"):
                timeframe_minutes = int(tf_lower[:-1]) * 60
            elif tf_lower.endswith("d"):
                timeframe_minutes = int(tf_lower[:-1]) * 1440
            else:
                timeframe_minutes = 15

            # Verify that the last closed candle isn't lagging significantly behind signal creation time
            from datetime import timedelta
            if last_candle_ts < (sig_created - timedelta(minutes=timeframe_minutes * 2)):
                logger.debug(f"[Bot {self.bot_id}] Signal {sig.id}: last candle {last_candle_ts} is too old, skipping.")
                continue

            # Find the signal candle in historical data (the candle at or just before created_at)
            signal_candle = None
            try:
                # Fix #12: Normalize sig_created to match the candle DataFrame index timezone.
                # If the index is tz-aware, make the comparison timestamp tz-aware too.
                # If the index is tz-naive (most cases), keep it naive.
                sig_ts = pd.Timestamp(sig_created)
                if current_candle_df.index.tz is not None:
                    if sig_ts.tzinfo is None:
                        sig_ts = sig_ts.tz_localize("UTC")
                    else:
                        sig_ts = sig_ts.tz_convert(current_candle_df.index.tz)
                elif sig_ts.tzinfo is not None:
                    sig_ts = sig_ts.tz_localize(None)
                # Get candles at or before signal creation
                past_candles = current_candle_df[current_candle_df.index <= sig_ts]
                if len(past_candles) > 0:
                    signal_candle = past_candles.iloc[-1]
            except Exception as e:
                logger.warning(f"[Bot {self.bot_id}] Could not locate signal candle: {e}")
                continue

            if signal_candle is None:
                continue

            signal_candle_ts = signal_candle.name
            if hasattr(signal_candle_ts, 'to_pydatetime'):
                signal_candle_ts = signal_candle_ts.to_pydatetime().replace(tzinfo=None)

            # ── DUAL CHECK: Verify if the strategy STILL indicates a signal on the closed candle ──
            is_still_valid = False
            if signals_df is not None and not signals_df.empty:
                # Ensure index of signals_df is timezone-naive
                sig_idx = signals_df.index
                if sig_idx.tz is not None:
                    sig_idx = sig_idx.tz_localize(None)
                
                # Check if our signal candle timestamp exists in generated signals
                matching_rows = signals_df[sig_idx == pd.Timestamp(signal_candle_ts)]
                if not matching_rows.empty:
                    expected_sig_val = 1 if sig.side == "BUY" else -1
                    # Bug Fix #3: Use relative tolerance for float comparison.
                    # 1e-8 was too strict — floating point rounding between two strategy
                    # runs (signal gen vs dual-check) can differ more than 1e-8, causing
                    # valid signals to be cancelled. Use 0.01% of price (min 1e-5).
                    _entry_tol = max(1e-5, float(sig.entry_price) * 0.0001)
                    _sl_tol    = max(1e-5, float(sig.stop_loss)   * 0.0001)
                    _tp_tol    = max(1e-5, float(sig.take_profit) * 0.0001)
                    matching_setup = matching_rows[
                        (matching_rows["signal"].astype(int) == expected_sig_val)
                        & ((matching_rows["entry_price"].astype(float) - float(sig.entry_price)).abs() <= _entry_tol)
                        & ((matching_rows["stop_loss"].astype(float) - float(sig.stop_loss)).abs()   <= _sl_tol)
                        & ((matching_rows["take_profit"].astype(float) - float(sig.take_profit)).abs() <= _tp_tol)
                    ]
                    if not matching_setup.empty:
                        is_still_valid = True

            if not is_still_valid:
                sig.status = "CANCELLED"
                await db.commit()
                logger.info(
                    f"[Bot {self.bot_id}] [DUAL CHECK] Signal {sig.id} for {symbol} CANCELLED. "
                    f"It was generated on a forming candle but vanished on candle close."
                )
                continue

            sig.status = "PENDING"
            await db.commit()
            logger.info(
                f"[Bot {self.bot_id}] [DUAL CHECK] Signal {sig.id} confirmed for {symbol}; "
                f"waiting for strict limit fill @ {float(sig.entry_price):.6f}."
            )
            continue

    async def _tick_pair(
        self,
        db: AsyncSession,
        bot: BotConfig,
        pair_cfg: Dict[str, Any],
        mode: str,
        exchange: str,
        market_type: str,
    ) -> None:
        symbol = pair_cfg.get("symbol") or bot.symbol
        timeframe = pair_cfg.get("execution_timeframe") or pair_cfg.get("timeframe") or bot.timeframe

        # Validate symbol against active production markets to automatically handle delisted coins
        try:
            loop = asyncio.get_event_loop()
            active_markets = await loop.run_in_executor(
                None,
                lambda: self.exchange_manager.fetch_markets(exchange, market_type)
            )
            from app.core.exchange_manager import clean_symbol_key
            clean_sym = clean_symbol_key(symbol)
            if not active_markets:
                raise ccxt.BadSymbol(
                    f"Could not validate {symbol} on {exchange}/{market_type}; refusing to trade without exact market confirmation."
                )
            if clean_sym not in active_markets:
                raise ccxt.BadSymbol(f"Symbol {symbol} is not listed or inactive on {exchange}/{market_type}.")
        except ccxt.BadSymbol:
            raise
        except Exception as me:
            logger.debug(f"[Bot {self.bot_id}] Failed to check production markets for {symbol}: {me}")

        settings = {**(bot.strategy_settings or {}), **pair_cfg}
        profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
        conn_key = f"{exchange.lower()}:{profile_id}:{mode}:{market_type}"

        account_size = float(settings.get("account_size", Config.ACCOUNT_SIZE_USD))
        if settings.get("compounding_enabled"):
            res_trades = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == bot.id,
                        Trade.symbol == symbol,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status.in_(["WIN", "LOSS"])
                    )
                ).order_by(Trade.closed_at.asc())
            )
            closed_trades = res_trades.scalars().all()
            account_size = calculate_compounded_account_size(
                starting_capital=account_size,
                closed_trades=list(closed_trades),
                settings=settings,
                bot_created_at=bot.created_at or datetime.now(timezone.utc).replace(tzinfo=None)
            )
        elif settings.get("loss_limit_pct") is not None:
            # Adjust account_size to current balance (PnL-adjusted) for Option B balance-compounded scaling
            result_all_pnl = await db.execute(
                select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                    and_(
                        Trade.bot_id == bot.id,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status != "OPEN",
                    )
                )
            )
            total_net_pnl = float(result_all_pnl.scalar() or 0.0)
            account_size = max(0.01, account_size + total_net_pnl)

        risk_pct = float(settings.get("risk_pct", Config.RISK_PERCENTAGE))
        direction = str(settings.get("direction", "both"))
        reward_ratio = float(settings.get("reward_ratio", Config.REWARD_RATIO))
        raw_max_trades = settings.get("max_trades_per_day")
        if raw_max_trades is None or raw_max_trades == "" or str(raw_max_trades).strip() == "":
            max_trades_per_day = Config.MAX_TRADES_PER_DAY
        else:
            try:
                max_trades_per_day = int(raw_max_trades)
            except (ValueError, TypeError):
                max_trades_per_day = Config.MAX_TRADES_PER_DAY

        # Store latest 1m candles (fire-and-forget)
        asyncio.ensure_future(self._store_candles(symbol, mode))

        loop = asyncio.get_event_loop()
        try:
            strategy = await loop.run_in_executor(
                None,
                lambda: build_live_strategy(
                    self.exchange_manager,
                    exchange,
                    symbol,
                    timeframe,
                    market_type,
                    settings,
                ),
            )
        except Exception as e:
            if isinstance(e, ccxt.BadSymbol) or str(e).startswith("Invalid symbol "):
                logger.warning(f"[Bot {self.bot_id}] Invalid symbol {symbol} skipped: {e}")
                return
            logger.warning(f"[Bot {self.bot_id}] Strategy build failed {symbol}: {e}")
            raise e

        # Check and update PENDING_ENTRY trades (limit orders waiting to fill)
        if mode in ("testnet", "live"):
            result_pending = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == self.bot_id,
                        Trade.symbol == symbol,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status == "PENDING_ENTRY",
                    )
                )
            )
            pending_trades = result_pending.scalars().all()
            for trade in pending_trades:
                if not trade.order_id:
                    continue
                try:
                    ex = self.exchange_manager.get_exchange(conn_key)
                    ccxt_symbol = _normalize_symbol(symbol, market_type)
                    order_info = await loop.run_in_executor(
                        None, lambda: ex.fetch_order(trade.order_id, ccxt_symbol)
                    )
                    order_status = order_info.get("status")  # 'open', 'closed', 'canceled', 'expired', 'rejected'
                    
                    if order_status == "closed":
                        # Completely filled!
                        filled = float(order_info.get("filled") or trade.quantity)
                        trade.status = "OPEN"
                        trade.entry_price = float(order_info.get("price") or order_info.get("average") or trade.entry_price)
                        trade.quantity = filled
                        trade.filled_quantity = filled
                        trade.opened_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        await db.commit()
                        if market_type == "spot":
                            await self._attach_spot_protection(db, trade, conn_key, symbol)
                        logger.info(f"[Bot {self.bot_id}] Limit entry order {trade.order_id} completely filled at {trade.entry_price}.")
                        # Invalidate dashboard cache
                        from app.api.v1.dashboard import _invalidate_dashboard_cache
                        profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
                        await _invalidate_dashboard_cache(bot.user_id, mode, market_type, profile_id)
                        await notify_trade_opened(bot.user_id, trade)
                    elif order_status in ("canceled", "expired", "rejected"):
                        trade.status = "CANCELLED"
                        trade.notes = f"Limit order {order_status} on exchange."
                        await db.commit()
                        logger.info(f"[Bot {self.bot_id}] Limit entry order {trade.order_id} was {order_status} on exchange.")
                        # Send notification
                        from app.core.notifications import send_notification
                        try:
                            await send_notification(bot.user_id, "INFO", f"Limit entry order for {symbol} was {order_status} on exchange.")
                        except Exception as ne:
                            logger.warning(f"Failed to send order status notification: {ne}")
                    elif order_status == "open":
                        # Check for partial fills
                        filled = float(order_info.get("filled") or 0.0)
                        if filled > 0 and filled != trade.filled_quantity:
                            trade.filled_quantity = filled
                            await db.commit()
                            logger.debug(f"[Bot {self.bot_id}] Limit entry order {trade.order_id} partially filled: {filled}/{trade.quantity}")
                except Exception as e:
                    logger.warning(f"[Bot {self.bot_id}] Failed to poll pending limit order {trade.order_id}: {e}")

        # Check and manage active open trades for TP/SL hits before processing signals
        result_open = await db.execute(
            select(Trade).where(
                and_(
                    Trade.bot_id == self.bot_id,
                    Trade.symbol == symbol,
                    Trade.mode == mode,
                    Trade.market_type == market_type,
                    Trade.status == "OPEN",
                )
            )
        )
        active_open_trades = result_open.scalars().all()
        
        # Signal generation uses only closed candles. Live trade management uses
        # the point-in-time exchange price so exits/fills are not based on a stale
        # closed candle close or on a wide timeframe candle range.
        closed_candle_price = float(strategy.df["close"].iloc[-1]) if not strategy.df.empty else 0.0
        try:
            from app.database.redis_client import get_realtime_price
            cached_price = await get_realtime_price(exchange, symbol, market_type)
            if cached_price is not None and cached_price > 0:
                current_price = cached_price
            else:
                current_price = await loop.run_in_executor(
                    None, lambda: self.exchange_manager.fetch_price(conn_key, symbol, market_type)
                )
        except Exception:
            current_price = closed_candle_price
        candle_high = current_price
        candle_low = current_price

        # ── PAPER MODE: Trade exit monitoring is handled EXCLUSIVELY by the background
        #   worker's process_active_paper_trades() which runs every 5 seconds.
        #   It uses a point-in-time live price sample so exits only trigger when the
        #   price ACTUALLY reaches TP/SL at the moment of sampling.
        #
        # ── LIVE/TESTNET MODE: Bot engine manages exits directly here because
        #   process_active_paper_trades() only handles paper trades.
        #   For every managed live/testnet exit, place a real market close before
        #   the DB trade is marked closed so exchange and dashboard state cannot diverge.
        # ─────────────────────────────────────────────────────────────────────────────
        if current_price > 0.0 and mode in ("testnet", "live"):
            for trade in active_open_trades:
                hit_tp = False
                hit_sl = False
                exit_reason = None
                exit_price = current_price

                # Check 8-day stagnant trade logic
                now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
                opened_at = trade.opened_at or now_utc
                elapsed_days = (now_utc - opened_at).total_seconds() / (24.0 * 3600.0)
                is_stagnant_breakeven = "sl_moved_to_be" in str(trade.notes or "")

                if elapsed_days >= 8.0 and not is_stagnant_breakeven:
                    in_loss = (current_price < float(trade.entry_price)) if trade.direction == "LONG" else (current_price > float(trade.entry_price))
                    if in_loss:
                        exit_reason = "TS"
                        exit_price = current_price
                    else:
                        trade.stop_loss = trade.entry_price
                        trade.notes = (str(trade.notes or "") + " sl_moved_to_be").strip()
                        await db.commit()
                        logger.info(f"[Bot {self.bot_id}] 8-day stagnant profit trade {trade.id} stop_loss moved to entry ({trade.entry_price})")
                        try:
                            from app.core.notifications import send_notification
                            await send_notification(bot.user_id, "INFO", f"Trade {trade.id} stop loss moved to Entry (Breakeven) after 8 days stagnant.")
                        except Exception as ne:
                            logger.warning(f"Failed to send SL breakeven notification: {ne}")
                        is_stagnant_breakeven = True

                # Check for Scenario D/E Partial Close (50% exit at half-target)
                p_exits = (trade.strategy_snapshot or {}).get("partial_exits", [])
                if not p_exits and trade.risk_reward_ratio >= 15.0 and exit_reason != "TS":
                    initial_risk = abs(float(trade.entry_price) - float(trade.stop_loss)) if getattr(trade, "stop_loss", None) else 0.0
                    if initial_risk > 0:
                        half_rr = 10.0 if trade.risk_reward_ratio >= 20.0 else 7.5
                        partial_level = float(trade.entry_price) + half_rr * initial_risk if trade.direction == "LONG" else float(trade.entry_price) - half_rr * initial_risk
                        
                        is_partial_hit = False
                        if trade.direction == "LONG" and current_price >= partial_level:
                            is_partial_hit = True
                        elif trade.direction == "SHORT" and current_price <= partial_level:
                            is_partial_hit = True
                            
                        if is_partial_hit:
                            partial_qty = float(trade.quantity) * 0.5
                            if partial_qty > 0:
                                try:
                                    if not self._is_exchange_ready(exchange, mode, market_type):
                                        reconnected = await self._try_reconnect(exchange, db)
                                        if not reconnected:
                                            raise RuntimeError(f"{exchange} is not connected for {mode}/{market_type}")
                                    
                                    if market_type == "spot":
                                        # Cancel old protection, close 50%, attach new OCO protection
                                        await self._cancel_trade_protection_orders(trade, conn_key, symbol)
                                        close_side = "SELL" if trade.direction == "LONG" else "BUY"
                                        
                                        await loop.run_in_executor(
                                            None,
                                            lambda: self.exchange_manager.create_order(
                                                conn_key, symbol, close_side, partial_qty,
                                                price=None, order_type="market", params={},
                                                market_type=market_type, leverage=1.0, margin_mode="cross"
                                            )
                                        )
                                        
                                        trade.quantity = float(trade.quantity) - partial_qty
                                        trade.filled_quantity = float(trade.quantity)
                                        await self._attach_spot_protection(trade, db, conn_key, symbol)
                                    else:
                                        # Futures: cancel old protection, close 50%, verification layer will recreate TP/SL
                                        await self._cancel_trade_protection_orders(trade, conn_key, symbol)
                                        close_side = "SELL" if trade.direction == "LONG" else "BUY"
                                        leverage = self.exchange_manager.resolve_leverage(
                                            conn_key, symbol, market_type, settings, bot.strategy_settings or {}
                                        )
                                        margin_mode = str(settings.get("margin_mode", "cross"))
                                        close_params = {}
                                        if exchange.lower() == "binance":
                                            close_params["positionSide"] = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
                                        else:
                                            close_params["reduceOnly"] = True
                                            
                                        await loop.run_in_executor(
                                            None,
                                            lambda: self.exchange_manager.create_order(
                                                conn_key, symbol, close_side, partial_qty,
                                                price=None, order_type="market", params=close_params,
                                                market_type=market_type, leverage=leverage, margin_mode=margin_mode,
                                            )
                                        )
                                        
                                        trade.quantity = float(trade.quantity) - partial_qty
                                        trade.filled_quantity = float(trade.quantity)
                                        trade.exchange_tp_order_id = None
                                        trade.exchange_sl_order_id = None
                                        trade.tp_sl_verified_at = None
                                    
                                    # Book PnL and save metadata
                                    raw_pnl_partial = (partial_level - float(trade.entry_price)) * partial_qty if trade.direction == "LONG" else (float(trade.entry_price) - partial_level) * partial_qty
                                    _s = bot.strategy_settings or {}
                                    _taker_fee = float(_s.get("taker_fee", 0.001))
                                    fee_partial = float(trade.entry_price) * partial_qty * _taker_fee * 2
                                    net_pnl_partial = raw_pnl_partial - fee_partial
                                    
                                    await self._adjust_cached_balance_after_close(db, trade, mode, market_type, net_pnl_partial)
                                    
                                    if not trade.strategy_snapshot:
                                        trade.strategy_snapshot = {}
                                    snap = dict(trade.strategy_snapshot)
                                    snap["partial_exits"] = [{
                                        "qty": partial_qty,
                                        "price": partial_level,
                                        "pnl": raw_pnl_partial,
                                        "fee": fee_partial,
                                        "net_pnl": net_pnl_partial,
                                        "timestamp": datetime.now(timezone.utc).isoformat()
                                    }]
                                    trade.strategy_snapshot = snap
                                    from sqlalchemy.orm.attributes import flag_modified
                                    flag_modified(trade, "strategy_snapshot")
                                    
                                    await db.commit()
                                    logger.info(f"[Bot {self.bot_id}] Placed exchange market order for partial close on trade {trade.id} ({symbol}). Remaining Qty: {trade.quantity}")
                                    
                                    from app.core.notifications import send_notification
                                    await send_notification(
                                        bot.user_id, "INFO",
                                        f"Trade {trade.id} ({symbol}) hit partial profit target at {partial_level:.5f}. 50% booked on exchange. Remaining: {trade.quantity:.5f}"
                                    )
                                except Exception as e:
                                    logger.error(f"[Bot {self.bot_id}] Failed to execute partial exit on exchange: {e}")
                                    from app.core.notifications import send_notification
                                    await send_notification(bot.user_id, "API_ERROR", f"Partial exit order failed: {e}")

                if exit_reason != "TS":
                    # Use current_price as a point-in-time check (no candle range) to
                    # avoid false exits from stale candle high/low values.
                    exit_decision = decide_exit(
                        Candle(current_price, current_price, current_price, current_price),
                        float(trade.stop_loss),
                        float(trade.take_profit),
                        "long" if trade.direction == "LONG" else "short",
                    )
                    if exit_decision.should_close:
                        exit_reason = exit_decision.reason
                        exit_price = float(exit_decision.exit_price)
                        if exit_reason == "SL" and is_stagnant_breakeven:
                            exit_reason = "BE"
                        hit_sl = exit_reason in ("SL", "BE")
                        hit_tp = exit_reason == "TP"

                should_exit = hit_tp or hit_sl or (exit_reason == "TS")
                if should_exit:
                    snap = trade.strategy_snapshot or {}
                    p_exits = snap.get("partial_exits", [])
                    accumulated_pnl = sum(pe.get("pnl", 0.0) for pe in p_exits)
                    accumulated_fee = sum(pe.get("fee", 0.0) for pe in p_exits)

                    qty = float(trade.quantity or 0.0)
                    entry = float(trade.entry_price)
                    if trade.direction == "LONG":
                        remaining_pnl = (exit_price - entry) * qty
                    else:
                        remaining_pnl = (entry - exit_price) * qty
                    
                    raw_pnl = accumulated_pnl + remaining_pnl
                    trade_value = entry * qty
                    
                    # Fix #14: Use fee rates from bot settings instead of hardcoded 0.1%.
                    # Falls back to 0.1% if not configured to preserve existing behaviour.
                    _s = bot.strategy_settings or {}
                    _taker_fee = float(_s.get("taker_fee", 0.001))
                    _maker_fee = float(_s.get("maker_fee", _taker_fee))
                    
                    remaining_fee = trade_value * _taker_fee * 2
                    fee = accumulated_fee + remaining_fee
                    net_pnl = raw_pnl - fee
                    
                    initial_qty = qty + sum(pe.get("qty", 0.0) for pe in p_exits)
                    sl_dist = abs(entry - float(trade.stop_loss))
                    risk_amount_val = sl_dist * initial_qty
                    actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0

                    # Place a real exchange close for all live/testnet managed exits.
                    if market_type == "spot" or exit_reason in ("TP", "SL", "TS", "BE"):
                        try:
                            if not self._is_exchange_ready(exchange, mode, market_type):
                                reconnected = await self._try_reconnect(exchange, db)
                                if not reconnected:
                                    raise RuntimeError(f"{exchange} is not connected for {mode}/{market_type}")
                            if market_type == "spot":
                                protection_cancelled = await self._cancel_trade_protection_orders(trade, conn_key, symbol)
                                if not protection_cancelled:
                                    raise RuntimeError(
                                        f"Unable to cancel existing spot protection orders for trade {trade.id}"
                                    )
                            close_side = "SELL" if trade.direction == "LONG" else "BUY"
                            leverage = self.exchange_manager.resolve_leverage(
                                conn_key, symbol, market_type, settings, bot.strategy_settings or {}
                            )
                            margin_mode = str(settings.get("margin_mode", "cross"))
                            close_params = {}
                            if exchange.lower() == "binance" and market_type == "futures":
                                close_params["positionSide"] = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
                            elif market_type == "futures":
                                close_params["reduceOnly"] = True
                            self.exchange_manager.create_order(
                                conn_key, symbol, close_side, qty,
                                price=None, order_type="market", params=close_params,
                                market_type=market_type, leverage=leverage, margin_mode=margin_mode,
                            )
                            if market_type == "futures":
                                await self._cancel_trade_protection_orders(trade, conn_key, symbol)
                            logger.info(f"[Bot {self.bot_id}] Placed exchange market order to close position {trade.id} on {exit_reason}")
                        except Exception as e:
                            exc_str = str(e).lower()
                            bypass_errors = [
                                "reduceonly", "no need to close", "positionamt is 0", 
                                "unknown order", "not found", "invalid order", 
                                "order would trigger immediately", "price less than minimum",
                                "-4088", "-4085", "-2022", "-4164", "-2011", "-4509", "no position"
                            ]
                            if any(err in exc_str for err in bypass_errors):
                                logger.warning(f"[Bot {self.bot_id}] Bypassing exchange close error for {symbol} (assuming already closed): {e}")
                                if market_type == "futures":
                                    try:
                                        await self._cancel_trade_protection_orders(trade, conn_key, symbol)
                                    except Exception:
                                        pass
                            else:
                                logger.error(f"[Bot {self.bot_id}] Failed to place exchange market order for exit {exit_reason}: {e}")
                                from app.core.notifications import send_notification
                                await send_notification(bot.user_id, "API_ERROR", f"Exit market order failed: {e}")
                            if mode in ("testnet", "live"):
                                continue

                    trade.exit_price = exit_price
                    trade.status = "WIN" if raw_pnl > 0 else "LOSS"
                    trade.exit_reason = exit_reason
                    trade.pnl = round(raw_pnl, 4)
                    trade.pnl_pct = round(raw_pnl / trade_value * 100, 4) if trade_value > 0 else 0.0
                    trade.fee_paid = round(fee, 6)
                    trade.net_pnl = round(net_pnl, 4)
                    trade.actual_rr = actual_rr
                    trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    trade.mark_price = exit_price
                    await self._adjust_cached_balance_after_close(db, trade, mode, market_type, net_pnl)

                    await db.commit()
                    logger.info(
                        "[Bot %s] TRADE_CLOSED | id=%s | symbol=%s | market=%s | mode=%s "
                        "| direction=%s | exit_reason=%s | entry=%.6f | exit=%.6f "
                        "| raw_pnl=%.4f | fee=%.6f | net_pnl=%.4f | actual_rr=%.2f",
                        self.bot_id, trade.id, symbol, market_type, mode,
                        trade.direction, exit_reason, entry, exit_price,
                        raw_pnl, fee, net_pnl, actual_rr,
                    )
                    from app.api.v1.dashboard import _invalidate_dashboard_cache
                    profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
                    await _invalidate_dashboard_cache(bot.user_id, mode, market_type, profile_id)
                    await notify_trade_closed(bot.user_id, trade, exit_reason, net_pnl)

                    # Queue Re-Evaluation: execute any queued pending signals now that capital is free
                    try:
                        from app.workers.bot_worker import process_pending_signals
                        await process_pending_signals(db, self.exchange_manager)
                    except Exception as e:
                        logger.warning(f"Queue re-evaluation failed: {e}")


        # Bug Fix #2: Drawdown halt — matches backtest engine's 70% drawdown protection.
        # Configurable via 'max_drawdown_pct' in bot Advanced Session (default: 70%).
        # If account has lost more than this % from starting balance, stop new signals.
        _max_dd_pct = float(settings.get("max_drawdown_pct") or 0.0)
        if _max_dd_pct > 0.0:
            _initial_balance = float(settings.get("account_size", 10000.0))
            if _initial_balance > 0:
                # Sum all realized PnL for this bot
                result_realized = await db.execute(
                    select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                        and_(
                            Trade.bot_id == self.bot_id,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.status.in_(["WIN", "LOSS"]),
                        )
                    )
                )
                _realized_pnl = float(result_realized.scalar() or 0.0)
                _current_balance = _initial_balance + _realized_pnl
                _drawdown_pct = ((_initial_balance - _current_balance) / _initial_balance) * 100.0
                if _current_balance > 0 and _drawdown_pct >= _max_dd_pct:
                    logger.warning(
                        f"[Bot {self.bot_id}] Drawdown halt: {_drawdown_pct:.1f}% >= {_max_dd_pct}% limit. "
                        f"No new signals for {symbol}."
                    )
                    return

        risk_base_capital = resolve_risk_base_capital(settings, account_size)
        if await risk_budget_is_exhausted(db, bot, mode, market_type, risk_base_capital):
            logger.warning(
                "[Bot %s] Risk budget exhausted for %s/%s: allowed %.2f is fully consumed. "
                "No new signals will be generated.",
                self.bot_id, mode, market_type, risk_base_capital,
            )
            await notify_limit_reached(
                bot.user_id,
                f"{mode}/{market_type}",
                (
                    f"Allowed trading balance ${risk_base_capital:.2f} is exhausted. "
                    "Please increase allocation, reset the bot, or keep trading paused."
                ),
                market_type=market_type,
                mode=mode,
            )
            return

        signals = strategy.generate_signals(
            account_size=risk_base_capital,
            risk_pct=risk_pct,
            fixed_trade_size=settings.get("fixed_trade_size"),
            reward_ratio=reward_ratio,
            direction=direction,
            htf_bias_enabled=bool(settings.get("htf_bias_enabled", True)),
            htf_bias_timeframe=str(settings.get("htf_bias_timeframe") or settings.get("htf_bias_timeframes") or "1h"),
            min_conditions=int(settings.get("min_conditions", 3)),
            entry_timeframe=timeframe,
            entry_offset=settings.get("entry_offset"),
            use_2x_sl_3_2_rr=bool(settings.get("use_2x_sl_3_2_rr", False)),
            partial_rr=settings.get("partial_rr"),
            partial_pct=settings.get("partial_pct"),
        )

        # Confirm signals, then let the worker wait for strict entry fills.
        await self._evaluate_confirming_signals(
            db, bot, symbol, timeframe, mode, exchange, market_type, settings,
            current_candle_df=strategy.df,
            current_price=current_price,
            signals_df=signals,
        )

        if signals.empty:
            return

        sig_rows = signals[signals["signal"] != 0]
        if sig_rows.empty:
            return

        latest_candle_ts_dt = strategy.df.index[-1]

        # Enforce recency: ignore old historical signals (must be within last 2 candles)
        tf_lower = timeframe.lower()
        if tf_lower.endswith("m"):
            timeframe_minutes = int(tf_lower[:-1])
        elif tf_lower.endswith("h"):
            timeframe_minutes = int(tf_lower[:-1]) * 60
        elif tf_lower.endswith("d"):
            timeframe_minutes = int(tf_lower[:-1]) * 1440
        else:
            timeframe_minutes = 15

        import pandas as pd
        import hashlib
        max_allowed_age = pd.Timedelta(minutes=timeframe_minutes * 2)

        recent_mask = (latest_candle_ts_dt - sig_rows.index) <= max_allowed_age
        recent_rows = sig_rows[recent_mask].sort_index()
        if recent_rows.empty:
            logger.debug(
                f"[Bot {self.bot_id}] Skipping historical signals for {symbol}; "
                f"(latest candle is {latest_candle_ts_dt}, limit is {timeframe_minutes * 2}m)"
            )
            return

        def _signal_resume_key(row: Any, ts: Any) -> str:
            raw = (
                f"{symbol}|{timeframe}|{row.get('setup_type', '')}|{int(row['signal'])}|"
                f"{float(row['entry_price']):.8f}|{float(row['stop_loss']):.8f}|{ts}"
            )
            return f"{symbol}:{timeframe}:{hashlib.md5(raw.encode()).hexdigest()[:16]}"

        now_utc = datetime.now(timezone.utc)
        today = now_utc.date().isoformat()
        day_key = f"{today}:{symbol}"
        if max_trades_per_day > 0:
            today_start = now_utc.replace(hour=0, minute=0, second=0, microsecond=0).replace(tzinfo=None)
            res_today = await db.execute(
                select(func.count(Trade.id)).where(
                    and_(
                        Trade.bot_id == self.bot_id,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.opened_at >= today_start,
                        Trade.status.in_(["OPEN", "WIN", "LOSS"]),
                    )
                )
            )
            if int(res_today.scalar() or 0) >= max_trades_per_day:
                return

        # Same-candle entry guard (backtest parity):
        # if a pending order already filled on this symbol during the current
        # candle, the symbol is considered active and no new setup is queued.
        # Check against the start of the latest signal candle (latest_ts_dt)
        latest_ts_dt = recent_rows.index[-1]
        latest_ts_dt_naive = latest_ts_dt.to_pydatetime().replace(tzinfo=None) if hasattr(latest_ts_dt, "to_pydatetime") else latest_ts_dt.replace(tzinfo=None)

        # Guard A: Block if a trade was OPENED during this candle (prevents duplicate entries)
        res_opened_this_candle = await db.execute(
            select(Trade).where(
                and_(
                    Trade.bot_id == bot.id,
                    Trade.symbol == symbol,
                    Trade.mode == mode,
                    Trade.market_type == market_type,
                    Trade.opened_at >= latest_ts_dt_naive,
                    Trade.status.in_(["OPEN", "WIN", "LOSS", "PENDING_ENTRY"]),
                )
            )
        )
        opened_this_candle = res_opened_this_candle.scalars().all()
        if opened_this_candle:
            logger.info(
                f"[Bot {self.bot_id}] Same-candle entry guard: {symbol} already has a trade "
                f"opened at {opened_this_candle[0].opened_at} during current candle bar "
                f"(candle start: {latest_ts_dt_naive}). Blocking new signal."
            )
            return

        # Backtest loops all strategy signals for a candle. Live must not let the last
        # strategy row shadow other valid Strategy 2/3 rows, so pre-queue all recent
        # signals except the final row handled by the existing guarded path below.
        if len(recent_rows) > 1:
            from app.core.prioritization_engine import evaluate_and_score_signal as _score_extra_signal
            for extra_ts_dt, extra in recent_rows.iloc[:-1].iterrows():
                extra_ts = str(extra_ts_dt)
                extra_key = _signal_resume_key(extra, extra_ts_dt)
                if self._last_signal_ts.get(extra_key) == extra_ts:
                    continue

                extra_entry = float(extra["entry_price"])
                extra_sl = float(extra["stop_loss"])
                extra_tp = float(extra["take_profit"])
                extra_size = float(extra["position_size"])
                if extra_size <= 0:
                    self._last_signal_ts[extra_key] = extra_ts
                    await self._save_resume_state(extra_key, extra_ts, self._trades_today.get(day_key, 0))
                    continue

                extra_side = "BUY" if int(extra["signal"]) == 1 else "SELL"
                extra_risk = abs(extra_entry - extra_sl) * extra_size
                extra_score = await _score_extra_signal(
                    db, bot, symbol, extra_side, extra_entry, extra_sl, extra_tp, strategy.df
                )
                await self._queue_confirming_signal(
                    db, bot, symbol, market_type, extra_side, extra_entry, extra_sl, extra_tp,
                    extra_size, extra_risk, settings, extra_score, signal_ts=extra_ts,
                )
                self._last_signal_ts[extra_key] = extra_ts
                await self._save_resume_state(extra_key, extra_ts, self._trades_today.get(day_key, 0))

        latest = recent_rows.iloc[-1]
        latest_ts_dt = recent_rows.index[-1]
        latest_ts = str(latest_ts_dt)
        key = _signal_resume_key(latest, latest_ts_dt)

        # Deduplication: skip if we already acted on this signal
        if self._last_signal_ts.get(key) == latest_ts:
            return

        # Get active open trades for this bot and symbol
        result_open = await db.execute(
            select(Trade).where(
                and_(
                    Trade.bot_id == self.bot_id,
                    Trade.symbol == symbol,
                    Trade.mode == mode,
                    Trade.market_type == market_type,
                    Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"]),
                )
            )
        )
        active_open_trades = result_open.scalars().all()

        # Count CONFIRMING and PENDING signals for the same bot/symbol as well (backtest parity)
        from app.database.models import PendingSignal as _PS
        result_queued = await db.execute(
            select(func.count(_PS.id)).where(
                and_(
                    _PS.bot_id == self.bot_id,
                    _PS.symbol == symbol,
                    _PS.status.in_(["CONFIRMING", "PENDING"])
                )
            )
        )
        queued_count = int(result_queued.scalar() or 0)
        effective_concurrent = len(active_open_trades) + queued_count

        if effective_concurrent >= max(1, int(settings.get("max_concurrent", 999))):
            logger.debug(
                f"[Bot {self.bot_id}] Skip signal: max_concurrent reached for {symbol}. "
                f"(OPEN={len(active_open_trades)}, QUEUED={queued_count})"
            )
            return

        # Apply Trade Management Filters for Strategy 4
        strategy_id = settings.get("strategy_id") or (settings.get("strategy_ids") or [""])[0]
        if strategy_id == "smc_multi_confirmation":
            seq_trades = bool(settings.get("sequential_trades_only", False))
            dir_lock = bool(settings.get("direction_lock", False))
            allow_pyr = bool(settings.get("allow_pyramiding", False))
            
            # Fetch all active open trades for this bot
            result_all_open = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == self.bot_id,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"]),
                    )
                )
            )
            all_active_trades = result_all_open.scalars().all()
            is_long = latest["signal"] == 1
            
            # 1. Sequential trades only: no concurrent trades allowed at all
            if seq_trades and len(all_active_trades) > 0:
                logger.debug(f"[Bot {self.bot_id}] Skip signal: sequential_trades_only is ON and an active trade exists.")
                return
                
            # 2. Direction Lock: only take trades in the same direction as active trades
            if dir_lock and len(all_active_trades) > 0:
                target_direction = "LONG" if is_long else "SHORT"
                if any(t.direction != target_direction for t in all_active_trades):
                    logger.debug(f"[Bot {self.bot_id}] Skip signal: direction_lock is ON and opposite active trade exists.")
                    return
                    
            # 3. Allow Pyramiding: if false, cannot open another trade in the same direction
            if not allow_pyr and len(all_active_trades) > 0:
                target_direction = "LONG" if is_long else "SHORT"
                if any(t.direction == target_direction for t in all_active_trades):
                    logger.debug(f"[Bot {self.bot_id}] Skip signal: allow_pyramiding is OFF and same-direction active trade exists.")
                    return

        account_loss_limit = settings.get("account_loss_limit_usd")
        loss_limit_pct = settings.get("loss_limit_pct")
        loss_limit_type = settings.get("loss_limit_type", "combined")
        loss_limit_relative_to_allocated = settings.get("loss_limit_relative_to_allocated", False)

        month_start = now_utc.replace(day=1, hour=0, minute=0, second=0, microsecond=0).replace(tzinfo=None)

        if account_loss_limit:
            result_month = await db.execute(
                select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                    and_(
                        Trade.bot_id == self.bot_id,
                        Trade.symbol == symbol,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status != "OPEN",
                        Trade.closed_at >= month_start,
                    )
                )
            )
            monthly_net = float(result_month.scalar() or 0.0)
            if monthly_net <= -abs(float(account_loss_limit)):
                logger.info(
                    f"[Bot {self.bot_id}] Skip {symbol}: monthly loss limit reached "
                    f"({monthly_net:.2f} <= -{float(account_loss_limit):.2f})"
                )
                return

        if loss_limit_pct is not None:
            # 1. Determine starting balance of the month
            result_before = await db.execute(
                select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                    and_(
                        Trade.bot_id == self.bot_id,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status != "OPEN",
                        Trade.closed_at < month_start,
                    )
                )
            )
            net_pnl_before = float(result_before.scalar() or 0.0)
            orig_acc_size = float(settings.get("account_size", Config.ACCOUNT_SIZE_USD))
            month_start_balance = orig_acc_size + net_pnl_before

            # 2. Determine base capital
            if loss_limit_relative_to_allocated:
                month_allocated_base = resolve_risk_base_capital(settings, account_size)
            else:
                month_allocated_base = month_start_balance

            base_cap = month_allocated_base if loss_limit_relative_to_allocated else month_start_balance

            # 3. Determine current month's net PnL
            if loss_limit_type == "individual":
                result_month = await db.execute(
                    select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                        and_(
                            Trade.bot_id == self.bot_id,
                            Trade.symbol == symbol,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.status != "OPEN",
                            Trade.closed_at >= month_start,
                        )
                    )
                )
            else:  # combined
                result_month = await db.execute(
                    select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                        and_(
                            Trade.bot_id == self.bot_id,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.status != "OPEN",
                            Trade.closed_at >= month_start,
                        )
                    )
                )
            
            monthly_net = float(result_month.scalar() or 0.0)
            
            # 4. Check if breached
            if base_cap > 0:
                loss_pct = (-monthly_net / base_cap) * 100.0
                if loss_pct >= float(loss_limit_pct):
                    logger.info(
                        f"[Bot {self.bot_id}] Skip {symbol}: monthly loss limit % reached ({loss_pct:.2f}% >= {loss_limit_pct}%)"
                    )
                    try:
                        await notify_limit_reached(
                            bot.user_id,
                            symbol if loss_limit_type == "individual" else "Combined Portfolio",
                            f"Monthly Loss Limit of {loss_limit_pct}% reached ({loss_pct:.2f}% loss)",
                            market_type=market_type,
                            mode=mode,
                        )
                    except Exception as ne:
                        logger.warning(f"Failed to send notify_limit_reached: {ne}")
                    return

        # ── CAPITAL & RISK GUARD (Section 17 & 18) ────────────────────────────
        from app.core.prioritization_engine import check_portfolio_guards, evaluate_and_score_signal

        # Structured signal log: emitted once per new signal so it is always
        # visible in the logs regardless of what happens next.
        strategy_id = settings.get("strategy_id") or (settings.get("strategy_ids") or [""])[0]
        logger.info(
            "[Bot %s] SIGNAL_GENERATED | symbol=%s | strategy=%s | market=%s | mode=%s "
            "| side=%s | entry=%.6f | sl=%.6f | tp=%.6f | price_source=realtime",
            self.bot_id, symbol, strategy_id, market_type, mode,
            "BUY" if latest["signal"] == 1 else "SELL",
            float(latest["entry_price"]), float(latest["stop_loss"]), float(latest["take_profit"]),
        )

        allocated_capital = await get_allocated_capital(db, bot.user_id, mode, market_type, account_size)
        reserve_val = float(settings.get("reserve_balance_pct") or 0.0)
        reserve_pct = reserve_val / 100.0 if reserve_val > 1.0 else reserve_val
        tradable_capital = allocated_capital * (1.0 - reserve_pct)
        
        # Position calculations
        entry_price = float(latest["entry_price"])
        stop_loss = float(latest["stop_loss"])
        take_profit = float(latest["take_profit"])
        pos_size = float(latest["position_size"])
        side = "BUY" if latest["signal"] == 1 else "SELL"
        risk_amount = abs(entry_price - stop_loss) * pos_size
        new_trade_cost = pos_size * entry_price

        if market_type == "spot" and side == "SELL":
            logger.info(f"[Bot {self.bot_id}] Skip {symbol}: spot market is long-only; SELL signal rejected.")
            self._last_signal_ts[key] = latest_ts
            await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
            return

        if mode in ("testnet", "live"):
            from app.workers.bot_worker import has_unprotected_live_trade
            if await has_unprotected_live_trade(db, bot.id, mode, market_type):
                reason = "Existing live trade is missing exchange TP/SL protection"
                logger.warning(f"[Bot {self.bot_id}] Skip {symbol}: {reason}.")
                await notify_limit_reached(bot.user_id, symbol, reason, market_type=market_type, mode=mode)
                self._last_signal_ts[key] = latest_ts
                await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
                return
        
        # ── RACE-CONDITION GUARD ────────────────────────────────────────────
        # For multi-pair bots all symbol ticks run concurrently (asyncio.gather).
        # Without a lock, two pairs can both read the same capital balance,
        # both pass the guard, and both insert trades — double-spending capital.
        # The lock is per-BotRunner instance so it only serialises pairs within
        # ONE bot; different bots each have their own independent lock.
        async with self._capital_lock:
            # Re-read capital under the lock so we see any trade committed by a
            # concurrently resolved pair in the same gather batch.
            allocated_capital = await get_allocated_capital(db, bot.user_id, mode, market_type, account_size)
            tradable_capital = allocated_capital * (1.0 - reserve_pct)

            # Calculate dynamic priority score
            sig_score = await evaluate_and_score_signal(
                db, bot, symbol, side, entry_price, stop_loss, take_profit, strategy.df, market_type
            )
            
            # Verify defensive guards
            passed_guards, guard_reason = await check_portfolio_guards(
                db, bot, symbol, market_type, side, entry_price, pos_size, tradable_capital
            )
            
            if not passed_guards:
                if "DUPLICATE_TRADE_MERGE" in guard_reason:
                    if mode in ("testnet", "live"):
                        logger.warning(
                            f"[Bot {self.bot_id}] Duplicate merge blocked for {symbol} in {mode}: "
                            "DB-only merges do not place an exchange order."
                        )
                        self._last_signal_ts[key] = latest_ts
                        await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
                        return

                    # Merge duplicate position!
                    logger.info(f"[Bot {self.bot_id}] Merging duplicate position for {symbol}.")
                    res_dup = await db.execute(
                        select(Trade).where(
                            and_(
                                Trade.bot_id == bot.id,
                                Trade.symbol == symbol,
                                Trade.mode == mode,
                                Trade.market_type == market_type,
                                Trade.status == "OPEN",
                                Trade.direction == ("LONG" if side == "BUY" else "SHORT")
                            )
                        )
                    )
                    dup_trade = res_dup.scalar_one_or_none()
                    if dup_trade:
                        old_qty = float(dup_trade.quantity or 0.0)
                        old_entry = float(dup_trade.entry_price)
                        new_qty = old_qty + pos_size
                        weighted_entry = ((old_qty * old_entry) + (pos_size * entry_price)) / new_qty
                        
                        dup_trade.quantity = new_qty
                        dup_trade.entry_price = weighted_entry
                        dup_trade.risk_amount_usd += risk_amount
                        await db.commit()
                        
                        from app.core.notifications import send_notification
                        await send_notification(bot.user_id, "TRADE_MERGED", f"Merged duplicate position for {symbol}. New quantity: {new_qty:.4f}, avg entry: {weighted_entry:.6f}")
                        return
                elif "DUPLICATE_TRADE_IGNORE" in guard_reason or "DUPLICATE_TRADE_REJECT" in guard_reason:
                    logger.info(f"[Bot {self.bot_id}] Signal ignored: duplicate trade rule active.")
                    return
                else:
                    # Enqueue due to capital or exposure limits, but keep the same
                    # backtest-style safety gate: strategy signals must survive the
                    # candle-close dual check before the queue may execute them.
                    logger.info(f"[Bot {self.bot_id}] Guard block: {guard_reason}. Queueing signal for candle-close confirmation.")
                    await self._queue_confirming_signal(
                        db, bot, symbol, market_type, side, entry_price, stop_loss, take_profit,
                        pos_size, risk_amount, settings, sig_score, signal_ts=latest_ts,
                    )
                    await notify_limit_reached(bot.user_id, symbol, guard_reason, market_type=market_type, mode=mode)
                    self._last_signal_ts[key] = latest_ts
                    await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
                    return
                    
            # Primary Capital & Risk calculations for Futures margin exhaustion limits
            if market_type == "futures":
                # Sum margin of all open trades
                res_open_trades = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == self.bot_id,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"]),
                        )
                    )
                )
                open_trades = res_open_trades.scalars().all()
                current_margin_used = sum((float(t.quantity) * float(t.entry_price)) / float(t.leverage or 1.0) for t in open_trades)
                
                leverage = self.exchange_manager.resolve_leverage(
                    conn_key, symbol, market_type, settings, bot.strategy_settings or {}
                )
                new_margin_required = new_trade_cost / leverage
                
                margin_limit_exceeded = (current_margin_used + new_margin_required) > tradable_capital
                if margin_limit_exceeded:
                    reason = "Exposure Limit Reached (Margin)"
                    logger.info(f"[Bot {self.bot_id}] Trade blocked: {reason}. Queueing signal for candle-close confirmation.")
                    await self._queue_confirming_signal(
                        db, bot, symbol, market_type, side, entry_price, stop_loss, take_profit,
                        pos_size, risk_amount, settings, sig_score, signal_ts=latest_ts,
                    )
                    await notify_limit_reached(bot.user_id, symbol, reason, market_type=market_type, mode=mode)
                    self._last_signal_ts[key] = latest_ts
                    await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
                    return
                    
                # Emit margin warnings if usage gets tight
                if tradable_capital > 0:
                    margin_usage_pct = ((current_margin_used + new_margin_required) / tradable_capital) * 100.0
                    if margin_usage_pct >= 80.0:
                        await notify_margin_warning(bot.user_id, margin_usage_pct)

            else: # Spot Mode
                # Sum cost of open trades
                res_open_trades = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == self.bot_id,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"]),
                        )
                    )
                )
                open_trades = res_open_trades.scalars().all()
                current_spot_exposure = sum(float(t.quantity) * float(t.entry_price) for t in open_trades)
                
                available_spot_balance = tradable_capital - current_spot_exposure
                if new_trade_cost > available_spot_balance:
                    reason = "Insufficient Spot Balance"
                    logger.info(f"[Bot {self.bot_id}] Trade blocked: {reason}. Queueing signal for candle-close confirmation.")
                    await self._queue_confirming_signal(
                        db, bot, symbol, market_type, side, entry_price, stop_loss, take_profit,
                        pos_size, risk_amount, settings, sig_score, signal_ts=latest_ts,
                    )
                    await notify_limit_reached(bot.user_id, symbol, reason, market_type=market_type, mode=mode)
                    self._last_signal_ts[key] = latest_ts
                    await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))
                    return

            self._last_signal_ts[key] = latest_ts

            # ── Confirm-on-Close: queue signal as CONFIRMING instead of executing immediately ──
            # The signal will be validated at the next tick when its candle has closed.
            await self._queue_confirming_signal(
                db, bot, symbol, market_type, side, entry_price, stop_loss, take_profit,
                pos_size, risk_amount, settings, sig_score, signal_ts=latest_ts,
            )

        # Persist resume state to DB (outside the lock — no capital state involved)
        await self._save_resume_state(key, latest_ts, self._trades_today.get(day_key, 0))

    async def _execute_trade(
        self,
        db: AsyncSession,
        bot: BotConfig,
        signal_row: Any,
        symbol: str,
        timeframe: str,
        mode: str,
        exchange: str,
        market_type: str,
        settings: Dict[str, Any],
        execute_type: str = "limit",
        opened_at_override: datetime | None = None,
    ) -> bool:
        # Check global kill switch
        from app.core.kill_switch import is_kill_switch_active
        if await is_kill_switch_active(db):
            logger.warning(f"[Bot {self.bot_id}] Trade execution BLOCKED: GLOBAL EMERGENCY KILL SWITCH IS ACTIVE.")
            return False

        profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
        conn_key = f"{exchange.lower()}:{profile_id}:{mode}:{market_type}"

        entry_price = float(signal_row["entry_price"])
        stop_loss = float(signal_row["stop_loss"])
        take_profit = float(signal_row["take_profit"])
        pos_size = float(signal_row["position_size"])
        trade_value_usd = float(signal_row.get("trade_value_usd", pos_size * entry_price))
        side = "BUY" if signal_row["signal"] == 1 else "SELL"
        setup_type = str(signal_row.get("setup_type", "Strategy"))
        risk_amount = abs(entry_price - stop_loss) * pos_size
 
        leverage = self.exchange_manager.resolve_leverage(
            conn_key, symbol, market_type, settings, bot.strategy_settings or {}
        )
        margin_mode = str(settings.get("margin_mode", "cross"))
        if mode in ("testnet", "live") and market_type == "spot" and exchange.lower() != "binance":
            logger.error(
                f"[Bot {self.bot_id}] Blocked {exchange} spot order for {symbol}: "
                "native TP/SL OCO protection is only implemented for Binance spot."
            )
            try:
                await send_notification(
                    bot.user_id,
                    "API_ERROR",
                    (
                        f"{exchange.upper()} spot entries are blocked because TP/SL protection "
                        "is only implemented for Binance spot OCO."
                    ),
                )
            except Exception:
                pass
            return False
        if mode in ("testnet", "live"):
            try:
                pos_size = self.exchange_manager.normalize_order_amount(conn_key, symbol, pos_size, market_type)
            except Exception as amount_err:
                logger.error(f"[Bot {self.bot_id}] Exchange amount validation failed for {symbol}: {amount_err}")
                from app.core.notifications import send_notification
                try:
                    await send_notification(bot.user_id, "API_ERROR", f"Order size invalid for {symbol}: {amount_err}")
                except Exception:
                    pass
                return False
            trade_value_usd = pos_size * entry_price
            risk_amount = abs(entry_price - stop_loss) * pos_size
 
        import uuid
        client_order_id = f"rsc_{self.bot_id}_{uuid.uuid4().hex[:12]}" if mode in ("testnet", "live") else None

        opened_at = opened_at_override or datetime.now(timezone.utc).replace(tzinfo=None)
        if opened_at.tzinfo is not None:
            opened_at = opened_at.astimezone(timezone.utc).replace(tzinfo=None)

        # Build trade record
        trade = Trade(
            bot_id=self.bot_id,
            client_order_id=client_order_id,
            exchange=exchange,
            symbol=symbol,
            timeframe=timeframe,
            market_type=market_type,
            mode=mode,
            side=side,
            direction="LONG" if side == "BUY" else "SHORT",
            quantity=pos_size,
            filled_quantity=0.0 if (mode in ("testnet", "live") or execute_type == "limit") else pos_size,
            leverage=float(leverage),
            entry_price=entry_price,
            stop_loss=stop_loss,
            take_profit=take_profit,
            status="PLACING" if mode in ("testnet", "live") else ("PENDING_ENTRY" if execute_type == "limit" else "OPEN"),
            setup_type=setup_type,
            strategy_snapshot=build_trade_strategy_snapshot(
                bot, symbol, timeframe, exchange, market_type, mode, settings
            ),
            risk_amount_usd=risk_amount,
            risk_reward_ratio=float(signal_row.get("risk_reward", Config.REWARD_RATIO)),
            pnl=0.0,
            pnl_pct=0.0,
            fee_paid=0.0,
            net_pnl=0.0,
            opened_at=opened_at,
            user_id=bot.user_id,
        )

        # For simulated paper trading, immediately deduct the capital for Spot entries.
        # Fix #9: Guard against market_type being None (nullable DB field) before comparing.
        if mode == "paper" and bot.user_id:
            effective_market_type = market_type or "futures"
            if effective_market_type == "spot" and execute_type == "market":
                res_bal = await db.execute(
                    select(UserEnvironmentBalance).where(
                        and_(
                            UserEnvironmentBalance.user_id == bot.user_id,
                            UserEnvironmentBalance.mode == mode,
                            UserEnvironmentBalance.market_type == effective_market_type
                        )
                    )
                )
                bal_row = res_bal.scalar_one_or_none()
                if bal_row:
                    bal_row.balance = max(0.0, float(bal_row.balance) - trade_value_usd)

        # Write-ahead commit: persist the PLACING (or paper OPEN) record before any exchange execution
        db.add(trade)
        bot.last_heartbeat = datetime.now(timezone.utc).replace(tzinfo=None)
        try:
            await db.commit()
            await db.refresh(trade)
        except Exception as db_err:
            logger.error(f"[Bot {self.bot_id}] Write-ahead DB commit failed: {db_err}")
            await db.rollback()
            return False

        if mode in ("testnet", "live"):
            try:
                if not self._is_exchange_ready(exchange, mode, market_type):
                    reconnected = await self._try_reconnect(exchange, db)
                    if not reconnected:
                        raise RuntimeError(f"{exchange} is not connected for {mode}/{market_type}")

                bracket_params = {}
                if market_type == "futures":
                    if exchange.lower() == "binance":
                        # Attach TP/SL directly to the entry order using CCXT unified bracket parameters
                        if take_profit > 0:
                            bracket_params["takeProfit"] = take_profit
                        if stop_loss > 0:
                            bracket_params["stopLoss"] = stop_loss
                    elif exchange.lower() == "bybit":
                        bracket_params["stop_loss"] = stop_loss
                        bracket_params["take_profit"] = take_profit
                    else:
                        if take_profit > 0:
                            bracket_params["takeProfit"] = take_profit
                        if stop_loss > 0:
                            bracket_params["stopLoss"] = stop_loss
                    
                # CCXT mapping for custom client order id
                bracket_params["clientOrderId"] = client_order_id

                def _place_entry_order(quantity: float):
                    return self.exchange_manager.create_order(
                        conn_key,
                        symbol,
                        side,
                        quantity,
                        price=entry_price if execute_type == "limit" else None,
                        order_type=execute_type,
                        params=dict(bracket_params),
                        market_type=market_type,
                        leverage=leverage,
                        margin_mode=margin_mode,
                    )

                try:
                    order_res = _place_entry_order(pos_size)
                except Exception as first_order_err:
                    if not _is_minimum_order_size_error(first_order_err):
                        raise

                    price_for_min = entry_price
                    if execute_type == "market":
                        try:
                            price_for_min = float(self.exchange_manager.fetch_price(conn_key, symbol, market_type))
                        except Exception:
                            price_for_min = entry_price

                    min_pos_size = self.exchange_manager.minimum_order_amount(
                        conn_key, symbol, price_for_min, market_type
                    )
                    if min_pos_size <= pos_size:
                        raise

                    logger.warning(
                        "[Bot %s] Entry order for %s rejected below exchange minimum; "
                        "retrying once with minimum size %.12f instead of %.12f",
                        self.bot_id,
                        symbol,
                        min_pos_size,
                        pos_size,
                    )
                    order_res = _place_entry_order(min_pos_size)
                    pos_size = min_pos_size
                    trade.quantity = pos_size
                    trade_value_usd = pos_size * entry_price
                    risk_amount = abs(entry_price - stop_loss) * pos_size
                    trade.risk_amount_usd = risk_amount
                    trade.notes = (
                        f"{str(trade.notes or '').strip()} "
                        f"auto_raised_to_exchange_minimum:{pos_size:g}"
                    ).strip()
                
                # Order placed successfully, update status and record native order_id
                trade.order_id = str(order_res.get("id") or "")
                if execute_type == "limit":
                    trade.status = "PENDING_ENTRY"
                else:
                    trade.status = "OPEN"
                    trade.filled_quantity = pos_size
                await db.commit()
            except Exception as e:
                logger.error(f"[Bot {self.bot_id}] Exchange order placement failed: {e}")
                
                # Mark trade as FAILED in database
                trade.status = "FAILED"
                trade.notes = f"Order placement failed: {str(e)}"
                await db.commit()
                
                from app.core.notifications import send_notification
                try:
                    await send_notification(bot.user_id, "API_ERROR", f"{execute_type.capitalize()} order failed: {e}")
                except Exception as ne:
                    logger.warning(f"Failed to send order error notification: {ne}")
                return False

        if trade.status == "OPEN":
            if not trade.filled_quantity:
                trade.filled_quantity = float(trade.quantity or pos_size)
                await db.commit()
            logger.info(
                "[Bot %s] TRADE_OPENED | id=%s | symbol=%s | strategy=%s | market=%s | mode=%s "
                "| side=%s | entry=%.6f | sl=%.6f | tp=%.6f | size=%.6f | value_usd=%.2f | price_source=%s",
                self.bot_id, trade.id, symbol, setup_type, market_type, mode,
                side, entry_price, stop_loss, take_profit, pos_size, trade_value_usd,
                "exchange_market" if execute_type == "market" else "limit_order",
            )
            # Bust dashboard cache & send real-time notification for open positions
            from app.api.v1.dashboard import _invalidate_dashboard_cache
            profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
            await _invalidate_dashboard_cache(bot.user_id, mode, market_type, profile_id)
            await notify_trade_opened(bot.user_id, trade)
            if mode in ("testnet", "live") and market_type == "spot":
                await self._attach_spot_protection(db, trade, conn_key, symbol)
        else:
            logger.info(
                "[Bot %s] TRADE_QUEUED_LIMIT | id=%s | symbol=%s | market=%s | mode=%s "
                "| side=%s | entry=%.6f | sl=%.6f | tp=%.6f | order_id=%s",
                self.bot_id, trade.id, symbol, market_type, mode,
                side, entry_price, stop_loss, take_profit, trade.order_id,
            )
            # Bust dashboard cache to show the pending order
            from app.api.v1.dashboard import _invalidate_dashboard_cache
            profile_id = f"u_{bot.user_id}" if bot.user_id else "default"
            await _invalidate_dashboard_cache(bot.user_id, mode, market_type, profile_id)
            
        return True



class BotEngine:
    def __init__(self, exchange_manager: ExchangeManager) -> None:
        self.exchange_manager = exchange_manager
        self._tasks: Dict[int, asyncio.Task] = {}
        self._stop_events: Dict[int, asyncio.Event] = {}

    @property
    def active_tasks(self) -> Dict[int, asyncio.Task]:
        return {k: v for k, v in self._tasks.items() if not v.done()}

    def start_bot(self, bot_id: int) -> Tuple[bool, str]:
        if bot_id in self.active_tasks:
            return False, f"Bot {bot_id} is already running"
        stop_event = asyncio.Event()
        runner = BotRunner(bot_id, self.exchange_manager, stop_event)
        try:
            loop = asyncio.get_event_loop()
            task = loop.create_task(runner.run(), name=f"bot-{bot_id}")
            self._tasks[bot_id] = task
            self._stop_events[bot_id] = stop_event
            return True, f"Bot {bot_id} started"
        except RuntimeError:
            return False, "Cannot start bot: no running event loop"

    def stop_bot(self, bot_id: int) -> Tuple[bool, str]:
        stop_event = self._stop_events.get(bot_id)
        if stop_event:
            stop_event.set()
        task = self._tasks.get(bot_id)
        if task and not task.done():
            task.cancel()
        self._tasks.pop(bot_id, None)
        self._stop_events.pop(bot_id, None)
        return True, f"Bot {bot_id} stopped"

    def is_running(self, bot_id: int) -> bool:
        task = self._tasks.get(bot_id)
        return task is not None and not task.done()
