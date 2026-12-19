from .data import normalize_ohlcv
from .structure import detect_swings,classify_swings,market_regime
from .models import TradeSignal,TradePlan,EntryType
from .patterns import build_conditions
from .confluence import ConfluenceScorer, compute_confluence_indicators

class ReversalStrategy:
    def __init__(self, config=None, confluence_mode=False, min_confluence_score=80.0):
        self.config = config or {}
        self.conditions = build_conditions(self.config)
        self.confluence_mode = confluence_mode or self.config.get('confluence_mode', False)
        self.min_confluence_score = min_confluence_score or self.config.get('min_confluence_score', 80.0)
        self.scorer = ConfluenceScorer(min_threshold=self.min_confluence_score) if self.confluence_mode else None

    def analyze(self, raw_df, symbol='UNKNOWN', timeframe='UNKNOWN', btc_dict=None):
        for c in self.conditions: c.reset()
        df = normalize_ohlcv(raw_df)
        
        # If Confluence Layer is active, precompute EMAs and Volume rolling indicators
        if self.confluence_mode:
            df = compute_confluence_indicators(df)
            if self.scorer and btc_dict:
                self.scorer.btc_dict = btc_dict
                
        all_swings = detect_swings(df, mode='hierarchical')
        signals = []
        last_event = set()
        last_entry_by_pattern = {}
        last_b1 = -100

        for i in range(len(df)):
            swings = [s for s in all_swings if s.index <= i - 2] # pivot confirmation delay
            regime = market_regime(swings)
            matched = []
            for c in self.conditions:
                r = c.evaluate(df, swings, regime, i, symbol=symbol)
                if r and r.valid: matched.append(r)
            if not matched: continue
            classes_seen = set()
            for r in matched:
                pat_class = 'IHS' if r.condition_id.startswith('IHS') else 'DB'
                if pat_class in classes_seen:
                    continue
                classes_seen.add(pat_class)

                # --- 80%+ Confluence Filter Gatekeeper (Toggleable Mode) ---
                confluence_meta = {}
                if self.confluence_mode and self.scorer:
                    score, passed, reasons, details = self.scorer.score_signal(df, i, r.evidence)
                    if not passed:
                        continue # Low-confluence trap rejected!
                    confluence_meta = {
                        'confluence_score': score,
                        'confluence_reasons': reasons,
                        'confluence_details': details
                    }

                b1 = r.evidence.get('bottom_1') or r.evidence.get('bottom_1_ll')
                b2 = r.evidence.get('bottom_2')
                if b1 is not None and b2 is not None:
                    key = (b1, b2, r.condition_id)
                else:
                    key = (i, r.condition_id)
                if key in last_event: continue
                
                # Anti-Duplicate Spacing per Pattern Class (enables concurrent DB + IHS stacking)
                last_pat_idx = last_entry_by_pattern.get(pat_class, -100)
                if i - last_pat_idx < 16:
                    continue
                last_entry_by_pattern[pat_class] = i
                if b1 is not None:
                    last_b1 = b1
                last_event.add(key)
                plan = TradePlan(EntryType(r.evidence.get('entry_type','breakout_market')),r.evidence.get('stop_type','custom'),r.evidence.get('rr',2.13),r.stop_loss,r.take_profit)
                signals.append(TradeSignal(symbol,timeframe,r.pattern,r.condition_id,regime,i,r.entry,r.stop_loss,r.take_profit,plan,r.evidence|confluence_meta|{'matched_conditions':[x.condition_id for x in matched]},r.explanation))
        return signals, all_swings

