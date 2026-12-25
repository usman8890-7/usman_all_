"""
Strategy 4 — SMC Multi-Confirmation
=====================================
Ported and adapted from the original D drive strategy file, using the exact original SMCStrategy
and SMCAnalyzer logic to ensure identical behavior, while fully adhering to the BaseStrategy interface.
"""
from __future__ import annotations

import pandas as pd
import numpy as np

from strategy.base import BaseStrategy
from strategy.smc_multi_confirmation.strategy_orig import SMCStrategy

try:
    from config.settings import MIN_SL_PCT
except ImportError:
    MIN_SL_PCT = 0.010



def resample_ohlcv(df: pd.DataFrame, rule_str: str) -> pd.DataFrame:
    # Ensure DatetimeIndex
    temp_df = df.copy()
    if not isinstance(temp_df.index, pd.DatetimeIndex):
        if "timestamp" in temp_df.columns:
            temp_df.index = pd.to_datetime(temp_df["timestamp"])
        else:
            temp_df.index = pd.to_datetime(temp_df.index)
            
    if temp_df.index.tz is not None:
        temp_df.index = temp_df.index.tz_localize(None)
        
    resampled = pd.DataFrame()
    resampled["open"] = temp_df["open"].resample(rule_str).first()
    resampled["high"] = temp_df["high"].resample(rule_str).max()
    resampled["low"] = temp_df["low"].resample(rule_str).min()
    resampled["close"] = temp_df["close"].resample(rule_str).last()
    if "volume" in temp_df.columns:
        resampled["volume"] = temp_df["volume"].resample(rule_str).sum()
    else:
        resampled["volume"] = 0.0
    resampled = resampled.dropna()
    return resampled


