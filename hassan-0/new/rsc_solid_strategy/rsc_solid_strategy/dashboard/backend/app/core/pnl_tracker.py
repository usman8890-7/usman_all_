"""
Live P&L Tracker: computes running unrealized + realized PnL across all positions.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.core.risk_calculator import calculate_unrealized_pnl, calculate_pnl_rr


def compute_position_pnl(
    trade: Any,
    mark_price: float,
) -> Dict[str, float]:
    """
    Compute live unrealized PnL for a single open position.
    `trade` is a database Trade ORM object.
    """
    qty = float(getattr(trade, "quantity", 0.0) or 0.0)
    entry = float(getattr(trade, "entry_price", 0.0) or 0.0)
    sl = float(getattr(trade, "stop_loss", 0.0) or 0.0)
    side = str(getattr(trade, "side", "BUY")).upper()

    unrealized = calculate_unrealized_pnl(side, entry, mark_price, qty)
    risk_amount = abs(entry - sl) * qty if qty > 0 else 0.0
    unrealized_rr = calculate_pnl_rr(unrealized, risk_amount)
    unrealized_pct = (unrealized / (entry * qty) * 100) if (entry * qty) > 0 else 0.0

    return {
        "unrealized_pnl": round(unrealized, 4),
        "unrealized_rr": round(unrealized_rr, 4),
        "unrealized_pct": round(unrealized_pct, 4),
        "mark_price": round(mark_price, 6),
    }


def compute_running_totals(positions_with_pnl: List[Dict[str, Any]]) -> Dict[str, float]:
    """
    Aggregate running totals across all open positions.
    Returns total unrealized PnL in USD and R:R.
    """
    total_usd = sum(p.get("unrealized_pnl", 0.0) for p in positions_with_pnl)
    total_rr = sum(p.get("unrealized_rr", 0.0) for p in positions_with_pnl)
    return {
        "running_pnl_usd": round(total_usd, 4),
        "running_pnl_rr": round(total_rr, 4),
    }
