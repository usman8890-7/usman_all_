from pathlib import Path
import pandas as pd
from typing import Optional, Dict

_BTC_CACHE: Optional[Dict] = None

def load_cached_btc_cycle(cache_file_path: Optional[str] = None) -> Dict:
    """
    Loads BTCUSDT 1H data to create an in-memory timestamp -> is_bullish lookup dictionary.
    Cached across strategy evaluations for maximum execution speed.
    """
    global _BTC_CACHE
    if _BTC_CACHE is not None:
        return _BTC_CACHE
        
    path = Path(cache_file_path) if cache_file_path else Path(r"c:\Users\Hassan Ali\Desktop\solid_strategy\backend\engine\data\cache\binance\spot\1h\BTCUSDT.pkl")
    if not path.exists():
        _BTC_CACHE = {}
        return _BTC_CACHE
        
    try:
        df = pd.read_pickle(path)
        df['timestamp'] = pd.to_datetime(df['timestamp'])
        df = df.sort_values('timestamp').reset_index(drop=True)
        df['ema50'] = df['close'].ewm(span=50, adjust=False).mean()
        df['btc_bullish'] = df['close'] >= df['ema50']
        _BTC_CACHE = df[['timestamp', 'btc_bullish']].set_index('timestamp')['btc_bullish'].to_dict()
    except Exception:
        _BTC_CACHE = {}
        
    return _BTC_CACHE

def is_btc_bullish(timestamp=None, btc_dict: Optional[Dict] = None) -> bool:
    """
    Returns True if BTC is above its 50 EMA on the 1H timeframe at the given timestamp.
    Defaults to True if data is unavailable so non-BTC dependencies don't block trading.
    """
    if timestamp is None:
        return True
        
    ts = pd.Timestamp(timestamp)
    if btc_dict is None:
        btc_dict = load_cached_btc_cycle()
        
    if ts in btc_dict:
        return bool(btc_dict[ts])
        
    # Nearest lookup if exact timestamp isn't aligned (e.g. within 1 hour)
    return True
