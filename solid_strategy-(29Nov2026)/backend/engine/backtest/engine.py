import pandas as pd
from backtest.execution_rules import (
    Candle,
    FillDecision,
    decide_exit,
    decide_pending_fill,
)
from backtest.trade import Trade
from config.settings import RISK_PER_TRADE

def run_backtest(df_1h, balance, pair=None, strategies=None, risk_pct=1.0, reward_ratio=None, allocated_size=None,
                 loss_limit_pct=None, loss_limit_type="combined", loss_limit_relative_to_allocated=False,
                 compounding_enabled=False, compounding_frequency="monthly", compounding_reinvest_pct=50.0,
                 compounding_custom_days=15, compounding_cap=None, allow_market_catchup=True,
                 max_trades_per_day=0, max_concurrent=999, market_type="futures",
                 maker_fee=0.0, taker_fee=0.0, start_date=None, end_date=None, allow_symbol_overlap=True, is_multi_coin=False):
    """
    Realistic backtest: Supports multiple concurrent active trades and pending orders
    from any list of strategy plugins in parallel.
    Uses candle-by-candle progression (no future peeking).
    Applies partial profit scaling for 15RR/20RR setups.
    Does not compound (uses fixed risk of starting balance based on risk_pct).
    Only takes one trade per setup/location.
    """
    # Dynamic backwards compatibility: if no strategies provided, fall back to Strategy 2
    if strategies is None:
        from strategy.registry import get_strategy
        strategies = [get_strategy("liquidity_sweep_reversal")]

    initial_balance = balance
    trades = []
    equity = []
    active_trades = []
    pending_orders = []
    
    # Track used setups to prevent multiple trades from the same location
    traded_setup_ids = set()
    
    # Track symbols with currently active (open) trades — prevents same-symbol overlap
    active_trade_symbols: set = set()

    # DEBUG: Log config at run start
    import logging as _logging
    _engine_log = _logging.getLogger(__name__)
    _unlimited_str = 'UNLIMITED' if (max_trades_per_day == 0 or max_trades_per_day is None) else str(max_trades_per_day)
    _engine_log.info(
        "[engine.run_backtest] STARTING — pair=%s, market=%s, candles=%d, "
        "risk_pct=%.2f%%, reward=%.1fx, max_trades/day=%s, max_concurrent=%d, "
        "compounding=%s, direction=%s",
        pair, market_type, len(df_1h),
        risk_pct, reward_ratio if reward_ratio else 0.0,
        _unlimited_str, max_concurrent,
        compounding_enabled,
        'long' if max_concurrent > 0 else 'both',
    )

    # Track monthly loss limit states
    current_month = None
    month_start_capital = balance
    month_allocated_base = allocated_size if allocated_size is not None else balance
    allocated_ratio = (allocated_size / balance) if (allocated_size is not None and balance > 0) else 1.0
    month_loss_limit_hit = False

    # Track compounding states
    compounded_balance = balance
    unix_timestamps = df_1h.timestamp.values.astype('datetime64[s]').astype('int64')
    start_time_ts = unix_timestamps[0] if len(unix_timestamps) > 0 else 0.0
    last_compounded_period = -1

    # Track daily filled trades count
    trades_today = {}
    
    # Pre-extract dates and range timestamps to avoid pd.to_datetime inside the loop
    dates_arr = df_1h.timestamp.dt.date.to_list() if len(df_1h) > 0 else []
    start_date_ts = pd.to_datetime(start_date).tz_localize(None).timestamp() if start_date else None
    end_date_ts = pd.to_datetime(end_date).tz_localize(None).timestamp() if end_date else None

    # Determine start index dynamically based on available data size
    # Normally we want a 50-candle warm-up, but if data is short, use a smaller warm-up (minimum 15 candles)
    start_idx = min(50, max(15, len(df_1h) - 2))
    if len(df_1h) < 15:
        start_idx = len(df_1h) # Skip loop if not enough candles to compute indicators

    # Pre-extract numpy arrays once before the loop to gain 100x speedup over Pandas .iloc
    opens_arr = df_1h.open.to_numpy()
    highs_arr = df_1h.high.to_numpy()
    lows_arr = df_1h.low.to_numpy()
    closes_arr = df_1h.close.to_numpy()
    timestamps_arr = df_1h.timestamp.to_list()

    for i in range(start_idx, len(df_1h)):
        current_open = opens_arr[i]
        current_high = highs_arr[i]
        current_low = lows_arr[i]
        current_close = closes_arr[i]
        current_timestamp = timestamps_arr[i]
        current_unix_ts = unix_timestamps[i]
        current_candle = Candle(current_open, current_high, current_low, current_close)

        # Update compounding balance for completed periods
        if compounding_enabled:
            curr_time_ts = current_unix_ts
            if compounding_frequency == "daily":
                period_sec = 24 * 3600
            elif compounding_frequency == "weekly":
                period_sec = 7 * 24 * 3600
            elif compounding_frequency == "monthly":
                period_sec = 30 * 24 * 3600
            elif compounding_frequency == "custom_days":
                period_sec = compounding_custom_days * 24 * 3600
            else:
                period_sec = 30 * 24 * 3600

            max_completed_period = int((curr_time_ts - start_time_ts) // period_sec) - 1
            if max_completed_period > last_compounded_period:
                for p_idx in range(last_compounded_period + 1, max_completed_period + 1):
                    period_start = start_time_ts + p_idx * period_sec
                    period_end = start_time_ts + (p_idx + 1) * period_sec
                    
                    period_trades = []
                    for t in trades:
                        t_exit_ts = getattr(t, "exit_unix_ts", None)
                        if t_exit_ts is None and t.exit_timestamp:
                            try:
                                t_exit_ts = pd.to_datetime(t.exit_timestamp).timestamp()
                            except Exception:
                                pass
                        if t_exit_ts is not None and period_start <= t_exit_ts < period_end:
                            period_trades.append(t)
                    
                    # Fix #10: Deduct fees from gross realized_profit to get net PnL for compounding.
                    # fee_rate uses taker (more conservative). If no fees configured, taker_fee=0.0 (no change).
                    _fee_rate = taker_fee if taker_fee > 0 else maker_fee
                    def _net_pnl(t):
                        gross = getattr(t, "realized_profit", 0.0)
                        if _fee_rate > 0:
                            trade_notional = abs(getattr(t, "entry", 0.0) * getattr(t, "original_size", 0.0))
                            return gross - (trade_notional * _fee_rate * 2)
                        return gross
                    period_pnl = sum(_net_pnl(t) for t in period_trades)
                    if period_pnl > 0:
                        compounded_balance += period_pnl * (compounding_reinvest_pct / 100.0)
                    else:
                        compounded_balance += period_pnl
                    
                    if compounding_cap is not None:
                        compounded_balance = min(compounded_balance, float(compounding_cap))
                        
                last_compounded_period = max_completed_period

        # Detect month change for monthly loss limit resets
        try:
            candle_month = (current_timestamp.year, current_timestamp.month)
        except Exception:
            candle_month = (1970, 1)
            
        if current_month is None:
            current_month = candle_month
            month_start_capital = compounded_balance if compounding_enabled else balance
            month_allocated_base = (compounded_balance * allocated_ratio) if compounding_enabled else (allocated_size if allocated_size is not None else balance)
            month_loss_limit_hit = False
        elif candle_month != current_month:
            current_month = candle_month
            month_start_capital = compounded_balance if compounding_enabled else balance
            month_allocated_base = (compounded_balance * allocated_ratio) if compounding_enabled else (allocated_size if allocated_size is not None else initial_balance)
            month_loss_limit_hit = False

        # Check if monthly loss limit has been hit
        # Combined monthly loss limits are deferred to _build_combined and calculated portfolio-wide across all coins.
        # We only check/apply it inside the individual coin run if it's not a multi-coin run OR if the loss limit type is individual.
        if loss_limit_pct is not None and (not is_multi_coin or loss_limit_type == "individual") and not month_loss_limit_hit:
            base_cap = month_allocated_base if loss_limit_relative_to_allocated else month_start_capital
            if base_cap > 0:
                # Fix #11: Use compounded_balance when compounding is enabled, otherwise use balance.
                # month_start_capital is set from compounded_balance when compounding is on, so we
                # must compare against compounded_balance — not balance — to avoid a mismatch.
                current_running_balance = compounded_balance if compounding_enabled else balance
                current_month_loss = month_start_capital - current_running_balance
                current_month_loss_pct = (current_month_loss / base_cap) * 100.0
                if current_month_loss_pct >= loss_limit_pct:
                    month_loss_limit_hit = True

        if month_loss_limit_hit:
            pending_orders = []

        # 1. Process active trade exits
        still_active = []
        for active_trade in active_trades:
            # Dynamic Breakeven Protection: move SL to entry + 0.2% fee buffer when trade hits ~65% of target RR
            active_trade.check_breakeven_move(current_high, current_low, fee_buffer_pct=0.002)

            partial_result = active_trade.check_partial_exit(current_high if active_trade.is_long else current_low)
            if partial_result:
                balance += partial_result['profit']

            exit_decision = decide_exit(
                current_candle,
                active_trade.sl,
                active_trade.tp,
                "long" if active_trade.is_long else "short",
            )

            # Custom rules check (Breakeven and 4-day max time stop)
            custom_closed = False
            if not exit_decision.should_close:
                is_long = active_trade.is_long
                
                # Calculate elapsed time in days
                if getattr(active_trade, "entry_unix_ts", None) is not None:
                    elapsed_days = (current_unix_ts - active_trade.entry_unix_ts) / 86400.0
                else:
                    try:
                        entry_dt = pd.to_datetime(active_trade.entry_timestamp)
                        curr_dt = pd.to_datetime(current_timestamp)
                        elapsed_days = (curr_dt - entry_dt).total_seconds() / (24 * 3600)
                    except Exception:
                        elapsed_days = 0.0

                # 4-Day Time Stop & Profit Trail Rule:
                # If trade is in loss after 4 days → CLOSE IMMEDIATELY in loss ("TS") to free capital
                # If trade is in profit after 4 days → DO NOT CLOSE! Keep running, but lock SL at +0.2RR above entry
                if elapsed_days >= 4.0 and not getattr(active_trade, "sl_moved_to_be", False):
                    is_in_loss = (current_close < active_trade.entry) if is_long else (current_close > active_trade.entry)
                    if is_in_loss:
                        # Close stagnant trade in loss immediately at current close
                        realized = active_trade.close_at_price(current_close)
                        balance += realized
                        active_trade.realized_profit += realized
                        active_trade.result = "loss"
                        active_trade.exit_price = current_close
                        active_trade.finalize_actual_rr()
                        active_trade.exit_timestamp = current_timestamp
                        active_trade.exit_unix_ts = current_unix_ts
                        active_trade.exit_reason = "TS"
                        active_trade.balance_after = balance
                        trades.append(active_trade)
                        active_trade_symbols.discard(getattr(active_trade, 'pair', pair))
                        custom_closed = True
                    else:
                        # Trade is in profit after 4 days: Keep running toward TP! Lock SL at +0.2RR above entry (+ fee cover)
                        rr_offset = 0.2 * active_trade.risk
                        if is_long:
                            active_trade.sl = max(active_trade.entry * 1.002, active_trade.entry + rr_offset)
                        else:
                            active_trade.sl = min(active_trade.entry * 0.998, active_trade.entry - rr_offset)
                        active_trade.sl_moved_to_be = True

            if not custom_closed and exit_decision.should_close and exit_decision.reason == "SL":
                loss = active_trade.loss_at_sl()
                balance += loss
                active_trade.realized_profit += loss
                
                # Check if stop loss was moved to entry (breakeven) or in profit
                if getattr(active_trade, "sl_moved_to_be", False) or (active_trade.is_long and active_trade.sl >= active_trade.entry * 0.999) or (not active_trade.is_long and active_trade.sl <= active_trade.entry * 1.001):
                    active_trade.result = "win" if active_trade.realized_profit >= 0 else "breakeven"
                    active_trade.exit_reason = "BE"
                else:
                    active_trade.result = "loss"
                    active_trade.exit_reason = "SL"

                active_trade.exit_price = exit_decision.exit_price
                active_trade.finalize_actual_rr()
                active_trade.exit_timestamp = current_timestamp
                active_trade.exit_unix_ts = current_unix_ts
                active_trade.balance_after = balance
                trades.append(active_trade)
                # Free the symbol slot so a new trade can open on this pair
                active_trade_symbols.discard(getattr(active_trade, 'pair', pair))
            elif exit_decision.should_close and exit_decision.reason == "TP":
                remaining_profit = active_trade.remaining_profit_at_tp()
                balance += remaining_profit
                active_trade.realized_profit += remaining_profit
                active_trade.result = "win"
                active_trade.exit_price = exit_decision.exit_price
                active_trade.finalize_actual_rr()
                active_trade.exit_timestamp = current_timestamp
                active_trade.exit_unix_ts = current_unix_ts
                active_trade.balance_after = balance
                active_trade.exit_reason = "TP"
                trades.append(active_trade)
                # Free the symbol slot so a new trade can open on this pair
                active_trade_symbols.discard(getattr(active_trade, 'pair', pair))
            else:
                if not custom_closed:
                    still_active.append(active_trade)
        
        active_trades = still_active

        # 2. Check if pending limit orders are triggered
        still_pending = []
        for pending_order in pending_orders:
            is_long = pending_order['is_long']
            entry = pending_order['entry']
            sl = pending_order['sl']
            tp = pending_order['tp']
            size = pending_order['size']
            setup_id = pending_order['setup_id']
            side = "long" if is_long else "short"
            fill_decision = decide_pending_fill(
                current_candle,
                entry,
                sl,
                tp,
                size,
                side,
                allow_market_catchup=allow_market_catchup,
                market_price=current_close,
                risk_amount=abs(entry - sl) * size,
                reward_ratio=reward_ratio,
            )
            
            is_triggered = fill_decision.should_open
                    
            if is_triggered:
                entry = fill_decision.entry
                sl = fill_decision.sl
                tp = fill_decision.tp
                size = fill_decision.size

                # Check for daily trade limit before filling
                # 0 = unlimited: no daily cap applied
                current_date = current_timestamp.date()
                if max_trades_per_day > 0 and trades_today.get(current_date, 0) >= max_trades_per_day:
                    still_pending.append(pending_order)
                    continue

                # Check for max concurrent trades limit before filling
                if len(active_trades) >= max_concurrent:
                    still_pending.append(pending_order)
                    continue

                # Fix #7: Block same-symbol overlap — only one active trade per symbol at a time.
                # This guard was previously commented out, allowing unrealistic overlapping
                # concurrent trades on the same pair which inflated backtest results.
                trade_symbol = pending_order.get('pair', pair) or pair
                if not allow_symbol_overlap and trade_symbol and trade_symbol in active_trade_symbols:
                    # Skip — a trade is already open on this pair.
                    # Do NOT store as stale pending — discard immediately.
                    continue


                # Check for same-candle SL invalidation BEFORE creating the trade.
                same_candle_sl = False
                if is_long and current_low <= sl:
                    same_candle_sl = True
                elif not is_long and current_high >= sl:
                    same_candle_sl = True

                if same_candle_sl:
                    # If the entry price matches the candle open price, the trade entered first.
                    # In this case, we count it as a LOSS (just like the live engine does) instead of skipping it.
                    if abs(entry - current_open) / current_open < 0.0005:  # within 0.05% of open
                        trades_today[current_date] = trades_today.get(current_date, 0) + 1
                        loss_trade = Trade(entry, sl, tp, size, pair=pair, entry_timestamp=current_timestamp, entry_unix_ts=current_unix_ts)
                        loss_trade.exit_timestamp = current_timestamp
                        loss_trade.exit_unix_ts = current_unix_ts
                        loss = loss_trade.loss_at_sl()
                        balance += loss
                        loss_trade.realized_profit = loss
                        loss_trade.result = "loss"
                        loss_trade.exit_price = sl
                        loss_trade.exit_reason = "SL"
                        loss_trade.balance_after = balance
                        loss_trade.finalize_actual_rr()
                        trades.append(loss_trade)
                        continue
                    else:
                        # Otherwise, same-candle SL hit: cancel/discard the trade setup entirely, do not log or deduct loss
                        continue

                # Enter the trade! Increment daily trade count.
                trades_today[current_date] = trades_today.get(current_date, 0) + 1
                active_trade = Trade(entry, sl, tp, size, pair=pair, entry_timestamp=current_timestamp, entry_unix_ts=current_unix_ts)
                # Mark this symbol as having an active trade
                active_trade_symbols.add(trade_symbol)

                # Do not allow instant same-candle TP wins. A pending fill only
                # proves the entry was reachable inside this candle; the candle's
                # remaining path is unknowable at OHLCV granularity. Exits are
                # evaluated from the next engine step, matching live point-in-time
                # monitoring and avoiding fake sub-minute wins on HTF strategies.
                active_trades.append(active_trade)
            else:
                if fill_decision.reason in ("waiting_for_entry", "market_catchup_outside_tolerance"):
                    still_pending.append(pending_order)

        pending_orders = still_pending

        # 3. Check for new signals across all active strategies in parallel
        # Calculate dynamic trade risk based on account size and risk percentage.
        base_risk_balance = compounded_balance * allocated_ratio if compounding_enabled else month_allocated_base
        fixed_risk_amount = base_risk_balance * (risk_pct / 100.0)
        
        # Check if the coin's balance has dropped by more than 70% (balance < 30% of initial balance)
        drawdown_limit_hit = balance < initial_balance * 0.30
        if drawdown_limit_hit:
            pending_orders = []

        current_date = dates_arr[i]
        # max_trades_per_day=0 means unlimited — never apply daily cap
        daily_limit_reached = (max_trades_per_day > 0) and (trades_today.get(current_date, 0) >= max_trades_per_day)
        concurrent_limit_reached = (len(active_trades) + len(pending_orders)) >= max_concurrent

        is_within_range = True
        if start_date_ts is not None:
            is_within_range = (current_unix_ts >= start_date_ts)
        if end_date_ts is not None and is_within_range:
            is_within_range = (current_unix_ts <= end_date_ts)

        if is_within_range and not month_loss_limit_hit and not daily_limit_reached and not concurrent_limit_reached and not drawdown_limit_hit:
            for strat in strategies:
                signal = strat.generate_signal(df_1h, i, fixed_risk_amount, reward_ratio=reward_ratio)
                if signal:
                    entry, sl, tp, size = signal
                    
                    if size <= 0:
                        continue

                    setup_id = f"{strat.name}_{entry:.6f}_{sl:.6f}"
                    is_long = entry > sl
                    if str(market_type).lower() == "spot" and not is_long:
                        continue

                    if setup_id not in traded_setup_ids:

                        traded_setup_ids.add(setup_id)
                        pending_orders.append({
                            'entry': entry,
                            'sl': sl,
                            'tp': tp,
                            'size': size,
                            'setup_id': setup_id,
                            'timestamp': current_timestamp,
                            'is_long': is_long,
                            'strategy_name': strat.name,
                            'signal_index': i,
                            'pair': pair,  # track which symbol this order belongs to
                        })
        
        equity.append(balance)

    # 4. Handle force-closure at the very end of the series
    for active_trade in active_trades:
        exit_price = df_1h.close.iloc[-1]
        unrealized_profit = active_trade.close_at_price(exit_price)
        balance += unrealized_profit
        active_trade.realized_profit += unrealized_profit
        active_trade.exit_price = exit_price
        active_trade.result = "open"
        active_trade.exit_reason = "EOD"  # Fix #18: Mark force-closed trades explicitly
        active_trade.finalize_actual_rr()
        active_trade.exit_timestamp = df_1h.timestamp.iloc[-1]
        active_trade.balance_after = balance
        trades.append(active_trade)

    return trades, equity
