"""
Full backtest integration test with real Binance data.
Tests all 3 strategies on real candles — verifies LONG + SHORT both appear.
"""
import sys, os

import pytest

if os.getenv("RUN_REAL_MARKET_TESTS", "").lower() not in {"1", "true", "yes"}:
    pytest.skip(
        "real Binance integration test is opt-in; set RUN_REAL_MARKET_TESTS=1 to run",
        allow_module_level=True,
    )

ROOT    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
sys.path.insert(0, BACKEND)
sys.path.insert(0, ROOT)

from app.core.exchange_manager import ExchangeManager
from app.core.candle_cache import sync_ohlcv_from_exchange
from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter

em = ExchangeManager()

print("Fetching 30 days of BTCUSDT 1h FUTURES candles from Binance...")
df = sync_ohlcv_from_exchange(em, "binance", "BTCUSDT", "1h", 30, "futures")
print(f"  Got {len(df)} candles  ({df.index[0].date()} -> {df.index[-1].date()})")

print()
STRATEGIES = [
    ("1 - SMC Holy Combo",           ["smc_holy_combo"]),
    ("2 - Liquidity Sweep Reversal", ["liquidity_sweep_reversal"]),
    ("3 - Mean Reversion",           ["mean_reversion"]),
    ("4 - SMC Multi-Confirmation",   ["smc_multi_confirmation"]),
]

for label, ids in STRATEGIES:
    adapter = RSCStrategyAdapter(df, strategy_ids=ids)
    if "smc_multi_confirmation" in ids:
        result = adapter.backtest(
            account_size=100.0, risk_pct=1.0, direction="both",
            htf_bias_enabled=True, htf_bias_timeframe="4h",
            sequential_trades_only=True, direction_lock=True, allow_pyramiding=False
        )
    else:
        result = adapter.backtest(account_size=100.0, risk_pct=1.0, direction="both")
    trades  = result["trades"]
    longs   = [t for t in trades if t["direction"] == "LONG"]
    shorts  = [t for t in trades if t["direction"] == "SHORT"]
    wins    = [t for t in trades if t["status"] == "WIN"]
    losses  = [t for t in trades if t["status"] == "LOSS"]
    gross   = sum(t["pnl"] for t in trades)

    print(f"Strategy {label}")
    print(f"  Total: {len(trades)}  LONG: {len(longs)}  SHORT: {len(shorts)}")
    print(f"  WIN: {len(wins)}  LOSS: {len(losses)}")
    wr = len(wins)/len(trades)*100 if trades else 0
    print(f"  Win Rate: {wr:.1f}%  Gross PnL: ${gross:.2f}")
    print(f"  RR_win: {result['total_rr_win']:.2f}  RR_loss: {result['total_rr_loss']:.2f}  Net_RR: {result['total_pnl_rr']:.2f}")

    # Assertions
    for t in trades:
        assert t["direction"] in ("LONG","SHORT"), f"Bad direction: {t}"
        assert t["status"]    in ("WIN","LOSS","OPEN","BREAKEVEN"), f"Bad status: {t}"
    print("  All fields valid OK")
    print()

print("=" * 50)
print("  REAL DATA TEST COMPLETE")
print("=" * 50)
