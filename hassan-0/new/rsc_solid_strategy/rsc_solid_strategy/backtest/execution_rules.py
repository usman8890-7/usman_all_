from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Optional


Side = Literal["long", "short"]
FillType = Literal["limit", "market"]
ExitReason = Literal["SL", "TP"]


@dataclass(frozen=True)
class Candle:
    open: float
    high: float
    low: float
    close: float


@dataclass
class FillDecision:
    should_open: bool
    fill_type: Optional[FillType] = None
    entry: Optional[float] = None
    sl: Optional[float] = None
    tp: Optional[float] = None
    size: Optional[float] = None
    reason: str = ""
    simulated_closed: bool = False
    close_decision: Optional[ExitDecision] = None
    close_ts: Optional[Any] = None


@dataclass(frozen=True)
class ExitDecision:
    should_close: bool
    reason: Optional[ExitReason] = None
    exit_price: Optional[float] = None


def infer_side(entry: float, sl: float) -> Side:
    return "long" if entry > sl else "short"


def entry_touched(candle: Candle, entry: float) -> bool:
    return candle.low <= entry <= candle.high


def stop_touched(candle: Candle, sl: float, side: Side) -> bool:
    return candle.low <= sl if side == "long" else candle.high >= sl


def target_touched(candle: Candle, tp: float, side: Side) -> bool:
    return candle.high >= tp if side == "long" else candle.low <= tp


def target_mitigated_before_entry(candle: Candle, entry: float, tp: float, side: Side) -> bool:
    if entry_touched(candle, entry):
        return False
    return target_touched(candle, tp, side)


def recalc_market_catchup(
    market_price: float,
    sl: float,
    risk_amount: float,
    reward_ratio: float,
    side: Side,
) -> FillDecision:
    risk = abs(market_price - sl)
    if risk <= 0:
        return FillDecision(False, reason="zero_market_risk")

    size = risk_amount / risk if risk_amount > 0 else 0.0
    if size <= 0:
        return FillDecision(False, reason="zero_market_size")

    tp = market_price + reward_ratio * risk if side == "long" else market_price - reward_ratio * risk
    if tp <= 0:
        return FillDecision(False, reason="invalid_negative_tp")
    return FillDecision(True, "market", market_price, sl, tp, size, "market_catchup")


def decide_pending_fill(
    candle: Candle,
    entry: float,
    sl: float,
    tp: float,
    size: float,
    side: Side,
    *,
    allow_market_catchup: bool = True,
    market_price: Optional[float] = None,
    risk_amount: Optional[float] = None,
    reward_ratio: Optional[float] = None,
    market_catchup_tolerance_pct: float = 0.001,
) -> FillDecision:
    if tp is not None and tp <= 0:
        return FillDecision(False, reason="invalid_negative_tp")

    if entry_touched(candle, entry):
        if stop_touched(candle, sl, side):
            return FillDecision(False, reason="same_candle_sl")
        if target_touched(candle, tp, side):
            return FillDecision(False, reason="same_candle_tp")
        return FillDecision(True, "limit", entry, sl, tp, size, "limit_fill")

    if target_touched(candle, tp, side):
        return FillDecision(False, reason="target_mitigated_before_entry")

    if stop_touched(candle, sl, side):
        return FillDecision(False, reason="stop_mitigated_before_entry")

    if allow_market_catchup and market_price is not None and reward_ratio is not None:
        went_ahead = (market_price > entry) if side == "long" else (market_price < entry)
        close_enough = abs(market_price - entry) / entry <= market_catchup_tolerance_pct if entry > 0 else False
        if went_ahead and close_enough:
            return recalc_market_catchup(
                market_price,
                sl,
                risk_amount if risk_amount is not None else abs(entry - sl) * size,
                reward_ratio,
                side,
            )
        if went_ahead:
            return FillDecision(False, reason="market_catchup_outside_tolerance")

    return FillDecision(False, reason="waiting_for_entry")


def decide_exit(candle: Candle, sl: float, tp: float, side: Side) -> ExitDecision:
    sl_hit = stop_touched(candle, sl, side)
    tp_hit = target_touched(candle, tp, side)

    if sl_hit:
        return ExitDecision(True, "SL", sl)
    if tp_hit:
        return ExitDecision(True, "TP", tp)
    return ExitDecision(False)
