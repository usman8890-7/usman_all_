import pandas as pd
import numpy as np

def compute_confluence_indicators(df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes moving averages and volume metrics required by the 80%+ Confluence Layer.
    Operates safely in-place or returns augmented dataframe.
    """
    if df is None or len(df) == 0:
        return df
        
    df = df.copy()
    if 'ema20' not in df.columns:
        df['ema20'] = df['close'].ewm(span=20, adjust=False).mean()
    if 'ema50' not in df.columns:
        df['ema50'] = df['close'].ewm(span=50, adjust=False).mean()
    if 'ema100' not in df.columns:
        df['ema100'] = df['close'].ewm(span=100, adjust=False).mean()
    if 'ema200' not in df.columns:
        df['ema200'] = df['close'].ewm(span=200, adjust=False).mean()
    if 'vol_ma20' not in df.columns and 'volume' in df.columns:
        df['vol_ma20'] = df['volume'].rolling(window=20, min_periods=1).mean()
        
    return df
