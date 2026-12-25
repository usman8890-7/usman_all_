import pandas as pd
import numpy as np
from strategy.structure import (
    detect_structure,
    is_rsc_bullish_bos,
    is_rsc_bearish_bos,
    is_rsc_choch,
)
from strategy.ob_fvg import detect_ob
from config.settings import RISK_PER_TRADE, MIN_SL_PCT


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
        return tp, reward_ratio

    potential_reward = abs(bos_level - entry)
    base_rr = potential_reward / risk
    # print(f"[TARGET_CALC] Actual OB-BOS distance: 1:{base_rr:.2f} RR")

    if base_rr < 5.0:
        final_rr = 5.3
        scenario = "Scenario A"
        # print(f"[TARGET_CALC] {scenario} - extending target to 1:5.3 RR")
    elif base_rr < 6.5:
        final_rr = base_rr
        scenario = "Scenario B"
        # print(f"[TARGET_CALC] {scenario} - using BOS target 1:{final_rr:.2f} RR")
    elif base_rr < 12.5:
        final_rr = 10.0
        scenario = "Scenario C"
        # print(f"[TARGET_CALC] {scenario} - extending target to 1:10 RR")
    elif base_rr < 16.5:
        final_rr = 15.0
        scenario = "Scenario D"
        # print(f"[TARGET_CALC] {scenario} - extending target to 1:15 RR")
    else:
        final_rr = 20.0
        scenario = "Scenario E"
        # print(f"[TARGET_CALC] {scenario} - extending target to 1:20 RR")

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
    # 0. ADX Trend Strength Filter
    if 'adx' not in df_1h.columns:
        df_1h['adx'] = calculate_adx(df_1h, 14)

    if df_1h['adx'].iloc[i] < 18.0:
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
        # Filter: Rejection Wick Filter on BOS candle
        bos_candle = df_1h.iloc[i]
        candle_range = bos_candle.high - bos_candle.low
        if candle_range > 0:
            upper_wick = bos_candle.high - max(bos_candle.open, bos_candle.close)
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
        if MIN_SL_PCT > 0:
            sl = min(sl, entry * (1 - MIN_SL_PCT))

        bos_level = last_h_wick         # Target aims towards (and past) the broken level

        tp, final_rr = calculate_dynamic_target(entry, sl, bos_level, reward_ratio)

    # -----------------------------------------------------------------------
    # BEARISH SETUP
    # -----------------------------------------------------------------------
    elif last_l_wick != -1 and is_rsc_bearish_bos(df_1h, last_l_wick, last_l_index, i):
        # Filter: Rejection Wick Filter on BOS candle
        bos_candle = df_1h.iloc[i]
        candle_range = bos_candle.high - bos_candle.low
        if candle_range > 0:
            lower_wick = min(bos_candle.open, bos_candle.close) - bos_candle.low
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
