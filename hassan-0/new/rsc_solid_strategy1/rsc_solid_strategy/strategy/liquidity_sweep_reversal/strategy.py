import numpy as np
from strategy.base import BaseStrategy

class LiquiditySweepReversalStrategy(BaseStrategy):
    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        """
        Liquidity Sweep Reversal Strategy:
        1. Identifies sweeps of key 20-candle high/low wicks.
        2. Validates reversals via candle body closes back inside range.
        3. Enters with a fixed 4.0 RR target (or custom override) and protective SL floors.
        """
        if i < 25:
            return None

        # Convert to numpy arrays for fast lookups
        lows = df.low.values
        highs = df.high.values
        opens = df.open.values
        closes = df.close.values

        current_open = opens[i]
        current_high = highs[i]
        current_low = lows[i]
        current_close = closes[i]

        # Scan previous 20 candles (excluding current index i)
        recent_low = np.min(lows[i-21:i-1])
        recent_high = np.max(highs[i-21:i-1])

        rr = reward_ratio if reward_ratio is not None else 4.3

        try:
            from config.settings import MIN_SL_PCT
        except ImportError:
            MIN_SL_PCT = 0.003  # 0.3% default fallback

        # --- Bullish Sweep Reversal (Long) ---
        if current_low < recent_low and current_close > recent_low:
            if current_close > current_open:  # Confirm green close
                entry = current_close
                sl = current_low
                # Apply protective SL floor
                if MIN_SL_PCT > 0:
                    sl = min(sl, entry * (1 - MIN_SL_PCT))
                
                risk = abs(entry - sl)
                if risk > 0:
                    tp = entry + rr * risk  # Custom RR or default 4.3
                    size = risk_amount / risk
                    return entry, sl, tp, size

        # --- Bearish Sweep Reversal (Short) ---
        elif current_high > recent_high and current_close < recent_high:
            if current_close < current_open:  # Confirm red close
                entry = current_close
                sl = current_high
                # Apply protective SL floor
                if MIN_SL_PCT > 0:
                    sl = max(sl, entry * (1 + MIN_SL_PCT))
                
                risk = abs(sl - entry)
                if risk > 0:
                    tp = entry - rr * risk  # Custom RR or default 4.3
                    size = risk_amount / risk
                    return entry, sl, tp, size

        return None

    @property
    def name(self) -> str:
        return "liquidity_sweep_reversal"
