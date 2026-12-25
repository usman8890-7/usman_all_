"""
Alert and Automation Execution Engines.
Processes live price tickers, evaluates indicator alerts, triggers rules,
performs bot/position automation, prevents execution loops, and broadcasts WS notifications.
"""
from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timezone, timedelta
from typing import Dict, List, Optional, Tuple, Any

import pandas as pd
from sqlalchemy import select, and_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.app_state import exchange_manager, bot_engine
from app.database.session import AsyncSessionLocal
from app.database.models import Alert, AlertHistory, AutomationRule, Trade, BotConfig, NotificationHistory, AuditLog
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)

# Cache of indicator evaluations to limit redundant candle downloads (TTL = 15 seconds)
_indicator_cache: Dict[str, Tuple[Dict[str, Any], float]] = {}


def _resolve_unscoped_price(prices: Dict[str, float], symbol: str) -> float | None:
    """Return a price only when the symbol is unambiguous across market types."""
    sym = symbol.upper()
    if sym in prices:
        return float(prices[sym])

    scoped = [
        float(prices[key])
        for key in (f"SPOT:{sym}", f"FUTURES:{sym}")
        if key in prices and prices[key] is not None
    ]
    if len(scoped) == 1:
        return scoped[0]
    return None


def calculate_rsi(series: pd.Series, period: int = 14) -> pd.Series:
    delta = series.diff()
    gain = delta.where(delta > 0, 0.0)
    loss = -delta.where(delta < 0, 0.0)
    
    avg_gain = gain.rolling(window=period, min_periods=period).mean()
    avg_loss = loss.rolling(window=period, min_periods=period).mean()
    
    # Wilder's smoothing fallback
    for i in range(period, len(series)):
        if pd.isna(avg_gain.iloc[i-1]):
            continue
        avg_gain.iloc[i] = (avg_gain.iloc[i-1] * (period - 1) + gain.iloc[i]) / period
        avg_loss.iloc[i] = (avg_loss.iloc[i-1] * (period - 1) + loss.iloc[i]) / period
        
    rs = avg_gain / avg_loss.replace(0.0, 1e-9)
    return 100 - (100 / (1 + rs))


