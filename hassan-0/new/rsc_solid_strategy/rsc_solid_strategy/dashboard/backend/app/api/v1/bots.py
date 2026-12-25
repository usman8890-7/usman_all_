"""Bots API: create, list, delete, start, stop bots with multi-user isolation."""
from __future__ import annotations

import secrets
from datetime import datetime, timezone
from typing import Dict, Any

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import BotConfig, BotResumeState, PendingSignal, Settings, Trade, User
from app.database.schemas import BotCreateRequest, BotResponse
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission

router = APIRouter()


def _bot_type_label(mode: str | None, is_demo: bool | None = None) -> str:
    mode_norm = (mode or "paper").lower()
    if mode_norm == "live":
        return "Live Trading"
    if mode_norm == "testnet":
        return "Demo"
    if is_demo is False and mode_norm == "paper":
        return "Paper Trading"
    return "Paper Trading"


def _runtime_seconds(bot: BotConfig, now: datetime | None = None) -> int:
    if not bot.active or not bot.created_at:
        return 0
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    created = bot.created_at
    if created.tzinfo is not None:
        created = created.astimezone(timezone.utc).replace(tzinfo=None)
    return max(0, int((now - created).total_seconds()))


def _embedded_worker_disabled() -> bool:
    import os

    return os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no")


def _history_remove_block_reason(active: bool, running: bool) -> str | None:
    if active or running:
        return "Stop this bot before hiding it from history. Active/running bots stay visible to prevent accidental removal."
    return None


def _enrich_settings_from_snapshot(settings: Dict[str, Any] | None, snap: Dict[str, Any]) -> Dict[str, Any]:
    enriched = dict(settings or {})
    fields_to_map = {
        "strategy_id": "strategy_id",
        "strategy_ids": "strategy_ids",
        "fund_allocation": "fund_allocation",
        "allowed_trading_capital": "allowed_trading_capital",
        "allocated_size": "allocated_size",
        "risk_pct": "risk_pct",
        "risk_usd": "risk_usd",
        "reward_ratio": "reward_ratio",
        "max_trades_per_day": "max_trades_per_day",
        "max_concurrent": "max_concurrent",
        "direction": "direction",
        "exchange": "exchange",
        "market_type": "market_type",
        "mode": "mode",
        "symbol": "symbol",
        "timeframe": "timeframe",
    }
    for snap_key, settings_key in fields_to_map.items():
        if enriched.get(settings_key) is None and snap.get(snap_key) is not None:
            enriched[settings_key] = snap[snap_key]
            
    if "pairs" not in enriched:
        symbol = snap.get("symbol") or enriched.get("symbol")
        timeframe = snap.get("timeframe") or enriched.get("timeframe") or "1h"
        fund_allocation = snap.get("fund_allocation") or enriched.get("fund_allocation")
        if symbol:
            enriched["pairs"] = [{
                "symbol": symbol,
                "execution_timeframe": timeframe,
                "fund_allocation": fund_allocation
            }]
    return enriched


# ── Unique 8-digit Bot ID ─────────────────────────────────────────────────────

async def _generate_unique_bot_id(db: AsyncSession) -> int:
    """Generate a unique exactly-8-digit professional Bot ID (10000000–99999999)."""
    for _ in range(40):
        candidate = secrets.randbelow(90_000_000) + 10_000_000
        existing = await db.get(BotConfig, candidate)
        trade_res = await db.execute(select(Trade.id).where(Trade.bot_id == candidate).limit(1))
        trade_exists = trade_res.scalar_one_or_none() is not None
        if existing is None and not trade_exists:
            return candidate
    raise HTTPException(
        status_code=500,
        detail="Could not allocate a unique Bot ID. Please try again.",
    )


