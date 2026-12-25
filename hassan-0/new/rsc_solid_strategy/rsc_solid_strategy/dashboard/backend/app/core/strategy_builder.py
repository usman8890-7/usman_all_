"""
strategy_builder.py — Live strategy builder for RSC Bot.

Builds the RSCStrategyAdapter from live OHLCV data for a given symbol/timeframe.

Design principles:
  - Fetch only CLOSED candles (drop the currently-forming candle).
  - Use a fixed 500-candle lookback — enough for both strategies:
      Strategy 1 (liquidity_sweep_reversal): needs 25+ candles warmup
      Strategy 2 (mean_reversion):           needs 30+ candles warmup
  - No HTF resampling, no Strategy 4 special paths — those are removed.
  - The adapter's generate_signals() checks only the LAST closed candle,
    exactly mirroring the backtest engine loop.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict

import pandas as pd

from app.core.exchange_manager import ExchangeManager
from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter

logger = logging.getLogger(__name__)

# Number of closed candles to fetch for live strategy evaluation.
# 500 is sufficient: both strategies need < 50 candle warmup.
LIVE_CANDLE_LIMIT = 500


def _drop_open_candle(df: pd.DataFrame, timeframe: str) -> pd.DataFrame:
    """
    Remove the last row if it is still the currently-forming candle.

    CCXT includes the open (incomplete) candle as the last OHLCV row.
    Backtest uses only fully closed candles, so live must do the same
    to avoid acting on partial candle data.
    """
    if df is None or df.empty:
        return df

    out = df.copy()
    # Ensure DatetimeIndex
    if not isinstance(out.index, pd.DatetimeIndex):
        if "timestamp" in out.columns:
            out.index = pd.to_datetime(out["timestamp"], utc=True)
        else:
            out.index = pd.to_datetime(out.index, utc=True)

    idx = out.index
    if idx.tz is None:
        idx = idx.tz_localize("UTC")
    else:
        idx = idx.tz_convert("UTC")

    # Map timeframe string to minutes
    _TF_MINUTES = {
        "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "45m": 45,
        "1h": 60, "2h": 120, "3h": 180, "4h": 240, "6h": 360,
        "8h": 480, "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080,
    }
    tf_mins = _TF_MINUTES.get(str(timeframe).lower().strip(), 60)

    # If the last candle's close time is still in the future, drop it
    close_time = idx[-1] + pd.Timedelta(minutes=tf_mins)
    now_utc = pd.Timestamp(datetime.now(timezone.utc))
    if close_time > now_utc:
        out = out.iloc[:-1]

    return out


def build_live_strategy(
    exchange_manager: ExchangeManager,
    exchange: str,
    symbol: str,
    entry_timeframe: str,
    market_type: str,
    settings: Dict[str, Any],
) -> RSCStrategyAdapter:
    """
    Fetch closed OHLCV candles and build the RSCStrategyAdapter for live trading.

    Steps:
      1. Fetch LIVE_CANDLE_LIMIT candles from exchange (includes open candle)
      2. Drop the open (forming) candle → only closed candles remain
      3. Return RSCStrategyAdapter — its generate_signals() checks last closed candle

    The signal detection logic in the adapter matches the backtest engine exactly:
      backtest: for i in range(50, len(df)) → strat.generate_signal(df, i, ...)
      live:     i = len(df) - 1           → strat.generate_signal(df, i, ...)
    """
    strategy_ids = settings.get("strategy_ids") or settings.get("strategy_id")

    # Fetch raw OHLCV (includes the forming candle)
    df_raw = exchange_manager.fetch_ohlcv(
        exchange, symbol, entry_timeframe,
        limit=LIVE_CANDLE_LIMIT,
        market_type=market_type,
    )

    if df_raw is None or df_raw.empty:
        raise ValueError(
            f"[strategy_builder] No OHLCV data returned for {symbol} "
            f"({entry_timeframe}) from {exchange}."
        )

    # Drop the open (forming) candle — match backtest behavior
    df_closed = _drop_open_candle(df_raw, entry_timeframe)

    if df_closed.empty or len(df_closed) < 50:
        raise ValueError(
            f"[strategy_builder] Insufficient closed candles for {symbol}: "
            f"got {len(df_closed)} after dropping open candle (need >= 50)."
        )

    logger.debug(
        "[strategy_builder] Built strategy for %s | tf=%s | closed_candles=%d | "
        "strategy_ids=%s",
        symbol, entry_timeframe, len(df_closed), strategy_ids,
    )

    return RSCStrategyAdapter(df_closed, strategy_ids=strategy_ids)


def build_backtest_strategy(
    df_entry: pd.DataFrame,
    strategy_ids: Any = None,
) -> RSCStrategyAdapter:
    """Build strategy adapter directly from historical candles (for backtest)."""
    return RSCStrategyAdapter(df_entry, strategy_ids=strategy_ids)
