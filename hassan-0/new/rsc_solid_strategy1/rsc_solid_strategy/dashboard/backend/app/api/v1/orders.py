"""Orders API: manual order placement and cancellation with open orders query.

Phase 8D.1 Enhancements:
  - Risk Enforcement Guard: global_stop, daily drawdown, max positions, max exposure
  - Attached TP/SL protection orders created immediately after entry fill
  - Advanced order types: stop_market, stop_limit, trailing_stop
  - WebSocket broadcast of position_protection_update events
"""
from __future__ import annotations

import asyncio
import logging
import json
from datetime import datetime, timezone, date as _date
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import Trade, User, ExchangeOrderSnapshot, UserProfileState, UserEnvironmentBalance
from app.database.schemas import (
    ManualOrderRequest, ManualOrderResponse,
    CancelOrderRequest, CancelOrderResponse,
    ExchangeOrderSnapshotResponse,
)
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.core.credentials import get_credentials
from app.app_state import exchange_manager
from app.ws.connection_manager import manager as ws_manager
from app.core.exchange_manager import clean_symbol_key, _normalize_symbol

logger = logging.getLogger(__name__)
router = APIRouter()


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _utcfromtimestamp_naive(ts: float) -> datetime:
    return datetime.fromtimestamp(ts, timezone.utc).replace(tzinfo=None)


# ─────────────────────────────────────────────────────────────────────────────
# Risk Enforcement Guard
# ─────────────────────────────────────────────────────────────────────────────

async def _enforce_risk_limits(
    db: AsyncSession,
    user: User,
    req: ManualOrderRequest,
    current_price: float,
    mode: str,
    market_type: str,
) -> None:
    """Enforce all risk limits before any order is placed.

    Raises HTTPException 403 if any limit is violated.
    Reads risk_settings from UserProfileState.risk_settings JSON blob.
    """
    # Load user's risk settings
    profile_result = await db.execute(
        select(UserProfileState).where(UserProfileState.user_id == user.id)
    )
    profile = profile_result.scalar_one_or_none()
    risk_settings: dict = {}
    if profile and profile.risk_settings:
        risk_settings = dict(profile.risk_settings)

    # ── 1. Global Stop ──────────────────────────────────────────────────────
    if risk_settings.get("global_stop") is True:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RISK BLOCK: Global Stop is active. All manual orders are halted. "
                   "Disable Global Stop in Risk Controls before placing orders.",
        )

    # ── 2. Daily Drawdown Halt ──────────────────────────────────────────────
    daily_drawdown_limit_pct = float(risk_settings.get("daily_drawdown_limit_pct", 0.0) or 0.0)
    daily_drawdown_limit_usd = float(risk_settings.get("daily_drawdown_limit_usd", 0.0) or 0.0)
    if daily_drawdown_limit_pct > 0 or daily_drawdown_limit_usd > 0:
        today_start = datetime.combine(_date.today(), datetime.min.time())
        today_pnl_result = await db.execute(
            select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
                Trade.user_id == user.id,
                Trade.closed_at >= today_start,
                Trade.status.in_(["WIN", "LOSS"]),
            )
        )
        today_pnl = float(today_pnl_result.scalar() or 0.0)
        # Negative PnL = loss
        if daily_drawdown_limit_usd > 0 and today_pnl < -daily_drawdown_limit_usd:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"RISK BLOCK: Daily drawdown limit exceeded. "
                    f"Today's realized loss: ${abs(today_pnl):.2f} "
                    f"exceeds limit of ${daily_drawdown_limit_usd:.2f}. "
                    "Reset or increase your daily drawdown limit in Risk Controls."
                ),
            )
        if daily_drawdown_limit_pct > 0:
            # Estimate account size from UserEnvironmentBalance
            from app.api.v1.dashboard import get_user_balance
            account_balance = await get_user_balance(db, user.id, mode, market_type)
            if account_balance > 0:
                loss_pct = (abs(today_pnl) / account_balance) * 100.0
                if today_pnl < 0 and loss_pct >= daily_drawdown_limit_pct:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail=(
                            f"RISK BLOCK: Daily drawdown limit exceeded. "
                            f"Today's loss: {loss_pct:.1f}% exceeds limit of {daily_drawdown_limit_pct:.1f}%. "
                            "Reset or increase your daily drawdown limit in Risk Controls."
                        ),
                    )

    # ── 3. Max Open Positions ───────────────────────────────────────────────
    max_positions = int(risk_settings.get("max_positions", 0) or 0)
    if max_positions > 0:
        open_count_result = await db.execute(
            select(func.count(Trade.id)).where(
                Trade.user_id == user.id,
                Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING"]),
                Trade.mode == mode,
                Trade.market_type == market_type,
            )
        )
        open_count = int(open_count_result.scalar() or 0)
        if open_count >= max_positions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"RISK BLOCK: Maximum open positions reached ({open_count}/{max_positions}). "
                    "Close existing positions or increase your max positions limit in Risk Controls."
                ),
            )

    # ── 4. Max Exposure ─────────────────────────────────────────────────────
    max_exposure_pct = float(risk_settings.get("max_exposure_pct", 0.0) or 0.0)
    if max_exposure_pct > 0:
        open_trades_result = await db.execute(
            select(Trade).where(
                Trade.user_id == user.id,
                Trade.status.in_(["OPEN", "PENDING_ENTRY", "PLACING"]),
                Trade.mode == mode,
                Trade.market_type == market_type,
            )
        )
        open_trades = open_trades_result.scalars().all()
        total_exposure = sum(
            float(t.quantity or 0.0) * float(t.entry_price or 0.0)
            for t in open_trades
        )
        # Add the proposed new order's notional exposure
        new_order_notional = float(req.quantity) * float(current_price or 0.0)
        total_exposure += new_order_notional

        # Get account balance
        from app.api.v1.dashboard import get_user_balance
        account_balance = await get_user_balance(db, user.id, mode, market_type)

        if account_balance > 0:
            exposure_pct = (total_exposure / account_balance) * 100.0
            if exposure_pct >= max_exposure_pct:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        f"RISK BLOCK: Max exposure limit would be exceeded. "
                        f"Projected exposure: {exposure_pct:.1f}% exceeds limit of {max_exposure_pct:.1f}%. "
                        "Reduce position size or increase your max exposure limit in Risk Controls."
                    ),
                )


