"""
Analytics Engine: advanced trading performance metrics calculations.
Computes Expectancy, Recovery Factor, Ulcer Index, consecutive streaks,
session performance, symbols/timeframes breakdowns, and equity curves.
"""
from __future__ import annotations

import math
from datetime import datetime
from typing import Any, Dict, List, Optional
from app.database.models import Trade


def calculate_trade_analytics(trades: List[Trade], base_capital: float = 10000.0) -> Dict[str, Any]:
    """
    Computes complete advanced performance statistics on a list of closed trades.
    Trades should be sorted by closed_at ascending for correct time-series curve results.
    """
    # Filter closed trades with WIN or LOSS status
    closed_trades = [t for t in trades if t.status in ("WIN", "LOSS")]
    
    # Sort chronologically by closed_at (or opened_at fallback)
    closed_trades.sort(key=lambda x: x.closed_at or x.opened_at or datetime.min)

    total_count = len(closed_trades)
    
    if total_count == 0:
        return _get_empty_analytics(base_capital)

    wins = [t for t in closed_trades if t.status == "WIN"]
    losses = [t for t in closed_trades if t.status == "LOSS"]

    win_count = len(wins)
    loss_count = len(losses)
    
    total_net_pnl = sum(float(t.net_pnl or 0.0) for t in closed_trades)
    total_fees = sum(float(t.fee_paid or 0.0) for t in closed_trades)
    
    win_rate = round(win_count / total_count * 100.0, 2) if total_count > 0 else 0.0
    
    # Expectancy: (Win% * AvgWin) + (Loss% * AvgLoss)
    avg_win = sum(float(t.net_pnl or 0.0) for t in wins) / win_count if win_count > 0 else 0.0
    avg_loss = sum(float(t.net_pnl or 0.0) for t in losses) / loss_count if loss_count > 0 else 0.0
    
    # Expectancy in USD = sum(net_pnl) / total_count
    expectancy_usd = round(total_net_pnl / total_count, 4) if total_count > 0 else 0.0
    
    # Streaks calculation
    max_consec_wins = 0
    max_consec_losses = 0
    curr_wins = 0
    curr_losses = 0
    
    for t in closed_trades:
        if t.status == "WIN":
            curr_wins += 1
            curr_losses = 0
            if curr_wins > max_consec_wins:
                max_consec_wins = curr_wins
        elif t.status == "LOSS":
            curr_losses += 1
            curr_wins = 0
            if curr_losses > max_consec_losses:
                max_consec_losses = curr_losses

    # Equity Curve Construction & Drawdowns
    equity_curve = []
    running_balance = base_capital
    
    # Initial point
    start_time = closed_trades[0].opened_at or datetime.utcnow()
    equity_curve.append({
        "time": start_time.isoformat(),
        "balance": round(running_balance, 2),
        "drawdown_pct": 0.0,
        "pnl": 0.0,
        "trade_id": None
    })
    
    peak_balance = running_balance
    max_drawdown_usd = 0.0
    max_drawdown_pct = 0.0
    drawdowns_squared_sum = 0.0
    
    for t in closed_trades:
        pnl = float(t.net_pnl or 0.0)
        running_balance += pnl
        if running_balance > peak_balance:
            peak_balance = running_balance
            
        dd_usd = max(0.0, peak_balance - running_balance)
        dd_pct = (dd_usd / peak_balance * 100.0) if peak_balance > 0 else 0.0
        
        drawdowns_squared_sum += dd_pct ** 2
        
        if dd_usd > max_drawdown_usd:
            max_drawdown_usd = dd_usd
        if dd_pct > max_drawdown_pct:
            max_drawdown_pct = dd_pct
            
        equity_curve.append({
            "time": (t.closed_at or datetime.utcnow()).isoformat(),
            "balance": round(running_balance, 2),
            "drawdown_pct": round(dd_pct, 2),
            "pnl": round(pnl, 2),
            "trade_id": t.id
        })

    # Ulcer Index = Sqrt( Mean( Drawdowns_Squared ) )
    ulcer_index = round(math.sqrt(drawdowns_squared_sum / total_count), 2) if total_count > 0 else 0.0
    
    # Recovery Factor = Realized Profit / Max Drawdown USD
    recovery_factor = round(total_net_pnl / max_drawdown_usd, 4) if max_drawdown_usd > 0 else 0.0
    if total_net_pnl <= 0:
        recovery_factor = 0.0

    # Profit Factor
    gross_profits = sum(float(t.net_pnl or 0.0) for t in wins)
    gross_losses = abs(sum(float(t.net_pnl or 0.0) for t in losses))
    profit_factor = round(gross_profits / gross_losses, 4) if gross_losses > 0 else (round(gross_profits, 4) if gross_profits > 0 else 0.0)

    # 1. Long vs Short Analysis
    ls_stats = {"LONG": {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0, "fees": 0.0},
                "SHORT": {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0, "fees": 0.0}}
    
    for t in closed_trades:
        # Map BUY to LONG and SELL to SHORT if direction is missing
        direction = str(t.direction or ("LONG" if t.side == "BUY" else "SHORT")).upper()
        if direction not in ls_stats:
            continue
        
        ls_stats[direction]["count"] += 1
        ls_stats[direction]["pnl"] += float(t.net_pnl or 0.0)
        ls_stats[direction]["fees"] += float(t.fee_paid or 0.0)
        if t.status == "WIN":
            ls_stats[direction]["wins"] += 1
        elif t.status == "LOSS":
            ls_stats[direction]["losses"] += 1
            
    ls_analysis = []
    for side, stats in ls_stats.items():
        cnt = stats["count"]
        ls_analysis.append({
            "side": side,
            "count": cnt,
            "win_rate": round(stats["wins"] / cnt * 100.0, 2) if cnt > 0 else 0.0,
            "net_pnl": round(stats["pnl"], 4),
            "fees": round(stats["fees"], 4),
        })

    # 2. Symbol Performance
    sym_stats: Dict[str, Dict[str, Any]] = {}
    for t in closed_trades:
        sym = t.symbol.upper()
        if sym not in sym_stats:
            sym_stats[sym] = {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0, "fees": 0.0}
        
        sym_stats[sym]["count"] += 1
        sym_stats[sym]["pnl"] += float(t.net_pnl or 0.0)
        sym_stats[sym]["fees"] += float(t.fee_paid or 0.0)
        if t.status == "WIN":
            sym_stats[sym]["wins"] += 1
        elif t.status == "LOSS":
            sym_stats[sym]["losses"] += 1
            
    symbol_performance = []
    for sym, stats in sym_stats.items():
        cnt = stats["count"]
        symbol_performance.append({
            "symbol": sym,
            "count": cnt,
            "win_rate": round(stats["wins"] / cnt * 100.0, 2) if cnt > 0 else 0.0,
            "net_pnl": round(stats["pnl"], 4),
            "fees": round(stats["fees"], 4),
        })
    # Sort best symbols first
    symbol_performance.sort(key=lambda x: x["net_pnl"], reverse=True)

    # 3. Timeframe Performance
    tf_stats: Dict[str, Dict[str, Any]] = {}
    for t in closed_trades:
        tf = str(t.timeframe or "N/A").lower()
        if tf not in tf_stats:
            tf_stats[tf] = {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0}
            
        tf_stats[tf]["count"] += 1
        tf_stats[tf]["pnl"] += float(t.net_pnl or 0.0)
        if t.status == "WIN":
            tf_stats[tf]["wins"] += 1
        elif t.status == "LOSS":
            tf_stats[tf]["losses"] += 1
            
    timeframe_performance = []
    for tf, stats in tf_stats.items():
        cnt = stats["count"]
        timeframe_performance.append({
            "timeframe": tf,
            "count": cnt,
            "win_rate": round(stats["wins"] / cnt * 100.0, 2) if cnt > 0 else 0.0,
            "net_pnl": round(stats["pnl"], 4),
        })

    # 4. Session Analysis (Asian: 00-08 UTC, London: 08-16 UTC, NY: 16-24 UTC)
    sessions = {"ASIAN": {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0},
                "LONDON": {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0},
                "NEW YORK": {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0}}
    
    for t in closed_trades:
        # Use opened_at for session mapping
        open_time = t.opened_at or datetime.utcnow()
        hour = open_time.hour
        
        if 0 <= hour < 8:
            sess = "ASIAN"
        elif 8 <= hour < 16:
            sess = "LONDON"
        else:
            sess = "NEW YORK"
            
        sessions[sess]["count"] += 1
        sessions[sess]["pnl"] += float(t.net_pnl or 0.0)
        if t.status == "WIN":
            sessions[sess]["wins"] += 1
        elif t.status == "LOSS":
            sessions[sess]["losses"] += 1
            
    session_analysis = []
    for s_name, stats in sessions.items():
        cnt = stats["count"]
        session_analysis.append({
            "session": s_name,
            "count": cnt,
            "win_rate": round(stats["wins"] / cnt * 100.0, 2) if cnt > 0 else 0.0,
            "net_pnl": round(stats["pnl"], 4),
        })

    # 5. Day Of Week Analysis (0 = Monday, ..., 6 = Sunday)
    dow_stats = {i: {"count": 0, "wins": 0, "losses": 0, "pnl": 0.0} for i in range(7)}
    day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    
    for t in closed_trades:
        open_time = t.opened_at or datetime.utcnow()
        day = open_time.weekday()
        
        dow_stats[day]["count"] += 1
        dow_stats[day]["pnl"] += float(t.net_pnl or 0.0)
        if t.status == "WIN":
            dow_stats[day]["wins"] += 1
        elif t.status == "LOSS":
            dow_stats[day]["losses"] += 1
            
    day_of_week_analysis = []
    for d, stats in dow_stats.items():
        cnt = stats["count"]
        day_of_week_analysis.append({
            "day_index": d,
            "day": day_names[d],
            "count": cnt,
            "win_rate": round(stats["wins"] / cnt * 100.0, 2) if cnt > 0 else 0.0,
            "net_pnl": round(stats["pnl"], 4),
        })

    # 6. Monthly Heatmap Data (net PnL per month-year)
    monthly_map: Dict[str, Dict[str, Any]] = {}
    for t in closed_trades:
        dt = t.closed_at or t.opened_at or datetime.utcnow()
        month_str = dt.strftime("%B")  # "January", etc.
        year_str = str(dt.year)
        key = f"{year_str}-{dt.month:02d}"
        
        if key not in monthly_map:
            monthly_map[key] = {
                "year": year_str,
                "month_num": dt.month,
                "month": month_str,
                "net_pnl": 0.0,
                "trades": 0
            }
        monthly_map[key]["net_pnl"] += float(t.net_pnl or 0.0)
        monthly_map[key]["trades"] += 1
        
    monthly_heatmap = []
    for key, val in sorted(monthly_map.items()):
        val["net_pnl"] = round(val["net_pnl"], 2)
        monthly_heatmap.append(val)

    return {
        "summary": {
            "total_trades": total_count,
            "wins": win_count,
            "losses": loss_count,
            "win_rate": win_rate,
            "net_pnl": round(total_net_pnl, 4),
            "fees": round(total_fees, 4),
            "avg_win": round(avg_win, 4),
            "avg_loss": round(avg_loss, 4),
            "expectancy_usd": expectancy_usd,
            "profit_factor": profit_factor,
            "recovery_factor": recovery_factor,
            "ulcer_index": ulcer_index,
            "max_drawdown_usd": round(max_drawdown_usd, 2),
            "max_drawdown_pct": round(max_drawdown_pct, 2),
            "consecutive_wins": max_consec_wins,
            "consecutive_losses": max_consec_losses,
        },
        "equity_curve": equity_curve,
        "long_short": ls_analysis,
        "symbols": symbol_performance,
        "timeframes": timeframe_performance,
        "sessions": session_analysis,
        "day_of_week": day_of_week_analysis,
        "monthly_heatmap": monthly_heatmap,
    }


