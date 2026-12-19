from abc import ABC, abstractmethod
from ..models import ConditionResult, Pattern, Regime
from ..risk import rr_target

class Condition(ABC):
    id: str
    pattern: Pattern
    @abstractmethod
    def evaluate(self, df, swings, regime, index): ...
    def reset(self): pass
    def result(self, df, index, entry, stop, rr, evidence, explanation, entry_type='breakout_market', stop_type='custom'):
        if stop >= entry: return None
        target=rr_target(entry, stop, rr)
        return ConditionResult(True,self.id,self.pattern,index,float(entry),float(stop),float(target),
            evidence|{'entry_type':entry_type,'stop_type':stop_type,'rr':rr},explanation)

def lows(swings): return [s for s in swings if s.kind=='low']
def highs(swings): return [s for s in swings if s.kind=='high']
def body_break_above(df,i,level): return float(df.close.iloc[i])>level and float(df.open.iloc[i])<=level
