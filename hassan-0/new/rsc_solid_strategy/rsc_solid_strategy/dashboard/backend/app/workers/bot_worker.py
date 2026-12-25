# pyrefly: ignore-errors
"""
Standalone Bot Worker Process.

This module runs as a SEPARATE Python process from uvicorn.
It manages all bot lifecycles independently so bots:
  - Continue running after frontend logout
  - Continue running even if uvicorn restarts
  - Auto-resume after worker restart
  - Never create duplicate trades (BotResumeState handles deduplication)

Usage:
  python run_worker.py

It polls the DB every 5 seconds for bots that should be running
and starts/stops them as asyncio tasks.
"""
from __future__ import annotations

import asyncio
import logging
import os
import signal
import sys
from typing import Dict, Optional

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backtest.execution_rules import Candle, decide_exit, decide_pending_fill, recalc_market_catchup, FillDecision, ExitDecision, entry_touched, stop_touched, target_touched
import pandas as pd

async def close_paper_trade_historically(db, trade, close_decision: ExitDecision, close_ts) -> None:
    from app.database.models import UserEnvironmentBalance, BotConfig as _BotConfig
    from app.core.notifications import notify_trade_closed
    from sqlalchemy import select, and_
    
    entry = float(trade.entry_price)
    exit_price = float(close_decision.exit_price)
    qty = float(trade.quantity or 0.0)
    direction = trade.direction
    
    if direction == "LONG":
        raw_pnl = (exit_price - entry) * qty
    else:
        raw_pnl = (entry - exit_price) * qty
        
    trade_value = entry * qty
    
    _bot_row = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
    _bs = (_bot_row.strategy_settings or {}) if _bot_row else {}
    _taker_fee = float(_bs.get("taker_fee", 0.001))
    
    fee = trade_value * _taker_fee * 2
    net_pnl = raw_pnl - fee
    
    sl_dist = abs(entry - float(trade.stop_loss))
    risk_amount_val = sl_dist * qty
    actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0
    
    trade.exit_price = exit_price
    trade.status = "WIN" if raw_pnl > 0 else "LOSS"
    trade.exit_reason = close_decision.reason
    trade.pnl = round(raw_pnl, 4)
    trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
    trade.fee_paid = round(fee, 6)
    trade.net_pnl = round(net_pnl, 4)
    trade.actual_rr = actual_rr
    trade.closed_at = close_ts.replace(tzinfo=None) if getattr(close_ts, "tzinfo", None) else close_ts
    trade.mark_price = exit_price
    
    if trade.user_id:
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(
                    UserEnvironmentBalance.user_id == trade.user_id,
                    UserEnvironmentBalance.mode == "paper",
                    UserEnvironmentBalance.market_type == trade.market_type
                )
            )
        )
        bal_row = res_bal.scalar_one_or_none()
        if bal_row:
            if (trade.market_type or "futures") == "spot":
                bal_row.balance = float(bal_row.balance) + trade_value + raw_pnl - fee
            else:
                bal_row.balance = float(bal_row.balance) + net_pnl
                
    await db.commit()
    try:
        await notify_trade_closed(trade.user_id, trade, close_decision.reason, net_pnl)
    except Exception as e:
        logger.warning(f"Failed to send notify_trade_closed for historical close: {e}")

# Setup logging before any imports
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] WORKER %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler("worker.log", encoding="utf-8"),
    ],
)
logger = logging.getLogger("bot_worker")


def _update_open_trade_unrealized_pnl(trade, mark_price: float, taker_fee: float = 0.001) -> None:
    """Persist point-in-time unrealized PnL for OPEN rows without closing them."""
    try:
        entry = float(trade.entry_price or 0.0)
        qty = float(trade.quantity or trade.filled_quantity or 0.0)
        mark = float(mark_price or 0.0)
    except Exception:
        return
    if entry <= 0.0 or qty <= 0.0 or mark <= 0.0:
        return

    direction = str(trade.direction or ("LONG" if str(trade.side).upper() == "BUY" else "SHORT")).upper()
    raw_pnl = (mark - entry) * qty if direction == "LONG" else (entry - mark) * qty
    estimated_fee = entry * qty * float(taker_fee or 0.0) * 2
    trade.mark_price = mark
    trade.pnl = round(raw_pnl, 4)
    trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
    trade.net_pnl = round(raw_pnl - estimated_fee, 4)


def _is_existing_close_position_order_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "-4130" in msg
        or ("open stop or take profit order" in msg and "closeposition" in msg)
    )


async def process_pending_signals(db, exchange_manager) -> None:
    """
    Automatic Queue Processor (Section 17):
    - Prunes expired pending signals
    - Ranks and prioritizes valid signals by actual Risk-to-Reward ratio
    - Re-evaluates capital allocations and safety reserves
    - Auto-executes qualified signals using Limit order triggers
    """
    from datetime import datetime, timezone, timedelta
    import asyncio
    from sqlalchemy import select, and_, func, update
    from app.database.models import PendingSignal, BotConfig, Trade, UserProfileState
    from app.core.bot_engine import (
        BotRunner,
        calculate_compounded_account_size,
        completed_setup_exists,
        get_allocated_capital,
        risk_budget_is_exhausted,
        resolve_risk_base_capital,
    )
    from app.core.notifications import notify_trade_removed, notify_limit_reached
    
    from app.core.kill_switch import is_kill_switch_active
    if await is_kill_switch_active(db):
        logger.warning("[Worker Queue] Skipping processing pending signals: GLOBAL EMERGENCY KILL SWITCH IS ACTIVE.")
        return
    
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    
    # 1. Prune expired signals and stale confirmations whose bot is no longer active.
    try:
        result_expired = await db.execute(
            select(PendingSignal).where(
                and_(
                    PendingSignal.status.in_(["CONFIRMING", "PENDING"]),
                    PendingSignal.expiry < now
                )
            )
        )
        expired_signals = result_expired.scalars().all()
        for sig in expired_signals:
            sig.status = "EXPIRED"
            bot = await db.get(BotConfig, sig.bot_id)
            bot_user_id = bot.user_id if bot else None
            await notify_trade_removed(bot_user_id, sig, "Signal Expired")

        result_confirming = await db.execute(
            select(PendingSignal).where(PendingSignal.status == "CONFIRMING")
        )
        stale_confirming = []
        for sig in result_confirming.scalars().all():
            bot = await db.get(BotConfig, sig.bot_id)
            if not bot or not bot.active:
                sig.status = "CANCELLED"
                stale_confirming.append(sig)
        if expired_signals or stale_confirming:
            await db.commit()
            if stale_confirming:
                logger.warning(
                    "[Worker Queue] Cancelled %s stale CONFIRMING signal(s) for inactive/deleted bots.",
                    len(stale_confirming),
                )
    except Exception as e:
        logger.error(f"[Worker Queue] Failed to prune expired signals: {e}")

    # 2. Retrieve remaining active pending signals
    try:
        result_executing = await db.execute(
            select(PendingSignal).where(PendingSignal.status == "EXECUTING")
        )
        for sig in result_executing.scalars().all():
            bot = await db.get(BotConfig, sig.bot_id)
            if not bot or not bot.active:
                sig.status = "CANCELLED"
                continue

            res_trade = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == sig.bot_id,
                        Trade.symbol == sig.symbol,
                        Trade.market_type == (sig.market_type or bot.market_type or "futures"),
                        Trade.mode == bot.mode,
                        Trade.side == sig.side,
                        Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING", "FAILED", "CANCELLED"]),
                        Trade.opened_at >= sig.created_at,
                    )
                ).order_by(Trade.opened_at.desc())
            )
            trade = res_trade.scalars().first()
            if not trade:
                sig.status = "PENDING"
                continue

            expected_qty = float(sig.quantity or 0.0)
            filled_qty = float(trade.filled_quantity or trade.quantity or 0.0)
            fully_filled = expected_qty <= 0.0 or filled_qty >= (expected_qty * 0.99)

            if trade.status == "OPEN" and fully_filled:
                sig.status = "EXECUTED"
            elif trade.status in ("FAILED", "CANCELLED"):
                sig.status = "PENDING"
            else:
                trade.filled_quantity = filled_qty

        await db.commit()

        result_pending = await db.execute(
            select(PendingSignal).where(PendingSignal.status == "PENDING")
        )
        pending_signals = result_pending.scalars().all()
        if not pending_signals:
            return
            
        # Prioritization: highest Risk-to-Reward ratio first, then oldest first
        pending_signals.sort(key=lambda s: (-s.risk_reward_ratio, s.created_at))

        # Bug 3 fix: Track symbols that have been filled in THIS processing cycle
        # to prevent race-condition duplicate fills when multiple pending signals
        # exist for the same symbol.
        filled_symbols_this_cycle: set = set()
        
        async def fetch_signal_data(sig_id, exchange_manager, exchange, symbol, timeframe, market_type):
            try:
                from app.database.redis_client import get_realtime_price
                cached_price = await get_realtime_price(exchange, symbol, market_type)
                if cached_price is not None and cached_price > 0:
                    return sig_id, cached_price, None

                loop = asyncio.get_event_loop()
                current_price = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_price(exchange, symbol, market_type)
                )
                return sig_id, current_price, None
            except Exception as e:
                logger.debug(f"[Worker Queue] Failed to fetch data for signal {sig_id} ({symbol}): {e}")
                return sig_id, 0.0, None

        # Group/Fetch pricing and candle data concurrently in parallel
        fetch_tasks = []
        sig_bot_map = {}
        for sig in pending_signals:
            bot = await db.get(BotConfig, sig.bot_id)
            if not bot or not bot.active:
                sig.status = "CANCELLED"
                continue
            sig_bot_map[sig.id] = bot
            fetch_tasks.append(
                fetch_signal_data(
                    sig.id,
                    exchange_manager,
                    bot.exchange,
                    sig.symbol,
                    bot.timeframe,
                    sig.market_type
                )
            )

        # Commit cancellations before releasing the lock
        await db.commit()
        # Release transaction lock before slow network calls
        await db.rollback()

        # Concurrently query exchange APIs for all pending signals in parallel
        fetch_results = await asyncio.gather(*fetch_tasks)
        fetched_data = {r[0]: (r[1], r[2]) for r in fetch_results}

        for sig_id, bot in sig_bot_map.items():
            # Load sig fresh in a new transaction
            sig = await db.get(PendingSignal, sig_id)
            if not sig or sig.status != "PENDING":
                continue

            current_price, candle_df = fetched_data.get(sig_id, (0.0, None))
            if current_price <= 0.0:
                continue

            # Bug 3 fix: Skip if we already filled a signal for this symbol in this cycle
            mode = sig.mode or bot.mode
            market_type = sig.market_type or bot.market_type or "futures"
            _fill_key = f"{sig.bot_id}:{mode}:{market_type}:{sig.symbol}:{sig.side}"
            if _fill_key in filled_symbols_this_cycle:
                logger.info(
                    f"[Worker Queue] Signal {sig.id} skipped: {sig.symbol} {sig.side} already "
                    f"filled in this processing cycle (race-condition guard)."
                )
                continue
                
            # Accessing db again will automatically start a new transaction
            sig = await db.get(PendingSignal, sig_id)
            if not sig or sig.status != "PENDING":
                continue
            bot = await db.get(BotConfig, sig.bot_id)
            if not bot or not bot.active:
                sig.status = "CANCELLED"
                await db.commit()
                continue
                
            s = bot.strategy_settings or {}
            mode = bot.mode
            exchange = bot.exchange
            market_type = sig.market_type or bot.market_type or "futures"

            try:
                from app.core.exchange_manager import clean_symbol_key
                loop = asyncio.get_event_loop()
                active_markets = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_markets(exchange, market_type)
                )
                if not active_markets or clean_symbol_key(sig.symbol) not in active_markets:
                    sig.status = "CANCELLED"
                    await db.commit()
                    await notify_trade_removed(
                        bot.user_id,
                        sig,
                        f"Symbol is not available on {exchange}/{market_type}",
                    )
                    continue
            except Exception as market_err:
                logger.warning(
                    "[Worker Queue] Could not validate %s on %s/%s: %s",
                    sig.symbol, exchange, market_type, market_err,
                )
                continue

            if sig.mode and sig.mode != bot.mode:
                sig.status = "CANCELLED"
                await db.commit()
                await notify_trade_removed(bot.user_id, sig, "Rejecting mode drift")
                continue

            res_waiting_trade = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == bot.id,
                        Trade.symbol == sig.symbol,
                        Trade.market_type == market_type,
                        Trade.mode == mode,
                        Trade.side == sig.side,
                        Trade.status.in_(["PLACING", "PENDING_ENTRY"]),
                        Trade.opened_at >= sig.created_at,
                    )
                ).order_by(Trade.opened_at.desc())
            )
            waiting_trade = res_waiting_trade.scalars().first()
            if waiting_trade:
                sig.status = "EXECUTING"
                await db.commit()
                continue

            # Load user profile state risk settings
            user_profile = None
            if bot.user_id:
                res_profile = await db.execute(
                    select(UserProfileState).where(UserProfileState.user_id == bot.user_id)
                )
                user_profile = res_profile.scalar_one_or_none()

            risk_settings = user_profile.risk_settings if user_profile and user_profile.risk_settings else {}

            # Global Emergency Stop Guard
            if risk_settings.get("global_stop"):
                logger.warning(f"[Worker Queue] Signal {sig.id} skipped: Global Emergency Stop is active for user {bot.user_id}.")
                sig.status = "CANCELLED"
                await db.commit()
                continue

            if market_type == "spot" and sig.side == "SELL":
                sig.status = "CANCELLED"
                await db.commit()
                await notify_trade_removed(bot.user_id, sig, "Spot market is long-only")
                continue
            
            is_long = sig.side == "BUY"
            entry = float(sig.entry_price)
            sl = float(sig.stop_loss)
            tp = float(sig.take_profit)
            stop_distance = abs(entry - sl)

            fixed_trade_size = s.get("fixed_trade_size")
            if stop_distance > 0:
                if fixed_trade_size not in (None, ""):
                    try:
                        fresh_risk_amount = float(fixed_trade_size)
                    except (TypeError, ValueError):
                        fresh_risk_amount = float(sig.risk_amount_usd or 0.0)
                else:
                    allocated_cap_for_size = await get_allocated_capital(db, bot.user_id, mode, market_type, account_size)
                    risk_base = resolve_risk_base_capital(s, allocated_cap_for_size)
                    fresh_risk_amount = risk_base * (float(s.get("risk_pct", 1.0)) / 100.0)

                if fresh_risk_amount > 0:
                    fresh_quantity = fresh_risk_amount / stop_distance
                    sig.quantity = fresh_quantity
                    sig.risk_amount_usd = fresh_risk_amount

            sig_market_type = sig.market_type or market_type
            if await completed_setup_exists(db, bot.id, sig.symbol, bot.mode, sig_market_type, sig.side, entry, sl, bot.timeframe):
                sig.status = "CANCELLED"
                await db.commit()
                await notify_trade_removed(bot.user_id, sig, "Completed Setup Already Used")
                continue

            # Check if Candle N+1 has closed and evaluate entry touch / same-candle TP-SL rules
            entry = float(sig.entry_price)
            sl = float(sig.stop_loss)
            tp = float(sig.take_profit)
            quantity = float(sig.quantity)

            _tf = bot.timeframe or "4h"
            _pair_cfg = {}
            if s.get("deploy_mode") == "single_multi" and "pairs" in s:
                for p in s["pairs"]:
                    if p.get("symbol") == sig.symbol:
                        _pair_cfg = p
                        break
            _tf = _pair_cfg.get("execution_timeframe") or _pair_cfg.get("timeframe") or _tf

            latest_candle_naive = None
            fill_decision = None
            try:
                loop = asyncio.get_event_loop()
                _df_candles = await loop.run_in_executor(
                    None,
                    lambda: exchange_manager.fetch_ohlcv(
                        exchange,
                        sig.symbol,
                        _tf,
                        limit=20,
                        market_type=market_type
                    )
                )
                if _df_candles is not None and not _df_candles.empty:
                    closed_df = _df_candles.iloc[:-1]
                    naive_index = closed_df.index.tz_localize(None) if closed_df.index.tz is not None else closed_df.index
                    signal_time = sig.signal_ts or sig.created_at
                    eval_candles = closed_df[naive_index > pd.Timestamp(signal_time)]
                    
                    if eval_candles.empty:
                        # Wait for the entry check candle to close!
                        continue
                    
                    latest_candle_ts = _df_candles.index[-1]
                    latest_candle_naive = latest_candle_ts.to_pydatetime().replace(tzinfo=None) if hasattr(latest_candle_ts, "to_pydatetime") else latest_candle_ts.replace(tzinfo=None)

                    is_long = sig.side == "BUY"
                    side_str = "long" if is_long else "short"
                    
                    for idx_pos in range(len(eval_candles)):
                        candle_row = eval_candles.iloc[idx_pos]
                        c_open = float(candle_row["open"])
                        c_high = float(candle_row["high"])
                        c_low = float(candle_row["low"])
                        c_close = float(candle_row["close"])
                        candle_obj = Candle(c_open, c_high, c_low, c_close)
                        
                        if entry_touched(candle_obj, entry):
                            if stop_touched(candle_obj, sl, side_str):
                                fill_decision = FillDecision(False, reason="same_candle_sl")
                                break
                            if target_touched(candle_obj, tp, side_str):
                                fill_decision = FillDecision(False, reason="same_candle_tp")
                                break
                            
                            # Decide limit vs market based on deviation
                            current_price_long_ahead = (current_price > entry) if is_long else (current_price < entry)
                            if current_price_long_ahead:
                                tolerance = float(s.get("market_catchup_tolerance_pct", 0.001))
                                dev = abs(current_price - entry) / entry if entry > 0 else 0.0
                                if dev > tolerance:
                                    # Deviation > 0.1% (outside): Use MARKET order
                                    risk_amount = float(sig.risk_amount_usd or abs(entry - sl) * quantity)
                                    reward_ratio = float(s.get("reward_ratio") or sig.risk_reward_ratio or 2.0)
                                    new_risk = abs(current_price - sl)
                                    new_size = risk_amount / new_risk if new_risk > 0 else quantity
                                    new_tp = current_price + reward_ratio * new_risk if is_long else current_price - reward_ratio * new_risk
                                    fill_decision = FillDecision(True, "market", current_price, sl, new_tp, new_size, "market_catchup")
                                else:
                                    # Deviation <= 0.1% (under): Use LIMIT order
                                    fill_decision = FillDecision(True, "limit", entry, sl, tp, quantity, "limit_fill")
                            else:
                                # Current price <= entry (better/equal): Use LIMIT order
                                fill_decision = FillDecision(True, "limit", entry, sl, tp, quantity, "limit_fill")
                            break
                    
                    if fill_decision is None:
                        continue
                else:
                    continue
            except Exception as e:
                logger.warning(f"[Worker Queue] Failed to evaluate candles for same-candle checks: {e}", exc_info=True)
                continue

            if fill_decision is None or not fill_decision.should_open:
                if fill_decision and fill_decision.reason in ("same_candle_sl", "same_candle_tp", "market_catchup_outside_tolerance"):
                    sig.status = "CANCELLED"
                    await db.commit()
                    await notify_trade_removed(bot.user_id, sig, f"Cancelled: {fill_decision.reason}")
                continue

            entry = float(fill_decision.entry)
            sl = float(fill_decision.sl)
            tp = float(fill_decision.tp)
            if tp <= 0:
                sig.status = "CANCELLED"
                await db.commit()
                await notify_trade_removed(bot.user_id, sig, "Cancelled: invalid_negative_tp")
                continue
            quantity = float(fill_decision.size)
            execute_type = fill_decision.fill_type

            # Check max_concurrent limit per bot/symbol
            res_open = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.bot_id == bot.id,
                        Trade.symbol == sig.symbol,
                        Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"])
                    )
                )
            )
            active_open_trades = res_open.scalars().all()
            
            # Count CONFIRMING and PENDING signals for the same bot/symbol as well (backtest parity)
            res_queued = await db.execute(
                select(func.count(PendingSignal.id)).where(
                    and_(
                        PendingSignal.bot_id == bot.id,
                        PendingSignal.symbol == sig.symbol,
                        PendingSignal.status.in_(["CONFIRMING", "PENDING"])
                    )
                )
            )
            queued_count = int(res_queued.scalar() or 0)
            # Subtract 1 if the current signal is already counted in the DB to avoid double counting
            effective_concurrent = len(active_open_trades) + max(0, queued_count - 1)
            
            if effective_concurrent >= max(1, int(s.get("max_concurrent", 999))):
                continue

            # Same-candle entry guard (backtest parity)
            # Uses pair-specific timeframe instead of bot.timeframe for multi-pair setups
            try:
                if sig.signal_ts:
                    # Guard A: Block if a trade was OPENED during this candle
                    res_opened_this_candle = await db.execute(
                        select(Trade).where(
                            and_(
                                Trade.bot_id == bot.id,
                                Trade.symbol == sig.symbol,
                                Trade.opened_at >= sig.signal_ts,
                                Trade.status.in_(["OPEN", "WIN", "LOSS", "PENDING_ENTRY"]),
                            )
                        )
                    )
                    opened_this_candle = res_opened_this_candle.scalars().all()
                    if opened_this_candle:
                        logger.info(
                            f"[Worker Queue] Same-candle entry guard: {sig.symbol} (Bot {bot.id}) already has a trade "
                            f"opened at {opened_this_candle[0].opened_at} during current candle bar "
                            f"(candle start: {sig.signal_ts}). Cancelling signal {sig.id}."
                        )
                        sig.status = "CANCELLED"
                        sig.expiry = now
                        await db.commit()
                        try:
                            await notify_trade_removed(
                                bot.user_id,
                                sig,
                                "Cancelled: same-candle entry guard already has a trade open for this signal candle.",
                            )
                        except Exception:
                            pass
                        continue
            except Exception as ce:
                logger.warning(f"Error checking same-candle guards in worker: {ce}")

            # Fix #8: Check max_trades_per_day limit before executing a queued signal.
            # The bot engine respects this limit for real-time signals, but queued signals
            # execute later (possibly the same calendar day) — so we must re-validate here.
            _max_trades_per_day = int(s.get("max_trades_per_day", 0))
            if _max_trades_per_day > 0:
                _today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
                res_today = await db.execute(
                    select(func.count(Trade.id)).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.opened_at >= _today_start,
                            Trade.status.in_(["OPEN", "WIN", "LOSS"])
                        )
                    )
                )
                trades_opened_today = int(res_today.scalar() or 0)
                if trades_opened_today >= _max_trades_per_day:
                    logger.debug(f"[Worker Queue] Signal {sig.id} skipped: max_trades_per_day ({_max_trades_per_day}) reached for bot {bot.id}.")
                    continue
                
            # Recalculate and evaluate Capital & Risk Guard
            account_size = float(s.get("account_size", 10000.0))
            if s.get("compounding_enabled"):
                res_trades = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.symbol == sig.symbol,
                            Trade.status.in_(["WIN", "LOSS"])
                        )
                    ).order_by(Trade.closed_at.asc())
                )
                closed_trades = res_trades.scalars().all()
                account_size = calculate_compounded_account_size(
                    starting_capital=account_size,
                    closed_trades=list(closed_trades),
                    settings=s,
                    bot_created_at=bot.created_at or datetime.now(timezone.utc).replace(tzinfo=None)
                )

            allocated_capital = await get_allocated_capital(db, bot.user_id, mode, market_type, account_size)
            risk_base_capital = resolve_risk_base_capital(s, allocated_capital)
            if await risk_budget_is_exhausted(db, bot, mode, market_type, risk_base_capital):
                sig.status = "CANCELLED"
                await db.commit()
                sig_time_str = sig.created_at.strftime("%Y-%m-%d %H:%M:%S UTC") if getattr(sig, "created_at", None) else None
                await notify_limit_reached(
                    user_id=bot.user_id,
                    symbol=sig.symbol,
                    reason=(
                        f"Allowed trading balance ${risk_base_capital:.2f} is exhausted. "
                        "Please increase allocation, reset the bot, or keep trading paused."
                    ),
                    market_type=market_type,
                    mode=mode,
                    available_balance=0.0,
                    required_amount=risk_base_capital,
                    bot_name=bot.name,
                    signal_time=sig_time_str,
                )
                continue

            # Max Daily Drawdown Halt check (if enabled in user profile state risk settings)
            if risk_settings.get("max_dd_halt") and allocated_capital > 0:
                twenty_four_hours_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=24)
                res_24h = await db.execute(
                    select(func.sum(Trade.net_pnl)).where(
                        Trade.user_id == bot.user_id,
                        Trade.status.in_(["WIN", "LOSS"]),
                        Trade.closed_at >= twenty_four_hours_ago
                    )
                )
                net_pnl_24h = float(res_24h.scalar() or 0.0)
                drawdown_pct = (-net_pnl_24h / allocated_capital) * 100.0 if net_pnl_24h < 0 else 0.0
                if drawdown_pct >= 5.0:
                    logger.warning(
                        f"[Worker Queue] Signal {sig.id} skipped: Max Daily Drawdown threshold exceeded "
                        f"({drawdown_pct:.2f}% loss >= 5% limit) for user {bot.user_id}."
                    )
                    sig.status = "CANCELLED"
                    await db.commit()
                    continue
            reserve_val = float(s.get("reserve_balance_pct") or 0.0)
            reserve_pct = reserve_val / 100.0 if reserve_val > 1.0 else reserve_val
            tradable_capital = allocated_capital * (1.0 - reserve_pct)
            
            new_trade_cost = quantity * entry
            
            if market_type == "futures":
                max_portfolio_risk_pct = float(s.get("max_portfolio_risk_pct") or s.get("max_exposure_pct") or 50.0)
                max_portfolio_risk_pct = max_portfolio_risk_pct / 100.0 if max_portfolio_risk_pct > 1.0 else max_portfolio_risk_pct
                max_allowed_risk = risk_base_capital * max_portfolio_risk_pct
                
                # Sum portfolio risk
                res_open_risk = await db.execute(
                    select(func.coalesce(func.sum(Trade.risk_amount_usd), 0.0)).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"])
                        )
                    )
                )
                current_portfolio_risk = float(res_open_risk.scalar() or 0.0)
                
                # Sum portfolio margin
                res_open_trades = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"])
                        )
                    )
                )
                open_trades = res_open_trades.scalars().all()
                current_margin_used = sum((float(t.quantity) * float(t.entry_price)) / float(t.leverage or 1.0) for t in open_trades)
                
                pair_cfg = {}
                if s.get("deploy_mode") == "single_multi" and "pairs" in s:
                    for p in s["pairs"]:
                        if p.get("symbol") == sig.symbol:
                            pair_cfg = p
                            break
                pair_settings = {**s, **pair_cfg}
                leverage = exchange_manager.resolve_leverage(
                    exchange, sig.symbol, market_type, pair_settings, s
                )
                new_margin_required = new_trade_cost / leverage
                
                risk_limit_exceeded = (current_portfolio_risk + sig.risk_amount_usd) > max_allowed_risk
                margin_limit_exceeded = (current_margin_used + new_margin_required) > tradable_capital
                
                sig_time_str = sig.created_at.strftime("%Y-%m-%d %H:%M:%S UTC") if getattr(sig, "created_at", None) else None
                if risk_limit_exceeded or margin_limit_exceeded:
                    if margin_limit_exceeded:
                        await notify_limit_reached(
                            user_id=bot.user_id,
                            symbol=sig.symbol,
                            reason=f"Insufficient Futures Margin (Margin Required: ${new_margin_required:.2f}, Available: ${tradable_capital - current_margin_used:.2f})",
                            market_type=market_type,
                            mode=mode,
                            available_balance=max(0.0, tradable_capital - current_margin_used),
                            required_amount=new_margin_required,
                            bot_name=bot.name,
                            signal_time=sig_time_str,
                        )
                    continue  # Keep in queue
            else:  # Spot Mode
                res_open_trades = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"])
                        )
                    )
                )
                open_trades = res_open_trades.scalars().all()
                current_spot_exposure = sum(float(t.quantity) * float(t.entry_price) for t in open_trades)
                available_spot_balance = tradable_capital - current_spot_exposure
                
                if new_trade_cost > available_spot_balance:
                    await notify_limit_reached(
                        user_id=bot.user_id,
                        symbol=sig.symbol,
                        reason=f"Insufficient Spot Balance (Cost Required: ${new_trade_cost:.2f}, Available: ${available_spot_balance:.2f})",
                        market_type=market_type,
                        mode=mode,
                        available_balance=max(0.0, available_spot_balance),
                        required_amount=new_trade_cost,
                        bot_name=bot.name,
                        signal_time=sig_time_str,
                    )
                    continue  # Keep in queue
                    
            # Portfolio Guards check (including duplicate trade actions)
            from app.core.prioritization_engine import check_portfolio_guards
            passed_guards, guard_reason = await check_portfolio_guards(
                db, bot, sig.symbol, market_type, sig.side, entry, quantity, tradable_capital
            )
            if not passed_guards:
                if "DUPLICATE_TRADE_MERGE" in guard_reason:
                    if mode in ("testnet", "live"):
                        logger.warning(
                            f"[Bot {bot.id}] Queue signal {sig.id} rejected: duplicate merge is disabled for {mode} "
                            "because DB-only merges do not place an exchange order."
                        )
                        stmt_cancel = (
                            update(PendingSignal)
                            .where(and_(PendingSignal.id == sig.id, PendingSignal.status == "PENDING"))
                            .values(status="CANCELLED")
                        )
                        res_cancel = await db.execute(stmt_cancel)
                        await db.commit()
                        if res_cancel.rowcount > 0:
                            await notify_trade_removed(bot.user_id, sig, "Duplicate merge disabled for live/demo trading")
                        continue

                    # Merge duplicate position!
                    logger.info(f"[Bot {bot.id}] Merging duplicate position for {sig.symbol} from signal {sig.id}.")
                    res_dup = await db.execute(
                        select(Trade).where(
                            and_(
                                Trade.bot_id == bot.id,
                                Trade.symbol == sig.symbol,
                                Trade.status == "OPEN",
                                Trade.direction == ("LONG" if sig.side == "BUY" else "SHORT")
                            )
                        )
                    )
                    dup_trade = res_dup.scalar_one_or_none()
                    if dup_trade:
                        old_qty = float(dup_trade.quantity or 0.0)
                        old_entry = float(dup_trade.entry_price)
                        new_qty = old_qty + quantity
                        weighted_entry = ((old_qty * old_entry) + (quantity * entry)) / new_qty
                        
                        dup_trade.quantity = new_qty
                        dup_trade.entry_price = weighted_entry
                        dup_trade.risk_amount_usd += float(sig.risk_amount_usd or abs(entry - sl) * quantity)
                        
                        # Atomically mark as EXECUTED to prevent double processing during merge
                        stmt_exec = (
                            update(PendingSignal)
                            .where(and_(PendingSignal.id == sig.id, PendingSignal.status == "PENDING"))
                            .values(status="EXECUTED")
                        )
                        res_exec = await db.execute(stmt_exec)
                        await db.commit()
                        if res_exec.rowcount == 0:
                            continue  # already processed by another worker
                            
                        from app.core.notifications import send_notification
                        await send_notification(bot.user_id, "TRADE_MERGED", f"Merged duplicate position for {sig.symbol}. New quantity: {new_qty:.4f}, avg entry: {weighted_entry:.6f}")
                        continue
                elif "DUPLICATE_TRADE_IGNORE" in guard_reason or "DUPLICATE_TRADE_REJECT" in guard_reason:
                    logger.info(f"[Bot {bot.id}] Queue signal {sig.id} ignored: duplicate trade action is {guard_reason}.")
                    # Atomically mark as CANCELLED to prevent duplicates
                    stmt_cancel = (
                        update(PendingSignal)
                        .where(and_(PendingSignal.id == sig.id, PendingSignal.status == "PENDING"))
                        .values(status="CANCELLED")
                    )
                    res_cancel = await db.execute(stmt_cancel)
                    await db.commit()
                    if res_cancel.rowcount > 0:
                        await notify_trade_removed(bot.user_id, sig, f"Duplicate Guard: {guard_reason}")
                    continue
                else:
                    # Keep in queue for other limit blocks (exposure limit, correlation limit)
                    continue

            if await has_unprotected_live_trade(db, bot.id, mode, market_type):
                logger.warning(
                    f"[Bot {bot.id}] Queue signal {sig.id} blocked: existing {mode}/{market_type} "
                    "trade is missing exchange TP/SL protection."
                )
                stmt_cancel = (
                    update(PendingSignal)
                    .where(and_(PendingSignal.id == sig.id, PendingSignal.status == "PENDING"))
                    .values(status="CANCELLED")
                )
                res_cancel = await db.execute(stmt_cancel)
                await db.commit()
                if res_cancel.rowcount > 0:
                    await notify_limit_reached(
                        bot.user_id,
                        sig.symbol,
                        "Existing live trade is missing exchange TP/SL protection",
                        market_type=market_type,
                        mode=mode,
                    )
                continue

            # Execution conditions verified. Atomically claim the signal before placing an order;
            # mark EXECUTED only after the DB trade/exchange order succeeds.
            stmt_claim = (
                update(PendingSignal)
                .where(and_(PendingSignal.id == sig.id, PendingSignal.status == "PENDING"))
                .values(status="EXECUTING")
            )
            res_claim = await db.execute(stmt_claim)
            await db.commit()
            if res_claim.rowcount == 0:
                logger.info(f"[Worker Queue] Signal {sig.id} was already claimed, skipping.")
                continue
            
            logger.info(f"[Worker Queue] Strict executing filled signal {sig.id} for {sig.symbol} (Side: {sig.side})")
            
            runner = BotRunner(bot.id, exchange_manager, asyncio.Event())
            signal_row = {
                "entry_price": entry,
                "stop_loss": sl,
                "take_profit": tp,
                "position_size": quantity,
                "signal": 1 if sig.side == "BUY" else -1,
                "risk_reward": sig.risk_reward_ratio,
                "setup_type": sig.strategy_name
            }
            try:
                executed = await runner._execute_trade(
                    db,
                    bot,
                    signal_row,
                    sig.symbol,
                    bot.timeframe,
                    mode,
                    exchange,
                    market_type,
                    s,
                    execute_type=execute_type,
                    opened_at_override=None,
                )
            except Exception as exec_err:
                await db.rollback()
                logger.error(f"[Worker Queue] Execution failed for signal {sig.id}: {exec_err}", exc_info=True)
                executed = False

            sig_after = await db.get(PendingSignal, sig.id)
            if not sig_after:
                continue
            if executed:
                res_trade = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.bot_id == bot.id,
                            Trade.symbol == sig.symbol,
                            Trade.market_type == market_type,
                            Trade.mode == mode,
                            Trade.side == sig.side,
                            Trade.opened_at >= sig.created_at,
                            Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING"]),
                        )
                    ).order_by(Trade.opened_at.desc())
                )
                trade = res_trade.scalars().first()
                if trade and getattr(fill_decision, "simulated_closed", False):
                    # Close trade historically!
                    await close_paper_trade_historically(
                        db,
                        trade,
                        fill_decision.close_decision,
                        fill_decision.close_ts
                    )
                expected_qty = float(sig.quantity or 0.0)
                filled_qty = float((trade.filled_quantity if trade else 0.0) or (trade.quantity if trade else 0.0) or 0.0)
                fully_filled = expected_qty <= 0.0 or filled_qty >= (expected_qty * 0.99)
                sig_after.status = "EXECUTED" if trade and trade.status in ("OPEN", "WIN", "LOSS") and fully_filled else "EXECUTING"
                await db.commit()
                # Bug 3 fix: Mark this symbol as filled in this cycle
                filled_symbols_this_cycle.add(f"{bot.id}:{mode}:{market_type}:{sig.symbol}:{sig.side}")
            else:
                sig_after.status = "CANCELLED"
                await db.commit()
            
    except Exception as e:
        try:
            await db.rollback()
        except Exception:
            pass
        logger.error(f"[Worker Queue] Queue processing loop failed: {e}", exc_info=True)


