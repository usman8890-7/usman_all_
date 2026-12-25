import pandas as pd
import numpy as np
import weakref

from strategy.structure import (
    detect_structure,
    is_rsc_bullish_bos,
    is_rsc_bearish_bos,
    is_rsc_choch,
)
from strategy.ob_fvg import detect_ob
from config.settings import RISK_PER_TRADE, MIN_SL_PCT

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




def calculate_adx(df, period=14):
    high = df['high']
    low = df['low']
    close = df['close']
    
    tr = pd.concat([
        high - low,
        (high - close.shift(1)).abs(),
        (low - close.shift(1)).abs()
    ], axis=1).max(axis=1)
    
    up = high - high.shift(1)
    down = low.shift(1) - low
    
    pos_dm = np.where((up > down) & (up > 0), up, 0.0)
    neg_dm = np.where((down > up) & (down > 0), down, 0.0)
    
    tr_smooth = pd.Series(tr).ewm(alpha=1/period, adjust=False).mean()
    pos_dm_smooth = pd.Series(pos_dm).ewm(alpha=1/period, adjust=False).mean()
    neg_dm_smooth = pd.Series(neg_dm).ewm(alpha=1/period, adjust=False).mean()
    
    tr_smooth = np.where(tr_smooth == 0, 1.0e-5, tr_smooth)
    di_plus = 100 * (pos_dm_smooth / tr_smooth)
    di_minus = 100 * (neg_dm_smooth / tr_smooth)
    
    denom = di_plus + di_minus
    denom = np.where(denom == 0, 1.0e-5, denom)
    
    dx = 100 * np.abs(di_plus - di_minus) / denom
    adx = pd.Series(dx).ewm(alpha=1/period, adjust=False).mean()
    return adx


def calculate_ema(df, period=200):
    return df['close'].ewm(span=period, adjust=False).mean()


def calculate_atr(df, period=14):
    high = df['high']
    low = df['low']
    close = df['close']
    tr = pd.concat([
        high - low,
        (high - close.shift(1)).abs(),
        (low - close.shift(1)).abs()
    ], axis=1).max(axis=1)
    return tr.rolling(window=period, min_periods=1).mean()


def calculate_dynamic_target(entry, sl, bos_level, reward_ratio=None):
    """
    Calculate the target using the final corrected RR decision table or user override.
    """
    risk = abs(entry - sl)
    if risk == 0:
        return None, 0

    if reward_ratio is not None:
        direction = 1 if entry > sl else -1
        tp = entry + direction * reward_ratio * risk
        if tp <= 0:
            return None, 0
        return tp, reward_ratio

    potential_reward = abs(bos_level - entry)
    base_rr = potential_reward / risk
    # print(f"[TARGET_CALC] Actual OB-BOS distance: 1:{base_rr:.2f} RR")

    if base_rr < 1.5:
        # Skip trades where structural reward is less than 1.5x risk
        return None, 0
    elif base_rr < 5.0:
        final_rr = base_rr
    elif base_rr < 10.0:
        final_rr = base_rr
    elif base_rr < 15.0:
        final_rr = 10.0
    else:
        final_rr = 15.0

    direction = 1 if entry > sl else -1
    tp = entry + direction * final_rr * risk
    return tp, final_rr


