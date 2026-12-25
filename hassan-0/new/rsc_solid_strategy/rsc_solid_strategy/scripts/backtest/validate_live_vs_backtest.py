"""
Live Trade vs Backtest Validation
==================================
Reads ALL open + history trades from vps_trades_dump.json,
identifies unique (symbol, timeframe) pairs, and runs the backtest
engine on the same pairs using the same strategies.

Then compares the backtest signals with what the live bots generated.
"""
import sys
import json
from pathlib import Path
from datetime import datetime, timezone, timedelta

sys.path.insert(0, str(Path(__file__).parent.resolve()))

from data.loader import load_csv
from backtest.engine import run_backtest
from strategy.registry import get_all_strategies
from config.settings import ACCOUNT_BALANCE

RAW_DIR = Path("data/raw")
TRADES_FILE = Path("data/vps_trades_dump.json")

SEP = "=" * 110
SUB = "-" * 110


def load_live_trades():
    with open(TRADES_FILE) as f:
        all_trades = json.load(f)
    demo_trades = [t for t in all_trades if t.get("mode") in ("paper", "testnet")]
    groups: dict = {}
    for t in demo_trades:
        key = (t["symbol"], t["timeframe"])
        groups.setdefault(key, []).append(t)
    return demo_trades, groups


def run_backtest_for(symbol, timeframe, strategies, opened_at=None):
    filename = f"{symbol}_{timeframe}_backtest.csv"
    file_path = RAW_DIR / filename
    if not file_path.exists():
        return None, f"No CSV file: {filename}"
    df = load_csv(file_path)
    if len(df) < 15:
        return None, f"Not enough candles ({len(df)})"
    start_date = None
    if opened_at:
        try:
            import pandas as pd
            start_date = (pd.to_datetime(opened_at) - timedelta(days=1)).strftime("%Y-%m-%d %H:%M:%S")
        except Exception:
            pass
    trades, equity = run_backtest(df, ACCOUNT_BALANCE, pair=symbol, strategies=strategies, start_date=start_date)
    return trades, equity


def summarize_live(live_list):
    open_t = [t for t in live_list if t["status"] == "OPEN"]
    closed = [t for t in live_list if t["status"] not in ("OPEN", "FAILED")]
    wins = [t for t in closed if t["status"] == "WIN"]
    losses = [t for t in closed if t["status"] == "LOSS"]
    pnl = sum(t.get("net_pnl", 0) for t in closed)
    return {"open": open_t, "closed": closed, "wins": wins, "losses": losses, "pnl": pnl}


def format_live_trade(t, idx):
    opened = t.get("opened_at", "?")[:19]
    closed = (t.get("closed_at") or "OPEN")[:19]
    return (
        f"  #{idx+1:3d} [{t.get('mode','?').upper():8s}] {t['direction']:6s} | "
        f"Entry:{t['entry_price']:.6f} | SL:{t['stop_loss']:.6f} | TP:{t['take_profit']:.6f} | "
        f"Status:{t['status']:6s}({t.get('exit_reason') or '-':3s}) | PnL:{t.get('net_pnl',0):+.2f} | "
        f"{opened} -> {closed}"
    )


def format_bt_trade(t, idx):
    side = "LONG" if t.is_long else "SHORT"
    result = (t.result or "OPEN").upper()
    exit_r = getattr(t, "exit_reason", "-") or "-"
    rr = f"{t.actual_rr:+.2f}" if t.actual_rr else "0.00"
    entry_ts = str(t.entry_timestamp)[:19] if t.entry_timestamp else "?"
    exit_ts = str(t.exit_timestamp)[:19] if t.exit_timestamp else "OPEN"
    return (
        f"  #{idx+1:3d} [BACKTEST ] {side:6s} | "
        f"Entry:{t.entry:.6f} | SL:{t.sl:.6f} | TP:{t.tp:.6f} | "
        f"Status:{result:6s}({exit_r:3s}) | RR:{rr} | "
        f"{entry_ts} -> {exit_ts}"
    )


def check_consistency(live_list, bt_trades):
    findings = []
    for lt in live_list:
        if lt["status"] == "FAILED":
            continue
        live_dir = lt["direction"]
        live_entry = lt["entry_price"]
        live_open = lt.get("opened_at", "")[:10]
        match = None
        for bt in bt_trades:
            bt_dir = "LONG" if bt.is_long else "SHORT"
            if bt_dir != live_dir:
                continue
            pct_diff = abs(bt.entry - live_entry) / live_entry * 100 if live_entry else 99
            if pct_diff < 2.0:
                bt_ts = str(bt.entry_timestamp)[:10] if bt.entry_timestamp else ""
                try:
                    day_diff = abs((datetime.fromisoformat(bt_ts) - datetime.fromisoformat(live_open)).days)
                except Exception:
                    day_diff = 0
                if day_diff <= 2:
                    match = bt
                    break
        live_status = lt["status"]
        bt_status = (match.result or "OPEN").upper() if match else "NOT_FOUND"
        outcome_match = (live_status == bt_status) or (live_status == "OPEN" and bt_status == "OPEN")
        findings.append({
            "live_id": lt["id"],
            "direction": live_dir,
            "live_entry": live_entry,
            "bt_entry": match.entry if match else None,
            "price_diff_pct": abs(match.entry - live_entry) / live_entry * 100 if match else None,
            "live_status": live_status,
            "bt_status": bt_status,
            "outcome_match": outcome_match,
            "matched": match is not None,
        })
    return findings