async def process_active_paper_trades(db, exchange_manager) -> None:
    """
    Background Paper Trade Monitor:
    - Automatically checks all OPEN paper trades (even if parent bot is stopped/deleted).
    - Fetches the latest LIVE PRICE (tick) for each active symbol.
    - Triggers Take Profit (TP) or Stop Loss (SL) exits using POINT-IN-TIME price check.
    - IMPORTANT: Does NOT use 4H/HTF candle high/low ranges for exit detection.
      Using candle ranges causes trades to close within seconds of opening because the
      wide candle range (covering hours of movement) immediately engulfs TP/SL levels.
      Point-in-time price sampling (every 5 seconds) is the correct approach here.
    - Updates user balances and triggers real-time notifications.
    """
    from datetime import datetime, timezone
    from sqlalchemy import select, and_
    from app.database.models import Trade, UserEnvironmentBalance
    from app.core.notifications import notify_trade_closed
    
    try:
        result_open = await db.execute(
            select(Trade).where(
                and_(
                    Trade.status.in_(["OPEN", "PENDING_ENTRY"]),
                    Trade.mode == "paper"
                )
            )
        )
        open_trades = result_open.scalars().all()
        if not open_trades:
            return
            
        # Group trade IDs by symbol to minimise price fetch calls.
        # NOTE: We group by (symbol, exchange, market_type) only — timeframe is NOT
        # needed because we only fetch the live spot price, not OHLCV candles.
        by_symbol = {}
        for t in open_trades:
            key = (t.symbol, t.exchange or "binance", t.market_type or "futures")
            by_symbol.setdefault(key, {"trade_ids": [], "timeframe": t.timeframe or "1h"})
            by_symbol[key]["trade_ids"].append(t.id)

        async def fetch_trade_data(key_val):
            symbol, exchange, market_type = key_val
            try:
                from app.database.redis_client import get_realtime_price
                cached_price = await get_realtime_price(exchange, symbol, market_type)
                if cached_price is not None and cached_price > 0:
                    return key_val, cached_price

                loop = asyncio.get_event_loop()
                # Fetch ONLY the current live price — no OHLCV candles needed.
                # We deliberately avoid using candle high/low so that trades are
                # only exited when the CURRENT price actually reaches TP or SL.
                current_price = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_price(exchange, symbol, market_type)
                )
                return key_val, current_price
            except Exception as e:
                logger.debug(f"[Worker Paper Monitor] Failed to fetch price for {symbol}: {e}")
                return key_val, 0.0

        # Release transaction lock before slow network calls
        await db.rollback()

        # Fetch live price for all unique symbol groups in parallel
        fetch_tasks = [fetch_trade_data(k) for k in by_symbol.keys()]
        fetch_results = await asyncio.gather(*fetch_tasks)
        fetched_data = {r[0]: r[1] for r in fetch_results}
            
        for (symbol, exchange, market_type), data in by_symbol.items():
            trade_ids = data["trade_ids"]
            key_val = (symbol, exchange, market_type)
            current_price = fetched_data.get(key_val, 0.0)
                
            if current_price <= 0.0:
                continue

            # Use current_price for BOTH high and low — point-in-time price check.
            # This is the correct approach for live trade monitoring: we sample the
            # price every 5 seconds and check if it has REACHED TP or SL at this instant.
            # Using the 4H candle's actual high/low would cause immediate false exits
            # because the candle range (covering 4 hours) was set before the trade opened.
            candle_high = current_price
            candle_low = current_price
                
            for trade_id in trade_ids:
                trade = await db.get(Trade, trade_id)
                if not trade or trade.status not in ("OPEN", "PENDING_ENTRY"):
                    continue

                if float(trade.take_profit or 0.0) <= 0.0:
                    old_tp = trade.take_profit
                    clamped_tp = max(0.00000001, float(trade.entry_price or 0.0) * 0.05)
                    trade.take_profit = clamped_tp
                    trade.notes = (str(trade.notes or "") + f" Auto-clamped TP from {old_tp} to {clamped_tp}").strip()
                    await db.commit()
                    logger.warning(
                        f"[Worker Paper Monitor] Clamped non-positive Take Profit for trade {trade.id} "
                        f"({trade.symbol}) from {old_tp} to {clamped_tp}"
                    )
                    
                # Check if we are still within the same candle bar as trade creation for backtest parity
                tf_str = trade.timeframe or "4h"
                tf_lower = tf_str.lower().strip()
                if tf_lower.endswith("m"):
                    minutes = int(tf_lower[:-1])
                elif tf_lower.endswith("h"):
                    minutes = int(tf_lower[:-1]) * 60
                elif tf_lower.endswith("d"):
                    minutes = int(tf_lower[:-1]) * 1440
                else:
                    minutes = 240
                
                from datetime import timedelta
                created_dt = trade.opened_at or datetime.now(timezone.utc).replace(tzinfo=None)
                is_same_candle = (datetime.now(timezone.utc).replace(tzinfo=None) - created_dt) < timedelta(minutes=minutes)

                if trade.status == "PENDING_ENTRY":
                    entry = float(trade.entry_price)
                    tp = float(trade.take_profit)
                    sl = float(trade.stop_loss)
                    is_long = trade.direction == "LONG"
                    
                    # 1. Same-Candle SL Check (Cancel setup, no loss recorded)
                    same_candle_sl = False
                    if sl > 0.0:
                        if is_long and current_price <= sl:
                            same_candle_sl = True
                        elif not is_long and current_price >= sl:
                            same_candle_sl = True
                    if same_candle_sl:
                        trade.status = "CANCELLED"
                        trade.notes = (str(trade.notes or "") + " Cancelled: Same-candle SL touched.").strip()
                        await db.commit()
                        logger.info(f"[Worker Paper Monitor] Paper trade {trade.id} ({trade.symbol}) cancelled: same-candle SL hit.")
                        continue

                    # 2. Same-Candle TP Check (Cancel setup / mitigated)
                    same_candle_tp = False
                    if tp > 0.0:
                        if is_long and current_price >= tp:
                            same_candle_tp = True
                        elif not is_long and current_price <= tp:
                            same_candle_tp = True
                    if same_candle_tp:
                        trade.status = "CANCELLED"
                        trade.notes = (str(trade.notes or "") + " Cancelled: Target touched on entry candle.").strip()
                        await db.commit()
                        logger.info(f"[Worker Paper Monitor] Paper trade {trade.id} ({trade.symbol}) cancelled: target touched on entry candle.")
                        continue
                        
                    # 3. Check if entry is triggered
                    triggered = False
                    if is_long and current_price <= entry:
                        triggered = True
                    elif not is_long and current_price >= entry:
                        triggered = True
                        
                    if triggered:
                        trade.status = "OPEN"
                        trade.filled_quantity = trade.quantity
                        trade.opened_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        trade.notes = (str(trade.notes or "") + " Paper limit entry filled.").strip()
                        
                        # Deduct balance for Spot entry
                        if (trade.market_type or "futures") == "spot" and trade.user_id:
                            res_bal = await db.execute(
                                select(UserEnvironmentBalance).where(
                                    and_(
                                        UserEnvironmentBalance.user_id == trade.user_id,
                                        UserEnvironmentBalance.mode == "paper",
                                        UserEnvironmentBalance.market_type == "spot"
                                    )
                                )
                            )
                            bal_row = res_bal.scalar_one_or_none()
                            if bal_row:
                                bal_row.balance = max(0.0, float(bal_row.balance) - (float(trade.quantity) * float(trade.entry_price)))
                        
                        await db.commit()
                        logger.info(f"[Worker Paper Monitor] Paper trade {trade.id} ({trade.symbol}) limit entry filled at {entry}")
                        
                        # Notify user
                        try:
                            from app.core.notifications import send_notification
                            await send_notification(
                                trade.user_id, "INFO",
                                f"Paper trade #{trade.id} ({trade.symbol}) limit entry filled at {trade.entry_price:.5f}"
                            )
                        except Exception:
                            pass
                    continue
                
                # Exits are evaluated starting from the next candle bar (backtest parity).
                # However, if the price touches SL or TP on the entry candle itself (while trade is OPEN),
                # we must cancel/discard the trade setup entirely to match backtest same-candle invalidation.
                if is_same_candle:
                    sl = float(trade.stop_loss)
                    tp = float(trade.take_profit)
                    is_long = trade.direction == "LONG"
                    same_candle_sl = False
                    same_candle_tp = False

                    if sl > 0.0:
                        if is_long and current_price <= sl:
                            same_candle_sl = True
                        elif not is_long and current_price >= sl:
                            same_candle_sl = True

                    if tp > 0.0:
                        if is_long and current_price >= tp:
                            same_candle_tp = True
                        elif not is_long and current_price <= tp:
                            same_candle_tp = True

                    if same_candle_sl or same_candle_tp:
                        trade.status = "CANCELLED"
                        trade.notes = (str(trade.notes or "") + f" Cancelled: Same-candle {'SL' if same_candle_sl else 'TP'} touched after fill.").strip()
                        
                        # Re-credit balance if Spot entry was deducted
                        if (trade.market_type or "futures") == "spot" and trade.user_id:
                            res_bal = await db.execute(
                                select(UserEnvironmentBalance).where(
                                    and_(
                                        UserEnvironmentBalance.user_id == trade.user_id,
                                        UserEnvironmentBalance.mode == "paper",
                                        UserEnvironmentBalance.market_type == "spot"
                                    )
                                )
                            )
                            bal_row = res_bal.scalar_one_or_none()
                            if bal_row:
                                bal_row.balance = float(bal_row.balance) + (float(trade.quantity) * float(trade.entry_price))

                        await db.commit()
                        logger.info(f"[Worker Paper Monitor] Paper trade {trade.id} ({trade.symbol}) cancelled due to same-candle {'SL' if same_candle_sl else 'TP'} hit after entry.")
                    continue

                hit_sl = False
                hit_tp = False
                exit_reason = None
                
                sl = float(trade.stop_loss)
                tp = float(trade.take_profit)
                entry = float(trade.entry_price)
                exit_price = current_price
                try:
                    from app.database.models import BotConfig as _BotConfig
                    _bot_row = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
                    _s = (_bot_row.strategy_settings or {}) if _bot_row else {}
                    _update_open_trade_unrealized_pnl(trade, current_price, float(_s.get("taker_fee", 0.001)))
                except Exception:
                    _update_open_trade_unrealized_pnl(trade, current_price)
                
                # Check 8-day stagnant trade logic
                now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
                opened_at = trade.opened_at or now_utc
                elapsed_days = (now_utc - opened_at).total_seconds() / (24.0 * 3600.0)
                is_stagnant_breakeven = "sl_moved_to_be" in str(trade.notes or "")

                if elapsed_days >= 8.0 and not is_stagnant_breakeven:
                    from app.core.trade_exit_helper import check_stagnant_trade
                    stagnant_action = check_stagnant_trade(
                        direction=trade.direction,
                        entry=entry,
                        current_price=current_price,
                        elapsed_days=elapsed_days,
                        is_stagnant_breakeven=is_stagnant_breakeven,
                    )
                    if stagnant_action == "TS":
                        exit_reason = "TS"
                        exit_price = current_price
                    elif stagnant_action == "BE":
                        trade.stop_loss = entry
                        trade.notes = "sl_moved_to_be"
                        await db.commit()
                        logger.info(f"[Worker Paper Monitor] 8-day stagnant profit trade {trade.id} stop_loss moved to entry ({entry})")
                        sl = entry
                        is_stagnant_breakeven = True

                # Check for Scenario D/E Partial Close (50% exit at half-target)
                # Uses shared trade_exit_helper.compute_partial_exit() for consistency
                # with the live engine's partial exit logic.
                p_exits = (trade.strategy_snapshot or {}).get("partial_exits", [])
                if not p_exits and trade.risk_reward_ratio >= 15.0 and exit_reason != "TS":
                    from app.core.trade_exit_helper import compute_partial_exit, resolve_taker_fee
                    from app.database.models import BotConfig as _BotConfig
                    _bot_row = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
                    _taker_fee = resolve_taker_fee((_bot_row.strategy_settings or {}) if _bot_row else {})

                    partial_result = compute_partial_exit(
                        direction=trade.direction,
                        entry=entry,
                        stop_loss=float(trade.stop_loss),
                        current_price=current_price,
                        quantity=float(trade.quantity),
                        risk_reward_ratio=float(trade.risk_reward_ratio),
                        taker_fee=_taker_fee,
                        partial_exits_so_far=p_exits,
                    )

                    if partial_result.should_partial:
                        partial_qty   = partial_result.partial_qty
                        partial_level = partial_result.partial_price
                        raw_pnl_partial  = partial_result.raw_pnl
                        fee_partial      = partial_result.fee
                        net_pnl_partial  = partial_result.net_pnl

                        if trade.user_id:
                            res_bal = await db.execute(
                                select(UserEnvironmentBalance).where(
                                    and_(
                                        UserEnvironmentBalance.user_id == trade.user_id,
                                        UserEnvironmentBalance.mode == "paper",
                                        UserEnvironmentBalance.market_type == trade.market_type
                                    )
                                )
                            )
                            bal_row = res_bal.scalar_one_or_none()
                            if bal_row:
                                if (trade.market_type or "futures") == "spot":
                                    bal_row.balance = float(bal_row.balance) + (entry * partial_qty) + raw_pnl_partial - fee_partial
                                else:
                                    bal_row.balance = float(bal_row.balance) + net_pnl_partial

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

                        trade.quantity = float(trade.quantity) - partial_qty
                        await db.commit()
                        logger.info(
                            "[Worker] PARTIAL_EXIT | id=%s | symbol=%s | market=%s | mode=paper "
                            "| direction=%s | exit_price=%.6f | partial_rr=%.1f | qty=%.6f | net_pnl=%.4f",
                            trade.id, trade.symbol, trade.market_type or "futures",
                            trade.direction, partial_level, partial_result.half_rr_threshold,
                            partial_qty, net_pnl_partial,
                        )

                        # Notify user
                        from app.core.notifications import send_notification
                        await send_notification(
                            trade.user_id, "INFO",
                            f"Trade {trade.id} ({trade.symbol}) hit partial profit target at {partial_level:.5f}. 50% booked. Remaining: {trade.quantity:.5f}"
                        )

                if exit_reason != "TS":
                    exit_decision = decide_exit(
                        Candle(current_price, candle_high, candle_low, current_price),
                        sl,
                        tp,
                        "long" if trade.direction == "LONG" else "short",
                    )
                    if exit_decision.should_close:
                        exit_reason = exit_decision.reason
                        exit_price = float(exit_decision.exit_price)
                        if exit_reason == "SL" and is_stagnant_breakeven:
                            exit_reason = "BE"
                        hit_sl = exit_reason in ("SL", "BE")
                        hit_tp = exit_reason == "TP"
                        
                should_exit = hit_sl or hit_tp or (exit_reason == "TS")
                if should_exit:
                    from app.core.trade_exit_helper import compute_trade_close_pnl, resolve_taker_fee
                    from app.database.models import BotConfig as _BotConfig
                    _bot_row2 = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
                    _taker_fee2 = resolve_taker_fee((_bot_row2.strategy_settings or {}) if _bot_row2 else {})

                    snap = trade.strategy_snapshot or {}
                    p_exits = snap.get("partial_exits", [])
                    qty = float(trade.quantity or 0.0)

                    close_result = compute_trade_close_pnl(
                        direction=trade.direction,
                        entry=entry,
                        exit_price=exit_price,
                        quantity=qty,
                        stop_loss=sl,
                        taker_fee=_taker_fee2,
                        partial_exits=p_exits,
                    )
                    raw_pnl  = close_result.raw_pnl
                    fee      = close_result.fee
                    net_pnl  = close_result.net_pnl
                    actual_rr = close_result.actual_rr

                    # Remaining-leg values for balance adjustment
                    remaining_pnl = (exit_price - entry) * qty if trade.direction == "LONG" else (entry - exit_price) * qty
                    remaining_fee = entry * qty * _taker_fee2 * 2

                    trade.exit_price  = exit_price
                    trade.status      = close_result.status
                    trade.exit_reason = exit_reason
                    trade.pnl         = round(raw_pnl, 4)
                    trade.pnl_pct     = round(close_result.pnl_pct, 4)
                    trade.fee_paid    = round(fee, 6)
                    trade.net_pnl     = round(net_pnl, 4)
                    trade.actual_rr   = actual_rr
                    trade.closed_at   = datetime.now(timezone.utc).replace(tzinfo=None)
                    trade.mark_price  = exit_price

                    if trade.user_id:
                        res_bal = await db.execute(
                            select(UserEnvironmentBalance).where(
                                and_(
                                    UserEnvironmentBalance.user_id == trade.user_id,
                                    UserEnvironmentBalance.mode == "paper",
                                    UserEnvironmentBalance.market_type == trade.market_type
                                )
                            )
                        )
                        bal_row = res_bal.scalar_one_or_none()
                        if bal_row:
                            remaining_net_pnl = remaining_pnl - remaining_fee
                            if (trade.market_type or "futures") == "spot":
                                bal_row.balance = float(bal_row.balance) + (entry * qty) + remaining_pnl - remaining_fee
                            else:
                                bal_row.balance = float(bal_row.balance) + remaining_net_pnl

                    await db.commit()
                    logger.info(
                        "[Worker] TRADE_CLOSED | id=%s | symbol=%s | market=%s | mode=paper "
                        "| direction=%s | exit_reason=%s | entry=%.6f | exit=%.6f "
                        "| raw_pnl=%.4f | fee=%.6f | net_pnl=%.4f | actual_rr=%.2f",
                        trade.id, trade.symbol, trade.market_type or "futures",
                        trade.direction, exit_reason, entry, exit_price,
                        raw_pnl, fee, net_pnl, actual_rr,
                    )
                    await notify_trade_closed(trade.user_id, trade, exit_reason, net_pnl)

        await db.commit()

    except Exception as e:
        try:
            await db.rollback()
        except Exception:
            pass
        logger.error(f"[Worker Paper Monitor] Background position tracking failed: {e}", exc_info=True)


