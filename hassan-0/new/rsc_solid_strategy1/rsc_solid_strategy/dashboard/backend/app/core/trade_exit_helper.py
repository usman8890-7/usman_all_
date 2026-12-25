"""
trade_exit_helper.py
====================
Shared exit logic used by BOTH the live bot engine (bot_engine.py) and the
background paper worker (bot_worker.py).

Previously this logic was copy-pasted between the two files with slight
inconsistencies.  Centralising it here ensures:

  * Identical PnL formula across all modes (paper / testnet / live)
  * Identical partial-exit threshold and size formula
  * Identical fee calculation
  * A single place to fix bugs or add new exit behaviour

All functions are synchronous and side-effect-free.  Callers are responsible
for persisting Trade model changes and committing the DB session.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class PartialExitResult:
    """Output of compute_partial_exit()."""
    should_partial: bool = False
    partial_qty: float = 0.0
    partial_price: float = 0.0
    raw_pnl: float = 0.0
    fee: float = 0.0
    net_pnl: float = 0.0
    half_rr_threshold: float = 0.0  # which R multiple triggered the exit


@dataclass
class TradeCloseResult:
    """Output of compute_trade_close_pnl()."""
    raw_pnl: float = 0.0
    fee: float = 0.0
    net_pnl: float = 0.0
    actual_rr: float = 0.0
    pnl_pct: float = 0.0
    status: str = "LOSS"  # "WIN" or "LOSS"


# ---------------------------------------------------------------------------
# Partial Exit (High-RR 50% exit at 7.5R / 10R)
# ---------------------------------------------------------------------------

def compute_partial_exit(
    *,
    direction: str,           # "LONG" or "SHORT"
    entry: float,
    stop_loss: float,
    current_price: float,
    quantity: float,
    risk_reward_ratio: float,
    taker_fee: float,
    partial_exits_so_far: List[Dict[str, Any]],
) -> PartialExitResult:
    """
    Determine whether the 50% partial-exit rule should fire.

    Rules (same as backtest engine):
      - Only fires when risk_reward_ratio >= 15.0
      - Fires at 7.5R if RR in [15, 20), at 10R if RR >= 20
      - Only fires once per trade (partial_exits_so_far must be empty)
      - Price must have reached the partial_level
    """
    result = PartialExitResult()

    # Guard: already had a partial exit this trade
    if partial_exits_so_far:
        return result

    # Guard: RR below threshold
    if risk_reward_ratio < 15.0:
        return result

    initial_risk = abs(entry - stop_loss)
    if initial_risk <= 0:
        return result

    half_rr = 10.0 if risk_reward_ratio >= 20.0 else 7.5
    if direction == "LONG":
        partial_price = entry + half_rr * initial_risk
        triggered = current_price >= partial_price
    else:
        partial_price = entry - half_rr * initial_risk
        triggered = current_price <= partial_price

    if not triggered:
        return result

    partial_qty = quantity * 0.5
    if partial_qty <= 0:
        return result

    if direction == "LONG":
        raw_pnl = (partial_price - entry) * partial_qty
    else:
        raw_pnl = (entry - partial_price) * partial_qty

    fee = entry * partial_qty * taker_fee * 2
    net_pnl = raw_pnl - fee

    result.should_partial = True
    result.partial_qty = partial_qty
    result.partial_price = partial_price
    result.raw_pnl = raw_pnl
    result.fee = fee
    result.net_pnl = net_pnl
    result.half_rr_threshold = half_rr
    return result


# ---------------------------------------------------------------------------
# Full Trade Close PnL
# ---------------------------------------------------------------------------

def compute_trade_close_pnl(
    *,
    direction: str,           # "LONG" or "SHORT"
    entry: float,
    exit_price: float,
    quantity: float,           # remaining qty (after partial exits)
    stop_loss: float,
    taker_fee: float,
    partial_exits: Optional[List[Dict[str, Any]]] = None,
) -> TradeCloseResult:
    """
    Compute the final PnL when a trade closes (TP / SL / TS / BE / manual).

    Accumulates prior partial exit PnL so the totals shown in the UI reflect
    the full round-trip.

    Args:
        direction:      "LONG" or "SHORT"
        entry:          trade entry price
        exit_price:     actual exit price
        quantity:       remaining open quantity (after any partial exits)
        stop_loss:      stop-loss level (used only for actual_rr denominator)
        taker_fee:      fee rate, e.g. 0.001 for 0.1%
        partial_exits:  list of prior partial-exit dicts with "qty", "pnl", "fee"
    """
    partial_exits = partial_exits or []

    # Accumulated PnL from prior partial exits
    accumulated_pnl = sum(float(pe.get("pnl", 0.0)) for pe in partial_exits)
    accumulated_fee = sum(float(pe.get("fee", 0.0)) for pe in partial_exits)

    # Remaining (post-partial) leg PnL
    if direction == "LONG":
        remaining_pnl = (exit_price - entry) * quantity
    else:
        remaining_pnl = (entry - exit_price) * quantity

    trade_value = entry * quantity
    remaining_fee = trade_value * taker_fee * 2

    raw_pnl = accumulated_pnl + remaining_pnl
    fee = accumulated_fee + remaining_fee
    net_pnl = raw_pnl - fee

    # Actual-RR: use full position size for denominator
    partial_qty_total = sum(float(pe.get("qty", 0.0)) for pe in partial_exits)
    initial_qty = quantity + partial_qty_total
    sl_dist = abs(entry - stop_loss)
    risk_amount_val = sl_dist * initial_qty
    actual_rr = round(raw_pnl / risk_amount_val, 4) if risk_amount_val > 0 else 0.0

    total_value = entry * initial_qty
    pnl_pct = round(raw_pnl / total_value * 100, 4) if total_value > 0 else 0.0

    return TradeCloseResult(
        raw_pnl=raw_pnl,
        fee=fee,
        net_pnl=net_pnl,
        actual_rr=actual_rr,
        pnl_pct=pnl_pct,
        status="WIN" if raw_pnl > 0 else "LOSS",
    )


# ---------------------------------------------------------------------------
# Balance adjustment helper (pure calculation — no DB writes)
# ---------------------------------------------------------------------------

def compute_balance_delta(
    *,
    market_type: str,       # "spot" or "futures"
    entry: float,
    quantity: float,
    net_pnl: float,
    remaining_pnl: float,
    remaining_fee: float,
    is_full_close: bool,
) -> float:
    """
    Return the amount to add to the user's cached balance after a close.

    Paper spot: full round-trip (restore principal + PnL - fee).
    All other modes: PnL-only adjustment.

    Args:
        market_type:    "spot" or "futures"
        entry:          trade entry price
        quantity:       remaining quantity being closed
        net_pnl:        total net PnL (accumulated + remaining)
        remaining_pnl:  PnL on the remaining leg only
        remaining_fee:  fee on the remaining leg only
        is_full_close:  True when this is the final close (not a partial)
    """
    if market_type == "spot":
        # Spot paper restores the locked principal so the balance returns to its
        # pre-trade level plus profit (or minus loss).
        trade_value = entry * quantity
        return trade_value + remaining_pnl - remaining_fee
    else:
        # Futures (and live/testnet): only the net PnL delta is applied because
        # the principal is never "deducted" from the balance cache at entry time.
        return remaining_pnl - remaining_fee


# ---------------------------------------------------------------------------
# 8-day Stagnant Trade Rule
# ---------------------------------------------------------------------------

def check_stagnant_trade(
    *,
    direction: str,
    entry: float,
    current_price: float,
    elapsed_days: float,
    is_stagnant_breakeven: bool,
) -> Optional[str]:
    """
    Evaluate the 8-day stagnant trade rule.

    Returns:
        "TS"  — time-stop: trade is in loss after 8 days → close at market
        "BE"  — move SL to entry (breakeven) if trade is profitable
        None  — no action required yet
    """
    if elapsed_days < 8.0 or is_stagnant_breakeven:
        return None

    in_loss = (current_price < entry) if direction == "LONG" else (current_price > entry)
    return "TS" if in_loss else "BE"


# ---------------------------------------------------------------------------
# Taker fee resolver
# ---------------------------------------------------------------------------

def resolve_taker_fee(strategy_settings: Optional[Dict[str, Any]]) -> float:
    """Extract taker fee from bot strategy settings, defaulting to 0.1%."""
    if not strategy_settings:
        return 0.001
    try:
        return float(strategy_settings.get("taker_fee", 0.001))
    except (TypeError, ValueError):
        return 0.001
