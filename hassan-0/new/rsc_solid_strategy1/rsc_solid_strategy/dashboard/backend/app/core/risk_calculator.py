"""
Risk Calculator: position sizing and risk math.
Formula: Position Size = (Capital × Risk%) / Stop-Loss Distance
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional


@dataclass
class RiskParameters:
    account_size: float
    risk_pct: float          # e.g. 1.0 = 1%
    entry_price: float
    stop_loss: float
    take_profit: float
    leverage: float = 1.0


@dataclass
class PositionSize:
    quantity: float           # number of base asset units
    trade_value_usd: float    # notional value
    risk_amount_usd: float    # max loss in USD
    reward_amount_usd: float  # potential gain in USD
    risk_reward_ratio: float  # R:R
    stop_pct: float           # stop distance as % of entry
    target_pct: float         # target distance as % of entry


def calculate_position_size(params: RiskParameters) -> PositionSize:
    """
    Calculate position size based on account risk parameters.

    Core formula (unchanged):
        base_quantity = (Account × Risk%) / |Entry - Stop Loss|

    Leverage role — margin reduction only:
        trade_value  = base_quantity × entry_price
        margin_used  = trade_value / leverage          ← what you actually deposit
        risk_amount  = base_quantity × stop_distance   ← ALWAYS = Account × Risk%

    With correct leverage semantics the risk in USD is *identical* regardless
    of leverage.  The leverage only affects how much margin (collateral) is
    required to open the position, not how many dollars you can lose.
    """
    if params.entry_price <= 0:
        raise ValueError("entry_price must be positive")
    if params.stop_loss <= 0:
        raise ValueError("stop_loss must be positive")
    if params.risk_pct <= 0 or params.risk_pct > 100:
        raise ValueError("risk_pct must be between 0 and 100")

    risk_amount = params.account_size * (params.risk_pct / 100.0)
    stop_distance = abs(params.entry_price - params.stop_loss)

    if stop_distance <= 0:
        raise ValueError("Entry price and stop loss cannot be equal")

    # Base quantity: how many units we must hold so that if price moves
    # `stop_distance` against us we lose exactly `risk_amount`.
    quantity = risk_amount / stop_distance

    # Notional (= total market value of the position)
    trade_value = quantity * params.entry_price

    # Reward / R:R calculation uses the same quantity
    target_distance = abs(params.take_profit - params.entry_price)
    reward_amount = quantity * target_distance
    rr_ratio = target_distance / stop_distance if stop_distance > 0 else 0

    stop_pct   = (stop_distance   / params.entry_price) * 100
    target_pct = (target_distance / params.entry_price) * 100

    return PositionSize(
        quantity=round(quantity, 8),
        trade_value_usd=round(trade_value, 4),
        risk_amount_usd=round(risk_amount, 4),
        reward_amount_usd=round(reward_amount, 4),
        risk_reward_ratio=round(rr_ratio, 4),
        stop_pct=round(stop_pct, 4),
        target_pct=round(target_pct, 4),
    )


def calculate_unrealized_pnl(
    side: str,
    entry_price: float,
    mark_price: float,
    quantity: float,
    leverage: float = 1.0,
) -> float:
    """Calculate live unrealized PnL for an open position."""
    if side.upper() in ("BUY", "LONG"):
        return (mark_price - entry_price) * quantity
    else:
        return (entry_price - mark_price) * quantity


def calculate_pnl_rr(
    pnl_usd: float,
    risk_amount_usd: float,
) -> float:
    """Express PnL in R multiples (R:R)."""
    if risk_amount_usd <= 0:
        return 0.0
    return round(pnl_usd / risk_amount_usd, 4)


def calculate_fee(
    trade_value_usd: float,
    maker_fee: float = 0.001,
    taker_fee: float = 0.001,
    is_maker: bool = False,
) -> float:
    """Calculate exchange fee for a trade (entry + exit)."""
    rate = maker_fee if is_maker else taker_fee
    # Fee paid twice: on entry and on exit
    return round(trade_value_usd * rate * 2, 6)
