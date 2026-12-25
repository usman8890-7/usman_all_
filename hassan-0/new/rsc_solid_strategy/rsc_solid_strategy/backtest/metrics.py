import collections
import numpy as np

def calculate_drawdown(equity_series):
    if len(equity_series) < 2:
        return 0.0
    equity_arr = np.array(equity_series)
    peaks = np.maximum.accumulate(equity_arr)
    # Avoid division by zero if peak is 0 or negative
    peaks = np.where(peaks <= 0, 1.0, peaks)
    drawdowns = (peaks - equity_arr) / peaks * 100
    return float(np.max(drawdowns))

def report(trades, equity):
    if not trades:
        print("\n[METRICS] No trades executed in this backtest.")
        return

    # Sort trades chronologically by exit timestamp
    trades = sorted([t for t in trades if t.exit_timestamp is not None], key=lambda x: x.exit_timestamp)
    
    if not trades:
        print("\n[METRICS] No trades with valid exit timestamps found.")
        return

    # Extract pair name from first trade
    pair = trades[0].pair if trades[0].pair else "UNKNOWN"
    
    # Balance tracking
    initial_balance = trades[0].balance_after - trades[0].realized_profit
    final_balance = trades[-1].balance_after
    total_gain_usd = final_balance - initial_balance
    total_gain_pct = (total_gain_usd / initial_balance) * 100 if initial_balance > 0 else 0

    # Overall Metrics
    total_trades = len(trades)
    wins = [t for t in trades if t.result == "win"]
    losses = [t for t in trades if t.result == "loss"]
    open_trades = [t for t in trades if t.result == "open"]
    
    win_count = len(wins)
    loss_count = len(losses)
    open_count = len(open_trades)
    
    winrate = (win_count / (win_count + loss_count) * 100) if (win_count + loss_count) > 0 else 0
    
    total_rr_reward = sum([t.actual_rr for t in wins])
    total_rr_loss = sum([abs(t.actual_rr) for t in losses])
    net_rr = total_rr_reward - total_rr_loss
    avg_win_rr = total_rr_reward / win_count if win_count > 0 else 0
    avg_loss_rr = total_rr_loss / loss_count if loss_count > 0 else 0

    long_trades = [t for t in trades if t.is_long]
    short_trades = [t for t in trades if not t.is_long]
    long_wins = [t for t in long_trades if t.result == "win"]
    short_wins = [t for t in short_trades if t.result == "win"]
    
    long_count = len(long_trades)
    short_count = len(short_trades)
    long_winrate = (len(long_wins) / long_count * 100) if long_count > 0 else 0
    short_winrate = (len(short_wins) / short_count * 100) if short_count > 0 else 0

    # Calculate overall max drawdown from the complete equity curve
    overall_mdd = calculate_drawdown([initial_balance] + [t.balance_after for t in trades])

    # Profit Factor
    profit_factor = total_rr_reward / total_rr_loss if total_rr_loss > 0 else float('inf')

    # Group trades by Month (YYYY-MM)
    monthly_trades = collections.defaultdict(list)
    for t in trades:
        month_key = t.exit_timestamp.strftime("%Y-%m")
        monthly_trades[month_key].append(t)

    sorted_months = sorted(monthly_trades.keys())

    # Build the report string with high-compatibility ASCII borders (114 chars interior width)
    r_str = ""
    r_str += "+" + "=" * 114 + "+\n"
    r_str += f"|{'RSC ALGORITHMIC TRADING SYSTEM - DEEP PERFORMANCE REPORT':^114}|\n"
    r_str += "+" + "=" * 114 + "+\n"
    r_str += f"|  Target Pair      : {pair:<89}|\n"
    r_str += f"|  Initial Balance  : ${f'{initial_balance:,.2f}':<87}|\n"
    r_str += f"|  Final Balance    : ${f'{final_balance:,.2f}':<87}|\n"
    r_str += f"|  Net Profit ($)   : ${total_gain_usd:,.2f} ({total_gain_pct:+.2f}%)".ljust(115) + "|\n"
    r_str += f"|  Net Profit (RR)  : {net_rr:+.2f} RR".ljust(115) + "|\n"
    r_str += f"|  Max Drawdown     : {overall_mdd:.2f}%".ljust(115) + "|\n"
    r_str += f"|  Profit Factor    : {profit_factor:.2f}".ljust(115) + "|\n"
    r_str += "+" + "=" * 114 + "+\n"
    r_str += f"|  Total Trades     : {total_trades:<89}|\n"
    r_str += f"|  Wins / Losses    : {win_count} Wins / {loss_count} Losses ({open_count} Open)".ljust(115) + "|\n"
    r_str += f"|  System Win Rate  : {winrate:.2f}%".ljust(115) + "|\n"
    r_str += f"|  Longs Execution  : {long_count} Trades | Win Rate: {long_winrate:.2f}%".ljust(115) + "|\n"
    r_str += f"|  Shorts Execution : {short_count} Trades | Win Rate: {short_winrate:.2f}%".ljust(115) + "|\n"
    r_str += f"|  Avg Win / Loss RR: +{avg_win_rr:.2f} RR / -{avg_loss_rr:.2f} RR".ljust(115) + "|\n"
    r_str += "+" + "=" * 114 + "+\n\n"

    # Monthly performance breakdown
    r_str += "+" + "-" * 114 + "+\n"
    r_str += f"|{'MONTH-BY-MONTH BREAKDOWN PERFORMANCE':^114}|\n"
    r_str += "+" + "-" * 114 + "+\n"

    # We need to track starting balance for each month to calculate monthly metrics correctly
    current_month_start_balance = initial_balance

    for month_key in sorted_months:
        m_trades = monthly_trades[month_key]
        month_name = m_trades[0].exit_timestamp.strftime("%B %Y")
        
        m_wins = [t for t in m_trades if t.result == "win"]
        m_losses = [t for t in m_trades if t.result == "loss"]
        m_open = [t for t in m_trades if t.result == "open"]
        
        m_win_count = len(m_wins)
        m_loss_count = len(m_losses)
        m_open_count = len(m_open)
        
        m_winrate = (m_win_count / (m_win_count + m_loss_count) * 100) if (m_win_count + m_loss_count) > 0 else 0
        
        m_win_rr = sum([t.actual_rr for t in m_wins])
        m_loss_rr = sum([abs(t.actual_rr) for t in m_losses])
        m_net_rr = m_win_rr - m_loss_rr
        
        m_longs = [t for t in m_trades if t.is_long]
        m_shorts = [t for t in m_trades if not t.is_long]
        
        m_long_count = len(m_longs)
        m_short_count = len(m_shorts)
        
        m_long_wins = [t for t in m_longs if t.result == "win"]
        m_short_wins = [t for t in m_shorts if t.result == "win"]
        m_long_winrate = (len(m_long_wins) / m_long_count * 100) if m_long_count > 0 else 0.0
        m_short_winrate = (len(m_short_wins) / m_short_count * 100) if m_short_count > 0 else 0.0
        
        m_avg_win_rr = m_win_rr / m_win_count if m_win_count > 0 else 0.0
        m_avg_loss_rr = m_loss_rr / m_loss_count if m_loss_count > 0 else 0.0
        m_profit_factor = m_win_rr / m_loss_rr if m_loss_rr > 0 else float('inf')
        
        m_ending_balance = m_trades[-1].balance_after
        m_gain_usd = m_ending_balance - current_month_start_balance
        m_gain_pct = (m_gain_usd / current_month_start_balance) * 100 if current_month_start_balance > 0 else 0
        
        # Monthly drawdown
        m_equity_series = [current_month_start_balance] + [t.balance_after for t in m_trades]
        m_drawdown = calculate_drawdown(m_equity_series)

        r_str += f"|  >> {month_name:<109}|\n"
        r_str += f"|     * Balance    : ${current_month_start_balance:,.2f} -> ${m_ending_balance:,.2f}".ljust(115) + "|\n"
        r_str += f"|     * Net Profit : ${m_gain_usd:+,.2f} ({m_gain_pct:+.2f}%)".ljust(115) + "|\n"
        r_str += f"|     * Net RR     : {m_net_rr:+.2f} RR (Wins: {m_win_rr:.1f} RR | Loss: -{m_loss_rr:.1f} RR)".ljust(115) + "|\n"
        r_str += f"|     * Win Rate   : {m_winrate:.2f}% ({m_win_count} Win / {m_loss_count} Loss / {m_open_count} Open)".ljust(115) + "|\n"
        r_str += f"|     * Directions : Longs: {m_long_count} | Shorts: {m_short_count}".ljust(115) + "|\n"
        r_str += f"|     * Max DD     : {m_drawdown:.2f}%".ljust(115) + "|\n"
        r_str += "|" + " " * 114 + "|\n"
        
        # Build individual monthly performance report file
        mr_str = ""
        mr_str += "+" + "=" * 114 + "+\n"
        mr_str += f"|{'RSC ALGORITHMIC TRADING SYSTEM - MONTHLY PERFORMANCE REPORT':^114}|\n"
        mr_str += "+" + "=" * 114 + "+\n"
        mr_str += f"|  Target Pair      : {pair:<89}|\n"
        mr_str += f"|  Report Month     : {month_name:<89}|\n"
        mr_str += f"|  Initial Balance  : ${f'{current_month_start_balance:,.2f}':<87}|\n"
        mr_str += f"|  Final Balance    : ${f'{m_ending_balance:,.2f}':<87}|\n"
        mr_str += f"|  Net Profit ($)   : ${m_gain_usd:+,.2f} ({m_gain_pct:+.2f}%)".ljust(115) + "|\n"
        mr_str += f"|  Net Profit (RR)  : {m_net_rr:+.2f} RR".ljust(115) + "|\n"
        mr_str += f"|  Max Drawdown     : {m_drawdown:.2f}%".ljust(115) + "|\n"
        mr_str += f"|  Profit Factor    : {m_profit_factor:.2f}".ljust(115) + "|\n"
        mr_str += "+" + "=" * 114 + "+\n"
        mr_str += f"|  Total Trades     : {len(m_trades):<89}|\n"
        mr_str += f"|  Wins / Losses    : {m_win_count} Wins / {m_loss_count} Losses ({m_open_count} Open)".ljust(115) + "|\n"
        mr_str += f"|  System Win Rate  : {m_winrate:.2f}%".ljust(115) + "|\n"
        mr_str += f"|  Longs Execution  : {m_long_count} Trades | Win Rate: {m_long_winrate:.2f}%".ljust(115) + "|\n"
        mr_str += f"|  Shorts Execution : {m_short_count} Trades | Win Rate: {m_short_winrate:.2f}%".ljust(115) + "|\n"
        mr_str += f"|  Avg Win / Loss RR: +{m_avg_win_rr:.2f} RR / -{m_avg_loss_rr:.2f} RR".ljust(115) + "|\n"
        mr_str += "+" + "=" * 114 + "+\n\n"

        mr_str += "+" + "-" * 114 + "+\n"
        mr_str += f"|{'CHRONOLOGICAL TRADE-BY-TRADE LOG FOR ' + month_name.upper():^114}|\n"
        mr_str += "+" + "-" * 114 + "+\n"
        mr_str += f"| {'#':<3} | {'Start Time':<16} | {'End Time':<16} | {'Dir':<5} | {'Entry':<10} | {'Stop Loss (SL%)':<18} | {'Take Profit (TP%)':<18} | {'Dur.':<7} | {'Result':<12} |\n"
        mr_str += "+" + "-" * 114 + "+\n"

        for m_idx, t in enumerate(m_trades, 1):
            dt_start = t.entry_timestamp.strftime("%Y-%m-%d %H:%M") if t.entry_timestamp else "N/A"
            dt_end = t.exit_timestamp.strftime("%Y-%m-%d %H:%M") if t.exit_timestamp else "N/A"
            dir_str = "LONG" if t.is_long else "SHORT"
            
            sl_dist = abs(t.entry - t.sl)
            sl_pct = (sl_dist / t.entry) * 100 if t.entry else 0.0
            
            tp_dist = abs(t.tp - t.entry)
            tp_pct = (tp_dist / t.entry) * 100 if t.entry else 0.0
            
            sl_str = f"${t.sl:,.2f} ({sl_pct:.2f}%)"
            tp_str = f"${t.tp:,.2f} ({tp_pct:.2f}%)"
            
            if t.entry_timestamp and t.exit_timestamp:
                delta = t.exit_timestamp - t.entry_timestamp
                total_seconds = int(delta.total_seconds())
                hours = total_seconds // 3600
                minutes = (total_seconds % 3600) // 60
                duration_str = f"{hours}h {minutes}m"
            else:
                duration_str = "N/A"
                
            res_str = f"{t.result.upper()} ({t.actual_rr:+.2f}RR)"
            mr_str += f"| {m_idx:<3} | {dt_start:<16} | {dt_end:<16} | {dir_str:<5} | ${t.entry:<9,.2f} | {sl_str:<18} | {tp_str:<18} | {duration_str:<7} | {res_str:<12} |\n"

        mr_str += "+" + "-" * 114 + "+\n"

        # Save monthly report to reports/ directory
        import os
        os.makedirs("reports", exist_ok=True)
        m_filename = os.path.join("reports", f"report_{pair}_{month_key}.txt")
        with open(m_filename, "w", encoding="utf-8") as mf:
            mf.write(mr_str)

        current_month_start_balance = m_ending_balance

    # Remove the last empty line box spacer and close
    if r_str.endswith("|" + " " * 114 + "|\n"):
        r_str = r_str[:-117]
    r_str += "+" + "-" * 114 + "+\n\n"

    # Trade-by-trade section (expanded columns for detailed timestamps, targets, SLs, and duration)
    r_str += "+" + "-" * 114 + "+\n"
    r_str += f"|{'CHRONOLOGICAL TRADE-BY-TRADE LOG':^114}|\n"
    r_str += "+" + "-" * 114 + "+\n"
    r_str += f"| {'#':<3} | {'Start Time':<16} | {'End Time':<16} | {'Dir':<5} | {'Entry':<10} | {'Stop Loss (SL%)':<18} | {'Take Profit (TP%)':<18} | {'Dur.':<7} | {'Result':<12} |\n"
    r_str += "+" + "-" * 114 + "+\n"

    for idx, t in enumerate(trades, 1):
        dt_start = t.entry_timestamp.strftime("%Y-%m-%d %H:%M") if t.entry_timestamp else "N/A"
        dt_end = t.exit_timestamp.strftime("%Y-%m-%d %H:%M") if t.exit_timestamp else "N/A"
        dir_str = "LONG" if t.is_long else "SHORT"
        
        # Calculate percentages
        sl_dist = abs(t.entry - t.sl)
        sl_pct = (sl_dist / t.entry) * 100 if t.entry else 0.0
        
        tp_dist = abs(t.tp - t.entry)
        tp_pct = (tp_dist / t.entry) * 100 if t.entry else 0.0
        
        sl_str = f"${t.sl:,.2f} ({sl_pct:.2f}%)"
        tp_str = f"${t.tp:,.2f} ({tp_pct:.2f}%)"
        
        # Calculate duration
        if t.entry_timestamp and t.exit_timestamp:
            delta = t.exit_timestamp - t.entry_timestamp
            total_seconds = int(delta.total_seconds())
            hours = total_seconds // 3600
            minutes = (total_seconds % 3600) // 60
            duration_str = f"{hours}h {minutes}m"
        else:
            duration_str = "N/A"
            
        res_str = f"{t.result.upper()} ({t.actual_rr:+.2f}RR)"
        
        r_str += f"| {idx:<3} | {dt_start:<16} | {dt_end:<16} | {dir_str:<5} | ${t.entry:<9,.2f} | {sl_str:<18} | {tp_str:<18} | {duration_str:<7} | {res_str:<12} |\n"

    r_str += "+" + "-" * 114 + "+\n"

    # Print to terminal
    print(r_str)

    # Save to pair-specific file (e.g. backtest_results_BTCUSDT.txt)
    pair_filename = f"backtest_results_{pair}.txt"
    with open(pair_filename, 'w', encoding='utf-8') as f:
        f.write(r_str)

    # Append to the general backtest_results.txt file
    import os
    mode = 'a' if os.path.exists('backtest_results.txt') else 'w'
    with open('backtest_results.txt', mode, encoding='utf-8') as f:
        f.write(f"\n\n{'='*116}\n")
        f.write(f" RESULTS FOR {pair} ".center(116, "="))
        f.write(f"\n{'='*116}\n\n")
        f.write(r_str)