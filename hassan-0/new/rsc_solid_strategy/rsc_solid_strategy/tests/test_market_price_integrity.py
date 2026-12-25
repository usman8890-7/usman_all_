from pathlib import Path

import pandas as pd

from strategy.mean_reversion.strategy import MeanReversionStrategy


ROOT = Path(__file__).resolve().parents[1]


def test_mean_reversion_respects_custom_reward_ratio():
    df = pd.DataFrame(
        {
            "open": [100.0] * 40,
            "high": [101.0] * 40,
            "low": [99.0] * 40,
            "close": [100.0] * 40,
            "rsi": [50.0] * 39 + [20.0],
            "bb_lower": [95.0] * 39 + [101.0],
            "bb_upper": [105.0] * 40,
        }
    )

    entry, sl, tp, _size = MeanReversionStrategy().generate_signal(
        df, 39, risk_amount=10.0, reward_ratio=10.0
    )
    rr = abs(tp - entry) / abs(entry - sl)

    assert abs(rr - 10.0) < 1e-5


def test_exchange_manager_does_not_use_legacy_unscoped_price_cache():
    source = (ROOT / "dashboard/backend/app/core/exchange_manager.py").read_text(encoding="utf-8")
    fetch_price_source = source.split("def fetch_price(", 1)[1].split("def _get_public_exchange", 1)[0]

    assert "get_cached_price_sync" not in fetch_price_source


def test_dashboard_pnl_helper_does_not_use_legacy_unscoped_price_cache():
    source = (ROOT / "dashboard/backend/app/api/v1/dashboard.py").read_text(encoding="utf-8")
    helper_source = source.split("async def get_fast_price", 1)[1].split("# 1. Fetch DB open trades", 1)[0]

    assert "get_cached_price" not in helper_source


def test_price_streamer_does_not_emit_ambiguous_flat_symbol_prices():
    source = (ROOT / "dashboard/backend/app/ws/price_streamer.py").read_text(encoding="utf-8")

    assert "prices[clean_watched]" not in source
    assert "results.append((symbol, price_f))" not in source
    assert "results.append((symbol, price_s))" not in source


def test_alert_engine_skips_ambiguous_scoped_prices():
    from dashboard.backend.app.core.alert_engine import _resolve_unscoped_price

    assert _resolve_unscoped_price({"SPOT:DODOUSDT": 0.1}, "DODOUSDT") == 0.1
    assert _resolve_unscoped_price({"FUTURES:DODOUSDT": 0.2}, "DODOUSDT") == 0.2
    assert _resolve_unscoped_price(
        {"SPOT:DODOUSDT": 0.1, "FUTURES:DODOUSDT": 0.2},
        "DODOUSDT",
    ) is None