_last_reconciled = 0.0


async def process_position_reconciliation(db, exchange_manager) -> None:
    global _last_reconciled
    import time
    from datetime import datetime, timezone, timedelta
    from sqlalchemy import select, and_, delete
    from app.database.models import Trade, BotConfig, OrphanExchangePosition
    from app.core.exchange_manager import clean_symbol_key
    from app.core.notifications import notify_trade_opened, notify_trade_closed, send_notification
    from app.api.v1.dashboard import _invalidate_dashboard_cache

    now = time.time()
    if now - _last_reconciled < 30.0:
        return
    _last_reconciled = now

    logger.info("[Worker Reconciliation] Starting position reconciliation check...")

    try:
        result_bots = await db.execute(
            select(BotConfig).where(
                and_(
                    BotConfig.active == True,
                    BotConfig.mode.in_(["testnet", "live"])
                )
            )
        )
        active_bots = result_bots.scalars().all()
        
        credentials_groups = {}
        for bot in active_bots:
            key = (bot.user_id, bot.exchange, bot.mode, bot.market_type or "futures")
            credentials_groups.setdefault(key, []).append(bot)

        for (user_id, exchange, mode, market_type), bots in credentials_groups.items():
            if market_type not in ("futures", "spot"):
                continue
            profile_id = f"u_{user_id}" if user_id else "default"
            conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"
            
            is_ready = (
                exchange_manager.is_connected(conn_key)
                and exchange_manager.get_connection_mode(conn_key) == mode
            )
            if not is_ready:
                from app.core.credentials import get_credentials
                api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
                if not api_key or not secret:
                    logger.debug(f"[Worker Reconciliation] No credentials for {profile_id} {exchange} ({mode}), skipping.")
                    continue
                success, _ = exchange_manager.connect(
                    conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                    is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type, validate=False
                )
                if not success:
                    logger.warning(f"[Worker Reconciliation] Failed to connect to {exchange} for {profile_id}.")
                    continue

            result_trades = await db.execute(
                select(Trade).where(
                    and_(
                        Trade.user_id == user_id,
                        Trade.exchange == exchange,
                        Trade.mode == mode,
                        Trade.market_type == market_type,
                        Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING"])
                    )
                )
            )
            db_trades = result_trades.scalars().all()

            exchange_positions = {}
            loop = asyncio.get_event_loop()
            if market_type == "spot":
                try:
                    bal_res = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_balance(conn_key, "spot")
                    )
                    total_balances = bal_res.get("total", {})
                    
                    reconcile_symbols = set()
                    for bot in bots:
                        bs = bot.strategy_settings or {}
                        if bs.get("deploy_mode") == "single_multi" and "pairs" in bs:
                            for p in bs["pairs"]:
                                if p.get("symbol"):
                                    reconcile_symbols.add(p["symbol"])
                        elif bot.symbol:
                            reconcile_symbols.add(bot.symbol)
                    for t in db_trades:
                        reconcile_symbols.add(t.symbol)

                    for sym in reconcile_symbols:
                        sym_cleaned = clean_symbol_key(sym)
                        base_asset = None
                        for quote in ("USDT", "USDC", "BTC", "ETH", "BNB", "USD"):
                            if sym_cleaned.endswith(quote):
                                base_asset = sym_cleaned[:-len(quote)]
                                break
                        if not base_asset:
                            continue
                        
                        asset_bal = float(total_balances.get(base_asset, 0.0))
                        if asset_bal > 1e-6:
                            current_price = 0.0
                            try:
                                current_price = await loop.run_in_executor(
                                    None, lambda: exchange_manager.fetch_price(conn_key, sym, "spot")
                                )
                            except Exception:
                                pass
                            
                            # Dust filter: ignore balances worth less than $1.00 USD to prevent database trade corruption
                            if asset_bal * current_price > 1.0:
                                exchange_positions[(sym_cleaned, "LONG")] = {
                                    "size": asset_bal,
                                    "entry_price": current_price,
                                    "leverage": 1.0,
                                    "raw": {"symbol": sym, "side": "LONG", "contracts": asset_bal}
                                }
                except Exception as e:
                    logger.warning(f"[Worker Reconciliation] Failed to fetch spot balance for {exchange} ({mode}): {e}")
                    continue
            else:
                raw_positions = []
                try:
                    raw_positions = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_positions(conn_key)
                    )
                except Exception as e:
                    logger.warning(f"[Worker Reconciliation] Failed to fetch positions for {exchange} ({mode}): {e}")
                    continue

                for p in raw_positions:
                    contracts = float(p.get("contracts") or p.get("size") or p.get("positionAmt") or 0.0)
                    if contracts != 0.0:
                        symbol_cleaned = clean_symbol_key(p.get("symbol") or "")
                        side = (p.get("side") or "").upper()
                        if not side:
                            side = "LONG" if contracts > 0 else "SHORT"
                        exchange_positions[(symbol_cleaned, side)] = {
                            "size": abs(contracts),
                            "entry_price": float(p.get("entryPrice") or p.get("entry_price") or 0.0),
                            "leverage": float(p.get("leverage") or 1.0),
                            "raw": p
                        }

            matched_exchange_keys = set()

            for trade in db_trades:
                symbol_cleaned = clean_symbol_key(trade.symbol)
                side = "LONG" if trade.direction == "LONG" or trade.side == "BUY" else "SHORT"
                key = (symbol_cleaned, side)

                mark_price = float(trade.entry_price)
                try:
                    mark_price = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_price(conn_key, trade.symbol, market_type)
                    )
                except Exception:
                    pass

                if trade.status == "OPEN":
                    if key in exchange_positions:
                        pos_info = exchange_positions[key]
                        matched_exchange_keys.add(key)
                        
                        trade.reconciliation_status = "MATCHED"
                        trade.reconciliation_error_count = 0
                        trade.reconciled_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        try:
                            from app.database.models import BotConfig as _BotConfig
                            _bot_row = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
                            _s = (_bot_row.strategy_settings or {}) if _bot_row else {}
                            _update_open_trade_unrealized_pnl(trade, mark_price, float(_s.get("taker_fee", 0.001)))
                        except Exception:
                            _update_open_trade_unrealized_pnl(trade, mark_price)
                        
                        matching_db_trades = [
                            t for t in db_trades
                            if clean_symbol_key(t.symbol) == symbol_cleaned
                            and ("LONG" if t.direction == "LONG" or t.side == "BUY" else "SHORT") == side
                            and t.status == "OPEN"
                        ]
                        
                        skip_size_correction = False
                        if len(matching_db_trades) > 1:
                            total_db_qty = sum(float(t.quantity or 0.0) for t in matching_db_trades)
                            if abs(total_db_qty - pos_info["size"]) <= 1e-5:
                                skip_size_correction = True
                            else:
                                logger.warning(
                                    f"[Worker Reconciliation] Size drift detected on multi-position symbol {trade.symbol}: "
                                    f"DB Total={total_db_qty}, Exchange={pos_info['size']}. Size correction skipped to prevent corruption."
                                )
                                skip_size_correction = True

                        if not skip_size_correction and abs(float(trade.quantity) - pos_info["size"]) > 1e-5:
                            old_qty = float(trade.quantity or 0.0)
                            new_qty = float(pos_info["size"])
                            trade.quantity = new_qty
                            trade.filled_quantity = new_qty
                            trade.entry_price = float(pos_info["entry_price"] or trade.entry_price)
                            trade.leverage = float(pos_info["leverage"] or trade.leverage or 1.0)
                            trade.risk_amount_usd = abs(float(trade.entry_price) - float(trade.stop_loss)) * new_qty
                            trade.reconciliation_status = "MATCHED"
                            trade.drift_reason = f"Size drift corrected by reconciliation: DB={old_qty}, Exchange={new_qty}"
                            trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                            trade.manual_action_detected = True
                            trade.manual_action_details = {
                                "type": "size_drift",
                                "old_quantity": old_qty,
                                "new_quantity": new_qty,
                            }
                            logger.warning(
                                f"[Worker Reconciliation] Size mismatch resolved for trade {trade.id} "
                                f"({trade.symbol}): DB={old_qty}, Exchange={new_qty}"
                            )
                    else:
                        trade.reconciliation_error_count += 1
                        trade.reconciled_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        
                        if trade.reconciliation_error_count >= 3:
                            exit_reason = "MANUAL_EXCHANGE"
                            exit_price = mark_price
                            
                            try:
                                ex_obj = exchange_manager.get_exchange(conn_key)
                                if ex_obj and ex_obj.has.get("fetchClosedOrders"):
                                    from app.core.exchange_manager import _normalize_symbol
                                    ccxt_symbol = _normalize_symbol(trade.symbol, market_type)
                                    closed_orders = await loop.run_in_executor(
                                        None, lambda: ex_obj.fetch_closed_orders(ccxt_symbol, limit=10)
                                    )
                                    for o in closed_orders:
                                        o_status = o.get("status")
                                        o_type = str(o.get("type", "")).lower()
                                        o_side = str(o.get("side", "")).lower()
                                        close_side = "sell" if trade.direction == "LONG" else "buy"
                                        
                                        if o_status == "closed" and o_side == close_side:
                                            price = float(o.get("average") or o.get("price") or exit_price)
                                            is_tp = "take_profit" in o_type or "tp" in o_type or "takeProfit" in str(o.get("info"))
                                            is_sl = "stop" in o_type or "sl" in o_type or "stopLoss" in str(o.get("info"))
                                            
                                            if is_tp or abs(price - float(trade.take_profit)) < (trade.take_profit * 0.005):
                                                exit_reason = "TP"
                                                exit_price = price
                                                break
                                            elif is_sl or abs(price - float(trade.stop_loss)) < (trade.stop_loss * 0.005):
                                                exit_reason = "SL"
                                                exit_price = price
                                                break
                            except Exception as o_err:
                                logger.debug(f"[Worker Reconciliation] Closed orders fetch failed: {o_err}")

                            qty = float(trade.quantity)
                            entry = float(trade.entry_price)
                            if trade.direction == "LONG":
                                raw_pnl = (exit_price - entry) * qty
                            else:
                                raw_pnl = (entry - exit_price) * qty
                                
                            _s = bots[0].strategy_settings or {} if bots else {}
                            _taker_fee = float(_s.get("taker_fee", 0.001))
                            fee = entry * qty * _taker_fee * 2
                            net_pnl = raw_pnl - fee
                            sl_dist = abs(entry - float(trade.stop_loss))
                            risk_amount_val = sl_dist * qty
                            actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0

                            trade.status = "WIN" if raw_pnl > 0 else "LOSS"
                            trade.exit_price = exit_price
                            trade.exit_reason = exit_reason
                            trade.pnl = round(raw_pnl, 4)
                            trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
                            trade.fee_paid = round(fee, 6)
                            trade.net_pnl = round(net_pnl, 4)
                            trade.actual_rr = actual_rr
                            trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                            trade.mark_price = exit_price

                            # Cancel any remaining TP/SL orders on the exchange
                            for ord_id in [trade.exchange_tp_order_id, trade.exchange_sl_order_id]:
                                if ord_id:
                                    try:
                                        await loop.run_in_executor(
                                            None, lambda: exchange_manager.cancel_order(conn_key, ord_id, trade.symbol)
                                        )
                                    except Exception as ce:
                                        logger.debug(f"[Worker Reconciliation] Failed to cancel hanging protection order {ord_id}: {ce}")

                            from app.database.models import UserEnvironmentBalance
                            res_bal = await db.execute(
                                select(UserEnvironmentBalance).where(
                                    and_(
                                        UserEnvironmentBalance.user_id == user_id,
                                        UserEnvironmentBalance.mode == mode,
                                        UserEnvironmentBalance.market_type == market_type
                                    )
                                )
                            )
                            bal_row = res_bal.scalar_one_or_none()
                            if bal_row:
                                released_principal = (float(trade.entry_price or 0.0) * float(trade.quantity or 0.0)) if market_type == "spot" and mode == "paper" else 0.0
                                bal_row.balance = float(bal_row.balance) + net_pnl + released_principal

                            await db.commit()
                            logger.info(f"[Worker Reconciliation] Safe auto-closed orphaned trade {trade.id} ({trade.symbol}). Reason: {exit_reason} at {exit_price}")
                            await notify_trade_closed(user_id, trade, exit_reason, net_pnl)
                            await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                        else:
                            trade.reconciliation_status = "MISMATCHED"
                            await db.commit()

                elif trade.status in ("PENDING_ENTRY", "PLACING"):
                    if key in exchange_positions:
                        pos_info = exchange_positions[key]
                        matched_exchange_keys.add(key)
                        expected_qty = float(trade.quantity or 0.0)
                        filled_qty = float(pos_info["size"] or 0.0)

                        if expected_qty > 0.0 and filled_qty < (expected_qty * 0.99):
                            trade.filled_quantity = filled_qty
                            trade.reconciliation_status = "PARTIAL_FILL"
                            trade.reconciliation_error_count = 0
                            trade.reconciled_at = datetime.now(timezone.utc).replace(tzinfo=None)
                            await db.commit()
                            logger.info(
                                f"[Worker Reconciliation] Trade {trade.id} ({trade.symbol}) partially filled "
                                f"on exchange: {filled_qty}/{expected_qty}. Keeping PENDING_ENTRY."
                            )
                            continue

                        trade.status = "OPEN"
                        trade.entry_price = pos_info["entry_price"]
                        trade.quantity = filled_qty
                        trade.filled_quantity = filled_qty
                        trade.reconciliation_status = "MATCHED"
                        trade.reconciliation_error_count = 0
                        trade.reconciled_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        trade.opened_at = datetime.now(timezone.utc).replace(tzinfo=None)

                        await db.commit()
                        logger.info(f"[Worker Reconciliation] Trade {trade.id} ({trade.symbol}) filled on exchange. Status changed to OPEN.")
                        await notify_trade_opened(user_id, trade)
                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                    else:
                        if trade.order_id or trade.client_order_id:
                            try:
                                ex_obj = exchange_manager.get_exchange(conn_key)
                                if ex_obj and ex_obj.has.get("fetchOrder"):
                                    from app.core.exchange_manager import _normalize_symbol
                                    ccxt_symbol = _normalize_symbol(trade.symbol, market_type)
                                    o_id = trade.order_id or trade.client_order_id
                                    
                                    order_info = await loop.run_in_executor(
                                        None, lambda: ex_obj.fetch_order(o_id, ccxt_symbol)
                                    )
                                    o_status = order_info.get("status")
                                    if o_status in ("canceled", "cancelled", "expired", "rejected"):
                                        trade.status = "CANCELLED"
                                        trade.exit_reason = _EXIT_REASON_EXCHANGE_CANCEL
                                        trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                        await db.commit()
                                        logger.info(f"[Worker Reconciliation] Pending trade {trade.id} ({trade.symbol}) cancelled on exchange.")
                                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                            except Exception as order_err:
                                logger.debug(f"[Worker Reconciliation] Fetch order status failed for trade {trade.id}: {order_err}")

            async def _find_closed_trade_for_leftover(symbol_cleaned: str, side: str, pos_info: dict):
                cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=48)
                direction = side
                result_closed = await db.execute(
                    select(Trade).where(
                        and_(
                            Trade.user_id == user_id,
                            Trade.exchange == exchange,
                            Trade.mode == mode,
                            Trade.market_type == market_type,
                            Trade.symbol == symbol_cleaned,
                            Trade.direction == direction,
                            Trade.status.in_(["WIN", "LOSS", "CANCELLED"]),
                            Trade.closed_at.is_not(None),
                            Trade.closed_at >= cutoff,
                        )
                    ).order_by(Trade.closed_at.desc())
                )
                pos_size = float(pos_info.get("size") or 0.0)
                pos_entry = float(pos_info.get("entry_price") or 0.0)
                for closed_trade in result_closed.scalars().all():
                    trade_qty = abs(float(closed_trade.quantity or 0.0))
                    trade_entry = float(closed_trade.entry_price or 0.0)
                    if trade_qty <= 0.0 or pos_size <= 0.0:
                        continue
                    size_matches = pos_size <= max(trade_qty * 1.01, trade_qty + 1e-8)
                    entry_tol = max(abs(trade_entry) * 0.002, 1e-8)
                    entry_matches = (
                        pos_entry <= 0.0
                        or trade_entry <= 0.0
                        or abs(pos_entry - trade_entry) <= entry_tol
                    )
                    if size_matches and entry_matches:
                        return closed_trade
                return None

            async def _close_leftover_position(symbol_cleaned: str, side: str, pos_info: dict, matched_trade: Trade) -> bool:
                close_side = "SELL" if side == "LONG" else "BUY"
                close_params = {"positionSide": side} if exchange == "binance" else {"reduceOnly": True}
                close_qty = float(pos_info.get("size") or 0.0)
                if close_qty <= 0.0:
                    return True
                try:
                    chunks = await _place_market_close_with_adaptive_chunks(
                        loop,
                        exchange_manager,
                        conn_key,
                        symbol_cleaned,
                        close_side,
                        close_qty,
                        close_params,
                        market_type,
                        int(float(pos_info.get("leverage") or matched_trade.leverage or 1)),
                        "cross",
                    )
                    matched_trade.reconciliation_status = "MATCHED"
                    matched_trade.manual_action_detected = True
                    cleanup_note = (
                        f"Exchange leftover auto-closed by reconciliation: "
                        f"{side} {close_qty} {symbol_cleaned} in {len(chunks)} order(s)."
                    )
                    if matched_trade.notes:
                        if cleanup_note not in matched_trade.notes:
                            matched_trade.notes = f"{matched_trade.notes}\n{cleanup_note}"
                    else:
                        matched_trade.notes = cleanup_note
                    matched_trade.drift_reason = cleanup_note[:256]
                    matched_trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    await db.commit()
                    logger.warning(
                        f"[Worker Reconciliation] Auto-closed leftover exchange position for closed trade "
                        f"{matched_trade.id} ({symbol_cleaned}): {side} {close_qty} in {len(chunks)} order(s)."
                    )
                    await send_notification(
                        user_id,
                        "LEFTOVER_POSITION_CLOSED",
                        f"Closed leftover {mode} exchange position after DB trade {matched_trade.id}: "
                        f"{side} {close_qty} of {symbol_cleaned}."
                    )
                    await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                    return True
                except Exception as close_err:
                    logger.critical(
                        f"[Worker Reconciliation] Failed to close leftover exchange position for closed trade "
                        f"{matched_trade.id} ({symbol_cleaned}): {close_err}",
                        exc_info=True,
                    )
                    matched_trade.reconciliation_status = "MISMATCHED"
                    matched_trade.manual_action_detected = True
                    matched_trade.drift_reason = f"Leftover close failed: {str(close_err)[:220]}"
                    await db.commit()
                    await send_notification(
                        user_id,
                        "LEFTOVER_POSITION_CLOSE_FAILED",
                        f"CRITICAL: Could not close leftover {mode} exchange position for {symbol_cleaned}. "
                        f"Dashboard action required."
                    )
                    return False

            for key, pos_info in exchange_positions.items():
                if key not in matched_exchange_keys:
                    symbol_cleaned, side = key

                    matched_closed_trade = await _find_closed_trade_for_leftover(symbol_cleaned, side, pos_info)
                    if matched_closed_trade:
                        if await _close_leftover_position(symbol_cleaned, side, pos_info, matched_closed_trade):
                            res_existing_orphan = await db.execute(
                                select(OrphanExchangePosition).where(
                                    and_(
                                        OrphanExchangePosition.user_id == user_id,
                                        OrphanExchangePosition.exchange == exchange,
                                        OrphanExchangePosition.symbol == symbol_cleaned,
                                        OrphanExchangePosition.side == side,
                                        OrphanExchangePosition.mode == mode,
                                    )
                                )
                            )
                            stale_orphan = res_existing_orphan.scalar_one_or_none()
                            if stale_orphan:
                                await db.delete(stale_orphan)
                                await db.commit()
                            matched_exchange_keys.add(key)
                            continue
                    
                    res_orphan = await db.execute(
                        select(OrphanExchangePosition).where(
                            and_(
                                OrphanExchangePosition.user_id == user_id,
                                OrphanExchangePosition.exchange == exchange,
                                OrphanExchangePosition.symbol == symbol_cleaned,
                                OrphanExchangePosition.side == side,
                                OrphanExchangePosition.mode == mode
                            )
                        )
                    )
                    existing_orphan = res_orphan.scalar_one_or_none()
                    if existing_orphan:
                        existing_orphan.size = pos_info["size"]
                        existing_orphan.entry_price = pos_info["entry_price"]
                        existing_orphan.leverage = pos_info["leverage"]
                        await db.commit()
                    else:
                        new_orphan = OrphanExchangePosition(
                            user_id=user_id,
                            exchange=exchange,
                            symbol=symbol_cleaned,
                            side=side,
                            size=pos_info["size"],
                            entry_price=pos_info["entry_price"],
                            leverage=pos_info["leverage"],
                            mode=mode,
                            market_type=market_type,
                            detected_at=datetime.now(timezone.utc).replace(tzinfo=None)
                        )
                        db.add(new_orphan)
                        await db.commit()
                        logger.warning(f"[Worker Reconciliation] Orphan position detected: {symbol_cleaned} {side} {pos_info['size']} on {exchange} ({mode})")
                        await send_notification(
                            user_id,
                            "ORPHAN_POSITION_DETECTED",
                            f"Orphan position detected on {exchange.upper()} ({mode}): {side} {pos_info['size']} of {symbol_cleaned}. Resolve it on the dashboard."
                        )
                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)

            res_all_orphans = await db.execute(
                select(OrphanExchangePosition).where(
                    and_(
                        OrphanExchangePosition.user_id == user_id,
                        OrphanExchangePosition.exchange == exchange,
                        OrphanExchangePosition.mode == mode
                    )
                )
            )
            all_orphans = res_all_orphans.scalars().all()
            for o in all_orphans:
                o_key = (clean_symbol_key(o.symbol), o.side)
                if o_key not in exchange_positions:
                    await db.delete(o)
                    await db.commit()
                    logger.info(f"[Worker Reconciliation] Cleaned resolved orphan position record {o.id} for {o.symbol}.")
                    await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)

    except Exception as recon_err:
        logger.error(f"[Worker Reconciliation] Position reconciliation process crashed: {recon_err}", exc_info=True)


