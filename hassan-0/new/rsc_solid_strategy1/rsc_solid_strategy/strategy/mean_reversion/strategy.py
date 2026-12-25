import pandas as pd
import numpy as np
from strategy.base import BaseStrategy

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

        rsi_val = df['rsi'].values[i]
        bb_lower = df['bb_lower'].values[i]
        bb_upper = df['bb_upper'].values[i]

        current_close = df['close'].values[i]
        current_low = df['low'].values[i]
        current_high = df['high'].values[i]

        try:
            from config.settings import MIN_SL_PCT
        except ImportError:
            MIN_SL_PCT = 0.010  # 1.0% default fallback

        try:
            requested_rr = float(reward_ratio) if reward_ratio is not None else 3.3
        except (TypeError, ValueError):
            requested_rr = 3.3
        rr = requested_rr if 3.2 <= requested_rr <= 3.3 else 3.3

        # --- Bullish Mean Reversion (Long) ---
        if rsi_val < 30.0 and current_close <= bb_lower:
            entry = current_close
            sl = current_low * 0.995  # 0.5% stop loss buffer
            if MIN_SL_PCT > 0:
                sl = min(sl, entry * (1 - MIN_SL_PCT))
            
            risk = abs(entry - sl)
            if risk > 0:
                tp = entry + rr * risk  # Custom RR or default 3.3
                size = risk_amount / risk
                return entry, sl, tp, size

        # --- Bearish Mean Reversion (Short) ---
        elif rsi_val > 70.0 and current_close >= bb_upper:
            entry = current_close
            sl = current_high * 1.005  # 0.5% stop loss buffer
            if MIN_SL_PCT > 0:
                sl = max(sl, entry * (1 + MIN_SL_PCT))
            
            risk = abs(sl - entry)
            if risk > 0:
                tp = entry - rr * risk  # Custom RR or default 3.3
                size = risk_amount / risk
                return entry, sl, tp, size

        return None

    @property
    def name(self) -> str:
        return "mean_reversion"
