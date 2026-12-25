"""
SMC (Smart Money Concepts) market structure analyzer.
Identifies: Trend, BOS, CHOCH, Order Blocks, FVG, Premium/Discount zones.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd


class SMCAnalyzer:
    """Analyzes OHLCV DataFrame for Smart Money Concepts."""

    def __init__(self, df: pd.DataFrame) -> None:
        if df is None or len(df) < 10:
            raise ValueError("DataFrame must have at least 10 candles.")
        required = {"open", "high", "low", "close", "volume"}
        missing = required - set(df.columns)
        if missing:
            raise ValueError(f"DataFrame missing columns: {missing}")
        self.df = df.copy()

    # ── Trend ─────────────────────────────────────────────────────────────────

    def identify_trend(self) -> str:
        """Return BULLISH | BEARISH | RANGING based on swing structure."""
        closes = self.df["close"].values
        if len(closes) < 20:
            return "RANGING"
        short_ma = np.mean(closes[-10:])
        long_ma = np.mean(closes[-20:])
        recent_slope = closes[-1] - closes[-10]
        if short_ma > long_ma and recent_slope > 0:
            return "BULLISH"
        if short_ma < long_ma and recent_slope < 0:
            return "BEARISH"
        return "RANGING"

    # ── BOS (Break of Structure) ──────────────────────────────────────────────

    def identify_bos(self, lookback: int = 5) -> pd.Series:
        """
        Returns Series with:
          +1 = bullish BOS (price broke above recent high)
          -1 = bearish BOS (price broke below recent low)
           0 = no BOS
        """
        series = pd.Series(0, index=self.df.index, dtype=int)
        highs = self.df["high"].values
        lows = self.df["low"].values
        closes = self.df["close"].values

        for i in range(lookback, len(self.df)):
            recent_high = np.max(highs[i - lookback: i])
            recent_low = np.min(lows[i - lookback: i])
            if closes[i] > recent_high:
                series.iloc[i] = 1
            elif closes[i] < recent_low:
                series.iloc[i] = -1
        return series

    # ── CHOCH (Change of Character) ───────────────────────────────────────────

    def identify_choch(self, lookback: int = 3) -> pd.Series:
        """
        Returns +1 | -1 | 0 indicating a change of character swing.
        A bullish CHOCH is when price sweeps a low then closes strongly up.
        """
        series = pd.Series(0, index=self.df.index, dtype=int)
        highs = self.df["high"].values
        lows = self.df["low"].values
        opens = self.df["open"].values
        closes = self.df["close"].values

        for i in range(lookback * 2, len(self.df)):
            prev_lows = lows[i - lookback: i]
            prev_highs = highs[i - lookback: i]
            prev_trend_low = np.min(prev_lows)
            prev_trend_high = np.max(prev_highs)

            # Bullish CHOCH: swept the low, then strong bullish close
            if lows[i] < prev_trend_low and closes[i] > opens[i]:
                body = abs(closes[i] - opens[i])
                wick = highs[i] - max(opens[i], closes[i])
                if body > wick:
                    series.iloc[i] = 1

            # Bearish CHOCH: swept the high, then strong bearish close
            elif highs[i] > prev_trend_high and closes[i] < opens[i]:
                body = abs(closes[i] - opens[i])
                wick = min(opens[i], closes[i]) - lows[i]
                if body > wick:
                    series.iloc[i] = -1

        return series

    # ── Order Blocks ──────────────────────────────────────────────────────────

    def identify_order_blocks(self, lookback: int = 10) -> List[Dict[str, Any]]:
        """
        Identify the last N bearish/bullish order blocks.
        A bearish OB = last bearish candle before a bullish impulse.
        A bullish OB = last bullish candle before a bearish impulse.
        """
        obs: List[Dict[str, Any]] = []
        df = self.df
        closes = df["close"].values
        opens = df["open"].values
        highs = df["high"].values
        lows = df["low"].values

        for i in range(2, min(len(df) - 2, lookback * 3)):
            idx = len(df) - 1 - i
            if idx < 2:
                break

            # Bullish OB: bearish candle followed by strong bullish move
            if closes[idx] < opens[idx]:  # bearish candle
                if closes[idx + 1] > opens[idx + 1] and closes[idx + 1] > highs[idx]:
                    obs.append(
                        {
                            "type": "BULLISH_OB",
                            "index": idx,
                            "timestamp": str(df.index[idx]),
                            "top": highs[idx],
                            "bottom": lows[idx],
                            "open": opens[idx],
                            "close": closes[idx],
                        }
                    )

            # Bearish OB: bullish candle followed by strong bearish move
            elif closes[idx] > opens[idx]:  # bullish candle
                if closes[idx + 1] < opens[idx + 1] and closes[idx + 1] < lows[idx]:
                    obs.append(
                        {
                            "type": "BEARISH_OB",
                            "index": idx,
                            "timestamp": str(df.index[idx]),
                            "top": highs[idx],
                            "bottom": lows[idx],
                            "open": opens[idx],
                            "close": closes[idx],
                        }
                    )

            if len(obs) >= lookback:
                break

        return obs

    # ── Fair Value Gaps ───────────────────────────────────────────────────────

    def identify_fvg(self) -> List[Dict[str, Any]]:
        """
        Fair Value Gap: 3-candle pattern where gap exists between candle[0].high
        and candle[2].low (bullish) or candle[0].low and candle[2].high (bearish).
        """
        fvgs: List[Dict[str, Any]] = []
        highs = self.df["high"].values
        lows = self.df["low"].values

        for i in range(1, len(self.df) - 1):
            # Bullish FVG
            if lows[i + 1] > highs[i - 1]:
                fvgs.append(
                    {
                        "type": "BULLISH_FVG",
                        "index": i,
                        "timestamp": str(self.df.index[i]),
                        "top": lows[i + 1],
                        "bottom": highs[i - 1],
                    }
                )
            # Bearish FVG
            elif highs[i + 1] < lows[i - 1]:
                fvgs.append(
                    {
                        "type": "BEARISH_FVG",
                        "index": i,
                        "timestamp": str(self.df.index[i]),
                        "top": lows[i - 1],
                        "bottom": highs[i + 1],
                    }
                )

        return fvgs

    # ── Premium / Discount ────────────────────────────────────────────────────

    def identify_premium_discount(
        self, lookback: int = 50
    ) -> Optional[Dict[str, float]]:
        """
        Identifies swing high and swing low over `lookback` candles.
        Returns equilibrium (50%) as the premium/discount split.
        """
        recent = self.df.tail(lookback)
        if len(recent) < 10:
            return None
        swing_high = recent["high"].max()
        swing_low = recent["low"].min()
        equilibrium = (swing_high + swing_low) / 2
        return {
            "swing_high": swing_high,
            "swing_low": swing_low,
            "middle": equilibrium,
            "premium_zone": (equilibrium + swing_high) / 2,
            "discount_zone": (equilibrium + swing_low) / 2,
        }