# ─────────────────────────────────────────────────────────────────────────────
# TP/SL Protection Placement
# ─────────────────────────────────────────────────────────────────────────────

async def _compute_protection_status(trade: Trade) -> str:
    """Compute protection badge: protected | partial | unprotected."""
    raw_mode = getattr(trade, "mode", None)
    mode = raw_mode.lower() if isinstance(raw_mode, str) and raw_mode else "unknown"
    if mode in ("testnet", "live"):
        has_tp = bool(trade.exchange_tp_order_id)
        has_sl = bool(trade.exchange_sl_order_id)
    elif mode == "paper":
        has_tp = bool(trade.take_profit and trade.take_profit > 0)
        has_sl = bool(trade.stop_loss and trade.stop_loss > 0)
    else:
        has_tp = bool(getattr(trade, "exchange_tp_order_id", None)) or bool(
            getattr(trade, "take_profit", 0.0) and trade.take_profit > 0
        )
        has_sl = bool(getattr(trade, "exchange_sl_order_id", None)) or bool(
            getattr(trade, "stop_loss", 0.0) and trade.stop_loss > 0
        )
    if has_tp and has_sl:
        return "protected"
    if has_tp or has_sl:
        return "partial"
    return "unprotected"


def _extract_spot_oco_order_ids(result: dict) -> tuple[Optional[str], Optional[str]]:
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
    fallback = result.get("listOrderId") or result.get("orderListId")
    if fallback:
        tp_id = tp_id or str(fallback)
        sl_id = sl_id or str(fallback)
    return tp_id, sl_id


async def _place_protection_orders_paper(
    db: AsyncSession,
    trade: Trade,
    take_profit: Optional[float],
    stop_loss: Optional[float],
    user_id: int,
) -> tuple[str, str, str]:
    """Store TP/SL on paper trade record. Returns (tp_status, sl_status, protection_status)."""
    if take_profit is not None and take_profit > 0:
        trade.take_profit = float(take_profit)
    if stop_loss is not None and stop_loss > 0:
        trade.stop_loss = float(stop_loss)
    await db.commit()
    await db.refresh(trade)

    protection_status = await _compute_protection_status(trade)
    tp_status = "set" if (take_profit and take_profit > 0) else "none"
    sl_status = "set" if (stop_loss and stop_loss > 0) else "none"
    return tp_status, sl_status, protection_status