def main():
    print()
    print(SEP)
    print(" LIVE TRADES vs BACKTEST ENGINE VALIDATION ".center(110, "="))
    print(f" Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} ".center(110, "="))
    print(SEP)

    live_trades, groups = load_live_trades()
    all_strategies = list(get_all_strategies().values())

    print(f"\n  Total demo/paper/testnet trades: {len(live_trades)}")
    print(f"  Unique (symbol, timeframe) pairs: {len(groups)}")
    print(f"  Strategies loaded: {[s.name for s in all_strategies]}")
    print()

    grand_live = grand_bt = grand_matched = grand_outcome_ok = 0
    pair_results = []

    for (symbol, timeframe), live_list in sorted(groups.items()):
        summary = summarize_live(live_list)
        print()
        print(SEP)
        print(f" {symbol} ({timeframe}) ".center(110, "="))
        print(SEP)

        print(f"\n  [LIVE] {len(live_list)} trades | "
              f"Open:{len(summary['open'])} | Wins:{len(summary['wins'])} | "
              f"Losses:{len(summary['losses'])} | Net PnL:{summary['pnl']:+.2f} USD\n")
        for idx, t in enumerate(live_list):
            print(format_live_trade(t, idx))

        print(f"\n  [BACKTEST] Running on {symbol} {timeframe} with all {len(all_strategies)} strategies...")
        earliest_open = min(
            (t.get("opened_at", "") for t in live_list if t.get("opened_at")), default=None
        )
        bt_trades, result = run_backtest_for(symbol, timeframe, all_strategies, earliest_open)

        if bt_trades is None:
            print(f"  [SKIP] {result}")
            pair_results.append((symbol, timeframe, live_list, [], []))
            continue

        last_eq = result[-1] if result else ACCOUNT_BALANCE
        print(f"  [BACKTEST] {len(bt_trades)} trades | Final equity: {last_eq:.2f}\n")
        for idx, t in enumerate(bt_trades):
            print(format_bt_trade(t, idx))

        findings = check_consistency(live_list, bt_trades)
        matched_n = sum(1 for f in findings if f["matched"])
        outcome_n = sum(1 for f in findings if f["outcome_match"])

        print(f"\n  {SUB}")
        print(f"  CONSISTENCY: Matched={matched_n}/{len(findings)} | Outcomes agreed={outcome_n}/{len(findings)}\n")
        for f in findings:
            s = "OK " if f["matched"] else "NO "
            o = "OK " if f["outcome_match"] else "NO "
            pct = f"{f['price_diff_pct']:.2f}%" if f["price_diff_pct"] is not None else "N/A "
            bt_e = f"{f['bt_entry']:.6f}" if f["bt_entry"] else "NOT_FOUND    "
            print(
                f"  Trade#{f['live_id']:4d} {f['direction']:6s} | "
                f"Live:{f['live_entry']:.6f} BT:{bt_e} Diff:{pct:7s} | "
                f"Live:{f['live_status']:6s} BT:{f['bt_status']:6s} | "
                f"Signal:{s} Outcome:{o}"
            )

        grand_live += len(live_list)
        grand_bt += len(bt_trades)
        grand_matched += matched_n
        grand_outcome_ok += outcome_n
        pair_results.append((symbol, timeframe, live_list, bt_trades, findings))

    # Grand summary
    print()
    print(SEP)
    print(" GRAND SUMMARY ".center(110, "="))
    print(SEP)
    print()
    print(f"  Pairs tested:          {len(groups)}")
    print(f"  Total live trades:     {grand_live}")
    print(f"  Total BT trades:       {grand_bt}")
    if grand_live:
        print(f"  Signal match rate:     {grand_matched}/{grand_live} ({grand_matched/grand_live*100:.1f}%)")
        print(f"  Outcome agree rate:    {grand_outcome_ok}/{grand_live} ({grand_outcome_ok/grand_live*100:.1f}%)")

    print()
    print(f"  {'Pair (TF)':<28} {'Live':>5} {'BT':>5} {'Matched':>9} {'Outcome':>9}")
    print(f"  {'-'*28} {'-'*5} {'-'*5} {'-'*9} {'-'*9}")
    for (sym, tf, ll, bt, findings) in pair_results:
        mn = sum(1 for f in findings if f["matched"])
        on = sum(1 for f in findings if f["outcome_match"])
        print(f"  {sym+' ('+tf+')':<28} {len(ll):>5} {len(bt):>5} {mn:>9} {on:>9}")

    print()
    print(SEP)
    print(" VERDICT ".center(110, "="))
    print(SEP)
    print()
    match_rate = grand_matched / grand_live if grand_live else 0
    if match_rate >= 0.8:
        print("  OK  Engine is CONSISTENT: BT signals match live trades well (>=80%)")
    elif match_rate >= 0.5:
        print("  ~   PARTIAL match (50-80%). Likely due to candle timing or stale CSV data.")
    else:
        print("  !!  LOW match (<50%). Check if CSV data covers the live trade period.")
        print("      Run: python download_data.py <SYMBOL> <TF> to refresh data files.")

    print()
    print("  Acceptable differences:")
    print("  [!!] Entry timing: Live=market price; BT=next-candle open")
    print("  [!!] Candle source: Live=partial candle; BT=closed candle only")
    print("  [!!] Trade dedup: Live bot skips if already in trade; BT may not")
    print("  [!!] CSV coverage: CSV may not cover exact live trade window")
    print()
    print(SEP)


if __name__ == "__main__":
    main()
