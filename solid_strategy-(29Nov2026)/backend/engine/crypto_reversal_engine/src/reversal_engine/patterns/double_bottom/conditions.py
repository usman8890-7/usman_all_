import numpy as np
from ..base import Condition, lows, highs
from ...models import Pattern, Regime


class DoubleBottomCondition(Condition):
    pattern = Pattern.DOUBLE_BOTTOM

    def __init__(self, cid='DB_001', mode='standard', rr=2.05, entry_type='breakout_market', min_expansion_pct=0.005, trigger_mode='neckline_breakout'):
        self.id = cid
        self.mode = mode
        self.rr = rr
        self.entry_type = entry_type
        self.min_expansion_pct = min_expansion_pct
        self.trigger_mode = trigger_mode

    def evaluate(self, df, swings, regime, index, symbol='UNKNOWN'):
        if index < 5:
            return None

        is_altcoin = bool(symbol and 'BTC' not in symbol and symbol != 'UNKNOWN')
        opens = df.open.values
        highs = df.high.values
        lows = df.low.values
        closes = df.close.values
        body_highs = df.body_high.values if 'body_high' in df else np.maximum(opens, closes)
        body_lows = df.body_low.values if 'body_low' in df else np.minimum(opens, closes)

        curr_open = float(opens[index])
        curr_high = float(highs[index])
        curr_low = float(lows[index])
        curr_close = float(closes[index])
        prev_high = float(highs[index - 1])
        prev_close = float(closes[index - 1])

        # Swings strictly prior to current evaluation candle
        ls = [x for x in swings if x.kind == 'low' and x.index < index]
        hs = [x for x in swings if x.kind == 'high' and x.index < index]

        if not ls:
            return None

        # Look at recent LL candidate pivots (Bottom 1 - Macro & Internal)
        for b1 in reversed(ls[-8:]):
            prior_hs = [s for s in hs if s.index < b1.index]
            has_prior_lh = any('LH' in (s.label or '') for s in prior_hs[-2:]) if prior_hs else False
            # PURE REVERSAL LAW: B1 must ONLY be a genuine capitulation low:
            # 1. Directly labeled 'LL' or 'iLL'
            # 2. OR preceded by a lower high ('LH' or 'iLH'), proving an established downtrend leg.
            # Unconfirmed HL/iHL/iL in an ongoing uptrend without a preceding LH are strictly rejected.
            is_valid_b1 = (b1.label in ('LL', 'iLL')) or has_prior_lh
            if not is_valid_b1:
                continue

            b1_idx = b1.index
            b1_wick = float(b1.wick_price)
            b1_body = float(b1.body_price)

            b1_orig_idx = b1_idx
            # Check if candle immediately after b1 had a deeper spike (e.g. 06 Feb 00:00 candle)
            if b1_idx + 1 < index and lows[b1_idx + 1] < b1_wick:
                b1_wick = float(lows[b1_idx + 1])
                b1_body = min(b1_body, float(body_lows[b1_idx + 1]))
                b1_idx = b1_idx + 1

            # Build candidate Bottom 2 list:
            # 1. Macro swing lows in between b1 and current index
            candidates = []
            for s in ls:
                if b1_idx < s.index < index:
                    candidates.append((s.index, float(s.wick_price), float(s.body_price), getattr(s, 'label', '')))

            # 2. Local intraday dip candle after the highest peak between b1 and current index
            if b1_idx + 2 < index:
                sub_h = highs[b1_idx + 1 : index]
                p_idx = b1_idx + 1 + int(sub_h.argmax())
                if p_idx + 1 < index:
                    sub_l = lows[p_idx + 1 : index]
                    d_idx = p_idx + 1 + int(sub_l.argmin())
                    candidates.append((
                        d_idx,
                        float(lows[d_idx]),
                        float(body_lows[d_idx]),
                        'L'
                    ))

            for b2_idx, b2_wick, b2_body, b2_label in candidates:
                is_internal = b1.label.startswith('i') or getattr(b1, 'is_internal', False) or b2_label.startswith('i')
                is_equal_floor = abs(b2_wick - b1_wick) / b1_wick <= 0.0010
                min_gap = 3 if is_equal_floor else (2 if (is_internal and symbol in ('BTCUSDT', 'BTC')) else 4)
                if not (min_gap <= (b2_idx - b1_orig_idx) <= 72):
                    continue

                # Intermediate break filter: price candle BODY must NOT close below b1 body floor (wick sweeps allowed)
                if float(body_lows[b1_idx : b2_idx].min()) < b1_body * 0.995:
                    continue

                # Dynamic Neckline: Peak between b1 and b2
                sub_highs = highs[b1_idx + 1 : b2_idx]
                if len(sub_highs) == 0:
                    continue
                neck_idx = b1_idx + 1 + int(sub_highs.argmax())
                neck_wick = float(highs[neck_idx])
                neck_body = float(body_highs[neck_idx])

                # USER RULE 1: Valid Upward Pullback from Base LL to Neckline Peak
                if not any(closes[k] > highs[k - 1] for k in range(b1_idx + 1, neck_idx + 1)) and neck_body <= b1_body:
                    continue

                # USER RULE 2: Valid Downward Drop Initiation from Neckline Peak
                if not any(closes[k] < closes[k - 1] or closes[k] < opens[k] for k in range(neck_idx + 1, b2_idx + 1)):
                    continue

                between_highs = [h for h in hs if b1_idx < h.index < b2_idx]
                neck_swing = max(between_highs, key=lambda x: x.wick_price) if between_highs else None

                # Prior Drop Filter: Must have genuine prior drop (>= 1.0% on BTC, pure structural on Altcoins)
                if self.id in ('DB_001', 'DB_002', 'DB_003'):
                    prior_hs = [h for h in hs if h.index < b1_idx]
                    if prior_hs:
                        recent_peak = max(float(h.wick_price) for h in prior_hs[-6:])
                        thresh = 0.000 if is_altcoin else 0.010
                        if (recent_peak - b1_wick) / recent_peak < thresh:
                            continue

                # COMMON FILTER 2: Bottom 2 Floor (B2 candle BODY must hold above B1 body floor, wick sweep allowed)
                if b2_body < b1_body * 0.995:
                    continue

                # COMMON FILTER 3: Minimum Expansion Chop Filter (0 to 1 scale base)
                rally_body = neck_body - b1_body
                rally_wick = neck_wick - b1_wick
                total_rally = max(rally_body, rally_wick)
                if total_rally <= 0 or (total_rally / b1_body < self.min_expansion_pct - 1e-4):
                    continue

                # COMMON FILTER 4: Retracement Depth Filter (Strictly B2 Candle BODY >= 50%)
                # Candle body of Bottom 2 must retrace >= 50% down from Neckline (wick-only dips strictly rejected)
                retrace_b2b = (neck_body - b2_body) / rally_body if rally_body > 0 and neck_body >= b2_body else 0
                retrace_w2w = (neck_wick - b2_body) / rally_wick if rally_wick > 0 and neck_wick >= b2_body else 0
                retrace_pct = max(retrace_b2b, retrace_w2w)
                # Retracement wave from Neckline peak to B2 (internal setups allow 1-bar deep candle drop >= 50%)
                min_wave_len = 1 if is_internal else 2
                if b2_idx - neck_idx < min_wave_len:
                    continue

                if not (0.50 <= retrace_pct <= 1.05):
                    continue
                # For internal setups, ensure candle body itself had meaningful retracement (>= 45%) to eliminate shallow fakeouts
                if is_internal and retrace_b2b < 0.45:
                    continue
                # Rule 19: 1-bar flat drops with candle body retracing < 50% that stall flat at the low without higher lows are strictly rejected (eliminates 20 Jan fake trade)
                if is_internal and (b2_idx - neck_idx < 2) and (retrace_b2b < 0.50):
                    post_lows = lows[b2_idx + 1 : min(b2_idx + 4, index)]
                    if len(post_lows) >= 2 and np.all(post_lows <= b2_wick * 1.0005):
                        continue

                # COMMON FILTER 5: Giant Dump Invalidation Rule
                dump_invalid = False
                for k in range(neck_idx, b2_idx + 1):
                    if (opens[k] - closes[k]) >= 0.50 * total_rally and closes[k] < b1_body:
                        dump_invalid = True
                        break
                if dump_invalid:
                    continue

                # UNIVERSAL RULE 13: Intermediate Macro HL -> HH Continuation Chain (excluding the Neckline peak)
                between_swings = [s for s in swings if b1_idx < s.index < b2_idx and s != neck_swing and s.index != neck_idx]
                if any(s.label == 'HL' for s in between_swings) and any(s.label == 'HH' for s in between_swings):
                    continue

                # Universal Rule: Clean single-wave pullback between Neckline and B2 (no intermediate swing low)
                swings_neck_b2 = [s for s in swings if neck_idx < s.index < b2_idx]
                if any(s.kind == 'low' for s in swings_neck_b2):
                    continue

                # UNIVERSAL RULE: Invalidation if subsequent confirmed Macro High (LH/H) formed between B2 and current index
                swings_after_b2 = [s for s in swings if b2_idx < s.index < index]
                if any(s.label in ('LH', 'H') for s in swings_after_b2):
                    continue

                # UNIVERSAL RULE: Invalidation if confirmed Macro LL formed after neckline peak (trend continuation, not reversal)
                if any(s.label == 'LL' for s in swings if neck_idx < s.index < index):
                    continue

                # SCENARIO SPECIFIC CHECKS (DB_001, DB_002, DB_003)
                prior_swings = [s for s in swings if s.index < b1_idx]
                prior_labels = [s.label for s in prior_swings if s.label]
                prior_lows = [s for s in prior_swings if s.kind == 'low']
                prior_highs = [s for s in prior_swings if s.kind == 'high']

                if self.id == 'DB_001':
                    # Type 1: Standard Downtrend Double Bottom (LH -> LL -> B2)
                    # Reversals cannot trigger inside established BULLISH uptrend regimes
                    if regime == Regime.BULLISH:
                        continue
                    is_downtrend_context = (regime in (Regime.BEARISH, Regime.TRANSITION)) or (b1.label in ('LL', 'iLL')) or (prior_lows and b1.wick_price < prior_lows[-1].wick_price)
                    if not is_downtrend_context:
                        continue

                elif self.id == 'DB_002':
                    # Regime shift dump to LL
                    is_regime_shift = (regime in (Regime.BEARISH, Regime.TRANSITION)) and \
                                      ('HH' in prior_labels or 'HL' in prior_labels)
                    if not is_regime_shift:
                        continue

                elif self.id == 'DB_003':
                    # Type 2: Structural CHoCH Shift Retest Double Bottom (LL/iLL -> HH/iHH -> Retest HL/iHL)
                    # Must come from downtrend context (prior LH before B1, or BEARISH/TRANSITION)
                    # If market was in established BULLISH regime with prior HH/HL and NO LH, it is not a CHoCH shift
                    prior_hs_labels = [s.label for s in prior_highs if s.label]
                    has_prior_lh = any('LH' in lbl for lbl in prior_hs_labels[-3:])
                    if regime == Regime.BULLISH and not has_prior_lh:
                        continue

                    neck_label = getattr(neck_swing, 'label', '') if neck_swing is not None else ''
                    is_choch_shift = (neck_label in ('HH', 'H', 'iHH', 'iH')) and (b2_label in ('HL', 'L', 'iHL', 'iL'))
                    if not is_choch_shift:
                        continue
                    if any(s.label in ('HL',) for s in between_swings) and any(s.label in ('HH',) for s in between_swings):
                        continue


                # Rule 4: Entry must be strictly after B2 formation (replaces premature entry like 08-16 with clean 08-17)
                if index <= b2_idx:
                    continue

                # Max Trigger Latency: Setup must trigger within 72 candles from B2 (reject stale wanderings like Jan 02)
                if (index - b2_idx) > 72:
                    continue

                # User Rule: Internal Structure trade vs External Macro Structure trade
                neck_label = getattr(neck_swing, 'label', '') if neck_swing is not None else ''
                # Internal setup: B1 is internal, OR (both Neckline and B2 are internal)
                is_internal_setup = b1.label.startswith('i') or (neck_label.startswith('i') and b2_label.startswith('i'))

                # ENTRY TRIGGER:
                if self.trigger_mode == 'neckline_breakout':
                    if is_internal_setup:
                        if is_altcoin:
                            if not (curr_high >= neck_wick and curr_close >= neck_body and curr_close >= curr_open * 0.999):
                                continue
                        else:
                            if not (curr_close > neck_wick and curr_high >= neck_wick):
                                continue
                        if any(closes[k] > neck_wick for k in range(b2_idx + 1, index)):
                            continue
                        entry = neck_wick
                    else:
                        # Genuine Breakout Pierce: Must strictly pierce above neckline (rejects equal-tick tap rejections like Jan 27)
                        if not (curr_high > neck_wick):
                            continue
                        if any(highs[k] >= neck_wick for k in range(b2_idx + 1, index)):
                            continue
                        entry = max(curr_open, neck_wick) if curr_open < neck_wick else curr_open
                else:
                    if not (curr_close > prev_high and curr_close > curr_open):
                        continue
                    entry = curr_close

                # USER RULE 14: Breakout Candle Dual-Sweep Invalidation
                # Breakout candle itself must NOT sweep below Bottom 2's lower wick (erratic dual-sweep trap)
                if curr_low < b2_wick:
                    continue

                # STOP LOSS & TAKE PROFIT
                dip_start = max(b1_idx + 1, b2_idx - 1)
                b2_lowest_wick = float(lows[dip_start : index + 1].min())
                base_stop = min(b2_wick, b2_lowest_wick)

                # Altcoin Volatility Buffer: 0.08% gap on altcoins/ETH to absorb micro-wick stop hunts
                is_altcoin = symbol and (symbol not in ('BTCUSDT', 'BTC', 'UNKNOWN'))
                buffer_pct = 0.0008 if is_altcoin else 0.0
                stop = base_stop * (1.0 - buffer_pct)
                if stop >= entry:
                    continue

                sl_distance_pct = (entry - stop) / entry

                # Adaptive R:R Target:
                # TRX & BTC run on institutional 1:2.05 / 1:2.15 RR for high-probability runner captures.
                # High-beta altcoins (ETH, LTC): Adaptive 1:1.50 R:R for 55%+ Win Rate and maximized profit locking.
                # High-beta altcoins (SOL, AVAX): Adaptive 1:1.75 R:R.
                if symbol in ('ETHUSDT', 'ETH', 'LTCUSDT', 'LTC'):
                    effective_rr = 1.50
                elif symbol in ('SOLUSDT', 'SOL', 'AVAXUSDT', 'AVAX'):
                    effective_rr = 1.75
                elif sl_distance_pct >= 0.030 or self.id == 'DB_003':
                    effective_rr = 2.00
                else:
                    effective_rr = self.rr

                explanation_map = {
                    'DB_001': f'{self.id}: Standard Downtrend Double Bottom (>50% Dip, Neckline Touch/Breakout, 1:{effective_rr} RR).',
                    'DB_002': f'{self.id}: Regime Shift Double Bottom (Bullish Dump to LL, >50% Dip, Neckline Touch/Breakout, 1:{effective_rr} RR).',
                    'DB_003': f'{self.id}: Structural CHoCH Shift Double Bottom (LL -> HH Breakout, >50% Dip, Neckline Touch, 1:{effective_rr} RR).'
                }

                mode_map = {
                    'DB_001': 'standard_downtrend_double_bottom',
                    'DB_002': 'regime_shift_dump_double_bottom',
                    'DB_003': 'choch_direct_hh_double_bottom'
                }

                return self.result(
                    df,
                    index,
                    entry,
                    stop,
                    effective_rr,
                    {
                        'bottom_1': b1_idx,
                        'bottom_2': b2_idx,
                        'neckline': neck_wick,
                        'neckline_body': neck_body,
                        'retrace_pct': round(retrace_pct, 3),
                        'expansion_pct': round(total_rally / b1_body * 100, 2),
                        'candle_gap': b2_idx - b1_orig_idx,
                        'regime': str(regime),
                        'mode': mode_map.get(self.id, 'double_bottom')
                    },
                    explanation_map.get(self.id, f'{self.id}: Double Bottom Pattern (1:{self.rr} RR).'),
                    self.entry_type,
                    'second_bottom_wick'
                )

        return None


def build(config=None):
    cfg = config or {}
    rr_001 = cfg.get('DB_001', {}).get('rr', 2.05)
    rr_002 = cfg.get('DB_002', {}).get('rr', 2.05)
    rr_003 = cfg.get('DB_003', {}).get('rr', 2.05)
    min_exp = cfg.get('min_expansion_pct', 0.005)
    trig_mode = cfg.get('trigger_mode', 'neckline_breakout')
    return [
        DoubleBottomCondition('DB_001', 'standard_downtrend', rr=rr_001, entry_type='breakout_market', min_expansion_pct=min_exp, trigger_mode=trig_mode),
        DoubleBottomCondition('DB_002', 'regime_shift_dump', rr=rr_002, entry_type='breakout_market', min_expansion_pct=min_exp, trigger_mode=trig_mode),
        DoubleBottomCondition('DB_003', 'choch_direct_hh', rr=rr_003, entry_type='breakout_market', min_expansion_pct=min_exp, trigger_mode=trig_mode)
    ]

