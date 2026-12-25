"""
RSC Strategy Adapter — bridges dashboard backend to the real terminal backtest engine.

FIXES applied vs old version:
  1. backtest() now delegates to backtest.engine.run_backtest() — the same engine used
     by the terminal. This guarantees identical results: pending limit orders, same-candle
     SL cancellation, partial profit scaling (15RR/20RR), and trade deduplication.
  2. _signals_at() / _apply_fees direction detection fixed:
     signal field is integer 1 (long) or -1 (short), never the string "BUY"/"SELL".
  3. Trade status normalized to uppercase ("WIN"/"LOSS"/"OPEN") so _compute_metrics
     DataFrame filters work correctly.
"""
from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List

import pandas as pd


# ── Ensure project root is on sys.path so terminal modules are importable ──────
PROJECT_ROOT = Path(__file__).resolve().parents[4]
project_root_str = str(PROJECT_ROOT)
if sys.path[0] != project_root_str:
    if project_root_str in sys.path:
        sys.path.remove(project_root_str)
    sys.path.insert(0, project_root_str)

# Remove stale cached 'strategy' module that may point to another project
loaded_strategy = sys.modules.get("strategy")
if loaded_strategy is not None:
    loaded_path = str(getattr(loaded_strategy, "__file__", "") or "")
    loaded_paths = [str(p) for p in getattr(loaded_strategy, "__path__", [])]
    if (
        loaded_path
        and not loaded_path.startswith(str(PROJECT_ROOT / "strategy"))
    ) or (
        loaded_paths
        and str(PROJECT_ROOT / "strategy") not in loaded_paths
    ):
        del sys.modules["strategy"]


# ── Default config ─────────────────────────────────────────────────────────────

@dataclass(frozen=True)
class Config:
    ACCOUNT_SIZE_USD: float = 1000.0   # Default fund allocation (was incorrectly 100.0)
    RISK_PERCENTAGE: float = 1.0
    REWARD_RATIO: float = 4.3
    MAX_TRADES_PER_DAY: int = 0   # 0 = unlimited (system-wide convention)
    LEVERAGE: int = 1


# ── Strategy registry / alias tables ──────────────────────────────────────────

STRATEGY_OPTIONS = [
    {"id": "smc_holy_combo",           "label": "Strategy 1 - SMC Holy Combo"},
    {"id": "liquidity_sweep_reversal", "label": "Strategy 2 - Liquidity Sweep Reversal"},
    {"id": "mean_reversion",           "label": "Strategy 3 - Mean Reversion"},
    {"id": "smc_multi_confirmation",   "label": "Strategy 4 - SMC Multi-Confirmation"},
]

STRATEGY_ALIASES: Dict[str, str] = {
    "1":                          "smc_holy_combo",
    "strategy_1":                 "smc_holy_combo",
    "smc_holy_combo":             "smc_holy_combo",
    "2":                          "liquidity_sweep_reversal",
    "strategy_2":                 "liquidity_sweep_reversal",
    "liquidity_sweep_reversal":   "liquidity_sweep_reversal",
    "3":                          "mean_reversion",
    "strategy_3":                 "mean_reversion",
    "mean_reversion":             "mean_reversion",
    # ── Strategy 4 ──────────────────────────────────────────────────────────
    "4":                          "smc_multi_confirmation",
    "strategy_4":                 "smc_multi_confirmation",
    "smc_multi_confirmation":     "smc_multi_confirmation",
    "smc4":                       "smc_multi_confirmation",
}


def normalize_strategy_ids(value: Any) -> List[str]:
    """Accept int/str/list and return canonical strategy id list."""
    if value is None:
        return ["smc_holy_combo"]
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
    return out or ["smc_holy_combo"]


def _load_strategies(strategy_ids: List[str]):
    from strategy.registry import get_strategy
    return [get_strategy(sid) for sid in strategy_ids]


