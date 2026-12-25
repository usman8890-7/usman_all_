"""Candles API: retrieve stored 1m candles from CandleStore DB."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import CandleStore
from app.database.session import get_db
from app.core.auth import get_current_user, require_permission

router = APIRouter()


@router.get("/candles/{symbol}", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_candles(
    symbol: str,
    timeframe: str = Query("1m", description="Candle timeframe (currently only 1m stored live)"),
    limit: int = Query(500, ge=1, le=5000),
    mode: str = Query("", description="Filter by mode: paper|testnet|live (empty = all)"),
    db: AsyncSession = Depends(get_db),
):
    """Return stored 1m candles for a symbol from the CandleStore.
    These are candles collected during live/demo/paper bot runs.
    """
    symbol = symbol.upper().replace("-", "").replace("/", "")
    query = select(CandleStore).where(
        CandleStore.symbol == symbol,
        CandleStore.timeframe == timeframe,
    )
    if mode:
        query = query.where(CandleStore.mode == mode)

    query = query.order_by(CandleStore.timestamp.desc()).limit(limit)
    result = await db.execute(query)
    rows = result.scalars().all()

    candles = [
        {
            "t": r.timestamp.isoformat() + "Z" if not r.timestamp.isoformat().endswith("Z") else r.timestamp.isoformat(),
            "o": r.open,
            "h": r.high,
            "l": r.low,
            "c": r.close,
            "v": r.volume,
            "mode": r.mode,
        }
        for r in reversed(rows)  # Return oldest-first
    ]

    return {
        "symbol": symbol,
        "timeframe": timeframe,
        "count": len(candles),
        "candles": candles,
    }


@router.get("/candles/{symbol}/latest", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_latest_candle(
    symbol: str,
    mode: str = Query("", description="Filter by mode: paper|testnet|live (empty = all)"),
    db: AsyncSession = Depends(get_db),
):
    """Get the most recent 1m candle for a symbol."""
    symbol = symbol.upper().replace("-", "").replace("/", "")
    query = select(CandleStore).where(CandleStore.symbol == symbol, CandleStore.timeframe == "1m")
    if mode:
        query = query.where(CandleStore.mode == mode)
    result = await db.execute(query.order_by(CandleStore.timestamp.desc()).limit(1))
    row = result.scalar_one_or_none()
    if not row:
        return {"symbol": symbol, "candle": None}
    return {
        "symbol": symbol,
        "candle": {
            "t": row.timestamp.isoformat() + "Z",
            "o": row.open, "h": row.high, "l": row.low, "c": row.close, "v": row.volume,
            "mode": row.mode,
        },
    }


@router.get("/candles/{symbol}/stats", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_candle_stats(
    symbol: str,
    mode: str = Query("", description="Filter by mode: paper|testnet|live (empty = all)"),
    db: AsyncSession = Depends(get_db),
):
    """Show how many candles are stored and date range for a symbol."""
    from sqlalchemy import func
    symbol = symbol.upper().replace("-", "").replace("/", "")
    query = select(
        func.count(CandleStore.id).label("count"),
        func.min(CandleStore.timestamp).label("from_ts"),
        func.max(CandleStore.timestamp).label("to_ts"),
    ).where(CandleStore.symbol == symbol, CandleStore.timeframe == "1m")
    if mode:
        query = query.where(CandleStore.mode == mode)
    result = await db.execute(query)
    row = result.one_or_none()
    if not row or not row.count:
        return {"symbol": symbol, "count": 0, "from": None, "to": None}
    return {
        "symbol": symbol,
        "count": row.count,
        "from": row.from_ts.isoformat() + "Z" if row.from_ts else None,
        "to": row.to_ts.isoformat() + "Z" if row.to_ts else None,
    }