# ── TP/SL Verification Layer ─────────────────────────────────────────────────
_last_tp_sl_verified = 0.0
_MAX_RECOVERY_ATTEMPTS = 3          # Emergency exit if SL placement fails this many times
_TP_SL_VERIFY_INTERVAL  = 30.0     # seconds between full checks
_TRIGGER_PRICE_TOLERANCE = 0.001   # 0.1% match window
_EXIT_REASON_NAKED_SHUTDOWN = "NAKED_SHUTDOWN"

# Track the time this worker process started so that we can apply a startup
# grace period: NAKED_SHUTDOWN is suppressed for the first 5 minutes after
# any container restart to allow TP/SL orders to be re-synced from the exchange.
import time as _time_module
_WORKER_START_TIME: float = _time_module.time()
_NAKED_SHUTDOWN_GRACE_PERIOD = 300.0  # 5 minutes
_EXIT_REASON_EXCHANGE_CANCEL = "EXCHANGE_CANCEL"


def _trade_has_full_exchange_protection(trade) -> bool:
    return bool(getattr(trade, "exchange_tp_order_id", None) and getattr(trade, "exchange_sl_order_id", None))


async def has_unprotected_live_trade(db, bot_id: int, mode: str, market_type: str) -> bool:
    """Return True when a live/testnet bot already has an OPEN trade without TP+SL IDs."""
    if mode not in ("testnet", "live"):
        return False
    from sqlalchemy import select, and_
    from app.database.models import Trade

    result = await db.execute(
        select(Trade).where(
            and_(
                Trade.bot_id == bot_id,
                Trade.mode == mode,
                Trade.market_type == market_type,
                Trade.status == "OPEN",
            )
        )
    )
    return any(not _trade_has_full_exchange_protection(t) for t in result.scalars().all())


def _extract_oco_order_ids(result: dict) -> tuple[str | None, str | None]:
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


def _split_exchange_amount(exchange_manager, conn_key: str, symbol: str, qty: float, market_type: str) -> list[float]:
    if hasattr(exchange_manager, "split_order_amount"):
        chunks = exchange_manager.split_order_amount(conn_key, symbol, qty, market_type)
        if chunks:
            return chunks
    return [float(qty or 0.0)] if float(qty or 0.0) > 0.0 else []


def _is_exchange_max_quantity_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "max quantity" in msg or "greater than max" in msg or "code\":-4005" in msg


async def _place_market_close_with_adaptive_chunks(
    loop,
    exchange_manager,
    conn_key: str,
    symbol: str,
    side: str,
    qty: float,
    params: dict,
    market_type: str,
    leverage: int,
    margin_mode: str,
) -> list[float]:
    """Place a market close, splitting again if the exchange rejects an unknown max quantity."""
    placed: list[float] = []
    queue = _split_exchange_amount(exchange_manager, conn_key, symbol, qty, market_type)
    while queue:
        close_qty = float(queue.pop(0))
        if close_qty <= 0:
            continue
        try:
            await loop.run_in_executor(
                None,
                lambda close_qty=close_qty: exchange_manager.create_order(
                    conn_key, symbol, side, close_qty,
                    price=None, order_type="market",
                    params=dict(params), market_type=market_type,
                    leverage=leverage, margin_mode=margin_mode,
                ),
            )
            placed.append(close_qty)
        except Exception as close_err:
            if _is_exchange_max_quantity_error(close_err) and close_qty > 1e-12:
                half = close_qty / 2.0
                if half <= 0 or abs(half - close_qty) < 1e-12:
                    raise
                queue.insert(0, close_qty - half)
                queue.insert(0, half)
                continue
            raise
    return placed


