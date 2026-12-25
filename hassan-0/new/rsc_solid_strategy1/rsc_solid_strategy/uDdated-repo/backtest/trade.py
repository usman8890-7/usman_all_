class Trade:
    def __init__(self, entry, sl, tp, size, pair=None, entry_timestamp=None, entry_unix_ts=None):
        self.pair = pair
        self.entry = entry
        self.original_sl = sl
        self.sl = sl
        self.tp = tp
        self.size = size
        self.original_size = size
        self.is_long = entry > sl
        self.risk = abs(entry - sl)
        self.initial_risk_amount = self.risk * self.size
        self.realized_profit = 0.0
        self.breakeven_triggered = False  # Keep for compatibility but don't use
        self.partial_exits = []
        self.result = None
        self.exit_price = 0
        self.rr_ratio = abs((tp - entry) / self.risk) if self.risk else 0
        self.actual_rr = 0
        self.entry_timestamp = entry_timestamp
        self.entry_unix_ts = entry_unix_ts
        self.exit_timestamp = None
        self.exit_unix_ts = None
        self.balance_after = None
        
        # Order IDs for live trading
        self.entry_order_id = None
        self.sl_order_id = None
        self.tp_order_id = None
        self.entry_filled = False

    def check_partial_exit(self, current_price):
        partial_level = self.get_partial_level()
        if partial_level is None or self.size <= 0 or any(exit['type'] == 'partial' for exit in self.partial_exits):
            return None

        if self.is_long and current_price >= partial_level:
            partial_size = self.size * 0.5
            profit = partial_size * (partial_level - self.entry)
            self.size -= partial_size
            self.realized_profit += profit
            self.partial_exits.append({
                'type': 'partial',
                'size': partial_size,
                'price': partial_level,
                'rr_level': abs(partial_level - self.entry) / self.risk
            })
            # print(f"[PARTIAL_EXIT] 50% booked at 1:{abs(partial_level - self.entry) / self.risk:.1f} RR | Remaining size: {self.size:.6f}")
            return {'size': partial_size, 'profit': profit}

        if not self.is_long and current_price <= partial_level:
            partial_size = self.size * 0.5
            profit = partial_size * (self.entry - partial_level)
            self.size -= partial_size
            self.realized_profit += profit
            self.partial_exits.append({
                'type': 'partial',
                'size': partial_size,
                'price': partial_level,
                'rr_level': abs(self.entry - partial_level) / self.risk
            })
            # print(f"[PARTIAL_EXIT] 50% booked at 1:{abs(self.entry - partial_level) / self.risk:.1f} RR | Remaining size: {self.size:.6f}")
            return {'size': partial_size, 'profit': profit}

        return None

    def get_partial_level(self):
        if self.rr_ratio >= 20.0:
            half_rr = 10.0
        elif self.rr_ratio >= 15.0:
            half_rr = 7.5
        else:
            return None

        return self.entry + half_rr * self.risk if self.is_long else self.entry - half_rr * self.risk

    def is_loss_hit(self, current_high, current_low):
        if self.is_long:
            return current_low <= self.sl
        return current_high >= self.sl

    def is_tp_hit(self, current_high, current_low):
        if self.is_long:
            return current_high >= self.tp
        return current_low <= self.tp

    def remaining_profit_at_tp(self):
        if self.is_long:
            return self.size * (self.tp - self.entry)
        return self.size * (self.entry - self.tp)

    def loss_at_sl(self):
        if self.is_long:
            return self.size * (self.sl - self.entry)
        return self.size * (self.entry - self.sl)

    def close_at_price(self, exit_price):
        if self.is_long:
            return self.size * (exit_price - self.entry)
        return self.size * (self.entry - exit_price)

    def finalize_actual_rr(self):
        """Compute actual R:R based on realized_profit vs initial risk amount."""
        if self.initial_risk_amount:
            self.actual_rr = self.realized_profit / self.initial_risk_amount
        else:
            self.actual_rr = 0
