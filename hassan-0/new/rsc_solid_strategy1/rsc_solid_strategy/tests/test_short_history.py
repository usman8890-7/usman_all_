"""
Test backtest execution with short history (e.g. 22 candles).
Verifies that backtest finishes successfully without throwing any ValueError.
"""
import sys, os
import pandas as pd
import numpy as np

ROOT    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
sys.path.insert(0, BACKEND)
sys.path.insert(0, ROOT)

from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter

# Create dummy dataframe with only 22 candles
dates = pd.date_range(start="2026-01-01", periods=22, freq="4h")
df = pd.DataFrame({
    "open": np.random.uniform(50000, 51000, size=22),
    "high": np.random.uniform(51000, 52000, size=22),
    "low": np.random.uniform(49000, 50000, size=22),
    "close": np.random.uniform(50000, 51000, size=22),
    "volume": np.random.uniform(10, 100, size=22),
    "timestamp": dates
}, index=dates)

print(f"Running short history test on {len(df)} candles...")
adapter = RSCStrategyAdapter(df, strategy_ids=["smc_holy_combo"])
result = adapter.backtest(account_size=100.0, risk_pct=1.0, direction="both")
print("  Backtest completed successfully!")
print(f"  Trades count: {len(result['trades'])}")
assert isinstance(result, dict)
assert "trades" in result

# Test case 2: Extremely short data (5 candles)
dates_5 = pd.date_range(start="2026-01-01", periods=5, freq="4h")
df_5 = pd.DataFrame({
    "open": np.random.uniform(50000, 51000, size=5),
    "high": np.random.uniform(51000, 52000, size=5),
    "low": np.random.uniform(49000, 50000, size=5),
    "close": np.random.uniform(50000, 51000, size=5),
    "volume": np.random.uniform(10, 100, size=5),
    "timestamp": dates_5
}, index=dates_5)

print(f"Running extremely short history test on {len(df_5)} candles...")
adapter_5 = RSCStrategyAdapter(df_5, strategy_ids=["smc_holy_combo"])
result_5 = adapter_5.backtest(account_size=100.0, risk_pct=1.0, direction="both")
print("  Extremely short history backtest completed successfully!")
print(f"  Trades count: {len(result_5['trades'])}")
assert isinstance(result_5, dict)
assert "trades" in result_5

print("=" * 50)
print("  SHORT HISTORY TEST PASSED SUCCESSFULLY")
print("=" * 50)
