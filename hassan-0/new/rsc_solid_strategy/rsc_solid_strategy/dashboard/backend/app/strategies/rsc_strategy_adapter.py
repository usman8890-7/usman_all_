"""
RSC Strategy Adapter — bridges dashboard backend to the terminal backtest engine.

Active Strategies:
  - liquidity_sweep_reversal  (Strategy #1)
  - mean_reversion            (Strategy #2)

Key contract:
  - generate_signals()  → used by LIVE bot engine for real-time signal detection
  - backtest()          → delegates to backtest.engine.run_backtest() — exact same engine as CLI
"""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List

import pandas as pd


# ── Ensure project root is on sys.path ──────────────────────────────────────────
PROJECT_ROOT = Path(__file__).resolve().parents[4]
project_root_str = str(PROJECT_ROOT)
if sys.path[0] != project_root_str:
    if project_root_str in sys.path:
        sys.path.remove(project_root_str)
    sys.path.insert(0, project_root_str)

try:
    from config.settings import MIN_SL_PCT
except ImportError:
    MIN_SL_PCT = 0.010


# ── Default config ──────────────────────────────────────────────────────────────
@dataclass(frozen=True)
class Config:
    ACCOUNT_SIZE_USD: float = 1000.0
    RISK_PERCENTAGE: float = 1.0
    REWARD_RATIO: float = 4.3
    MAX_TRADES_PER_DAY: int = 0   # 0 = unlimited


# ── Strategy ID normalization ───────────────────────────────────────────────────
STRATEGY_OPTIONS = [
    {"id": "liquidity_sweep_reversal", "label": "Strategy 1 - Liquidity Sweep Reversal"},
    {"id": "mean_reversion",           "label": "Strategy 2 - Mean Reversion"},
]

STRATEGY_ALIASES: Dict[str, str] = {
    "1":                          "liquidity_sweep_reversal",
    "strategy_1":                 "liquidity_sweep_reversal",
    "liquidity_sweep_reversal":   "liquidity_sweep_reversal",
    "2":                          "mean_reversion",
    "strategy_2":                 "mean_reversion",
    "mean_reversion":             "mean_reversion",
}


def normalize_strategy_ids(value: Any) -> List[str]:
    """Accept int/str/list and return canonical strategy id list."""
    if value is None:
        return ["liquidity_sweep_reversal"]
    if isinstance(value, str):
        raw = [part.strip() for part in value.split(",")]
    elif isinstance(value, Iterable):
        raw = [str(part).strip() for part in value]
    else:
        raw = [str(value).strip()]

    out: List[str] = []
    for item in raw:
        key = STRATEGY_ALIASES.get(item.lower())
        if key and key not in out:
            out.append(key)
    return out or ["liquidity_sweep_reversal"]


def _load_strategies(strategy_ids: List[str]):
    from strategy.registry import get_strategy
    return [get_strategy(sid) for sid in strategy_ids]