async def repair_legacy_bot_ids(db: AsyncSession) -> int:
    """Move old sequential Bot IDs and orphan trade history IDs to unique 8-digit IDs."""
    result = await db.execute(select(BotConfig).where(BotConfig.id < 10_000_000))
    legacy_bots = result.scalars().all()
    repaired = 0
    for bot in legacy_bots:
        old_id = bot.id
        new_id = await _generate_unique_bot_id(db)

        trades_res = await db.execute(select(Trade).where(Trade.bot_id == old_id))
        for trade in trades_res.scalars().all():
            snap = dict(trade.strategy_snapshot or {})
            if snap.get("bot_id") == old_id or str(snap.get("bot_id") or "") == str(old_id):
                snap["bot_id"] = new_id
                trade.strategy_snapshot = snap
            trade.bot_id = new_id  # type: ignore[assignment]
        await db.execute(BotResumeState.__table__.update().where(BotResumeState.bot_id == old_id).values(bot_id=new_id))
        await db.execute(PendingSignal.__table__.delete().where(PendingSignal.bot_id == old_id))
        bot.id = new_id
        repaired += 1

    orphan_res = await db.execute(
        select(Trade.bot_id)
        .where(Trade.bot_id.is_not(None), Trade.bot_id < 10_000_000)
        .group_by(Trade.bot_id)
    )
    for old_id in orphan_res.scalars().all():
        if old_id is None:
            continue
        existing_bot = await db.get(BotConfig, old_id)
        if existing_bot:
            continue
        new_id = await _generate_unique_bot_id(db)
        trades_res = await db.execute(select(Trade).where(Trade.bot_id == old_id))
        for trade in trades_res.scalars().all():
            snap = dict(trade.strategy_snapshot or {})
            if snap.get("bot_id") == old_id or str(snap.get("bot_id") or "") == str(old_id):
                snap["bot_id"] = new_id
                trade.strategy_snapshot = snap
            trade.bot_id = new_id  # type: ignore[assignment]
        await db.execute(BotResumeState.__table__.update().where(BotResumeState.bot_id == old_id).values(bot_id=new_id))
        await db.execute(PendingSignal.__table__.delete().where(PendingSignal.bot_id == old_id))
        repaired += 1

    if repaired:
        await db.commit()
    return repaired


# ── Internal helpers ──────────────────────────────────────────────────────────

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


async def _current_market_type(db: AsyncSession, profile_id: str) -> str:
    from app.core.credentials import profile_setting_key
    from app.database.models import Settings
    key = profile_setting_key(profile_id, "market_type")
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    if row and row.value:
        return row.value
    result = await db.execute(select(Settings).where(Settings.key == "market_type"))
    row = result.scalar_one_or_none()
    return (row.value if row and row.value else "spot")


async def _get_bot_stats(db: AsyncSession, mode: str, user_id: int | None) -> dict:
    from app.database.models import Trade
    from sqlalchemy import func, case
    stats_query = select(
        Trade.bot_id,
        func.sum(Trade.net_pnl).label("profit"),
        func.sum(case((Trade.status == "WIN", 1), else_=0)).label("wins"),
        func.count(Trade.id).label("total")
    ).where(
        Trade.mode == mode,
        Trade.status.in_(["WIN", "LOSS"])
    )
    if user_id:
        stats_query = stats_query.where(Trade.user_id == user_id)
    stats_query = stats_query.group_by(Trade.bot_id)

    stats_res = await db.execute(stats_query)
    return {row.bot_id: row for row in stats_res.fetchall() if row.bot_id is not None}


async def bust_cache(user_id: int | None, profile_id: str) -> None:
    try:
        from app.api.v1.dashboard import _invalidate_dashboard_cache
        for mode in ("paper", "testnet", "live"):
            for mt in ("spot", "futures"):
                await _invalidate_dashboard_cache(user_id, mode, mt, profile_id)
    except Exception:
        pass


def _positive_setting(settings: dict, *keys: str) -> float | None:
    for key in keys:
        raw = settings.get(key)
        if raw is None or raw == "":
            continue
        try:
            value = float(raw)
        except (TypeError, ValueError):
            continue
        if value > 0:
            return value
    return None


