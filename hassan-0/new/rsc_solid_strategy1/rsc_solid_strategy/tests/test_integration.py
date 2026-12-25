"""Quick import/integration test for dashboard backend + terminal strategies."""
import sys
import os

# Project root first, then backend
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")

sys.path.insert(0, BACKEND)
sys.path.insert(0, ROOT)

print("[1] Testing strategy registry...")
from strategy.registry import get_all_strategies, discover_strategies
discover_strategies()
strats = get_all_strategies()
print(f"    Found strategies: {list(strats.keys())}")
assert "smc_holy_combo" in strats, "smc_holy_combo missing!"
assert "liquidity_sweep_reversal" in strats, "liquidity_sweep_reversal missing!"
assert "mean_reversion" in strats, "mean_reversion missing!"
assert "smc_multi_confirmation" in strats, "smc_multi_confirmation missing!"
print("    All 4 strategies found OK")

print("[2] Testing terminal backtest engine import...")
from backtest.engine import run_backtest
print("    OK")

print("[3] Testing RSCStrategyAdapter import...")
from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter, normalize_strategy_ids
r = normalize_strategy_ids(["1", "2", "3", "4"])
print(f"    normalize(['1','2','3','4']) -> {r}")
assert r == ["smc_holy_combo", "liquidity_sweep_reversal", "mean_reversion", "smc_multi_confirmation"]
print("    OK")

print("[4] Testing BacktestEngine import...")
from app.core.backtest_engine import BacktestEngine
print("    OK")

print("[5] Testing signal direction with small synthetic DataFrame...")
import pandas as pd
import numpy as np

# Build a 200-candle synthetic OHLCV frame
np.random.seed(42)
dates = pd.date_range("2025-01-01", periods=200, freq="1h")
close = 50000 + np.cumsum(np.random.randn(200) * 50)
high  = close + np.abs(np.random.randn(200) * 30)
low   = close - np.abs(np.random.randn(200) * 30)
opens = np.roll(close, 1); opens[0] = close[0]
vol   = np.random.uniform(100, 500, 200)

df = pd.DataFrame({"open": opens, "high": high, "low": low, "close": close, "volume": vol}, index=dates)

adapter = RSCStrategyAdapter(df, strategy_ids=["liquidity_sweep_reversal"])

# Run backtest with direction=both
result = adapter.backtest(account_size=100.0, risk_pct=1.0, direction="both")
trades = result["trades"]
print(f"    Total trades: {len(trades)}")
if trades:
    longs  = [t for t in trades if t["direction"] == "LONG"]
    shorts = [t for t in trades if t["direction"] == "SHORT"]
    print(f"    LONG: {len(longs)}  SHORT: {len(shorts)}")
    # Verify no trade has wrong direction
    for t in trades:
        assert t["direction"] in ("LONG", "SHORT"), f"Bad direction: {t['direction']}"
        assert t["side"] in ("BUY", "SELL"), f"Bad side: {t['side']}"
        assert t["status"] in ("WIN", "LOSS", "OPEN"), f"Bad status: {t['status']}"
    print("    All direction/side/status fields CORRECT")
else:
    print("    No trades generated on synthetic data (normal for SMC-type strategies)")

print()
print("=" * 50)
print("  ALL TESTS PASSED")
print("=" * 50)
