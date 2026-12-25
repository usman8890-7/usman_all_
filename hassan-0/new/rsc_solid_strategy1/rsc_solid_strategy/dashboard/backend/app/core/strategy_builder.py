"""Build this project's RSC strategies for live trading and backtesting."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Iterable

import pandas as pd

from app.core.exchange_manager import ExchangeManager
from app.core.ohlcv_helpers import prepare_strategy_timeframes
from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter

logger = logging.getLogger(__name__)


_TF_MINUTES = {
    "1m": 1,
    "3m": 3,
    "5m": 5,
    "15m": 15,
    "30m": 30,
    "45m": 45,
    "1h": 60,
    "2h": 120,
    "3h": 180,
    "4h": 240,
    "6h": 360,
    "8h": 480,
    "12h": 720,
    "1d": 1440,
}


def _tf_minutes(tf: str) -> int:
    return _TF_MINUTES.get(str(tf).lower().strip(), 60)


def _drop_open_candle(df: pd.DataFrame, timeframe: str) -> pd.DataFrame:
    """Return only fully closed candles.

    CCXT commonly includes the currently-forming candle as the last OHLCV row.
    Backtests use closed historical candles, so live signal generation must do the
    same. The live price is fetched separately for exits/fills.
    """
    if df is None or df.empty:
        return df

    out = df.copy()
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

    close_time = idx[-1] + pd.Timedelta(minutes=_tf_minutes(timeframe))
    now = pd.Timestamp(datetime.now(timezone.utc))
    if close_time > now:
        out = out.iloc[:-1]
    return out


def _as_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    if isinstance(value, Iterable):
        return [str(part).strip() for part in value if str(part).strip()]
    return [str(value).strip()]


def _is_strategy4(strategy_ids: Any) -> bool:
    raw = ",".join(_as_list(strategy_ids)).lower()
    return "4" == raw or "strategy_4" in raw or "smc_multi_confirmation" in raw or "smc4" in raw


def _live_base_timeframe(entry_timeframe: str, settings: Dict[str, Any]) -> str:
    """Choose the finest live source TF needed to match backtest signal inputs."""
    strategy_ids = settings.get("strategy_ids") or settings.get("strategy_id")
    if not _is_strategy4(strategy_ids):
        return entry_timeframe

    candidates = [entry_timeframe, "15m"]
    raw_bias = settings.get("htf_bias_timeframe") or settings.get("htf_bias_timeframes") or "1h"
    candidates.extend(_as_list(raw_bias))
    finest = min(candidates, key=_tf_minutes)
    return finest


def _fetch_tf(
    em: ExchangeManager,
    exchange: str,
    symbol: str,
    tf: str,
    market_type: str,
    limit: int = 500,
) -> pd.DataFrame:
    df = em.fetch_ohlcv(exchange, symbol, tf, limit=limit, market_type=market_type)
    return _drop_open_candle(df, tf)


def build_live_strategy(
    exchange_manager: ExchangeManager,
    exchange: str,
    symbol: str,
    entry_timeframe: str,
    market_type: str,
    settings: Dict[str, Any],
) -> RSCStrategyAdapter:
    """Fetch entry timeframe candles and attach the selected project strategy.

    For Strategy 4 (smc_multi_confirmation) with HTF bias enabled, we
    dynamically compute the candle limit so that at least 200 HTF candles
    worth of history are available after resampling.  This prevents silent
    signal failures where, e.g., only 3 daily candles existed because a
    15m chart fetched the default 500 candles (~5 days).

    Formula:
        limit = ceil(HTF_MIN_CANDLES * htf_minutes / entry_minutes) + safety_buffer
    """
    base_timeframe = _live_base_timeframe(entry_timeframe, settings)

    # Dynamic limit calculation for HTF-resampling strategies
    HTF_MIN_CANDLES = 200   # minimum number of HTF bars we want after resample
    SAFETY_BUFFER   = 50    # extra entry candles to cover open-candle drops etc.
    BASE_LIMIT      = 500   # default for non-Strategy-4

    if base_timeframe != entry_timeframe:
        # Strategy 4 path: need enough entry-TF bars to resample into HTF
        raw_bias = settings.get("htf_bias_timeframe") or settings.get("htf_bias_timeframes") or "1h"
        htf_tf = _as_list(raw_bias)[0] if _as_list(raw_bias) else "1h"
        htf_mins   = _tf_minutes(htf_tf)
        entry_mins = _tf_minutes(base_timeframe)
        ratio      = htf_mins / max(entry_mins, 1)
        dynamic_limit = int(HTF_MIN_CANDLES * ratio) + SAFETY_BUFFER
        base_limit = max(dynamic_limit, 1500)   # always at least 1500
        logger.debug(
            "build_live_strategy | strategy4 HTF limit override | "
            "entry_tf=%s htf_tf=%s ratio=%.1f limit=%d",
            base_timeframe, htf_tf, ratio, base_limit,
        )
    else:
        base_limit = BASE_LIMIT

    df_entry = _fetch_tf(exchange_manager, exchange, symbol, base_timeframe, market_type, base_limit)

    # Storing candles to historical cache is skipped for active bots to save disk space
    pass

    strategy_ids = settings.get("strategy_ids") or settings.get("strategy_id")
    adapter = RSCStrategyAdapter(df_entry, strategy_ids=strategy_ids)
    for strat in adapter.strategies:
        if getattr(strat, "name", "") == "smc_multi_confirmation":
            strat.entry_timeframe = entry_timeframe
    return adapter


def build_backtest_strategy(
    df_entry: pd.DataFrame,
    strategy_ids: Any = None,
) -> RSCStrategyAdapter:
    """Build this project's selected strategy adapter directly from the entry candles."""
    return RSCStrategyAdapter(df_entry, strategy_ids=strategy_ids)