def _get_empty_analytics(base_capital: float) -> Dict[str, Any]:
    """Helper to output fallback default values if trade list is empty."""
    day_names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    return {
        "summary": {
            "total_trades": 0, "wins": 0, "losses": 0, "win_rate": 0.0,
            "net_pnl": 0.0, "fees": 0.0, "avg_win": 0.0, "avg_loss": 0.0,
            "expectancy_usd": 0.0, "profit_factor": 0.0, "recovery_factor": 0.0,
            "ulcer_index": 0.0, "max_drawdown_usd": 0.0, "max_drawdown_pct": 0.0,
            "consecutive_wins": 0, "consecutive_losses": 0,
        },
        "equity_curve": [{"time": datetime.utcnow().isoformat(), "balance": base_capital, "drawdown_pct": 0.0, "pnl": 0.0, "trade_id": None}],
        "long_short": [{"side": "LONG", "count": 0, "win_rate": 0.0, "net_pnl": 0.0, "fees": 0.0},
                       {"side": "SHORT", "count": 0, "win_rate": 0.0, "net_pnl": 0.0, "fees": 0.0}],
        "symbols": [],
        "timeframes": [],
        "sessions": [{"session": "ASIAN", "count": 0, "win_rate": 0.0, "net_pnl": 0.0},
                     {"session": "LONDON", "count": 0, "win_rate": 0.0, "net_pnl": 0.0},
                     {"session": "NEW YORK", "count": 0, "win_rate": 0.0, "net_pnl": 0.0}],
        "day_of_week": [{"day_index": i, "day": day_names[i], "count": 0, "win_rate": 0.0, "net_pnl": 0.0} for i in range(7)],
        "monthly_heatmap": [],
    }
