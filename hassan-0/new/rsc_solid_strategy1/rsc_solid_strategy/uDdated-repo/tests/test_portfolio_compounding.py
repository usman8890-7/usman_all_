import sys
from pathlib import Path

# Add dashboard/backend to path
backend_path = str(Path(__file__).resolve().parents[1] / "dashboard" / "backend")
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from app.core.backtest_engine import BacktestEngine
from app.database.schemas import BacktestRequest, BacktestResponse, BacktestTradeResult, PairBacktestResult

def test_portfolio_compounding_calculation():
    # 1. Create a dummy request with compounding enabled
    req = BacktestRequest(
        symbol="BTCUSDT",
        symbols=["BTCUSDT", "ETHUSDT"],
        timeframe="1h",
        days=30,
        date_from="2025-01-01",
        date_to="2025-02-15",
        account_size=200.0,
        risk_pct=1.0,
        reward_ratio=3.0,
        compounding_enabled=True,
        compounding_frequency="monthly",
        compounding_reinvest_pct=100.0,
        allocation_mode="shared",
    )

    # 2. Create dummy trade results
    # Coin 1 makes profit in Month 1 (period 0)
    t1 = BacktestTradeResult(
        entry_date="2025-01-05 10:00:00",
        exit_date="2025-01-15 12:00:00",
        symbol="BTCUSDT",
        side="BUY",
        direction="LONG",
        entry_price=100.0,
        exit_price=103.0,
        stop_loss=99.0,
        take_profit=103.0,
        quantity=1.0,
        pnl_usd=3.0,
        fee_paid=0.0,
        net_pnl_usd=3.0,
        actual_rr=3.0,
        status="WIN",
        exit_reason="TP",
        setup_type="BTCUSDT",
    )

    # Coin 2 enters in Month 2 (period 1)
    t2 = BacktestTradeResult(
        entry_date="2025-02-05 10:00:00",
        exit_date="2025-02-15 12:00:00",
        symbol="ETHUSDT",
        side="BUY",
        direction="LONG",
        entry_price=10.0,
        exit_price=13.0,
        stop_loss=9.0,
        take_profit=13.0,
        quantity=1.0,
        pnl_usd=3.0,
        fee_paid=0.0,
        net_pnl_usd=3.0,
        actual_rr=3.0,
        status="WIN",
        exit_reason="TP",
        setup_type="ETHUSDT",
    )

    # Common fields helper
    def make_dummy_response(symbol, trades):
        return BacktestResponse(
            symbol=symbol, timeframe="1h", direction="both",
            date_from="2025-01-01", date_to="2025-02-15",
            account_size=100.0, risk_pct=1.0, reward_ratio=3.0,
            trades=trades, daily_breakdown=[],
            total_trades=0, winning_trades=0, losing_trades=0, long_trades=0, short_trades=0,
            win_rate=0.0, profit_factor=0.0, total_rr_win=0.0, total_rr_loss=0.0,
            net_pnl_rr=0.0, gross_pnl_usd=0.0, total_fees_usd=0.0, net_pnl_usd=0.0,
            largest_win_usd=0.0, largest_loss_usd=0.0, avg_win_usd=0.0, avg_loss_usd=0.0,
            max_drawdown_usd=0.0, max_drawdown_pct=0.0,
        )

    # 3. Build Pair results
    pair1 = PairBacktestResult(
        symbol="BTCUSDT",
        result=make_dummy_response("BTCUSDT", [t1])
    )

    pair2 = PairBacktestResult(
        symbol="ETHUSDT",
        result=make_dummy_response("ETHUSDT", [t2])
    )

    # Initialize Engine
    engine = BacktestEngine(None)
    combined = engine._build_combined([pair1, pair2], ["BTCUSDT", "ETHUSDT"], req)

    # Assertions
    # Jan trade should be unscaled (scale = 1.0)
    assert combined.trades[0].quantity == 1.0
    assert combined.trades[0].net_pnl_usd == 3.0

    # Feb trade should be scaled by 1.015
    assert combined.trades[1].quantity == 1.015
    assert combined.trades[1].net_pnl_usd == 3.045  # 3.0 * 1.015
    
    # Combined net pnl should be 3.0 + 3.045 = 6.045
    assert combined.net_pnl_usd == 6.045
    
    # Verify that individual pair results were also updated (recomputed)
    assert pair2.result.trades[0].quantity == 1.015
    assert pair2.result.trades[0].net_pnl_usd == 3.045
    assert pair2.result.net_pnl_usd == 3.045
