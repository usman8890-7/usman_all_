from dataclasses import dataclass, field
from enum import Enum
from typing import Any
class Regime(str,Enum): BULLISH='bullish'; BEARISH='bearish'; SIDEWAYS='sideways'; TRANSITION='transition'; UNKNOWN='unknown'
class Pattern(str,Enum): DOUBLE_BOTTOM='double_bottom'; TRIPLE_BOTTOM='triple_bottom'; FALLING_WEDGE='falling_wedge'; INVERTED_HEAD_SHOULDERS='inverted_head_shoulders'; BULLISH_PENNANT='bullish_pennant'
class EntryType(str,Enum): BREAKOUT_MARKET='breakout_market'; RETEST_LIMIT='retest_limit'
@dataclass
class Swing: index:int; timestamp:Any; kind:str; body_price:float; wick_price:float; label:str|None=None
@dataclass
class TradePlan:
    entry_type:EntryType; stop_type:str; rr:float; stop_price:float|None=None; target_price:float|None=None; params:dict[str,Any]=field(default_factory=dict)
@dataclass
class ConditionResult:
    valid:bool; condition_id:str; pattern:Pattern; trigger_index:int|None=None; entry:float|None=None; stop_loss:float|None=None; take_profit:float|None=None; evidence:dict[str,Any]=field(default_factory=dict); explanation:str=''
@dataclass
class TradeSignal:
    symbol:str; timeframe:str; pattern:Pattern; condition_id:str; regime:Regime; signal_index:int; entry:float; stop_loss:float; take_profit:float; plan:TradePlan; evidence:dict[str,Any]=field(default_factory=dict); explanation:str=''