async def verify_tp_sl_protection(db, exchange_manager) -> None:
    """Verify TP/SL trigger orders exist on the exchange for every live OPEN trade.

    Runs on a 30-second throttle.  For each open testnet/live futures trade:
      1. Fetch open trigger orders for the position's symbol.
      2. Detect whether a TP and an SL order matching the stored price exist.
      3. If missing, attempt auto-recovery (up to _MAX_RECOVERY_ATTEMPTS times).
      4. If recovery fails after max attempts, emergency-market-close the position
         (naked-position prevention) and mark the trade NAKED_SHUTDOWN.
    """
    global _last_tp_sl_verified
    import time
    from datetime import datetime, timezone
    from sqlalchemy import select, and_
    from app.database.models import Trade, BotConfig, UserEnvironmentBalance
    from app.core.exchange_manager import clean_symbol_key
    from app.core.notifications import notify_trade_closed, send_notification
    from app.api.v1.dashboard import _invalidate_dashboard_cache

    now = time.time()
    if now - _last_tp_sl_verified < _TP_SL_VERIFY_INTERVAL:
        return
    _last_tp_sl_verified = now

    # Startup grace period: suppress NAKED_SHUTDOWN for first 5 minutes after
    # worker restart so TP/SL orders have time to be re-matched from the exchange.
    in_startup_grace = (now - _WORKER_START_TIME) < _NAKED_SHUTDOWN_GRACE_PERIOD
    if in_startup_grace:
        logger.info(
            f"[Worker TP/SL Verification] Startup grace period active "
            f"({int(now - _WORKER_START_TIME)}s / {int(_NAKED_SHUTDOWN_GRACE_PERIOD)}s). "
            "NAKED_SHUTDOWN suppressed — verifying orders only."
        )

    logger.info("[Worker TP/SL Verification] Starting protection verification check...")

    try:
        # ── Gather open live/testnet trades (futures and spot) ─────────────────
        result = await db.execute(
            select(Trade).where(
                and_(
                    Trade.status == "OPEN",
                    Trade.market_type.in_(["futures", "spot"]),
                    Trade.mode.in_(["testnet", "live"]),
                )
            )
        )
        open_trades = result.scalars().all()
        if not open_trades:
            return

        # ── Group by (user_id, exchange, mode, market_type) to reuse one credential set ───
        groups: dict = {}
        for trade in open_trades:
            effective_mt = trade.market_type or "futures"
            key = (trade.user_id, trade.exchange or "binance", trade.mode, effective_mt)
            groups.setdefault(key, []).append(trade)

        loop = asyncio.get_event_loop()

        for (user_id, exchange, mode, market_type), trades in groups.items():
            profile_id = f"u_{user_id}" if user_id else "default"
            conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"

            # Ensure the exchange connection is live
            is_ready = (
                exchange_manager.is_connected(conn_key)
                and exchange_manager.get_connection_mode(conn_key) == mode
            )
            if not is_ready:
                from app.core.credentials import get_credentials
                api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
                if not api_key or not secret:
                    logger.debug(f"[Worker TP/SL Verification] No credentials for {profile_id}/{exchange}/{mode}, skipping.")
                    continue
                success, _ = exchange_manager.connect(
                    conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                    is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type, validate=False,
                )
                if not success:
                    logger.warning(f"[Worker TP/SL Verification] Cannot connect to {exchange} for {profile_id}.")
                    continue

            for trade in trades:
                symbol = trade.symbol
                qty    = float(trade.quantity or 0.0)
                tp     = float(trade.take_profit or 0.0)
                sl     = float(trade.stop_loss or 0.0)
                lev    = int(trade.leverage or 1)
                pos_side = trade.direction or ("LONG" if str(trade.side).upper() == "BUY" else "SHORT")
                close_side = "SELL" if pos_side == "LONG" else "BUY"

                if qty <= 0:
                    continue  # Skip malformed trades

                # ── 0. For futures, verify the position is still open on the exchange ──
                # If the position was closed while the worker was down (hit TP/SL),
                # the reconciliation loop will handle it. We must NOT run TP/SL
                # verification on a missing position — it will fail to place recovery
                # orders (Binance -4509) and incorrectly trigger NAKED_SHUTDOWN.
                if market_type == "futures":
                    try:
                        live_positions = await loop.run_in_executor(
                            None, lambda: exchange_manager.fetch_positions(conn_key)
                        )
                        pos_key_side = pos_side.upper()  # "LONG" or "SHORT"
                        from app.core.exchange_manager import clean_symbol_key as _csk
                        symbol_clean = _csk(symbol)
                        # Look for any position with matching symbol + direction + non-zero size
                        position_exists = any(
                            _csk(p.get("symbol", "")) == symbol_clean
                            and (
                                (p.get("side") or ("LONG" if float(p.get("contracts") or p.get("positionAmt") or 0) > 0 else "SHORT")).upper() == pos_key_side
                            )
                            and abs(float(p.get("contracts") or p.get("positionAmt") or 0)) > 0
                            for p in (live_positions or [])
                        )
                        if not position_exists:
                            logger.info(
                                f"[Worker TP/SL Verification] Trade {trade.id} ({symbol} {pos_side}): "
                                "position is not open on the exchange — skipping verification; "
                                "reconciliation loop will close this trade."
                            )
                            continue
                    except Exception as pos_err:
                        logger.warning(
                            f"[Worker TP/SL Verification] Could not fetch positions for {conn_key}: {pos_err}. "
                            "Proceeding with trigger order check."
                        )
                
                # ── 0b. Check if TP or SL is not set at all in DB (is 0.0 or <= 0) ──
                tp_val = float(trade.take_profit or 0.0)
                sl_val = float(trade.stop_loss or 0.0)
                notes_str = str(trade.notes or "")
                
                if (tp_val <= 0.0 or sl_val <= 0.0) and "tp_sl_missing_email_sent" not in notes_str:
                    logger.warning(f"[Worker TP/SL Verification] Trade {trade.id} ({symbol}) is running unprotected (TP={tp_val}, SL={sl_val}). Sending warning email.")
                    # 1. Send WebSocket notification
                    try:
                        await send_notification(
                            user_id,
                            "PROTECTION_WARNING",
                            f"🚨 Trade {symbol} is currently running unprotected (TP/SL not set). Please set them immediately."
                        )
                    except Exception as ws_err:
                        logger.warning(f"Failed to send WS notification: {ws_err}")
                        
                    # 2. Send System Email Alert
                    try:
                        from app.database.models import User
                        user_row = await db.get(User, user_id)
                        user_email = getattr(user_row, "email", None)
                        user_name = getattr(user_row, "username", "Trader")
                        
                        if user_email:
                            from app.core.notifications import send_system_email
                            await send_system_email(
                                recipient_email=user_email,
                                subject=f"⚠️ Unprotected Trade Alert: {symbol}",
                                message=(
                                    f"Dear {user_name},\n\n"
                                    f"This is an automated security alert from RSC Trading Dashboard.\n\n"
                                    f"Your active trade on {symbol} is currently running without full take-profit (TP) or stop-loss (SL) protection.\n\n"
                                    f"Trade Details:\n"
                                    f"  • Trade ID    : #{trade.id}\n"
                                    f"  • Symbol      : {symbol}\n"
                                    f"  • Direction   : {pos_side}\n"
                                    f"  • Entry Price : {trade.entry_price}\n"
                                    f"  • Take Profit : {trade.take_profit} (Not Set)\n"
                                    f"  • Stop Loss   : {trade.stop_loss} (Not Set)\n"
                                    f"  • Mode        : {trade.mode}\n\n"
                                    f"Action Required:\n"
                                    f"Please log in to your RSC dashboard or your exchange account immediately to set the Take Profit and Stop Loss values to ensure your capital is protected.\n\n"
                                    f"Best regards,\n"
                                    f"RSC Trading Support\n"
                                ),
                                username=user_name
                            )
                    except Exception as mail_err:
                        logger.error(f"Failed to send TP/SL missing email alert: {mail_err}")
                        
                    trade.notes = (notes_str + " tp_sl_missing_email_sent").strip()
                    await db.commit()

                # If either TP or SL is <= 0, we skip trigger order check/recovery as they are not defined
                if tp_val <= 0.0 or sl_val <= 0.0:
                    continue

                # ── 1. Fetch live trigger orders for this symbol ───────────────
                trigger_orders: list = []
                try:
                    trigger_orders = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_open_trigger_orders(conn_key, symbol)
                    )
                except Exception as fe:
                    logger.warning(f"[Worker TP/SL Verification] fetch_open_trigger_orders failed for {symbol}: {fe}")
                    continue

                # ── 2. Match trigger orders to our TP / SL prices ─────────────
                tp_tol = tp * _TRIGGER_PRICE_TOLERANCE
                sl_tol = sl * _TRIGGER_PRICE_TOLERANCE

                tp_order = None
                sl_order = None

                # Also check stored order IDs for a fast path
                stored_tp_id = trade.exchange_tp_order_id
                stored_sl_id = trade.exchange_sl_order_id

                # ── 1. Spot/Futures Order status & counterpart cancellation checks ────────
                if market_type in ("spot", "futures") and stored_tp_id and stored_sl_id:
                    tp_filled = False
                    sl_filled = False
                    exit_price = None
                    exit_reason = None

                    # Check TP order status
                    try:
                        tp_ord_res = await loop.run_in_executor(
                            None, lambda: exchange_manager.fetch_order(conn_key, stored_tp_id, symbol)
                        )
                        if tp_ord_res.get("status") == "closed":
                            tp_filled = True
                            exit_price = float(tp_ord_res.get("average") or tp_ord_res.get("price") or tp)
                            exit_reason = "TP"
                    except Exception as tpe:
                        logger.debug(f"[Worker TP/SL Verification] Failed to fetch {market_type} TP order {stored_tp_id}: {tpe}")

                    # Check SL order status (only if TP was not filled)
                    if not tp_filled:
                        try:
                            sl_ord_res = await loop.run_in_executor(
                                None, lambda: exchange_manager.fetch_order(conn_key, stored_sl_id, symbol)
                            )
                            if sl_ord_res.get("status") == "closed":
                                sl_filled = True
                                exit_price = float(sl_ord_res.get("average") or sl_ord_res.get("price") or sl)
                                exit_reason = "SL"
                        except Exception as sle:
                            logger.debug(f"[Worker TP/SL Verification] Failed to fetch {market_type} SL order {stored_sl_id}: {sle}")

                    if tp_filled or sl_filled:
                        # Auto-cancellation of the counterpart order
                        other_order_id = stored_sl_id if tp_filled else stored_tp_id
                        logger.info(
                            f"[Worker TP/SL Verification] {market_type.capitalize()} trade {trade.id} ({symbol}) exited on {exit_reason}. "
                            f"Cancelling counterpart order {other_order_id}."
                        )
                        if other_order_id:
                            try:
                                await loop.run_in_executor(
                                    None, lambda: exchange_manager.cancel_order(conn_key, other_order_id, symbol)
                                )
                            except Exception as ce:
                                logger.warning(f"[Worker TP/SL Verification] Failed to cancel remaining {market_type} order {other_order_id}: {ce}")

                        # Calculate PnL and close DB trade
                        entry = float(trade.entry_price)
                        raw_pnl = (exit_price - entry) * qty if trade.direction == "LONG" else (entry - exit_price) * qty
                        from app.database.models import BotConfig as _BotConfig
                        bot_row = await db.get(_BotConfig, trade.bot_id) if trade.bot_id else None
                        _s = bot_row.strategy_settings or {} if bot_row else {}
                        _taker_fee = float(_s.get("taker_fee", 0.001))
                        fee = entry * qty * _taker_fee * 2
                        net_pnl = raw_pnl - fee

                        sl_dist = abs(entry - sl)
                        risk_amount_val = sl_dist * qty
                        actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0

                        trade.status = "WIN" if raw_pnl > 0 else "LOSS"
                        trade.exit_price = exit_price
                        trade.exit_reason = exit_reason
                        trade.pnl = round(raw_pnl, 4)
                        trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
                        trade.fee_paid = round(fee, 6)
                        trade.net_pnl = round(net_pnl, 4)
                        trade.actual_rr = actual_rr
                        trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        trade.mark_price = exit_price

                        # Adjust cached balance
                        from app.database.models import UserEnvironmentBalance
                        res_bal = await db.execute(
                            select(UserEnvironmentBalance).where(
                                and_(
                                    UserEnvironmentBalance.user_id == user_id,
                                    UserEnvironmentBalance.mode == mode,
                                    UserEnvironmentBalance.market_type == market_type,
                                )
                            )
                        )
                        bal_row = res_bal.scalar_one_or_none()
                        if bal_row:
                            if market_type == "spot":
                                bal_row.balance = float(bal_row.balance) + (entry * qty) + raw_pnl - fee
                            else:
                                bal_row.balance = float(bal_row.balance) + net_pnl

                        await db.commit()
                        await notify_trade_closed(user_id, trade, exit_reason, net_pnl)
                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                        continue

                # Binance Futures testnet can omit conditional TP/SL orders from
                # fetch_open_orders even when they exist. If we already created
                # both protective order IDs, do not blindly create more on every
                # verification cycle. However, we periodically verify on the exchange
                # that they are still active and have not been manually cancelled.
                skip_cex_check = True
                if market_type == "futures" and stored_tp_id and stored_sl_id and trade.tp_sl_verified_at:
                    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
                    time_since_verify = (now_utc - trade.tp_sl_verified_at).total_seconds()
                    if time_since_verify < 15.0:
                        trade.tp_sl_verified_at = now_utc
                        trade.tp_sl_recovery_count = 0
                        await db.commit()
                        logger.debug(
                            f"[Worker TP/SL Verification] Trade {trade.id} ({symbol}) "
                            "has stored TP+SL order IDs; skipping duplicate recovery."
                        )
                        continue
                    else:
                        skip_cex_check = False

                if skip_cex_check is False:
                    logger.info(f"[Worker TP/SL Verification] Periodically verifying stored order IDs for trade {trade.id} ({symbol}) on CEX.")
                    tp_still_active = False
                    sl_still_active = False
                    
                    # 1. Check local trigger_orders list first
                    for o in trigger_orders:
                        o_id = o.get("id") or o.get("orderId")
                        if o_id:
                            if str(o_id) == str(stored_tp_id):
                                tp_still_active = True
                            if str(o_id) == str(stored_sl_id):
                                sl_still_active = True
                    
                    # 2. If not found in trigger_orders, query exchange directly with fetch_order
                    if not tp_still_active and stored_tp_id:
                        try:
                            tp_ord_res = await loop.run_in_executor(
                                None, lambda: exchange_manager.fetch_order(conn_key, stored_tp_id, symbol)
                            )
                            if tp_ord_res.get("status") in ("open", "new", "untriggered", ""):
                                tp_still_active = True
                        except Exception as e:
                            logger.warning(f"[Worker TP/SL Verification] Stored TP order {stored_tp_id} fetch failed or cancelled: {e}")
                    
                    if not sl_still_active and stored_sl_id:
                        try:
                            sl_ord_res = await loop.run_in_executor(
                                None, lambda: exchange_manager.fetch_order(conn_key, stored_sl_id, symbol)
                            )
                            if sl_ord_res.get("status") in ("open", "new", "untriggered", ""):
                                sl_still_active = True
                        except Exception as e:
                            logger.warning(f"[Worker TP/SL Verification] Stored SL order {stored_sl_id} fetch failed or cancelled: {e}")
                    
                    if not tp_still_active:
                        logger.warning(f"[Worker TP/SL Verification] Stored TP order {stored_tp_id} is no longer active on exchange. Resetting.")
                        trade.exchange_tp_order_id = None
                        stored_tp_id = None
                    if not sl_still_active:
                        logger.warning(f"[Worker TP/SL Verification] Stored SL order {stored_sl_id} is no longer active on exchange. Resetting.")
                        trade.exchange_sl_order_id = None
                        stored_sl_id = None
                        
                    if not stored_tp_id or not stored_sl_id:
                        trade.tp_sl_verified_at = None
                        await db.commit()
                        # Fall through to Normal Recovery Flow
                    else:
                        trade.tp_sl_verified_at = now_utc
                        trade.tp_sl_recovery_count = 0
                        await db.commit()
                        logger.debug(f"[Worker TP/SL Verification] Stored order IDs verified active on CEX. Resetting period.")
                        continue

                for o in trigger_orders:
                    otype = o.get("_type", "")
                    o_price = o.get("_triggerPrice", 0.0)
                    o_id    = o.get("id") or o.get("orderId")
                    o_side  = str(o.get("side") or "").upper()
                    o_status = str(o.get("status") or "").lower()
                    if o_status not in ("open", "new", "untriggered", ""):
                        continue

                    is_close_side = (o_side == close_side.upper() or o_side == "")

                    is_tp_type = "take_profit" in otype or "tp" in otype or (market_type == "spot" and otype == "limit")
                    is_sl_type = "stop" in otype or "sl" in otype or "stop_loss" in otype

                    if tp_order is None:
                        if (stored_tp_id and o_id == stored_tp_id) or \
                           (is_tp_type and is_close_side and abs(o_price - tp) <= tp_tol):
                            tp_order = o

                    if sl_order is None:
                        if (stored_sl_id and o_id == stored_sl_id) or \
                           (is_sl_type and is_close_side and abs(o_price - sl) <= sl_tol):
                            sl_order = o

                # Fallback: If tp_order or sl_order are still None, search trigger_orders for any active trigger order on correct side
                # to prevent false emergency exits when TP/SL prices or order IDs are modified directly on the exchange/VPS.
                if tp_order is None and tp > 0:
                    for o in trigger_orders:
                        otype = o.get("_type", "")
                        o_price = o.get("_triggerPrice", 0.0)
                        o_id    = o.get("id") or o.get("orderId")
                        o_side  = str(o.get("side") or "").upper()
                        o_status = str(o.get("status") or "").lower()
                        if o_status not in ("open", "new", "untriggered", ""):
                            continue
                        if o_side != close_side.upper() and o_side != "":
                            continue
                        # Determine if this looks like a TP order:
                        # 1. CCXT type explicitly take_profit or limit
                        # 2. Or trigger price is on the TP side of the entry price (LONG: price > entry; SHORT: price < entry)
                        is_tp = "take_profit" in otype or "tp" in otype or (market_type == "spot" and otype == "limit")
                        if not is_tp:
                            # Verify if it is on the TP side of entry
                            is_tp = (o_price > float(trade.entry_price)) if pos_side == "LONG" else (o_price < float(trade.entry_price))
                        
                        # Verify it is NOT already matched as sl_order
                        if is_tp and (sl_order is None or o_id != (sl_order.get("id") or sl_order.get("orderId"))):
                            tp_order = o
                            break

                if sl_order is None and sl > 0:
                    for o in trigger_orders:
                        otype = o.get("_type", "")
                        o_price = o.get("_triggerPrice", 0.0)
                        o_id    = o.get("id") or o.get("orderId")
                        o_side  = str(o.get("side") or "").upper()
                        o_status = str(o.get("status") or "").lower()
                        if o_status not in ("open", "new", "untriggered", ""):
                            continue
                        if o_side != close_side.upper() and o_side != "":
                            continue
                        # Determine if this looks like an SL order:
                        # 1. CCXT type explicitly stop/stop_loss
                        # 2. Or trigger price is on the SL side of the entry price (LONG: price < entry; SHORT: price > entry)
                        is_sl = "stop" in otype or "sl" in otype or "stop_loss" in otype
                        if not is_sl:
                            # Verify if it is on the SL side of entry
                            is_sl = (o_price < float(trade.entry_price)) if pos_side == "LONG" else (o_price > float(trade.entry_price))
                        
                        # Verify it is NOT already matched as tp_order
                        if is_sl and (tp_order is None or o_id != (tp_order.get("id") or tp_order.get("orderId"))):
                            sl_order = o
                            break

                # ── 3. Update DB with verified order IDs ──────────────────────
                changed = False
                if tp_order:
                    new_tp_id = tp_order.get("id") or tp_order.get("orderId")
                    if trade.exchange_tp_order_id != new_tp_id:
                        trade.exchange_tp_order_id = new_tp_id
                        changed = True
                    # Sync take_profit price if different on the exchange
                    new_tp_price = float(tp_order.get("_triggerPrice") or tp_order.get("price") or 0.0)
                    if new_tp_price > 0 and abs(float(trade.take_profit) - new_tp_price) > 1e-5:
                        logger.info(f"[Worker TP/SL Verification] Syncing trade {trade.id} TP price to exchange: DB={trade.take_profit}, Exchange={new_tp_price}")
                        trade.take_profit = new_tp_price
                        changed = True

                if sl_order:
                    new_sl_id = sl_order.get("id") or sl_order.get("orderId")
                    if trade.exchange_sl_order_id != new_sl_id:
                        trade.exchange_sl_order_id = new_sl_id
                        changed = True
                    # Sync stop_loss price if different on the exchange
                    new_sl_price = float(sl_order.get("_triggerPrice") or sl_order.get("price") or 0.0)
                    if new_sl_price > 0 and abs(float(trade.stop_loss) - new_sl_price) > 1e-5:
                        logger.info(f"[Worker TP/SL Verification] Syncing trade {trade.id} SL price to exchange: DB={trade.stop_loss}, Exchange={new_sl_price}")
                        trade.stop_loss = new_sl_price
                        changed = True

                if tp_order and sl_order:
                    trade.tp_sl_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    trade.tp_sl_recovery_count = 0
                    if changed:
                        await db.commit()
                    logger.debug(f"[Worker TP/SL Verification] Trade {trade.id} ({symbol}) — TP+SL verified OK.")
                    continue

                # ── 4-5. Missing order detected — auto-recovery ───────────────
                recovery_count = int(trade.tp_sl_recovery_count or 0)

                if recovery_count >= _MAX_RECOVERY_ATTEMPTS:
                    try:
                        close_params = {"positionSide": pos_side} if exchange == "binance" and market_type == "futures" else {"reduceOnly": True}
                        chunks = await _place_market_close_with_adaptive_chunks(
                            loop,
                            exchange_manager,
                            conn_key,
                            symbol,
                            close_side,
                            qty,
                            close_params,
                            market_type,
                            lev,
                            "cross",
                        )
                        exit_price = await loop.run_in_executor(
                            None, lambda: exchange_manager.fetch_price(conn_key, symbol, market_type)
                        )
                        if not exit_price or float(exit_price) <= 0.0:
                            exit_price = float(trade.mark_price or trade.entry_price)
                        entry = float(trade.entry_price)
                        raw_pnl = (float(exit_price) - entry) * qty if pos_side == "LONG" else (entry - float(exit_price)) * qty
                        bot_row = await db.get(BotConfig, trade.bot_id) if trade.bot_id else None
                        settings = (bot_row.strategy_settings or {}) if bot_row else {}
                        taker_fee = float(settings.get("taker_fee", 0.001))
                        fee = entry * qty * taker_fee * 2
                        net_pnl = raw_pnl - fee
                        sl_dist = abs(entry - sl)
                        risk_amount_val = sl_dist * qty

                        trade.status = "WIN" if raw_pnl > 0 else "LOSS"
                        trade.exit_reason = _EXIT_REASON_NAKED_SHUTDOWN
                        trade.exit_price = float(exit_price)
                        trade.mark_price = float(exit_price)
                        trade.pnl = round(raw_pnl, 4)
                        trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
                        trade.fee_paid = round(fee, 6)
                        trade.net_pnl = round(net_pnl, 4)
                        trade.actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0
                        trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        trade.tp_sl_recovery_count = 0
                        trade.tp_sl_verified_at = None
                        trade.notes = (
                            str(trade.notes or "")
                            + f" Protection emergency close executed in {len(chunks)} order(s)."
                        ).strip()

                        res_bal = await db.execute(
                            select(UserEnvironmentBalance).where(
                                and_(
                                    UserEnvironmentBalance.user_id == user_id,
                                    UserEnvironmentBalance.mode == mode,
                                    UserEnvironmentBalance.market_type == market_type,
                                )
                            )
                        )
                        bal_row = res_bal.scalar_one_or_none()
                        if bal_row:
                            released_principal = (float(trade.entry_price or 0.0) * float(trade.quantity or 0.0)) if market_type == "spot" and mode == "paper" else 0.0
                            bal_row.balance = float(bal_row.balance) + net_pnl + released_principal

                        await db.commit()
                        await notify_trade_closed(user_id, trade, _EXIT_REASON_NAKED_SHUTDOWN, net_pnl)
                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)
                    except Exception as close_err:
                        bot_row = await db.get(BotConfig, trade.bot_id) if trade.bot_id else None
                        if bot_row:
                            bot_row.active = False
                        trade.notes = (
                            str(trade.notes or "")
                            + f" Protection emergency close failed: {close_err}"
                        ).strip()
                        trade.tp_sl_recovery_count = 0
                        trade.tp_sl_verified_at = None
                        await db.commit()
                        await send_notification(
                            user_id,
                            "PROTECTION_FAILED",
                            f"[CRITICAL] {symbol} is missing TP/SL protection and emergency close failed: {close_err}. Bot has been paused; resolve this position manually.",
                        )
                    continue
                    logger.critical(
                        f"[Worker TP/SL Verification] Trade {trade.id} ({symbol}) is missing protection "
                        f"after {recovery_count} recovery attempts. NAKED_SHUTDOWN is disabled — trade remains open."
                    )
                    
                    current_notes = str(trade.notes or "")
                    if "recovery_failed_email_sent" not in current_notes:
                        # 1. Send WebSocket Alert
                        try:
                            await send_notification(
                                user_id,
                                "PROTECTION_FAILED",
                                f"[CRITICAL] {symbol} is missing TP/SL protection after {recovery_count} recovery attempts. Please check exchange manually.",
                            )
                        except Exception as ws_err:
                            logger.warning(f"Failed to send WS notification: {ws_err}")
                            
                        # 2. Send System Email Alert
                        try:
                            from app.database.models import User
                            user_row = await db.get(User, user_id)
                            user_email = getattr(user_row, "email", None)
                            user_name = getattr(user_row, "username", "Trader")
                            
                            if user_email:
                                from app.core.notifications import send_system_email
                                await send_system_email(
                                    recipient_email=user_email,
                                    subject=f"🚨 CRITICAL: Trade Protection Recovery Failed for {symbol}",
                                    message=(
                                        f"Dear {user_name},\n\n"
                                        f"This is an automated critical alert from RSC Trading Dashboard.\n\n"
                                        f"The system detected that your active trade on {symbol} is missing its take-profit (TP) and/or stop-loss (SL) protective orders on the exchange.\n\n"
                                        f"Our automated bot attempted to recover and re-create these protective orders {recovery_count} times, but the placement requests failed.\n\n"
                                        f"Trade Details:\n"
                                        f"  • Trade ID    : #{trade.id}\n"
                                        f"  • Symbol      : {symbol}\n"
                                        f"  • Direction   : {pos_side}\n"
                                        f"  • Entry Price : {trade.entry_price}\n"
                                        f"  • Take Profit : {trade.take_profit}\n"
                                        f"  • Stop Loss   : {trade.stop_loss}\n"
                                        f"  • Mode        : {trade.mode}\n\n"
                                        f"Action Required:\n"
                                        f"Please check your exchange account immediately to resolve any order placement issues or manually place the take-profit and stop-loss orders. Your position remains OPEN on the exchange.\n\n"
                                        f"Best regards,\n"
                                        f"RSC Trading Support\n"
                                    ),
                                    username=user_name
                                )
                        except Exception as mail_err:
                            logger.error(f"Failed to send recovery failed email alert: {mail_err}")
                            
                        trade.notes = (current_notes + " recovery_failed_email_sent").strip()
                        
                    # Reset recovery count so we don't spam notifications, and keep trying to verify
                    trade.tp_sl_recovery_count = 0
                    trade.tp_sl_verified_at = None
                    await db.commit()
                    continue

                # ── 6. Attempt auto-recovery ──────────────────────────────────
                recovery_succeeded_tp = tp_order is not None
                recovery_succeeded_sl = sl_order is not None
                inferred_existing_tp = False
                inferred_existing_sl = False

                if market_type == "spot" and not (recovery_succeeded_tp and recovery_succeeded_sl) and tp > 0 and sl > 0:
                    try:
                        for ord_id in [trade.exchange_tp_order_id, trade.exchange_sl_order_id]:
                            if ord_id:
                                try:
                                    await loop.run_in_executor(
                                        None, lambda ord_id=ord_id: exchange_manager.cancel_order(conn_key, ord_id, symbol)
                                    )
                                except Exception as cancel_err:
                                    logger.info(
                                        f"[Worker TP/SL Verification] Spot protection order {ord_id} cancel before OCO failed: {cancel_err}"
                                    )
                        result_oco = await loop.run_in_executor(
                            None,
                            lambda: exchange_manager.create_spot_oco_order(
                                exchange_id=conn_key,
                                symbol=symbol,
                                side=close_side,
                                qty=qty,
                                take_profit=tp,
                                stop_loss=sl,
                            ),
                        )
                        oco_tp_id, oco_sl_id = _extract_oco_order_ids(result_oco or {})
                        trade.exchange_tp_order_id = oco_tp_id or str(result_oco.get("listOrderId") or result_oco.get("orderListId") or "")
                        trade.exchange_sl_order_id = oco_sl_id or trade.exchange_tp_order_id
                        recovery_succeeded_tp = bool(trade.exchange_tp_order_id)
                        recovery_succeeded_sl = bool(trade.exchange_sl_order_id)
                        logger.info(f"[Worker TP/SL Verification] Recovered Spot OCO protection for trade {trade.id} ({symbol}).")
                    except Exception as oco_err:
                        logger.info(f"[Worker TP/SL Verification] Spot OCO recovery unavailable for trade {trade.id}: {oco_err}; falling back.")
                        continue

                if not recovery_succeeded_tp and tp > 0:
                    try:
                        result_tp = await loop.run_in_executor(
                            None,
                            lambda: exchange_manager.create_trigger_order(
                                exchange_id=conn_key,
                                symbol=symbol,
                                side=close_side,
                                qty=qty,
                                trigger_price=tp,
                                order_type="take_profit",
                                market_type=market_type,
                                leverage=lev,
                                position_side=pos_side,
                            ),
                        )
                        trade.exchange_tp_order_id = result_tp.get("id") or result_tp.get("orderId")
                        recovery_succeeded_tp = True
                        logger.info(f"[Worker TP/SL Verification] Recovered missing TP order for trade {trade.id} ({symbol}) at {tp}.")
                    except Exception as tp_err:
                        if market_type == "futures" and _is_existing_close_position_order_error(tp_err):
                            recovery_succeeded_tp = True
                            inferred_existing_tp = True
                            trade.exchange_tp_order_id = "INFERRED"
                            logger.warning(
                                f"[Worker TP/SL Verification] TP recovery for trade {trade.id} returned existing closePosition order; "
                                "treating TP as exchange-protected but unlinked."
                            )
                        else:
                            logger.warning(f"[Worker TP/SL Verification] TP recovery failed for trade {trade.id}: {tp_err}")

                if not recovery_succeeded_sl and sl > 0:
                    try:
                        result_sl = await loop.run_in_executor(
                            None,
                            lambda: exchange_manager.create_trigger_order(
                                exchange_id=conn_key,
                                symbol=symbol,
                                side=close_side,
                                qty=qty,
                                trigger_price=sl,
                                order_type="stop",
                                market_type=market_type,
                                leverage=lev,
                                position_side=pos_side,
                            ),
                        )
                        trade.exchange_sl_order_id = result_sl.get("id") or result_sl.get("orderId")
                        recovery_succeeded_sl = True
                        logger.info(f"[Worker TP/SL Verification] Recovered missing SL order for trade {trade.id} ({symbol}) at {sl}.")
                    except Exception as sl_err:
                        if market_type == "futures" and _is_existing_close_position_order_error(sl_err):
                            recovery_succeeded_sl = True
                            inferred_existing_sl = True
                            trade.exchange_sl_order_id = "INFERRED"
                            logger.warning(
                                f"[Worker TP/SL Verification] SL recovery for trade {trade.id} returned existing closePosition order; "
                                "treating SL as exchange-protected but unlinked."
                            )
                        else:
                            logger.warning(f"[Worker TP/SL Verification] SL recovery failed for trade {trade.id}: {sl_err}")
                            # Increment counter only on SL failure (SL is the critical protection)
                            trade.tp_sl_recovery_count = recovery_count + 1

                if recovery_succeeded_tp and recovery_succeeded_sl:
                    trade.tp_sl_verified_at = datetime.now(timezone.utc).replace(tzinfo=None)
                    trade.tp_sl_recovery_count = 0
                    if inferred_existing_tp or inferred_existing_sl:
                        marker = "exchange_protection_exists_but_unlinked"
                        if marker not in str(trade.notes or ""):
                            trade.notes = (str(trade.notes or "") + f" {marker}").strip()

                await db.commit()
                await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)

    except Exception as verify_err:
        logger.error(f"[Worker TP/SL Verification] Verification process crashed: {verify_err}", exc_info=True)