async def _place_protection_orders_live(
    db: AsyncSession,
    trade: Trade,
    exchange_id: str,
    exchange: str,
    mode: str,
    market_type: str,
    symbol: str,
    side: str,
    quantity: float,
    leverage: int,
    margin_mode: str,
    take_profit: Optional[float],
    stop_loss: Optional[float],
    user_id: int,
) -> tuple[str, Optional[str], str, Optional[str], str]:
    """Place TP and SL orders on the exchange after entry fill.

    Returns (tp_status, tp_order_id, sl_status, sl_order_id, protection_status).
    """
    # Determine the closing side
    close_side = "SELL" if side.upper() == "BUY" else "BUY"

    tp_order_id: Optional[str] = None
    sl_order_id: Optional[str] = None
    tp_status = "none"
    sl_status = "none"

    # Position side for Binance hedge mode
    position_side = "LONG" if side.upper() == "BUY" else "SHORT"
    extra_params = {}
    if market_type == "futures":
        if exchange.lower() in ("binance", "bybit"):
            extra_params["closePosition"] = True
        else:
            extra_params["reduceOnly"] = True
        if exchange.lower() == "binance":
            extra_params["positionSide"] = position_side

    if market_type == "spot" and take_profit and stop_loss:
        try:
            loop = asyncio.get_event_loop()
            oco_result = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_spot_oco_order(
                    exchange_id=exchange_id,
                    symbol=symbol,
                    side=close_side,
                    qty=quantity,
                    take_profit=float(take_profit),
                    stop_loss=float(stop_loss),
                ),
            )
            tp_order_id, sl_order_id = _extract_spot_oco_order_ids(oco_result or {})
            trade.exchange_tp_order_id = tp_order_id
            trade.exchange_sl_order_id = sl_order_id
            trade.take_profit = float(take_profit)
            trade.stop_loss = float(stop_loss)
            trade.tp_sl_verified_at = _utcnow_naive()
            await db.commit()
            await db.refresh(trade)
            protection_status = await _compute_protection_status(trade)
            return "placed", tp_order_id, "placed", sl_order_id, protection_status
        except Exception as e:
            logger.warning(f"[Orders] Spot OCO placement failed for trade {trade.id}: {e}")
            trade.notes = (
                f"{str(trade.notes or '').strip()} spot_oco_failed:{e}"
            ).strip()
            trade.tp_sl_recovery_count = int(trade.tp_sl_recovery_count or 0) + 1
            trade.take_profit = float(take_profit)
            trade.stop_loss = float(stop_loss)
            await db.commit()
            await db.refresh(trade)
            protection_status = await _compute_protection_status(trade)
            return "failed", None, "failed", None, protection_status

    if take_profit is not None and take_profit > 0:
        try:
            loop = asyncio.get_event_loop()
            tp_result = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=exchange_id,
                    symbol=symbol,
                    side=close_side,
                    qty=quantity,
                    trigger_price=float(take_profit),
                    order_type="take_profit",
                    market_type=market_type,
                    leverage=leverage,
                    margin_mode=margin_mode,
                    position_side=position_side,
                    params=extra_params,
                ),
            )
            tp_order_id = str(tp_result.get("id") or "")
            trade.exchange_tp_order_id = tp_order_id
            trade.take_profit = float(take_profit)
            tp_status = "placed"
            logger.info(f"[Orders] TP order placed: {tp_order_id} for trade {trade.id}")
        except Exception as e:
            logger.warning(f"[Orders] TP placement failed for trade {trade.id}: {e}")
            # Store value even if exchange order failed
            trade.take_profit = float(take_profit)
            tp_status = "failed"

    if stop_loss is not None and stop_loss > 0:
        try:
            loop = asyncio.get_event_loop()
            sl_result = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=exchange_id,
                    symbol=symbol,
                    side=close_side,
                    qty=quantity,
                    trigger_price=float(stop_loss),
                    order_type="stop",
                    market_type=market_type,
                    leverage=leverage,
                    margin_mode=margin_mode,
                    position_side=position_side,
                    params=extra_params,
                ),
            )
            sl_order_id = str(sl_result.get("id") or "")
            trade.exchange_sl_order_id = sl_order_id
            trade.stop_loss = float(stop_loss)
            sl_status = "placed"
            logger.info(f"[Orders] SL order placed: {sl_order_id} for trade {trade.id}")
        except Exception as e:
            logger.warning(f"[Orders] SL placement failed for trade {trade.id}: {e}")
            trade.stop_loss = float(stop_loss)
            sl_status = "failed"

    if tp_order_id or sl_order_id:
        trade.tp_sl_verified_at = _utcnow_naive()
    await db.commit()
    await db.refresh(trade)

    protection_status = await _compute_protection_status(trade)
    return tp_status, tp_order_id, sl_status, sl_order_id, protection_status


