import numpy as np
from ..base import Condition, lows, highs
from ...models import Pattern, Regime


class InvertedHeadShouldersCondition(Condition):
    pattern = Pattern.INVERTED_HEAD_SHOULDERS

    def __init__(self, cid='IHS_001', mode='standard', rr=2.05, entry_type='breakout_market', min_expansion_pct=0.0075):
        self.id = cid
        self.mode = mode
        self.rr = rr
        self.entry_type = entry_type
        self.min_expansion_pct = min_expansion_pct
        self.used_heads = set()

    def reset(self):
        self.used_heads.clear()

    def evaluate(self, df, swings, regime, index, symbol='UNKNOWN'):
        if index < 15:
            return None

        is_altcoin = bool(symbol and 'BTC' not in symbol and symbol != 'UNKNOWN')
        opens = df.open.values
        highs_arr = df.high.values
        lows_arr = df.low.values
        closes = df.close.values
        body_highs = df.body_high.values if 'body_high' in df else np.maximum(opens, closes)
        body_lows = df.body_low.values if 'body_low' in df else np.minimum(opens, closes)

        curr_open = float(opens[index])
        curr_high = float(highs_arr[index])
        curr_low = float(lows_arr[index])
        curr_close = float(closes[index])

        # Swings strictly prior to current evaluation candle
        ls_candidates = [x for x in swings if x.kind == 'low' and x.index < index]
        hs_candidates = [x for x in swings if x.kind == 'high' and x.index < index]

        if len(ls_candidates) < 2 or len(hs_candidates) < 1:
            return None

        # Iterate over Head candidates (must be a swing low)
        for h_sw in reversed(ls_candidates[-6:]):
            head_idx = h_sw.index
            head_wick = float(h_sw.wick_price)
            head_body = float(h_sw.body_price)

            # Rule: No duplicate entry on the same Head
            if head_idx in self.used_heads:
                continue

            # UNIVERSAL RULE 1: Head Floor Integrity
            # If any candle between Head and current candle dumps strictly below Head lower wick, IHS is killed
            if np.any(lows_arr[head_idx + 1 : index] < head_wick):
                continue

            # Left Shoulder must be a prior low before Head
            prior_lows = [s for s in ls_candidates if s.index < head_idx]
            if not prior_lows:
                continue

            for ls_sw in reversed(prior_lows[-4:]):
                ls_idx = ls_sw.index
                ls_wick = float(ls_sw.wick_price)
                ls_body = float(ls_sw.body_price)

                # Rule C: Left Shoulder must be a downward wave low (LL, iLL, L, iL), NOT an internal higher low in an uptrend
                if ls_sw.label in ['iHL', 'HL']:
                    continue

                # 1. Spacing: 3 to 36 bars between Left Shoulder and Head
                if head_idx - ls_idx < 3 or head_idx - ls_idx > 36:
                    continue

                # 2. Inverted Head Rule: Head must be strictly DEEPER than Left Shoulder (both wick and body)
                if head_wick >= ls_wick or head_body >= ls_body * 0.999:
                    continue

                # 3. Dynamic Neckline Peak: Highest candle wick between Left Shoulder and Head (Peak 1)
                neck_wick = float(np.max(highs_arr[ls_idx:head_idx]))

                # 4. Minimum Expansion Filter (at least 0.75% rally between Head and Neckline)
                if (neck_wick - head_wick) / head_wick < self.min_expansion_pct:
                    continue

                # 5. Formation space
                if index <= head_idx + 4:
                    continue

                # Prior closes must not have already closed above the neckline
                prior_closes = closes[head_idx:index]
                if np.any(prior_closes > neck_wick * 1.001):
                    continue

                # Search for valid RS trough from closest to breakout candle (most recent launchpad)
                valid_rs_candidates = []
                for rs_cand_idx in range(index - 1, head_idx + 2, -1):
                    # Spacing: Head to Right Shoulder must be 2 to 36 bars (GEMINI.md Rule)
                    if (rs_cand_idx - head_idx < 2) or (rs_cand_idx - head_idx > 36):
                        continue
                    if (index - head_idx > 48):
                        continue
                    rs_w = float(lows_arr[rs_cand_idx])
                    rs_b = float(body_lows[rs_cand_idx])

                    # 6. Right Shoulder Floor: RS must hold STRICTLY ABOVE Head (Higher Low)
                    if rs_w <= head_wick * 1.001 or rs_b < head_body * 0.998:
                        continue

                    interim_highs = highs_arr[head_idx:rs_cand_idx]
                    if len(interim_highs) < 2:
                        continue
                    p2 = float(np.max(interim_highs))
                    p2_idx = int(np.argmax(interim_highs)) + head_idx

                    # Rule A: RS must form after Interim Peak with wave structure (at least 2 bars)
                    if rs_cand_idx - p2_idx < 2 or p2_idx - head_idx < 2:
                        continue
                    if index - rs_cand_idx < 1:
                        continue

                    # Rule B: Interim rally must NOT break above Neckline wick before Right Shoulder forms!
                    if p2 > neck_wick * 1.000:
                        continue

                    # UNIVERSAL RULE 2: Right Shoulder Wave Integrity
                    # RS trough candle itself must NOT sweep above interim peak p2
                    if highs_arr[rs_cand_idx] >= p2:
                        continue
                    # No intermediate candle between p2 and rs_cand_idx may sweep above p2 before trough completes
                    if np.any(highs_arr[p2_idx + 1 : rs_cand_idx] > p2 * 1.0005):
                        continue

                    # Rebound: at least 35% towards neckline
                    if (neck_wick - head_wick) > 0 and (p2 - head_wick) / (neck_wick - head_wick) < 0.35:
                        continue

                    # 7. USER RULE: Right Shoulder Candle-by-Candle Pullback Confirmation
                    # On Altcoins: require genuine candle-by-candle pullback confirmation (candle body closes strictly below peak candle lower wick)
                    # On BTC: require standard structural depth (retrace >= 35%)
                    if is_altcoin:
                        has_candle_pullback = any(closes[k] < lows_arr[p2_idx] for k in range(p2_idx + 1, rs_cand_idx + 1))
                        if not has_candle_pullback:
                            continue
                    else:
                        if (p2 - head_wick) > 0 and (p2 - rs_w) / (p2 - head_wick) < 0.35:
                            continue

                    # 8. Broken Floor Check: No candle body between RS and current candle can close below RS wick
                    if np.any(body_lows[rs_cand_idx:index] < rs_w * 0.999):
                        continue

                    valid_rs_candidates.append((rs_cand_idx, rs_w, rs_b, p2))
                    break # Select the most immediate confirmed launchpad Right Shoulder

                if not valid_rs_candidates:
                    continue

                rs_min_idx, rs_wick, rs_body, rally_max_high = valid_rs_candidates[0]
                neck_level = neck_wick

                # 9. Breakout Trigger: Current candle touches or pierces Neckline wick
                if curr_high >= neck_level:
                    # Breakout candle must not sweep below RS
                    if curr_low < rs_wick:
                        continue

                    # 10. Filter Wick Trap ("Khali wick touch par trade nahi banti"):
                    candle_range = curr_high - curr_low
                    upper_wick = curr_high - max(curr_open, curr_close)
                    if candle_range > 0:
                        if (upper_wick / candle_range > 0.45) and (curr_close < neck_level * 0.992) and (curr_close < curr_open):
                            continue

                    entry = neck_level
                    # Anti-Hunt Volatility Buffer
                    buffer = 0.0008
                    stop_loss = rs_wick * (1.0 - buffer)
                    risk = entry - stop_loss
                    if risk <= 0 or (risk / entry < 0.0050):
                        continue

                    if symbol in ('ETHUSDT', 'ETH', 'LTCUSDT', 'LTC'):
                        effective_rr = 1.50
                    elif symbol in ('SOLUSDT', 'SOL', 'AVAXUSDT', 'AVAX'):
                        effective_rr = 1.75
                    else:
                        effective_rr = self.rr

                    take_profit = entry + (risk * effective_rr)

                    self.used_heads.add(head_idx)

                    evidence = {
                        'left_shoulder': ls_idx,
                        'head': head_idx,
                        'right_shoulder': rs_min_idx,
                        'bottom_1': head_idx,
                        'bottom_2': rs_min_idx,
                        'neckline': neck_level,
                        'ls_wick': ls_wick,
                        'head_wick': head_wick,
                        'rs_wick': rs_wick,
                        'entry_type': self.entry_type,
                        'stop_type': 'right_shoulder_wick',
                        'rr': effective_rr
                    }
                    explanation = (
                        f"{self.id}: Inverted Head & Shoulders Reversal confirmed. "
                        f"LS at {ls_wick:.2f}, Head at {head_wick:.2f} (deeper), RS at {rs_wick:.2f} (higher low). "
                        f"Breakout above Neckline {neck_level:.2f} with 1:{effective_rr:.2f} target."
                    )
                    return self.result(df, index, entry, stop_loss, effective_rr, evidence, explanation, self.entry_type, 'right_shoulder_wick')

        return None


def build(cfg):
    return [
        InvertedHeadShouldersCondition(
            cid='IHS_001',
            mode=cfg.get('IHS_001', {}).get('mode', 'standard'),
            rr=cfg.get('IHS_001', {}).get('rr', 2.05),
            entry_type=cfg.get('IHS_001', {}).get('entry', 'breakout_market'),
            min_expansion_pct=cfg.get('IHS_001', {}).get('min_expansion_pct', 0.0075)
        )
    ]
