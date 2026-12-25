"""
Scanner API: endpoints to trigger real market scanning, fetch saved signals,
and evaluate categories (breakout, momentum, reversal, volume, gap, trend).
"""
from __future__ import annotations

import logging
import asyncio
from datetime import datetime, timezone
import random
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import ScannerResult, AuditLog, User
from app.database.schemas import ScannerResultResponse
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.app_state import exchange_manager
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)
router = APIRouter()


async def compute_scanner_signal(symbol: str) -> Optional[dict]:
    """
    Computes a scanner result based on real market data.
    """
    try:
        from app.core.candle_cache import sync_ohlcv_from_exchange
        # Fetch last 30 candles on 1h timeframe
        df = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: sync_ohlcv_from_exchange(
                exchange_manager=exchange_manager,
                exchange_id="binance",
                symbol=symbol,
                timeframe="1h",
                days=3,
                market_type="futures",
            )
        )
        if df.empty or len(df) < 20:
            return None

        closes = df["close"]
        highs = df["high"]
        lows = df["low"]
        volumes = df["volume"]

        current_price = float(closes.iloc[-1])
        prev_close = float(closes.iloc[-2])
        
        # 24h change
        price_24h_ago = closes.iloc[-24] if len(closes) >= 24 else closes.iloc[0]
        daily_change = ((current_price - price_24h_ago) / price_24h_ago) * 100.0

        # Volume ratio
        avg_vol = float(volumes.rolling(window=20).mean().iloc[-1])
        vol_ratio = float(volumes.iloc[-1] / max(avg_vol, 1e-9))

        # Check conditions for different categories
        # Default fallback
        category = "trend"
        signal = "Neutral Trend"
        strength = 50.0
        confidence = 50.0
        tags = []

        # 1. Volume spike
        if vol_ratio > 2.2:
            category = "volume"
            signal = "Volume Spike detected"
            strength = min(100.0, 50.0 + vol_ratio * 10.0)
            confidence = 75.0
            tags.append("high-volume")

        # 2. Breakout / Breakdown
        highest_20 = float(highs.iloc[-21:-1].max()) if len(highs) >= 21 else float(highs.max())
        lowest_20 = float(lows.iloc[-21:-1].min()) if len(lows) >= 21 else float(lows.min())

        if current_price > highest_20:
            category = "breakout"
            signal = "Bullish High Breakout"
            strength = 85.0
            confidence = 80.0
            tags.append("resistance-break")
        elif current_price < lowest_20:
            category = "breakout" # Breakdown falls under breakout filter category
            signal = "Bearish Low Breakdown"
            strength = 85.0
            confidence = 80.0
            tags.append("support-break")

        # 3. Momentum (RSI rising strongly)
        from app.core.alert_engine import calculate_rsi
        rsi = calculate_rsi(closes, 14)
        rsi_val = float(rsi.iloc[-1]) if not rsi.empty else 50.0
        
        if rsi_val > 65.0:
            category = "momentum"
            signal = "Bullish Momentum Surge"
            strength = rsi_val
            confidence = 70.0
            tags.append("trend-up")
        elif rsi_val < 35.0:
            category = "momentum"
            signal = "Bearish Downward Momentum"
            strength = 100.0 - rsi_val
            confidence = 70.0
            tags.append("trend-down")

        # 4. Reversal (RSI Oversold/Overbought reversal)
        prev_rsi = float(rsi.iloc[-2]) if len(rsi) >= 2 else rsi_val
        if prev_rsi < 30.0 and rsi_val >= 30.0:
            category = "reversal"
            signal = "RSI Oversold Buy Reversal"
            strength = 75.0
            confidence = 65.0
            tags.append("oversold")
            tags.append("support")
        elif prev_rsi > 70.0 and rsi_val <= 70.0:
            category = "reversal"
            signal = "RSI Overbought Sell Reversal"
            strength = 75.0
            confidence = 65.0
            tags.append("overbought")
            tags.append("resistance")

        # 5. Gap detection
        prev_close_diff = abs(float(df["open"].iloc[-1]) - prev_close) / prev_close
        if prev_close_diff > 0.005:
            category = "gap"
            signal = "Opening Gap Setup"
            strength = 60.0
            confidence = 60.0
            tags.append("gap")

        # Fallback tags
        if not tags:
            tags.append("trend-aligned")

        return {
            "symbol": symbol,
            "category": category,
            "signal": signal,
            "strength": round(strength, 2),
            "price": round(current_price, 6),
            "change24h": round(daily_change, 2),
            "volume24h": float(volumes.iloc[-1] * current_price),
            "volume_ratio": round(vol_ratio, 2),
            "signal_type": category,
            "confidence": round(confidence, 2),
            "tags": tags
        }
    except Exception as e:
        logger.warning(f"Could not compute scanner signal for {symbol}: {e}")
        return None