async def run_warehouse_syncer_loop(shutdown: asyncio.Event, exchange_manager) -> None:
    """
    Central Syncer Daemon:
    - Runs as a background task.
    - Polls `CandleSyncerConfig` table for active configuration rows.
    - Before initiating calls to CCXT, checks the current minute:
      - If (current_minute % 15) in [13, 14, 0, 1, 2], enters a pause state and sleeps.
    - Loops through configured symbols, downloading missing history incrementally.
    - Pauses 300ms between calls to avoid API rate-limit bans.
    - Updates `progress_info` in DB dynamically.
    - Supports pause, resume, and stop controls.
    """
    from datetime import datetime, timezone
    from sqlalchemy import select
    from app.database.session import AsyncSessionLocal
    from app.database.models import CandleSyncerConfig
    from app.core.candle_cache import sync_ohlcv_from_exchange
    from app.config import settings
    
    logger.info("[Warehouse Syncer] Central daemon loop started.")
    if not settings.WORKER_WAREHOUSE_SYNC_ENABLED:
        logger.info("[Warehouse Syncer] Disabled by WORKER_WAREHOUSE_SYNC_ENABLED=false.")
        return
    
    def is_paused_minute() -> bool:
        minute = datetime.now(timezone.utc).minute
        return (minute % 15) in [13, 14, 0, 1, 2]

    async def get_config_row(cfg_id: int) -> Optional[CandleSyncerConfig]:
        async with AsyncSessionLocal() as db:
            return await db.get(CandleSyncerConfig, cfg_id)

    async def update_progress(cfg_id: int, progress: dict):
        async with AsyncSessionLocal() as db:
            cfg = await db.get(CandleSyncerConfig, cfg_id)
            if cfg:
                cfg.progress_info = progress
                await db.commit()

    while not shutdown.is_set():
        try:
            # 1. Check if we are in the pause window
            if is_paused_minute():
                logger.info("[Warehouse Syncer] Approaching/inside candle close pause window. Suspending background sync.")
                while is_paused_minute() and not shutdown.is_set():
                    await asyncio.sleep(10)
                if shutdown.is_set():
                    break
                logger.info("[Warehouse Syncer] Pause window cleared. Resuming background sync.")

            # 2. Get active configurations or pending manual configurations from database
            async with AsyncSessionLocal() as db:
                result = await db.execute(
                    select(CandleSyncerConfig)
                )
                configs = result.scalars().all()

            if not configs:
                await asyncio.sleep(10)
                continue

            for config in configs:
                if shutdown.is_set() or is_paused_minute():
                    break

                # Re-fetch config to get the freshest status
                cfg_row = await get_config_row(config.id)
                if not cfg_row:
                    continue

                prog = dict(cfg_row.progress_info or {})
                status = prog.get("status", "idle")
                is_manual = (status == "pending_manual")

                # If scheduler is not active and not in manual/syncing execution, skip
                if not cfg_row.is_active and not is_manual and status != "syncing":
                    continue

                prog = dict(cfg_row.progress_info or {})
                status = prog.get("status", "idle")

                # If explicitly paused or stopped, don't auto-start it
                if status in ("paused", "stopped"):
                    continue

                # Check if sync is due, unless it is a forced manual trigger
                is_manual = (status == "pending_manual")
                if not is_manual:
                    now = datetime.now(timezone.utc)
                    if cfg_row.last_sync_at:
                        last_sync = cfg_row.last_sync_at.replace(tzinfo=timezone.utc)
                        elapsed = (now - last_sync).total_seconds() / 60.0
                        if elapsed < cfg_row.sync_interval_mins:
                            continue

                logger.info(
                    f"[Warehouse Syncer] Starting sync for exchange={cfg_row.exchange}, "
                    f"market_types={cfg_row.market_types}, timeframes={cfg_row.timeframes}, manual={is_manual}"
                )

                # Collect all sub-tasks to run: a Cartesian product of market_types, timeframes, and symbols.
                tasks = []
                market_types = cfg_row.market_types or []
                timeframes = cfg_row.timeframes or []
                symbols_mode = cfg_row.symbols_mode or "all"
                custom_symbols = cfg_row.custom_symbols or []

                for m_type in market_types:
                    m_type_lower = m_type.lower().strip()
                    resolved_symbols = []
                    
                    if symbols_mode == "custom":
                        resolved_symbols = [s.upper().strip() for s in custom_symbols if s.strip()]
                    else:
                        try:
                            loop = asyncio.get_event_loop()
                            fetched = await loop.run_in_executor(
                                None,
                                lambda: exchange_manager.fetch_markets(cfg_row.exchange, m_type_lower)
                            )
                            resolved_symbols = fetched or []
                        except Exception as e:
                            logger.error(
                                f"[Warehouse Syncer] Failed to fetch symbols for "
                                f"{cfg_row.exchange} {m_type_lower}: {e}"
                            )
                            continue

                    for tf in timeframes:
                        tf_clean = tf.strip()
                        for sym in resolved_symbols:
                            tasks.append({
                                "market_type": m_type_lower,
                                "timeframe": tf_clean,
                                "symbol": sym
                            })

                if not tasks:
                    logger.info(f"[Warehouse Syncer] No tasks resolved for {cfg_row.exchange}.")
                    async with AsyncSessionLocal() as db:
                        row = await db.get(CandleSyncerConfig, config.id)
                        if row:
                            row.last_sync_at = datetime.now(timezone.utc).replace(tzinfo=None)
                            row.progress_info = {
                                "current": "No tasks",
                                "completed": 0,
                                "total": 0,
                                "status": "idle"
                            }
                            await db.commit()
                    continue

                total_items = len(tasks)
                completed_count = 0
                aborted = False
                active_tasks = set()
                progress_lock = asyncio.Lock()

                # Initialize Task Queue
                queue = asyncio.Queue()
                for task in tasks:
                    queue.put_nowait(task)

                # Set initial progress
                prog["status"] = "syncing"
                prog["total"] = total_items
                prog["completed"] = 0
                prog["current"] = ""
                prog["active_coins"] = []
                await update_progress(config.id, prog)

                async def worker():
                    nonlocal completed_count, aborted
                    while not queue.empty() and not shutdown.is_set() and not aborted:
                        try:
                            task_item = queue.get_nowait()
                        except asyncio.QueueEmpty:
                            break

                        # 1. Handle pause window (minutes 13, 14, 0, 1, 2)
                        if is_paused_minute():
                            logger.info("[Warehouse Syncer] Approaching pause window during task execution. Suspending fetch.")
                            while is_paused_minute() and not shutdown.is_set():
                                # Check if user deactivated or stopped during pause
                                cfg_check = await get_config_row(config.id)
                                is_manual_running = cfg_check and cfg_check.progress_info.get("status") in ("pending_manual", "syncing")
                                if not cfg_check or (not cfg_check.is_active and not is_manual_running) or cfg_check.progress_info.get("status") == "stopped":
                                    aborted = True
                                    break
                                await asyncio.sleep(5)
                            if shutdown.is_set() or aborted:
                                aborted = True
                                break
                            logger.info("[Warehouse Syncer] Pause window cleared. Resuming fetch.")

                        # 2. Check live configuration status
                        cfg_row_live = await get_config_row(config.id)
                        is_manual_running = cfg_row_live and cfg_row_live.progress_info.get("status") in ("pending_manual", "syncing")
                        if not cfg_row_live or (not cfg_row_live.is_active and not is_manual_running):
                            logger.info(f"[Warehouse Syncer] Config {config.exchange} deactivated/aborted. Aborting worker.")
                            aborted = True
                            break

                        live_status = cfg_row_live.progress_info.get("status", "syncing")
                        if live_status == "stopped":
                            logger.info(f"[Warehouse Syncer] Config {config.exchange} explicitly stopped. Aborting worker.")
                            aborted = True
                            break

                        if live_status == "paused":
                            logger.info(f"[Warehouse Syncer] Sync for {config.exchange} paused. Waiting...")
                            while live_status == "paused" and not shutdown.is_set():
                                await asyncio.sleep(2)
                                cfg_row_live = await get_config_row(config.id)
                                is_manual_running = cfg_row_live and cfg_row_live.progress_info.get("status") in ("pending_manual", "syncing")
                                if not cfg_row_live or (not cfg_row_live.is_active and not is_manual_running):
                                    break
                                live_status = cfg_row_live.progress_info.get("status", "paused")

                            is_manual_running = cfg_row_live and cfg_row_live.progress_info.get("status") in ("pending_manual", "syncing")
                            if shutdown.is_set() or not cfg_row_live or (not cfg_row_live.is_active and not is_manual_running):
                                aborted = True
                                break
                            if live_status == "stopped":
                                logger.info(f"[Warehouse Syncer] Config {config.exchange} stopped during pause. Aborting.")
                                aborted = True
                                break

                        m_type_label = task_item["market_type"]
                        tf_label = task_item["timeframe"]
                        sym_label = task_item["symbol"]
                        current_desc = f"{sym_label} ({m_type_label} | {tf_label})"

                        async with progress_lock:
                            active_tasks.add(current_desc)
                            prog["current"] = ", ".join(list(active_tasks)[:3]) + (f" (+{len(active_tasks) - 3} more)" if len(active_tasks) > 3 else "")
                            prog["completed"] = completed_count
                            prog["active_coins"] = list(active_tasks)
                            prog["status"] = "syncing"
                            await update_progress(config.id, prog)

                        try:
                            loop = asyncio.get_event_loop()
                            await loop.run_in_executor(
                                None,
                                lambda: sync_ohlcv_from_exchange(
                                    exchange_manager=exchange_manager,
                                    exchange_id=cfg_row_live.exchange,
                                    symbol=task_item["symbol"],
                                    timeframe=task_item["timeframe"],
                                    days=180,
                                    market_type=task_item["market_type"],
                                    date_from=cfg_row_live.date_from,
                                    date_to=cfg_row_live.date_to,
                                    force_fresh=False
                                )
                            )
                        except Exception as e:
                            logger.warning(
                                f"[Warehouse Syncer] Error syncing {current_desc} on {cfg_row_live.exchange}: {e}"
                            )

                        async with progress_lock:
                            if current_desc in active_tasks:
                                active_tasks.remove(current_desc)
                            completed_count += 1
                            prog["completed"] = completed_count
                            prog["active_coins"] = list(active_tasks)
                            prog["current"] = ", ".join(list(active_tasks)[:3]) + (f" (+{len(active_tasks) - 3} more)" if len(active_tasks) > 3 else "")
                            if completed_count >= total_items:
                                prog["status"] = "idle"
                                prog["current"] = "Done"
                            await update_progress(config.id, prog)

                        # Small delay between downloads in the same worker to satisfy rate limits politely.
                        await asyncio.sleep(max(0.1, float(settings.WORKER_WAREHOUSE_SYNC_SLEEP_S)))

                worker_count = max(1, min(int(settings.WORKER_WAREHOUSE_SYNC_WORKERS), 10))
                workers = [asyncio.create_task(worker()) for _ in range(worker_count)]
                await asyncio.gather(*workers)

                # Post-sync cleanup/completion update
                if not aborted:
                    async with AsyncSessionLocal() as db:
                        row = await db.get(CandleSyncerConfig, config.id)
                        is_manual_running = row and row.progress_info.get("status") in ("pending_manual", "syncing")
                        if row and (row.is_active or is_manual_running):
                            # Transition: clear historical dates to switch to continuous live syncing
                            if row.is_active and (row.date_from or row.date_to):
                                logger.info(
                                    f"[Warehouse Syncer] Historical range sync complete for {row.exchange}. "
                                    f"Clearing date limits to transition to continuous live syncing."
                                )
                                row.date_from = None
                                row.date_to = None
                            
                            row.last_sync_at = datetime.now(timezone.utc).replace(tzinfo=None)
                            row.progress_info = {
                                "current": "Done",
                                "completed": completed_count,
                                "total": total_items,
                                "active_coins": [],
                                "status": "idle"
                            }
                            await db.commit()
                            logger.info(
                                f"[Warehouse Syncer] Successfully finished sync for exchange {row.exchange}: "
                                f"{completed_count}/{total_items} tasks completed."
                            )
                else:
                    async with AsyncSessionLocal() as db:
                        row = await db.get(CandleSyncerConfig, config.id)
                        if row:
                            row.progress_info = {
                                "current": "Aborted/Stopped",
                                "completed": completed_count,
                                "total": total_items,
                                "active_coins": [],
                                "status": "idle"
                            }
                            await db.commit()

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"[Warehouse Syncer] Unexpected error in central loop: {e}", exc_info=True)
            await asyncio.sleep(10)
            
    logger.info("[Warehouse Syncer] Central daemon loop stopped.")


async def run_worker_price_updater(shutdown_event: asyncio.Event, exchange_manager) -> None:
    """
    Background loop that fetches Binance Spot and Futures prices in bulk and caches them locally every 3 seconds.
    """
    import requests
    from app.database.redis_client import GLOBAL_PRICE_CACHE, GLOBAL_PRICE_CACHE_TS

    session = requests.Session()
    session.headers.update({"User-Agent": "SMC-Trading-Dashboard/2.0"})

    logger.info("[Price Syncer] Bulk price updater loop started.")

    while not shutdown_event.is_set():
        try:
            # 1. Fetch Futures Prices in Bulk
            fut_resp = session.get("https://fapi.binance.com/fapi/v1/ticker/price", timeout=5)
            if fut_resp.status_code == 200:
                for item in fut_resp.json():
                    sym = item["symbol"].upper()
                    price = float(item["price"])
                    GLOBAL_PRICE_CACHE[sym] = price
                    GLOBAL_PRICE_CACHE_TS[sym] = time.time()

            # 2. Fetch Spot Prices in Bulk
            spot_resp = session.get("https://api.binance.com/api/v3/ticker/price", timeout=5)
            if spot_resp.status_code == 200:
                for item in spot_resp.json():
                    sym = item["symbol"].upper()
                    price = float(item["price"])
                    # Do NOT overwrite an existing futures price!
                    if sym not in GLOBAL_PRICE_CACHE:
                        GLOBAL_PRICE_CACHE[sym] = price
                        GLOBAL_PRICE_CACHE_TS[sym] = time.time()

        except Exception as e:
            logger.debug(f"[Price Syncer] Failed to fetch bulk prices: {e}")

        try:
            await asyncio.wait_for(shutdown_event.wait(), timeout=3.0)
        except asyncio.TimeoutError:
            pass

    logger.info("[Price Syncer] Bulk price updater loop stopped.")


