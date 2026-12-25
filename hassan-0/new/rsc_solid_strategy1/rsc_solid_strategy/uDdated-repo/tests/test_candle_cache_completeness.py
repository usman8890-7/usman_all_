from datetime import datetime, timezone
from pathlib import Path
import sys

import pandas as pd
import pytest


BACKEND_ROOT = Path(__file__).resolve().parents[1] / "dashboard" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core import candle_cache


def _frame(timestamps):
    index = pd.DatetimeIndex(timestamps, tz="UTC", name="timestamp")
    return pd.DataFrame(
        {
            "open": range(1, len(index) + 1),
            "high": range(2, len(index) + 2),
            "low": range(0, len(index)),
            "close": range(1, len(index) + 1),
            "volume": [10.0] * len(index),
        },
        index=index,
        dtype=float,
    )


class FakeExchange:
    def __init__(self, available):
        self.available = available
        self.calls = []

    def fetch_ohlcv_since(
        self, exchange_id, symbol, timeframe, start, end, market_type="futures"
    ):
        start_ts = pd.Timestamp(start).tz_convert("UTC")
        end_ts = pd.Timestamp(end).tz_convert("UTC")
        self.calls.append((start_ts, end_ts))
        return self.available[
            (self.available.index >= start_ts) & (self.available.index <= end_ts)
        ].copy()


@pytest.fixture
def isolated_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(candle_cache, "DATA_DIR", tmp_path)
    yield tmp_path


def test_sync_fetches_exactly_one_missing_latest_candle(isolated_cache, monkeypatch):
    monkeypatch.setattr(
        candle_cache,
        "_last_closed_candle_time",
        lambda timeframe: datetime(2026, 6, 18, 12, 0, tzinfo=timezone.utc),
    )
    all_candles = _frame(pd.date_range("2026-06-18 00:00", periods=4, freq="4h"))
    cached = all_candles.iloc[:-1]
    candle_cache.save_ohlcv_csv("BTCUSDT", cached, timeframe="4h")
    exchange = FakeExchange(all_candles)

    result = candle_cache.sync_ohlcv_from_exchange(
        exchange,
        "binance",
        "BTCUSDT",
        "4h",
        1,
        date_from="2026-06-18 00:00:00+00:00",
        date_to="2026-06-18 12:00:00+00:00",
    )

    assert result.index[-1] == pd.Timestamp("2026-06-18 12:00:00+00:00")
    assert exchange.calls == [
        (
            pd.Timestamp("2026-06-18 12:00:00+00:00"),
            pd.Timestamp("2026-06-18 12:00:00+00:00"),
        )
    ]


def test_sync_repairs_internal_gap_without_redownloading_full_file(isolated_cache, monkeypatch):
    monkeypatch.setattr(
        candle_cache,
        "_last_closed_candle_time",
        lambda timeframe: datetime(2026, 6, 18, 16, 0, tzinfo=timezone.utc),
    )
    all_candles = _frame(pd.date_range("2026-06-18 00:00", periods=5, freq="4h"))
    cached = all_candles.drop(pd.Timestamp("2026-06-18 08:00:00+00:00"))
    candle_cache.save_ohlcv_csv("ETHUSDT", cached, timeframe="4h")
    exchange = FakeExchange(all_candles)

    result = candle_cache.sync_ohlcv_from_exchange(
        exchange,
        "binance",
        "ETHUSDT",
        "4h",
        1,
        date_from="2026-06-18 00:00:00+00:00",
        date_to="2026-06-18 16:00:00+00:00",
    )

    assert len(result) == 5
    assert exchange.calls == [
        (
            pd.Timestamp("2026-06-18 08:00:00+00:00"),
            pd.Timestamp("2026-06-18 08:00:00+00:00"),
        )
    ]


def test_sync_refuses_to_run_with_stale_tail(isolated_cache, monkeypatch):
    monkeypatch.setattr(
        candle_cache,
        "_last_closed_candle_time",
        lambda timeframe: datetime(2026, 6, 18, 12, 0, tzinfo=timezone.utc),
    )
    cached = _frame(pd.date_range("2026-06-18 00:00", periods=3, freq="4h"))
    candle_cache.save_ohlcv_csv("SOLUSDT", cached, timeframe="4h")
    exchange = FakeExchange(cached)

    with pytest.raises(ValueError, match="cache is stale"):
        candle_cache.sync_ohlcv_from_exchange(
            exchange,
            "binance",
            "SOLUSDT",
            "4h",
            1,
            date_from="2026-06-18 00:00:00+00:00",
            date_to="2026-06-18 12:00:00+00:00",
        )


def test_last_closed_candle_is_previous_bar(monkeypatch):
    class FixedDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2026, 6, 18, 13, 59, tzinfo=timezone.utc)

    monkeypatch.setattr(candle_cache, "datetime", FixedDateTime)
    assert candle_cache._last_closed_candle_time("4h") == datetime(
        2026, 6, 18, 8, 0, tzinfo=timezone.utc
    )