class SMCMultiConfirmationStrategy(BaseStrategy):
    """
    Wrapper for Strategy 4 - SMC Multi-Confirmation.
    Fully implements the BaseStrategy interface using the exact original SMCStrategy.
    """

    def __init__(self) -> None:
        # Configuration parameters
        self.htf_bias_enabled: bool = True
        self.htf_bias_timeframe: str = "1h"
        self.min_conditions: int = 3
        self.sequential_trades_only: bool = False
        self.direction_lock: bool = False
        self.allow_pyramiding: bool = False
        # Optional: user's requested entry timeframe (for resampling when base data is finer)
        self.entry_timeframe: str | None = None
        
        # Internal cache
        self._cached_df_key: tuple | None = None
        self._strategy_instance: SMCStrategy | None = None
        self._signals_cache: pd.DataFrame | None = None

    @property
    def name(self) -> str:
        return "smc_multi_confirmation"

    @property
    def display_name(self) -> str:
        return "Strategy 4 — SMC Multi-Confirmation"

    def _ensure_cache(self, df: pd.DataFrame) -> None:
        if len(df) == 0:
            return
            
        first_ts = df["timestamp"].iloc[0] if "timestamp" in df.columns else df.index[0]
        last_ts = df["timestamp"].iloc[-1] if "timestamp" in df.columns else df.index[-1]
        first_close = float(df["close"].iloc[0]) if "close" in df.columns else 0.0
        last_close = float(df["close"].iloc[-1]) if "close" in df.columns else 0.0
        
        cache_key = (
            len(df),
            str(first_ts),
            str(last_ts),
            first_close,
            last_close,
            self.htf_bias_enabled,
            self.htf_bias_timeframe,
            self.entry_timeframe,  # included so TF change invalidates cache
        )
        
        if self._cached_df_key == cache_key and self._strategy_instance is not None:
            return

        # ── If entry_timeframe is set and coarser than base df, resample ──
        # Example: base df is 15m data, user's entry TF is 4h → resample to 4h
        df_for_entry = df
        if self.entry_timeframe:
            _TF_RULE = {
                "1m": "1min",  "3m": "3min",  "5m": "5min",  "15m": "15min",
                "30m": "30min", "1h": "1h",   "2h": "2h",   "4h": "4h",
                "6h": "6h",    "8h": "8h",    "12h": "12h",  "1d": "1D",
                "3d": "3D",    "1w": "1W",
            }
            rule = _TF_RULE.get(self.entry_timeframe.lower())
            if rule and rule not in ("1min", "3min", "5min"):  # only resample if coarser
                try:
                    df_for_entry = resample_ohlcv(df, rule)
                    if len(df_for_entry) < 2:
                        df_for_entry = df  # fallback to base if resample yields nothing
                except Exception:
                    df_for_entry = df  # fallback on any error
            
        # Resample all required HTF timeframes from the finest base data
        df_confirm = resample_ohlcv(df, "1h")
        df_h4 = resample_ohlcv(df, "4h")
        df_d1 = resample_ohlcv(df, "1D")
        df_15m = resample_ohlcv(df, "15min")
        
        # Initialize original SMCStrategy with resampled entry data + all bias TFs
        self._strategy_instance = SMCStrategy(
            df_entry=df_for_entry,
            df_confirm=df_confirm,
            df_h4=df_h4,
            df_d1=df_d1,
            df_15m=df_15m
        )
        
        # Calculate full signal dataframe using original strategy logic
        # We pass fixed_trade_size=100.0 as a dummy risk amount to ensure signals are computed,
        # then dynamically scale the size inside generate_signal() using the actual risk_amount.
        self._signals_cache = self._strategy_instance.generate_signals(
            fixed_trade_size=100.0,
            reward_ratio=3.3,
            direction="both",
            enable_htf_bias=self.htf_bias_enabled,
            htf_bias_timeframes=self.htf_bias_timeframe
        )
        
        # Build mapping from base index i to signal row for O(1) loop lookup speed
        self._signal_row_by_idx = [None] * len(df)
        if self._signals_cache is not None and not self._signals_cache.empty:
            cache_index = self._signals_cache.index
            if isinstance(cache_index, pd.DatetimeIndex):
                cache_ns = cache_index.tz_localize(None).astype('int64').values
                if "timestamp" in df.columns:
                    base_ts = pd.to_datetime(df["timestamp"])
                else:
                    base_ts = pd.to_datetime(df.index)
                base_ns = base_ts.tz_localize(None).astype('int64').values
                
                ns_to_pos = {ns: idx for idx, ns in enumerate(cache_ns)}
                
                for base_i in range(len(df)):
                    ns = base_ns[base_i]
                    pos = ns_to_pos.get(ns)
                    if pos is not None:
                        self._signal_row_by_idx[base_i] = self._signals_cache.iloc[pos]
                    else:
                        idx = np.searchsorted(cache_ns, ns)
                        if idx > 0:
                            self._signal_row_by_idx[base_i] = self._signals_cache.iloc[idx - 1]
            else:
                for base_i in range(len(df)):
                    if base_i < len(self._signals_cache):
                        self._signal_row_by_idx[base_i] = self._signals_cache.iloc[base_i]
        
        self._cached_df_key = cache_key


    def generate_signal(
        self,
        df: pd.DataFrame,
        i: int,
        risk_amount: float,
        reward_ratio: float | None = None,
        htf_bias_enabled: bool | None = None,
        min_conditions: int | None = None,
    ):
        # 1. Update strategy config fields dynamically if provided
        if htf_bias_enabled is not None:
            self.htf_bias_enabled = htf_bias_enabled
        if min_conditions is not None:
            self.min_conditions = min_conditions
            
        # 2. Ensure signals are precalculated
        self._ensure_cache(df)
        
        # 3. Retrieve the precomputed signal row in O(1) time
        if not hasattr(self, "_signal_row_by_idx") or i >= len(self._signal_row_by_idx):
            return None
            
        row = self._signal_row_by_idx[i]
        if row is None or row["signal"] == 0:
            return None
            
        # Symmetrical stop loss / take profit / size mapping from precalculated values
        entry = float(row["entry_price"])
        sl = float(row["stop_loss"])
        
        global_min_sl = MIN_SL_PCT

            
        if global_min_sl > 0:
            if entry > sl:  # Buy
                sl = min(sl, entry * (1 - global_min_sl))
            else:  # Sell
                sl = max(sl, entry * (1 + global_min_sl))
        
        # Symmetrical size recalculation based on actual risk_amount on each tick
        rr = reward_ratio if reward_ratio is not None else 3.3
        trade_risk = abs(entry - sl)
        if trade_risk > 0:
            if entry > sl:  # Buy
                tp = entry + rr * trade_risk
                size = risk_amount / trade_risk
            else:  # Sell
                tp = entry - rr * trade_risk
                size = risk_amount / trade_risk
            return float(entry), float(sl), float(tp), float(size)
                
        return None