async def run_exchange_state_sync_loop(shutdown: asyncio.Event, exchange_manager) -> None:
    """
    Background daemon task to sync exchange state (balances, positions, and orders) with DB.
    Recovers stale/phantom orders, flags manual exchange actions, and applies Exchange Truth Override.
    """
    import asyncio
    import logging
    import time
    import json
    from datetime import datetime, timezone
    from sqlalchemy import select, and_, delete
    from app.database.session import AsyncSessionLocal
    from app.database.models import (
        BotConfig, Trade, UserEnvironmentBalance, Settings,
        ExchangeOrderSnapshot, ExchangePositionSnapshot, ExchangeBalanceSnapshot
    )
    from app.core.exchange_manager import clean_symbol_key, _normalize_symbol
    from app.core.notifications import send_notification
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    from ccxt import OrderNotFound
    from app.config import settings

    logger.info("[Exchange Sync] Daemon loop started.")

    while not shutdown.is_set():
        try:
            # Poll for active bots to find which exchange credentials we need to sync
            async with AsyncSessionLocal() as db:
                result_bots = await db.execute(
                    select(BotConfig).where(
                        and_(
                            BotConfig.active == True,
                            BotConfig.mode.in_(["testnet", "live"])
                        )
                    )
                )
                active_bots = result_bots.scalars().all()

                # Get the exchange truth override setting
                res_override = await db.execute(
                    select(Settings).where(Settings.key == "exchange_truth_override")
                )
                override_row = res_override.scalar_one_or_none()
                override_enabled = (override_row.value.lower() == "true") if override_row else True

            if not active_bots:
                try:
                    await asyncio.wait_for(shutdown.wait(), timeout=10.0)
                except asyncio.TimeoutError:
                    pass
                continue

            # Group bots by credentials key: (user_id, exchange, mode, market_type)
            credentials_groups = {}
            for bot in active_bots:
                key = (bot.user_id, bot.exchange, bot.mode, bot.market_type)
                credentials_groups.setdefault(key, []).append(bot)

            for (user_id, exchange, mode, market_type), bots in credentials_groups.items():
                profile_id = f"u_{user_id}" if user_id else "default"

                async with AsyncSessionLocal() as db:
                    conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"
                    # Ensure connection to exchange
                    is_ready = (
                        exchange_manager.is_connected(conn_key)
                        and exchange_manager.get_connection_mode(conn_key) == mode
                    )
                    if not is_ready:
                        from app.core.credentials import get_credentials
                        api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
                        if not api_key or not secret:
                            continue
                        success, _ = exchange_manager.connect(
                            conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                            is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type, validate=False
                        )
                        if not success:
                            continue

                # Run loop executor for blocking CCXT calls
                loop = asyncio.get_event_loop()

                # 1. Sync Balances (Objective 3)
                try:
                    raw_bal = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_balance(conn_key, market_type)
                    )

                    total_bal = 0.0
                    free_bal = 0.0
                    used_bal = 0.0
                    usdt_row = raw_bal.get("USDT") or {}
                    if usdt_row:
                        total_bal = float(usdt_row.get("total") or 0.0)
                        free_bal = float(usdt_row.get("free") or 0.0)
                        used_bal = float(usdt_row.get("used") or 0.0)
                    else:
                        total_bal = float((raw_bal.get("total") or {}).get("USDT") or 0.0)
                        free_bal = float((raw_bal.get("free") or {}).get("USDT") or total_bal)
                        used_bal = total_bal - free_bal

                    raw_info = raw_bal.get("info") or {}
                    if exchange.lower() == "binance" and market_type == "futures":
                        total_wallet = raw_info.get("totalMarginBalance") or raw_info.get("totalWalletBalance")
                        avail_bal = raw_info.get("availableBalance")
                        if total_wallet is not None:
                            total_bal = float(total_wallet)
                        if avail_bal is not None:
                            free_bal = float(avail_bal)
                        used_bal = total_bal - free_bal

                    async with AsyncSessionLocal() as db:
                        res_bal_row = await db.execute(
                            select(UserEnvironmentBalance).where(
                                and_(
                                    UserEnvironmentBalance.user_id == user_id,
                                    UserEnvironmentBalance.mode == mode,
                                    UserEnvironmentBalance.market_type == market_type
                                )
                            )
                        )
                        bal_row = res_bal_row.scalar_one_or_none()
                        if bal_row:
                            bal_row.balance = total_bal
                            bal_row.last_synced_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        else:
                            db.add(UserEnvironmentBalance(
                                user_id=user_id,
                                mode=mode,
                                market_type=market_type,
                                balance=total_bal,
                                last_synced_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            ))

                        # Log Snapshot
                        res_snap = await db.execute(
                            select(ExchangeBalanceSnapshot).where(
                                and_(
                                    ExchangeBalanceSnapshot.user_id == user_id,
                                    ExchangeBalanceSnapshot.exchange == exchange,
                                    ExchangeBalanceSnapshot.mode == mode,
                                    ExchangeBalanceSnapshot.currency == "USDT"
                                )
                            )
                        )
                        snap_row = res_snap.scalar_one_or_none()
                        if snap_row:
                            snap_row.total = total_bal
                            snap_row.free = free_bal
                            snap_row.used = used_bal
                            snap_row.last_synced_at = datetime.now(timezone.utc).replace(tzinfo=None)
                        else:
                            db.add(ExchangeBalanceSnapshot(
                                user_id=user_id,
                                exchange=exchange,
                                mode=mode,
                                currency="USDT",
                                total=total_bal,
                                free=free_bal,
                                used=used_bal,
                                last_synced_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            ))
                        await db.commit()
                        await _invalidate_dashboard_cache(user_id, mode, market_type, profile_id)

                except Exception as bal_err:
                    logger.warning(f"[Exchange Sync] Failed to sync balances for {exchange}: {bal_err}")

                # 2. Sync Positions & Drift Detection (Objective 2 & 5)
                exchange_positions = {}
                try:
                    raw_positions = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_positions(conn_key)
                    )

                    async with AsyncSessionLocal() as db:
                        for p in raw_positions:
                            contracts = float(p.get("contracts") or p.get("size") or p.get("positionAmt") or 0.0)
                            if contracts != 0.0:
                                symbol_cleaned = clean_symbol_key(p.get("symbol") or "")
                                side = (p.get("side") or "").upper()
                                if not side:
                                    side = "LONG" if contracts > 0 else "SHORT"

                                entry_price = float(p.get("entryPrice") or p.get("entry_price") or 0.0)
                                unrealized_pnl = float(p.get("unrealizedPnl") or p.get("unrealisedPnl") or p.get("pnl") or 0.0)
                                leverage = float(p.get("leverage") or 1.0)
                                size = abs(contracts)

                                exchange_positions[(symbol_cleaned, side)] = {
                                    "size": size,
                                    "entry_price": entry_price,
                                    "unrealized_pnl": unrealized_pnl,
                                    "leverage": leverage
                                }

                                res_pos_snap = await db.execute(
                                    select(ExchangePositionSnapshot).where(
                                        and_(
                                            ExchangePositionSnapshot.user_id == user_id,
                                            ExchangePositionSnapshot.exchange == exchange,
                                            ExchangePositionSnapshot.mode == mode,
                                            ExchangePositionSnapshot.symbol == symbol_cleaned,
                                            ExchangePositionSnapshot.side == side
                                        )
                                    )
                                )
                                pos_snap = res_pos_snap.scalar_one_or_none()
                                if pos_snap:
                                    pos_snap.size = size
                                    pos_snap.entry_price = entry_price
                                    pos_snap.unrealized_pnl = unrealized_pnl
                                    pos_snap.leverage = leverage
                                    pos_snap.raw = p
                                    pos_snap.last_synced_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                else:
                                    db.add(ExchangePositionSnapshot(
                                        user_id=user_id,
                                        exchange=exchange,
                                        mode=mode,
                                        symbol=symbol_cleaned,
                                        side=side,
                                        size=size,
                                        entry_price=entry_price,
                                        unrealized_pnl=unrealized_pnl,
                                        leverage=leverage,
                                        raw=p,
                                        last_synced_at=datetime.now(timezone.utc).replace(tzinfo=None)
                                    ))

                        # Clean up resolved position snapshots
                        res_all_pos_snaps = await db.execute(
                            select(ExchangePositionSnapshot).where(
                                and_(
                                    ExchangePositionSnapshot.user_id == user_id,
                                    ExchangePositionSnapshot.exchange == exchange,
                                    ExchangePositionSnapshot.mode == mode
                                )
                            )
                        )
                        all_pos_snaps = res_all_pos_snaps.scalars().all()
                        for ps in all_pos_snaps:
                            if (clean_symbol_key(ps.symbol), ps.side) not in exchange_positions:
                                await db.delete(ps)

                        await db.commit()

                    # Drift Detection & Updates
                    async with AsyncSessionLocal() as db:
                        res_active_trades = await db.execute(
                            select(Trade).where(
                                and_(
                                    Trade.user_id == user_id,
                                    Trade.exchange == exchange,
                                    Trade.mode == mode,
                                    Trade.market_type == market_type,
                                    Trade.status == "OPEN"
                                )
                            )
                        )
                        active_trades = res_active_trades.scalars().all()

                        for trade in active_trades:
                            symbol_cleaned = clean_symbol_key(trade.symbol)
                            side = "LONG" if trade.direction == "LONG" or trade.side == "BUY" else "SHORT"
                            key = (symbol_cleaned, side)

                            if key in exchange_positions:
                                pos_info = exchange_positions[key]
                                
                                # Check size drift
                                if abs(float(trade.quantity) - pos_info["size"]) > 1e-5:
                                    old_qty = trade.quantity
                                    trade.quantity = pos_info["size"]
                                    trade.drift_reason = f"Size drift: DB={old_qty}, Exchange={pos_info['size']}"
                                    trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    trade.manual_action_detected = True
                                    trade.manual_action_details = {
                                        "type": "size_drift",
                                        "old_quantity": old_qty,
                                        "new_quantity": pos_info["size"]
                                    }
                                    db.add(trade)
                                    logger.warning(f"[Exchange Sync] Size drift detected and resolved for trade {trade.id} ({trade.symbol}). DB updated from {old_qty} to {pos_info['size']}.")
                                    await send_notification(
                                        user_id, "MANUAL_ACTION_DETECTED",
                                        f"Size drift resolved on {exchange.upper()} ({mode}) for {trade.symbol}: DB size updated to {pos_info['size']}."
                                    )

                                # Check leverage drift
                                if abs(float(trade.leverage) - pos_info["leverage"]) > 1e-5:
                                    old_lev = trade.leverage
                                    trade.leverage = pos_info["leverage"]
                                    trade.drift_reason = f"Leverage drift: DB={old_lev}, Exchange={pos_info['leverage']}"
                                    trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    trade.manual_action_detected = True
                                    trade.manual_action_details = {
                                        "type": "leverage_drift",
                                        "old_leverage": old_lev,
                                        "new_leverage": pos_info["leverage"]
                                    }
                                    db.add(trade)
                                    logger.warning(f"[Exchange Sync] Leverage drift resolved for trade {trade.id} ({trade.symbol}). DB updated from {old_lev} to {pos_info['leverage']}.")
                                    await send_notification(
                                        user_id, "MANUAL_ACTION_DETECTED",
                                        f"Leverage drift resolved on {exchange.upper()} ({mode}) for {trade.symbol}: DB leverage updated to {pos_info['leverage']}."
                                    )

                        await db.commit()

                except Exception as pos_err:
                    logger.warning(f"[Exchange Sync] Failed to sync positions for {exchange}: {pos_err}")

                # 3. Sync Orders & Stale Order Recovery (Objective 1 & 4)
                try:
                    async with AsyncSessionLocal() as db:
                        res_stale = await db.execute(
                            select(Trade).where(
                                and_(
                                    Trade.user_id == user_id,
                                    Trade.exchange == exchange,
                                    Trade.mode == mode,
                                    Trade.market_type == market_type,
                                    Trade.status.in_(["PLACING", "PENDING_ENTRY"])
                                )
                            )
                        )
                        stale_trades = res_stale.scalars().all()

                        for trade in stale_trades:
                            age = (datetime.now(timezone.utc).replace(tzinfo=None) - trade.opened_at).total_seconds()
                            if age < 30.0:
                                continue

                            o_id = trade.order_id or trade.client_order_id
                            if not o_id:
                                continue

                            try:
                                order_info = await loop.run_in_executor(
                                    None, lambda: exchange_manager.fetch_order(conn_key, o_id, trade.symbol)
                                )
                                o_status = order_info.get("status")

                                if o_status == "closed":
                                    filled_qty = float(order_info.get("filled") or trade.quantity)
                                    expected_qty = float(trade.quantity or 0.0)
                                    if expected_qty > 0.0 and filled_qty < (expected_qty * 0.99):
                                        trade.filled_quantity = filled_qty
                                        trade.drift_reason = "Recovered partially filled stale order"
                                        trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                        db.add(trade)
                                        logger.info(
                                            f"[Exchange Sync] Stale trade {trade.id} partially filled: "
                                            f"{filled_qty}/{expected_qty}. Keeping PENDING_ENTRY."
                                        )
                                        continue

                                    trade.status = "OPEN"
                                    trade.order_id = str(order_info.get("id") or trade.order_id)
                                    trade.entry_price = float(order_info.get("average") or order_info.get("price") or trade.entry_price)
                                    trade.quantity = filled_qty
                                    trade.filled_quantity = filled_qty
                                    trade.drift_reason = "Recovered filled stale order"
                                    trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    db.add(trade)
                                    logger.info(f"[Exchange Sync] Recovered stale trade {trade.id} as OPEN. Filled on exchange.")
                                    await send_notification(
                                        user_id, "ORDER_FILLED",
                                        f"Stale order recovery: Order for {trade.symbol} has filled on {exchange.upper()} ({mode})."
                                    )

                                elif o_status in ("canceled", "cancelled", "expired", "rejected"):
                                    trade.status = "CANCELLED"
                                    trade.exit_reason = _EXIT_REASON_EXCHANGE_CANCEL
                                    trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    trade.drift_reason = f"Stale order cancelled on exchange. CCXT Status: {o_status}"
                                    trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    db.add(trade)
                                    logger.info(f"[Exchange Sync] Cancelled stale trade {trade.id} (matched cancelled exchange order).")

                            except OrderNotFound:
                                trade.status = "FAILED"
                                trade.notes = "Order not found on exchange (phantom trade recovery)"
                                trade.closed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                trade.drift_reason = "Phantom order (not found on exchange)"
                                trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                db.add(trade)
                                logger.warning(f"[Exchange Sync] Phantom trade detected and resolved: Trade {trade.id} marked as FAILED.")
                                await send_notification(
                                    user_id, "API_ERROR",
                                    f"Phantom trade detected: Stale order for {trade.symbol} not found on {exchange.upper()} and cleared."
                                )
                            except Exception as o_fetch_err:
                                logger.debug(f"[Exchange Sync] Order fetch failed for trade {trade.id}: {o_fetch_err}")

                        await db.commit()

                    # Fetch recent orders for snapshots
                    symbols_to_sync = {b.symbol for b in bots}
                    for sym in symbols_to_sync:
                        try:
                            recent_orders = await loop.run_in_executor(
                                None, lambda: exchange_manager.fetch_orders(conn_key, sym, limit=20)
                            )
                            async with AsyncSessionLocal() as db:
                                for o in recent_orders:
                                    o_id = str(o.get("id") or "")
                                    if not o_id:
                                        continue

                                    res_o_snap = await db.execute(
                                        select(ExchangeOrderSnapshot).where(
                                            and_(
                                                ExchangeOrderSnapshot.user_id == user_id,
                                                ExchangeOrderSnapshot.exchange == exchange,
                                                ExchangeOrderSnapshot.mode == mode,
                                                ExchangeOrderSnapshot.order_id == o_id
                                            )
                                        )
                                    )
                                    o_snap = res_o_snap.scalar_one_or_none()

                                    ts_ms = o.get("timestamp")
                                    o_dt = datetime.fromtimestamp(ts_ms / 1000.0, timezone.utc).replace(tzinfo=None) if ts_ms else None

                                    fee_info = o.get("fee")
                                    fee_str = json.dumps(fee_info) if fee_info else None

                                    if o_snap:
                                        o_snap.status = o.get("status")
                                        o_snap.filled = float(o.get("filled") or 0.0)
                                        o_snap.remaining = float(o.get("remaining") or 0.0)
                                        o_snap.average = float(o.get("average") or o.get("price") or 0.0)
                                        o_snap.fee = fee_str
                                        o_snap.last_synced_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    else:
                                        db.add(ExchangeOrderSnapshot(
                                            user_id=user_id,
                                            exchange=exchange,
                                            mode=mode,
                                            symbol=clean_symbol_key(o.get("symbol") or sym),
                                            order_id=o_id,
                                            client_order_id=o.get("clientOrderId"),
                                            side=str(o.get("side") or "").upper(),
                                            price=float(o.get("price") or 0.0) if o.get("price") else None,
                                            amount=float(o.get("amount") or 0.0),
                                            filled=float(o.get("filled") or 0.0),
                                            remaining=float(o.get("remaining") or 0.0),
                                            status=o.get("status"),
                                            type=o.get("type"),
                                            average=float(o.get("average") or o.get("price") or 0.0) if o.get("average") or o.get("price") else None,
                                            fee=fee_str,
                                            timestamp=o_dt,
                                            last_synced_at=datetime.now(timezone.utc).replace(tzinfo=None)
                                        ))
                                await db.commit()
                        except Exception as orders_sync_err:
                            logger.debug(f"[Exchange Sync] Failed to sync order history for {exchange} {sym}: {orders_sync_err}")

                except Exception as main_order_err:
                    logger.warning(f"[Exchange Sync] Stale order recovery error for {exchange}: {main_order_err}")

                # 4. Exchange Truth Override (Objective 7)
                if override_enabled:
                    try:
                        async with AsyncSessionLocal() as db:
                            res_open_trades = await db.execute(
                                select(Trade).where(
                                    and_(
                                        Trade.user_id == user_id,
                                        Trade.exchange == exchange,
                                        Trade.mode == mode,
                                        Trade.market_type == market_type,
                                        Trade.status == "OPEN"
                                    )
                                )
                            )
                            open_trades = res_open_trades.scalars().all()

                            for trade in open_trades:
                                symbol_cleaned = clean_symbol_key(trade.symbol)
                                side = "LONG" if trade.direction == "LONG" or trade.side == "BUY" else "SHORT"
                                key = (symbol_cleaned, side)

                                age = (datetime.now(timezone.utc).replace(tzinfo=None) - trade.opened_at).total_seconds()
                                if age > 300.0 and key not in exchange_positions:
                                    # Do not close live/testnet DB trades from a single
                                    # missing position fetch. Binance testnet can
                                    # intermittently return an empty positions list,
                                    # then return the same position on the next sync.
                                    # Closing here creates a false LOSS followed by an
                                    # orphan position for the same symbol.
                                    logger.warning(
                                        f"[Exchange Sync] Position temporarily missing for trade {trade.id} "
                                        f"({trade.symbol}); keeping DB trade OPEN until repeated/manual reconciliation."
                                    )
                                    trade.drift_reason = "Position temporarily missing on exchange sync"
                                    trade.drift_resolved_at = datetime.now(timezone.utc).replace(tzinfo=None)
                                    db.add(trade)
                                    continue
                            await db.commit()

                    except Exception as override_err:
                        logger.error(f"[Exchange Sync] Exchange Truth Override error: {override_err}")

            # Sleep before next sync tick, checking shutdown event frequently
            try:
                await asyncio.wait_for(shutdown.wait(), timeout=float(getattr(settings, "WS_DASHBOARD_INTERVAL_S", 10.0)))
            except asyncio.TimeoutError:
                pass

        except asyncio.CancelledError:
            break
        except Exception as loop_err:
            logger.error(f"[Exchange Sync] Unexpected error in daemon loop: {loop_err}", exc_info=True)
            try:
                await asyncio.wait_for(shutdown.wait(), timeout=float(getattr(settings, "WS_DASHBOARD_INTERVAL_S", 10.0)))
            except asyncio.TimeoutError:
                pass

    logger.info("[Exchange Sync] Daemon loop stopped.")


# ── Periodic Delisting Checker ─────────────────────────────────────────────────
_last_delisting_check = 0.0
_DELISTING_CHECK_INTERVAL = 3600.0  # Run once per hour


async def check_delisted_symbols(db, exchange_manager) -> None:
    """Hourly check: deactivate bots whose symbols are no longer listed on the exchange.

    For each active bot, verifies the symbol against live Binance market data (spot or futures).
    Bots with delisted symbols are:
      - Deactivated (active=False) with error_message set
      - Notified via WebSocket dashboard alert
      - Notified via professional email to the user
    """
    global _last_delisting_check
    import time as _time
    now = _time.time()
    if now - _last_delisting_check < _DELISTING_CHECK_INTERVAL:
        return
    _last_delisting_check = now

    logger.info("[Worker Delisting Check] Starting hourly symbol delisting check...")

    try:
        from sqlalchemy import select
        from app.database.session import AsyncSessionLocal
        from app.database.models import BotConfig, User
        from app.core.notifications import send_notification, send_system_email
        from app.core.exchange_manager import clean_symbol_key

        # Fetch all active bots
        result = await db.execute(select(BotConfig).where(BotConfig.active == True))  # noqa: E712
        active_bots = result.scalars().all()
        if not active_bots:
            return

        # Load fresh market data once per market_type to reduce API calls
        loop = asyncio.get_event_loop()
        market_cache: dict = {}

        def _load_markets_for(exchange_name: str, market_type: str) -> set:
            cache_key = (exchange_name, market_type)
            if cache_key in market_cache:
                return market_cache[cache_key]
            try:
                symbols = exchange_manager.fetch_markets(
                    exchange_name, market_type=market_type
                )
                result_set = set(symbols)
            except Exception as load_err:
                logger.warning(f"[Worker Delisting Check] Failed to load {exchange_name}/{market_type} markets: {load_err}")
                result_set = set()
            market_cache[cache_key] = result_set
            return result_set

        for bot in active_bots:
            # Only check live/testnet bots; paper bots don't trade on real exchange
            if (bot.mode or "paper") == "paper":
                continue

            exchange_name = (bot.exchange or "binance").lower()
            raw_mt = (bot.market_type or "futures").lower()
            market_type = raw_mt

            s = bot.strategy_settings or {}
            pairs = s.get("pairs") or []

            # Gather all symbols to check for this bot
            symbols_to_check: list[tuple[str, bool]] = []  # (symbol, is_pair_mode)
            if pairs:
                for pair in pairs:
                    if not pair.get("enabled", True) or pair.get("error"):
                        continue  # skip already-disabled pairs
                    sym = pair.get("symbol")
                    pair_mt = pair.get("market_type") or market_type
                    if sym:
                        symbols_to_check.append((sym, True, pair_mt))
            else:
                if not s.get("error"):
                    symbols_to_check.append((bot.symbol, False, market_type))

            delisted_symbols_info = []
            for sym_tuple in symbols_to_check:
                sym, is_pair_mode_flag, sym_mt = sym_tuple if len(sym_tuple) == 3 else (*sym_tuple, market_type)
                if not sym:
                    continue

                # Load fresh market list (cached per exchange+market_type)
                try:
                    active_symbols = await loop.run_in_executor(
                        None, lambda: _load_markets_for(exchange_name, sym_mt)
                    )
                except Exception:
                    continue

                clean_sym = clean_symbol_key(sym)
                if active_symbols and clean_sym not in active_symbols:
                    delisted_symbols_info.append((sym, is_pair_mode_flag, sym_mt, clean_sym))

            if delisted_symbols_info:
                # Delisted symbols found! Process them in one go for this bot.
                logger.warning(
                    f"[Worker Delisting Check] Found delisted symbol(s) in bot {bot.id} / {bot.name}: "
                    f"{[x[0] for x in delisted_symbols_info]} — starting deactivation/notification."
                )

                try:
                    async with AsyncSessionLocal() as local_db:
                        local_bot = await local_db.get(BotConfig, bot.id)
                        if not local_bot:
                            continue

                        # Determine if this is pair mode and calculate enabled_before
                        bot_s = local_bot.strategy_settings or {}
                        bot_pairs = bot_s.get("pairs") or []
                        is_pair_mode = len(bot_pairs) > 0

                        if is_pair_mode:
                            enabled_before = sum(1 for p in bot_pairs if p.get("enabled", True) and not p.get("error"))
                        else:
                            enabled_before = 1 if (local_bot.active and not bot_s.get("error")) else 0

                        new_s = dict(local_bot.strategy_settings or {})
                        delisted_symbols_list = []

                        # We will process each delisted symbol
                        for sym, is_pm, sym_mt, clean_sym in delisted_symbols_info:
                            delisted_symbols_list.append(sym)
                            if is_pair_mode:
                                # Remove the pair from the pairs list
                                new_s["pairs"] = [
                                    p for p in (new_s.get("pairs") or [])
                                    if clean_symbol_key(p.get("symbol", "")) != clean_sym
                                ]
                            else:
                                local_bot.active = False
                                new_s["error"] = True
                                new_s["error_message"] = f"Symbol {sym} delisted on {exchange_name}/{sym_mt}"

                        if is_pair_mode:
                            # If no pairs are left, or all remaining pairs are disabled, deactivate the bot entirely
                            remaining_pairs = new_s.get("pairs", [])
                            all_disabled = len(remaining_pairs) == 0 or all(not p.get("enabled", True) or p.get("error") for p in remaining_pairs)
                            if all_disabled:
                                local_bot.active = False

                        local_bot.strategy_settings = new_s
                        local_db.add(local_bot)
                        await local_db.commit()

                        # Calculate enabled_after
                        if is_pair_mode:
                            enabled_after = sum(1 for p in new_s.get("pairs", []) if p.get("enabled", True) and not p.get("error"))
                        else:
                            enabled_after = 1 if (local_bot.active and not new_s.get("error")) else 0

                        # Get user contact info
                        user_row = await local_db.get(User, local_bot.user_id) if local_bot.user_id else None
                        user_email = getattr(user_row, "email", None)
                        user_name = getattr(user_row, "username", "Trader")

                    # WebSocket notification (single consolidated notice for the bot)
                    delisted_str = ", ".join(delisted_symbols_list)
                    status_str = "pairs have been automatically disabled" if is_pair_mode and local_bot.active else "bot has been automatically deactivated"
                    await send_notification(
                        bot.user_id,
                        "BOT_ERROR",
                        f"🚨 Delisting Alert: {delisted_str} on {exchange_name.capitalize()}. "
                        f"Bot '{bot.name}' {status_str}."
                    )

                    # Professional consolidated email alert
                    if user_email:
                        unique_mts = {x[2] for x in delisted_symbols_info}
                        market_type_str = "/".join(sorted(unique_mts)).capitalize()

                        await send_system_email(
                            recipient_email=user_email,
                            subject=f"Delisting Warning — Bot: {bot.name}",
                            message=(
                                f"Dear {user_name},\n\n"
                                f"We are writing to notify you that the following trading pair(s) in your bot '{bot.name}' have been "
                                f"delisted or are no longer available on {exchange_name.capitalize()} "
                                f"({market_type_str}):\n"
                                f"• {', '.join(delisted_symbols_list)}\n\n"
                                f"Summary of Changes:\n"
                                f"  • Previously Running Coins : {enabled_before}\n"
                                f"  • Removed/Delisted Coins   : {len(delisted_symbols_list)}\n"
                                f"  • Currently Running Coins  : {enabled_after}\n\n"
                                f"Bot Configuration Status:\n"
                                f"  • Bot Name   : {bot.name}\n"
                                f"  • Status     : {'ACTIVE' if local_bot.active else 'DEACTIVATED'}\n"
                                f"  • Mode       : {bot.mode}\n"
                                f"  • Exchange   : {exchange_name.capitalize()}\n\n"
                                f"Action Taken:\n"
                                f"The delisted coin(s) have been automatically removed from the running bot configuration. "
                                f"You can log in to the dashboard to select and add another coin in their place to keep the bot running at full capacity.\n\n"
                                f"RSC Trading Dashboard Team"
                            ),
                            username=user_name
                        )
                except Exception as notify_err:
                    logger.error(f"[Worker Delisting Check] Failed to deactivate/notify for bot {bot.id}: {notify_err}")

    except Exception as err:
        logger.error(f"[Worker Delisting Check] Unexpected error: {err}", exc_info=True)

    logger.info("[Worker Delisting Check] Hourly symbol delisting check complete.")


