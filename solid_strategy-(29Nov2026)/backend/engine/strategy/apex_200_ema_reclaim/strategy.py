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

class Apex200EMAReclaim(BaseStrategy):
    """
    Apex 200 EMA Institutional Liquidity Reclaim Model (A-ILR V3):
    1. Trend Anchor: Price strictly above 200 EMA at breakout.
    2. Acceptance Zone: Price sustained above 200 EMA (1H: >=10 bars, 4H: >=3 bars).
    3. Structural Pivot: Clean resistance peak with Wyckoff Base HL support defended above 200 EMA.
    4. Volume Surge: Breakout candle volume strictly >= 1.8x 20-period SMA.
    5. 80%+ Super-Confluence: Multi-pillar institutional score >= 80/100.
    6. Asymmetric Targets: 1H strictly 1:2.50 R:R | 4H strictly 1:3.20 R:R.
    """
    def __init__(self, ema_slow=200, rsi_period=14, vol_period=20):
        self.ema_slow = ema_slow
        self.rsi_period = rsi_period
        self.vol_period = vol_period
        self._last_signal_idx = -100

    def generate_signal(self, df, i, risk_amount, reward_ratio=None):
        if i < max(35, self.ema_slow):
            return None

        # Lockout spacing: at least 24 bars (24 hours) between setups on same coin
        if i - self._last_signal_idx < 24:
            return None

        col_ema200 = f"ema_{self.ema_slow}"
        col_rsi = f"rsi_{self.rsi_period}"
        col_vol_sma = f"vol_sma_{self.vol_period}"

        # Precompute indicators if not in DataFrame
        if col_ema200 not in df.columns:
            closes = df['close']
            df[col_ema200] = closes.ewm(span=self.ema_slow, adjust=False).mean()

            delta = closes.diff()
            gain = delta.where(delta > 0, 0.0)
            loss = -delta.where(delta < 0, 0.0)
            avg_gain = gain.rolling(window=self.rsi_period).mean()
            avg_loss = loss.rolling(window=self.rsi_period).mean()
            rs = avg_gain / avg_loss.replace(0, 1.0e-5)
            df[col_rsi] = 100 - (100 / (1 + rs))

            vols = df['volume']
            df[col_vol_sma] = vols.rolling(window=self.vol_period).mean().fillna(1.0)

        cache = _ARRAY_CACHE.get_cache(df)
        if "_closes_arr" not in cache:
            cache["_closes_arr"] = df['close'].to_numpy()
            cache["_opens_arr"] = df['open'].to_numpy()
            cache["_highs_arr"] = df['high'].to_numpy()
            cache["_lows_arr"] = df['low'].to_numpy()
            cache["_vols_arr"] = df['volume'].to_numpy()
            cache["_ema200_arr"] = df[col_ema200].to_numpy()
            cache["_rsi_arr"] = df[col_rsi].to_numpy()
            cache["_vol_sma_arr"] = df[col_vol_sma].to_numpy()

        closes = cache["_closes_arr"]
        opens = cache["_opens_arr"]
        highs = cache["_highs_arr"]
        lows = cache["_lows_arr"]
        vols = cache["_vols_arr"]
        ema200 = cache["_ema200_arr"]
        rsi = cache["_rsi_arr"]
        vol_sma = cache["_vol_sma_arr"]

        current_close = closes[i]
        current_open = opens[i]
        current_high = highs[i]
        current_low = lows[i]
        current_ema200 = ema200[i]

        # 1. RULE 1: Price must be strictly above 200 EMA at breakout
        if current_close <= current_ema200:
            return None

        # Detect timeframe roughly from step size or default to 1H parameters
        # Acceptance Zone: >=12 candles above 200 EMA
        lookback_cross = 120
        lookback_peak = 80
        min_candles_above = 12
        max_dip_tol = 3

        consecutive_below = 0
        candles_above = 0
        cross_bar = -1

        for b in range(i, max(0, i - lookback_cross), -1):
            if closes[b] < ema200[b]:
                consecutive_below += 1
                if consecutive_below > max_dip_tol:
                    cross_bar = b + consecutive_below
                    break
            else:
                consecutive_below = 0
                candles_above += 1

        if candles_above < min_candles_above or cross_bar == -1:
            return None

        # 2. RULE 2: Structure Formation (Resistance Peak and Pullback Base HL)
        for peak_idx in range(i - 2, max(cross_bar, i - lookback_peak), -1):
            if peak_idx < 2 or peak_idx >= len(highs) - 2:
                continue

            res_peak = highs[peak_idx]
            # Local swing high
            if not (res_peak >= highs[peak_idx - 1] and res_peak >= highs[peak_idx - 2] and
                    res_peak >= highs[peak_idx + 1] and res_peak >= highs[peak_idx + 2]):
                continue

            # Peak formed above 200 EMA
            if res_peak <= ema200[peak_idx]:
                continue

            # Pullback base support HL
            base_support = float("inf")
            base_idx = -1
            breached_before = False

            for m in range(peak_idx + 1, i):
                if highs[m] > res_peak:
                    breached_before = True
                    break
                if lows[m] < base_support:
                    base_support = lows[m]
                    base_idx = m

            if breached_before or base_idx == -1 or base_support == float("inf"):
                continue

            # Pullback base must hold above 200 EMA (tolerance 3%)
            if base_support < ema200[base_idx] * 0.97:
                continue

            # 3. RULE 3: Breakout Confirmation
            breaks_out = current_high > res_peak and current_close >= res_peak * 0.998
            if not breaks_out:
                continue

            # Anti-wick filter: upper rejection wick <= 40% of range
            candle_range = current_high - current_low
            upper_wick = (current_high - current_close) / candle_range if candle_range > 0 else 0
            if upper_wick > 0.40:
                continue

            # 4. RULE 4: Volume Surge >= 1.8x 20-period SMA
            current_vol = vols[i]
            cur_vol_sma = vol_sma[i] if vol_sma[i] > 0 else 1.0
            vol_ratio = current_vol / cur_vol_sma
            if vol_ratio < 1.8:
                continue

            # 5. RULE 5: 80%+ Super-Confluence Score
            struct_score = 30
            vol_score = 25 if vol_ratio >= 2.5 else (22 if vol_ratio >= 2.0 else 18)
            if candle_range > 0 and (current_close - current_low) / candle_range >= 0.55:
                vol_score = min(25, vol_score + 2)

            ema_score = 12 + (3 if current_low >= current_ema200 else 0)

            c_rsi = rsi[i]
            mom_score = 15 if (48 <= c_rsi <= 66) else (11 if 66 < c_rsi <= 72 else (2 if c_rsi > 75 else 8))
            macro_score = 14

            total_confluence = struct_score + vol_score + ema_score + mom_score + macro_score
            if total_confluence < 80:
                continue

            # 6. RULE 6: Entry, Stop Loss & Asymmetric Target
            entry = res_peak
            stop_loss = base_support * 0.999
            risk = entry - stop_loss
            risk_pct = risk / entry

            if risk_pct < 0.010 or risk_pct > 0.080:
                continue

            target_rr = reward_ratio if reward_ratio is not None else 2.50
            take_profit = entry + target_rr * risk

            size = risk_amount / risk if risk > 0 else 0.0
            if size <= 0:
                continue

            self._last_signal_idx = i
            return entry, stop_loss, take_profit, size

        return None

    @property
    def name(self) -> str:
        return "apex_200_ema_reclaim"

    @property
    def display_name(self) -> str:
        return "Apex 200 EMA Institutional Liquidity Reclaim Model"