def normalize_capital_settings(settings: dict) -> dict:
    """Persist one unambiguous allocation base for live sizing/reporting."""
    clean = dict(settings or {})
    allocation = _positive_setting(
        clean,
        "fund_allocation",
        "max_fund_allocation",
        "allowed_trading_capital",
        "allocated_size",
        "account_size",
    )
    if allocation is not None:
        clean["allowed_trading_capital"] = allocation
        clean.setdefault("fund_allocation", allocation)
        clean.setdefault("max_fund_allocation", allocation)
        clean.setdefault("account_size", allocation)

        risk_pct = _positive_setting(clean, "risk_pct") or 1.0
        clean["risk_usd"] = allocation * (risk_pct / 100.0)

    pairs = clean.get("pairs")
    if isinstance(pairs, list):
        clean["pairs"] = [
            normalize_capital_settings(p) if isinstance(p, dict) else p
            for p in pairs
        ]

    return clean


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/bots", response_model=list[BotResponse], dependencies=[Depends(require_permission("can_manage_bots"))])
async def list_bots(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    from app.app_state import bot_engine  # type: ignore
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    await repair_legacy_bot_ids(db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"

    current_mode = await _current_mode(db, profile_id)
    current_market_type = await _current_market_type(db, profile_id)
    query = select(BotConfig).where(BotConfig.mode == current_mode, BotConfig.market_type == current_market_type)
    if effective_user:
        query = query.where(or_(BotConfig.user_id == effective_user.id, BotConfig.user_id.is_(None)))
    query = query.order_by(BotConfig.id.desc())

    result = await db.execute(query)
    bots = [b for b in result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

    bot_stats = await _get_bot_stats(db, current_mode, effective_user.id if effective_user else None)

    import os
    res = []
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    for b in bots:
        stat = bot_stats.get(b.id)
        profit_usd = float(stat.profit) if stat and stat.profit is not None else 0.0
        wins = int(stat.wins) if stat and stat.wins is not None else 0
        total = int(stat.total) if stat and stat.total is not None else 0
        win_rate_pct = round(wins / total * 100, 2) if total > 0 else 0.0

        res.append(
            BotResponse(
                id=b.id, name=b.name, exchange=b.exchange, symbol=b.symbol,
                timeframe=b.timeframe, mode=b.mode, market_type=b.market_type or "spot",
                active=b.active,
                is_running=b.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else bot_engine.is_running(b.id),
                strategy_settings=b.strategy_settings or {},
                created_at=b.created_at.replace(tzinfo=timezone.utc).isoformat() if b.created_at else None,
                profit_usd=profit_usd,
                pnl_usd=profit_usd,
                win_rate_pct=win_rate_pct,
                bot_type=_bot_type_label(b.mode, b.is_demo),
                runtime_seconds=_runtime_seconds(b, now),
            )
        )
    return res


@router.get("/bots/history", dependencies=[Depends(require_permission("can_manage_bots"))])
async def bot_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Professional bot timeline: active configs plus immutable trade snapshots.
    Sorted newest-first (most recent activity at top, oldest at bottom).
    """
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    await repair_legacy_bot_ids(db)
    
    # Query ALL bots for this user (never hide any bot from history)
    query = select(BotConfig)
    if effective_user:
        query = query.where(or_(BotConfig.user_id == effective_user.id, BotConfig.user_id.is_(None)))
    bots_res = await db.execute(query.order_by(BotConfig.created_at.desc()))
    bots = bots_res.scalars().all()
    active_bot_ids = {bot.id for bot in bots}
    hidden_bot_ids = set()

    from app.app_state import bot_engine  # type: ignore

    history: dict[str, dict] = {}
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    for bot in bots:
        settings = bot.strategy_settings or {}
        pairs = settings.get("pairs") or []
        pair_symbols = [p["symbol"] for p in pairs if isinstance(p, dict) and p.get("symbol")]
        all_symbols = pair_symbols if pair_symbols else ([bot.symbol] if bot.symbol else [])
        pair_tfs = [p.get("execution_timeframe") or p.get("timeframe") for p in pairs if isinstance(p, dict) and (p.get("execution_timeframe") or p.get("timeframe"))]
        all_tfs = pair_tfs if pair_tfs else ([bot.timeframe] if bot.timeframe else [])

        key = f"active:{bot.id}"
        is_running = bool(bot.active) if _embedded_worker_disabled() else bool(bot_engine.is_running(bot.id))
        is_deleted = bool(settings.get("deleted"))
        status_label = "deleted" if is_deleted else ("active" if bot.active else "stopped")
        block_reason = _history_remove_block_reason(bool(bot.active), is_running)
        history[key] = {
            "bot_id": bot.id,
            "bot_name": bot.name,
            "status": status_label,
            "active": bool(bot.active),
            "is_running": is_running,
            "is_current_bot": not is_deleted,
            "can_remove_from_history": block_reason is None,
            "remove_block_reason": block_reason,
            "source": "current_bot",
            "exchange": bot.exchange,
            "symbol": bot.symbol,
            "timeframe": bot.timeframe,
            "mode": bot.mode,
            "bot_type": _bot_type_label(bot.mode, bot.is_demo),
            "market_type": bot.market_type or "spot",
            "strategy_id": settings.get("strategy_id"),
            "strategy_ids": settings.get("strategy_ids"),
            "settings": settings,
            "created_at": bot.created_at.replace(tzinfo=timezone.utc).isoformat() if bot.created_at else None,
            "first_trade_at": None,
            "last_trade_at": None,
            "trade_count": 0,
            "net_pnl": 0.0,
            "pnl_usd": 0.0,
            "runtime_seconds": _runtime_seconds(bot, now),
            "symbols": list(dict.fromkeys(all_symbols)),
            "timeframes": list(dict.fromkeys(all_tfs)),
        }

    trades_query = select(Trade).where(Trade.bot_id.is_not(None))
    if effective_user:
        trades_query = trades_query.where(Trade.user_id == effective_user.id)
    trades_res = await db.execute(trades_query.order_by(Trade.opened_at.asc()))
    for trade in trades_res.scalars().all():
        snap = trade.strategy_snapshot or {}
        snap_bot_id = snap.get("bot_id")
        bot_id = trade.bot_id or snap_bot_id
        if bot_id in hidden_bot_ids:
            continue
        if isinstance(snap_bot_id, int) and snap_bot_id < 10_000_000 and trade.bot_id:
            snap["bot_id"] = trade.bot_id
            trade.strategy_snapshot = snap
        key = f"active:{bot_id}" if bot_id in active_bot_ids else f"snapshot:{bot_id}"
        # Extract the nested settings dict; if empty/missing, reconstruct from top-level snapshot fields
        # (build_trade_strategy_snapshot stores both the full settings dict AND key fields at top level)
        raw_settings = snap.get("settings") if isinstance(snap.get("settings"), dict) else {}
        settings = _enrich_settings_from_snapshot(raw_settings, snap)
        if key not in history:
            history[key] = {
                "bot_id": bot_id,
                "bot_name": snap.get("bot_name") or f"Deleted Bot #{bot_id}",
                "status": "deleted_or_missing",
                "active": False,
                "is_running": False,
                "is_current_bot": False,
                "can_remove_from_history": True,
                "remove_block_reason": None,
                "source": "trade_snapshot",
                "exchange": snap.get("exchange") or trade.exchange,
                "symbol": snap.get("symbol") or trade.symbol,
                "timeframe": snap.get("timeframe") or trade.timeframe,
                "mode": snap.get("mode") or trade.mode,
                "bot_type": _bot_type_label(snap.get("mode") or trade.mode),
                "market_type": snap.get("market_type") or trade.market_type,
                "strategy_id": snap.get("strategy_id") or settings.get("strategy_id"),
                "strategy_ids": snap.get("strategy_ids") or settings.get("strategy_ids"),
                "settings": settings,
                "created_at": None,
                "first_trade_at": None,
                "last_trade_at": None,
                "trade_count": 0,
                "net_pnl": 0.0,
                "pnl_usd": 0.0,
                "runtime_seconds": 0,
                "symbols": [],
                "timeframes": [],
            }
        row = history[key]
        row["trade_count"] += 1
        row["net_pnl"] = round(float(row["net_pnl"]) + float(trade.net_pnl or 0.0), 4)
        row["pnl_usd"] = row["net_pnl"]
        opened = trade.opened_at.replace(tzinfo=timezone.utc).isoformat() if trade.opened_at else None
        if opened:
            if not row["first_trade_at"] or opened < row["first_trade_at"]:
                row["first_trade_at"] = opened
            if not row["last_trade_at"] or opened > row["last_trade_at"]:
                row["last_trade_at"] = opened
        if trade.symbol and trade.symbol not in row["symbols"]:
            row["symbols"].append(trade.symbol)
        if trade.timeframe and trade.timeframe not in row["timeframes"]:
            row["timeframes"].append(trade.timeframe)

    # Newest first: most recent last_trade_at or created_at at top
    def _sort_key(item: dict) -> str:
        return item.get("last_trade_at") or item.get("created_at") or ""

    await db.commit()
    items = sorted(history.values(), key=_sort_key, reverse=True)
    return {"items": items}


@router.post("/bots", response_model=BotResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def create_bot(
    req: BotCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    unique_id = await _generate_unique_bot_id(db)
    bot = BotConfig(
        id=unique_id,
        name=req.name,
        exchange=req.exchange.lower(),
        symbol=req.symbol.upper(),
        timeframe=req.timeframe.lower(),
        mode=req.mode,
        is_demo=req.mode == "paper",
        market_type=req.market_type,
        active=False,
        strategy_settings=normalize_capital_settings(req.strategy_settings),
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        user_id=effective_user.id if effective_user else None,
    )
    db.add(bot)
    await db.commit()
    await db.refresh(bot)

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return BotResponse(
        id=bot.id, name=bot.name, exchange=bot.exchange, symbol=bot.symbol,
        timeframe=bot.timeframe, mode=bot.mode, market_type=bot.market_type or "spot",
        active=bot.active, is_running=False,
        strategy_settings=bot.strategy_settings or {},
        created_at=bot.created_at.replace(tzinfo=timezone.utc).isoformat() if bot.created_at else None,
    )


@router.delete("/bots/history", dependencies=[Depends(require_permission("can_manage_bots"))])
async def clear_bot_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Hide all stopped bots from dashboard history for the user."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    # 1. Fetch all existing BotConfigs for this user
    query = select(BotConfig).where(BotConfig.hidden_from_history_at.is_(None))
    if effective_user:
        query = query.where(BotConfig.user_id == effective_user.id)

    bots_res = await db.execute(query)
    bots = bots_res.scalars().all()

    from app.app_state import bot_engine  # type: ignore

    hidden_count = 0
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    existing_bot_ids = set()
    for bot in bots:
        existing_bot_ids.add(bot.id)
        is_running = bool(bot.active) if _embedded_worker_disabled() else bool(bot_engine.is_running(bot.id))
        if not bot.active and not is_running:
            bot.hidden_from_history_at = now_utc
            hidden_count += 1

    # 2. Fetch all unique bot_ids from Trade for this user to cover snapshot-only/deleted bots
    trades_query = select(Trade.bot_id).where(Trade.bot_id.is_not(None))
    if effective_user:
        trades_query = trades_query.where(Trade.user_id == effective_user.id)
    trades_query = trades_query.group_by(Trade.bot_id)
    trades_res = await db.execute(trades_query)
    trade_bot_ids = set(trades_res.scalars().all())

    # Find orphan/legacy bot_ids that don't have a BotConfig in the database
    orphan_bot_ids = trade_bot_ids - existing_bot_ids
    if orphan_bot_ids:
        # Check if any orphan already has a hidden BotConfig row
        hidden_cfgs_query = select(BotConfig.id).where(BotConfig.id.in_(list(orphan_bot_ids)))
        hidden_cfgs_res = await db.execute(hidden_cfgs_query)
        known_hidden_ids = set(hidden_cfgs_res.scalars().all())

        real_orphans = orphan_bot_ids - known_hidden_ids
        for o_id in real_orphans:
            o_trade_res = await db.execute(select(Trade).where(Trade.bot_id == o_id))
            o_trade = o_trade_res.scalars().first()
            if o_trade:
                snap = o_trade.strategy_snapshot or {}
                o_bot = BotConfig(
                    id=o_id,
                    user_id=effective_user.id if effective_user else None,
                    name=snap.get("bot_name") or f"Deleted Bot #{o_id}",
                    exchange=o_trade.exchange or "binance",
                    symbol=o_trade.symbol or "BTCUSDT",
                    timeframe=o_trade.timeframe or "1h",
                    mode=o_trade.mode or "paper",
                    market_type=o_trade.market_type or "spot",
                    active=False,
                    strategy_settings=snap.get("settings") or {},
                    hidden_from_history_at=now_utc,
                )
                db.add(o_bot)
                hidden_count += 1

    if hidden_count > 0:
        await db.commit()
        profile_id = f"u_{effective_user.id}" if effective_user else "default"
        await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {"status": "cleared", "count": hidden_count}


@router.delete("/bots/history/{bot_id}", dependencies=[Depends(require_permission("can_manage_bots"))])
async def delete_bot_history(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Hide a stopped bot from dashboard history without mutating trades."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        # Check if trade history exists for this bot to verify it is a valid ID
        trade_check = await db.execute(select(Trade).where(Trade.bot_id == bot_id))
        trade = trade_check.scalars().first()
        if not trade:
            raise HTTPException(status_code=404, detail="Bot not found and has no trades")
        
        # Verify trade ownership
        if effective_user and trade.user_id != effective_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to remove this bot from history")

        # Create placeholder
        snap = trade.strategy_snapshot or {}
        bot = BotConfig(
            id=bot_id,
            user_id=effective_user.id if effective_user else None,
            name=snap.get("bot_name") or f"Deleted Bot #{bot_id}",
            exchange=trade.exchange or "binance",
            symbol=trade.symbol or "BTCUSDT",
            timeframe=trade.timeframe or "1h",
            mode=trade.mode or "paper",
            market_type=trade.market_type or "spot",
            active=False,
            strategy_settings=snap.get("settings") or {},
        )
        db.add(bot)
    elif effective_user and bot.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to remove this bot from history")

    from app.app_state import bot_engine  # type: ignore

    is_running = bool(bot.active) if _embedded_worker_disabled() else bool(bot_engine.is_running(bot_id))
    block_reason = _history_remove_block_reason(bool(bot.active), is_running)
    if block_reason:
        raise HTTPException(status_code=409, detail=block_reason)

    bot.hidden_from_history_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.commit()

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)
    return {"status": "hidden", "bot_id": bot_id, "active": bot.active, "is_running": is_running}


@router.get("/bots/share/{bot_id}", dependencies=[Depends(require_permission("can_manage_bots"))])
async def share_bot_settings(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return full saved strategy settings for a Bot ID so users can restore them."""
    bot = await db.get(BotConfig, bot_id)
    if not bot:
        # Bot not in BotConfig — try to reconstruct from the most recent trade snapshot
        trade_res = await db.execute(
            select(Trade).where(Trade.bot_id == bot_id, Trade.strategy_snapshot.is_not(None)).order_by(Trade.opened_at.desc())
        )
        trade = trade_res.scalars().first()
        if trade:
            snap = trade.strategy_snapshot or {}
            raw_settings = snap.get("settings") if isinstance(snap.get("settings"), dict) else {}
            # Enrich: if nested settings empty/partial, fill from top-level snapshot fields
            settings = _enrich_settings_from_snapshot(raw_settings, snap)
            return {
                "bot_id": bot_id,
                "bot_name": snap.get("bot_name") or f"Deleted Bot #{bot_id}",
                "exchange": snap.get("exchange") or trade.exchange,
                "market_type": snap.get("market_type") or trade.market_type,
                "mode": snap.get("mode") or trade.mode,
                "symbol": snap.get("symbol") or trade.symbol,
                "timeframe": snap.get("timeframe") or trade.timeframe,
                "strategy_id": snap.get("strategy_id") or settings.get("strategy_id"),
                "strategy_ids": snap.get("strategy_ids") or settings.get("strategy_ids"),
                "settings": settings,
            }
        raise HTTPException(
            status_code=404,
            detail=f"Bot ID {bot_id} not found. Check the ID and try again.",
        )

    settings = dict(bot.strategy_settings or {})
    return {
        "bot_id": bot.id,
        "bot_name": bot.name,
        "exchange": bot.exchange,
        "market_type": bot.market_type,
        "mode": bot.mode,
        "symbol": bot.symbol,
        "timeframe": bot.timeframe,
        "strategy_id": settings.get("strategy_id"),
        "strategy_ids": settings.get("strategy_ids"),
        "settings": settings,
    }


@router.delete("/bots/{bot_id}", dependencies=[Depends(require_permission("can_manage_bots"))])
async def delete_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    from app.app_state import bot_engine  # type: ignore
    from sqlalchemy import delete as sql_delete
    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and bot.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this bot")

    bot_engine.stop_bot(bot_id)
    
    # Soft delete: mark active=False and set deleted=True in strategy_settings
    # so BotConfig and history remain preserved in PostgreSQL permanently
    bot.active = False
    settings = dict(bot.strategy_settings or {})
    settings["deleted"] = True
    settings["deleted_at"] = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
    bot.strategy_settings = settings

    await db.execute(sql_delete(BotResumeState).where(BotResumeState.bot_id == bot_id))
    await db.execute(sql_delete(PendingSignal).where(PendingSignal.bot_id == bot_id))
    await db.commit()

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {"status": "deleted", "bot_id": bot_id}


@router.post("/bots/{bot_id}/start", dependencies=[Depends(require_permission("can_manage_bots"))])
async def start_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    from app.app_state import bot_engine  # type: ignore
    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and bot.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this bot")

    bot.active = True
    if bot.strategy_settings:
        settings = dict(bot.strategy_settings)
        settings.pop("error", None)
        settings.pop("error_message", None)
        bot.strategy_settings = settings
    await db.commit()

    import os
    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        profile_id = f"u_{effective_user.id}" if effective_user else "default"
        await bust_cache(effective_user.id if effective_user else None, profile_id)
        return {"status": "queued", "message": "Bot marked active; external worker will start it", "bot_id": bot_id}

    success, message = bot_engine.start_bot(bot_id)
    if not success:
        bot.active = False
        await db.commit()
        raise HTTPException(status_code=400, detail=message)

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {"status": "started", "message": message, "bot_id": bot_id}


@router.post("/bots/{bot_id}/stop", dependencies=[Depends(require_permission("can_manage_bots"))])
async def stop_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    from app.app_state import bot_engine  # type: ignore
    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and bot.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this bot")

    bot.active = False
    await db.commit()

    success, message = bot_engine.stop_bot(bot_id)

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {"status": "stopped", "success": success, "message": message, "bot_id": bot_id}


@router.post("/bots/stop-all", dependencies=[Depends(require_permission("can_manage_bots"))])
async def stop_all_bots(
    mode: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Stop ALL running bots for the current user in the active mode."""
    from app.app_state import bot_engine  # type: ignore

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    query = select(BotConfig).where(BotConfig.active == True)  # noqa: E712
    if effective_user:
        query = query.where(BotConfig.user_id == effective_user.id)

    result = await db.execute(query)
    bots = [b for b in result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

    stopped = 0
    for bot in bots:
        bot.active = False
        bot_engine.stop_bot(bot.id)
        stopped += 1

    await db.commit()

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {"status": "ok", "stopped": stopped, "message": f"{stopped} bot(s) stopped"}


@router.post("/bots/restart-all", dependencies=[Depends(require_permission("can_manage_bots"))])
async def restart_all_bots(
    mode: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Stop and restart ALL bots for the current user in the active mode (runs stopped bots too)."""
    from app.app_state import bot_engine  # type: ignore

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    query = select(BotConfig)
    if effective_user:
        query = query.where(BotConfig.user_id == effective_user.id)

    result = await db.execute(query)
    bots = [b for b in result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

    import os
    restarted = 0
    errors: list[str] = []
    for bot in bots:
        bot.active = True  # Force to active
        bot_engine.stop_bot(bot.id)
        if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
            settings = dict(bot.strategy_settings or {})
            settings["restart_requested"] = True
            bot.strategy_settings = settings
            restarted += 1
        else:
            success, msg = bot_engine.start_bot(bot.id)
            if success:
                restarted += 1
            else:
                errors.append(f"Bot {bot.id}: {msg}")

    await db.commit()

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    return {
        "status": "ok",
        "restarted": restarted,
        "errors": errors,
        "message": f"{restarted} bot(s) restarted",
    }


class UserCustomizeBotRequest(BaseModel):
    name: str
    symbol: str
    exchange: str
    mode: str
    market_type: str
    strategy_settings: Dict[str, Any]


@router.post("/bots/{bot_id}/customize", response_model=BotResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def customize_bot(
    bot_id: int,
    req: UserCustomizeBotRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    from app.app_state import bot_engine  # type: ignore
    import os

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and bot.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this bot")

    was_running = bot.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else (bot_engine.is_running(bot_id) or bot.active)
    if was_running:
        bot_engine.stop_bot(bot_id)

    bot.name = req.name
    bot.symbol = req.symbol.upper()
    bot.exchange = req.exchange.lower()
    bot.mode = req.mode
    bot.market_type = req.market_type

    settings = normalize_capital_settings(req.strategy_settings)
    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        if was_running:
            settings["restart_requested"] = True
    bot.strategy_settings = settings
    await db.commit()
    await db.refresh(bot)

    if was_running:
        bot.active = True
        await db.commit()
        if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
            pass
        else:
            success, message = bot_engine.start_bot(bot_id)
            if not success:
                bot.active = False
                await db.commit()
                raise HTTPException(status_code=400, detail=message)

    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    await bust_cache(effective_user.id if effective_user else None, profile_id)

    from app.database.models import Trade
    from sqlalchemy import func, case
    stats_query = select(
        func.sum(Trade.net_pnl).label("profit"),
        func.sum(case((Trade.status == "WIN", 1), else_=0)).label("wins"),
        func.count(Trade.id).label("total")
    ).where(
        Trade.bot_id == bot.id,
        Trade.status.in_(["WIN", "LOSS"])
    )
    stats_res = await db.execute(stats_query)
    row = stats_res.fetchone()
    profit_usd = float(row.profit) if row and row.profit is not None else 0.0
    wins = int(row.wins) if row and row.wins is not None else 0
    total = int(row.total) if row and row.total is not None else 0
    win_rate_pct = round(wins / total * 100, 2) if total > 0 else 0.0

    return BotResponse(
        id=bot.id, name=bot.name, exchange=bot.exchange, symbol=bot.symbol,
        timeframe=bot.timeframe, mode=bot.mode, market_type=bot.market_type or "spot",
        active=bot.active,
        is_running=bot.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else bot_engine.is_running(bot.id),
        strategy_settings=bot.strategy_settings or {},
        created_at=bot.created_at.replace(tzinfo=timezone.utc).isoformat() if bot.created_at else None,
        profit_usd=profit_usd,
        win_rate_pct=win_rate_pct,
    )
