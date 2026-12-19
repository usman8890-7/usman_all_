from .base import Condition, recent_lows, recent_highs, body_close_above
from ..models import Pattern, Regime
class SimplePatternCondition(Condition):
    def __init__(self,id,pattern,rr=2.13): self.id=id; self.pattern=pattern; self.rr=rr
    def evaluate(self,df,swings,regime,index):
        if regime not in (Regime.BEARISH,Regime.TRANSITION): return None
        lows=recent_lows(swings); highs=recent_highs(swings)
        if len(lows)<2 or not highs: return None
        low=lows[-1]; hs=[h for h in highs if h.index<index]
        if not hs: return None
        neckline=hs[-1].wick_price
        if not body_close_above(df,index,neckline): return None
        entry=float(df.close.iloc[index]); stop=float(low.wick_price)*0.999
        return self.make_result(df,regime,index,entry,stop,self.rr,{'neckline':neckline,'low':low.index},f'{self.id}: structural bullish reversal/continuation trigger confirmed by body breakout.')
