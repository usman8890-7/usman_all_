import random
import numpy as np
from typing import List, Dict, Any

def run_monte_carlo(trades: List[Dict[str, Any]], account_size: float, runs: int = 1000) -> Dict[str, Any]:
    """
    Runs bootstrap trade sequence shuffling on a list of trade objects.
    Vectorized using NumPy for high performance (completes in <2ms).
    """
    if not trades:
        return {}

    pnls = np.array([float(t.get("net_pnl_usd", t.get("pnl_usd", 0.0))) for t in trades], dtype=np.float64)
    num_trades = len(pnls)
    if num_trades == 0:
        return {}

    # Vectorized bootstrapping (sampling with replacement)
    shuffled_pnls = np.random.choice(pnls, size=(runs, num_trades), replace=True)

    # Compute running balances for all runs in parallel
    balances = account_size + np.hstack([np.zeros((runs, 1)), np.cumsum(shuffled_pnls, axis=1)])

    # Compute running peaks
    peaks = np.maximum.accumulate(balances, axis=1)

    # Drawdown values
    dd_usd = peaks - balances
    peaks_safe = np.where(peaks > 0, peaks, np.nan)
    dd_pct = dd_usd / peaks_safe * 100.0
    np.nan_to_num(dd_pct, copy=False, nan=0.0)

    # Max drawdowns and profits per run
    max_dd_usd = np.max(dd_usd, axis=1)
    max_dd_pct = np.max(dd_pct, axis=1)
    profits = balances[:, -1] - account_size

    # Compute percentiles
    p50_dd_usd, p90_dd_usd, p95_dd_usd, p99_dd_usd = np.percentile(max_dd_usd, [50, 90, 95, 99])
    p50_dd_pct, p90_dd_pct, p95_dd_pct, p99_dd_pct = np.percentile(max_dd_pct, [50, 90, 95, 99])
    p50_profit, p90_profit, p95_profit, p99_profit = np.percentile(profits, [50, 90, 95, 99])

    return {
        "drawdown_usd": {
            "p50": round(float(p50_dd_usd), 2),
            "p90": round(float(p90_dd_usd), 2),
            "p95": round(float(p95_dd_usd), 2),
            "p99": round(float(p99_dd_usd), 2),
            "min": round(float(np.min(max_dd_usd)), 2),
            "max": round(float(np.max(max_dd_usd)), 2),
        },
        "drawdown_pct": {
            "p50": round(float(p50_dd_pct), 2),
            "p90": round(float(p90_dd_pct), 2),
            "p95": round(float(p95_dd_pct), 2),
            "p99": round(float(p99_dd_pct), 2),
            "min": round(float(np.min(max_dd_pct)), 2),
            "max": round(float(np.max(max_dd_pct)), 2),
        },
        "net_pnl_usd": {
            "p50": round(float(p50_profit), 2),
            "p90": round(float(p90_profit), 2),
            "p95": round(float(p95_profit), 2),
            "p99": round(float(p99_profit), 2),
            "min": round(float(np.min(profits)), 2),
            "max": round(float(np.max(profits)), 2),
        }
    }
