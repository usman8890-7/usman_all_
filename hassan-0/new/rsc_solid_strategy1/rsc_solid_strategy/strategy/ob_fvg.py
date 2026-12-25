# Minimum OB body size as a percentage of price to qualify as a valid OB.
# OBs smaller than this are noise candles with no institutional significance.
MIN_OB_SIZE_PCT = 0.0025  # 0.25%


def detect_ob(df, i):
    # RSC_002: 3-Candle Verification
    # Rule A: 2 follow-up body closings
    # Rule B: FVG between Candle 1 Wick and Candle 3 Wick
    # Rule C: OB must be at least MIN_OB_SIZE_PCT tall (institutional significance)

    for j in range(i - 2, i - 12, -1):
        if j < 2:
            break

        c1 = df.iloc[j - 1]  # Potential OB Candle
        c2 = df.iloc[j]      # 1st Follow-up
        c3 = df.iloc[j + 1]  # 2nd Follow-up

        ob_height_pct = (c1.high - c1.low) / c1.high

        # Bullish OB detection
        if c1.close < c1.open:  # Bearish candle
            if c2.close > c1.high and c3.close > c2.close:
                fvg_val = c3.low - c1.high
                fvg_pct = fvg_val / c1.high
                if fvg_pct >= 0.0002:  # FVG confirmed with 0.020% displacement floor
                    if ob_height_pct >= MIN_OB_SIZE_PCT:  # Size filter
                        return {
                            "low": c1.low,
                            "high": c1.high,
                            "type": "bullish",
                            "ob_index": j - 1,
                        }

        # Bearish OB detection
        if c1.close > c1.open:  # Bullish candle
            if c2.close < c1.low and c3.close < c2.close:
                fvg_val = c1.low - c3.high
                fvg_pct = fvg_val / c1.high
                if fvg_pct >= 0.0002:  # FVG confirmed with 0.020% displacement floor
                    if ob_height_pct >= MIN_OB_SIZE_PCT:  # Size filter
                        return {
                            "low": c1.low,
                            "high": c1.high,
                            "type": "bearish",
                            "ob_index": j - 1,
                        }

    return None