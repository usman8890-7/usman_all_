"""Sync API: endpoints to check sync status, trigger manual sync, and query snapshots."""
from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import (
    User, Settings, UserEnvironmentBalance,
    ExchangeOrderSnapshot, ExchangePositionSnapshot, ExchangeBalanceSnapshot, Trade, BotConfig
)
from app.database.session import get_db
from app.database.schemas import (
    ExchangeBalanceSnapshotResponse, ExchangePositionSnapshotResponse, SyncStatusResponse
)
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.core.exchange_manager import clean_symbol_key
from app.api.v1.dashboard import _invalidate_dashboard_cache

router = APIRouter()


@router.get("/sync/status", response_model=SyncStatusResponse, dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_sync_status(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve the status and freshness timestamps of exchange sync operations."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else x_profile_id

    # 1. Fetch current trading mode
    from app.core.credentials import profile_setting_key
    mode_key = profile_setting_key(pid, "trading_mode")
    res_mode = await db.execute(select(Settings).where(Settings.key == mode_key))
    row_mode = res_mode.scalar_one_or_none()
    current_mode = row_mode.value.lower() if row_mode and row_mode.value else "paper"

    # 2. Fetch exchange truth override setting
    res_override = await db.execute(select(Settings).where(Settings.key == "exchange_truth_override"))
    row_override = res_override.scalar_one_or_none()
    override_enabled = (row_override.value.lower() == "true") if row_override else True

    # 3. Retrieve latest balance sync timestamp
    res_bal = await db.execute(
        select(UserEnvironmentBalance.last_synced_at).where(
            and_(
                UserEnvironmentBalance.user_id == effective_user.id,
                UserEnvironmentBalance.mode == current_mode
            )
        ).order_by(UserEnvironmentBalance.last_synced_at.desc()).limit(1)
    )
    bal_synced_at = res_bal.scalar()

    # 4. Retrieve latest position sync timestamp
    res_pos = await db.execute(
        select(ExchangePositionSnapshot.last_synced_at).where(
            and_(
                ExchangePositionSnapshot.user_id == effective_user.id,
                ExchangePositionSnapshot.mode == current_mode
            )
        ).order_by(ExchangePositionSnapshot.last_synced_at.desc()).limit(1)
    )
    pos_synced_at = res_pos.scalar()

    # 5. Retrieve latest order sync timestamp
    res_ord = await db.execute(
        select(ExchangeOrderSnapshot.last_synced_at).where(
            and_(
                ExchangeOrderSnapshot.user_id == effective_user.id,
                ExchangeOrderSnapshot.mode == current_mode
            )
        ).order_by(ExchangeOrderSnapshot.last_synced_at.desc()).limit(1)
    )
    ord_synced_at = res_ord.scalar()

    return SyncStatusResponse(
        balance_synced_at=bal_synced_at,
        position_synced_at=pos_synced_at,
        order_synced_at=ord_synced_at,
        exchange_truth_override=override_enabled
    )


@router.post("/sync/trigger", dependencies=[Depends(require_permission("can_manage_bots"))])
async def trigger_sync(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Trigger a real-time manual sync of balances, positions, and orders for the current user."""
    from app.app_state import exchange_manager  # type: ignore
    from app.core.credentials import profile_setting_key, lane_for_mode
    from ccxt import OrderNotFound

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else x_profile_id

    # Resolve settings
    ex_key = profile_setting_key(pid, "exchange")
    res_ex = await db.execute(select(Settings).where(Settings.key == ex_key))
    row_ex = res_ex.scalar_one_or_none()
    exchange = row_ex.value.lower() if row_ex and row_ex.value else "binance"

    mode_key = profile_setting_key(pid, "trading_mode")
    res_mode = await db.execute(select(Settings).where(Settings.key == mode_key))
    row_mode = res_mode.scalar_one_or_none()
    mode = row_mode.value.lower() if row_mode and row_mode.value else "paper"

    mt_key = profile_setting_key(pid, "market_type")
    res_mt = await db.execute(select(Settings).where(Settings.key == mt_key))
    row_mt = res_mt.scalar_one_or_none()
    market_type = row_mt.value.lower() if row_mt and row_mt.value else "futures"

    if mode == "paper":
        return {"status": "success", "message": "Paper trading mode active. No exchange sync required."}

    conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
    # Connect to exchange
    is_ready = (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
    )
    if not is_ready:
        from app.core.credentials import get_credentials
        lane = lane_for_mode(mode)
        acc_key = profile_setting_key(pid, f"{exchange}_{lane}_active_account")
        res_acc = await db.execute(select(Settings).where(Settings.key == acc_key))
        row_acc = res_acc.scalar_one_or_none()
        active_acc = row_acc.value if row_acc and row_acc.value else "Default"

        api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, active_acc)
        if not api_key or not secret:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"API credentials missing for {exchange.upper()} ({mode})"
            )
        success, _ = exchange_manager.connect(
            conn_key, api_key=api_key, secret=secret, passphrase=passphrase,
            is_demo=(mode == "testnet"), trading_mode=mode, market_type=market_type, validate=False
        )
        if not success:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to connect to exchange {exchange.upper()} ({mode})"
            )

    loop = asyncio.get_event_loop()

    # 1. Sync Balances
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

        res_bal_row = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(
                    UserEnvironmentBalance.user_id == effective_user.id,
                    UserEnvironmentBalance.mode == mode,
                    UserEnvironmentBalance.market_type == market_type
                )
            )
        )
        bal_row = res_bal_row.scalar_one_or_none()
        if bal_row:
            bal_row.balance = total_bal
            bal_row.last_synced_at = datetime.utcnow()
        else:
            db.add(UserEnvironmentBalance(
                user_id=effective_user.id,
                mode=mode,
                market_type=market_type,
                balance=total_bal,
                last_synced_at=datetime.utcnow()
            ))

        # Log Balance Snapshot
        res_snap = await db.execute(
            select(ExchangeBalanceSnapshot).where(
                and_(
                    ExchangeBalanceSnapshot.user_id == effective_user.id,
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
            snap_row.last_synced_at = datetime.utcnow()
        else:
            db.add(ExchangeBalanceSnapshot(
                user_id=effective_user.id,
                exchange=exchange,
                mode=mode,
                currency="USDT",
                total=total_bal,
                free=free_bal,
                used=used_bal,
                last_synced_at=datetime.utcnow()
            ))

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Balance synchronization failed: {str(e)}"
        )

    # 2. Sync Positions
    exchange_positions = {}
    try:
        raw_positions = await loop.run_in_executor(
            None, lambda: exchange_manager.fetch_positions(conn_key)
        )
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
                            ExchangePositionSnapshot.user_id == effective_user.id,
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
                    pos_snap.last_synced_at = datetime.utcnow()
                else:
                    db.add(ExchangePositionSnapshot(
                        user_id=effective_user.id,
                        exchange=exchange,
                        mode=mode,
                        symbol=symbol_cleaned,
                        side=side,
                        size=size,
                        entry_price=entry_price,
                        unrealized_pnl=unrealized_pnl,
                        leverage=leverage,
                        raw=p,
                        last_synced_at=datetime.utcnow()
                    ))

        # Clean up resolved snapshots
        res_all_pos_snaps = await db.execute(
            select(ExchangePositionSnapshot).where(
                and_(
                    ExchangePositionSnapshot.user_id == effective_user.id,
                    ExchangePositionSnapshot.exchange == exchange,
                    ExchangePositionSnapshot.mode == mode
                )
            )
        )
        all_pos_snaps = res_all_pos_snaps.scalars().all()
        for ps in all_pos_snaps:
            if (clean_symbol_key(ps.symbol), ps.side) not in exchange_positions:
                await db.delete(ps)

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Position synchronization failed: {str(e)}"
        )

    # 3. Sync Orders & Stale Recovery
    try:
        # Retrieve trades stuck in PLACING or PENDING_ENTRY
        res_stale = await db.execute(
            select(Trade).where(
                and_(
                    Trade.user_id == effective_user.id,
                    Trade.exchange == exchange,
                    Trade.mode == mode,
                    Trade.market_type == market_type,
                    Trade.status.in_(["PLACING", "PENDING_ENTRY"])
                )
            )
        )
        stale_trades = res_stale.scalars().all()

        for trade in stale_trades:
            o_id = trade.order_id or trade.client_order_id
            if not o_id:
                continue

            try:
                order_info = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_order(conn_key, o_id, trade.symbol)
                )
                o_status = order_info.get("status")

                if o_status == "closed":
                    trade.status = "OPEN"
                    trade.order_id = str(order_info.get("id") or trade.order_id)
                    trade.entry_price = float(order_info.get("average") or order_info.get("price") or trade.entry_price)
                    trade.quantity = float(order_info.get("filled") or trade.quantity)
                    trade.drift_reason = "Manual triggered sync: Recovered filled stale order"
                    trade.drift_resolved_at = datetime.utcnow()
                    db.add(trade)

                elif o_status in ("canceled", "cancelled", "expired", "rejected"):
                    trade.status = "CANCELLED"
                    trade.exit_reason = "EXCHANGE_CANCEL"
                    trade.closed_at = datetime.utcnow()
                    trade.drift_reason = "Manual triggered sync: Stale order cancelled on exchange"
                    trade.drift_resolved_at = datetime.utcnow()
                    db.add(trade)

            except OrderNotFound:
                trade.status = "FAILED"
                trade.notes = "Order not found on exchange (manual sync phantom trade recovery)"
                trade.closed_at = datetime.utcnow()
                trade.drift_reason = "Phantom order"
                trade.drift_resolved_at = datetime.utcnow()
                db.add(trade)
            except Exception:
                pass

        # Query and snapshot active symbols
        res_bots = await db.execute(
            select(BotConfig.symbol).where(
                and_(
                    BotConfig.user_id == effective_user.id,
                    BotConfig.active == True
                )
            )
        )
        symbols = {row[0] for row in res_bots.fetchall()}
        for sym in symbols:
            try:
                recent_orders = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_orders(conn_key, sym, limit=10)
                )
                for o in recent_orders:
                    o_id = str(o.get("id") or "")
                    if not o_id:
                        continue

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
                    o_dt = datetime.utcfromtimestamp(ts_ms / 1000.0) if ts_ms else None
                    fee_info = o.get("fee")
                    fee_str = json.dumps(fee_info) if fee_info else None

                    if o_snap:
                        o_snap.status = o.get("status")
                        o_snap.filled = float(o.get("filled") or 0.0)
                        o_snap.remaining = float(o.get("remaining") or 0.0)
                        o_snap.average = float(o.get("average") or o.get("price") or 0.0)
                        o_snap.fee = fee_str
                        o_snap.last_synced_at = datetime.utcnow()
                    else:
                        db.add(ExchangeOrderSnapshot(
                            user_id=effective_user.id,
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
                            last_synced_at=datetime.utcnow()
                        ))
            except Exception:
                pass

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Order synchronization failed: {str(e)}"
        )

    await db.commit()
    await _invalidate_dashboard_cache(effective_user.id, mode, market_type, pid)

    return {"status": "success", "message": "Manual synchronization executed successfully."}


@router.get("/sync/history/balance", response_model=List[ExchangeBalanceSnapshotResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_balance_history(
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve historical balance snapshots for audit logs or chart plotting."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else x_profile_id

    # Resolve settings
    from app.core.credentials import profile_setting_key
    mode_key = profile_setting_key(pid, "trading_mode")
    res_mode = await db.execute(select(Settings).where(Settings.key == mode_key))
    row_mode = res_mode.scalar_one_or_none()
    current_mode = row_mode.value.lower() if row_mode and row_mode.value else "paper"

    res = await db.execute(
        select(ExchangeBalanceSnapshot).where(
            and_(
                ExchangeBalanceSnapshot.user_id == effective_user.id,
                ExchangeBalanceSnapshot.mode == current_mode
            )
        ).order_by(ExchangeBalanceSnapshot.last_synced_at.desc()).limit(limit)
    )
    return res.scalars().all()


@router.get("/sync/history/positions", response_model=List[ExchangePositionSnapshotResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_position_history(
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve historical position snapshots."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else x_profile_id

    from app.core.credentials import profile_setting_key
    mode_key = profile_setting_key(pid, "trading_mode")
    res_mode = await db.execute(select(Settings).where(Settings.key == mode_key))
    row_mode = res_mode.scalar_one_or_none()
    current_mode = row_mode.value.lower() if row_mode and row_mode.value else "paper"

    res = await db.execute(
        select(ExchangePositionSnapshot).where(
            and_(
                ExchangePositionSnapshot.user_id == effective_user.id,
                ExchangePositionSnapshot.mode == current_mode
            )
        ).order_by(ExchangePositionSnapshot.last_synced_at.desc()).limit(limit)
    )
    return res.scalars().all()


@router.post("/sync/override", dependencies=[Depends(require_permission("can_manage_bots"))])
async def configure_override(
    enabled: bool,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Toggle the exchange truth override policy (global setting)."""
    # Only CEO/FOUNDER/ADMIN can configure override settings
    if current_user.role.upper() not in ("FOUNDER", "ADMIN"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admin level users can change the exchange truth override settings."
        )

    res_setting = await db.execute(
        select(Settings).where(Settings.key == "exchange_truth_override")
    )
    setting_row = res_setting.scalar_one_or_none()
    val_str = "true" if enabled else "false"

    if setting_row:
        setting_row.value = val_str
    else:
        db.add(Settings(key="exchange_truth_override", value=val_str))

    await db.commit()
    return {"status": "success", "message": f"Exchange truth override policy configured to: {enabled}"}