# ── DataFrame helpers ───────────────────────────────────────────────────────────
def _as_strategy_df(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure DataFrame has a proper naive DatetimeIndex + 'timestamp' column.
    Used for LIVE TRADING signals — NOT for backtest (which needs RangeIndex).
    """
    out = df.copy()
    if not isinstance(out.index, pd.DatetimeIndex):
        if "timestamp" in out.columns:
            out.index = pd.to_datetime(out["timestamp"])
        else:
            out.index = pd.to_datetime(out.index)
    out = out.sort_index()
    if out.index.tz is not None:
        out.index = out.index.tz_localize(None)
    ts = pd.to_datetime(out.index)
    if ts.tz is not None:
        ts = ts.tz_localize(None)
    out["timestamp"] = ts
    return out


def _as_terminal_df(df: pd.DataFrame) -> pd.DataFrame:
    """
    Convert DataFrame for BACKTEST — clean RangeIndex (0,1,2,...) matching terminal.

    CRITICAL: Terminal strategy code uses integer i-based loops (iloc[i], df.loc[i]).
    DatetimeIndex breaks this and causes wrong/extra signals.
    """
    out = df.copy()
    if "timestamp" in out.columns:
        ts_values = pd.to_datetime(out["timestamp"])
        if hasattr(ts_values, 'dt') and ts_values.dt.tz is not None:
            ts_values = ts_values.dt.tz_localize(None)
    elif isinstance(out.index, pd.DatetimeIndex):
        ts_values = out.index.tz_localize(None) if out.index.tz else pd.DatetimeIndex(out.index)
        ts_values = pd.Series(ts_values, name="timestamp")
    else:
        ts_values = pd.to_datetime(out.index)

    if out.index.name == "timestamp":
        out.index.name = None
    out = out.reset_index(drop=True)
    out["timestamp"] = ts_values.values if hasattr(ts_values, 'values') else ts_values
    out = out.sort_values("timestamp").reset_index(drop=True)

    assert isinstance(out.index, pd.RangeIndex), (
        f"_as_terminal_df: expected RangeIndex but got {type(out.index).__name__}."
    )
    return out


# ── Main Adapter ────────────────────────────────────────────────────────────────
class RSCStrategyAdapter:
    """
    Wraps the 2 active terminal strategies.

    Live trading:  generate_signals() → direct generate_signal(df, i) on last closed candle
    Backtest:      backtest() → delegates to backtest.engine.run_backtest()
    """

    def __init__(self, df_entry: pd.DataFrame, strategy_ids: Any = None) -> None:
        self.df_entry = _as_strategy_df(df_entry)
        self.strategy_ids = normalize_strategy_ids(strategy_ids)
        self.strategies = _load_strategies(self.strategy_ids)

    @property
    def df(self) -> pd.DataFrame:
        return self.df_entry

    def _fixed_risk(self, account_size: float, risk_pct: float) -> float:
        return float(account_size) * (float(risk_pct) / 100.0)

    # ── Live signal generation (Backtest-Parity) ────────────────────────────────
    def generate_signals(
        self,
        account_size: float = Config.ACCOUNT_SIZE_USD,
        risk_pct: float = Config.RISK_PERCENTAGE,
        fixed_trade_size: float | None = None,
        reward_ratio: float | None = None,
        direction: str = "both",
        lookback_candles: int = 3,
        **kwargs: Any,
    ) -> pd.DataFrame:
        """
        BACKTEST-PARITY & RESILIENT CATCH-UP signal detection.

        Scans recent closed candles (default: last 3 candles) to ensure that if a server
        restart, lag, or API delay occurred, any valid unexecuted signal from a recent
        closed candle is NOT lost and is caught up immediately once ticks resume.

        Returns a DataFrame with columns: signal, is_long, entry_price,
        stop_loss, take_profit, position_size, trade_value_usd, risk_reward, setup_type
        """
        df = self.df_entry
        if df.empty or len(df) < 50:
            return pd.DataFrame(columns=[
                "signal", "is_long", "entry_price", "stop_loss", "take_profit",
                "position_size", "trade_value_usd", "risk_reward", "setup_type",
            ])

        # Build terminal-style RangeIndex df (same as backtest)
        df_terminal = _as_terminal_df(df)
        total_len = len(df_terminal)
        start_i = max(50, total_len - max(1, lookback_candles))

        risk_amount = float(fixed_trade_size) if fixed_trade_size else self._fixed_risk(account_size, risk_pct)

        records: list[dict[str, Any]] = []
        index_ts: list = []

        for i in range(start_i, total_len):
            for strat in self.strategies:
                signal = strat.generate_signal(df_terminal, i, risk_amount, reward_ratio=reward_ratio)
                if not signal:
                    continue

                entry, sl, tp, size = signal
                is_long = entry > sl

                if direction == "long" and not is_long:
                    continue
                if direction == "short" and is_long:
                    continue

                # Enforce minimum SL distance
                if MIN_SL_PCT > 0:
                    if is_long:
                        sl = min(sl, entry * (1 - MIN_SL_PCT))
                    else:
                        sl = max(sl, entry * (1 + MIN_SL_PCT))

                risk = abs(entry - sl)
                if risk <= 0 or size <= 0:
                    continue

                # Apply reward_ratio override if provided
                rr = float(reward_ratio) if reward_ratio is not None else abs(tp - entry) / risk
                if reward_ratio is not None:
                    tp = entry + rr * risk if is_long else entry - rr * risk

                sig_ts = df_terminal["timestamp"].iloc[i]

                records.append({
                    "signal":          1 if is_long else -1,
                    "is_long":         is_long,
                    "entry_price":     float(entry),
                    "stop_loss":       float(sl),
                    "take_profit":     float(tp),
                    "position_size":   float(size),
                    "trade_value_usd": float(abs(entry * size)),
                    "risk_reward":     float(rr),
                    "setup_type":      strat.name,
                })
                index_ts.append(sig_ts)

        if not records:
            return pd.DataFrame(columns=[
                "signal", "is_long", "entry_price", "stop_loss", "take_profit",
                "position_size", "trade_value_usd", "risk_reward", "setup_type",
            ])

        return pd.DataFrame(records, index=pd.to_datetime(index_ts))

    # ── Backtest (delegates to real terminal engine) ────────────────────────────
    def backtest(
        self,
        account_size: float = Config.ACCOUNT_SIZE_USD,
        risk_pct: float = Config.RISK_PERCENTAGE,
        fixed_trade_size: float | None = None,
        max_trades_per_day: int = Config.MAX_TRADES_PER_DAY,
        max_concurrent: int = 999,
        reward_ratio: float | None = None,
        direction: str = "both",
        account_loss_limit_usd: float | None = None,
        sequential_trades_only: bool = False,
        direction_lock: bool = False,
        allow_pyramiding: bool = False,
        allocated_size: float | None = None,
        loss_limit_pct: float | None = None,
        loss_limit_type: str = "combined",
        loss_limit_relative_to_allocated: bool = False,
        compounding_enabled: bool = False,
        compounding_frequency: str = "monthly",
        compounding_reinvest_pct: float = 50.0,
        compounding_custom_days: int = 15,
        compounding_cap: float | None = None,
        **kwargs: Any,
    ) -> Dict[str, Any]:
        """
        Run the REAL terminal backtest engine (backtest/engine.py).
        Uses _as_terminal_df() to convert df to RangeIndex — matching main_backtest.py exactly.
        """
        from backtest.engine import run_backtest

        # Configure strategy properties
        for strat in self.strategies:
            strat.sequential_trades_only = sequential_trades_only
            strat.direction_lock = direction_lock
            strat.allow_pyramiding = allow_pyramiding

        # CRITICAL: Convert to RangeIndex for terminal engine
        df_for_backtest = _as_terminal_df(self.df_entry)

        terminal_trades, _equity = run_backtest(
            df_for_backtest,
            balance=float(account_size),
            pair="",
            strategies=self.strategies,
            risk_pct=float(risk_pct),
            reward_ratio=float(reward_ratio) if reward_ratio is not None else None,
            allocated_size=allocated_size,
            loss_limit_pct=loss_limit_pct,
            loss_limit_type=loss_limit_type,
            loss_limit_relative_to_allocated=loss_limit_relative_to_allocated,
            compounding_enabled=compounding_enabled,
            compounding_frequency=compounding_frequency,
            compounding_reinvest_pct=compounding_reinvest_pct,
            compounding_custom_days=compounding_custom_days,
            compounding_cap=compounding_cap,
            max_trades_per_day=max_trades_per_day,
            max_concurrent=max_concurrent,
            market_type=kwargs.get("market_type", "futures"),
            maker_fee=kwargs.get("maker_fee", 0.0),
            taker_fee=kwargs.get("taker_fee", 0.0),
            start_date=kwargs.get("date_from"),
            end_date=kwargs.get("date_to"),
            is_multi_coin=kwargs.get("is_multi_coin", False),
        )

        # Direction filter
        direction = direction.lower()
        if direction in ("long", "short"):
            want_long = direction == "long"
            terminal_trades = [t for t in terminal_trades if t.is_long == want_long]

        # Normalize Trade objects → dicts
        normalized: List[Dict[str, Any]] = []
        for t in terminal_trades:
            entry_ts = t.entry_timestamp
            exit_ts  = t.exit_timestamp
            exit_reason = getattr(t, "exit_reason", None)
            if not exit_reason:
                exit_reason = "TP" if t.result == "win" else ("SL" if t.result == "loss" else "EOD")

            pnl = float(t.realized_profit)
            normalized.append({
                "signal":         1 if t.is_long else -1,
                "is_long":        t.is_long,
                "side":           "BUY" if t.is_long else "SELL",
                "direction":      "LONG" if t.is_long else "SHORT",
                "setup_type":     str(t.pair or ""),
                "entry_price":    float(t.entry),
                "exit_price":     float(t.exit_price),
                "stop_loss":      float(t.sl),
                "take_profit":    float(t.tp),
                "position_size":  float(t.original_size),
                "quantity":       float(t.original_size),
                "trade_value_usd": float(abs(t.entry * t.original_size)),
                "pnl":            pnl,
                "pnl_usd":        pnl,
                "actual_rr":      float(t.actual_rr),
                "status":         t.result.upper() if t.result else "OPEN",
                "exit_reason":    exit_reason,
                "entry_date":     str(entry_ts) if entry_ts else "",
                "exit_date":      str(exit_ts) if exit_ts else "",
            })

        wins   = [n for n in normalized if n["status"] == "WIN"]
        losses = [n for n in normalized if n["status"] == "LOSS"]

        return {
            "trades":        normalized,
            "total_rr_win":  sum(n["actual_rr"] for n in wins),
            "total_rr_loss": sum(abs(n["actual_rr"]) for n in losses),
            "total_pnl_rr":  sum(n["actual_rr"] for n in normalized),
        }


__all__ = ["Config", "RSCStrategyAdapter", "STRATEGY_OPTIONS", "normalize_strategy_ids"]
