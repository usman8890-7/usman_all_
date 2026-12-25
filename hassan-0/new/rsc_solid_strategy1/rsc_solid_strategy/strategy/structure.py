def detect_structure(df, i):
    """
    Implements RSC Wick-to-Wick Identification (UP_001-UP_005, DOWN_001-DOWN_005).

    Identifies temporary highs/lows and validates them via subsequent sweeps.
    The scan is bounded and uses vectorized slice checks inside the lookback
    window so Strategy 1 stays usable on long 15m datasets.
    """
    if i < 10:
        return None

    highs = df.high.values
    lows = df.low.values

    max_lookback = 1000
    start_j = max(1, i - max_lookback)

    last_h_wick = -1
    last_hl_wick = -1
    last_h_index = -1

    for j in range(i - 1, start_j, -1):
        if highs[j] > highs[j - 1] and highs[j] > highs[j + 1]:
            h_candle_low = lows[j]
            if j + 1 < i:
                swept = lows[j + 1:i] < h_candle_low
                if swept.any():
                    k = j + 1 + swept.argmax()
                    last_h_wick = highs[j]
                    last_hl_wick = lows[k]
                    last_h_index = j
            if last_h_index != -1:
                break

    last_l_wick = -1
    last_ll_wick = -1
    last_l_index = -1

    for j in range(i - 1, start_j, -1):
        if lows[j] < lows[j - 1] and lows[j] < lows[j + 1]:
            l_candle_high = highs[j]
            if j + 1 < i:
                swept = highs[j + 1:i] > l_candle_high
                if swept.any():
                    k = j + 1 + swept.argmax()
                    last_l_wick = lows[j]
                    last_ll_wick = highs[k]
                    last_l_index = j
            if last_l_index != -1:
                break

    return {
        "last_h_wick": last_h_wick,
        "last_hl_wick": last_hl_wick,
        "last_h_index": last_h_index,
        "last_l_wick": last_l_wick,
        "last_ll_wick": last_ll_wick,
        "last_l_index": last_l_index,
    }


def is_rsc_bullish_bos(df, last_h_wick, last_h_index, i):
    """
    UP_004: Bullish BOS - current candle body closes above the structural high wick.
    """
    if last_h_wick == -1 or last_h_index == -1:
        return False

    closes = df.close.values
    if closes[i] <= last_h_wick:
        return False

    if last_h_index + 1 < i and (closes[last_h_index + 1:i] > last_h_wick).any():
        return False

    return True


def is_rsc_bearish_bos(df, last_l_wick, last_l_index, i):
    """
    DOWN_004: Bearish BOS - current candle body closes below the structural low wick.
    """
    if last_l_wick == -1 or last_l_index == -1:
        return False

    closes = df.close.values
    if closes[i] >= last_l_wick:
        return False

    if last_l_index + 1 < i and (closes[last_l_index + 1:i] < last_l_wick).any():
        return False

    return True


def is_rsc_choch(df, last_hl_wick, i):
    """CH_001: Valid CHoCH is body break of Last Valid HL Wick."""
    if last_hl_wick == -1:
        return False
    return df.close.iloc[i] < last_hl_wick
