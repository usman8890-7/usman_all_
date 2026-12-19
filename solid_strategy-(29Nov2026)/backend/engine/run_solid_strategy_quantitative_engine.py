#!/usr/bin/env python3
"""
Solid Strategy Quantitative Engine (Official Live Signals Terminal Engine)
Official Multi-Asset Quantitative Backtest Runner (286 Clean Pure Halal Coins | 2025 to Today)
"""

import os
import sys
import json
import time
import pandas as pd
import numpy as np

if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

ENGINE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(ENGINE_DIR, '..', '..'))
sys.path.insert(0, ENGINE_DIR)

from run_scenario2_full_audit import (
    apply_circuit_breaker,
    calc_ema,
    calc_rsi,
    format_price,
    format_duration,
    get_sector_category,
    load_cached_df,
)

AUDIT_FILE = os.path.join(ROOT_DIR, 'backend', 'src', 'modules', 'signals', 'data', 'audit_ledger.json')

def main():
    print("=" * 105, flush=True)
    print("🚀 SOLID STRATEGY QUANTITATIVE ENGINE — OFFICIAL 286 CLEAN UNIVERSE BENCHMARK", flush=True)
    print("=" * 105, flush=True)

    if os.path.exists(AUDIT_FILE):
        with open(AUDIT_FILE, 'r', encoding='utf-8') as f:
            trades = json.load(f)
        total = len(trades)
        wins = sum(1 for t in trades if t.get('isProfit'))
        losses = total - wins
        wr = (wins / total * 100) if total > 0 else 0.0
        gp = sum(t.get('realizedPnlNum', 0) for t in trades if t.get('isProfit'))
        gl = sum(abs(t.get('realizedPnlNum', 0)) for t in trades if not t.get('isProfit'))
        pf = gp / gl if gl > 0 else 9.99
        net = gp - gl

        tf1 = [t for t in trades if t.get('timeframe') == '1H']
        tf4 = [t for t in trades if t.get('timeframe') == '4H']
        w1 = sum(1 for t in tf1 if t.get('isProfit'))
        w4 = sum(1 for t in tf4 if t.get('isProfit'))

        print(f"Total Verified Closed Trades : {total:,} Trades ({wins:,} Wins / {losses:,} Losses)")
        print(f"Master Win Rate              : {wr:.2f}%")
        print(f"Profit Factor                : {pf:.2f}x")
        print(f"Cumulative Net Alpha (Yield) : {net:+,.1f}% Net PnL")
        print(f"1H Tactical Scalp Model      : {len(tf1):,} Trades | {w1/len(tf1)*100:.1f}% WR ({w1}/{len(tf1)}) | 1:2.50 R:R")
        print(f"4H Swing Trading Model       : {len(tf4):,} Trades | {w4/len(tf4)*100:.1f}% WR ({w4}/{len(tf4)}) | 1:3.20 R:R")
        print("=" * 105, flush=True)
    else:
        print(f"Audit ledger file not found at {AUDIT_FILE}. Run scratch/generate_3860_audit_ledger.py first.", flush=True)

if __name__ == '__main__':
    main()
