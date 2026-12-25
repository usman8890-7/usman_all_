"""OHLCV: 1m CSV cache → resample to entry/confirm/bias timeframes."""
from __future__ import annotations

import pandas as pd

from app.core.candle_cache import clean_symbol, sync_1m_from_exchange
from app.core.exchange_manager import ExchangeManager


RESAMPLE_RULES = {
    "1m": "1min",
    "3m": "3min",
    "5m": "5min",
    "15m": "15min",
    "30m": "30min",
    "45m": "45min",
    "1h": "1h",
    "2h": "2h",
    "3h": "3h",
    "4h": "4h",
    "6h": "6h",
    "8h": "8h",
    "12h": "12h",
    "1d": "1D",
}


def resample_ohlcv(df: pd.DataFrame, target_interval: str) -> pd.DataFrame:
    if df is None or len(df) == 0:
        return df
    if target_interval.lower() == "1m":
        return df
    rule = RESAMPLE_RULES.get(target_interval.lower(), "1h")
    out = pd.DataFrame()
    out["open"] = df["open"].resample(rule).first()
    out["high"] = df["high"].resample(rule).max()
    out["low"] = df["low"].resample(rule).min()
    out["close"] = df["close"].resample(rule).last()
    out["volume"] = df["volume"].resample(rule).sum()
    return out.dropna()


def prepare_strategy_timeframes(
    df_1m: pd.DataFrame, entry_tf: str
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Resample 1m base → entry TF + 15m bias + 4h confirm + 1d bias.
    Returns: (df_entry, df_15m, df_4h, df_1d)
    """
    df_entry = resample_ohlcv(df_1m, entry_tf)
    df_15m = resample_ohlcv(df_1m, "15m")
    df_4h = resample_ohlcv(df_1m, "4h")
    df_1d = resample_ohlcv(df_1m, "1d")
    return df_entry, df_15m, df_4h, df_1d


def fetch_entry_candles(
    exchange_manager: ExchangeManager,
    exchange_id: str,
    symbol: str,
    timeframe: str,
    days: int,
    market_type: str = "futures",
) -> pd.DataFrame:
    """Load/sync 1m CSV then resample to requested entry timeframe."""
    clean = clean_symbol(symbol)
    df_1m = sync_1m_from_exchange(exchange_manager, exchange_id, clean, days, market_type)
    df_entry, _, _, _ = prepare_strategy_timeframes(df_1m, timeframe)
    return df_entry