def _as_strategy_df(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure DataFrame has a proper naive DatetimeIndex + 'timestamp' column.
    Used for LIVE TRADING signals only — NOT for backtest.
    """
    out = df.copy()
    if not isinstance(out.index, pd.DatetimeIndex):
        if "timestamp" in out.columns:
            out.index = pd.to_datetime(out["timestamp"])
        else:
            out.index = pd.to_datetime(out.index)
    out = out.sort_index()
    # Strip timezone from index itself
    if out.index.tz is not None:
        out.index = out.index.tz_localize(None)
    # Strip timezone from timestamp column (terminal code expects naive datetimes)
    ts = pd.to_datetime(out.index)
    if ts.tz is not None:
        ts = ts.tz_localize(None)
    out["timestamp"] = ts
    return out


def _as_terminal_df(df: pd.DataFrame) -> pd.DataFrame:
    """
    Prepare DataFrame for BACKTEST with RangeIndex (0, 1, 2, ...) —
    EXACTLY matching how data/loader.py + main_backtest.py prepare data.

    The terminal's strategy code uses integer i in range(ob_end_idx, i) loops.
    Using DatetimeIndex instead of RangeIndex causes extra signals and wrong results.

    IMPORTANT — Index contract:
        The terminal backtest engine (backtest/engine.py) and all strategy
        modules (strategy/model.py, smc_multi_confirmation/strategy.py)
        index into DataFrames using integer position (iloc[i], df.loc[i]).
        Any function that passes a DataFrame to those modules MUST ensure
        the DataFrame has a clean RangeIndex starting from 0, with no gaps.
        This function enforces that contract and asserts it is satisfied.
    """
    out = df.copy()

    # Step 1: Extract timestamp values BEFORE resetting index
    # (avoids 'timestamp' is both index level and column ambiguity)
    if "timestamp" in out.columns:
        ts_values = pd.to_datetime(out["timestamp"])
        if hasattr(ts_values, 'dt') and ts_values.dt.tz is not None:
            ts_values = ts_values.dt.tz_localize(None)
    elif isinstance(out.index, pd.DatetimeIndex):
        ts_values = out.index.tz_localize(None) if out.index.tz else pd.DatetimeIndex(out.index)
        ts_values = pd.Series(ts_values, name="timestamp")
    else:
        ts_values = pd.to_datetime(out.index)

    # Step 2: Drop index name if it conflicts with 'timestamp' column
    if out.index.name == "timestamp":
        out.index.name = None

    # Step 3: Reset to RangeIndex (THE KEY — exactly like terminal's reset_index(drop=True))
    out = out.reset_index(drop=True)

    # Step 4: Set clean timestamp column
    out["timestamp"] = ts_values.values if hasattr(ts_values, 'values') else ts_values

    # Step 5: Sort by timestamp and reset again to ensure clean RangeIndex
    out = out.sort_values("timestamp").reset_index(drop=True)

    # ── Safety assert ── (Step 11: Index contract enforcement)
    # This fires during development if something upstream produced a non-integer
    # index (e.g., a DatetimeIndex leaked through).  In production, index errors
    # would silently produce wrong signals; an explicit assert surfaces the bug.
    assert isinstance(out.index, pd.RangeIndex), (
        f"_as_terminal_df: expected RangeIndex but got {type(out.index).__name__}. "
        "Terminal strategy modules use integer i-based indexing and will produce "
        "incorrect results with any other index type."
    )
    assert len(out) == 0 or (out.index[0] == 0 and out.index[-1] == len(out) - 1), (
        f"_as_terminal_df: RangeIndex has gaps or does not start at 0. "
        f"Index range: [{out.index[0]}, {out.index[-1]}], len={len(out)}. "
        "This will cause off-by-one errors in the terminal strategy."
    )
    return out



# ── Main adapter class ─────────────────────────────────────────────────────────

class RSCStrategyAdapter:
    """
    Wraps the project's real terminal strategies and exposes a backtest() method
    that delegates to backtest.engine.run_backtest() — identical logic to the CLI.
    """

    def __init__(self, df_entry: pd.DataFrame, strategy_ids: Any = None) -> None:
        self.df_entry = _as_strategy_df(df_entry)
        self.strategy_ids = normalize_strategy_ids(strategy_ids)
        self.strategies = _load_strategies(self.strategy_ids)

    @property
    def df(self) -> pd.DataFrame:
        return self.df_entry

    # ── Live signal helpers (used by live-trading bot, NOT backtest) ───────────

    def _fixed_risk(self, account_size: float, risk_pct: float) -> float:
        return float(account_size) * (float(risk_pct) / 100.0)

    def _signals_at(
        self,
        i: int,
        account_size: float,
        risk_pct: float,
        direction: str = "both",
        fixed_trade_size: float | None = None,
        reward_ratio: float | None = None,
    ) -> list[dict[str, Any]]:
        risk_amount = float(fixed_trade_size) if fixed_trade_size else self._fixed_risk(account_size, risk_pct)
        rows: list[dict[str, Any]] = []
        for strategy in self.strategies:
            signal = strategy.generate_signal(self.df_entry, i, risk_amount, reward_ratio=reward_ratio)
            if not signal:
                continue
            entry, sl, tp, size = signal
            is_long = entry > sl  # long when entry above stop loss
            if direction == "long" and not is_long:
                continue
            if direction == "short" and is_long:
                continue
            risk = abs(entry - sl)
            if reward_ratio and risk:
                tp = entry + (risk * reward_ratio) if is_long else entry - (risk * reward_ratio)
            rr = abs(tp - entry) / risk if risk else 0.0
            rows.append({
                "signal":         1 if is_long else -1,   # ← integer, NOT "BUY"/"SELL"
                "is_long":        is_long,
                "entry_price":    float(entry),
                "stop_loss":      float(sl),
                "take_profit":    float(tp),
                "position_size":  float(size),
                "trade_value_usd": float(abs(entry * size)),
                "risk_reward":    float(rr),
                "setup_type":     strategy.name,
            })
        return rows

    def generate_signals(
        self,
        account_size: float = Config.ACCOUNT_SIZE_USD,
        risk_pct: float = Config.RISK_PERCENTAGE,
        fixed_trade_size: float | None = None,
        reward_ratio: float | None = None,
        direction: str = "both",
        htf_bias_enabled: bool = True,
        htf_bias_timeframe: str = "1h",
        min_conditions: int = 3,
        **kwargs: Any,
    ) -> pd.DataFrame:
        # Configure Strategy 4 exclusive properties for live signals
        for strat in self.strategies:
            if strat.name == "smc_multi_confirmation":
                strat.htf_bias_enabled = htf_bias_enabled
                strat.htf_bias_timeframe = htf_bias_timeframe
                strat.min_conditions = min_conditions
                strat.entry_timeframe = kwargs.get("entry_timeframe", getattr(strat, "entry_timeframe", None))

        records: list[dict[str, Any]] = []
        index = []

        risk_amount = float(fixed_trade_size) if fixed_trade_size else self._fixed_risk(account_size, risk_pct)
        rr_override = reward_ratio
        generic_strategies = []

        for strat in self.strategies:
            if strat.name != "smc_multi_confirmation":
                generic_strategies.append(strat)
                continue

            strat._ensure_cache(self.df_entry)
            cache = getattr(strat, "_signals_cache", None)
            if cache is None or cache.empty:
                continue
            for ts, row in cache[cache["signal"] != 0].iterrows():
                is_long = int(row["signal"]) == 1
                if direction == "long" and not is_long:
                    continue
                if direction == "short" and is_long:
                    continue

                entry = float(row["entry_price"])
                sl = float(row["stop_loss"])
                
                try:
                    from config.settings import MIN_SL_PCT
                except ImportError:
                    MIN_SL_PCT = 0.010  # 1.0% default fallback
                    
                if MIN_SL_PCT > 0:
                    if is_long:
                        sl = min(sl, entry * (1 - MIN_SL_PCT))
                    else:
                        sl = max(sl, entry * (1 + MIN_SL_PCT))

                risk = abs(entry - sl)
                if risk <= 0:
                    continue
                rr = float(rr_override if rr_override is not None else row.get("risk_reward", 3.3) or 3.3)
                tp = entry + rr * risk if is_long else entry - rr * risk
                size = risk_amount / risk if risk_amount > 0 else 0.0
                if size <= 0:
                    continue

                records.append({
                    "signal":         1 if is_long else -1,
                    "is_long":        is_long,
                    "entry_price":    entry,
                    "stop_loss":      sl,
                    "take_profit":    float(tp),
                    "position_size":  float(size),
                    "trade_value_usd": float(abs(entry * size)),
                    "risk_reward":    float(rr),
                    "setup_type":     str(row.get("setup_type", strat.name) or strat.name),
                })
                index.append(ts)

        original_strategies = self.strategies
        try:
            self.strategies = generic_strategies
            for i in range(50, len(self.df_entry)):
                signals = self._signals_at(i, account_size, risk_pct, direction, fixed_trade_size, reward_ratio)
                for sig in signals:
                    records.append(sig)
                    index.append(self.df_entry["timestamp"].iloc[i])
        finally:
            self.strategies = original_strategies

        if not records:
            return pd.DataFrame(columns=[
                "signal", "is_long", "entry_price", "stop_loss", "take_profit",
                "position_size", "trade_value_usd", "risk_reward", "setup_type",
            ])
        return pd.DataFrame(records, index=pd.to_datetime(index))

    # ── BACKTEST — delegates to the REAL terminal engine ──────────────────────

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
        # ── Strategy 4 options ──
        htf_bias_enabled: bool = True,
        htf_bias_timeframe: str = "1h",
        sequential_trades_only: bool = False,
        direction_lock: bool = False,
        allow_pyramiding: bool = False,
        min_conditions: int = 3,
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

        CRITICAL: Uses _as_terminal_df() to convert df to RangeIndex before
        passing to run_backtest(). Terminal strategy code uses integer i in
        range(ob_end_idx, i) loops — DatetimeIndex breaks this and generates
        wrong (extra) trades.
        """
        # Strategy 4 is intentionally run through the shared terminal engine below.
        # That keeps entries, pending fills, exits, duplicate prevention, same-candle
        # SL invalidation, fees, compounding, and direction filtering identical to
        # Strategies 1/2/3 while still using Strategy 4's own signal logic.
        smc_strat = None
        if smc_strat is not None:
            # ── SMC Multi-Confirmation Dedicated Backtest ──
            # CRITICAL FIX: Apply HTF bias and all settings to strategy BEFORE calling
            # _ensure_cache, otherwise the signals cache is built with wrong/default settings.
            smc_strat.htf_bias_enabled = htf_bias_enabled
            smc_strat.htf_bias_timeframe = htf_bias_timeframe
            smc_strat.min_conditions = min_conditions
            smc_strat.sequential_trades_only = sequential_trades_only
            smc_strat.direction_lock = direction_lock
            smc_strat.allow_pyramiding = allow_pyramiding
            # entry_timeframe: tells strategy to resample entry candles if base data is finer
            # (e.g., base=15m but user wants entry=4h → resample 15m→4h for entries)
            smc_strat.entry_timeframe = kwargs.get("entry_timeframe", None)

            # CRITICAL: Invalidate the signals cache when settings change, so signals
            # are regenerated with the new HTF bias / timeframe configuration.
            smc_strat._cached_df_key = None
            smc_strat._strategy_instance = None
            smc_strat._signals_cache = None

            # For Strategy 4, its dedicated backtest uses a DatetimeIndex to calculate exit windows,
            # date slices, and duration_delta.total_seconds(). Thus, we pass self.df_entry directly.
            smc_strat._ensure_cache(self.df_entry)

            if smc_strat._strategy_instance is None:
                raise ValueError("Insufficient data or fetch failed for this symbol in the requested date range.")
            
            # Extract date filters from kwargs or use None
            date_from = kwargs.get("date_from")
            date_to = kwargs.get("date_to")
            
            results_dict = smc_strat._strategy_instance.backtest(
                account_size=float(account_size),
                risk_pct=float(risk_pct),
                fixed_trade_size=fixed_trade_size,
                max_trades_per_day=max_trades_per_day,
                sequential_only=sequential_trades_only,
                max_concurrent=max_concurrent,
                reward_ratio=float(reward_ratio) if reward_ratio is not None else 3.3,
                direction=direction,
                account_loss_limit_usd=account_loss_limit_usd,
                enable_htf_bias=htf_bias_enabled,
                htf_bias_timeframes=htf_bias_timeframe,
                direction_lock=direction_lock,
                allow_same_direction_concurrent=allow_pyramiding,
                date_from=date_from,
                date_to=date_to,
                allocated_size=allocated_size,
                compounding_enabled=compounding_enabled,
                compounding_frequency=compounding_frequency,
                compounding_reinvest_pct=compounding_reinvest_pct,
                compounding_custom_days=compounding_custom_days,
                compounding_cap=compounding_cap,
                market_type=kwargs.get("market_type", "futures"),
            )
            
            # Map and normalize results_dict["trades"] (which contain custom keys)
            normalized: List[Dict[str, Any]] = []
            for t in results_dict.get("trades", []):
                t_is_long = (t["signal"] == "BUY")
                entry_price = float(t["entry_price"])
                position_size = float(t["position_size"])
                pnl = float(t["pnl"])
                
                normalized.append({
                    # Identification
                    "signal":           1 if t_is_long else -1,
                    "is_long":          t_is_long,
                    "side":             "BUY" if t_is_long else "SELL",
                    "direction":        "LONG" if t_is_long else "SHORT",
                    "setup_type":       str(t.get("setup_type", "")),
                    
                    # Prices
                    "entry_price":      entry_price,
                    "exit_price":       float(t["exit_price"]),
                    "stop_loss":        float(t["stop_loss"]),
                    "take_profit":      float(t["take_profit"]),
                    
                    # Size & value
                    "position_size":    position_size,
                    "quantity":         position_size,
                    "trade_value_usd":  float(t.get("trade_value_usd", abs(entry_price * position_size))),
                    
                    # PnL
                    "pnl":              pnl,
                    "pnl_usd":          pnl,
                    
                    # Risk metrics
                    "actual_rr":        float(t.get("actual_rr", 0.0)),
                    
                    # Status
                    "status":           str(t["status"]).upper(),
                    "exit_reason":      str(t.get("exit_reason", "")),
                    
                    # Timestamps
                    "entry_date":       str(t["entry_date"]) if t.get("entry_date") else "",
                    "exit_date":        str(t["exit_date"]) if t.get("exit_date") else "",
                })
                
            wins   = [n for n in normalized if n["status"] == "WIN"]
            losses = [n for n in normalized if n["status"] == "LOSS"]
            
            return {
                "trades":        normalized,
                "total_rr_win":  sum(n["actual_rr"] for n in wins),
                "total_rr_loss": sum(abs(n["actual_rr"]) for n in losses),
                "total_pnl_rr":  sum(n["actual_rr"] for n in normalized),
            }

        from backtest.engine import run_backtest

        # Configure Strategy properties
        for strat in self.strategies:
            strat.sequential_trades_only = sequential_trades_only
            strat.direction_lock = direction_lock
            strat.allow_pyramiding = allow_pyramiding
            if strat.name == "smc_multi_confirmation":
                strat.htf_bias_enabled = htf_bias_enabled
                strat.htf_bias_timeframe = htf_bias_timeframe
                strat.min_conditions = min_conditions
                strat.entry_timeframe = kwargs.get("entry_timeframe", getattr(strat, "entry_timeframe", None))

        # ── CRITICAL FIX: Convert to RangeIndex (terminal style) BEFORE running ──
        # self.df_entry has DatetimeIndex (needed for live trading)
        # run_backtest() needs RangeIndex (0,1,2,...) exactly like main_backtest.py
        df_for_backtest = _as_terminal_df(self.df_entry)

        # Pass risk_pct and reward_ratio parameters to the core backtest engine
        terminal_trades, _equity = run_backtest(
            df_for_backtest,   # ← RangeIndex, same as terminal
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
        )

        # ── direction filter (terminal engine runs both; we filter here if needed) ──
        direction = direction.lower()
        if direction in ("long", "short"):
            want_long = direction == "long"
            terminal_trades = [t for t in terminal_trades if t.is_long == want_long]

        # ── Normalize Trade objects → dicts expected by BacktestEngine ────────
        normalized: List[Dict[str, Any]] = []
        for t in terminal_trades:
            entry_ts  = t.entry_timestamp
            exit_ts   = t.exit_timestamp

            # Determine exit reason
            exit_reason = getattr(t, "exit_reason", None)
            if not exit_reason:
                if t.result == "win":
                    exit_reason = "TP"
                elif t.result == "loss":
                    exit_reason = "SL"
                else:
                    exit_reason = "EOD"

            # Calculate gross pnl from realized_profit (already includes partial exits)
            pnl = float(t.realized_profit)

            normalized.append({
                # Identification
                "signal":           1 if t.is_long else -1,
                "is_long":          t.is_long,
                "side":             "BUY" if t.is_long else "SELL",
                "direction":        "LONG" if t.is_long else "SHORT",
                "setup_type":       str(t.pair or ""),

                # Prices
                "entry_price":      float(t.entry),
                "exit_price":       float(t.exit_price),
                "stop_loss":        float(t.sl),
                "take_profit":      float(t.tp),

                # Size & value
                "position_size":    float(t.original_size),  # original full size (before partials)
                "quantity":         float(t.original_size),
                "trade_value_usd":  float(abs(t.entry * t.original_size)),

                # PnL (gross, before fee deduction by _apply_fees)
                "pnl":              pnl,
                "pnl_usd":          pnl,

                # Risk metrics
                "actual_rr":        float(t.actual_rr),

                # Status (UPPERCASE — required by _compute_metrics filters)
                "status":           t.result.upper() if t.result else "OPEN",
                "exit_reason":      exit_reason,

                # Timestamps (as strings for schema compatibility)
                "entry_date":       str(entry_ts) if entry_ts else "",
                "exit_date":        str(exit_ts)  if exit_ts  else "",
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
