import numpy as np

# Minimum OB body size as a percentage of price to qualify as a valid OB.
# OBs smaller than this are noise candles with no institutional significance.
MIN_OB_SIZE_PCT = 0.0025  # 0.25%


def detect_ob(df, i):
    # RSC_002: 3-Candle Verification
    # Rule A: 2 follow-up body closings
    # Rule B: FVG between Candle 1 Wick and Candle 3 Wick
    # Rule C: OB must be at least MIN_OB_SIZE_PCT tall (institutional significance)

    try:
        from strategy.model import _ARRAY_CACHE
        cache = _ARRAY_CACHE.get_cache(df)
        if "_high_arr" not in cache:
            cache["_high_arr"] = df.high.to_numpy()
            cache["_low_arr"] = df.low.to_numpy()
            cache["_open_arr"] = df.open.to_numpy()
            cache["_close_arr"] = df.close.to_numpy()
            
        highs = cache["_high_arr"]
        lows = cache["_low_arr"]
        opens = cache["_open_arr"]
        closes = cache["_close_arr"]
    except Exception:
        # Fallback to pandas iloc if cache fails or is unavailable
        for j in range(i - 2, i - 12, -1):
            if j < 2:
                break
            c1 = df.iloc[j - 1]
            c2 = df.iloc[j]
            c3 = df.iloc[j + 1]
            ob_height_pct = (c1.high - c1.low) / c1.high
            if c1.close < c1.open:
                if c2.close > c1.high and c3.close > c2.close:
                    fvg_val = c3.low - c1.high
                    fvg_pct = fvg_val / c1.high
                    if fvg_pct >= 0.0002:
                        if ob_height_pct >= MIN_OB_SIZE_PCT:
                            return {"low": c1.low, "high": c1.high, "type": "bullish", "ob_index": j - 1}
            if c1.close > c1.open:
                if c2.close < c1.low and c3.close < c2.close:
                    fvg_val = c1.low - c3.high
                    fvg_pct = fvg_val / c1.high
                    if fvg_pct >= 0.0002:
                        if ob_height_pct >= MIN_OB_SIZE_PCT:
                            return {"low": c1.low, "high": c1.high, "type": "bearish", "ob_index": j - 1}
        return None

    # Optimized C-speed path using numpy arrays
    for j in range(i - 2, i - 12, -1):
        if j < 2:
            break

        c1_low, c1_high, c1_open, c1_close = lows[j - 1], highs[j - 1], opens[j - 1], closes[j - 1]
        c2_close = closes[j]
        c3_close, c3_low = closes[j + 1], lows[j + 1]

        ob_height_pct = (c1_high - c1_low) / c1_high

        # Bullish OB detection
        if c1_close < c1_open:  # Bearish candle
            if c2_close > c1_high and c3_close > c2_close:
                fvg_val = c3_low - c1_high
                fvg_pct = fvg_val / c1_high
                if fvg_pct >= 0.0002:  # FVG confirmed with 0.020% displacement floor
                    if ob_height_pct >= MIN_OB_SIZE_PCT:  # Size filter
                        return {
                            "low": float(c1_low),
                            "high": float(c1_high),
                            "type": "bullish",
                            "ob_index": j - 1,
                        }

        # Bearish OB detection
        if c1_close > c1_open:  # Bullish candle
            if c2_close < c1_low and c3_close < c2_close:
                c3_high = highs[j + 1]
                fvg_val = c1_low - c3_high
                fvg_pct = fvg_val / c1_high
                if fvg_pct >= 0.0002:  # FVG confirmed with 0.020% displacement floor
                    if ob_height_pct >= MIN_OB_SIZE_PCT:  # Size filter
                        return {
                            "low": float(c1_low),
                            "high": float(c1_high),
                            "type": "bearish",
                            "ob_index": j - 1,
                        }

    return None