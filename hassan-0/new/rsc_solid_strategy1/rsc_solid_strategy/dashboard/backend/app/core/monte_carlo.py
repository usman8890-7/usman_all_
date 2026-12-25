import random
import numpy as np
from typing import List, Dict, Any

def run_monte_carlo(trades: List[Dict[str, Any]], account_size: float, runs: int = 1000) -> Dict[str, Any]:
    """
    Runs bootstrap trade sequence shuffling on a list of trade objects.
    Calculates 50th, 90th, 95th, and 99th percentiles for max drawdown (USD/%) and net profits.
    """
    if not trades:
        return {}

    pnls = [float(t.get("net_pnl_usd", t.get("pnl_usd", 0.0))) for t in trades]
    num_trades = len(pnls)
    if num_trades == 0:
        return {}

    shuffled_drawdowns_usd = []
    shuffled_drawdowns_pct = []
    shuffled_profits = []

    for _ in range(runs):
        # Bootstrap trade shuffling (sampling with replacement)
        shuffled_pnls = [random.choice(pnls) for _ in range(num_trades)]

        balance = account_size
        peak = account_size
        max_dd_usd = 0.0
        max_dd_pct = 0.0

        for pnl in shuffled_pnls:
            balance += pnl
            if balance > peak:
                peak = balance
            dd_usd = peak - balance
            dd_pct = (dd_usd / peak * 100.0) if peak > 0 else 0.0
            if dd_usd > max_dd_usd:
                max_dd_usd = dd_usd
            if dd_pct > max_dd_pct:
                max_dd_pct = dd_pct

        shuffled_drawdowns_usd.append(max_dd_usd)
        shuffled_drawdowns_pct.append(max_dd_pct)
        shuffled_profits.append(balance - account_size)

    # Compute percentiles
    p50_dd_usd = np.percentile(shuffled_drawdowns_usd, 50)
    p90_dd_usd = np.percentile(shuffled_drawdowns_usd, 90)
    p95_dd_usd = np.percentile(shuffled_drawdowns_usd, 95)
    p99_dd_usd = np.percentile(shuffled_drawdowns_usd, 99)

    p50_dd_pct = np.percentile(shuffled_drawdowns_pct, 50)
    p90_dd_pct = np.percentile(shuffled_drawdowns_pct, 90)
    p95_dd_pct = np.percentile(shuffled_drawdowns_pct, 95)
    p99_dd_pct = np.percentile(shuffled_drawdowns_pct, 99)

    p50_profit = np.percentile(shuffled_profits, 50)
    p90_profit = np.percentile(shuffled_profits, 90)
    p95_profit = np.percentile(shuffled_profits, 95)
    p99_profit = np.percentile(shuffled_profits, 99)

    return {
        "drawdown_usd": {
            "p50": round(float(p50_dd_usd), 2),
            "p90": round(float(p90_dd_usd), 2),
            "p95": round(float(p95_dd_usd), 2),
            "p99": round(float(p99_dd_usd), 2),
            "min": round(float(min(shuffled_drawdowns_usd)), 2),
            "max": round(float(max(shuffled_drawdowns_usd)), 2),
        },
        "drawdown_pct": {
            "p50": round(float(p50_dd_pct), 2),
            "p90": round(float(p90_dd_pct), 2),
            "p95": round(float(p95_dd_pct), 2),
            "p99": round(float(p99_dd_pct), 2),
            "min": round(float(min(shuffled_drawdowns_pct)), 2),
            "max": round(float(max(shuffled_drawdowns_pct)), 2),
        },
        "net_pnl_usd": {
            "p50": round(float(p50_profit), 2),
            "p90": round(float(p90_profit), 2),
            "p95": round(float(p95_profit), 2),
            "p99": round(float(p99_profit), 2),
            "min": round(float(min(shuffled_profits)), 2),
            "max": round(float(max(shuffled_profits)), 2),
        }
    }
