import numpy as np
import weakref
from strategy.base import BaseStrategy

try:
    from config.settings import MIN_SL_PCT
except ImportError:
    MIN_SL_PCT = 0.003

class DataFrameCache:
    def __init__(self):
        self._data = {}

    def get_cache(self, df):
        df_id = id(df)
        if df_id in self._data:
            ref, cache = self._data[df_id]
            if ref() is df:
                return cache
            self._data.pop(df_id, None)
        
        cache = {}
        def cleanup(r):
            self._data.pop(df_id, None)
        try:
            self._data[df_id] = (weakref.ref(df, cleanup), cache)
        except TypeError:
            self._data[df_id] = (lambda: df, cache)
        return cache

_ARRAY_CACHE = DataFrameCache()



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

        # Cache raw numpy arrays using DataFrameCache to avoid dictionary / pandas series overhead in loop and prevent warning logs
        cache = _ARRAY_CACHE.get_cache(df)
        if "_lows_arr" not in cache:
            cache["_lows_arr"] = df.low.values
            cache["_highs_arr"] = df.high.values
            cache["_opens_arr"] = df.open.values
            cache["_closes_arr"] = df.close.values

        lows = cache["_lows_arr"]
        highs = cache["_highs_arr"]
        opens = cache["_opens_arr"]
        closes = cache["_closes_arr"]

        current_open = opens[i]
        current_high = highs[i]
        current_low = lows[i]
        current_close = closes[i]

        # Scan previous 20 candles (excluding current index i)
        recent_low = np.min(lows[i-21:i-1])
        recent_high = np.max(highs[i-21:i-1])

        rr = reward_ratio if reward_ratio is not None else 4.3

        global_min_sl = MIN_SL_PCT


        # --- Bullish Sweep Reversal (Long) ---
        if current_low < recent_low and current_close > recent_low:
            if current_close > current_open:  # Confirm green close
                entry = current_close
                sl = current_low
                # Apply protective SL floor
                if global_min_sl > 0:
                    sl = min(sl, entry * (1 - global_min_sl))
                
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
                if global_min_sl > 0:
                    sl = max(sl, entry * (1 + global_min_sl))
                
                risk = abs(sl - entry)
                if risk > 0:
                    tp = entry - rr * risk  # Custom RR or default 4.3
                    size = risk_amount / risk
                    return entry, sl, tp, size

        return None

    @property
    def name(self) -> str:
        return "liquidity_sweep_reversal"