def calculate_ema(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(span=period, adjust=False).mean()


def calculate_macd(series: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9) -> Tuple[pd.Series, pd.Series, pd.Series]:
    ema_fast = calculate_ema(series, fast)
    ema_slow = calculate_ema(series, slow)
    macd_line = ema_fast - ema_slow
    signal_line = macd_line.ewm(span=signal, adjust=False).mean()
    hist = macd_line - signal_line
    return macd_line, signal_line, hist


class AlertEngine:
    """
    Evaluates active alerts and automation rules on incoming price tickers.
    """

    def __init__(self) -> None:
        self._loop_lock = asyncio.Lock()
        # Prevent automation cascades (loop prevention): symbol -> rule_id -> block_until_timestamp
        self._automation_cooldown_locks: Dict[str, Dict[int, float]] = {}

    async def on_price_update(self, prices: Dict[str, float]) -> None:
        """
        Callback triggered by PriceStreamer whenever new prices are fetched.
        """
        async with self._loop_lock:
            # We wrap execution in a try-finally to prevent locking up the price updates
            try:
                start_time = time.time()
                async with AsyncSessionLocal() as db:
                    # Evaluate alerts
                    await self._evaluate_alerts(db, prices, start_time)
                    # Evaluate automations directly linked to price conditions
                    await self._evaluate_automations(db, prices)
            except Exception as e:
                logger.error(f"[AlertEngine] Error in price update processing: {e}", exc_info=True)

    async def _evaluate_alerts(self, db: AsyncSession, prices: Dict[str, float], event_start_time: float) -> None:
        # Fetch all active alerts
        result = await db.execute(select(Alert).where(Alert.status == "active"))
        active_alerts = result.scalars().all()
        
        if not active_alerts:
            return

        now_dt = datetime.utcnow()

        for alert in active_alerts:
            symbol = alert.symbol.upper()
            current_price = _resolve_unscoped_price(prices, symbol)
            if current_price is None:
                continue
            
            # Check expiration
            if alert.expires_at and alert.expires_at < now_dt:
                alert.status = "expired"
                await db.commit()
                await self._broadcast_alert_update(alert.user_id, alert)
                continue

            # Check alert cooldown
            if alert.last_triggered_at and alert.cooldown_minutes:
                elapsed_cooldown = now_dt - alert.last_triggered_at
                if elapsed_cooldown < timedelta(minutes=alert.cooldown_minutes):
                    continue

            # Check alert criteria
            triggered = await self._check_alert_condition(symbol, alert.condition, current_price, alert.value, alert.secondary_value)
            
            if triggered:
                latency_ms = (time.time() - event_start_time) * 1000.0
                await self._trigger_alert(db, alert, current_price, latency_ms)

    async def _check_alert_condition(self, symbol: str, condition: str, price: float, target: float, secondary_target: Optional[float]) -> bool:
        cond = condition.lower()
        
        # 1. Simple price conditions (evaluates instantly)
        if cond == "price_above" or cond == "price-above":
            return price > target
        elif cond == "price_below" or cond == "price-below":
            return price < target
        elif cond == "price_cross" or cond == "price-cross":
            # Treat as crossing target (since we don't have historical ticks in memory, evaluate as above/below proximity)
            return abs(price - target) / target < 0.001

        # 2. Indicator conditions (requires historical candles, cached for 15s)
        indicators = await self._get_cached_indicators(symbol)
        if not indicators:
            return False

        if cond == "percentage_change" or cond == "pct_change" or cond == "percentage-change":
            # Check daily change %
            return abs(indicators.get("change_24h", 0.0)) >= target
        elif cond == "volume_spike" or cond == "volume-spike":
            # Volume vs average volume
            return indicators.get("volume_ratio", 1.0) >= target
        elif cond == "rsi":
            rsi_val = indicators.get("rsi")
            if rsi_val is None:
                return False
            # Check if rsi crossed or breached target
            if target >= 50: # Check overbought
                return rsi_val >= target
            else: # Check oversold
                return rsi_val <= target
        elif cond == "rsi_overbought":
            rsi_val = indicators.get("rsi")
            return rsi_val is not None and rsi_val >= target
        elif cond == "rsi_oversold":
            rsi_val = indicators.get("rsi")
            return rsi_val is not None and rsi_val <= target
        elif cond == "ema_cross" or cond == "ema-cross":
            # ema_short = target, ema_long = secondary_target
            fast_period = int(target)
            slow_period = int(secondary_target or 50)
            fast_ema = indicators.get(f"ema_{fast_period}")
            slow_ema = indicators.get(f"ema_{slow_period}")
            if fast_ema is None or slow_ema is None:
                return False
            # Golden Cross or Death Cross detection (within 0.05% proximity)
            return abs(fast_ema - slow_ema) / slow_ema < 0.0005
        elif cond == "macd_cross" or cond == "macd-cross":
            macd_hist = indicators.get("macd_hist")
            macd_line = indicators.get("macd_line")
            # Trigger when MACD line crosses Signal line (histogram flips signs or near 0)
            return macd_hist is not None and abs(macd_hist) < 0.05
        elif cond == "breakout":
            # Breakout: price exceeds highest high of N candles
            highest_high = indicators.get("highest_high")
            return highest_high is not None and price > highest_high
        elif cond == "breakdown":
            # Breakdown: price drops below lowest low of N candles
            lowest_low = indicators.get("lowest_low")
            return lowest_low is not None and price < lowest_low

        return False

    async def _get_cached_indicators(self, symbol: str) -> Optional[Dict[str, Any]]:
        now = time.time()
        if symbol in _indicator_cache:
            data, ts = _indicator_cache[symbol]
            if now - ts < 15.0: # 15-second cache TTL
                return data

        # Calculate indicators from historical candle sync
        try:
            from app.core.candle_cache import sync_ohlcv_from_exchange
            # Fetch 100 hourly candles
            df = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: sync_ohlcv_from_exchange(
                    exchange_manager=exchange_manager,
                    exchange_id="binance",
                    symbol=symbol,
                    timeframe="1h",
                    days=10,
                    market_type="futures",
                )
            )
            if df.empty or len(df) < 30:
                return None

            close_prices = df["close"]
            volumes = df["volume"]
            highs = df["high"]
            lows = df["low"]

            # Technical indicator calculations
            rsi_series = calculate_rsi(close_prices, 14)
            macd_line, signal_line, macd_hist = calculate_macd(close_prices, 12, 26, 9)
            
            ema9 = calculate_ema(close_prices, 9)
            ema20 = calculate_ema(close_prices, 20)
            ema50 = calculate_ema(close_prices, 50)
            ema200 = calculate_ema(close_prices, 200)

            # Daily change %
            price_now = close_prices.iloc[-1]
            price_24h_ago = close_prices.iloc[-24] if len(close_prices) >= 24 else close_prices.iloc[0]
            change_24h = ((price_now - price_24h_ago) / price_24h_ago) * 100.0

            # Average volume ratio
            avg_vol = volumes.rolling(window=20).mean().iloc[-1]
            volume_ratio = volumes.iloc[-1] / max(avg_vol, 1e-9)

            # Breakouts (last 20 candles)
            highest_high = highs.iloc[-21:-1].max() if len(highs) >= 21 else highs.max()
            lowest_low = lows.iloc[-21:-1].min() if len(lows) >= 21 else lows.min()

            indicators = {
                "rsi": rsi_series.iloc[-1],
                "macd_line": macd_line.iloc[-1],
                "macd_signal": signal_line.iloc[-1],
                "macd_hist": macd_hist.iloc[-1],
                "ema_9": ema9.iloc[-1],
                "ema_20": ema20.iloc[-1],
                "ema_50": ema50.iloc[-1],
                "ema_200": ema200.iloc[-1],
                "change_24h": change_24h,
                "volume_ratio": volume_ratio,
                "highest_high": highest_high,
                "lowest_low": lowest_low
            }

            _indicator_cache[symbol] = (indicators, now)
            return indicators

        except Exception as e:
            logger.warning(f"[AlertEngine] Indicator generation failed for {symbol}: {e}")
            return None

    async def _trigger_alert(self, db: AsyncSession, alert: Alert, price: float, latency_ms: float) -> None:
        now_dt = datetime.utcnow()
        alert.triggered_at = now_dt
        alert.last_triggered_at = now_dt
        alert.triggered_price = price
        alert.trigger_count += 1
        
        if not alert.recurring:
            alert.status = "triggered"

        # Log to AlertHistory
        message = f"Alert Triggered: {alert.symbol} {alert.condition} {alert.value} at price {price}"
        history = AlertHistory(
            alert_id=alert.id,
            message=message,
            symbol=alert.symbol,
            price=price,
            trigger_price=price,
            trigger_value=alert.value,
            condition_type=alert.condition,
            timestamp=now_dt,
            priority=alert.priority,
            execution_latency_ms=latency_ms,
            user_id=alert.user_id
        )
        db.add(history)
        
        # Log Audit Log
        audit = AuditLog(
            user_id=alert.user_id,
            action="ALERT_TRIGGERED",
            resource="alert",
            resource_id=str(alert.id),
            details={
                "symbol": alert.symbol,
                "condition": alert.condition,
                "triggered_price": price,
                "latency_ms": latency_ms
            }
        )
        db.add(audit)
        await db.commit()

        # WS Broadcast
        await ws_manager.send_to_user(alert.user_id, {
            "type": "alert_triggered",
            "alertId": alert.id,
            "symbol": alert.symbol,
            "triggeredPrice": price,
            "message": message,
            "priority": alert.priority,
            "timestamp": now_dt.isoformat()
        })

        logger.info(f"[AlertEngine] Triggered alert {alert.id} ({alert.symbol} {alert.condition}) at price {price}")

        # Check if there are active automation rules linked to this triggered alert
        await self._trigger_linked_automations(db, alert.user_id, alert.symbol, "alert_triggered", price)

    async def _evaluate_automations(self, db: AsyncSession, prices: Dict[str, float]) -> None:
        # Fetch active automations that evaluate on price conditions directly
        result = await db.execute(
            select(AutomationRule).where(
                and_(
                    AutomationRule.status == "active",
                    AutomationRule.trigger.in_(["price_above", "price_below", "pct_change"])
                )
            )
        )
        rules = result.scalars().all()
        for rule in rules:
            sym = (rule.trigger_symbol or "").upper()
            current_price = _resolve_unscoped_price(prices, sym) if sym else None
            if current_price is None:
                continue
            trigger_met = False

            if rule.trigger == "price_above" and rule.trigger_value is not None:
                trigger_met = current_price > rule.trigger_value
            elif rule.trigger == "price_below" and rule.trigger_value is not None:
                trigger_met = current_price < rule.trigger_value
            elif rule.trigger == "pct_change" and rule.trigger_value is not None:
                # Compare vs daily change
                indicators = await self._get_cached_indicators(sym)
                if indicators:
                    trigger_met = abs(indicators.get("change_24h", 0.0)) >= rule.trigger_value

            if trigger_met:
                await self._execute_automation_rule(db, rule, current_price)

    async def _trigger_linked_automations(self, db: AsyncSession, user_id: int, symbol: str, trigger_type: str, price: float) -> None:
        # Find active rules triggered by 'alert_triggered'
        result = await db.execute(
            select(AutomationRule).where(
                and_(
                    AutomationRule.user_id == user_id,
                    AutomationRule.status == "active",
                    AutomationRule.trigger == trigger_type
                )
            )
        )
        rules = result.scalars().all()
        for rule in rules:
            # If a trigger symbol is specified, filter by symbol
            if rule.trigger_symbol and rule.trigger_symbol.upper() != symbol.upper():
                continue
            await self._execute_automation_rule(db, rule, price)

    async def _execute_automation_rule(self, db: AsyncSession, rule: AutomationRule, trigger_price: float) -> None:
        # Check global emergency kill switch
        from app.core.kill_switch import is_kill_switch_active
        if await is_kill_switch_active(db):
            logger.warning(f"[AlertEngine] Automation rule execution BLOCKED: GLOBAL EMERGENCY KILL SWITCH IS ACTIVE.")
            return

        now = time.time()
        now_dt = datetime.utcnow()

        # Cooldown guard
        if rule.last_executed_at and rule.cooldown_minutes:
            elapsed = now_dt - rule.last_executed_at
            if elapsed < timedelta(minutes=rule.cooldown_minutes):
                return

        # Loop Prevention Lock
        symbol_key = (rule.trigger_symbol or "global").upper()
        if symbol_key not in self._automation_cooldown_locks:
            self._automation_cooldown_locks[symbol_key] = {}
        
        last_exec_ts = self._automation_cooldown_locks[symbol_key].get(rule.id, 0.0)
        if now - last_exec_ts < 10.0: # Absolute block to prevent automated loops in under 10 seconds
            logger.warning(f"[AlertEngine] Loop prevented on automation rule {rule.id} ({rule.name}) for {symbol_key}!")
            return
            
        self._automation_cooldown_locks[symbol_key][rule.id] = now

        rule.last_triggered_at = now_dt
        rule.last_executed_at = now_dt
        rule.trigger_count += 1

        logger.info(f"[AlertEngine] Executing automation rule {rule.id} ({rule.name}) via action: {rule.action}")

        success = False
        error_msg = None

        try:
            success, error_msg = await self._perform_action(db, rule.user_id, rule.action, rule.action_target)
        except Exception as exc:
            success = False
            error_msg = str(exc)
            logger.error(f"[AlertEngine] Automation action execution failed: {exc}", exc_info=True)

        rule.execution_status = "success" if success else "error"
        rule.execution_error = error_msg

        # Add Audit log
        audit = AuditLog(
            user_id=rule.user_id,
            action="AUTOMATION_EXECUTED",
            resource="automation_rule",
            resource_id=str(rule.id),
            details={
                "name": rule.name,
                "action": rule.action,
                "action_target": rule.action_target,
                "success": success,
                "error": error_msg
            }
        )
        db.add(audit)

        # Notify user server-side
        notify = NotificationHistory(
            user_id=rule.user_id,
            title=f"Automation Executed: {rule.name}",
            message=f"Action '{rule.action}' target '{rule.action_target}' status: {'SUCCESS' if success else f'FAILED ({error_msg})'}",
            read=False,
            created_at=now_dt
        )
        db.add(notify)
        await db.commit()

        # WebSocket push
        event_name = "automation_executed" if success else "automation_failed"
        await ws_manager.send_to_user(rule.user_id, {
            "type": event_name,
            "ruleId": rule.id,
            "name": rule.name,
            "action": rule.action,
            "success": success,
            "error": error_msg,
            "timestamp": now_dt.isoformat()
        })

    async def _perform_action(self, db: AsyncSession, user_id: int, action: str, target: Optional[str]) -> Tuple[bool, str]:
        act = action.lower()
        
        # ── Start / Stop / Restart Bot ──
        if act in ("start_bot", "stop_bot", "restart_bot"):
            if not target:
                return False, "Target bot config ID or name is required"
            
            # Find bot by ID or Name
            bot = None
            if target.isdigit():
                bot = await db.get(BotConfig, int(target))
            else:
                stmt = select(BotConfig).where(and_(BotConfig.user_id == user_id, BotConfig.name == target))
                res = await db.execute(stmt)
                bot = res.scalar_one_or_none()

            if not bot:
                return False, f"Bot '{target}' not found"

            if act == "start_bot":
                bot.active = True
                await db.commit()
                success, msg = bot_engine.start_bot(bot.id)
                return success, msg
            elif act == "stop_bot":
                bot.active = False
                await db.commit()
                success, msg = bot_engine.stop_bot(bot.id)
                return success, msg
            elif act == "restart_bot":
                bot.active = False
                await db.commit()
                bot_engine.stop_bot(bot.id)
                await asyncio.sleep(1)
                bot.active = True
                await db.commit()
                success, msg = bot_engine.start_bot(bot.id)
                return success, msg

        # ── Stop All Bots ──
        elif act == "stop_all_bots":
            stmt = select(BotConfig).where(and_(BotConfig.user_id == user_id, BotConfig.active == True))
            res = await db.execute(stmt)
            active_bots = res.scalars().all()
            stopped_count = 0
            for bot in active_bots:
                bot.active = False
                bot_engine.stop_bot(bot.id)
                stopped_count += 1
            await db.commit()
            return True, f"Stopped {stopped_count} active bot(s)"

        # ── Close Position ──
        elif act == "close_position":
            if not target:
                return False, "Target symbol is required to close position"
            
            # Look up open trade for this user and symbol
            stmt = select(Trade).where(
                and_(
                    Trade.user_id == user_id,
                    Trade.symbol == target.upper(),
                    Trade.status == "OPEN"
                )
            )
            res = await db.execute(stmt)
            open_trade = res.scalar_one_or_none()
            if not open_trade:
                return True, f"No open position found for {target.upper()}"

            # Execute full close
            success, msg = await self._execute_position_close(db, open_trade)
            return success, msg

        # ── Close All Positions ──
        elif act == "close_all_positions":
            stmt = select(Trade).where(
                and_(
                    Trade.user_id == user_id,
                    Trade.status == "OPEN"
                )
            )
            res = await db.execute(stmt)
            open_trades = res.scalars().all()
            if not open_trades:
                return True, "No open positions to close"

            closed = 0
            errors = []
            for t in open_trades:
                ok, err = await self._execute_position_close(db, t)
                if ok:
                    closed += 1
                else:
                    errors.append(f"{t.symbol}: {err}")
            
            if errors:
                return False, f"Closed {closed} positions, failed some: {', '.join(errors)}"
            return True, f"Closed all {closed} positions"

        # ── Emergency Stop ──
        elif act == "emergency_stop":
            # 1. Stop all bots
            stmt_bots = select(BotConfig).where(and_(BotConfig.user_id == user_id, BotConfig.active == True))
            res_bots = await db.execute(stmt_bots)
            for bot in res_bots.scalars().all():
                bot.active = False
                bot_engine.stop_bot(bot.id)

            # 2. Close all positions
            stmt_trades = select(Trade).where(and_(Trade.user_id == user_id, Trade.status == "OPEN"))
            res_trades = await db.execute(stmt_trades)
            closed = 0
            for t in res_trades.scalars().all():
                ok, _ = await self._execute_position_close(db, t)
                if ok:
                    closed += 1
            await db.commit()
            return True, f"Emergency Stop executed: stopped all bots and closed {closed} open positions"

        # ── Send Notification ──
        elif act == "send_notification":
            # Handled by default parent notification trigger
            return True, "Notification sent"

        return False, f"Unsupported automation action: {action}"

    async def _execute_position_close(self, db: AsyncSession, trade: Trade) -> Tuple[bool, str]:
        """
        Mimics close_position logic from positions.py to place orders on CCXT and write to DB
        """
        try:
            mode = (trade.mode or "paper").lower()
            symbol = trade.symbol
            qty = float(trade.quantity or 0.0)

            if mode in ("testnet", "live"):
                # Place order on exchange
                close_side = "SELL" if (trade.direction == "LONG" or str(trade.side).upper() == "BUY") else "BUY"
                params = {"reduceOnly": True}
                if trade.exchange.lower() == "binance" and trade.market_type == "futures":
                    params["positionSide"] = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
                
                await asyncio.get_event_loop().run_in_executor(
                    None,
                    lambda: exchange_manager.create_order(
                        exchange_id=trade.exchange,
                        symbol=symbol,
                        side=close_side,
                        qty=qty,
                        price=None,
                        order_type="market",
                        params=params,
                        market_type=trade.market_type,
                        leverage=int(trade.leverage or 1)
                    )
                )

            # Fetch closing price
            try:
                close_price = await asyncio.get_event_loop().run_in_executor(
                    None, exchange_manager.fetch_price, trade.exchange, symbol
                )
            except Exception:
                close_price = float(trade.entry_price)

            close_price = float(close_price)
            entry = float(trade.entry_price)
            raw_pnl = (close_price - entry) * qty if str(trade.side).upper() == "BUY" else (entry - close_price) * qty
            fee = entry * qty * 0.001 * 2
            net_pnl = raw_pnl - fee

            trade.exit_price = close_price
            trade.status = "WIN" if raw_pnl > 0 else "LOSS"
            trade.exit_reason = "AUTOMATED"
            trade.pnl = round(raw_pnl, 4)
            trade.fee_paid = round(fee, 6)
            trade.net_pnl = round(net_pnl, 4)
            trade.closed_at = datetime.utcnow()
            trade.mark_price = close_price

            if trade.user_id:
                from app.database.models import UserEnvironmentBalance
                from sqlalchemy import select, and_
                res_bal = await self.db.execute(
                    select(UserEnvironmentBalance).where(
                        and_(
                            UserEnvironmentBalance.user_id == trade.user_id,
                            UserEnvironmentBalance.mode == mode,
                            UserEnvironmentBalance.market_type == (trade.market_type or "futures"),
                        )
                    )
                )
                bal_row = res_bal.scalar_one_or_none()
                if bal_row:
                    released_principal = (entry * qty) if mode == "paper" and (trade.market_type or "futures") == "spot" else 0.0
                    bal_row.balance = float(bal_row.balance) + net_pnl + released_principal

            # WS push for position update
            await ws_manager.send_to_user(trade.user_id, {
                "type": "position_update",
                "user_id": trade.user_id,
                "symbol": symbol,
                "size": 0.0,
                "entry_price": 0.0,
                "direction": trade.direction,
                "mode": mode,
            })

            return True, f"Closed position {symbol} at {close_price}"

        except Exception as e:
            return False, str(e)

    async def _broadcast_alert_update(self, user_id: int, alert: Alert) -> None:
        try:
            await ws_manager.send_to_user(user_id, {
                "type": "alert_updated",
                "alertId": alert.id,
                "symbol": alert.symbol,
                "status": alert.status
            })
        except Exception as e:
            logger.warning(f"Could not broadcast alert update: {e}")


# Singleton instances
alert_engine = AlertEngine()
