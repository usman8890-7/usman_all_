"""Positions API: open positions CRUD with close/modify operations."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

import logging
from app.database.models import Trade, Settings, User, OrphanExchangePosition, AuditLog, UserEnvironmentBalance
from app.database.schemas import (
    ClosePositionRequest, CloseAllPositionsRequest, ModifyPositionRequest, PositionResponse,
    OrphanPositionResponse, OrphanResolveRequest,
    ProtectionVerifyRequest, ProtectionRecoverRequest,
    ScaleInRequest, ReversePositionRequest, BreakevenRequest,
    MarginLeverageRequest, UpdateNotesRequest,
)
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)
router = APIRouter()


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _trade_connection_parts(trade: Trade) -> tuple[str, str, str, str, str]:
    mode = (trade.mode or "paper").lower()
    exchange = (trade.exchange or "binance").lower()
    market_type = (trade.market_type or "futures").lower()
    profile_id = f"u_{trade.user_id}" if trade.user_id else "default"
    conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"
    return mode, exchange, market_type, profile_id, conn_key


async def _ensure_trade_connection(db: AsyncSession, trade: Trade) -> tuple[str, str, str, str, str]:
    from app.app_state import exchange_manager
    from app.core.credentials import get_credentials

    mode, exchange, market_type, profile_id, conn_key = _trade_connection_parts(trade)
    if mode not in ("testnet", "live"):
        return mode, exchange, market_type, profile_id, conn_key

    is_ready = (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
    )
    if is_ready:
        return mode, exchange, market_type, profile_id, conn_key

    api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
    if not api_key or not secret:
        raise HTTPException(status_code=400, detail=f"No {mode} API credentials available for {exchange.upper()}")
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
    return mode, exchange, market_type, profile_id, conn_key


async def _adjust_cached_balance_after_manual_close(
    db: AsyncSession,
    trade: Trade,
    mode: str,
    market_type: str,
    net_pnl: float,
    released_principal: float = 0.0,
) -> None:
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
    if bal_row and hasattr(bal_row, "balance"):
        adjustment = float(net_pnl)
        if mode == "paper" and market_type == "spot":
            adjustment += float(released_principal)
        bal_row.balance = float(bal_row.balance) + adjustment


def _compute_position_protection_status(trade: Trade) -> str:
    mode = (trade.mode or "paper").lower()
    if mode in ("testnet", "live"):
        has_tp = bool(trade.exchange_tp_order_id)
        has_sl = bool(trade.exchange_sl_order_id)
    else:
        has_tp = bool(trade.take_profit and trade.take_profit > 0)
        has_sl = bool(trade.stop_loss and trade.stop_loss > 0)
    if has_tp and has_sl:
        return "protected"
    if has_tp or has_sl:
        return "partial"
    return "unprotected"


def _extract_spot_oco_order_ids(result: dict) -> tuple[str | None, str | None]:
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


async def _current_mode(db: AsyncSession, profile_id: str) -> str:
    from app.core.credentials import profile_setting_key
    from app.database.models import Settings
    key = profile_setting_key(profile_id, "trading_mode")
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    if row and row.value:
        return row.value
    # Fallback to global
    result = await db.execute(select(Settings).where(Settings.key == "trading_mode"))
    row = result.scalar_one_or_none()
    return (row.value if row and row.value else "paper")


@router.get("/positions", response_model=list[PositionResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_positions(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Open positions — filtered by user (impersonation supported for admin)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    
    from app.api.v1.dashboard import _build_settings_response, _build_positions
    settings = await _build_settings_response(db, profile_id)
    positions = await _build_positions(
        db,
        settings.mode,
        "combined",
        effective_user,
        exchange=settings.exchange,
        profile_id=profile_id
    )
    return positions


async def _cancel_and_recreate_protection_orders(
    db: AsyncSession,
    trade: Trade,
    tp_price: Optional[float],
    sl_price: Optional[float]
) -> bool:
    from app.app_state import exchange_manager
    loop = asyncio.get_event_loop()
    
    mode, exchange, market_type, _, conn_key = await _ensure_trade_connection(db, trade)

    # Store original values in case we need to roll back or raise
    orig_tp_id = trade.exchange_tp_order_id
    orig_sl_id = trade.exchange_sl_order_id
    orig_tp = trade.take_profit
    orig_sl = trade.stop_loss

    # 1. Cancel existing on exchange
    if orig_tp_id:
        try:
            await loop.run_in_executor(
                None,
                lambda: exchange_manager.cancel_order(conn_key, orig_tp_id, trade.symbol)
            )
        except Exception as e:
            logger.warning(f"Failed to cancel TP order for trade {trade.id}: {e}")
            
    if orig_sl_id:
        try:
            await loop.run_in_executor(
                None,
                lambda: exchange_manager.cancel_order(conn_key, orig_sl_id, trade.symbol)
            )
        except Exception as e:
            logger.warning(f"Failed to cancel SL order for trade {trade.id}: {e}")

    # Set temporary DB IDs to None
    trade.exchange_tp_order_id = None
    trade.exchange_sl_order_id = None

    # 2. Re-create new orders if requested and price is set
    close_side = "SELL" if (trade.direction == "LONG" or str(trade.side).upper() == "BUY") else "BUY"
    position_side = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
    extra_params = {}
    if market_type == "futures":
        if exchange in ("binance", "bybit"):
            extra_params["closePosition"] = True
        else:
            extra_params["reduceOnly"] = True
        if exchange == "binance":
            extra_params["positionSide"] = position_side

    new_tp_id = None
    new_sl_id = None

    try:
        if tp_price is not None and tp_price > 0:
            r = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=conn_key, symbol=trade.symbol, side=close_side, qty=float(trade.quantity),
                    trigger_price=float(tp_price), order_type="take_profit",
                    market_type=market_type, leverage=int(trade.leverage or 1),
                    position_side=position_side, params=extra_params
                )
            )
            new_tp_id = r.get("id") or r.get("orderId")
            
        if sl_price is not None and sl_price > 0:
            r = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=conn_key, symbol=trade.symbol, side=close_side, qty=float(trade.quantity),
                    trigger_price=float(sl_price), order_type="stop",
                    market_type=market_type, leverage=int(trade.leverage or 1),
                    position_side=position_side, params=extra_params
                )
            )
            new_sl_id = r.get("id") or r.get("orderId")
            
        # If both succeeded, update database
        trade.exchange_tp_order_id = new_tp_id
        trade.exchange_sl_order_id = new_sl_id
        if tp_price is not None:
            trade.take_profit = float(tp_price)
        if sl_price is not None:
            trade.stop_loss = float(sl_price)
        trade.tp_sl_verified_at = _utcnow_naive()
        return True

    except Exception as e:
        # Restore original database state for the object so it is rolled back properly,
        # and raise HTTPException to let the user know.
        trade.exchange_tp_order_id = orig_tp_id
        trade.exchange_sl_order_id = orig_sl_id
        trade.take_profit = orig_tp
        trade.stop_loss = orig_sl
        raise HTTPException(
            status_code=400,
            detail=f"Failed to set new TP/SL on the exchange: {str(e)}. "
                   f"Old orders have been cancelled; bot worker will restore original TP/SL protection shortly."
        )


async def _close_trade_internal(
    db: AsyncSession,
    trade: Trade,
    effective_user: User | None,
    close_price: float | None = None,
    force: bool = False
) -> dict:
    from app.app_state import exchange_manager  # type: ignore
    mode = (trade.mode or "paper").lower()
    exchange = (trade.exchange or "binance").lower()
    market_type = (trade.market_type or "futures").lower()
    qty = float(trade.quantity or 0.0)

    order_result = None
    _, _, _, _, conn_key = _trade_connection_parts(trade)

    if mode in ("testnet", "live") and not force:
        try:
            mode, exchange, market_type, _, conn_key = await _ensure_trade_connection(db, trade)

            close_side = "SELL" if (trade.direction == "LONG" or str(trade.side).upper() == "BUY") else "BUY"
            close_params = {}
            if market_type == "futures":
                if exchange != "binance":
                    close_params["reduceOnly"] = True
                else:
                    close_params["positionSide"] = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
            
            order_result = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: exchange_manager.create_order(
                    conn_key,
                    trade.symbol,
                    close_side,
                    qty,
                    price=None,
                    order_type="market",
                    params=close_params,
                    market_type=market_type,
                    leverage=int(trade.leverage or 1),
                    margin_mode="cross",
                ),
            )
        except Exception as exc:
            exc_str = str(exc).lower()
            bypass_errors = [
                "reduceonly", "no need to close", "positionamt is 0", 
                "unknown order", "not found", "invalid order", 
                "order would trigger immediately", "price less than minimum",
                "-4088", "-4085", "-2022", "-4164", "-2011", "-4509", "no position"
            ]
            if any(err in exc_str for err in bypass_errors):
                logger.warning(f"Bypassing exchange close error for {trade.symbol} (assuming already closed): {exc}")
                order_result = None
            else:
                logger.warning(f"Exchange close order failed for {trade.symbol}, proceeding with database-only close: {exc}")
                order_result = None

    if close_price is None:
        try:
            loop = asyncio.get_event_loop()
            close_price = await loop.run_in_executor(
                None, exchange_manager.fetch_price, conn_key, trade.symbol, market_type
            )
        except Exception:
            if mode in ("testnet", "live"):
                if isinstance(order_result, dict):
                    close_price = (
                        order_result.get("average")
                        or order_result.get("price")
                        or (order_result.get("info") or {}).get("avgPrice")
                        or (order_result.get("info") or {}).get("price")
                    )
                if close_price is None:
                    close_price = float(trade.entry_price)
            else:
                close_price = float(trade.entry_price)

    # PnL calculation
    close_price = float(close_price)
    entry = float(trade.entry_price)
    if str(trade.side).upper() == "BUY":
        raw_pnl = (close_price - entry) * qty
    else:
        raw_pnl = (entry - close_price) * qty

    trade_value = entry * qty
    fee = trade_value * 0.001 * 2  # 0.1% entry + exit
    net_pnl = raw_pnl - fee
    sl_dist = abs(entry - float(trade.stop_loss)) if trade.stop_loss else 0.0
    risk_amount = sl_dist * qty
    actual_rr = round(raw_pnl / risk_amount, 4) if risk_amount > 0 else 0.0

    # Full Close Updates
    trade.exit_price = close_price
    trade.status = "WIN" if raw_pnl > 0 else "LOSS"
    trade.exit_reason = "FORCE_CLOSE" if force else "MANUAL"
    trade.pnl = round(raw_pnl, 4)
    trade.pnl_pct = round(raw_pnl / (entry * qty) * 100, 4) if (entry * qty) > 0 else 0.0
    trade.fee_paid = round(fee, 6)
    trade.net_pnl = round(net_pnl, 4)
    trade.actual_rr = actual_rr
    trade.closed_at = _utcnow_naive()
    trade.mark_price = close_price

    # Cancel any existing protection orders on the exchange
    if mode in ("testnet", "live") and not force:
        try:
            await _cancel_and_recreate_protection_orders(db, trade, None, None)
        except Exception as e:
            logger.warning(f"Failed to cancel protection orders during full close: {e}")

    # Log Audit Trail
    audit = AuditLog(
        user_id=effective_user.id if effective_user else None,
        action="CLOSE",
        resource="trade",
        resource_id=str(trade.id),
        details={
            "symbol": trade.symbol,
            "quantity": qty,
            "mode": mode,
            "net_pnl": float(net_pnl)
        }
    )
    db.add(audit)
    await _adjust_cached_balance_after_manual_close(
        db, trade, mode, market_type, net_pnl, released_principal=trade_value
    )

    # WS Broadcast
    await ws_manager.send_to_user(trade.user_id, {
        "type": "position_update",
        "user_id": trade.user_id,
        "symbol": trade.symbol,
        "size": 0.0,
        "entry_price": 0.0,
        "direction": trade.direction,
        "mode": mode,
    })

    return {"status": "closed", "trade_id": trade.id, "pnl": trade.pnl, "net_pnl": trade.net_pnl}


@router.post("/positions/close", dependencies=[Depends(require_permission("can_manage_bots"))])
async def close_position(
    req: ClosePositionRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    if req.trade_id < 0:
        effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
        if not effective_user:
            raise HTTPException(status_code=403, detail="Not authorized")
        profile_id = f"u_{effective_user.id}" if effective_user else "default"
        
        from app.api.v1.dashboard import _build_settings_response
        settings = await _build_settings_response(db, profile_id)
        
        from app.database.models import ExchangePositionSnapshot
        snapshot_result = await db.execute(
            select(ExchangePositionSnapshot).where(
                and_(
                    ExchangePositionSnapshot.user_id == effective_user.id,
                    ExchangePositionSnapshot.exchange == settings.exchange,
                    ExchangePositionSnapshot.mode == settings.mode,
                )
            ).order_by(ExchangePositionSnapshot.symbol, ExchangePositionSnapshot.side)
        )
        snaps = snapshot_result.scalars().all()
        
        idx = -100 - req.trade_id - 1
        if idx < 0 or idx >= len(snaps):
            raise HTTPException(status_code=404, detail="Exchange-only position not found")
            
        snap = snaps[idx]
        
        from app.app_state import exchange_manager
        conn_key = f"{settings.exchange}:{profile_id}:{settings.mode}:{settings.market_type}"
        
        from app.core.credentials import get_credentials, lane_for_mode
        lane = lane_for_mode(settings.mode)
        from app.core.credentials import _get_setting, profile_setting_key
        active_acc = await _get_setting(db, profile_setting_key(profile_id, f"{settings.exchange}_{lane}_active_account"), "Default")
        api_key, secret, passphrase = await get_credentials(db, profile_id, settings.exchange, settings.mode, active_acc)
        if api_key and secret:
            await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: exchange_manager.connect(
                    conn_key,
                    api_key=api_key,
                    secret=secret,
                    passphrase=passphrase,
                    is_demo=(settings.mode == "testnet"),
                    trading_mode=settings.mode,
                    market_type=settings.market_type,
                    validate=False,
                )
            )
            
        close_side = "SELL" if snap.side == "LONG" else "BUY"
        close_params = {}
        if settings.market_type == "futures":
            if settings.exchange != "binance":
                close_params["reduceOnly"] = True
            else:
                close_params["positionSide"] = snap.side
                
        try:
            await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: exchange_manager.create_order(
                    conn_key,
                    snap.symbol,
                    close_side,
                    snap.size,
                    price=None,
                    order_type="market",
                    params=close_params,
                    market_type=settings.market_type,
                    leverage=int(snap.leverage or 1),
                    margin_mode="cross",
                )
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Exchange close order failed: {exc}")
            
        await db.delete(snap)
        await db.commit()
        
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        await _invalidate_dashboard_cache(effective_user.id, settings.mode, settings.market_type, profile_id)
        
        return {"status": "closed", "trade_id": req.trade_id}

    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to close this position")

    from app.app_state import exchange_manager  # type: ignore
    close_price = req.close_price
    mode = (trade.mode or "paper").lower()
    exchange = (trade.exchange or "binance").lower()
    market_type = (trade.market_type or "futures").lower()
    qty = float(trade.quantity or 0.0)
    
    close_qty = float(req.quantity) if (req.quantity is not None and float(req.quantity) > 0) else qty
    if close_qty > qty:
        close_qty = qty

    if close_qty <= 0:
        raise HTTPException(status_code=400, detail="Position quantity to close is invalid")

    is_partial = close_qty < qty

    if is_partial:
        order_result = None
        _, _, _, _, conn_key = _trade_connection_parts(trade)

        if mode in ("testnet", "live") and not req.force:
            try:
                mode, exchange, market_type, _, conn_key = await _ensure_trade_connection(db, trade)

                close_side = "SELL" if (trade.direction == "LONG" or str(trade.side).upper() == "BUY") else "BUY"
                close_params = {}
                if market_type == "futures":
                    if exchange != "binance":
                        close_params["reduceOnly"] = True
                    else:
                        close_params["positionSide"] = trade.direction or ("LONG" if close_side == "SELL" else "SHORT")
                order_result = await asyncio.get_event_loop().run_in_executor(
                    None,
                    lambda: exchange_manager.create_order(
                        conn_key,
                        trade.symbol,
                        close_side,
                        close_qty,
                        price=None,
                        order_type="market",
                        params=close_params,
                        market_type=market_type,
                        leverage=int(trade.leverage or 1),
                        margin_mode="cross",
                    ),
                )
            except Exception as exc:
                logger.warning(f"Exchange partial close order failed for {trade.symbol}, proceeding with database-only partial close: {exc}")
                order_result = None

        if close_price is None:
            try:
                loop = asyncio.get_event_loop()
                close_price = await loop.run_in_executor(
                    None, exchange_manager.fetch_price, conn_key, trade.symbol, market_type
                )
            except Exception:
                if mode in ("testnet", "live"):
                    if isinstance(order_result, dict):
                        close_price = (
                            order_result.get("average")
                            or order_result.get("price")
                            or (order_result.get("info") or {}).get("avgPrice")
                            or (order_result.get("info") or {}).get("price")
                        )
                    if close_price is None:
                        close_price = float(trade.entry_price)
                else:
                    close_price = float(trade.entry_price)

        # PnL calculation
        close_price = float(close_price)
        entry = float(trade.entry_price)
        if str(trade.side).upper() == "BUY":
            raw_pnl = (close_price - entry) * close_qty
        else:
            raw_pnl = (entry - close_price) * close_qty

        trade_value = entry * close_qty
        fee = trade_value * 0.001 * 2  # 0.1% entry + exit
        net_pnl = raw_pnl - fee
        sl_dist = abs(entry - float(trade.stop_loss)) if trade.stop_loss else 0.0
        risk_amount = sl_dist * close_qty
        actual_rr = round(raw_pnl / risk_amount, 4) if risk_amount > 0 else 0.0

        # Clone database record to write closed portion to history ledger
        closed_trade = Trade(
            bot_id=trade.bot_id,
            client_order_id=(trade.client_order_id + f"_part_{int(_utcnow_naive().timestamp())}") if trade.client_order_id else None,
            order_id=trade.order_id,
            exchange=trade.exchange,
            symbol=trade.symbol,
            timeframe=trade.timeframe,
            market_type=trade.market_type,
            mode=trade.mode,
            side=trade.side,
            direction=trade.direction,
            quantity=close_qty,
            filled_quantity=close_qty,
            leverage=trade.leverage,
            entry_price=trade.entry_price,
            stop_loss=trade.stop_loss,
            take_profit=trade.take_profit,
            exit_price=close_price,
            status="WIN" if raw_pnl > 0 else "LOSS",
            exit_reason="PARTIAL_FORCE_CLOSE" if req.force else "PARTIAL_CLOSE",
            pnl=round(raw_pnl, 4),
            pnl_pct=round(raw_pnl / (entry * close_qty) * 100, 4) if (entry * close_qty) > 0 else 0.0,
            fee_paid=round(fee, 6),
            net_pnl=round(net_pnl, 4),
            actual_rr=actual_rr,
            opened_at=trade.opened_at,
            closed_at=_utcnow_naive(),
            notes=trade.notes,
            user_id=trade.user_id,
        )
        db.add(closed_trade)

        # Update remaining open trade quantity
        trade.quantity = qty - close_qty
        
        # Sync remaining TP/SL trigger orders on exchange
        if mode in ("testnet", "live") and not req.force:
            try:
                await _cancel_and_recreate_protection_orders(db, trade, trade.take_profit, trade.stop_loss)
            except Exception as e:
                logger.warning(f"Failed to sync protection orders during partial close: {e}")

        # Log Audit Trail
        audit = AuditLog(
            user_id=effective_user.id if effective_user else None,
            action="PARTIAL_CLOSE",
            resource="trade",
            resource_id=str(trade.id),
            details={
                "symbol": trade.symbol,
                "closed_quantity": close_qty,
                "remaining_quantity": trade.quantity,
                "mode": mode,
                "net_pnl": float(net_pnl)
            }
        )
        db.add(audit)
        await _adjust_cached_balance_after_manual_close(
            db, trade, mode, market_type, net_pnl, released_principal=trade_value
        )
        await db.commit()
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        pid = f"u_{trade.user_id}" if trade.user_id else "default"
        await _invalidate_dashboard_cache(trade.user_id, mode, market_type, pid)

        # Send Real-time WS broadcasts
        await ws_manager.send_to_user(trade.user_id, {
            "type": "position_update",
            "user_id": trade.user_id,
            "symbol": trade.symbol,
            "size": trade.quantity,
            "entry_price": float(trade.entry_price),
            "direction": trade.direction,
            "mode": mode,
        })
        
        protection_status = "protected" if (trade.take_profit > 0 and trade.stop_loss > 0) else ("partial" if (trade.take_profit > 0 or trade.stop_loss > 0) else "unprotected")
        await ws_manager.send_to_user(trade.user_id, {
            "type": "position_protection_update",
            "user_id": trade.user_id,
            "trade_id": trade.id,
            "symbol": trade.symbol,
            "protection_status": protection_status,
            "tp_value": trade.take_profit,
            "sl_value": trade.stop_loss,
            "mode": mode,
        })

        return {"status": "partial_closed", "trade_id": trade.id, "pnl": round(raw_pnl, 4), "net_pnl": round(net_pnl, 4)}

    else:
        # Full Close
        res = await _close_trade_internal(db, trade, effective_user, close_price, force=req.force)
        await db.commit()
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        pid = f"u_{trade.user_id}" if trade.user_id else "default"
        await _invalidate_dashboard_cache(trade.user_id, mode, market_type, pid)

        # Dynamic Queue Re-Evaluation upon capital release (Section 18)
        try:
            from app.workers.bot_worker import process_pending_signals
            await process_pending_signals(db, exchange_manager)
        except Exception as e:
            logger.warning(f"Queue re-evaluation skipped: {e}")

        return res


@router.post("/positions/close-all", dependencies=[Depends(require_permission("can_manage_bots"))])
async def close_all_positions(
    req: CloseAllPositionsRequest | None = None,
    direction: str | None = None,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if not effective_user:
        raise HTTPException(status_code=403, detail="Not authorized to close positions")

    # Fetch all open trades for the effective user
    query = select(Trade).where(
        and_(
            Trade.status == "OPEN",
            Trade.user_id == effective_user.id
        )
    )
    
    mode_val = req.mode.lower() if (req and req.mode) else "all"
    if mode_val != "all":
        query = query.where(Trade.mode == mode_val)

    direction_val = direction or (req.direction if req else None)
    if direction_val:
        query = query.where(Trade.direction == direction_val.upper())

    result = await db.execute(query)
    open_trades = result.scalars().all()

    if not open_trades:
        return {"status": "success", "closed_count": 0, "message": "No open positions found."}

    closed_trades = []
    failed_trades = []

    for trade in open_trades:
        try:
            res = await _close_trade_internal(db, trade, effective_user, force=req.force if req else False)
            closed_trades.append(res)
            # Commit after each trade to ensure exchange state and db state are reconciled
            # and release database locks in a timely manner.
            await db.commit()
            from app.api.v1.dashboard import _invalidate_dashboard_cache
            pid = f"u_{trade.user_id}" if trade.user_id else "default"
            await _invalidate_dashboard_cache(trade.user_id, trade.mode, trade.market_type or "futures", pid)
        except Exception as e:
            logger.error(f"Failed to close position {trade.id} ({trade.symbol}): {e}")
            failed_trades.append({
                "trade_id": trade.id,
                "symbol": trade.symbol,
                "error": str(e)
            })
            # Rollback to avoid transaction pollution
            await db.rollback()

    # Dynamic Queue Re-Evaluation upon capital release (Section 18)
    if closed_trades:
        try:
            from app.workers.bot_worker import process_pending_signals
            from app.app_state import exchange_manager
            await process_pending_signals(db, exchange_manager)
        except Exception as e:
            logger.warning(f"Queue re-evaluation skipped in close_all: {e}")

    return {
        "status": "success" if not failed_trades else ("failed" if not closed_trades else "partial_success"),
        "closed_count": len(closed_trades),
        "failed_count": len(failed_trades),
        "closed": closed_trades,
        "failed": failed_trades
    }


@router.post("/positions/modify", dependencies=[Depends(require_permission("can_manage_bots"))])
async def modify_position(req: ModifyPositionRequest, db: AsyncSession = Depends(get_db)):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    mode = (trade.mode or "paper").lower()
    tp = req.take_profit
    sl = req.stop_loss

    if mode in ("testnet", "live"):
        # Cancel old TP/SL and create new ones on exchange
        await _cancel_and_recreate_protection_orders(db, trade, tp if tp is not None else trade.take_profit, sl if sl is not None else trade.stop_loss)
    else:
        if tp is not None:
            trade.take_profit = tp
        if sl is not None:
            trade.stop_loss = sl

    # Update risk_reward_ratio to reflect new manually modified target
    target_tp = float(tp if tp is not None else trade.take_profit)
    target_sl = float(sl if sl is not None else trade.stop_loss)
    entry = float(trade.entry_price or 0.0)
    if entry > 0.0 and target_sl > 0.0 and entry != target_sl:
        trade.risk_reward_ratio = round(abs(target_tp - entry) / abs(entry - target_sl), 4)

    await db.commit()
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    pid = f"u_{trade.user_id}" if trade.user_id else "default"
    m_type = (trade.market_type or "futures").lower()
    await _invalidate_dashboard_cache(trade.user_id, mode, m_type, pid)
    
    # Broadcast protection change
    protection_status = "protected" if (trade.take_profit > 0 and trade.stop_loss > 0) else ("partial" if (trade.take_profit > 0 or trade.stop_loss > 0) else "unprotected")
    await ws_manager.send_to_user(trade.user_id, {
        "type": "position_protection_update",
        "user_id": trade.user_id,
        "trade_id": trade.id,
        "symbol": trade.symbol,
        "protection_status": protection_status,
        "tp_value": trade.take_profit,
        "sl_value": trade.stop_loss,
        "mode": mode,
    })

    return {"status": "modified", "trade_id": trade.id,
            "stop_loss": trade.stop_loss, "take_profit": trade.take_profit}


@router.post("/positions/scale-in", dependencies=[Depends(require_permission("can_manage_bots"))])
async def scale_in_position(
    req: ScaleInRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    from app.app_state import exchange_manager
    scale_qty = float(req.quantity)
    if scale_qty <= 0:
        raise HTTPException(status_code=400, detail="Invalid quantity")

    mode = (trade.mode or "paper").lower()
    exchange = (trade.exchange or "binance").lower()
    market_type = (trade.market_type or "futures").lower()
    exec_price = req.price
    order_result = None

    if mode in ("testnet", "live"):
        from app.core.credentials import get_credentials
        profile_id = f"u_{trade.user_id}"
        is_ready = (
            exchange_manager.is_connected(exchange)
            and exchange_manager.get_connection_mode(exchange) == mode
            and getattr(exchange_manager, "_market_types", {}).get(exchange) == market_type
        )
        if not is_ready:
            api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
            success, message = exchange_manager.connect(
                exchange, api_key=api_key, secret=secret, passphrase=passphrase,
                is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type, validate=False
            )
            if not success:
                raise HTTPException(status_code=400, detail=f"Reconnect failed: {message}")

        side = str(trade.side).upper() # BUY for LONG entry scaling, SELL for SHORT entry scaling
        params = {}
        if market_type == "futures" and exchange == "binance":
            params["positionSide"] = trade.direction or ("LONG" if side == "BUY" else "SHORT")

        try:
            order_result = await asyncio.get_event_loop().run_in_executor(
                None,
                lambda: exchange_manager.create_order(
                    exchange, trade.symbol, side, scale_qty, price=exec_price,
                    order_type="market" if exec_price is None else "limit",
                    params=params, market_type=market_type,
                    leverage=int(trade.leverage or 1), margin_mode="cross"
                )
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Exchange scale-in order failed: {exc}")

    if exec_price is None:
        try:
            loop = asyncio.get_event_loop()
            exec_price = await loop.run_in_executor(
                None, exchange_manager.fetch_price, exchange, trade.symbol
            )
        except Exception:
            if isinstance(order_result, dict):
                exec_price = order_result.get("average") or order_result.get("price") or float(trade.entry_price)
            else:
                exec_price = float(trade.entry_price)

    exec_price = float(exec_price)
    old_qty = float(trade.quantity)
    new_qty = old_qty + scale_qty
    new_entry = ((float(trade.entry_price) * old_qty) + (exec_price * scale_qty)) / new_qty

    trade.quantity = new_qty
    trade.entry_price = round(new_entry, 6)

    # Sync TP/SL orders for new size on exchange
    if mode in ("testnet", "live"):
        await _cancel_and_recreate_protection_orders(db, trade, trade.take_profit, trade.stop_loss)

    # Audit log
    audit = AuditLog(
        user_id=effective_user.id if effective_user else None,
        action="SCALE_IN",
        resource="trade",
        resource_id=str(trade.id),
        details={
            "symbol": trade.symbol,
            "scale_qty": scale_qty,
            "new_qty": new_qty,
            "exec_price": exec_price,
            "mode": mode
        }
    )
    db.add(audit)
    await db.commit()
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    pid = f"u_{trade.user_id}" if trade.user_id else "default"
    await _invalidate_dashboard_cache(trade.user_id, mode, market_type, pid)

    # WS Broadcasts
    await ws_manager.send_to_user(trade.user_id, {
        "type": "position_update",
        "user_id": trade.user_id,
        "symbol": trade.symbol,
        "size": trade.quantity,
        "entry_price": float(trade.entry_price),
        "direction": trade.direction,
        "mode": mode,
    })
    
    protection_status = "protected" if (trade.take_profit > 0 and trade.stop_loss > 0) else ("partial" if (trade.take_profit > 0 or trade.stop_loss > 0) else "unprotected")
    await ws_manager.send_to_user(trade.user_id, {
        "type": "position_protection_update",
        "user_id": trade.user_id,
        "trade_id": trade.id,
        "symbol": trade.symbol,
        "protection_status": protection_status,
        "tp_value": trade.take_profit,
        "sl_value": trade.stop_loss,
        "mode": mode,
    })

    return {"status": "scaled_in", "trade_id": trade.id, "new_quantity": trade.quantity, "new_entry_price": trade.entry_price}


@router.post("/positions/reverse", dependencies=[Depends(require_permission("can_manage_bots"))])
async def reverse_position(
    req: ReversePositionRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    qty = float(trade.quantity)
    mode = (trade.mode or "paper").lower()
    symbol = trade.symbol
    direction = trade.direction
    lev = int(trade.leverage or 1)
    market_type = trade.market_type
    
    # 1. Close current position
    close_payload = ClosePositionRequest(trade_id=trade.id, close_price=None, quantity=None)
    await close_position(close_payload, db, x_impersonate_user_id, current_user)

    # 2. Reverse parameters
    new_side = "SELL" if direction == "LONG" else "BUY"
    new_dir = "SHORT" if direction == "LONG" else "LONG"
    
    # Mirror TP/SL distances
    new_tp = 0.0
    new_sl = 0.0
    try:
        loop = asyncio.get_event_loop()
        exec_price = await loop.run_in_executor(
            None, exchange_manager.fetch_price, trade.exchange, symbol
        )
    except Exception:
        exec_price = float(trade.entry_price)
        
    exec_price = float(exec_price)
    
    if trade.take_profit > 0:
        dist = abs(float(trade.take_profit) - float(trade.entry_price))
        new_tp = exec_price - dist if new_dir == "SHORT" else exec_price + dist
    if trade.stop_loss > 0:
        dist = abs(float(trade.entry_price) - float(trade.stop_loss))
        new_sl = exec_price + dist if new_dir == "SHORT" else exec_price - dist

    # 3. Create reverse order
    from app.api.v1.orders import place_order
    from app.database.schemas import ManualOrderRequest
    order_req = ManualOrderRequest(
        symbol=symbol,
        side=new_side,
        order_type="market",
        quantity=qty,
        leverage=lev,
        margin_mode="cross",
        market_type=market_type,
        take_profit=new_tp if new_tp > 0 else None,
        stop_loss=new_sl if new_sl > 0 else None
    )
    
    res = await place_order(order_req, db, x_impersonate_user_id, current_user)

    # Log Audit Trail
    audit = AuditLog(
        user_id=effective_user.id if effective_user else None,
        action="REVERSE",
        resource="trade",
        resource_id=str(res.trade_id),
        details={
            "symbol": symbol,
            "old_direction": direction,
            "new_direction": new_dir,
            "quantity": qty,
            "mode": mode
        }
    )
    db.add(audit)
    await db.commit()

    return {"status": "reversed", "old_trade_id": trade.id, "new_trade_id": res.trade_id}


@router.post("/positions/breakeven", dependencies=[Depends(require_permission("can_manage_bots"))])
async def breakeven_position(
    req: BreakevenRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    entry = float(trade.entry_price)
    mode = (trade.mode or "paper").lower()
    
    # Calculate SL
    if req.fee_buffer:
        # Buffer of 0.2% roundtrip taker commissions
        buffer = 0.002
        new_sl = entry * (1 + buffer) if trade.direction == "LONG" else entry * (1 - buffer)
    else:
        new_sl = entry

    # Modify position TP/SL trigger orders on exchange or database
    modify_payload = ModifyPositionRequest(trade_id=trade.id, stop_loss=new_sl, take_profit=trade.take_profit)
    await modify_position(modify_payload, db)

    return {"status": "breakeven_set", "trade_id": trade.id, "stop_loss": new_sl}


@router.post("/positions/leverage-margin", dependencies=[Depends(require_permission("can_manage_bots"))])
async def update_margin_leverage(
    req: MarginLeverageRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Position is not open")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    mode = (trade.mode or "paper").lower()
    exchange = (trade.exchange or "binance").lower()
    
    if mode in ("testnet", "live") and trade.market_type == "futures":
        from app.app_state import exchange_manager
        # Call exchange update wrapper
        await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: exchange_manager.set_leverage(
                exchange, trade.symbol, req.leverage, req.margin_mode, trade.market_type
            )
        )

    old_leverage = trade.leverage
    trade.leverage = float(req.leverage)
    
    # Audit log
    audit = AuditLog(
        user_id=effective_user.id if effective_user else None,
        action="LEVERAGE_CHANGE",
        resource="trade",
        resource_id=str(trade.id),
        details={
            "symbol": trade.symbol,
            "old_leverage": old_leverage,
            "new_leverage": trade.leverage,
            "margin_mode": req.margin_mode,
            "mode": mode
        }
    )
    db.add(audit)
    await db.commit()
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    pid = f"u_{trade.user_id}" if trade.user_id else "default"
    m_type = (trade.market_type or "futures").lower()
    await _invalidate_dashboard_cache(trade.user_id, mode, m_type, pid)

    # WS Broadcast
    await ws_manager.send_to_user(trade.user_id, {
        "type": "position_update",
        "user_id": trade.user_id,
        "symbol": trade.symbol,
        "size": trade.quantity,
        "entry_price": float(trade.entry_price),
        "direction": trade.direction,
        "leverage": trade.leverage,
        "mode": mode,
    })

    return {"status": "leverage_updated", "trade_id": trade.id, "leverage": trade.leverage}


@router.post("/positions/notes", dependencies=[Depends(require_permission("can_manage_bots"))])
async def update_position_notes(
    req: UpdateNotesRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Position not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    trade.notes = req.notes
    await db.commit()
    return {"status": "success", "trade_id": trade.id, "notes": trade.notes}


@router.get("/positions/orphans", response_model=list[OrphanPositionResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_orphan_positions(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve all untracked exchange positions (orphans)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    query = select(OrphanExchangePosition)
    if effective_user:
        query = query.where(OrphanExchangePosition.user_id == effective_user.id)
    result = await db.execute(query)
    orphans = result.scalars().all()
    res = []
    for o in orphans:
        res.append(OrphanPositionResponse(
            id=o.id,
            exchange=o.exchange,
            symbol=o.symbol,
            side=o.side,
            size=o.size,
            entry_price=o.entry_price,
            leverage=o.leverage,
            mode=o.mode,
            market_type=o.market_type,
            detected_at=o.detected_at.isoformat() if o.detected_at else None,
        ))
    return res


@router.post("/positions/orphans/resolve", dependencies=[Depends(require_permission("can_manage_bots"))])
async def resolve_orphan_position(
    req: OrphanResolveRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Resolve an orphan position by either CLOSING it on the exchange or ADOPTING it into the DB."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    orphan = await db.get(OrphanExchangePosition, req.id)
    if not orphan:
        raise HTTPException(status_code=404, detail="Orphan position not found")
        
    if effective_user and orphan.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to resolve this position")

    from app.app_state import exchange_manager  # type: ignore
    mode = orphan.mode
    exchange = orphan.exchange
    market_type = orphan.market_type
    symbol = orphan.symbol
    qty = orphan.size

    if req.action == "close":
        if mode in ("testnet", "live"):
            from app.core.credentials import get_credentials
            profile_id = f"u_{orphan.user_id}"
            conn_key = f"{exchange}:{profile_id}:{mode}:{market_type}"
            is_ready = (
                exchange_manager.is_connected(conn_key)
                and exchange_manager.get_connection_mode(conn_key) == mode
                and getattr(exchange_manager, "_market_types", {}).get(conn_key) == market_type
            )
            if not is_ready:
                api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
                if not api_key or not secret:
                    raise HTTPException(status_code=400, detail=f"No {mode} API credentials available for {exchange.upper()}")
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

            close_side = "SELL" if orphan.side == "LONG" else "BUY"
            close_params = {}
            if market_type == "futures":
                if exchange != "binance":
                    close_params["reduceOnly"] = True
                else:
                    close_params["positionSide"] = orphan.side
            try:
                from app.workers.bot_worker import _place_market_close_with_adaptive_chunks

                await _place_market_close_with_adaptive_chunks(
                    asyncio.get_event_loop(),
                    exchange_manager,
                    conn_key,
                    symbol,
                    close_side,
                    qty,
                    close_params,
                    market_type,
                    int(orphan.leverage or 1),
                    "cross",
                )
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Exchange close order failed: {exc}")

        await db.delete(orphan)
        await db.commit()
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        pid = f"u_{orphan.user_id}" if orphan.user_id else "default"
        await _invalidate_dashboard_cache(orphan.user_id, mode, market_type, pid)
        return {"status": "resolved", "action": "close", "symbol": symbol}

    elif req.action == "adopt":
        if not req.bot_id:
            raise HTTPException(status_code=400, detail="bot_id is required to adopt a position")
        from app.database.models import BotConfig
        bot = await db.get(BotConfig, req.bot_id)
        if not bot:
            raise HTTPException(status_code=404, detail="Bot configuration not found")
        if bot.user_id != orphan.user_id:
            raise HTTPException(status_code=403, detail="Not authorized to bind to this bot")

        entry_price = orphan.entry_price
        side = "BUY" if orphan.side == "LONG" else "SELL"
        
        sl_pct = 0.05
        tp_pct = 0.10
        stop_loss = entry_price * (1 - sl_pct) if orphan.side == "LONG" else entry_price * (1 + sl_pct)
        take_profit = entry_price * (1 + tp_pct) if orphan.side == "LONG" else entry_price * (1 - tp_pct)

        trade = Trade(
            bot_id=bot.id,
            user_id=orphan.user_id,
            exchange=exchange,
            symbol=symbol,
            timeframe=bot.timeframe,
            market_type=market_type,
            mode=mode,
            side=side,
            direction=orphan.side,
            quantity=qty,
            leverage=orphan.leverage,
            entry_price=entry_price,
            stop_loss=stop_loss,
            take_profit=take_profit,
            status="OPEN",
            setup_type="ADOPTED",
            opened_at=datetime.now(timezone.utc).replace(tzinfo=None),
            reconciliation_status="MATCHED",
            reconciled_at=_utcnow_naive(),
        )
        db.add(trade)
        await db.delete(orphan)
        await db.commit()
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        pid = f"u_{orphan.user_id}" if orphan.user_id else "default"
        await _invalidate_dashboard_cache(orphan.user_id, mode, market_type, pid)
        return {"status": "resolved", "action": "adopt", "trade_id": trade.id, "symbol": symbol}

    else:
        raise HTTPException(status_code=400, detail="Invalid resolution action. Must be 'close' or 'adopt'")


@router.post("/positions/verify-protection", dependencies=[Depends(require_permission("can_manage_bots"))])
async def verify_protection(
    req: ProtectionVerifyRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Force a TP/SL verification check for a single trade and return the current status."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Trade is not open")
    if trade.mode not in ("testnet", "live"):
        raise HTTPException(status_code=400, detail="Verification only applies to live/testnet trades")

    from app.app_state import exchange_manager  # type: ignore
    import asyncio as _asyncio

    loop = _asyncio.get_event_loop()
    symbol = trade.symbol
    tp = float(trade.take_profit or 0.0)
    sl = float(trade.stop_loss or 0.0)
    tol = 0.001  # 0.1%

    mode, exchange, market_type, _, conn_key = await _ensure_trade_connection(db, trade)
    trigger_orders = []
    try:
        trigger_orders = await loop.run_in_executor(
            None, lambda: exchange_manager.fetch_open_trigger_orders(conn_key, symbol)
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Exchange fetch failed: {e}")

    tp_found = any(
        abs(o.get("_triggerPrice", 0.0) - tp) <= tp * tol and
        ("take_profit" in o.get("_type", "") or "tp" in o.get("_type", ""))
        for o in trigger_orders
    )
    sl_found = any(
        abs(o.get("_triggerPrice", 0.0) - sl) <= sl * tol and
        ("stop" in o.get("_type", "") or "sl" in o.get("_type", ""))
        for o in trigger_orders
    )
    # Fallback: check by stored order IDs
    if not tp_found and trade.exchange_tp_order_id:
        tp_found = any(o.get("id") == trade.exchange_tp_order_id for o in trigger_orders)
    if not sl_found and trade.exchange_sl_order_id:
        sl_found = any(o.get("id") == trade.exchange_sl_order_id for o in trigger_orders)

    from datetime import datetime
    if tp_found and sl_found:
        trade.tp_sl_verified_at = _utcnow_naive()
        trade.tp_sl_recovery_count = 0
        await db.commit()

    return {
        "trade_id": trade.id,
        "symbol": symbol,
        "tp_found": tp_found,
        "sl_found": sl_found,
        "tp_price": tp,
        "sl_price": sl,
        "open_trigger_count": len(trigger_orders),
        "tp_sl_verified_at": trade.tp_sl_verified_at.isoformat() if trade.tp_sl_verified_at else None,
        "tp_sl_recovery_count": trade.tp_sl_recovery_count,
        "status": "ok" if (tp_found and sl_found) else "missing",
    }


@router.post("/positions/recover-protection", dependencies=[Depends(require_permission("can_manage_bots"))])
async def recover_protection(
    req: ProtectionRecoverRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Manually place missing TP/SL trigger orders on the exchange for a specific trade."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if trade.status != "OPEN":
        raise HTTPException(status_code=400, detail="Trade is not open")
    if trade.mode not in ("testnet", "live"):
        raise HTTPException(status_code=400, detail="Recovery only applies to live/testnet trades")

    from app.app_state import exchange_manager  # type: ignore
    from datetime import datetime
    import asyncio as _asyncio

    loop = _asyncio.get_event_loop()
    exchange = trade.exchange
    mode = trade.mode
    symbol = trade.symbol
    qty = float(trade.quantity or 0.0)
    tp = float(trade.take_profit or 0.0)
    sl = float(trade.stop_loss or 0.0)
    lev = int(trade.leverage or 1)
    pos_side = trade.direction or ("LONG" if str(trade.side).upper() == "BUY" else "SHORT")
    close_side = "SELL" if pos_side == "LONG" else "BUY"

    # Ensure exchange is connected
    is_ready = (
        exchange_manager.is_connected(exchange)
        and exchange_manager.get_connection_mode(exchange) == mode
    )
    if not is_ready:
        profile_id = f"u_{trade.user_id}" if trade.user_id else "default"
        from app.core.credentials import get_credentials
        api_key, secret, passphrase = await get_credentials(db, profile_id, exchange, mode)
        if not api_key or not secret:
            raise HTTPException(status_code=400, detail=f"No {mode} credentials available for {exchange.upper()}")
        success, msg = exchange_manager.connect(
            exchange, api_key=api_key, secret=secret, passphrase=passphrase,
            is_demo=(mode == "testnet"), trading_mode=mode, market_type=trade.market_type, validate=False,
        )
        if not success:
            raise HTTPException(status_code=400, detail=f"Exchange reconnect failed: {msg}")

    results = {"trade_id": trade.id, "symbol": symbol}

    if req.recover_tp and tp > 0:
        try:
            r = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=exchange, symbol=symbol, side=close_side, qty=qty,
                    trigger_price=tp, order_type="take_profit",
                    market_type="futures", leverage=lev, position_side=pos_side,
                ),
            )
            trade.exchange_tp_order_id = r.get("id") or r.get("orderId")
            results["tp_order_id"] = trade.exchange_tp_order_id
            results["tp_status"] = "placed"
        except Exception as e:
            results["tp_status"] = f"failed: {e}"

    if req.recover_sl and sl > 0:
        try:
            r = await loop.run_in_executor(
                None,
                lambda: exchange_manager.create_trigger_order(
                    exchange_id=exchange, symbol=symbol, side=close_side, qty=qty,
                    trigger_price=sl, order_type="stop",
                    market_type="futures", leverage=lev, position_side=pos_side,
                ),
            )
            trade.exchange_sl_order_id = r.get("id") or r.get("orderId")
            results["sl_order_id"] = trade.exchange_sl_order_id
            results["sl_status"] = "placed"
        except Exception as e:
            results["sl_status"] = f"failed: {e}"

    if results.get("tp_status") == "placed" and results.get("sl_status") == "placed":
        trade.tp_sl_verified_at = _utcnow_naive()
        trade.tp_sl_recovery_count = 0

    await db.commit()
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    pid = f"u_{trade.user_id}" if trade.user_id else "default"
    m_type = (trade.market_type or "futures").lower()
    await _invalidate_dashboard_cache(trade.user_id, mode, m_type, pid)
    return results