def generate_signal(df_1h, i, risk_per_trade=None, reward_ratio=None):
    """
    Generate a trade signal ONLY when:
      1. A fresh BOS (Break of Structure) is detected – the current candle is the
         very first candle to close past the key structural level.
      2. A confirmed Order Block (OB) with an embedded Fair Value Gap (FVG) exists
         in the lookback window.
      3. Trend Strength Filter: ADX >= 18.0 (filters out choppy rangebound phases).
      4. Rejection Wick Filter: BOS candle must not reject with >30% wick on breakout side.
      5. Unmitigated OB Filter: OB must not have been touched since its formation.

    If these conditions are not met, NO signal is returned.
    """
    # 0. ADX & EMA Trend Filters
    if 'adx' not in df_1h.columns:
        df_1h['adx'] = calculate_adx(df_1h, 14)
    if 'ema200' not in df_1h.columns:
        df_1h['ema200'] = calculate_ema(df_1h, 200)
    if 'atr14' not in df_1h.columns:
        df_1h['atr14'] = calculate_atr(df_1h, 14)

    # Cache raw numpy arrays using DataFrameCache to avoid dictionary / pandas series overhead in loop and prevent warning logs
    cache = _ARRAY_CACHE.get_cache(df_1h)
    if "_adx_arr" not in cache:
        cache["_adx_arr"] = df_1h['adx'].to_numpy()
        cache["_high_arr"] = df_1h.high.to_numpy()
        cache["_low_arr"] = df_1h.low.to_numpy()
        cache["_open_arr"] = df_1h.open.to_numpy()
        cache["_close_arr"] = df_1h.close.to_numpy()
        cache["_ema200_arr"] = df_1h['ema200'].to_numpy()
        cache["_atr14_arr"] = df_1h['atr14'].to_numpy()

    if cache["_adx_arr"][i] < 18.0:
        return None

    struct = detect_structure(df_1h, i)
    if not struct:
        return None

    last_h_wick  = struct['last_h_wick']
    last_h_index = struct['last_h_index']
    last_l_wick  = struct['last_l_wick']
    last_l_index = struct['last_l_index']

    # -----------------------------------------------------------------------
    # BULLISH SETUP
    # -----------------------------------------------------------------------
    if last_h_wick != -1 and is_rsc_bullish_bos(df_1h, last_h_wick, last_h_index, i):
        # Trend Filter: Price must be at or above 200 EMA for Long setups
        if cache["_close_arr"][i] < cache["_ema200_arr"][i]:
            return None

        # Filter: Rejection Wick Filter on BOS candle using cached numpy arrays
        bos_high = cache["_high_arr"][i]
        bos_low = cache["_low_arr"][i]
        bos_open = cache["_open_arr"][i]
        bos_close = cache["_close_arr"][i]
        candle_range = bos_high - bos_low
        if candle_range > 0:
            upper_wick = bos_high - max(bos_open, bos_close)
            if upper_wick / candle_range > 0.30:
                # print(f"[SIGNAL_SKIP] Bullish BOS at candle {i} – large upper wick rejection (>30%), skipping.")
                return None

        ob = detect_ob(df_1h, i)

        # STRICT: only trade if a confirmed bullish OB + FVG exists
        if ob is None or ob['type'] != 'bullish':
            # print(f"[SIGNAL_SKIP] Bullish BOS at candle {i} – no valid OB/FVG found, skipping.")
            return None

        # Filter: Unmitigated OB Filter
        ob_end_idx = ob['ob_index'] + 3
        if ob_end_idx < i and (df_1h.low.values[ob_end_idx:i] <= ob['high']).any():
            # print(f"[SIGNAL_SKIP] Bullish BOS at candle {i} - OB already mitigated, skipping.")
            return None

        # Entry: midpoint of the OB body (or top if OB is very tight)
        ob_size_pct = (ob['high'] - ob['low']) / ob['high']
        if ob_size_pct > 0.01:
            entry = ob['low'] + (ob['high'] - ob['low']) * 0.5
        else:
            entry = ob['high']

        sl        = ob['low']           # SL just below the OB low
        atr_val   = cache["_atr14_arr"][i]
        if atr_val > 0:
            sl = min(sl, entry - 0.25 * atr_val)

        if MIN_SL_PCT > 0:
            sl = min(sl, entry * (1 - MIN_SL_PCT))

        bos_level = last_h_wick         # Target aims towards (and past) the broken level

        tp, final_rr = calculate_dynamic_target(entry, sl, bos_level, reward_ratio)

    # -----------------------------------------------------------------------
    # BEARISH SETUP
    # -----------------------------------------------------------------------
    elif last_l_wick != -1 and is_rsc_bearish_bos(df_1h, last_l_wick, last_l_index, i):
        # Trend Filter: Price must be at or below 200 EMA for Short setups
        if cache["_close_arr"][i] > cache["_ema200_arr"][i]:
            return None

        # Filter: Rejection Wick Filter on BOS candle using cached numpy arrays
        bos_high = cache["_high_arr"][i]
        bos_low = cache["_low_arr"][i]
        bos_open = cache["_open_arr"][i]
        bos_close = cache["_close_arr"][i]
        candle_range = bos_high - bos_low
        if candle_range > 0:
            lower_wick = min(bos_open, bos_close) - bos_low
            if lower_wick / candle_range > 0.30:
                # print(f"[SIGNAL_SKIP] Bearish BOS at candle {i} – large lower wick rejection (>30%), skipping.")
                return None

        ob = detect_ob(df_1h, i)

        # STRICT: only trade if a confirmed bearish OB + FVG exists
        if ob is None or ob['type'] != 'bearish':
            # print(f"[SIGNAL_SKIP] Bearish BOS at candle {i} – no valid OB/FVG found, skipping.")
            return None

        # Filter: Unmitigated OB Filter
        ob_end_idx = ob['ob_index'] + 3
        if ob_end_idx < i and (df_1h.high.values[ob_end_idx:i] >= ob['low']).any():
            # print(f"[SIGNAL_SKIP] Bearish BOS at candle {i} - OB already mitigated, skipping.")
            return None

        # Entry: midpoint of the OB body (or bottom if OB is very tight)
        ob_size_pct = (ob['high'] - ob['low']) / ob['high']
        if ob_size_pct > 0.01:
            entry = ob['high'] - (ob['high'] - ob['low']) * 0.5
        else:
            entry = ob['low']

        sl        = ob['high']          # SL just above the OB high
        atr_val   = cache["_atr14_arr"][i]
        if atr_val > 0:
            sl = max(sl, entry + 0.25 * atr_val)

        if MIN_SL_PCT > 0:
            sl = max(sl, entry * (1 + MIN_SL_PCT))

        bos_level = last_l_wick         # Target aims towards (and past) the broken level

        tp, final_rr = calculate_dynamic_target(entry, sl, bos_level, reward_ratio)

    else:
        return None

    # Sanity checks
    if tp is None:
        return None

    sl_amount = abs(entry - sl)
    if sl_amount == 0:
        return None

    risk_amount = risk_per_trade if risk_per_trade is not None else RISK_PER_TRADE
    size = risk_amount / sl_amount
    return entry, sl, tp, size
