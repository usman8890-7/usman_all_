from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def test_dashboard_position_pnl_uses_market_scoped_live_price_only():
    source = (ROOT / "dashboard/frontend/app/dashboard/page.tsx").read_text(encoding="utf-8")

    assert "prices[`${mt.toUpperCase()}:${pair}`]" in source
    assert "prices[pair]" not in source


def test_open_positions_tracker_uses_market_scoped_live_price_only():
    source = (
        ROOT / "dashboard/frontend/components/dashboard/OpenPositionsTracker.tsx"
    ).read_text(encoding="utf-8")

    assert source.count("prices[`${marketType.toUpperCase()}:${pairClean}`]") >= 2
    assert "prices[pos.pair.toUpperCase()]" not in source
    assert "prices[pairClean]" not in source


def test_coin_timeframe_matrix_uses_market_scoped_price_only():
    source = (
        ROOT / "dashboard/frontend/components/dashboard/CoinTimeframeMatrix.tsx"
    ).read_text(encoding="utf-8")

    assert "prices[`${mt.toUpperCase()}:${pairClean}`]" in source
    assert "prices[pc.symbol]" not in source
    assert "prices[pairClean]" not in source
