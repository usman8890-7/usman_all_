def detect_choch(df, i):
    if i < 3:
        return False

    # break of previous high (basic version)
    return df.high[i] > df.high[i-2]