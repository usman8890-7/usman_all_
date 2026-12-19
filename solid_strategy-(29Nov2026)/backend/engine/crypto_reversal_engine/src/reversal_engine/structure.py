import numpy as np
import pandas as pd
from .models import Swing, Regime


def detect_and_classify_structure(df):
    """
    Refined Structure Concept (RSC) — Candle-by-Candle Structure & Trend Tracker.
    
    Strict Institutional OHLC Body & Wick Rules:
    1. Uptrend Pullback Start & Validity:
       - Starts when a subsequent candle closes its BODY strictly below the previous candle's lower wick:
         (c_close < prev_low).
       - VALIDITY: The candle's body and wick must NOT exceed previous candle's high:
         (c_high <= prev_high and c_bhigh <= prev_high).
       - INVALID CASE (Wick Touch Only): If lower wick sweeps below previous lower wick
         without body close (c_close >= prev_low), it is IGNORED (trend continuation).
         
    2. Higher Low (HL) BOS Confirmation:
       - The lowest point reached during pullback is only a CANDIDATE HL.
       - Deepest candle between previous HH and BOS breakout is locked as Confirmed HL.
       
    3. Same-Candle Dual Sweep / Expansion Invalidation:
       - If a single candle during pullback creates a low and simultaneously sweeps/breaks above candidate HH:
         Candidate HH & HL are invalidated and treated as trend continuation, keeping prior HL as anchor.
       
    4. Downtrend (Exact Mirror):
       - Pullback starts when candle closes BODY strictly above previous candle's upper wick:
         (c_close > prev_high) with c_low >= prev_low.
       - Bearish BOS locks highest candle during pullback as Confirmed LH.
       
    5. CHoCH (Trend Reversal Shift):
       - Bearish CHoCH: Candle BODY strictly closes below last confirmed HL BODY -> Flips to BEARISH.
       - Bullish CHoCH: Candle BODY strictly closes above last confirmed LH BODY (or wick breaks) -> Flips to BULLISH.
       
    6. Equal-Body Tie-Breaker:
       - When candidate pivot candles have equal bodies, the candle with the longer wick wins.
    """
    n = len(df)
    if n < 5:
        return []

    opens = df.open.values
    highs = df.high.values
    lows = df.low.values
    closes = df.close.values
    body_highs = df.body_high.values if 'body_high' in df else np.maximum(opens, closes)
    body_lows = df.body_low.values if 'body_low' in df else np.minimum(opens, closes)
    timestamps = df.timestamp.values if 'timestamp' in df else df.index.values

    swings = []

    # Initialize anchor
    init_window = min(15, max(4, n // 2)) if n >= 8 else min(4, n)
    min_idx = int(np.argmin(lows[:init_window]))
    max_idx = int(np.argmax(highs[:init_window]))

    confirmed_hl_stack = []
    confirmed_lh_stack = []

    if min_idx < max_idx:
        current_trend = 'bullish'
        last_l = Swing(min_idx, timestamps[min_idx], 'low', float(body_lows[min_idx]), float(lows[min_idx]), 'L')
        swings.append(last_l)
        confirmed_hl_stack.append(last_l)
        last_confirmed_hl = last_l
        last_confirmed_lh = None
        highest_candle_idx = min_idx
        pullback_active = False
        candidate_h_idx = None
        candidate_hl_idx = None
        start_i = min_idx + 1
    else:
        current_trend = 'bearish'
        last_h = Swing(max_idx, timestamps[max_idx], 'high', float(body_highs[max_idx]), float(highs[max_idx]), 'H')
        swings.append(last_h)
        confirmed_lh_stack.append(last_h)
        last_confirmed_lh = last_h
        last_confirmed_hl = None
        lowest_candle_idx = max_idx
        pullback_active = False
        candidate_l_idx = None
        candidate_lh_idx = None
        start_i = max_idx + 1

    for i in range(start_i, n):
        c_open = opens[i]
        c_high = highs[i]
        c_low = lows[i]
        c_close = closes[i]
        c_bhigh = body_highs[i]
        c_blow = body_lows[i]
        ts = timestamps[i]

        prev_i = i - 1
        prev_high = highs[prev_i]
        prev_low = lows[prev_i]
        prev_bhigh = body_highs[prev_i]
        prev_blow = body_lows[prev_i]

        # ============================================================
        # 1. UPTREND LOGIC
        # ============================================================
        if current_trend == 'bullish':
            # --- Bearish CHoCH: Candle BODY strictly closes below last confirmed HL BODY ---
            if last_confirmed_hl is not None and c_close < last_confirmed_hl.body_price:
                current_trend = 'bearish'
                peak_idx = candidate_h_idx if candidate_h_idx is not None else highest_candle_idx
                if peak_idx is not None:
                    if not swings or swings[-1].index != peak_idx:
                        peak_swing = Swing(peak_idx, timestamps[peak_idx], 'high', float(body_highs[peak_idx]), float(highs[peak_idx]), 'HH')
                        swings.append(peak_swing)
                    else:
                        peak_swing = swings[-1]
                    last_confirmed_lh = peak_swing
                    confirmed_lh_stack = [peak_swing]

                lowest_candle_idx = i
                pullback_active = False
                candidate_l_idx = None
                candidate_lh_idx = None
                continue

            if not pullback_active:
                if c_bhigh > body_highs[highest_candle_idx]:
                    highest_candle_idx = i
                elif abs(c_bhigh - body_highs[highest_candle_idx]) <= 0.5 and c_high > highs[highest_candle_idx]:
                    highest_candle_idx = i

                # RSC Rule (GEMINI.md 1.A): Subsequent candle must close BODY strictly below peak expansion candle's lower wick (c_close < lows[highest_candle_idx])
                # AND not break above current expansion peak high (c_high <= highs[highest_candle_idx])
                is_valid_pullback_start = (c_close < lows[highest_candle_idx]) and (c_high <= highs[highest_candle_idx])

                if is_valid_pullback_start:
                    pullback_active = True
                    candidate_h_idx = highest_candle_idx
                    candidate_hl_idx = i
                    confirmed_h_swing = Swing(candidate_h_idx, timestamps[candidate_h_idx], 'high', float(body_highs[candidate_h_idx]), float(highs[candidate_h_idx]), 'HH' if len(swings) > 1 else 'H')
                    swings.append(confirmed_h_swing)
            else:
                h_wick = highs[candidate_h_idx]
                h_body = body_highs[candidate_h_idx]

                # STRICT BODY CLOSE FOR BULLISH BOS (GEMINI.md 1.B: Wick sweeps without body close are ignored as new HH)
                if c_close > h_body:
                    # Single Giant Candle Dual-Sweep: breaks above H and simultaneously sweeps below candidate HL
                    is_dual_sweep = (c_low < lows[candidate_hl_idx]) and (c_high > highs[candidate_h_idx])
                    if is_dual_sweep:
                        reclaimed = False
                        if i + 1 < n and closes[i + 1] < lows[i]:
                            reclaimed = True

                        if not reclaimed:
                            if confirmed_h_swing in swings:
                                swings.remove(confirmed_h_swing)
                            highest_candle_idx = i
                            candidate_h_idx = None
                            candidate_hl_idx = None
                            pullback_active = False
                            continue
                    else:
                        # Valid Bullish BOS: Find DEEPEST BODY candle between candidate_h_idx and breakout candle i
                        deepest_idx = candidate_hl_idx
                        for k in range(candidate_h_idx + 1, i):
                            # Deepest body candle wins! (If bodies are equal within $1, longer wick wins)
                            if body_lows[k] < body_lows[deepest_idx] - 0.5:
                                deepest_idx = k
                            elif abs(body_lows[k] - body_lows[deepest_idx]) <= 0.5 and lows[k] < lows[deepest_idx]:
                                deepest_idx = k

                        hl_swing = Swing(deepest_idx, timestamps[deepest_idx], 'low', float(body_lows[deepest_idx]), float(lows[deepest_idx]), 'HL')
                        swings.append(hl_swing)
                        last_confirmed_hl = hl_swing
                        confirmed_hl_stack.append(hl_swing)

                        highest_candle_idx = i
                        candidate_h_idx = None
                        candidate_hl_idx = None
                        pullback_active = False
                else:
                    if body_lows[i] < body_lows[candidate_hl_idx] - 1e-4:
                        candidate_hl_idx = i
                    elif abs(body_lows[i] - body_lows[candidate_hl_idx]) <= 1e-4 and lows[i] < lows[candidate_hl_idx]:
                        candidate_hl_idx = i

        # ============================================================
        # 2. DOWNTREND LOGIC
        # ============================================================
        elif current_trend == 'bearish':
            # --- Bullish CHoCH: Candle BODY strictly closes above last confirmed LH BODY (Strict Body Close ONLY!) ---
            is_choch_break = False
            if last_confirmed_lh is not None:
                if c_close > last_confirmed_lh.body_price:
                    is_choch_break = True

            if is_choch_break:
                current_trend = 'bullish'
                trough_idx = candidate_l_idx if candidate_l_idx is not None else lowest_candle_idx
                if trough_idx is not None:
                    if not swings or swings[-1].index != trough_idx:
                        ll_swing = Swing(trough_idx, timestamps[trough_idx], 'low', float(body_lows[trough_idx]), float(lows[trough_idx]), 'LL')
                        swings.append(ll_swing)
                    else:
                        ll_swing = swings[-1]
                    last_confirmed_hl = ll_swing
                    confirmed_hl_stack = [ll_swing]

                highest_candle_idx = i
                pullback_active = False
                candidate_h_idx = None
                candidate_hl_idx = None
                continue

            if not pullback_active:
                if body_lows[i] < body_lows[lowest_candle_idx]:
                    lowest_candle_idx = i
                elif body_lows[i] == body_lows[lowest_candle_idx] and lows[i] < lows[lowest_candle_idx]:
                    lowest_candle_idx = i

                # RSC Rule (GEMINI.md 1.A): Subsequent candle must close BODY strictly above trough expansion candle's upper wick (c_close > highs[lowest_candle_idx])
                # AND not break below current expansion trough low (c_low >= lows[lowest_candle_idx])
                is_valid_pullback_start = (c_close > highs[lowest_candle_idx]) and (c_low >= lows[lowest_candle_idx])

                if is_valid_pullback_start:
                    pullback_active = True
                    candidate_l_idx = lowest_candle_idx
                    candidate_lh_idx = i
            else:
                l_wick = lows[candidate_l_idx]
                l_body = body_lows[candidate_l_idx]

                # STRICT BODY CLOSE FOR BEARISH BOS (GEMINI.md 1.B: Wick sweeps without body close are ignored as new LL)
                if c_close < l_body:
                    # Single Giant Candle Dual-Sweep: breaks below L and simultaneously sweeps above candidate LH
                    is_dual_sweep = (c_high > highs[candidate_lh_idx]) and (c_low < lows[candidate_l_idx])
                    if is_dual_sweep:
                        # Instant Reclaim Check: If next candle immediately reclaims with body close beyond this candle's wick, keep valid!
                        reclaimed = False
                        if i + 1 < n and closes[i + 1] > highs[i]:
                            reclaimed = True

                        if not reclaimed:
                            lowest_candle_idx = i
                            candidate_l_idx = None
                            candidate_lh_idx = None
                            pullback_active = False
                            continue

                    # Valid Bearish BOS: Highest BODY candle during pullback
                    highest_idx = candidate_lh_idx
                    for k in range(candidate_l_idx + 1, i):
                        if body_highs[k] > body_highs[highest_idx] + 0.5:
                            highest_idx = k
                        elif abs(body_highs[k] - body_highs[highest_idx]) <= 0.5 and highs[k] > highs[highest_idx]:
                            highest_idx = k

                    ll_swing = Swing(candidate_l_idx, timestamps[candidate_l_idx], 'low', float(body_lows[candidate_l_idx]), float(lows[candidate_l_idx]), 'LL')
                    swings.append(ll_swing)

                    lh_swing = Swing(highest_idx, timestamps[highest_idx], 'high', float(body_highs[highest_idx]), float(highs[highest_idx]), 'LH')
                    swings.append(lh_swing)
                    last_confirmed_lh = lh_swing
                    confirmed_lh_stack.append(lh_swing)

                    lowest_candle_idx = i
                    candidate_l_idx = None
                    candidate_lh_idx = None
                    pullback_active = False
                else:
                    if body_highs[i] > body_highs[candidate_lh_idx] + 1e-4:
                        candidate_lh_idx = i
                    elif abs(body_highs[i] - body_highs[candidate_lh_idx]) <= 1e-4 and highs[i] > highs[candidate_lh_idx]:
                        candidate_lh_idx = i

    # Clean same-type consecutive swings
    clean_swings = []
    for s in swings:
        if clean_swings and clean_swings[-1].kind == s.kind:
            if s.kind == 'high' and s.body_price >= clean_swings[-1].body_price:
                clean_swings[-1] = s
            elif s.kind == 'low' and s.body_price <= clean_swings[-1].body_price:
                clean_swings[-1] = s
        else:
            clean_swings.append(s)

    return clean_swings


def detect_fractal_swings(df, window=3):
    """
    Detects local pivot highs and lows (Fractal pivots) matching chart patterns.
    """
    n = len(df)
    if n < window * 2 + 1:
        return []
    highs = df.high.values
    lows = df.low.values
    opens = df.open.values
    closes = df.close.values
    timestamps = df.timestamp.values if 'timestamp' in df else df.index.values

    body_highs = np.maximum(opens, closes)
    body_lows = np.minimum(opens, closes)

    swings = []
    for i in range(window, n - window):
        if all(lows[i] <= lows[i - k] and lows[i] <= lows[i + k] for k in range(1, window + 1)):
            swings.append(Swing(i, timestamps[i], 'low', float(body_lows[i]), float(lows[i]), 'L'))
        if all(highs[i] >= highs[i - k] and highs[i] >= highs[i + k] for k in range(1, window + 1)):
            swings.append(Swing(i, timestamps[i], 'high', float(body_highs[i]), float(highs[i]), 'H'))

    swings.sort(key=lambda s: s.index)
    return swings


def detect_hierarchical_structure(df, min_macro_gap=6):
    """
    Dual-Layer Hierarchical Structure Engine (Macro + Continuous Internal Sub-Structure):
    1. Macro Structure: Major institutional BOS & CHoCH anchors (HH, HL, LH, LL).
    2. Internal Structure: Continuous candle-by-candle state machine across wide macro cycles
       (e.g., from Macro LL to next Macro LL/HH).
       - Internal CHoCH flips internal regime (Bullish <-> Bearish) organically without artificial resets at intermediate swings.
       - Automatically terminates and resets when the Macro Anchor boundary is breached.
    """
    n = len(df)
    if n < 5:
        return [], [], []

    opens = df.open.values
    highs = df.high.values
    lows = df.low.values
    closes = df.close.values
    body_highs = df.body_high.values if 'body_high' in df else np.maximum(opens, closes)
    body_lows = df.body_low.values if 'body_low' in df else np.minimum(opens, closes)
    timestamps = df.timestamp.values if 'timestamp' in df else df.index.values

    # 1. Detect Macro Structure
    macro_swings = detect_and_classify_structure(df)
    macro_indices = {s.index for s in macro_swings}

    # 2. Detect Continuous Internal Sub-Structure across wide macro cycles
    internal_swings = []
    spans = []
    for m_idx in range(len(macro_swings) - 1):
        s_start = macro_swings[m_idx]
        s_end = macro_swings[m_idx + 1]
        spans.append((s_start, s_end.index))

    if macro_swings:
        spans.append((macro_swings[-1], len(df)))

    for s_start, end_bar in spans:
        start_bar = s_start.index
        gap = end_bar - start_bar

        if gap >= min_macro_gap:
            sub_trend = 'bullish' if s_start.kind == 'low' else 'bearish'
            highest_idx = start_bar + 1 if s_start.kind == 'low' else start_bar
            lowest_idx = start_bar + 1 if s_start.kind == 'high' else start_bar
            pullback_active = False
            cand_h = None
            cand_l = None
            last_ihl = s_start if s_start.kind == 'low' else None
            last_ilh = s_start if s_start.kind == 'high' else None
            sub_swings = []

            for i in range(start_bar + 1, end_bar):
                c_high = highs[i]
                c_low = lows[i]
                c_close = closes[i]
                c_bhigh = body_highs[i]
                c_blow = body_lows[i]

                if sub_trend == 'bullish':
                    # Internal Bearish CHoCH: Candle body closes strictly below last confirmed iHL body
                    if last_ihl is not None and c_close < last_ihl.body_price:
                        sub_trend = 'bearish'
                        peak_i = cand_h if cand_h is not None else highest_idx
                        if peak_i is not None:
                            if not sub_swings or sub_swings[-1].index != peak_i:
                                lbl = 'iH' if last_ilh is None else 'iHH'
                                ihh_s = Swing(peak_i, timestamps[peak_i], 'high', float(body_highs[peak_i]), float(highs[peak_i]), lbl)
                                sub_swings.append(ihh_s)
                            else:
                                ihh_s = sub_swings[-1]
                            last_ilh = ihh_s

                        lowest_idx = i
                        pullback_active = False
                        cand_l = None
                        cand_h = None
                        continue

                    if not pullback_active:
                        if c_bhigh > body_highs[highest_idx]:
                            highest_idx = i
                        elif abs(c_bhigh - body_highs[highest_idx]) <= 0.5 and c_high > highs[highest_idx]:
                            highest_idx = i

                        if c_close < lows[highest_idx] and c_high <= highs[highest_idx]:
                            pullback_active = True
                            cand_h = highest_idx
                            cand_l = i
                            lbl = 'iH' if len([s for s in sub_swings if s.kind == 'high']) == 0 else 'iHH'
                            sub_swings.append(Swing(cand_h, timestamps[cand_h], 'high', float(body_highs[cand_h]), float(highs[cand_h]), lbl))
                    else:
                        # Dual-Sweep Invalidation: Single candle sweeps below candidate low AND breaks above candidate high
                        is_dual_sweep = (c_low < lows[cand_l]) and (c_high > highs[cand_h] or c_close > highs[cand_h])
                        if is_dual_sweep:
                            if sub_swings and sub_swings[-1].index == cand_h:
                                sub_swings.pop()
                            highest_idx = i
                            cand_h = None
                            cand_l = None
                            pullback_active = False
                            continue

                        h_peak_body = body_highs[cand_h]
                        if c_close > h_peak_body:
                            deep_idx = cand_l
                            for k in range(cand_h + 1, i):
                                if body_lows[k] < body_lows[deep_idx] - 0.5:
                                    deep_idx = k
                                elif abs(body_lows[k] - body_lows[deep_idx]) <= 0.5 and lows[k] < lows[deep_idx]:
                                    deep_idx = k

                            lbl_l = 'iL' if last_ihl is None else 'iHL'
                            ihl_s = Swing(deep_idx, timestamps[deep_idx], 'low', float(body_lows[deep_idx]), float(lows[deep_idx]), lbl_l)
                            sub_swings.append(ihl_s)
                            last_ihl = ihl_s

                            highest_idx = i
                            cand_h = None
                            cand_l = None
                            pullback_active = False
                        else:
                            if body_lows[i] < body_lows[cand_l] - 0.5:
                                cand_l = i
                            elif abs(body_lows[i] - body_lows[cand_l]) <= 0.5 and lows[i] < lows[cand_l]:
                                cand_l = i

                elif sub_trend == 'bearish':
                    # Internal Bullish CHoCH: Candle body closes strictly above last confirmed iLH body
                    if last_ilh is not None and c_close > last_ilh.body_price:
                        sub_trend = 'bullish'
                        trough_i = cand_l if cand_l is not None else lowest_idx
                        if trough_i is not None:
                            if not sub_swings or sub_swings[-1].index != trough_i:
                                lbl = 'iL' if last_ihl is None else 'iLL'
                                ill_s = Swing(trough_i, timestamps[trough_i], 'low', float(body_lows[trough_i]), float(lows[trough_i]), lbl)
                                sub_swings.append(ill_s)
                            else:
                                ill_s = sub_swings[-1]
                            last_ihl = ill_s

                        highest_idx = i
                        pullback_active = False
                        cand_h = None
                        cand_l = None
                        continue

                    if not pullback_active:
                        if body_lows[i] < body_lows[lowest_idx]:
                            lowest_idx = i
                        elif abs(body_lows[i] - body_lows[lowest_idx]) <= 0.5 and lows[i] < lows[lowest_idx]:
                            lowest_idx = i

                        if c_close > highs[lowest_idx] and c_low >= lows[lowest_idx]:
                            pullback_active = True
                            cand_l = lowest_idx
                            cand_h = i
                            lbl = 'iL' if len([s for s in sub_swings if s.kind == 'low']) == 0 else 'iLL'
                            sub_swings.append(Swing(cand_l, timestamps[cand_l], 'low', float(body_lows[cand_l]), float(lows[cand_l]), lbl))
                    else:
                        is_dual_sweep = (c_high > highs[cand_h]) and (c_close < lows[cand_l] or c_low < lows[cand_l])
                        if is_dual_sweep:
                            if sub_swings and sub_swings[-1].index == cand_l:
                                sub_swings.pop()
                            lowest_idx = i
                            cand_l = None
                            cand_h = None
                            pullback_active = False
                            continue

                        l_trough_body = body_lows[cand_l]
                        if c_close < l_trough_body:
                            high_idx = cand_h
                            for k in range(cand_l + 1, i):
                                if body_highs[k] > body_highs[high_idx] + 0.5:
                                    high_idx = k
                                elif abs(body_highs[k] - body_highs[high_idx]) <= 0.5 and highs[k] > highs[high_idx]:
                                    high_idx = k

                            lbl_h = 'iH' if last_ilh is None else 'iLH'
                            ilh_s = Swing(high_idx, timestamps[high_idx], 'high', float(body_highs[high_idx]), float(highs[high_idx]), lbl_h)
                            sub_swings.append(ilh_s)
                            last_ilh = ilh_s

                            lowest_idx = i
                            cand_l = None
                            cand_h = None
                            pullback_active = False
                        else:
                            if body_highs[i] > body_highs[cand_h] + 0.5:
                                cand_h = i
                            elif abs(body_highs[i] - body_highs[cand_h]) <= 0.5 and highs[i] > highs[cand_h]:
                                cand_h = i

            seen_indices = {s.index for s in internal_swings}
            for s in sub_swings:
                if s.index not in seen_indices and s.index not in macro_indices:
                    seen_indices.add(s.index)
                    internal_swings.append(s)

    # 3. Combined sorted swings
    all_swings = sorted(macro_swings + internal_swings, key=lambda s: s.index)
    return macro_swings, internal_swings, all_swings



def detect_swings(df, mode='rsc', window=2, **kwargs):
    """
    Structure & Swing Detector Entrypoint.
    - 'rsc': Detects strict institutional candle-by-candle macro BOS/CHoCH state-machine swings.
    - 'hierarchical': Detects both Macro swings and Internal Sub-Structure swings.
    - 'fractal': Detects raw pivot highs and lows for chart patterns.
    """
    if mode == 'rsc':
        return detect_and_classify_structure(df)
    elif mode == 'hierarchical':
        _, _, all_swings = detect_hierarchical_structure(df)
        return all_swings
    return detect_fractal_swings(df, window=window)


def classify_swings(swings):
    """
    Ensures swings have structural labels (HH, HL, LH, LL) for regime detection.
    If swings already have RSC labels, preserves them.
    If swings are raw fractal swings (H, L), classifies them sequentially.
    """
    if not swings:
        return []

    last_high = None
    last_low = None
    classified = []

    for s in swings:
        if s.label in ('HH', 'HL', 'LH', 'LL', 'H', 'L'):
            if s.kind == 'high':
                last_high = s
            elif s.kind == 'low':
                last_low = s
            classified.append(s)
            continue

        new_label = s.label
        if s.kind == 'high':
            if last_high is None:
                new_label = 'H'
            elif s.body_price > last_high.body_price:
                new_label = 'HH'
            else:
                new_label = 'LH'
            last_high = s
        elif s.kind == 'low':
            if last_low is None:
                new_label = 'L'
            elif s.body_price < last_low.body_price:
                new_label = 'LL'
            else:
                new_label = 'HL'
            last_low = s

        classified.append(Swing(
            index=s.index,
            timestamp=s.timestamp,
            kind=s.kind,
            body_price=s.body_price,
            wick_price=s.wick_price,
            label=new_label
        ))
    return classified


def market_regime(swings, lookback=6):
    """
    Determines Market Regime from recent RSC structural swings:
    - BULLISH: Higher Highs & Higher Lows active
    - BEARISH: Lower Lows & Lower Highs active
    - SIDEWAYS: Consolidation between boundaries
    """
    if not swings or len(swings) < 2:
        return Regime.UNKNOWN

    recent = swings[-lookback:]
    clean_labels = [s.label[1:] if s.label.startswith('i') else s.label for s in recent if s.label]
    
    if not clean_labels:
        return Regime.UNKNOWN

    bull_count = clean_labels.count('HH') + clean_labels.count('HL')
    bear_count = clean_labels.count('LL') + clean_labels.count('LH')

    if bear_count > bull_count and clean_labels[-1] != 'HH':
        return Regime.BEARISH
    elif bull_count > bear_count and clean_labels[-1] != 'LL':
        return Regime.BULLISH
    elif 'HH' in clean_labels and 'LL' in clean_labels:
        return Regime.TRANSITION

    last_label = clean_labels[-1]
    if last_label in ('HH', 'HL'):
        return Regime.BULLISH
    elif last_label in ('LL', 'LH'):
        return Regime.BEARISH
    return Regime.SIDEWAYS
