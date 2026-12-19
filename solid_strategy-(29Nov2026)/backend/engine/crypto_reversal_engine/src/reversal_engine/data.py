import pandas as pd
REQUIRED=['open','high','low','close','volume']
def normalize_ohlcv(df):
    out=df.copy(); out.columns=[str(c).lower() for c in out.columns]
    missing=[c for c in REQUIRED if c not in out.columns]
    if missing: raise ValueError(f'Missing OHLCV columns: {missing}')
    for c in REQUIRED: out[c]=pd.to_numeric(out[c],errors='coerce')
    out=out.dropna(subset=REQUIRED).copy()
    out['body_high']=out[['open','close']].max(axis=1); out['body_low']=out[['open','close']].min(axis=1)
    return out
