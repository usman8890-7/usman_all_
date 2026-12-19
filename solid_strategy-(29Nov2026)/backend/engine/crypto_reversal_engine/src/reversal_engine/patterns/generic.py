from .base import Condition,lows,highs,body_break_above
from ..models import Pattern,Regime
MAP={'triple_bottom':Pattern.TRIPLE_BOTTOM,'falling_wedge':Pattern.FALLING_WEDGE,'inverted_head_shoulders':Pattern.INVERTED_HEAD_SHOULDERS,'bullish_pennant':Pattern.BULLISH_PENNANT}
class GenericCondition(Condition):
    def __init__(self,cid,pattern,rr=2.13,entry_type='breakout_market'): self.id=cid; self.pattern=pattern; self.rr=rr; self.entry_type=entry_type
    def evaluate(self,df,swings,regime,index):
        if regime not in (Regime.BEARISH,Regime.TRANSITION): return None
        hs=[x for x in highs(swings) if x.index<index]; ls=[x for x in lows(swings) if x.index<index]
        if not hs or not ls:return None
        neck=hs[-1].wick_price; low=ls[-1].wick_price
        if not body_break_above(df,index,neck):return None
        entry=float(df.close.iloc[index]); stop=low*0.999
        if stop>=entry:return None
        return self.result(df,index,entry,stop,self.rr,{'neckline':neck,'recent_low':ls[-1].index},f'{self.id}: {self.pattern.value} condition trigger; replace/extend this condition module with your exact formation rules.',self.entry_type,'pattern_wick')
def build_generic(key,ids,cfg):
    return [GenericCondition(cid,MAP[key],cfg.get(cid,{}).get('rr',2.13),cfg.get(cid,{}).get('entry','breakout_market')) for cid in ids]
