import pandas as pd
from backtest.engine import run_backtest
from strategy.registry import get_strategy

class MockSignalStrategy:
    name = "mock_signals"
    
    def __init__(self, signals):
        self.signals = signals  # dict of index -> (entry, sl, tp)

    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        if i in self.signals:
            entry, sl, tp = self.signals[i]
            size = risk_amount / abs(entry - sl)
            return entry, sl, tp, size
        return None

def test_daily_trade_limit_retains_pending_orders():
    # 200 candles on the same day (to satisfy start_idx = 150)
    # Set low = 8.5 to make sure sl = 8.0 is not touched in the entry candle
    df = pd.DataFrame({
        "open": [10.0] * 200,
        "high": [12.0] * 200,
        "low": [8.5] * 200,
        "close": [10.0] * 200,
        "timestamp": pd.date_range(start="2026-01-01 00:00:00", periods=200, freq="15min")
    })
    
    # 2 signals generated at index 160 and index 161
    signals = {
        160: (9.0, 8.0, 15.0),
        161: (9.5, 8.1, 15.0), # change sl to avoid duplicate setup_id
    }
    
    # Run backtest with max_trades_per_day = 1
    trades, _ = run_backtest(
        df,
        balance=100.0,
        strategies=[MockSignalStrategy(signals)],
        risk_pct=1.0,
        max_trades_per_day=1,
        allow_symbol_overlap=True,
    )
    
    # Since max_trades_per_day = 1, only 1 trade should fill on 2026-01-01
    assert len(trades) == 1
    # Verify that the trade filled is the first one
    assert trades[0].entry == 9.0

def test_max_concurrent_limit_enforced_on_pending_orders():
    # 200 candles
    df = pd.DataFrame({
        "open": [10.0] * 200,
        "high": [12.0] * 200,
        "low": [8.5] * 200,
        "close": [10.0] * 200,
        "timestamp": pd.date_range(start="2026-01-01 00:00:00", periods=200, freq="15min")
    })
    
    # 2 signals at index 160 and 161, both would enter and stay open (no SL/TP hits in these candles)
    signals = {
        160: (9.0, 5.0, 20.0),
        161: (9.5, 5.1, 20.0), # change sl to avoid duplicate setup_id
    }
    
    # Run backtest with max_concurrent = 1
    trades, _ = run_backtest(
        df,
        balance=100.0,
        strategies=[MockSignalStrategy(signals)],
        risk_pct=1.0,
        max_concurrent=1,
        allow_symbol_overlap=True,
    )
    
    # Only 1 trade should be opened because max_concurrent is 1
    assert len(trades) == 1
    assert trades[0].entry == 9.0

def test_monthly_loss_limit_by_type():
    # Candle series
    df = pd.DataFrame({
        "open": [10.0] * 200,
        "high": [12.0] * 200,
        "low": [8.5] * 200,
        "close": [10.0] * 200,
        "timestamp": pd.date_range(start="2026-01-01 00:00:00", periods=200, freq="15min")
    })
    # Induce massive loss at index 162
    df.loc[162, "close"] = 4.0
    df.loc[162, "low"] = 3.0
    
    # Trade 1 enters at idx 160, exits in loss at idx 162 (entry=9.0, sl=7.0, tp=15.0) -> loses $22.22
    # Trade 2 attempts to enter at idx 170 (entry=9.1, sl=7.1, tp=15.0)
    signals = {
        160: (9.0, 7.0, 15.0),
        170: (9.1, 7.1, 15.0), # change entry/sl to avoid duplicate setup_id
    }
    
    # Case A: is_multi_coin=True, loss_limit_type="combined"
    # Individual coin run should NOT apply the limit (left to portfolio builder)
    trades_combined, _ = run_backtest(
        df,
        balance=100.0,
        strategies=[MockSignalStrategy(signals)],
        risk_pct=10.0, # large risk percentage to hit limit (loses ~$10 on $100)
        loss_limit_pct=5.0, # 5% limit
        loss_limit_type="combined",
        is_multi_coin=True,
        allow_symbol_overlap=True,
    )
    # Both trades should be allowed because individual check is skipped
    assert len(trades_combined) == 2
    
    # Case B: is_multi_coin=True, loss_limit_type="individual"
    # Individual coin run SHOULD apply the limit and halt
    trades_individual, _ = run_backtest(
        df,
        balance=100.0,
        strategies=[MockSignalStrategy(signals)],
        risk_pct=10.0,
        loss_limit_pct=5.0,
        loss_limit_type="individual",
        is_multi_coin=True,
        allow_symbol_overlap=True,
    )
    # Second trade is blocked because the loss limit is hit
    assert len(trades_individual) == 1
