import sys
from pathlib import Path
current_dir = Path(__file__).resolve().parent
src_dir = current_dir / "src"
sys.path.insert(0, str(src_dir))
sys.path.insert(0, str(current_dir))

from run_official_backtest import run_production_backtest

res = run_production_backtest()

print("=" * 85)
print("=== CRYPTO REVERSAL ENGINE OFFICIAL 2026 RESULTS ===")
print("=" * 85)
print(f"Total Trades: {res['total_trades']}")
print(f"Wins: {res['wins']} | Losses: {res['losses']} | Win Rate: {res['win_rate']:.1f}%")
print(f"Net Gain: {res['net_r']:+.2f} R | Profit Factor: {res['profit_factor']:.2f}")
print(f"Compounded Capital: $1,000 -> ${res['final_balance']:,.2f} (+{res['total_return_pct']:.2f}%)")
print(f"Max Drawdown: {res['max_drawdown_pct']:.2f}%\n")

for m, m_trades in sorted(res['monthly_data'].items()):
    m_wins = len([t for t in m_trades if t['r_multiple'] > 0])
    m_losses = len([t for t in m_trades if t['r_multiple'] <= 0])
    m_net_r = sum(t['r_multiple'] for t in m_trades)
    m_wr = m_wins / len(m_trades) * 100
    print("=" * 115)
    print(f">>> MONTH: {m} | Trades: {len(m_trades)} | Wins: {m_wins} | Losses: {m_losses} | Win Rate: {m_wr:.1f}% | Net Gain: {m_net_r:+.2f} R")
    print("-" * 115)
    print(f"{'#':<3} | {'Entry Time':<16} | {'Entry ($)':<10} | {'SL ($)':<10} | {'SL %':<6} | {'TP ($)':<10} | {'Exit Time':<16} | {'Result':<9} | {'R':<6} | {'Cond':<6} | {'Balance ($)':<10}")
    print("-" * 115)
    for t in m_trades:
        print(f"#{t['num']:02d} | {t['entry_time']:<16} | {t['entry_price']:<10.1f} | {t['stop_loss']:<10.1f} | {t['sl_pct']:<5.2f}% | {t['take_profit']:<10.1f} | {t['exit_time']:<16} | {t['status']:<9} | {t['r_multiple']:+5.2f}R | {t['cond_id']:<6} | ${t['balance']:<9.2f}")
