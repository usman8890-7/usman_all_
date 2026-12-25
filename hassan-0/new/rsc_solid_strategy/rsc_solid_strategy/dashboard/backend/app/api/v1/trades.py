"""Trades API: paginated historical trade ledger with monthly grouping."""
from __future__ import annotations

from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import BotConfig, Trade, Settings, User
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.database.schemas import UpdateJournalRequest, UpdateJournalResponse

router = APIRouter()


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


@router.get("/trades", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_trades(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    status: Optional[str] = Query(default=None),
    symbol: Optional[str] = Query(default=None),
    mode: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Paginated trade history with optional filters — user-isolated."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    query = select(Trade)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    if status:
        query = query.where(Trade.status == status.upper())
    else:
        query = query.where(Trade.status.in_(["WIN", "LOSS"]))
    if symbol:
        query = query.where(Trade.symbol == symbol.upper())
    if mode:
        query = query.where(Trade.mode == mode.lower())

    # Count
    count_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = count_result.scalar_one()

    # Paginate
    query = query.order_by(Trade.opened_at.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    trades = result.scalars().all()
    bot_settings = await _load_bot_settings(db, trades)

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "trades": [_serialize_trade(t, bot_settings.get(t.bot_id)) for t in trades],
    }


@router.get("/trades/monthly", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_monthly_trades(
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Returns trades grouped by month — filtered by current trading mode and user."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS"]))
    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    query = query.order_by(Trade.opened_at.desc()).limit(500)

    result = await db.execute(query)
    trades = result.scalars().all()
    bot_settings = await _load_bot_settings(db, trades)

    monthly: Dict[str, List] = {}
    for t in trades:
        if t.opened_at:
            month_key = t.opened_at.strftime("%Y-%m")
        else:
            month_key = "Unknown"

        if month_key not in monthly:
            monthly[month_key] = []
        monthly[month_key].append(_serialize_trade(t, bot_settings.get(t.bot_id)))

    return {
        "months": [
            {"month": k, "trades": v, "count": len(v),
             "net_pnl": round(sum(tr.get("net_pnl", 0) for tr in v), 4)}
            for k, v in sorted(monthly.items(), reverse=True)
        ]
    }


@router.get("/trades/stats", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_trade_stats(
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Summary statistics for closed trades — filtered by current trading mode and user."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    from sqlalchemy import func, case

    query = select(
        func.count(Trade.id).label("total"),
        func.sum(case((Trade.status == "WIN", 1), else_=0)).label("wins"),
        func.sum(case((Trade.status == "LOSS", 1), else_=0)).label("losses"),
        func.sum(Trade.net_pnl).label("net_pnl"),
        func.sum(Trade.fee_paid).label("total_fees"),
        func.sum(case((Trade.status == "WIN", Trade.net_pnl), else_=0)).label("sum_win_pnl"),
        func.sum(case((Trade.status == "LOSS", Trade.net_pnl), else_=0)).label("sum_loss_pnl")
    ).where(Trade.status.in_(["WIN", "LOSS"]), Trade.mode == current_mode)

    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)

    result = await db.execute(query)
    row = result.fetchone()

    if not row or not row.total:
        return {
            "total": 0,
            "wins": 0,
            "losses": 0,
            "win_rate": 0.0,
            "net_pnl": 0.0,
            "total_fees": 0.0,
            "avg_win": 0.0,
            "avg_loss": 0.0,
        }

    total = row.total
    wins = row.wins or 0
    losses = row.losses or 0
    net_pnl = float(row.net_pnl or 0.0)
    total_fees = float(row.total_fees or 0.0)
    sum_win_pnl = float(row.sum_win_pnl or 0.0)
    sum_loss_pnl = float(row.sum_loss_pnl or 0.0)

    return {
        "total": total,
        "wins": wins,
        "losses": losses,
        "win_rate": round(wins / total * 100, 2) if total else 0.0,
        "net_pnl": round(net_pnl, 4),
        "total_fees": round(total_fees, 6),
        "avg_win": round(sum_win_pnl / wins, 4) if wins else 0.0,
        "avg_loss": round(sum_loss_pnl / losses, 4) if losses else 0.0,
    }


async def _load_bot_settings(db: AsyncSession, trades: List[Trade]) -> Dict[int, dict]:
    bot_ids = sorted({int(t.bot_id) for t in trades if t.bot_id is not None})
    if not bot_ids:
        return {}
    result = await db.execute(select(BotConfig.id, BotConfig.strategy_settings).where(BotConfig.id.in_(bot_ids)))
    return {int(row.id): (row.strategy_settings or {}) for row in result.fetchall()}


def _serialize_trade(t: Trade, bot_strategy_settings: Optional[dict] = None) -> dict:
    snapshot = t.strategy_snapshot or {}
    effective_settings = snapshot.get("settings") if isinstance(snapshot.get("settings"), dict) else bot_strategy_settings or {}
    strategy_id = snapshot.get("strategy_id") or effective_settings.get("strategy_id")
    strategy_ids = snapshot.get("strategy_ids") or effective_settings.get("strategy_ids") or ([strategy_id] if strategy_id else [])
    source = {
        "bot_id": snapshot.get("bot_id") or t.bot_id,
        "bot_name": snapshot.get("bot_name"),
        "strategy_id": strategy_id,
        "strategy_ids": strategy_ids,
        "timeframe": snapshot.get("timeframe") or t.timeframe,
        "exchange": snapshot.get("exchange") or t.exchange,
        "market_type": snapshot.get("market_type") or t.market_type,
        "mode": snapshot.get("mode") or t.mode,
        "fund_allocation": snapshot.get("fund_allocation") or effective_settings.get("fund_allocation"),
        "risk_pct": snapshot.get("risk_pct") or effective_settings.get("risk_pct"),
        "risk_usd": snapshot.get("risk_usd") or effective_settings.get("risk_usd"),
        "reward_ratio": snapshot.get("reward_ratio") or effective_settings.get("reward_ratio") or effective_settings.get("take_profit_rr"),
        "settings": effective_settings,
    }
    return {
        "id": t.id, "bot_id": t.bot_id, "symbol": t.symbol,
        "timeframe": t.timeframe, "side": t.side, "direction": t.direction,
        "quantity": float(t.quantity or 0.0), "leverage": float(t.leverage or 1.0),
        "entry_price": float(t.entry_price or 0.0),
        "exit_price": float(t.exit_price or 0.0) if t.exit_price else None,
        "stop_loss": float(t.stop_loss or 0.0), "take_profit": float(t.take_profit or 0.0),
        "status": t.status, "exit_reason": t.exit_reason, "setup_type": t.setup_type,
        "pnl": float(t.pnl or 0.0), "net_pnl": float(t.net_pnl or 0.0),
        "fee_paid": float(t.fee_paid or 0.0), "actual_rr": float(t.actual_rr or 0.0),
        "risk_reward_ratio": float(t.risk_reward_ratio or 0.0),
        "mode": t.mode, "market_type": t.market_type, "exchange": t.exchange,
        "bot_strategy_settings": effective_settings or {},
        "strategy_snapshot": snapshot,
        "trade_source": source,
        "strategy_id": strategy_id,
        "strategy_ids": strategy_ids,
        "strategy_name": strategy_id,
        "opened_at": t.opened_at.isoformat() if t.opened_at else None,
        "closed_at": t.closed_at.isoformat() if t.closed_at else None,
        "order_id": t.order_id,
        "filled_quantity": float(t.filled_quantity or 0.0),
        "journal_notes": t.journal_notes,
        "emotional_state": t.emotional_state,
        "mistake_type": t.mistake_type,
        "tags": t.tags if isinstance(t.tags, list) else (t.tags or []),
        "trade_rating": t.trade_rating,
        "post_review_analysis": t.post_review_analysis,
        "screenshot_url": t.screenshot_url,
    }


@router.post("/trades/clear")
async def clear_trades(
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    include_open: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Deletes trade history for the current user.
    By default, only deletes closed/cancelled trades unless include_open is True.
    """
    from sqlalchemy import delete
    if current_user.role.upper() != "FOUNDER":
        raise HTTPException(status_code=403, detail="Only the Founder can clear trade history.")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    query = delete(Trade)
    # If not include_open, only clear finished trades
    if not include_open:
        query = query.where(Trade.status.in_(["WIN", "LOSS", "CANCELLED"]))

    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    if mode:
        query = query.where(Trade.mode == mode.lower())
    if market_type:
        query = query.where(Trade.market_type == market_type.lower())

    result = await db.execute(query)
    await db.commit()

    return {
        "message": "Trade history cleared successfully",
        "deleted_count": result.rowcount
    }


@router.delete("/trades/{trade_id}")
async def delete_trade(
    trade_id: int,
    include_open: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Delete one trade-history row for the Founder.
    Open trades are protected unless include_open=True is explicitly passed.
    """
    if current_user.role.upper() != "FOUNDER":
        raise HTTPException(status_code=403, detail="Only the Founder can delete trade history.")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    query = select(Trade).where(Trade.id == trade_id)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)

    result = await db.execute(query)
    trade = result.scalar_one_or_none()
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found.")
    if trade.status == "OPEN" and not include_open:
        raise HTTPException(status_code=400, detail="Open trades cannot be deleted from history.")

    await db.delete(trade)
    await db.commit()
    return {"message": "Trade deleted successfully", "deleted_count": 1, "trade_id": trade_id}


@router.get("/trades/pnl-chart", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_pnl_chart(
    filter: str = "Monthly",  # Daily | Weekly | Monthly
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Returns P&L data points for the profit chart grouped by day, week, or month."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    # Fetch closed/finished trades
    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS"]))
    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    
    query = query.order_by(Trade.closed_at.desc()).limit(2000)
    
    result = await db.execute(query)
    trades = result.scalars().all()
    
    from datetime import datetime, timedelta
    now = datetime.utcnow()
    points = []
    
    filter_lower = filter.strip().lower()
    
    if filter_lower == "daily":
        # Last 7 calendar days
        for i in range(6, -1, -1):
            target_dt = now - timedelta(days=i)
            target_date = target_dt.date()
            label = target_dt.strftime("%a")  # "Mon", "Tue", etc.
            val = sum(float(t.net_pnl or 0.0) for t in trades if t.closed_at and t.closed_at.date() == target_date)
            points.append({"month": label, "value": round(val, 2)})
            
    elif filter_lower == "weekly":
        # Last 4 weeks: W4 = current week, W3 = last week, etc.
        for i in range(4):
            days_start = (3 - i) * 7
            days_end = (4 - i) * 7
            val = 0.0
            for t in trades:
                if t.closed_at:
                    delta_days = (now - t.closed_at).days
                    if days_start <= delta_days < days_end:
                        val += float(t.net_pnl or 0.0)
            points.append({"month": f"W{i+1}", "value": round(val, 2)})
            
    else:  # Monthly
        # Last 6 calendar months
        current_year = now.year
        current_month = now.month
        months_to_gen = []
        for i in range(5, -1, -1):
            m = current_month - i
            y = current_year
            if m <= 0:
                m += 12
                y -= 1
            months_to_gen.append((y, m))
            
        for y, m in months_to_gen:
            label = datetime(y, m, 1).strftime("%b")
            val = sum(float(t.net_pnl or 0.0) for t in trades if t.closed_at and t.closed_at.year == y and t.closed_at.month == m)
            points.append({"month": label, "value": round(val, 2)})
            
    return points


@router.post("/trades/journal", response_model=UpdateJournalResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def update_trade_journal(
    req: UpdateJournalRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Update journal entries (notes, emotions, mistakes, rating, review, screenshot) for a trade."""
    trade = await db.get(Trade, req.trade_id)
    if not trade:
        raise HTTPException(status_code=404, detail="Trade record not found")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    if effective_user and trade.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to edit this trade's journal")

    if req.journal_notes is not None:
        trade.journal_notes = req.journal_notes
    if req.emotional_state is not None:
        trade.emotional_state = req.emotional_state
    if req.mistake_type is not None:
        trade.mistake_type = req.mistake_type
    if req.tags is not None:
        trade.tags = req.tags
    if req.trade_rating is not None:
        trade.trade_rating = req.trade_rating
    if req.post_review_analysis is not None:
        trade.post_review_analysis = req.post_review_analysis
    if req.screenshot_url is not None:
        trade.screenshot_url = req.screenshot_url

    await db.commit()
    
    # Broadcast update via WebSocket to push auto-refresh in active UI sessions
    try:
        from app.ws.connection_manager import manager as ws_manager
        await ws_manager.send_to_user(trade.user_id, {
            "type": "trade_journal_update",
            "user_id": trade.user_id,
            "trade_id": trade.id,
            "symbol": trade.symbol,
            "mode": trade.mode
        })
    except Exception as e:
        import logging
        logging.getLogger("uvicorn").warning(f"Failed to send trade_journal_update WS message: {e}")

    return UpdateJournalResponse(
        status="success",
        trade_id=trade.id,
        journal_notes=trade.journal_notes,
        emotional_state=trade.emotional_state,
        mistake_type=trade.mistake_type,
        tags=trade.tags if isinstance(trade.tags, list) else (trade.tags or []),
        trade_rating=trade.trade_rating,
        post_review_analysis=trade.post_review_analysis,
        screenshot_url=trade.screenshot_url,
    )


@router.get("/trades/analytics", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_trades_analytics(
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    base_capital: float = Query(default=10000.0),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve full advanced trading analytics breakdown - filtered by mode and user."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    # Fetch closed/finished trades for active mode/user
    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS"]))
    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    
    # Sort ascending for chronological stats calculations
    query = query.order_by(Trade.closed_at.asc())
    
    result = await db.execute(query)
    trades = result.scalars().all()
    
    from app.core.analytics_engine import calculate_trade_analytics
    
    # In-memory calculations
    stats = calculate_trade_analytics(trades, base_capital=base_capital)
    return stats


@router.get("/trades/export", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_trades_export(
    format: str = Query(default="csv"),
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Export trade history report in CSV, Excel, or PDF format."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    # Fetch closed/finished trades for active mode/user
    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS"]))
    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    
    # Sort ascending for chronological stats calculations
    query = query.order_by(Trade.closed_at.asc())
    
    result = await db.execute(query)
    trades = result.scalars().all()

    # Pre-calculate stats for HTML/Excel summaries
    from app.core.analytics_engine import calculate_trade_analytics
    stats = calculate_trade_analytics(trades)

    username = effective_user.username if effective_user else current_user.username
    format_lower = format.strip().lower()

    from app.core.trades_export import export_trades_csv, export_trades_xlsx, export_trades_html
    from fastapi.responses import Response, StreamingResponse

    if format_lower == "csv":
        csv_data = export_trades_csv(trades)
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=trades_export_{current_mode}.csv"}
        )
    elif format_lower == "xlsx":
        xlsx_buffer = export_trades_xlsx(trades, stats["summary"])
        return StreamingResponse(
            xlsx_buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=trades_export_{current_mode}.xlsx"}
        )
    else:  # HTML / PDF
        html_data = export_trades_html(trades, stats["summary"], username, current_mode)
        return Response(
            content=html_data,
            media_type="text/html",
            headers={"Content-Disposition": f"attachment; filename=trades_export_{current_mode}.html"}
        )


@router.get("/trades/ai-advisor", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_trades_ai_advisor(
    mode: Optional[str] = Query(default=None),
    market_type: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Query AI Advisor behavioral recommendations and tilt detection based on trade journal logs."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    profile_id = f"u_{effective_user.id}" if effective_user else "default"
    current_mode = (mode or await _current_mode(db, profile_id)).lower()
    current_market_type = market_type.lower() if market_type else None

    # Fetch closed trades
    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS"]))
    if current_market_type:
        query = query.where(Trade.market_type == current_market_type)
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    
    query = query.order_by(Trade.closed_at.asc())
    result = await db.execute(query)
    trades = result.scalars().all()

    # Pre-calculate stats
    from app.core.analytics_engine import calculate_trade_analytics
    stats = calculate_trade_analytics(trades)

    # Serialize trades snippet for AI context
    serialized_trades = [_serialize_trade(t) for t in trades[-30:]]

    from app.core.ai_advisor import generate_trade_analysis
    report = generate_trade_analysis(serialized_trades, stats["summary"])
    return report

