from dataclasses import dataclass,asdict
from .strategy import ReversalStrategy
@dataclass
class BacktestTrade:
    signal:object; exit_index:int|None; exit_price:float|None; reason:str; r_multiple:float
class Backtester:
    def __init__(self, strategy=None, conservative_same_bar=True, sl_lockout_bars=16):
        self.strategy = strategy or ReversalStrategy()
        self.conservative_same_bar = conservative_same_bar
        self.sl_lockout_bars = sl_lockout_bars

    def run(self, df, symbol='UNKNOWN', timeframe='UNKNOWN'):
        signals, _ = self.strategy.analyze(df, symbol, timeframe)
        trades = []
        occupied = set()
        last_sl_exit = -100

        for sig in signals:
            sig_key = (sig.signal_index, sig.pattern)
            if sig_key in occupied:
                continue
            # Post-SL Breakdown Lockout: Suppress buying into falling knife right after an SL
            b2_idx = sig.evidence.get('bottom_2', -1) if hasattr(sig, 'evidence') and sig.evidence else -1
            if self.sl_lockout_bars > 0 and b2_idx < last_sl_exit and last_sl_exit <= sig.signal_index <= last_sl_exit + self.sl_lockout_bars:
                continue
            occupied.add(sig_key)
            exit_i = None
            px = None
            reason = 'OPEN'
            for j in range(sig.signal_index + 1, len(df)):
                hi = float(df.high.iloc[j])
                lo = float(df.low.iloc[j])
                if lo <= sig.stop_loss and hi >= sig.take_profit:
                    reason = 'SL_FIRST' if self.conservative_same_bar else 'BOTH_SAME_BAR'
                    px = sig.stop_loss if self.conservative_same_bar else sig.take_profit
                    exit_i = j
                    break
                if lo <= sig.stop_loss:
                    reason = 'SL'
                    px = sig.stop_loss
                    exit_i = j
                    break
                if hi >= sig.take_profit:
                    reason = 'TP'
                    px = sig.take_profit
                    exit_i = j
                    break

            if 'SL' in reason and exit_i is not None:
                last_sl_exit = exit_i

            risk = sig.entry - sig.stop_loss
            r = ((px - sig.entry) / risk) if px is not None and risk > 0 else 0.0
            trades.append(BacktestTrade(sig, exit_i, px, reason, r))

        return trades
