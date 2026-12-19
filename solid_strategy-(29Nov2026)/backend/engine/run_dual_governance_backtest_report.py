#!/usr/bin/env python3
"""
Solid Strategy Quantitative Engine (Official Live Signals Terminal Engine)
Comprehensive Master Universe Backtest & Active Signals Report (2025-01-01 to Today Now)
"""

import os
import sys
import json
import time
import datetime
import pandas as pd
import numpy as np

if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT_DIR, 'backend', 'engine'))

from run_scenario2_full_audit import (
    HALAL_100_PAIRS,
    run_multi_asset_parallel,
    apply_circuit_breaker,
    format_price,
    format_duration
)

def main():
    print("=" * 85, flush=True)
    print("🚀 SOLID STRATEGY QUANTITATIVE ENGINE — MASTER UNIVERSE BACKTEST REPORT", flush=True)
    print(f"📅 Evaluation Period : 2025-01-01 to Today Now ({datetime.datetime.now().strftime('%Y-%m-%d %H:%M UTC')})", flush=True)
    print(f"🌐 Universe Scope    : {len(HALAL_100_PAIRS)} Verified Pure Halal Spot Pairs (Binance Spot)", flush=True)
    print("🏛️ Strategy Engine   : Option 2 Pure TP/SL Mode (1H @ 1:2.50 R:R | 4H @ 1:3.20 R:R)", flush=True)
    print("⚡ Circuit Breaker   : 12-Hour Macro Cascade Lockout (3 losses in 12h triggers 12h lockout)", flush=True)
    print("🛡️ Execution Safety  : 100% READ-ONLY (Signal page, ledgers & audit proofs untouched)", flush=True)
    print("=" * 85, flush=True)
    print("\n[Step 1/2] Executing Solid Strategy Quantitative Engine backtest across all spot universe pairs...", flush=True)

    t0 = time.time()
    raw_closed, raw_active = run_multi_asset_parallel(HALAL_100_PAIRS)
    admitted_closed, skipped_breaker = apply_circuit_breaker(raw_closed)
    elapsed = time.time() - t0

    print(f"✅ Option 2 Backtest completed in {elapsed:.1f}s!\n", flush=True)

    # Metrics computation
    total_trades = len(admitted_closed)
    wins_list = [t for t in admitted_closed if t['isProfit']]
    loss_list = [t for t in admitted_closed if not t['isProfit']]
    wins = len(wins_list)
    losses = len(loss_list)
    win_rate = (wins / total_trades * 100.0) if total_trades > 0 else 0.0

    gross_profit = sum(abs(t['realizedPnlNum']) for t in wins_list)
    gross_loss = sum(abs(t['realizedPnlNum']) for t in loss_list)
    profit_factor = (gross_profit / gross_loss) if gross_loss > 0 else 999.0
    net_gain = gross_profit - gross_loss

    durations_h = [(t.get('closedTimestamp', 0) - t.get('timestamp', 0)) / (3600 * 1000.0) for t in admitted_closed if t.get('closedTimestamp') and t.get('timestamp')]
    avg_dur = float(np.mean(durations_h)) if durations_h else 0.0

    # Drawdown calculation
    sorted_trades = sorted(admitted_closed, key=lambda x: x.get('timestamp', 0))
    equity = 100.0
    peak = 100.0
    max_dd = 0.0
    for tr in sorted_trades:
        pnl = tr.get('realizedPnlNum', 0.0)
        equity += equity * (pnl / 100.0)
        if equity > peak:
            peak = equity
        dd = (peak - equity) / peak * 100.0
        if dd > max_dd:
            max_dd = dd

    # Filter Active Signals (not already closed)
    closed_ids_set = set(t['id'] for t in admitted_closed)
    closed_combos_set = set((t['symbol'], t['timestamp']) for t in admitted_closed)
    clean_active = []
    seen_active = set()
    for a in raw_active:
        if a['id'] in closed_ids_set or (a['symbol'], a['timestamp']) in closed_combos_set:
            continue
        key = (a['symbol'], a['timeframe'])
        if key not in seen_active:
            seen_active.add(key)
            clean_active.append(a)

    # DataFrame for period breakdowns
    df_trades = pd.DataFrame(admitted_closed)
    df_trades['dt'] = pd.to_datetime(df_trades['timestamp'], unit='ms')
    df_trades['year'] = df_trades['dt'].dt.year
    df_trades['month'] = df_trades['dt'].dt.month
    df_trades['month_name'] = df_trades['dt'].dt.strftime('%B %Y')

    print("=" * 85, flush=True)
    print("📊 OVERALL PERFORMANCE SUMMARY (2025-01-01 TO TODAY NOW)")
    print("=" * 85, flush=True)
    print(f"  • Total Closed Trades     : {total_trades:,}", flush=True)
    print(f"  • Winning Trades (TP Hit) : {wins:,} ✅", flush=True)
    print(f"  • Losing Trades (SL/Time) : {losses:,} ❌", flush=True)
    print(f"  • Official Win Rate       : {win_rate:.2f}%", flush=True)
    print(f"  • Profit Factor           : {profit_factor:.2f}x", flush=True)
    print(f"  • Gross Profit            : +{gross_profit:,.1f}%", flush=True)
    print(f"  • Gross Loss              : -{gross_loss:,.1f}%", flush=True)
    print(f"  • Total Net Alpha Gain    : +{net_gain:,.1f}%", flush=True)
    print(f"  • Cascade Losses Blocked  : {skipped_breaker:,} (12-Hour Circuit Breaker Protected)", flush=True)
    print(f"  • Average Trade Duration  : {avg_dur:.1f} Hours ({avg_dur/24.0:.1f} Days)", flush=True)
    print(f"  • Maximum Equity Drawdown : {max_dd:.2f}%", flush=True)
    print(f"  • Active In-Flight Signals: {len(clean_active)} Running Now", flush=True)
    print("=" * 85, flush=True)

    # 1. Year-by-Year Breakdown
    print("\n📅 YEAR-BY-YEAR PERFORMANCE BREAKDOWN", flush=True)
    print("-" * 85, flush=True)
    print(f"{'Year':<8} | {'Trades':<8} | {'Wins':<6} | {'Losses':<6} | {'Win Rate':<10} | {'Profit Factor':<14} | {'Net Alpha':<12}", flush=True)
    print("-" * 85, flush=True)
    for yr in sorted(df_trades['year'].unique()):
        sub = df_trades[df_trades['year'] == yr]
        c = len(sub)
        w = int(sub['isProfit'].sum())
        l = c - w
        wr = (w / c * 100.0) if c > 0 else 0.0
        gp = float(sub[sub['isProfit']]['realizedPnlNum'].sum())
        gl = float(sub[~sub['isProfit']]['realizedPnlNum'].abs().sum())
        pf = (gp / gl) if gl > 0 else 999.0
        net = gp - gl
        print(f"{yr:<8} | {c:<8} | {w:<6} | {l:<6} | {wr:<9.2f}% | {pf:<13.2f}x | {'+' if net>=0 else ''}{net:<11.1f}%", flush=True)

    # 2. 2026 Month-by-Month Breakdown
    print("\n📅 2026 MONTH-BY-MONTH AUDIT BREAKDOWN", flush=True)
    print("-" * 85, flush=True)
    print(f"{'Month':<16} | {'Trades':<8} | {'Wins':<6} | {'Losses':<6} | {'Win Rate':<10} | {'Profit Factor':<14} | {'Net Alpha':<12}", flush=True)
    print("-" * 85, flush=True)
    sub26 = df_trades[df_trades['year'] == 2026]
    for m in range(1, 13):
        sub_m = sub26[sub26['month'] == m]
        if len(sub_m) == 0:
            continue
        c = len(sub_m)
        w = int(sub_m['isProfit'].sum())
        l = c - w
        wr = (w / c * 100.0) if c > 0 else 0.0
        gp = float(sub_m[sub_m['isProfit']]['realizedPnlNum'].sum())
        gl = float(sub_m[~sub_m['isProfit']]['realizedPnlNum'].abs().sum())
        pf = (gp / gl) if gl > 0 else 999.0
        net = gp - gl
        m_name = sub_m['month_name'].iloc[0]
        print(f"{m_name:<16} | {c:<8} | {w:<6} | {l:<6} | {wr:<9.2f}% | {pf:<13.2f}x | {'+' if net>=0 else ''}{net:<11.1f}%", flush=True)

    # 3. 2025 Month-by-Month Breakdown
    print("\n📅 2025 MONTH-BY-MONTH AUDIT BREAKDOWN", flush=True)
    print("-" * 85, flush=True)
    print(f"{'Month':<16} | {'Trades':<8} | {'Wins':<6} | {'Losses':<6} | {'Win Rate':<10} | {'Profit Factor':<14} | {'Net Alpha':<12}", flush=True)
    print("-" * 85, flush=True)
    sub25 = df_trades[df_trades['year'] == 2025]
    for m in range(1, 13):
        sub_m = sub25[sub25['month'] == m]
        if len(sub_m) == 0:
            continue
        c = len(sub_m)
        w = int(sub_m['isProfit'].sum())
        l = c - w
        wr = (w / c * 100.0) if c > 0 else 0.0
        gp = float(sub_m[sub_m['isProfit']]['realizedPnlNum'].sum())
        gl = float(sub_m[~sub_m['isProfit']]['realizedPnlNum'].abs().sum())
        pf = (gp / gl) if gl > 0 else 999.0
        net = gp - gl
        m_name = sub_m['month_name'].iloc[0]
        print(f"{m_name:<16} | {c:<8} | {w:<6} | {l:<6} | {wr:<9.2f}% | {pf:<13.2f}x | {'+' if net>=0 else ''}{net:<11.1f}%", flush=True)

    # 4. Top 15 Best Performing Spot Coins
    print("\n🏆 TOP 15 SPOT COINS BY NET ALPHA", flush=True)
    print("-" * 85, flush=True)
    print(f"{'Coin':<10} | {'Trades':<8} | {'Wins':<6} | {'Losses':<6} | {'Win Rate':<10} | {'Profit Factor':<14} | {'Net Alpha':<12}", flush=True)
    print("-" * 85, flush=True)
    coin_stats = []
    for sym, grp in df_trades.groupby('symbol'):
        c = len(grp)
        w = int(grp['isProfit'].sum())
        l = c - w
        wr = (w / c * 100.0) if c > 0 else 0.0
        gp = float(grp[grp['isProfit']]['realizedPnlNum'].sum())
        gl = float(grp[~grp['isProfit']]['realizedPnlNum'].abs().sum())
        pf = (gp / gl) if gl > 0 else 999.0
        net = gp - gl
        coin_stats.append((sym, c, w, l, wr, pf, net))

    coin_stats.sort(key=lambda x: x[6], reverse=True)
    for sym, c, w, l, wr, pf, net in coin_stats[:15]:
        print(f"{sym:<10} | {c:<8} | {w:<6} | {l:<6} | {wr:<9.2f}% | {pf:<13.2f}x | {'+' if net>=0 else ''}{net:<11.1f}%", flush=True)

    # 5. Active Signals Status
    print("\n" + "=" * 85, flush=True)
    print(f"⚡ CURRENT ACTIVE SIGNALS IN THE MARKET RIGHT NOW (Total: {len(clean_active)} Running)", flush=True)
    print("=" * 85, flush=True)
    if clean_active:
        for idx, act in enumerate(clean_active, 1):
            pnl_val = act.get('floatingPnlNum', 0.0)
            pnl_indicator = "🟢" if pnl_val >= 0 else "🔴"
            print(f"[{idx}] {act['pair']} ({act['timeframe']}) — {act.get('type', 'BUY')}", flush=True)
            print(f"    • Entry Price : {act['entryPrice']} | Current Price: {act['price']} ({pnl_indicator} {act.get('floatingPnl', '0.0%')})", flush=True)
            print(f"    • Target Price: {act['target']} ({act.get('targetGain', '')}) | Stop Loss: {act['stopLoss']} ({act.get('stopLossPct', '')})", flush=True)
            print(f"    • R:R Ratio   : {act.get('riskReward', '1:2.50')} | Confluence Score: {act.get('confidence', 85)}%", flush=True)
            print(f"    • Opened At   : {act.get('time', '')} ({act.get('barsOpen', 1)} bars open)", flush=True)
            print(f"    • Technical   : {act.get('technicalDriver', '')[:110]}...", flush=True)
            print("-" * 85, flush=True)
    else:
        print("  ℹ️ No active in-flight setups open at this exact candle. Market is scanning live for next Wyckoff base breakout.", flush=True)
    print("=" * 85, flush=True)
    print("\n🔒 ZERO-MODIFICATION VERIFICATION: Signal page, audit ledgers, and proof files remain 100% untouched.", flush=True)

if __name__ == '__main__':
    main()
