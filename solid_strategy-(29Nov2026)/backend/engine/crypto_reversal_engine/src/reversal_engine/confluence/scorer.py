import pandas as pd
import numpy as np
from typing import Dict, List, Tuple, Optional
from .btc_cycle import is_btc_bullish

class ConfluenceScorer:
    """
    Evaluates 5 Pillars of Market Confluence for Reversal Signals:
    1. Base Pattern Structure (Capitulation Low + Held Floor) -> 20%
    2. EMA Trend / Golden Cross (EMA 20 > EMA 50 or Price > EMA 100) -> 20%
    3. Institutional Volume Footprint (Breakout Volume >= 1.2x MA or B2 Exhaustion) -> 20%
    4. BTC Macro Cycle Alignment (BTC above 50 EMA on 1H) -> 20%
    5. Breakout Retest / Solid Body Close (Close >= Neckline * 0.998) -> 20%
    """
    def __init__(self, min_threshold: float = 80.0, btc_dict: Optional[Dict] = None):
        self.min_threshold = min_threshold
        self.btc_dict = btc_dict

    def score_signal(self, df: pd.DataFrame, signal_index: int, evidence: Dict) -> Tuple[float, bool, List[str], Dict]:
        score = 20.0
        reasons = ["Pattern_Structure"]
        details = {
            "pillar_1_pattern": True,
            "pillar_2_ema": False,
            "pillar_3_volume": False,
            "pillar_4_btc": False,
            "pillar_5_retest": False
        }
        
        if signal_index < 0 or signal_index >= len(df):
            return score, False, reasons, details
            
        row = df.iloc[signal_index]
        neckline = evidence.get('neckline', evidence.get('neckline_wick', row['close']))
        b1_idx = evidence.get('bottom_1', evidence.get('head', signal_index - 10))
        b2_idx = evidence.get('bottom_2', evidence.get('right_shoulder', signal_index - 3))
        
        # Pillar 2: EMA Trend / Golden Cross / Dynamic Support
        has_ema100 = 'ema100' in df.columns
        has_ema50 = 'ema50' in df.columns
        has_ema20 = 'ema20' in df.columns
        
        ema_bullish = False
        if has_ema100 and (row['close'] >= row['ema100'] * 0.99):
            ema_bullish = True
        elif has_ema20 and has_ema50 and (row['ema20'] >= row['ema50']):
            ema_bullish = True
            
        if ema_bullish:
            score += 20.0
            reasons.append("EMA_Uptrend_Cross")
            details["pillar_2_ema"] = True
            
        # Pillar 3: Volume Confirmation (Surge on Breakout or Exhaustion at B2)
        vol_surge = False
        if 'vol_ma20' in df.columns and 'volume' in df.columns:
            vol_surge = row['volume'] >= (1.20 * row['vol_ma20'])
            
        vol_exhaustion = False
        if 'volume' in df.columns and 0 <= b1_idx < len(df) and 0 <= b2_idx < len(df):
            vol_exhaustion = df['volume'].iloc[b2_idx] <= (df['volume'].iloc[b1_idx] * 1.10)
            
        if vol_surge or vol_exhaustion:
            score += 20.0
            reasons.append("Volume_Surge_Exhaustion" if vol_surge else "Volume_Exhaustion")
            details["pillar_3_volume"] = True
            
        # Pillar 4: BTC Macro Cycle Alignment
        ts = row.get('timestamp')
        btc_ok = is_btc_bullish(ts, self.btc_dict)
        if btc_ok:
            score += 20.0
            reasons.append("BTC_Cycle_Aligned")
            details["pillar_4_btc"] = True
            
        # Pillar 5: Breakout Retest / Solid Body Close Confirmation
        body_ok = row['close'] >= (neckline * 0.998)
        prev_held = (signal_index > 0 and df['close'].iloc[signal_index - 1] >= (neckline * 0.995))
        if body_ok or prev_held:
            score += 20.0
            reasons.append("Solid_Body_Breakout_Retest")
            details["pillar_5_retest"] = True
            
        passed = score >= self.min_threshold
        return score, passed, reasons, details
