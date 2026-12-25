"""
Import terminal SMC strategy from project root (single source of truth).
"""
from __future__ import annotations

import sys
from pathlib import Path

# algo_trade_bot/ (parent of SMC_Trading_Dashboard/)
_PROJECT_ROOT = Path(__file__).resolve().parents[4]
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from config.settings import Config  # noqa: E402
from smc_analyzer import SMCAnalyzer  # noqa: E402
from strategy import SMCStrategy  # noqa: E402
from data_fetcher import BinanceDataFetcher  # noqa: E402

__all__ = ["Config", "SMCAnalyzer", "SMCStrategy", "BinanceDataFetcher", "PROJECT_ROOT"]

PROJECT_ROOT = _PROJECT_ROOT