@router.get("/scanner/run", response_model=List[ScannerResultResponse])
async def run_scanner(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """
    Triggers a live market scan across the top symbols.
    """
    from app.core.kill_switch import is_kill_switch_active
    if await is_kill_switch_active(db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="GLOBAL EMERGENCY KILL SWITCH IS ACTIVE: Scanner runs are blocked."
        )
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    # We scan a standard selection of major pairs
    symbols_to_scan = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "AVAXUSDT", "ADAUSDT", "DOGEUSDT"]
    
    scanned_results = []
    
    # Clear previous results for this user
    await db.execute(delete(ScannerResult).where(ScannerResult.user_id == user_id))
    
    # Perform scanning concurrently to keep execution time under 1-2 seconds
    import asyncio
    tasks = [compute_scanner_signal(sym) for sym in symbols_to_scan]
    outputs = await asyncio.gather(*tasks)
    
    now_dt = datetime.utcnow()
    
    for output in outputs:
        if not output:
            continue
            
        # Write to database
        db_res = ScannerResult(
            symbol=output["symbol"],
            category=output["category"],
            confidence=output["confidence"],
            strength=output["strength"],
            current_price=output["price"],
            volume_ratio=output["volume_ratio"],
            daily_change_pct=output["change24h"],
            tags=output["tags"],
            detected_at=now_dt,
            user_id=user_id
        )
        db.add(db_res)
        
        # Keep result dictionary formatted for Response model
        output["id"] = 0 # Placeholder filled after flush/commit
        output["scanned_at"] = now_dt.isoformat()
        scanned_results.append(output)

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="RUN_SCANNER",
        resource="scanner",
        details={"scanned_count": len(scanned_results), "impersonated": x_impersonate_user_id is not None}
    )
    db.add(audit)
    await db.commit()

    # Retrieve matching DB records to populate actual IDs
    stmt = select(ScannerResult).where(ScannerResult.user_id == user_id).order_by(ScannerResult.detected_at.desc())
    res = await db.execute(stmt)
    db_items = res.scalars().all()
    
    final_output = []
    for item in db_items:
        # Match back to scanned results to align signals and tags
        tags_list = item.tags or []
        # Calculate dynamic signal description based on category
        signal_desc = "SMC Signal detected"
        for o in scanned_results:
            if o["symbol"] == item.symbol:
                signal_desc = o["signal"]
                break
                
        final_output.append(
            ScannerResultResponse(
                id=item.id,
                symbol=item.symbol,
                signal=signal_desc,
                strength=item.strength or 50.0,
                price=item.current_price or 0.0,
                change24h=item.daily_change_pct or 0.0,
                volume24h=float((item.current_price or 0.0) * (item.volume_ratio or 1.0) * 100000.0), # estimated
                volume_ratio=item.volume_ratio or 1.0,
                signal_type=item.category,
                confidence=item.confidence or 50.0,
                scanned_at=item.detected_at.isoformat() if item.detected_at else "",
                tags=tags_list
            )
        )

    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "scanner_signal",
        "timestamp": now_dt.isoformat(),
        "signalsCount": len(final_output)
    })

    return final_output


@router.get("/scanner/results", response_model=List[ScannerResultResponse])
async def get_scanner_results(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve last scanned results (isolated)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    stmt = select(ScannerResult).where(ScannerResult.user_id == user_id).order_by(ScannerResult.detected_at.desc())
    res = await db.execute(stmt)
    db_items = res.scalars().all()
    
    final_output = []
    for item in db_items:
        tags_list = item.tags or []
        signal_desc = f"{item.category.capitalize()} alert setup"
        final_output.append(
            ScannerResultResponse(
                id=item.id,
                symbol=item.symbol,
                signal=signal_desc,
                strength=item.strength or 50.0,
                price=item.current_price or 0.0,
                change24h=item.daily_change_pct or 0.0,
                volume24h=float((item.current_price or 0.0) * (item.volume_ratio or 1.0) * 100000.0),
                volume_ratio=item.volume_ratio or 1.0,
                signal_type=item.category,
                confidence=item.confidence or 50.0,
                scanned_at=item.detected_at.isoformat() if item.detected_at else "",
                tags=tags_list
            )
        )
    return final_output
