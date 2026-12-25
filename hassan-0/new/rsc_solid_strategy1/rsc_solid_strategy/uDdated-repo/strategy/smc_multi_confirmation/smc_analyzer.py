import pandas as pd
import numpy as np

class SMCAnalyzer:
    """SMC concepts ko identify karega - Order Blocks, FVG, BOS, CHOCH"""
    
    def __init__(self, df):
        self.df = df.copy()
        self.df['is_bullish'] = self.df['close'] > self.df['open']
        self._precompute_all()
        
    def _precompute_all(self):
        # 1. Trend precomputation (dynamic rolling window based on data size)
        roll_len = min(9, max(3, len(self.df) - 1))
        min_sum = min(3, max(1, roll_len // 3))
        
        self._trend_series = pd.Series("RANGING", index=self.df.index)
        
        if len(self.df) >= 3:
            diff_high = self.df['high'].diff()
            diff_low  = self.df['low'].diff()

            higher_highs = diff_high.gt(0).rolling(roll_len).sum()
            higher_lows  = diff_low.gt(0).rolling(roll_len).sum()
            lower_highs  = diff_high.lt(0).rolling(roll_len).sum()
            lower_lows   = diff_low.lt(0).rolling(roll_len).sum()

            is_bullish = (higher_highs >= min_sum) & (higher_lows >= min_sum)
            is_bearish = (lower_highs  >= min_sum) & (lower_lows  >= min_sum)

            self._trend_series[is_bullish] = "BULLISH"
            self._trend_series[is_bearish] = "BEARISH"
            
            # Keep warmup period as RANGING instead of blocking with UNDEFINED
            self._trend_series.iloc[:roll_len] = "RANGING"
        else:
            self._trend_series = pd.Series("RANGING", index=self.df.index)
        
        # 2. Premium/Discount precomputation (for default lookback=50)
        if len(self.df) >= 50:
            self._rolling_high_50 = self.df['high'].shift(1).rolling(50).max()
            self._rolling_low_50 = self.df['low'].shift(1).rolling(50).min()
        else:
            self._rolling_high_50 = pd.Series(np.nan, index=self.df.index)
            self._rolling_low_50 = pd.Series(np.nan, index=self.df.index)
            
        # Fast lookup structures using int64 nanosecond timestamps
        if isinstance(self.df.index, pd.DatetimeIndex):
            self._idx_ns = self.df.index.astype('int64').values
        else:
            if 'timestamp' in self.df.columns:
                self._idx_ns = pd.to_datetime(self.df['timestamp']).astype('int64').values
            else:
                self._idx_ns = self.df.index.values

        self._trend_dict = dict(zip(self._idx_ns, self._trend_series.values))
        self._close_dict = dict(zip(self._idx_ns, self.df['close'].values))
        self._rolling_high_dict = dict(zip(self._idx_ns, self._rolling_high_50.values))
        self._rolling_low_dict = dict(zip(self._idx_ns, self._rolling_low_50.values))
        
        self._close_vals = self.df['close'].values
        self._rolling_high_vals = self._rolling_high_50.values
        self._rolling_low_vals = self._rolling_low_50.values
        self._high_vals = self.df['high'].values
        self._low_vals = self.df['low'].values

        
    # ============== HIGHER TIMEFRAME TREND ==============
    def identify_trend(self, t=None):
        """
        Market trend identify kare: Bullish, Bearish, ya Ranging
        """
        if t is not None:
            t_ns = pd.Timestamp(t).value
            val = self._trend_dict.get(t_ns)
            if val is not None:
                return val
            pos = np.searchsorted(self._idx_ns, t_ns)
            if pos == 0:
                return "UNDEFINED"
            return self._trend_series.values[pos - 1]
        return self._trend_series.values[-1] if len(self._trend_series) > 0 else "UNDEFINED"
    
    # ============== BREAK OF STRUCTURE (BOS) ==============
    def identify_bos(self, lookback=20):
        """
        BOS identify kare:
        - Bullish BOS: Previous swing high ko break kare
        - Bearish BOS: Previous swing low ko break kare
        """
        bos_signals = pd.Series(0, index=self.df.index)
        if len(self.df) < lookback + 2:
            return bos_signals
        
        recent_high = self.df['high'].shift(1).rolling(lookback).max()
        recent_low = self.df['low'].shift(1).rolling(lookback).min()
        
        current_high = self.df['high']
        current_low = self.df['low']
        is_bullish = self.df['close'] > self.df['open']
        is_bearish = self.df['close'] < self.df['open']
        
        bullish_cond = (current_high > recent_high) & is_bullish
        bearish_cond = (current_low < recent_low) & is_bearish
        
        bos_signals[bullish_cond] = 1
        bos_signals[bearish_cond] = -1
        
        bos_signals.iloc[:lookback + 1] = 0
        return bos_signals
    
    # ============== CHANGE OF CHARACTER (CHOCH) ==============
    def identify_choch(self, lookback=10):
        """
        CHOCH identify kare - jab trend change hota hai
        """
        choch_signals = pd.Series(0, index=self.df.index)
        if len(self.df) < lookback + 2:
            return choch_signals
            
        prev_lows = self.df['low'].shift(2).rolling(lookback - 1).min()
        prev_highs = self.df['high'].shift(2).rolling(lookback - 1).max()
        
        low_minus_2 = self.df['low'].shift(2)
        high_minus_2 = self.df['high'].shift(2)
        
        current_low = self.df['low']
        current_high = self.df['high']
        is_bullish = self.df['close'] > self.df['open']
        is_bearish = self.df['close'] < self.df['open']
        
        bullish_cond = (low_minus_2 < prev_lows) & (current_low > prev_lows) & is_bullish
        bearish_cond = (high_minus_2 > prev_highs) & (current_high < prev_highs) & is_bearish
        
        choch_signals[bullish_cond] = 1
        choch_signals[bearish_cond] = -1
        
        choch_signals.iloc[:lookback + 1] = 0
        return choch_signals
    
    # ============== FAIR VALUE GAP (FVG) ==============
    def identify_fvg(self):
        """
        FVG identify kare - 3 candles ka pattern
        """
        fvg_data = []
        if len(self.df) < 3:
            return fvg_data
        
        c1_high = self.df['high'].shift(1)
        c1_low = self.df['low'].shift(1)
        c3_high = self.df['high'].shift(-1)
        c3_low = self.df['low'].shift(-1)
        
        bullish_fvg_mask = c3_low > c1_high
        bearish_fvg_mask = c3_high < c1_low
        
        matching_indices = np.where(bullish_fvg_mask | bearish_fvg_mask)[0]
        matching_indices = matching_indices[(matching_indices >= 1) & (matching_indices < len(self.df) - 1)]
        
        for i in matching_indices:
            h1 = c1_high.iloc[i]
            l1 = c1_low.iloc[i]
            h3 = c3_high.iloc[i]
            l3 = c3_low.iloc[i]
            
            if l3 > h1:
                gap_size = ((l3 - h1) / h1) * 100
                fvg_data.append({
                    'index': int(i),
                    'timestamp': self.df.index[i],
                    'type': 'BULLISH_FVG',
                    'top': float(h1),
                    'bottom': float(l3),
                    'gap_size': float(gap_size)
                })
            elif h3 < l1:
                gap_size = ((l1 - h3) / l1) * 100
                fvg_data.append({
                    'index': int(i),
                    'timestamp': self.df.index[i],
                    'type': 'BEARISH_FVG',
                    'top': float(l1),
                    'bottom': float(h3),
                    'gap_size': float(gap_size)
                })
        
        return fvg_data
    
    # ============== ORDER BLOCKS (OB) ==============
    def identify_order_blocks(self, lookback=5):
        """
        Order Blocks identify kare
        """
        ob_data = []
        if len(self.df) < lookback + 2:
            return ob_data
            
        recent_high = self.df['high'].shift(1).rolling(lookback).max()
        recent_low = self.df['low'].shift(1).rolling(lookback).min()
        recent_volume_mean = self.df['volume'].shift(1).rolling(lookback).mean()
        
        low_minus_1 = self.df['low'].shift(1)
        high_minus_1 = self.df['high'].shift(1)
        
        current_high = self.df['high']
        current_low = self.df['low']
        is_bullish = self.df['close'] > self.df['open']
        is_bearish = self.df['close'] < self.df['open']
        
        bullish_ob_mask = (current_high > recent_high) & is_bullish & (recent_low == low_minus_1)
        bearish_ob_mask = (current_low < recent_low) & is_bearish & (recent_high == high_minus_1)
        
        matching_indices = np.where(bullish_ob_mask | bearish_ob_mask)[0]
        matching_indices = matching_indices[matching_indices >= lookback + 1]
        
        for i in matching_indices:
            vol_mean = recent_volume_mean.iloc[i]
            strength = float(self.df['volume'].iloc[i] / vol_mean) if vol_mean > 0 else 1.0
            
            if bullish_ob_mask.iloc[i]:
                ob_data.append({
                    'index': int(i),
                    'timestamp': self.df.index[i],
                    'type': 'BULLISH_OB',
                    'high': float(recent_high.iloc[i]),
                    'low': float(recent_low.iloc[i]),
                    'strength': strength
                })
            else:
                ob_data.append({
                    'index': int(i),
                    'timestamp': self.df.index[i],
                    'type': 'BEARISH_OB',
                    'high': float(recent_high.iloc[i]),
                    'low': float(recent_low.iloc[i]),
                    'strength': strength
                })
                
        return ob_data
    
    # ============== LIQUIDITY IDENTIFICATION ==============
    def identify_liquidity_levels(self, lookback=20):
        """
        Liquidity levels identify karo:
        """
        liquidity = {
            'resistance': [],
            'support': []
        }
        if len(self.df) < lookback:
            return liquidity
        
        recent = self.df.tail(lookback)
        highs = recent['high'].values
        lows = recent['low'].values
        
        # Equal highs find karo (resistance)
        for i in range(len(highs) - 1):
            for j in range(i + 1, len(highs)):
                if abs(highs[i] - highs[j]) < (highs[i] * 0.001):  # 0.1% difference
                    liquidity['resistance'].append({
                        'price': float((highs[i] + highs[j]) / 2),
                        'strength': 2
                    })
        
        # Equal lows find karo (support)
        for i in range(len(lows) - 1):
            for j in range(i + 1, len(lows)):
                if abs(lows[i] - lows[j]) < (lows[i] * 0.001):
                    liquidity['support'].append({
                        'price': float((lows[i] + lows[j]) / 2),
                        'strength': 2
                    })
        
        return liquidity
    
    # ============== PREMIUM & DISCOUNT ZONE ==============
    def identify_premium_discount(self, lookback=50, t=None):
        """
        Premium aur Discount zones identify karo
        """
        df = self.df
        if t is not None:
            t_ns = pd.Timestamp(t).value
            if t_ns in self._close_dict:
                if lookback == 50:
                    high = self._rolling_high_dict[t_ns]
                    low = self._rolling_low_dict[t_ns]
                else:
                    pos = np.searchsorted(self._idx_ns, t_ns)
                    recent_highs = self._high_vals[max(0, pos - lookback) : pos]
                    recent_lows = self._low_vals[max(0, pos - lookback) : pos]
                    high = recent_highs.max() if len(recent_highs) >= lookback else np.nan
                    low = recent_lows.min() if len(recent_lows) >= lookback else np.nan
            else:
                pos = np.searchsorted(self._idx_ns, t_ns)
                if pos > 0:
                    if lookback == 50:
                        high = self._rolling_high_vals[pos - 1]
                        low = self._rolling_low_vals[pos - 1]
                    else:
                        recent_highs = self._high_vals[max(0, pos - 1 - lookback) : pos - 1]
                        recent_lows = self._low_vals[max(0, pos - 1 - lookback) : pos - 1]
                        high = recent_highs.max() if len(recent_highs) >= lookback else np.nan
                        low = recent_lows.min() if len(recent_lows) >= lookback else np.nan
                else:
                    return None
        else:
            if len(df) < lookback:
                return None
            high = self._high_vals[-lookback:].max()
            low = self._low_vals[-lookback:].min()
            
        middle = (high + low) / 2
        
        # Determine current price at timestamp t or tail
        if t is not None:
            t_ns = pd.Timestamp(t).value
            if t_ns in self._close_dict:
                current_price = self._close_dict[t_ns]
            else:
                pos = np.searchsorted(self._idx_ns, t_ns)
                current_price = self._close_vals[max(0, pos - 1)] if len(self._close_vals) > 0 else 0.0
        else:
            current_price = self._close_vals[-1] if len(self._close_vals) > 0 else 0.0
            
        if pd.isna(high) or pd.isna(low):
            return None
            
        return {
            'high': float(high),
            'low': float(low),
            'middle': float(middle),
            'premium_zone': (float(middle), float(high)),
            'discount_zone': (float(low), float(middle)),
            'current_price': float(current_price),
            'is_in_premium': bool(current_price > middle),
            'is_in_discount': bool(current_price < middle)
        }
    
    # ============== COMPLETE ANALYSIS ==============
    def get_complete_analysis(self):
        """Complete SMC analysis return kare"""
        analysis = {
            'trend': self.identify_trend(),
            'bos': self.identify_bos(),
            'choch': self.identify_choch(),
            'fvg': self.identify_fvg(),
            'order_blocks': self.identify_order_blocks(),
            'liquidity': self.identify_liquidity_levels(),
            'premium_discount': self.identify_premium_discount(),
            'last_candle': {
                'timestamp': self.df.index[-1],
                'open': float(self.df['open'].iloc[-1]),
                'high': float(self.df['high'].iloc[-1]),
                'low': float(self.df['low'].iloc[-1]),
                'close': float(self.df['close'].iloc[-1]),
                'volume': float(self.df['volume'].iloc[-1])
            }
        }
        return analysis
