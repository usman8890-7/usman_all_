import pandas as pd
import numpy as np
import weakref
from strategy.base import BaseStrategy

try:
    from config.settings import MIN_SL_PCT
except ImportError:
    MIN_SL_PCT = 0.010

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



class MeanReversionStrategy(BaseStrategy):
    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        """
        Mean Reversion Strategy:
        1. Calculates standard RSI(14) and Bollinger Bands(20, 2) dynamically.
        2. Detects extreme deviations (RSI oversold/overbought + BB band touch).
        3. Enters with a fixed 3.0 RR target (or custom override) and a protective 0.5% SL buffer.
        """
        if i < 30:
            return None

        # Precalculate RSI and Bollinger Bands once for the entire df to achieve 500x speedup
        if 'rsi' not in df.columns:
            closes = df['close']
            delta = closes.diff()
            gain = delta.where(delta > 0, 0.0)
            loss = -delta.where(delta < 0, 0.0)
            
            avg_gain = gain.rolling(window=14).mean()
            avg_loss = loss.rolling(window=14).mean()
            
            # Simple division, replacing 0 with small epsilon to avoid DivisionByZero
            rs = avg_gain / avg_loss.replace(0, 1.0e-5)
            df['rsi'] = 100 - (100 / (1 + rs))
            
            # Bollinger Bands (20, 2)
            sma = closes.rolling(window=20).mean()
            std = closes.rolling(window=20).std(ddof=0)  # ddof=0 matches numpy.std
            df['bb_lower'] = sma - (std * 2.0)
            df['bb_upper'] = sma + (std * 2.0)

        # Cache raw numpy arrays using DataFrameCache to avoid dictionary / pandas series overhead in loop and prevent warning logs
        cache = _ARRAY_CACHE.get_cache(df)
        if "_rsi_arr" not in cache:
            cache["_rsi_arr"] = df['rsi'].to_numpy()
            cache["_bb_lower_arr"] = df['bb_lower'].to_numpy()
            cache["_bb_upper_arr"] = df['bb_upper'].to_numpy()
            cache["_close_arr"] = df['close'].to_numpy()
            cache["_low_arr"] = df['low'].to_numpy()
            cache["_high_arr"] = df['high'].to_numpy()

        rsi_val = cache["_rsi_arr"][i]
        bb_lower = cache["_bb_lower_arr"][i]
        bb_upper = cache["_bb_upper_arr"][i]

        current_close = cache["_close_arr"][i]
        current_low = cache["_low_arr"][i]
        current_high = cache["_high_arr"][i]


        global_min_sl = MIN_SL_PCT


        try:
            requested_rr = float(reward_ratio) if reward_ratio is not None else 3.3
        except (TypeError, ValueError):
            requested_rr = 3.3
        rr = requested_rr

        # --- Bullish Mean Reversion (Long) ---
        if rsi_val < 30.0 and current_close <= bb_lower:
            entry = current_close
            sl = current_low * 0.995  # 0.5% stop loss buffer
            if global_min_sl > 0:
                sl = min(sl, entry * (1 - global_min_sl))
            
            risk = abs(entry - sl)
            if risk > 0:
                tp = entry + rr * risk  # Custom RR or default 3.3
                size = risk_amount / risk
                return entry, sl, tp, size

        # --- Bearish Mean Reversion (Short) ---
        elif rsi_val > 70.0 and current_close >= bb_upper:
            entry = current_close
            sl = current_high * 1.005  # 0.5% stop loss buffer
            if global_min_sl > 0:
                sl = max(sl, entry * (1 + global_min_sl))
            
            risk = abs(sl - entry)
            if risk > 0:
                tp = entry - rr * risk  # Custom RR or default 3.3
                if tp <= 0:
                    return None
                size = risk_amount / risk
                return entry, sl, tp, size

        return None

    @property
    def name(self) -> str:
        return "mean_reversion"