async def align_open_trades_targets(db, exchange_manager) -> None:
    """Compare open trades' take_profit target with the strategy reward_ratio (R:R) 
    relative to the actual entry_price and stop_loss.
    If there is a difference, dynamically adjust the target (TP) on both DB and exchange (if live/testnet).
    """
    from datetime import datetime, timezone
    from sqlalchemy import select, and_
    from app.database.models import Trade, BotConfig
    from app.core.notifications import send_notification
    import asyncio
    
    try:
        # 1. Fetch all OPEN trades (Spot & Futures across all modes: paper, testnet, live)
        result = await db.execute(
            select(Trade).where(Trade.status == "OPEN")
        )
        open_trades = result.scalars().all()
        if not open_trades:
            return

        loop = asyncio.get_event_loop()

        for trade in open_trades:
            entry = float(trade.entry_price or 0.0)
            sl = float(trade.stop_loss or 0.0)
            current_tp = float(trade.take_profit or 0.0)
            
            if entry <= 0.0 or sl <= 0.0 or entry == sl:
                continue

            # If CEX mode (testnet/live) and futures, fetch the actual average entry price from the exchange position
            # This ensures that we calculate the target TP based on the actual entry price (including slippage) on CEX
            if trade.mode in ("testnet", "live") and (trade.market_type or "futures") == "futures":
                from app.core.exchange_manager import clean_symbol_key
                effective_mt = trade.market_type or "futures"
                profile_id = f"u_{trade.user_id}" if trade.user_id else "default"
                conn_key = f"{trade.exchange or 'binance'}:{profile_id}:{trade.mode}:{effective_mt}"
                
                is_ready = (
                    exchange_manager.is_connected(conn_key)
                    and exchange_manager.get_connection_mode(conn_key) == trade.mode
                )
                if not is_ready:
                    from app.core.credentials import get_credentials
                    api_key, secret, passphrase = await get_credentials(db, profile_id, trade.exchange or "binance", trade.mode)
                    if api_key and secret:
                        exchange_manager.connect(
                            conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                            is_demo=(trade.mode == "testnet"), trading_mode=trade.mode, market_type=effective_mt, validate=False
                        )
                
                try:
                    raw_positions = await loop.run_in_executor(
                        None, lambda: exchange_manager.fetch_positions(conn_key)
                    )
                    symbol_cleaned = clean_symbol_key(trade.symbol)
                    side = "LONG" if trade.direction == "LONG" or trade.side == "BUY" else "SHORT"
                    for p in raw_positions:
                        p_sym = clean_symbol_key(p.get("symbol") or "")
                        p_side = (p.get("side") or "").upper()
                        if not p_side:
                            p_contracts = float(p.get("contracts") or p.get("positionAmt") or 0.0)
                            p_side = "LONG" if p_contracts > 0 else "SHORT"
                        
                        if p_sym == symbol_cleaned and p_side == side:
                            actual_entry = float(p.get("entryPrice") or p.get("entry_price") or 0.0)
                            if actual_entry > 0.0:
                                trade.entry_price = actual_entry
                                entry = actual_entry
                                break
                except Exception as pos_err:
                    logger.warning(f"[Target Alignment] Failed to fetch CEX entry price for {trade.symbol}: {pos_err}")

            # Get bot config and strategy settings to resolve target R:R
            rr = float(trade.risk_reward_ratio or 0.0)
            if rr <= 0.0:
                bot_row = await db.get(BotConfig, trade.bot_id) if trade.bot_id else None
                if bot_row:
                    s = bot_row.strategy_settings or {}
                    rr_val = s.get("reward_ratio") or s.get("rr")
                    if rr_val is not None:
                        try:
                            rr = float(rr_val)
                        except (ValueError, TypeError):
                            pass
                if rr <= 0.0:
                    # Fallback to strategy type defaults
                    strat_id = str(trade.setup_type or "").lower()
                    if "mean_reversion" in strat_id:
                        rr = 3.0
                    elif "liquidity_sweep_reversal" in strat_id:
                        rr = 2.0
                    else:
                        rr = 3.3
                
                # Save the resolved target R:R to the trade record for persistence
                trade.risk_reward_ratio = rr
                db.add(trade)

            # Calculate the expected TP based on R:R
            is_long = trade.direction == "LONG" or str(trade.side).upper() == "BUY"
            risk = abs(entry - sl)
            expected_tp = entry + (rr * risk) if is_long else entry - (rr * risk)
            
            # Round expected TP to appropriate decimal precision
            precision = len(str(entry).split(".")[1]) if "." in str(entry) else 6
            expected_tp = round(expected_tp, min(8, max(4, precision)))

            # Calculate current R:R of the trade based on database values
            sl_dist = abs(entry - sl)
            current_tp_dist = abs(current_tp - entry)
            current_rr = current_tp_dist / sl_dist if sl_dist > 0 else 0.0

            # Only update the target if current R:R is less than target R:R (rr)
            # and the difference in TP price is significant (> 0.005% of entry price)
            is_under_target = current_rr < (rr - 0.005)
            if is_under_target and abs(current_tp - expected_tp) > (entry * 0.00005):
                logger.info(
                    f"[Target Alignment] Mismatch detected for trade {trade.id} ({trade.symbol} {trade.mode}): "
                    f"current_tp={current_tp}, expected_tp={expected_tp} (R:R={rr}). Adjusting target..."
                )
                
                old_tp = trade.take_profit
                trade.take_profit = expected_tp
                db.add(trade)
                
                # If CEX mode (testnet/live), cancel the old CEX TP order and place a new one!
                if trade.mode in ("testnet", "live"):
                    effective_mt = trade.market_type or "futures"
                    profile_id = f"u_{trade.user_id}" if trade.user_id else "default"
                    conn_key = f"{trade.exchange or 'binance'}:{profile_id}:{trade.mode}:{effective_mt}"
                    
                    # Ensure connected
                    is_ready = (
                        exchange_manager.is_connected(conn_key)
                        and exchange_manager.get_connection_mode(conn_key) == trade.mode
                    )
                    if not is_ready:
                        from app.core.credentials import get_credentials
                        api_key, secret, passphrase = await get_credentials(db, profile_id, trade.exchange or "binance", trade.mode)
                        if api_key and secret:
                            exchange_manager.connect(
                                conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
                                is_demo=(trade.mode == "testnet"), trading_mode=trade.mode, market_type=effective_mt, validate=False
                            )
                    
                    # 1. Cancel old CEX TP order if we have its ID
                    orig_tp_id = trade.exchange_tp_order_id
                    if orig_tp_id:
                        try:
                            await loop.run_in_executor(
                                None, lambda: exchange_manager.cancel_order(conn_key, orig_tp_id, trade.symbol)
                            )
                            logger.info(f"[Target Alignment] Cancelled old CEX TP order {orig_tp_id} for trade {trade.id}")
                        except Exception as cex_cancel_err:
                            logger.warning(f"[Target Alignment] Failed to cancel old CEX TP order {orig_tp_id}: {cex_cancel_err}")
                    
                    # 2. Place new CEX TP order
                    close_side = "SELL" if is_long else "BUY"
                    pos_side_label = trade.direction or ("LONG" if is_long else "SHORT")
                    extra_params = {}
                    if effective_mt == "futures":
                        if (trade.exchange or "binance").lower() in ("binance", "bybit"):
                            extra_params["closePosition"] = True
                        else:
                            extra_params["reduceOnly"] = True
                        if (trade.exchange or "binance").lower() == "binance":
                            extra_params["positionSide"] = pos_side_label

                    try:
                        r = await loop.run_in_executor(
                            None,
                            lambda: exchange_manager.create_trigger_order(
                                exchange_id=conn_key, symbol=trade.symbol, side=close_side, qty=float(trade.quantity),
                                trigger_price=float(expected_tp), order_type="take_profit",
                                market_type=effective_mt, leverage=int(trade.leverage or 1),
                                position_side=pos_side_label, params=extra_params
                            )
                        )
                        new_tp_id = r.get("id") or r.get("orderId")
                        trade.exchange_tp_order_id = new_tp_id
                        trade.tp_sl_verified_at = datetime.now(timezone.utc).replace(tzinfo=None) # mark as verified immediately
                        logger.info(f"[Target Alignment] Placed new CEX TP order {new_tp_id} at {expected_tp} for trade {trade.id}")
                    except Exception as cex_place_err:
                        logger.error(f"[Target Alignment] Failed to place new CEX TP order for trade {trade.id}: {cex_place_err}")
                        # If placing the new CEX TP fails, we reset exchange_tp_order_id so verification loop can attempt recovery
                        trade.exchange_tp_order_id = None
                        trade.tp_sl_verified_at = None

                # Commit the updates
                await db.commit()
                
                # Send real-time notifications
                try:
                    await send_notification(
                        trade.user_id, "INFO",
                        f"🎯 Adjusted target (TP) for {trade.symbol} from {old_tp:.6f} to {expected_tp:.6f} to maintain exact {rr} R:R ratio."
                    )
                except Exception:
                    pass
                
                from app.api.v1.dashboard import _invalidate_dashboard_cache
                await _invalidate_dashboard_cache(trade.user_id, trade.mode, trade.market_type or "futures", f"u_{trade.user_id}" if trade.user_id else "default")
    except Exception as general_err:
        logger.error(f"[Target Alignment] Error in target alignment loop: {general_err}", exc_info=True)


async def worker_main() -> None:
    """Main worker coroutine. Polls DB for active bots and manages their lifecycle."""
    # Lazy imports after path is set up
    from app.database.session import AsyncSessionLocal, init_db
    from app.database.models import BotConfig
    from app.core.bot_engine import BotRunner
    from app.core.exchange_manager import ExchangeManager
    from sqlalchemy import select


    logger.info("=" * 60)
    logger.info("SMC Trading Dashboard — Bot Worker Starting")
    logger.info("=" * 60)

    # Initialize DB (creates tables if needed)
    await init_db()
    logger.info("Database ready")

    # Reset tp_sl_recovery_count for all OPEN testnet/live trades on startup.
    # This prevents stale failure counts from a previous container session from
    # triggering an immediate NAKED_SHUTDOWN before orders can be re-synced.
    try:
        from app.database.session import AsyncSessionLocal as _StartupSession
        from app.database.models import Trade as _StartupTrade
        from sqlalchemy import select as _sa_select, update as _sa_update, and_ as _sa_and_
        async with _StartupSession() as _startup_db:
            _reset_stmt = (
                _sa_update(_StartupTrade)
                .where(
                    _sa_and_(
                        _StartupTrade.status == "OPEN",
                        _StartupTrade.mode.in_(["testnet", "live"]),
                        _StartupTrade.tp_sl_recovery_count > 0,
                    )
                )
                .values(tp_sl_recovery_count=0, tp_sl_verified_at=None)
            )
            _result = await _startup_db.execute(_reset_stmt)
            await _startup_db.commit()
            if _result.rowcount:
                logger.info(
                    f"[Worker Startup] Reset tp_sl_recovery_count for {_result.rowcount} "
                    "OPEN trade(s) from previous session to prevent false NAKED_SHUTDOWN on restart."
                )
    except Exception as _startup_reset_err:
        logger.warning(f"[Worker Startup] Could not reset tp_sl_recovery_count: {_startup_reset_err}")

    # Create shared exchange manager (same as main app would use)
    exchange_manager = ExchangeManager()
    logger.info("Exchange manager initialized")

    # Start the centralized WebSocket client manager
    from app.core.websocket_client import websocket_manager
    websocket_manager.start()
    logger.info("WebSocket Client Manager started")

    # Track running bot tasks: {bot_id: (task, stop_event)}
    running: Dict[int, tuple] = {}

    # Graceful shutdown flag
    shutdown = asyncio.Event()

    # Start the central warehouse syncer loop as a background task
    syncer_task = asyncio.create_task(
        run_warehouse_syncer_loop(shutdown, exchange_manager),
        name="warehouse-syncer"
    )

    # Start the exchange state sync loop as a background task
    sync_task = asyncio.create_task(
        run_exchange_state_sync_loop(shutdown, exchange_manager),
        name="exchange-state-sync"
    )

    # Start the bulk price updater loop as a background task
    price_updater_task = asyncio.create_task(
        run_worker_price_updater(shutdown, exchange_manager),
        name="worker-price-updater"
    )

    def _handle_signal(signum, frame):
        logger.info(f"[Worker] Received shutdown signal {signum}")
        shutdown.set()

    try:
        signal.signal(signal.SIGINT, _handle_signal)
        if hasattr(signal, "SIGTERM"):
            signal.signal(signal.SIGTERM, _handle_signal)
    except ValueError:
        pass

    logger.info("Worker ready. Polling for active bots every 5 seconds...")

    while not shutdown.is_set():
        try:
            async with AsyncSessionLocal() as db:
                from app.core.kill_switch import is_kill_switch_active
                if await is_kill_switch_active(db):
                    # Stop all running bot tasks
                    for bot_id in list(running.keys()):
                        task, stop_event = running[bot_id]
                        stop_event.set()
                        if not task.done():
                            task.cancel()
                        running.pop(bot_id)
                        logger.warning(f"[Worker] Stopped active bot {bot_id} because Emergency Kill Switch is active")
                    
                    # Wait and continue to next poll
                    try:
                        await asyncio.wait_for(shutdown.wait(), timeout=5.0)
                    except asyncio.TimeoutError:
                        pass
                    continue

                # Get all bots that should be running
                result = await db.execute(
                    select(BotConfig).where(BotConfig.active == True)  # noqa: E712
                )
                bots = result.scalars().all()
                
                # Check for any bots that have restart_requested: True
                restart_ids = []
                for b in bots:
                    s = b.strategy_settings or {}
                    if s.get("restart_requested"):
                        restart_ids.append(b.id)
                        s_new = dict(s)
                        s_new.pop("restart_requested", None)
                        b.strategy_settings = s_new
                        db.add(b)
                if restart_ids:
                    await db.commit()

                should_run = {b.id for b in bots}
                bot_details = {
                    b.id: {
                        "name": b.name,
                        "symbol": b.symbol,
                        "mode": b.mode
                    }
                    for b in bots
                }
                
                # Automatically process queued pending signals (Section 17)
                await db.commit()  # commit/close any previous transaction state
                await process_pending_signals(db, exchange_manager)

                # Automatically monitor and update active OPEN paper trades (orphans included)
                await process_active_paper_trades(db, exchange_manager)

                # Automatically perform live/testnet position reconciliation (Objectives 1-6)
                await process_position_reconciliation(db, exchange_manager)

                # Dynamically align Take Profit targets with strategy target R:R ratio
                await align_open_trades_targets(db, exchange_manager)

                # Verify TP/SL protection orders exist; recover or emergency-exit naked positions
                await verify_tp_sl_protection(db, exchange_manager)

                # Hourly: deactivate bots whose symbols have been delisted from the exchange
                await check_delisted_symbols(db, exchange_manager)

            # Stop any bots with a restart request
            for bot_id in restart_ids:
                if bot_id in running:
                    task, stop_event = running[bot_id]
                    stop_event.set()
                    if not task.done():
                        task.cancel()
                    running.pop(bot_id)
                    logger.info(f"[Worker] Restarting bot {bot_id} (restart requested)")

            # Start any bots not yet running
            for bot_id in should_run:
                if bot_id not in running:
                    stop_event = asyncio.Event()
                    runner = BotRunner(bot_id, exchange_manager, stop_event)
                    details = bot_details[bot_id]
                    task = asyncio.create_task(
                        runner.run(),
                        name=f"bot-{bot_id}-{details['name']}",
                    )
                    running[bot_id] = (task, stop_event)
                    logger.info(f"[Worker] Started bot {bot_id} ({details['name']} | {details['symbol']} | {details['mode']})")

            # Stop any bots that are no longer active in DB
            for bot_id in list(running.keys()):
                if bot_id not in should_run:
                    task, stop_event = running[bot_id]
                    stop_event.set()
                    if not task.done():
                        task.cancel()
                    running.pop(bot_id)
                    logger.info(f"[Worker] Stopped bot {bot_id} (removed from DB)")

            # Clean up finished tasks
            for bot_id in list(running.keys()):
                task, stop_event = running[bot_id]
                if task.done():
                    exc = task.exception() if not task.cancelled() else None
                    if exc:
                        logger.error(f"[Worker] Bot {bot_id} crashed: {exc}")
                        try:
                            async with AsyncSessionLocal() as db:
                                bot = await db.get(BotConfig, bot_id)
                                if bot:
                                    bot.active = False
                                    settings = dict(bot.strategy_settings or {})
                                    settings["error"] = True
                                    settings["error_message"] = f"Runtime Crash: {str(exc)}"
                                    bot.strategy_settings = settings
                                    db.add(bot)
                                    await db.commit()
                                    from app.core.notifications import send_notification
                                    try:
                                        await send_notification(
                                            bot.user_id,
                                            "BOT_ERROR",
                                            f"Bot {bot_id} ({bot.symbol} {bot.timeframe}) crashed: {exc}"
                                        )
                                    except Exception as ne:
                                        logger.warning(f"Failed to send error notification: {ne}")

                                    # Send system email alert
                                    try:
                                        from app.database.models import User
                                        from app.core.notifications import send_system_email
                                        user_row = await db.get(User, bot.user_id) if bot.user_id else None
                                        if user_row and user_row.email:
                                            await send_system_email(
                                                recipient_email=user_row.email,
                                                subject=f"Bot {bot.name} Runtime Crash Alert",
                                                message=(
                                                    f"Bot Name: {bot.name}\n"
                                                    f"Symbol: {bot.symbol}\n"
                                                    f"Timeframe: {bot.timeframe}\n"
                                                    f"Market Type: {bot.market_type}\n"
                                                    f"Mode: {bot.mode}\n\n"
                                                    f"The bot has crashed with the following error:\n{exc}"
                                                ),
                                                username=user_row.username
                                            )
                                    except Exception as em_err:
                                        logger.warning(f"Failed to send crash email notification: {em_err}")
                        except Exception as dbe:
                            logger.error(f"Failed to save bot crash to db: {dbe}")
                    running.pop(bot_id)
                    logger.info(f"[Worker] Bot {bot_id} task completed, will restart on next poll if still active")

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"[Worker] Poll error: {e}", exc_info=True)

        # Wait 1 second before next poll (or until shutdown)
        try:
            await asyncio.wait_for(shutdown.wait(), timeout=1.0)
        except asyncio.TimeoutError:
            pass

    # Graceful shutdown: stop all running bots
    logger.info(f"[Worker] Stopping {len(running)} running bots...")
    for bot_id, (task, stop_event) in running.items():
        stop_event.set()
        if not task.done():
            task.cancel()
        logger.info(f"[Worker] Bot {bot_id} stop signal sent")

    if running:
        await asyncio.gather(*[t for t, _ in running.values()], return_exceptions=True)

    # Stop the centralized WebSocket client manager gracefully
    logger.info("[Worker] Stopping WebSocket client manager...")
    from app.core.websocket_client import websocket_manager
    await websocket_manager.stop()

    # Cancel and clean up the warehouse syncer loop task
    logger.info("[Worker] Stopping warehouse syncer task...")
    syncer_task.cancel()
    try:
        await syncer_task
    except asyncio.CancelledError:
        pass

    # Cancel and clean up the exchange state syncer task
    logger.info("[Worker] Stopping exchange state syncer task...")
    sync_task.cancel()
    try:
        await sync_task
    except asyncio.CancelledError:
        pass

    # Cancel and clean up the price updater task
    logger.info("[Worker] Stopping bulk price updater task...")
    price_updater_task.cancel()
    try:
        await price_updater_task
    except asyncio.CancelledError:
        pass

    logger.info("[Worker] All bots stopped. Worker shutdown complete.")


def main():
    """Entry point."""
    # Add backend to path if running directly
    import os
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    # If running from backend/app/workers/, go up to backend/
    if backend_dir.endswith("workers"):
        backend_dir = os.path.dirname(os.path.dirname(backend_dir))
    if backend_dir not in sys.path:
        sys.path.insert(0, backend_dir)

    try:
        asyncio.run(worker_main())
    except KeyboardInterrupt:
        logger.info("Worker stopped by user")


if __name__ == "__main__":
    main()
