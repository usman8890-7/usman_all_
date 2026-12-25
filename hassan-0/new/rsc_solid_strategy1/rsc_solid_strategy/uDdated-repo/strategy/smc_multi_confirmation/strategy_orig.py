import pandas as pd
import numpy as np
from strategy.smc_multi_confirmation.smc_analyzer import SMCAnalyzer
from datetime import datetime


def _window_key(dt: datetime, trades_per_day: int) -> str:
    """
    Dynamic window key based on max_trades_per_day.
    Window size = 24h / trades_per_day

    Examples:
      trades_per_day=1  → 24h window  → always W0
      trades_per_day=2  → 12h windows → W0 (0-11h), W1 (12-23h)
      trades_per_day=3  →  8h windows → W0 (0-7h), W1 (8-15h), W2 (16-23h)
      trades_per_day=4  →  6h windows → W0..W3
      trades_per_day=6  →  4h windows → W0..W5
    """
    tpd = max(trades_per_day, 1)
    window_hours = 24.0 / tpd
    window_index = int(dt.hour / window_hours)
    return f"{dt.date()}-W{window_index}"


def _window_hours(trades_per_day: int) -> float:
    """Window size in hours."""
    return 24.0 / max(trades_per_day, 1)


class SMCStrategy:
    """Complete SMC trading strategy with entry/exit logic"""
    
    def __init__(self, df_entry, df_confirm=None, df_h4=None, df_d1=None, df_15m=None):
        """
        Initialize strategy with multiple timeframes
        
        Args:
            df_entry: Entry timeframe candles (e.g. 5m, 1h)
            df_confirm: Confirmation timeframe candles (e.g. 1h)
            df_h4: 4-hour candles (higher timeframe bias)
            df_d1: Daily candles (highest bias)
            df_15m: 15-minute candles (optional bias for lower TF entries)
        """
        self.df_entry = df_entry
        self.df_confirm = df_confirm if df_confirm is not None else df_entry
        self.df_h4 = df_h4 if df_h4 is not None else df_entry
        self.df_d1 = df_d1 if df_d1 is not None else df_entry
        self.df_15m = df_15m if df_15m is not None else df_entry
        
        self.analyzer_entry = SMCAnalyzer(df_entry)
        self.analyzer_confirm = SMCAnalyzer(self.df_confirm)
        self.analyzer_h4 = SMCAnalyzer(self.df_h4)
        self.analyzer_d1 = SMCAnalyzer(self.df_d1)
        self.analyzer_15m = SMCAnalyzer(self.df_15m)

    def _htf_bias_ok(self, enable_htf_bias, htf_bias_timeframes, side="buy", t=None):
        """Check 15m / 1h / 4h / 1d alignment when HTF bias enabled.
        Supported bias timeframes: '15m', '1h', '4h', '1d'
        """
        if not enable_htf_bias:
            return True
            
        # Robustly parse list or comma-separated string
        if isinstance(htf_bias_timeframes, str):
            tfs = [x.strip().lower() for x in htf_bias_timeframes.split(",") if x.strip()]
        elif isinstance(htf_bias_timeframes, list):
            tfs = [str(x).lower() for x in htf_bias_timeframes]
        else:
            tfs = ["1h", "4h"]
            
        if not tfs:
            tfs = ["1h", "4h"]
            
        trends = []
        if "15m" in tfs:
            trends.append(self.analyzer_15m.identify_trend(t))
        if "1h" in tfs:
            trends.append(self.analyzer_confirm.identify_trend(t))
        if "4h" in tfs:
            trends.append(self.analyzer_h4.identify_trend(t))
        if "1d" in tfs:
            trends.append(self.analyzer_d1.identify_trend(t))
        if not trends:
            trends.append(self.analyzer_confirm.identify_trend(t))
        if side == "buy":
            return all(t in ("BULLISH",) for t in trends)
        return all(t in ("BEARISH",) for t in trends)
    
    # ============== SIGNAL GENERATION ==============
    def generate_signals(
        self,
        account_size=None,
        risk_pct=None,
        fixed_trade_size=None,
        leverage=1,
        reward_ratio=3.3,
        direction="both",
        enable_htf_bias=False,
        htf_bias_timeframes=None,
        allocated_size=None,
    ):
        """
        Entry signals generate kare based on SMC concepts
        
        Returns:
            DataFrame with trading signals
        """
        
        signals = pd.DataFrame(index=self.df_entry.index)
        signals['signal'] = 0  # 1 = BUY, -1 = SELL, 0 = HOLD
        signals['entry_price'] = 0.0
        signals['stop_loss'] = 0.0
        signals['take_profit'] = 0.0
        signals['risk_reward'] = 0.0
        signals['position_size'] = 0.0
        signals['trade_value_usd'] = 0.0
        signals['setup_type'] = ''
        
        # HTF / confirmation analysis get karo
        htf_bos = self.analyzer_confirm.identify_bos()
        htf_ob = self.analyzer_confirm.identify_order_blocks()
        
        # Entry timeframe signals
        entry_choch = self.analyzer_entry.identify_choch()
        entry_bos = self.analyzer_entry.identify_bos()
        fvg_list = self.analyzer_entry.identify_fvg()
        
        # FVG levels ko series mein convert karo
        fvg_bullish_zones = [f for f in fvg_list if f['type'] == 'BULLISH_FVG']
        fvg_bearish_zones = [f for f in fvg_list if f['type'] == 'BEARISH_FVG']
        
        # Get values as numpy arrays for maximum performance inside loop
        closes = self.df_entry['close'].values
        highs = self.df_entry['high'].values
        lows = self.df_entry['low'].values
        opens = self.df_entry['open'].values
        
        entry_choch_values = entry_choch.values
        entry_bos_values = entry_bos.values
        
        # Pre-allocate signals as arrays for speed
        sig_arr = np.zeros(len(self.df_entry), dtype=int)
        entry_p_arr = np.zeros(len(self.df_entry))
        sl_arr = np.zeros(len(self.df_entry))
        tp_arr = np.zeros(len(self.df_entry))
        rr_arr = np.zeros(len(self.df_entry))
        ps_arr = np.zeros(len(self.df_entry))
        tv_arr = np.zeros(len(self.df_entry))
        setup_arr = np.empty(len(self.df_entry), dtype=object)
        setup_arr[:] = ''

        timestamps = self.df_entry['timestamp'].values if 'timestamp' in self.df_entry.columns else self.df_entry.index.values

        # ============== BUY SETUPS ==============
        for i in range(1, len(self.df_entry)):
            t = timestamps[i]
            current_price = closes[i]
            current_high = highs[i]
            current_low = lows[i]
            next_open = opens[i + 1] if (i + 1 < len(self.df_entry)) else closes[i]
            recent_low = lows[max(0, i-20):i].min()
            recent_high = highs[max(0, i-5):i].max()
            
            # BUY Setup conditions
            buy_conditions = []
            
            # 1. HTF bias check (1h + 4h + 1d when configured)
            if enable_htf_bias:
                buy_conditions.append(self._htf_bias_ok(enable_htf_bias, htf_bias_timeframes, "buy", t=t))
            else:
                htf_trend_t = self.analyzer_confirm.identify_trend(t=t)
                if htf_trend_t in ["BULLISH", "RANGING"]:
                    buy_conditions.append(True)
                else:
                    buy_conditions.append(False)
            
            # 2. Discount zone check
            premium_discount_t = self.analyzer_confirm.identify_premium_discount(t=t)
            if premium_discount_t and current_price < premium_discount_t['middle']:
                buy_conditions.append(True)
            else:
                buy_conditions.append(False)
            
            # 3. LTF CHOCH or BOS
            if entry_choch_values[i] == 1 or entry_bos_values[i] == 1:
                buy_conditions.append(True)
            else:
                buy_conditions.append(False)
            
            # 4. Price action: Bullish candle
            if closes[i] > opens[i]:
                buy_conditions.append(True)
            else:
                buy_conditions.append(False)
            
            # Minimum 3 conditions
            if sum(buy_conditions) >= 3:
                entry_price = next_open
                stop_loss = recent_low * 0.99  # Recent low se slightly neeche
                base_risk_balance = allocated_size if (allocated_size is not None) else account_size
                risk_amount = fixed_trade_size if fixed_trade_size is not None else (base_risk_balance * risk_pct / 100.0 if base_risk_balance is not None and risk_pct is not None else None)
                trade_risk = abs(entry_price - stop_loss)
                take_profit = entry_price + trade_risk * reward_ratio
 
                if stop_loss < entry_price and risk_amount is not None and trade_risk > 0:
                    position_size = risk_amount / trade_risk
                    trade_value = position_size * entry_price
                    sig_arr[i] = 1
                    entry_p_arr[i] = entry_price
                    sl_arr[i] = stop_loss
                    tp_arr[i] = take_profit
                    rr_arr[i] = (take_profit - entry_price) / (entry_price - stop_loss)
                    ps_arr[i] = position_size
                    tv_arr[i] = trade_value
                    setup_arr[i] = 'BULLISH_MULTI_CONFIRMATION'
                    continue  # Skip sell check if buy matches
            
            # ============== SELL SETUPS ==============
            sell_conditions = []
            
            # 1. HTF bias check
            if enable_htf_bias:
                sell_conditions.append(self._htf_bias_ok(enable_htf_bias, htf_bias_timeframes, "sell", t=t))
            else:
                htf_trend_t = self.analyzer_confirm.identify_trend(t=t)
                if htf_trend_t in ["BEARISH", "RANGING"]:
                    sell_conditions.append(True)
                else:
                    sell_conditions.append(False)
            
            # 2. Premium zone check
            if premium_discount_t and current_price > premium_discount_t['middle']:
                sell_conditions.append(True)
            else:
                sell_conditions.append(False)
            
            # 3. LTF CHOCH or BOS
            if entry_choch_values[i] == -1 or entry_bos_values[i] == -1:
                sell_conditions.append(True)
            else:
                sell_conditions.append(False)
            
            # 4. Price action: Bearish candle
            if closes[i] < opens[i]:
                sell_conditions.append(True)
            else:
                sell_conditions.append(False)
            
            # Minimum 3 conditions
            if sum(sell_conditions) >= 3:
                entry_price = next_open
                stop_loss = recent_high * 1.01  # Recent high se slightly uper
                base_risk_balance = allocated_size if (allocated_size is not None) else account_size
                risk_amount = fixed_trade_size if fixed_trade_size is not None else (base_risk_balance * risk_pct / 100.0 if base_risk_balance is not None and risk_pct is not None else None)
                trade_risk = abs(entry_price - stop_loss)
                take_profit = entry_price - trade_risk * reward_ratio
 
                if stop_loss > entry_price and risk_amount is not None and trade_risk > 0:
                    position_size = risk_amount / trade_risk
                    trade_value = position_size * entry_price
                    sig_arr[i] = -1
                    entry_p_arr[i] = entry_price
                    sl_arr[i] = stop_loss
                    tp_arr[i] = take_profit
                    rr_arr[i] = (entry_price - take_profit) / (stop_loss - entry_price)
                    ps_arr[i] = position_size
                    tv_arr[i] = trade_value
                    setup_arr[i] = 'BEARISH_MULTI_CONFIRMATION'

        signals['signal'] = sig_arr
        signals['entry_price'] = entry_p_arr
        signals['stop_loss'] = sl_arr
        signals['take_profit'] = tp_arr
        signals['risk_reward'] = rr_arr
        signals['position_size'] = ps_arr
        signals['trade_value_usd'] = tv_arr
        signals['setup_type'] = setup_arr

        if direction == "long":
            signals.loc[signals["signal"] == -1, "signal"] = 0
        elif direction == "short":
            signals.loc[signals["signal"] == 1, "signal"] = 0

        return signals
    
    # ============== BACKTEST ==============
    def backtest(
        self,
        account_size=100.0,
        risk_pct=1.0,
        fixed_trade_size=None,
        max_trades_per_day=3,
        sequential_only=False,
        max_concurrent=999,
        reward_ratio=3.3,
        direction="both",
        account_loss_limit_usd=None,
        enable_htf_bias=False,
        htf_bias_timeframes=None,
        direction_lock=True,
        allow_same_direction_concurrent=False,
        date_from=None,
        date_to=None,
        compounding_custom_days=15,
        compounding_cap=None,
        allocated_size=None,
        compounding_enabled=False,
        compounding_frequency="monthly",
        compounding_reinvest_pct=50.0,
        market_type="futures",
        **kwargs,
    ):
        """
        Strategy ka backtest chalao.

        12-HOUR WINDOW LOGIC:
        - Din ko 2 windows mein divide karo:
            Window 0: 00:00 - 11:59  (12am - noon)
            Window 1: 12:00 - 23:59  (noon - midnight)
        - Har window mein sirf 1 trade allowed hai
        - Agar ek trade chal rahi ho aur next window signal aaye:
            * Sirf same direction trade lo (long->long, short->short)

        Returns:
            Backtest results dictionary
        """

        print("[BACKTEST] Backtest start ho raha hai...")
        
        signals = self.generate_signals(
            account_size=account_size,
            risk_pct=risk_pct,
            fixed_trade_size=fixed_trade_size,
            reward_ratio=reward_ratio,
            direction=direction,
            enable_htf_bias=enable_htf_bias,
            htf_bias_timeframes=htf_bias_timeframes,
            allocated_size=allocated_size,
        )
        
        # Apply date range slicing on signals (timezone-naive safe)
        if date_from:
            try:
                dt_from = pd.Timestamp(date_from)
                signals = signals[signals.index >= dt_from]
            except Exception:
                pass
        if date_to:
            try:
                dt_to = pd.Timestamp(date_to).replace(hour=23, minute=59, second=59)
                signals = signals[signals.index <= dt_to]
            except Exception:
                pass

        # Only take signals jo actually different ho
        signals = signals[signals['signal'] != 0]
        
        trades = []
        current_trade_exit = None
        current_trade_open = False
        open_exits = []
        cumulative_pnl = 0.0
        loss_limit = abs(account_loss_limit_usd) if account_loss_limit_usd else None
        active_trades = []

        # Compounding states
        compounded_balance = account_size
        if len(self.df_entry) > 0:
            if 'timestamp' in self.df_entry.columns:
                start_time_ts = pd.to_datetime(self.df_entry['timestamp'].iloc[0]).timestamp()
            else:
                start_time_ts = pd.to_datetime(self.df_entry.index[0]).timestamp()
        else:
            start_time_ts = 0.0
        last_compounded_period = -1

        # ── Dynamic Window Tracking ─────────────────────────────────────────
        # Window size = 24h / max_trades_per_day
        # e.g. max=3 → 8h windows, max=2 → 12h windows, max=1 → 24h window
        win_hours = _window_hours(max_trades_per_day)
        window_trades_count: dict = {}
        # ─────────────────────────────────────────────────────────────────────

        for idx, row in signals.iterrows():
            if loss_limit is not None and cumulative_pnl <= -loss_limit:
                break
            if row['signal'] == 0:
                continue

            # Update compounding balance for completed periods
            if compounding_enabled:
                curr_time_ts = pd.to_datetime(idx).timestamp()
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
                            if t.get('exit_date'):
                                try:
                                    t_exit_ts = pd.to_datetime(t['exit_date']).timestamp()
                                    if period_start <= t_exit_ts < period_end:
                                        period_trades.append(t)
                                except Exception:
                                    pass
                        
                        period_pnl = sum(t.get("pnl", 0.0) for t in period_trades)
                        if period_pnl > 0:
                            compounded_balance += period_pnl * (compounding_reinvest_pct / 100.0)
                        else:
                            compounded_balance += period_pnl
                        
                        if compounding_cap is not None:
                            compounded_balance = min(compounded_balance, float(compounding_cap))
                            
                    last_compounded_period = max_completed_period

            # Clean active trades list at current timestamp
            active_trades = [t for t in active_trades if t['exit_date'] > idx]

            # Determine signal side
            new_side = 'BUY' if row['signal'] == 1 else 'SELL'

            # Check if same direction trade is already active
            is_same_dir_active = False
            if len(active_trades) > 0:
                active_side = active_trades[0]['signal']
                if new_side == active_side:
                    is_same_dir_active = True

            # Sequential check
            skip_sequential = False
            if sequential_only:
                if allow_same_direction_concurrent and is_same_dir_active:
                    pass
                else:
                    if current_trade_open and current_trade_exit is not None and idx <= current_trade_exit:
                        skip_sequential = True

            if skip_sequential:
                continue

            # Max concurrent check
            if not sequential_only or (allow_same_direction_concurrent and is_same_dir_active):
                effective_max_concurrent = max_concurrent
                
                open_exits = [e for e in open_exits if e > idx]
                if len(open_exits) >= effective_max_concurrent:
                    continue

            # Symmetrical Direction Lock
            if direction_lock and len(active_trades) > 0:
                active_side = active_trades[0]['signal']
                if new_side != active_side:
                    continue

            # ── Dynamic Window Logic ─────────────────────────────────────────
            wkey = _window_key(idx, max_trades_per_day)
            window_count = window_trades_count.get(wkey, 0)

            if max_trades_per_day > 0:
                if window_count >= 1:
                    # Is window mein already 1 trade hai — skip
                    continue
            
            # Calculate position size dynamically if compounding is enabled
            if compounding_enabled:
                allocated_ratio = (allocated_size / account_size) if (allocated_size is not None and account_size > 0) else 1.0
                base_risk_balance = compounded_balance * allocated_ratio
                risk_amount = fixed_trade_size if fixed_trade_size is not None else (base_risk_balance * risk_pct / 100.0)
                trade_risk = abs(row['entry_price'] - row['stop_loss'])
                position_size = (risk_amount / trade_risk) if trade_risk > 0 else 0.0
                trade_value_usd = position_size * row['entry_price']
            else:
                position_size = row['position_size']
                trade_value_usd = row['trade_value_usd']

            # If market_type is spot, cap size by available balance
            if market_type == "spot":
                current_bal = compounded_balance if compounding_enabled else (account_size + cumulative_pnl)
                max_spot_size = current_bal / row['entry_price'] if row['entry_price'] > 0 else 0.0
                if position_size > max_spot_size:
                    position_size = max_spot_size
                    trade_value_usd = position_size * row['entry_price']
            
            if position_size <= 0:
                continue

            trade = {
                'entry_date': idx,
                'entry_price': row['entry_price'],
                'stop_loss': row['stop_loss'],
                'take_profit': row['take_profit'],
                'signal': 'BUY' if row['signal'] == 1 else 'SELL',
                'setup_type': row['setup_type'],
                'risk_reward': row['risk_reward'],
                'position_size': position_size,
                'trade_value_usd': trade_value_usd,
                'status': 'OPEN'
            }
            
            # Find exit using full future data (including entry candle itself)
            future_data = self.df_entry.loc[idx:]
            exit_date = self.df_entry.index[-1]
            exit_price = self.df_entry['close'].iloc[-1]
            pnl_usd = 0.0
            exit_reason = 'TIMEOUT'
            
            discard_trade = False
            is_long = row['signal'] == 1
            sl_moved_to_be = False
            current_sl = row['stop_loss']
            
            for j, future_row in future_data.iterrows():
                high = future_row['high']
                low = future_row['low']
                close = future_row['close']
                tp_hit = False
                sl_hit = False
                
                if is_long:
                    tp_hit = high >= row['take_profit']
                    sl_hit = low <= current_sl
                else:
                    tp_hit = low <= row['take_profit']
                    sl_hit = high >= current_sl
                
                if tp_hit or sl_hit:
                    if j == idx:
                        # Entry candle itself: if SL or TP is hit, discard the trade
                        discard_trade = True
                        break
                    else:
                        if tp_hit and sl_hit:
                            if is_long:
                                dist_tp = abs(row['take_profit'] - future_row['open'])
                                dist_sl = abs(future_row['open'] - current_sl)
                                exit_reason = 'TP' if dist_tp <= dist_sl else ('BE' if sl_moved_to_be else 'SL')
                            else:
                                dist_tp = abs(future_row['open'] - row['take_profit'])
                                dist_sl = abs(current_sl - future_row['open'])
                                exit_reason = 'TP' if dist_tp <= dist_sl else ('BE' if sl_moved_to_be else 'SL')
                        elif tp_hit:
                            exit_reason = 'TP'
                        else:
                            exit_reason = 'BE' if sl_moved_to_be else 'SL'
                    
                    exit_date = j
                    exit_price = row['take_profit'] if exit_reason == 'TP' else current_sl
                    break

                # Custom exits (Time Stop and Breakeven) check
                if j != idx:
                    elapsed_days = (j - idx).total_seconds() / (24 * 3600)
                    if elapsed_days >= 8.0 and not sl_moved_to_be:
                        is_in_loss = (close < row['entry_price']) if is_long else (close > row['entry_price'])
                        if is_in_loss:
                            exit_reason = 'TS'
                            exit_date = j
                            exit_price = close
                            break
                        else:
                            # Stagnant trade is in profit. Move SL to entry price
                            current_sl = row['entry_price']
                            sl_moved_to_be = True
            
            if discard_trade:
                continue
            
            if exit_reason == 'TP':
                if row['signal'] == 1:
                    pnl_usd = (exit_price - row['entry_price']) * position_size
                else:
                    pnl_usd = (row['entry_price'] - exit_price) * position_size
                trade['status'] = 'WIN'
            elif exit_reason == 'SL':
                if row['signal'] == 1:
                    pnl_usd = (exit_price - row['entry_price']) * position_size
                else:
                    pnl_usd = (row['entry_price'] - exit_price) * position_size
                trade['status'] = 'LOSS'
            elif exit_reason == 'BE':
                pnl_usd = 0.0
                trade['status'] = 'BREAKEVEN'
            elif exit_reason == 'TS':
                if row['signal'] == 1:
                    pnl_usd = (exit_price - row['entry_price']) * position_size
                else:
                    pnl_usd = (row['entry_price'] - exit_price) * position_size
                trade['status'] = 'LOSS'
            else:
                pnl_usd = (exit_price - row['entry_price']) * position_size if row['signal'] == 1 else (row['entry_price'] - exit_price) * position_size
                trade['status'] = 'OPEN'
            
            risk_amount = abs(row['entry_price'] - row['stop_loss']) * position_size
            actual_rr = round((pnl_usd / risk_amount) if risk_amount > 0 else 0.0, 4)
            trade['actual_rr'] = actual_rr
            trade['exit_date'] = exit_date
            trade['exit_price'] = exit_price
            trade['pnl'] = pnl_usd
            trade['pnl_percentage'] = pnl_usd / account_size * 100
            trade['exit_reason'] = exit_reason

            # ── Trade Duration Calculate karo ───────────────────────────────
            duration_delta = exit_date - idx
            duration_secs = duration_delta.total_seconds()
            duration_hours = duration_secs / 3600
            if duration_hours < 1:
                duration_str = f"{int(duration_secs / 60)}m"
            elif duration_hours < 24:
                duration_str = f"{int(duration_hours)}h {int((duration_secs % 3600) / 60)}m"
            else:
                days = int(duration_hours / 24)
                rem_hours = int(duration_hours % 24)
                duration_str = f"{days}d {rem_hours}h" if rem_hours > 0 else f"{days}d"
            trade['duration'] = duration_str
            trade['duration_minutes'] = int(duration_secs / 60)
            # ─────────────────────────────────────────────────────────────────
            
            trades.append(trade)
            cumulative_pnl += pnl_usd

            # ── Update window counter aur active trades state ────────────────
            window_trades_count[wkey] = window_count + 1
            trade['window_key'] = wkey
            trade['window_hours'] = win_hours
            active_trades.append(trade)
            # ─────────────────────────────────────────────────────────────────

            if sequential_only:
                current_trade_open = True
                current_trade_exit = max(current_trade_exit, exit_date) if (current_trade_open and current_trade_exit is not None) else exit_date
            else:
                open_exits.append(exit_date)
        
        # ============== STATISTICS ==============
        trades_df = pd.DataFrame(trades)
        
        if len(trades_df) == 0:
            print("[WARNING] Koi signals generate nahi hue!")
            return {
                'total_trades': 0,
                'closed_trades': 0,
                'winning_trades': 0,
                'losing_trades': 0,
                'total_long': 0,
                'total_short': 0,
                'total_rr_win': 0.0,
                'total_rr_loss': 0.0,
                'total_pnl_rr': 0.0,
                'win_rate': 0.0,
                'total_pnl_usd': 0.0,
                'avg_pnl_usd': 0.0,
                'largest_win_usd': 0.0,
                'largest_loss_usd': 0.0,
                'profit_factor': 0.0,
                'trades': []
            }
        
        wins = len(trades_df[trades_df['status'] == 'WIN'])
        losses = len(trades_df[trades_df['status'] == 'LOSS'])
        total = wins + losses
        total_pnl = trades_df['pnl'].sum()
        total_profit = trades_df[trades_df['pnl'] > 0]['pnl'].sum()
        total_loss = abs(trades_df[trades_df['pnl'] < 0]['pnl'].sum())
        total_long = len(trades_df[trades_df['signal'] == 'BUY'])
        total_short = len(trades_df[trades_df['signal'] == 'SELL'])
        total_rr_win = float(trades_df[trades_df['status'] == 'WIN']['actual_rr'].sum())
        total_rr_loss = float(trades_df[trades_df['status'] == 'LOSS']['actual_rr'].sum())
        total_pnl_rr = float(trades_df['actual_rr'].sum())
        
        results = {
            'total_trades': len(trades),
            'closed_trades': total,
            'winning_trades': wins,
            'losing_trades': losses,
            'total_long': total_long,
            'total_short': total_short,
            'total_rr_win': total_rr_win,
            'total_rr_loss': total_rr_loss,
            'total_pnl_rr': total_pnl_rr,
            'win_rate': (wins / total * 100) if total > 0 else 0,
            'total_pnl_usd': total_pnl,
            'avg_pnl_usd': trades_df['pnl'].mean(),
            'largest_win_usd': trades_df['pnl'].max(),
            'largest_loss_usd': trades_df['pnl'].min(),
            'profit_factor': abs(total_profit / total_loss) if total_loss > 0 else 0,
            'trades': trades
        }
        
        return results
    
    # ============== RESULTS PRINT ==============
    def print_results(self, results):
        """Backtest results ko detailed per-trade format mein print karo"""
        
        print("\n" + "="*60)
        print("SMC STRATEGY BACKTEST RESULTS")
        print("="*60)
        print(f"Total Trades: {results['total_trades']}")
        print(f"Closed Trades: {results['closed_trades']}")
        print(f"Winning Trades: {results['winning_trades']}")
        print(f"Losing Trades: {results['losing_trades']}")
        print(f"Total Long: {results['total_long']}")
        print(f"Total Short: {results['total_short']}")
        print(f"Total RR Win: {results['total_rr_win']:.2f}")
        print(f"Total RR Loss: {results['total_rr_loss']:.2f}")
        print(f"Total PNL RR: {results['total_pnl_rr']:.2f}")
        print(f"Win Rate: {results['win_rate']:.2f}%")
        print(f"\nTotal P/L: ${results['total_pnl_usd']:.2f}")
        print(f"Avg P/L per Trade: ${results['avg_pnl_usd']:.4f}")
        print(f"Largest Win: ${results['largest_win_usd']:.4f}")
        print(f"Largest Loss: ${results['largest_loss_usd']:.4f}")
        print(f"Profit Factor: {results['profit_factor']:.2f}")
        print("="*60 + "\n")
        
        # Daily summary print karo
        if 'daily_summary' in results and results['daily_summary']:
            self.print_daily_summary(results['daily_summary'])
        
        # Detailed Trade-by-Trade Breakdown
        if len(results['trades']) > 0:
            print("\n" + "-"*150)
            print("TRADE-BY-TRADE BREAKDOWN")
            print("-"*150)
            
            for idx, trade in enumerate(results['trades'], 1):
                entry_date = trade['entry_date']
                exit_date = trade['exit_date']
                duration_str = trade.get('duration', 'N/A')
                
                # Direction
                direction = "LONG" if trade['signal'] == 'BUY' else "SHORT"
                
                # Status
                status_str = "WIN" if trade['status'] == 'WIN' else ("LOSS" if trade['status'] == 'LOSS' else "OPEN")

                # Window info — dynamic
                wh = trade.get('window_hours', 12)
                wkey_str = trade.get('window_key', '')
                win_idx = wkey_str.split('-W')[-1] if '-W' in wkey_str else '?'
                window_label = f"{int(wh)}h window (W{win_idx})"
                
                # Line 1: Basic info + duration + window
                line1 = f"Trade {idx}: {status_str:5s} | {direction:6s} | Start: {entry_date.strftime('%d/%m/%y %H:%M')} - End: {exit_date.strftime('%d/%m/%y %H:%M')} | Duration: {duration_str:>8s} | {window_label}"
                
                # Line 2: Price details
                line2 = f"           Entry: {trade['entry_price']:10.4f} | SL: {trade['stop_loss']:10.4f} | TP: {trade['take_profit']:10.4f} | Actual RR: 1:{abs(trade['risk_reward']):.2f}"
                
                # Line 3: Exit and P/L
                line3 = f"           P/L: ${trade['pnl']:8.2f} | {trade['pnl_percentage']:+7.2f}% | Exit: {trade['exit_reason']:8s} | Size: {trade['position_size']:.8f}"
                
                print(line1)
                print(line2)
                print(line3)
