import sys
from pathlib import Path

# Add src to path
current_dir = Path(__file__).resolve().parent
src_dir = current_dir / "src"
sys.path.insert(0, str(src_dir))

import pandas as pd
import numpy as np
from datetime import datetime

from reversal_engine.strategy import ReversalStrategy
from reversal_engine.backtest import Backtester

def run_production_backtest():
    # 1. Load Data
    data_path = Path(r"c:\Users\Hassan Ali\Desktop\solid_strategy\backend\engine\data\cache\binance\spot\1h\BTCUSDT.pkl")
    df = pd.read_pickle(data_path)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df = df.sort_values('timestamp').reset_index(drop=True)
    
    # Filter 2026 Year-to-Date (Jan 01 - Aug 31)
    df_2026 = df[(df['timestamp'] >= '2026-01-01') & (df['timestamp'] <= '2026-08-31 23:59:59')].reset_index(drop=True)
    
    # 2. Initialize Real Production Engine
    strat = ReversalStrategy()
    bt = Backtester(strat, conservative_same_bar=True, sl_lockout_bars=0)
    
    # 3. Execute Backtest
    trades = bt.run(df_2026, 'BTCUSDT', '1h')
    
    # 4. Process Trade Records
    capital = 1000.0  # $1,000 initial balance
    risk_pct = 0.02   # 2% risk per trade
    
    trade_records = []
    equity_curve = [capital]
    peak_equity = capital
    max_drawdown_pct = 0.0
    
    for idx, t in enumerate(trades, 1):
        sig = t.signal
        entry_ts = df_2026.timestamp.iloc[sig.signal_index]
        exit_ts = df_2026.timestamp.iloc[t.exit_index] if t.exit_index else "OPEN"
        
        sl_pct = (sig.entry - sig.stop_loss) / sig.entry * 100
        
        # Risk amount and PnL calculation
        risk_amount = capital * risk_pct
        pnl = risk_amount * t.r_multiple
        capital += pnl
        equity_curve.append(capital)
        
        if capital > peak_equity:
            peak_equity = capital
        dd = (peak_equity - capital) / peak_equity * 100
        if dd > max_drawdown_pct:
            max_drawdown_pct = dd
            
        month_str = str(entry_ts)[:7]
        
        trade_records.append({
            'num': idx,
            'month': month_str,
            'entry_time': str(entry_ts)[:16],
            'entry_price': sig.entry,
            'stop_loss': sig.stop_loss,
            'sl_pct': sl_pct,
            'take_profit': sig.take_profit,
            'exit_time': str(exit_ts)[:16],
            'reason': t.reason,
            'status': 'WIN (TP)' if t.r_multiple > 0 else 'LOSS (SL)',
            'r_multiple': t.r_multiple,
            'cond_id': sig.condition_id,
            'pnl': pnl,
            'balance': capital
        })
        
    # 5. Overall Metrics
    total_trades = len(trade_records)
    wins = [r for r in trade_records if r['r_multiple'] > 0]
    losses = [r for r in trade_records if r['r_multiple'] <= 0]
    win_rate = (len(wins) / total_trades * 100) if total_trades > 0 else 0.0
    net_r = sum(r['r_multiple'] for r in trade_records)
    gross_win_r = sum(r['r_multiple'] for r in wins)
    gross_loss_r = abs(sum(r['r_multiple'] for r in losses))
    profit_factor = (gross_win_r / gross_loss_r) if gross_loss_r > 0 else 999.0
    total_return_pct = (capital - 1000.0) / 1000.0 * 100
    
    # 6. Monthly Breakdown
    monthly_data = {}
    for r in trade_records:
        m = r['month']
        if m not in monthly_data:
            monthly_data[m] = []
        monthly_data[m].append(r)
        
    return {
        'total_trades': total_trades,
        'wins': len(wins),
        'losses': len(losses),
        'win_rate': win_rate,
        'net_r': net_r,
        'profit_factor': profit_factor,
        'final_balance': capital,
        'total_return_pct': total_return_pct,
        'max_drawdown_pct': max_drawdown_pct,
        'trade_records': trade_records,
        'monthly_data': monthly_data
    }

if __name__ == '__main__':
    results = run_production_backtest()
    print("=== CRYPTO REVERSAL ENGINE OFFICIAL 2026 RESULTS ===")
    print(f"Total Trades: {results['total_trades']}")
    print(f"Wins: {results['wins']} | Losses: {results['losses']} | Win Rate: {results['win_rate']:.1f}%")
    print(f"Net Gain: {results['net_r']:+.2f} R | Profit Factor: {results['profit_factor']:.2f}")
    print(f"Compounded Capital: $1,000 -> ${results['final_balance']:,.2f} (+{results['total_return_pct']:.2f}%)")
    print(f"Max Drawdown: {results['max_drawdown_pct']:.2f}%")
    
    print("\n" + "="*80)
    print("DETAILED MONTH-BY-MONTH TRADE BREAKDOWN")
    print("="*80)
    for m, m_trades in sorted(results['monthly_data'].items()):
        m_wins = len([t for t in m_trades if t['r_multiple'] > 0])
        m_losses = len([t for t in m_trades if t['r_multiple'] <= 0])
        m_net_r = sum(t['r_multiple'] for t in m_trades)
        m_wr = m_wins / len(m_trades) * 100
        print(f"\n>>> Month: {m} | Trades: {len(m_trades)} | Wins: {m_wins} | Losses: {m_losses} | Win Rate: {m_wr:.1f}% | Net Gain: {m_net_r:+.2f} R")
        print("-" * 115)
        print(f"{'#':<3} | {'Entry Time':<16} | {'Entry ($)':<10} | {'SL ($)':<10} | {'SL %':<6} | {'TP ($)':<10} | {'Exit Time':<16} | {'Result':<9} | {'R':<6} | {'Cond':<6} | {'Balance ($)':<10}")
        print("-" * 115)
        for t in m_trades:
            print(f"#{t['num']:02d} | {t['entry_time']:<16} | {t['entry_price']:<10.1f} | {t['stop_loss']:<10.1f} | {t['sl_pct']:<5.2f}% | {t['take_profit']:<10.1f} | {t['exit_time']:<16} | {t['status']:<9} | {t['r_multiple']:+5.2f}R | {t['cond_id']:<6} | ${t['balance']:<9.2f}")