# ─────────────────────────────────────────────────────────────────────────────
# Place Order Endpoint
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/orders/place", response_model=ManualOrderResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def place_order(
    req: ManualOrderRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Place a manual trade order with full risk enforcement."""
    # Emergency Kill Switch check
    from app.core.kill_switch import is_kill_switch_active
    if await is_kill_switch_active(db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="RISK BLOCK: Global Emergency Kill Switch is active. All manual order placements are blocked."
        )

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"

    from app.api.v1.dashboard import _build_settings_response
    settings = await _build_settings_response(db, profile_id)

    mode = settings.mode.lower()
    exchange = settings.exchange.lower()
    market_type = req.market_type.lower()
    conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"
    symbol = req.symbol
    side = req.side.upper()
    order_type = req.order_type.lower()
    quantity = float(req.quantity)
    price = req.price
    stop_price = req.stop_price
    trailing_offset = req.trailing_offset
    take_profit = req.take_profit
    stop_loss = req.stop_loss
    leverage = req.leverage
    margin_mode = req.margin_mode

    if market_type == "spot" and side == "SELL":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Spot market is long-only for new manual positions. Use Close Position to sell an existing spot holding.",
        )

    if mode in ("testnet", "live"):
        if not (take_profit and stop_loss):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Live/testnet manual entries require both take_profit and stop_loss to prevent unprotected positions.",
            )
        if market_type == "spot" and exchange != "binance":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Spot TP/SL protection is currently supported only on Binance native OCO. "
                    f"{exchange.upper()} spot entries are blocked to avoid unprotected live positions."
                ),
            )

        is_ready = (
            exchange_manager.is_connected(conn_key)
            and exchange_manager.get_connection_mode(conn_key) == mode
        )
        if not is_ready:
            api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
            if not api_key or not secret:
                raise HTTPException(
                    status_code=400,
                    detail=f"API credentials missing for {exchange.upper()} ({mode})"
                )
            success, message = exchange_manager.connect(
                conn_key,
                api_key=api_key,
                secret=secret,
                passphrase=passphrase,
                is_demo=(mode == "testnet"),
                trading_mode=mode,
                market_type=market_type,
                validate=False,
            )
            if not success:
                raise HTTPException(status_code=400, detail=f"Exchange reconnect failed: {message}")

    # ── Fetch current price (needed for risk calc and paper fills) ───────────
    try:
        loop = asyncio.get_event_loop()
        current_price = await loop.run_in_executor(
            None, lambda: exchange_manager.fetch_price(conn_key, symbol, market_type)
        )
    except Exception as price_err:
        if mode in ("testnet", "live"):
            raise HTTPException(status_code=400, detail=f"Exchange price fetch failed: {price_err}")
        current_price = price or stop_price or 0.0

    # ── Risk Enforcement Guard ───────────────────────────────────────────────
    if effective_user:
        await _enforce_risk_limits(db, effective_user, req, current_price, mode, market_type)

    # ─────────────────────────────────────────────────────────────────────────
    # PAPER MODE
    # ─────────────────────────────────────────────────────────────────────────
    if mode == "paper":
        # Determine execution price based on order type
        if order_type == "market":
            exec_price = current_price
        elif order_type == "limit":
            exec_price = price or current_price
        elif order_type in ("stop_market", "stop_limit"):
            exec_price = stop_price or current_price
        elif order_type == "trailing_stop":
            exec_price = current_price  # simulated at market
        else:
            exec_price = price or current_price

        mock_id = f"paper_ord_{int(datetime.now(timezone.utc).timestamp() * 1000)}"

        # For conditional orders, status is PENDING_ENTRY until trigger
        is_immediate_fill = order_type in ("market", "trailing_stop")
        trade_status = "OPEN" if is_immediate_fill else "PENDING_ENTRY"

        new_trade = Trade(
            bot_id=None,
            client_order_id=mock_id,
            order_id=mock_id,
            exchange=exchange,
            symbol=clean_symbol_key(symbol),
            mode=mode,
            market_type=market_type,
            side=side,
            direction="LONG" if side == "BUY" else "SHORT",
            quantity=quantity,
            filled_quantity=quantity if is_immediate_fill else 0.0,
            leverage=float(leverage),
            entry_price=float(exec_price),
            stop_loss=float(stop_loss) if stop_loss else 0.0,
            take_profit=float(take_profit) if take_profit else 0.0,
            status=trade_status,
            opened_at=_utcnow_naive(),
            user_id=effective_user.id,
        )
        db.add(new_trade)
        if is_immediate_fill and market_type == "spot" and effective_user:
            trade_value = float(exec_price) * quantity
            bal_result = await db.execute(
                select(UserEnvironmentBalance).where(
                    and_(
                        UserEnvironmentBalance.user_id == effective_user.id,
                        UserEnvironmentBalance.mode == "paper",
                        UserEnvironmentBalance.market_type == "spot",
                    )
                )
            )
            bal_row = bal_result.scalar_one_or_none()
            if bal_row:
                bal_row.balance = max(0.0, float(bal_row.balance) - trade_value)
        await db.commit()
        await db.refresh(new_trade)

        # Broadcast initial order event
        ws_event = {
            "type": "order_placed" if not is_immediate_fill else "order_filled",
            "user_id": effective_user.id,
            "order_id": mock_id,
            "symbol": symbol,
            "side": side,
            "price": float(exec_price),
            "amount": quantity,
            "order_type": order_type,
            "mode": mode,
        }
        if is_immediate_fill:
            ws_event["trade_id"] = new_trade.id
        await ws_manager.send_to_user(effective_user.id, ws_event)

        # Compute protection status and broadcast
        protection_status = await _compute_protection_status(new_trade)
        if is_immediate_fill:
            await ws_manager.send_to_user(effective_user.id, {
                "type": "position_update",
                "user_id": effective_user.id,
                "symbol": clean_symbol_key(symbol),
                "size": quantity,
                "entry_price": float(exec_price),
                "direction": "LONG" if side == "BUY" else "SHORT",
                "mode": mode,
            })
            await ws_manager.send_to_user(effective_user.id, {
                "type": "position_protection_update",
                "user_id": effective_user.id,
                "trade_id": new_trade.id,
                "symbol": clean_symbol_key(symbol),
                "protection_status": protection_status,
                "tp_status": "set" if (take_profit and take_profit > 0) else "none",
                "sl_status": "set" if (stop_loss and stop_loss > 0) else "none",
                "tp_value": take_profit,
                "sl_value": stop_loss,
                "mode": mode,
            })

        return ManualOrderResponse(
            status="placed" if is_immediate_fill else "pending",
            trade_id=new_trade.id,
            order_id=mock_id,
            client_order_id=mock_id,
            symbol=symbol,
            side=side,
            quantity=quantity,
            price=float(exec_price) if is_immediate_fill else price,
            order_type=order_type,
            tp_order_id=None,
            sl_order_id=None,
            protection_status=protection_status,
        )

    # ─────────────────────────────────────────────────────────────────────────
    # LIVE / TESTNET MODE
    # ─────────────────────────────────────────────────────────────────────────
    is_ready = (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
    )
    if not is_ready:
        api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
        if not api_key or not secret:
            raise HTTPException(
                status_code=400,
                detail=f"API credentials missing for {exchange.upper()} ({mode})"
            )
        success, message = exchange_manager.connect(
            conn_key,
            api_key=api_key,
            secret=secret,
            passphrase=passphrase,
            is_demo=(mode == "testnet"),
            trading_mode=mode,
            market_type=market_type,
            validate=False,
        )
        if not success:
            raise HTTPException(status_code=400, detail=f"Exchange reconnect failed: {message}")

    # Construct base params
    params = {}
    if market_type == "futures" and exchange == "binance":
        params["positionSide"] = "LONG" if side == "BUY" else "SHORT"

    try:
        loop = asyncio.get_event_loop()
        order_result = await loop.run_in_executor(
            None,
            lambda: exchange_manager.create_order(
                exchange_id=conn_key,
                symbol=symbol,
                side=side,
                quantity=quantity,
                price=price,
                order_type=order_type,
                params=params,
                market_type=market_type,
                leverage=leverage,
                margin_mode=margin_mode,
                stop_price=stop_price,
                trailing_offset=trailing_offset,
            ),
        )
    except Exception as exc:
        logger.error(f"Manual order placement failed: {exc}", exc_info=True)
        raise HTTPException(status_code=400, detail=f"Exchange order failed: {exc}")

    # Parse order result
    o_id = str(order_result.get("id") or "")
    client_order_id = order_result.get("clientOrderId")
    o_status = order_result.get("status")
    avg_price = order_result.get("average") or order_result.get("price") or price or current_price or 0.0
    filled = float(order_result.get("filled") or 0.0)

    is_filled = o_status == "closed" or (order_type == "market" and filled > 0.0)
    trade_status = "OPEN" if is_filled else "PENDING_ENTRY"

    new_trade = Trade(
        bot_id=None,
        client_order_id=client_order_id,
        order_id=o_id,
        exchange=exchange,
        symbol=clean_symbol_key(symbol),
        mode=mode,
        market_type=market_type,
        side=side,
        direction="LONG" if side == "BUY" else "SHORT",
        quantity=quantity,
        filled_quantity=filled,
        leverage=float(leverage),
        entry_price=float(avg_price),
        stop_loss=float(stop_loss) if stop_loss else 0.0,
        take_profit=float(take_profit) if take_profit else 0.0,
        status=trade_status,
        opened_at=_utcnow_naive(),
        user_id=effective_user.id,
    )
    db.add(new_trade)

    # Write exchange order snapshot
    ts_ms = order_result.get("timestamp")
    o_dt = _utcfromtimestamp_naive(ts_ms / 1000.0) if ts_ms else _utcnow_naive()
    fee_info = order_result.get("fee")
    fee_str = json.dumps(fee_info) if fee_info else None

    snapshot = ExchangeOrderSnapshot(
        user_id=effective_user.id,
        exchange=exchange,
        mode=mode,
        symbol=clean_symbol_key(symbol),
        order_id=o_id,
        client_order_id=client_order_id,
        side=side,
        price=price,
        amount=quantity,
        filled=filled,
        remaining=float(order_result.get("remaining") or quantity - filled),
        status=o_status,
        type=order_type,
        average=float(avg_price),
        fee=fee_str,
        timestamp=o_dt,
        last_synced_at=_utcnow_naive(),
    )
    db.add(snapshot)
    await db.commit()
    await db.refresh(new_trade)

    # ── Place TP/SL protection orders if entry was filled ───────────────────
    tp_order_id: Optional[str] = None
    sl_order_id: Optional[str] = None
    tp_status = "none"
    sl_status = "none"
    protection_status = "unprotected"

    if is_filled and (take_profit or stop_loss):
        tp_status, tp_order_id, sl_status, sl_order_id, protection_status = (
            await _place_protection_orders_live(
                db=db,
                trade=new_trade,
                exchange_id=conn_key,
                exchange=exchange,
                mode=mode,
                market_type=market_type,
                symbol=symbol,
                side=side,
                quantity=quantity,
                leverage=leverage,
                margin_mode=margin_mode,
                take_profit=take_profit,
                stop_loss=stop_loss,
                user_id=effective_user.id,
            )
        )

    # Broadcast order WS event
    ws_event = {
        "type": "order_placed" if not is_filled else "order_filled",
        "user_id": effective_user.id,
        "order_id": o_id,
        "symbol": symbol,
        "side": side,
        "price": float(avg_price),
        "amount": quantity,
        "order_type": order_type,
        "mode": mode,
    }
    if is_filled:
        ws_event["trade_id"] = new_trade.id
    await ws_manager.send_to_user(effective_user.id, ws_event)

    if is_filled:
        await ws_manager.send_to_user(effective_user.id, {
            "type": "position_update",
            "user_id": effective_user.id,
            "symbol": clean_symbol_key(symbol),
            "size": quantity,
            "entry_price": float(avg_price),
            "direction": "LONG" if side == "BUY" else "SHORT",
            "mode": mode,
        })
        # Broadcast protection status
        await ws_manager.send_to_user(effective_user.id, {
            "type": "position_protection_update",
            "user_id": effective_user.id,
            "trade_id": new_trade.id,
            "symbol": clean_symbol_key(symbol),
            "protection_status": protection_status,
            "tp_status": tp_status,
            "sl_status": sl_status,
            "tp_order_id": tp_order_id,
            "sl_order_id": sl_order_id,
            "mode": mode,
        })

    return ManualOrderResponse(
        status="placed" if is_filled else "pending",
        trade_id=new_trade.id,
        order_id=o_id,
        client_order_id=client_order_id,
        symbol=symbol,
        side=side,
        quantity=quantity,
        price=price,
        order_type=order_type,
        tp_order_id=tp_order_id,
        sl_order_id=sl_order_id,
        protection_status=protection_status,
    )


# ─────────────────────────────────────────────────────────────────────────────
# Cancel Order Endpoint
# ─────────────────────────────────────────────────────────────────────────────

@router.post("/orders/cancel", response_model=CancelOrderResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def cancel_order(
    req: CancelOrderRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Cancel an active manual limit order."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"

    from app.api.v1.dashboard import _build_settings_response
    settings = await _build_settings_response(db, profile_id)

    mode = settings.mode.lower()
    exchange = settings.exchange.lower()
    order_id = req.order_id
    symbol = req.symbol
    market_type = getattr(settings, "market_type", "futures").lower()

    if mode == "paper":
        trade_result = await db.execute(
            select(Trade).where(
                and_(
                    Trade.user_id == effective_user.id,
                    Trade.order_id == order_id,
                    Trade.mode == "paper",
                    Trade.status == "PENDING_ENTRY"
                )
            )
        )
        trade = trade_result.scalar_one_or_none()
        if not trade:
            raise HTTPException(status_code=404, detail="Active paper order not found")

        trade.status = "CANCELLED"
        trade.closed_at = _utcnow_naive()
        await db.commit()

        await ws_manager.send_to_user(effective_user.id, {
            "type": "order_cancelled",
            "user_id": effective_user.id,
            "order_id": order_id,
            "symbol": symbol,
            "status": "cancelled"
        })

        return CancelOrderResponse(status="cancelled", order_id=order_id, symbol=symbol)

    else:
        snap_result = await db.execute(
            select(ExchangeOrderSnapshot).where(
                and_(
                    ExchangeOrderSnapshot.user_id == effective_user.id,
                    ExchangeOrderSnapshot.order_id == order_id,
                    ExchangeOrderSnapshot.exchange == exchange,
                    ExchangeOrderSnapshot.mode == mode,
                )
            )
        )
        snapshot = snap_result.scalar_one_or_none()
        if not snapshot:
            raise HTTPException(status_code=404, detail="Order not found in local snapshot database")

        trade_result = await db.execute(
            select(Trade).where(
                and_(
                    Trade.user_id == effective_user.id,
                    Trade.order_id == order_id,
                    Trade.mode == mode,
                    Trade.status == "PENDING_ENTRY"
                )
            )
        )
        trade = trade_result.scalar_one_or_none()
        if trade and trade.market_type:
            market_type = trade.market_type.lower()
        conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"

        is_ready = (
            exchange_manager.is_connected(conn_key)
            and exchange_manager.get_connection_mode(conn_key) == mode
        )
        if not is_ready:
            api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
            if not api_key or not secret:
                raise HTTPException(
                    status_code=400,
                    detail=f"API credentials missing for {exchange.upper()} ({mode})"
                )
            success, message = exchange_manager.connect(
                conn_key,
                api_key=api_key,
                secret=secret,
                passphrase=passphrase,
                is_demo=(mode == "testnet"),
                trading_mode=mode,
                market_type=market_type,
                validate=False,
            )
            if not success:
                raise HTTPException(status_code=400, detail=f"Exchange reconnect failed: {message}")

        try:
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(
                None,
                lambda: exchange_manager.cancel_order(
                    exchange_id=conn_key,
                    order_id=order_id,
                    symbol=symbol,
                )
            )
        except Exception as exc:
            logger.error(f"Manual order cancellation failed: {exc}", exc_info=True)
            raise HTTPException(status_code=400, detail=f"Exchange cancel failed: {exc}")

        snapshot.status = "canceled"
        snapshot.last_synced_at = _utcnow_naive()

        if trade:
            trade.status = "CANCELLED"
            trade.closed_at = _utcnow_naive()

        await db.commit()

        await ws_manager.send_to_user(effective_user.id, {
            "type": "order_cancelled",
            "user_id": effective_user.id,
            "order_id": order_id,
            "symbol": symbol,
            "status": "cancelled"
        })

        # If trade existed, broadcast protection state refresh
        if trade:
            await ws_manager.send_to_user(effective_user.id, {
                "type": "position_protection_update",
                "user_id": effective_user.id,
                "trade_id": trade.id,
                "symbol": clean_symbol_key(symbol),
                "protection_status": "unprotected",
                "mode": mode,
            })

        return CancelOrderResponse(status="cancelled", order_id=order_id, symbol=symbol)


# ─────────────────────────────────────────────────────────────────────────────
# Get Open Orders Endpoint
# ─────────────────────────────────────────────────────────────────────────────

@router.get("/orders/open", response_model=List[ExchangeOrderSnapshotResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_open_orders(
    symbol: Optional[str] = None,
    live: bool = False,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve open manual/bot limit orders (from local snapshot DB or direct exchange query)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"

    from app.api.v1.dashboard import _build_settings_response
    settings = await _build_settings_response(db, profile_id)

    mode = settings.mode.lower()
    exchange = settings.exchange.lower()
    market_type = settings.market_type.lower()
    conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"

    if live and mode in ("testnet", "live"):
        is_ready = (
            exchange_manager.is_connected(conn_key)
            and exchange_manager.get_connection_mode(conn_key) == mode
        )
        if not is_ready:
            api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
            if api_key and secret:
                exchange_manager.connect(
                    conn_key,
                    api_key=api_key,
                    secret=secret,
                    passphrase=passphrase,
                    is_demo=(mode == "testnet"),
                    trading_mode=mode,
                    market_type=market_type,
                    validate=False,
                )

        if exchange_manager.is_connected(conn_key):
            try:
                loop = asyncio.get_event_loop()

                raw_orders = await loop.run_in_executor(
                    None,
                    lambda: exchange_manager.fetch_orders(conn_key, symbol, limit=20)
                )

                for o in raw_orders:
                    o_id = str(o.get("id") or "")
                    if not o_id:
                        continue

                    o_status = o.get("status")

                    res_o_snap = await db.execute(
                        select(ExchangeOrderSnapshot).where(
                            and_(
                                ExchangeOrderSnapshot.user_id == effective_user.id,
                                ExchangeOrderSnapshot.exchange == exchange,
                                ExchangeOrderSnapshot.mode == mode,
                                ExchangeOrderSnapshot.order_id == o_id
                            )
                        )
                    )
                    o_snap = res_o_snap.scalar_one_or_none()

                    ts_ms = o.get("timestamp")
                    o_dt = _utcfromtimestamp_naive(ts_ms / 1000.0) if ts_ms else None
                    fee_info = o.get("fee")
                    fee_str = json.dumps(fee_info) if fee_info else None

                    if o_snap:
                        o_snap.status = o_status
                        o_snap.filled = float(o.get("filled") or 0.0)
                        o_snap.remaining = float(o.get("remaining") or 0.0)
                        o_snap.average = float(o.get("average") or o.get("price") or 0.0)
                        o_snap.fee = fee_str
                        o_snap.last_synced_at = _utcnow_naive()
                    else:
                        db.add(ExchangeOrderSnapshot(
                            user_id=effective_user.id,
                            exchange=exchange,
                            mode=mode,
                            symbol=clean_symbol_key(o.get("symbol") or symbol or ""),
                            order_id=o_id,
                            client_order_id=o.get("clientOrderId"),
                            side=str(o.get("side") or "").upper(),
                            price=float(o.get("price") or 0.0) if o.get("price") else None,
                            amount=float(o.get("amount") or 0.0),
                            filled=float(o.get("filled") or 0.0),
                            remaining=float(o.get("remaining") or 0.0),
                            status=o_status,
                            type=o.get("type"),
                            average=float(o.get("average") or o.get("price") or 0.0) if o.get("average") or o.get("price") else None,
                            fee=fee_str,
                            timestamp=o_dt,
                            last_synced_at=_utcnow_naive(),
                        ))
                await db.commit()
            except Exception as exc:
                logger.warning(f"Failed to fetch live orders from exchange: {exc}")

    # Read from DB snapshots
    query_snap = select(ExchangeOrderSnapshot).where(
        and_(
            ExchangeOrderSnapshot.user_id == effective_user.id,
            ExchangeOrderSnapshot.exchange == exchange,
            ExchangeOrderSnapshot.mode == mode,
            ExchangeOrderSnapshot.status.in_(["open", "new", "partially_filled", "OPEN", "NEW", "PARTIALLY_FILLED"])
        )
    )
    if symbol:
        query_snap = query_snap.where(ExchangeOrderSnapshot.symbol == clean_symbol_key(symbol))

    res_snaps = await db.execute(query_snap)
    snapshots = res_snaps.scalars().all()

    # Paper mode: also include PENDING_ENTRY trades
    if mode == "paper":
        query_paper_trades = select(Trade).where(
            and_(
                Trade.user_id == effective_user.id,
                Trade.exchange == exchange,
                Trade.mode == "paper",
                Trade.status == "PENDING_ENTRY"
            )
        )
        if symbol:
            query_paper_trades = query_paper_trades.where(Trade.symbol == clean_symbol_key(symbol))
        res_paper = await db.execute(query_paper_trades)
        paper_trades = res_paper.scalars().all()

        idx = 1
        for pt in paper_trades:
            paper_snap = ExchangeOrderSnapshot(
                id=-200 - idx,
                user_id=effective_user.id,
                exchange=exchange,
                mode="paper",
                symbol=pt.symbol,
                order_id=pt.order_id or f"paper_ord_{pt.id}",
                client_order_id=pt.client_order_id,
                side=pt.side,
                price=pt.entry_price,
                amount=pt.quantity,
                filled=pt.filled_quantity,
                remaining=pt.quantity - pt.filled_quantity,
                status="open",
                type="limit",
                average=pt.entry_price,
                timestamp=pt.opened_at,
                last_synced_at=_utcnow_naive()
            )
            snapshots.append(paper_snap)
            idx += 1

    return snapshots
