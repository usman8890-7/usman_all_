"""
Backtest engine — uses terminal SMCStrategy.backtest() (project root strategy.py).

DATA SOURCE PRIORITY:
  1. Local PKL cache : data/cache/{exchange}/{market_type}/{timeframe}/{SYMBOL}.pkl
  2. Smart gap-fill  : downloads only missing head/tail from exchange, appends to PKL
  3. Full download   : only if PKL is absent or unreadable
No CSV files are ever read or written by this engine.
"""
from __future__ import annotations

import logging
import os
import hashlib
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd

from app.core.exchange_manager import ExchangeManager
from app.core.candle_cache import clean_symbol
from app.core.strategy_builder import build_backtest_strategy
from app.core.risk_calculator import calculate_fee
from app.database.schemas import (
    BacktestRequest,
    BacktestResponse,
    BacktestTradeResult,
    DailyPnl,
)
from app.strategies.rsc_strategy_adapter import Config

logger = logging.getLogger(__name__)


def _env_int(name: str, default: int, minimum: int = 1, maximum: int = 256) -> int:
    try:
        return max(minimum, min(int(os.getenv(name, str(default))), maximum))
    except Exception:
        return default


_SYNC_POOL_WORKERS = _env_int("RSC_BACKTEST_SYNC_POOL_WORKERS", 32, 5, 256)
_candle_sync_pool = ThreadPoolExecutor(
    max_workers=_SYNC_POOL_WORKERS,
    thread_name_prefix="candle-sync",
)


def _format_trade_duration(entry_date: object, exit_date: object) -> tuple[str, int]:
    try:
        entry_dt = pd.to_datetime(entry_date)
        exit_dt = pd.to_datetime(exit_date)
        if pd.isna(entry_dt) or pd.isna(exit_dt):
            return "", 0
        total_minutes = max(0, int((exit_dt - entry_dt).total_seconds() // 60))
    except Exception:
        return "", 0

    days = total_minutes // 1440
    hours = (total_minutes % 1440) // 60
    minutes = total_minutes % 60
    parts: list[str] = []
    if days > 0:
        parts.append(f"{days}d")
    if hours > 0:
        parts.append(f"{hours}h")
    if minutes > 0 or not parts:
        parts.append(f"{minutes}m")
    return " ".join(parts), total_minutes


def normalize_trade_duration_fields(trades: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for trade in trades or []:
        row = dict(trade)
        duration, duration_minutes = _format_trade_duration(
            row.get("entry_date") or row.get("entryDate"),
            row.get("exit_date") or row.get("exitDate"),
        )
        if duration:
            row["duration"] = duration
            row["duration_minutes"] = duration_minutes
        normalized.append(row)
    return normalized


# Project root = 4 levels up from this file
PROJECT_ROOT = Path(__file__).resolve().parents[4]
RAW_DATA_DIR = PROJECT_ROOT / "data" / "raw"
RESULT_CACHE_DIR = PROJECT_ROOT / "data" / "cache" / "backtest_results"


def _backtest_result_cache_path(req: BacktestRequest) -> Optional[Path]:
    """Return a stable cache path for an exact request + candle file fingerprint."""
    try:
        from app.core.candle_cache import pkl_path_ohlcv

        symbol = clean_symbol(req.symbol)
        exchange = (getattr(req, "exchange", None) or "binance").lower().strip()
        market_type = (getattr(req, "market_type", None) or "futures").lower().strip()
        timeframe = req.timeframe.lower().strip()
        strategy_ids_raw = getattr(req, "strategy_ids", None) or getattr(req, "strategy_id", None)

        timeframes = {timeframe}
        if _strategy_ids_contain(strategy_ids_raw, {"smc_multi_confirmation", "strategy_4", "4", "smc4"}) and getattr(req, "htf_bias_enabled", True):
            timeframes.add(_required_finest_timeframe(timeframe, getattr(req, "htf_bias_timeframe", "1h")))

        fingerprints = []
        for tf in sorted(timeframes):
            p = pkl_path_ohlcv(symbol, market_type, tf, exchange)
            if not p.exists():
                return None
            st = p.stat()
            fingerprints.append({
                "timeframe": tf,
                "path": str(p.relative_to(PROJECT_ROOT)),
                "size": st.st_size,
                "mtime_ns": st.st_mtime_ns,
            })

        config = req.model_dump(mode="json")
        payload = {
            "cache_version": 2,
            "config": config,
            "candle_files": fingerprints,
        }
        key = hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()
        return RESULT_CACHE_DIR / exchange / market_type / timeframe / f"{symbol}_{key}.json"
    except Exception:
        return None


def load_cached_backtest_result(req: BacktestRequest) -> Optional[dict]:
    path = _backtest_result_cache_path(req)
    if path is None or not path.exists():
        return None
    try:
        with open(path, "r") as f:
            payload = json.load(f)
        result = payload.get("result")
        return result if isinstance(result, dict) else None
    except Exception as exc:
        logger.debug("[BacktestResultCache] load failed: %s", exc)
        return None


def save_cached_backtest_result(req: BacktestRequest, result: dict) -> None:
    path = _backtest_result_cache_path(req)
    if path is None:
        return
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(f"{path.stem}.{os.getpid()}.{threading.get_ident()}.tmp")
        with open(tmp, "w") as f:
            json.dump({"result": result}, f, separators=(",", ":"))
        tmp.replace(path)
    except Exception as exc:
        logger.debug("[BacktestResultCache] save failed: %s", exc)
        try:
            tmp.unlink(missing_ok=True)  # type: ignore[name-defined]
        except Exception:
            pass


class BacktestEngine:
    def __init__(self, exchange_manager: ExchangeManager) -> None:
        self.exchange_manager = exchange_manager

    def _build_empty_response(
        self,
        req: BacktestRequest,
        symbol: str,
        tf: str,
        market_type: str,
        exchange: str,
        reward_ratio: float,
        max_trades_per_day: int,
    ) -> BacktestResponse:
        direction = "long" if req.direction == "long" else ("short" if req.direction == "short" else "both")
        allowed_cap = req.allocated_size if req.allocated_size is not None else req.account_size
        reserve_cap = req.account_size - allowed_cap
        return BacktestResponse(
            symbol=symbol,
            timeframe=tf,
            direction=direction,
            date_from=req.date_from or "",
            date_to=req.date_to or "",
            account_size=req.account_size,
            risk_pct=req.risk_pct,
            reward_ratio=reward_ratio,
            max_trades_per_day=max_trades_per_day,
            sharpe_ratio=0.0,
            sortino_ratio=0.0,
            total_trades=0,
            winning_trades=0,
            losing_trades=0,
            long_trades=0,
            short_trades=0,
            win_rate=0.0,
            profit_factor=0.0,
            total_rr_win=0.0,
            total_rr_loss=0.0,
            net_pnl_rr=0.0,
            gross_pnl_usd=0.0,
            total_fees_usd=0.0,
            net_pnl_usd=0.0,
            largest_win_usd=0.0,
            largest_loss_usd=0.0,
            avg_win_usd=0.0,
            avg_loss_usd=0.0,
            max_drawdown_usd=0.0,
            max_drawdown_pct=0.0,
            daily_breakdown=[],
            trades=[],
            allocated_size=req.allocated_size,
            allocation_mode=req.allocation_mode,
            total_account_capital=req.account_size,
            allowed_trading_capital=allowed_cap,
            reserve_capital=reserve_cap,
            risk_amount_per_trade=0.0,
            roi_on_allowed_capital=0.0,
            roi_on_total_capital=0.0,
            config=req.model_dump(),
            is_short_history=True,
        )

    def run(self, req: BacktestRequest, offline: bool = False) -> BacktestResponse:
        if req.allocated_size is not None and req.allocated_size > req.account_size:
            raise ValueError("Allowed Trading Capital cannot exceed Total Capital")
        symbol = clean_symbol(req.symbol)
        market_type = (getattr(req, "market_type", None) or "futures").lower().strip()
        exchange = (getattr(req, "exchange", None) or "binance").lower().strip()

        reward_ratio = req.reward_ratio if req.reward_ratio is not None else Config.REWARD_RATIO
        max_trades_per_day = req.max_trades_per_day if req.max_trades_per_day is not None else 0  # 0 = unlimited
        # Use the actual user-selected max_concurrent (do NOT override with max_trades_per_day)
        max_concurrent = req.max_concurrent
        if max_concurrent is None or max_concurrent <= 0:
            max_concurrent = 999
        tf = req.timeframe.lower().strip()

        # ── DEBUG: Log every resolved config field before execution ─────────────
        logger.info(
            "[BacktestEngine] CONFIG RECEIVED: symbol=%s, market_type=%s, exchange=%s, "
            "timeframe=%s, direction=%s, date_from=%s, date_to=%s, "
            "account_size=%s, allocated_size=%s, risk_pct=%s%%, reward_ratio=%s, "
            "max_trades_per_day=%s (%s), max_concurrent=%s, "
            "compounding_enabled=%s, market_type=%s, offline=%s",
            req.symbol, market_type, exchange,
            tf, getattr(req, 'direction', 'both'), req.date_from, req.date_to,
            req.account_size, getattr(req, 'allocated_size', None), req.risk_pct, reward_ratio,
            max_trades_per_day, ('UNLIMITED' if max_trades_per_day == 0 else f'max {max_trades_per_day}/day'),
            max_concurrent,
            getattr(req, 'compounding_enabled', False), market_type, offline,
        )

        # ── Calculate Warmup start to prepend 1000 candles of history for accurate lookbacks ──
        from app.core.candle_cache import get_timeframe_minutes, _to_utc_timestamp, _last_closed_candle_time
        from datetime import timedelta
        tf_mins = get_timeframe_minutes(tf)
        warmup_delta = timedelta(minutes=tf_mins * 1000)
        warmup_start = None
        warmup_days = req.days
        if req.date_from:
            try:
                start_dt = _to_utc_timestamp(req.date_from).to_pydatetime()
                warmup_start = (start_dt - warmup_delta).isoformat()
            except Exception:
                pass
        else:
            warmup_days = req.days + int((tf_mins * 1000) / 1440) + 1

        # ── Fetch data: PKL cache first, then smart incremental sync ─────────────
        df_base = (
            self._load_local_pkl_if_covers(
                symbol, tf, warmup_start, req.date_to, market_type, exchange, warmup_days
            )
            if offline
            else None
        )
        if df_base is not None:
            logger.info("[BacktestEngine] %s %s — Loaded from local PKL cache (%d candles)", symbol, tf, len(df_base))
        else:
            logger.info(
                "[BacktestEngine] %s %s — PKL cache missing/incomplete — running smart gap-fill sync...",
                symbol, tf,
            )
            try:
                from app.core.candle_cache import sync_ohlcv_from_exchange
                df_base = sync_ohlcv_from_exchange(
                    self.exchange_manager,
                    exchange,
                    symbol,
                    tf,
                    warmup_days,
                    market_type,
                    date_from=warmup_start,
                    date_to=req.date_to,
                    force_fresh=False,
                )
            except Exception as e:
                raise ConnectionError(
                    f"{symbol} {tf} data could not be verified through the latest "
                    f"closed candle; backtest was not run: {e}"
                ) from e

            if df_base is None or df_base.empty:
                logger.warning("[BacktestEngine] No data available for %s — returning empty result.", symbol)
                return self._build_empty_response(req, symbol, tf, market_type, exchange, reward_ratio, max_trades_per_day)

        # ── Ensure 'timestamp' column exists if it's stored in the DatetimeIndex ──
        if df_base is not None and not df_base.empty:
            if "timestamp" not in df_base.columns:
                if df_base.index.name == "timestamp":
                    df_base = df_base.reset_index()
                elif isinstance(df_base.index, pd.DatetimeIndex):
                    df_base.index.name = "timestamp"
                    df_base = df_base.reset_index()

        # ── Warmup candles are passed to strategy builder (no date filter here) ──
        # df_base = self._apply_date_filter(df_base, req.date_from, req.date_to)

        # ── CRITICAL: Force RangeIndex (0,1,2,...) — MUST match terminal ─────
        # Terminal's run_backtest() uses range(50, len(df)-1) with integer i.
        # Strategy code uses range(ob_end_idx, i) — breaks with DatetimeIndex!
        # This is the exact same reset_index(drop=True) that main_backtest.py does.
        if "timestamp" not in df_base.columns and hasattr(df_base.index, 'to_series'):
            df_base["timestamp"] = df_base.index.to_series().values
        df_base = df_base.reset_index(drop=True)
        if "timestamp" in df_base.columns:
            df_base["timestamp"] = pd.to_datetime(df_base["timestamp"])
        logger.info(
            "[BacktestEngine] %s %s — RangeIndex enforced, %d candles ready for engine",
            symbol, tf, len(df_base)
        )

        strategy = build_backtest_strategy(
            df_base,
            strategy_ids=getattr(req, "strategy_ids", None) or getattr(req, "strategy_id", None),
        )

        # ── Strategy 4: ensure finest TF data for correct HTF bias resampling ──
        # If user picks entry=4h + bias=15m, we need 15m data to resample correctly.
        # Detect the minimum (finest) TF needed across entry + all bias TFs.
        strategy_ids_raw = getattr(req, "strategy_ids", None) or getattr(req, "strategy_id", None)
        is_smc4 = (
            strategy_ids_raw is not None and (
                (isinstance(strategy_ids_raw, str) and "smc_multi_confirmation" in strategy_ids_raw)
                or (isinstance(strategy_ids_raw, list) and any("smc_multi_confirmation" in str(s) for s in strategy_ids_raw))
            )
        )
        if is_smc4 and getattr(req, "htf_bias_enabled", True):
            # TF ordering from finest to coarsest
            _TF_MINUTES = {"1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "45m": 45,
                           "1h": 60, "2h": 120, "3h": 180, "4h": 240, "6h": 360, "8h": 480,
                           "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080}
            entry_mins = _TF_MINUTES.get(tf, 60)

            # Parse selected bias TFs from the request (comma-sep string or list)
            raw_bias_tf = getattr(req, "htf_bias_timeframe", "1h") or "1h"
            if isinstance(raw_bias_tf, list):
                bias_tfs = [str(t).strip().lower() for t in raw_bias_tf if t]
            else:
                bias_tfs = [t.strip().lower() for t in str(raw_bias_tf).split(",") if t.strip()]

            # Map display names (15m, 1h, 4h, 1d) to ccxt/pandas format
            _NORM = {"15m": "15m", "1h": "1h", "4h": "4h", "1d": "1d",
                     "15min": "15m", "1hour": "1h", "4hour": "4h", "1day": "1d",
                     "45m": "45m", "3h": "3h", "45min": "45m", "3hour": "3h"}
            bias_tfs_norm = [_NORM.get(t, t) for t in bias_tfs]
            bias_mins = [_TF_MINUTES.get(t, 99999) for t in bias_tfs_norm]

            min_bias_mins = min(bias_mins) if bias_mins else entry_mins
            finest_mins = min(entry_mins, min_bias_mins)

            # Reverse-lookup finest TF string
            _MINS_TO_TF = {v: k for k, v in _TF_MINUTES.items()}
            finest_tf = _MINS_TO_TF.get(finest_mins, tf)

            if finest_tf != tf:
                # Need finer base data — download at finest_tf and resample entry TF
                logger.info(
                    "[BacktestEngine] %s SMC4 — Entry TF=%s but bias needs %s; loading finest TF using cache at %s",
                    symbol, tf, finest_tf, finest_tf
                )
                df_finest = self._load_local_pkl_if_covers(symbol, finest_tf, warmup_start, req.date_to, market_type, exchange, warmup_days)
                if df_finest is None:
                    logger.info(
                        "[BacktestEngine] %s Finest %s — PKL missing — running gap-fill sync...",
                        symbol, finest_tf,
                    )
                    try:
                        df_finest = sync_ohlcv_from_exchange(
                            self.exchange_manager, exchange, symbol, finest_tf,
                            warmup_days, market_type,
                            date_from=warmup_start, date_to=req.date_to,
                            force_fresh=False,
                        )
                    except Exception as e:
                        logger.warning("[BacktestEngine] Finest TF sync failed for %s %s: %s", symbol, finest_tf, e)
                        df_finest = self._load_local_pkl(symbol, finest_tf, market_type, exchange)
                        if df_finest is not None:
                            logger.info("[BacktestEngine] Fallback PKL loaded for finest TF %s %s", symbol, finest_tf)
                if df_finest is None:
                    raise ValueError(f"Finest TF data not found locally and online fetch failed for {symbol} {finest_tf}")
                # Ensure 'timestamp' column exists if it's stored in the DatetimeIndex
                if df_finest is not None and not df_finest.empty:
                    if "timestamp" not in df_finest.columns:
                        if df_finest.index.name == "timestamp":
                            df_finest = df_finest.reset_index()
                        elif isinstance(df_finest.index, pd.DatetimeIndex):
                            df_finest.index.name = "timestamp"
                            df_finest = df_finest.reset_index()
                # df_finest = self._apply_date_filter(df_finest, req.date_from, req.date_to)
                if "timestamp" not in df_finest.columns and hasattr(df_finest.index, 'to_series'):
                    df_finest["timestamp"] = df_finest.index.to_series().values
                df_finest = df_finest.reset_index(drop=True)
                if "timestamp" in df_finest.columns:
                    df_finest["timestamp"] = pd.to_datetime(df_finest["timestamp"])

                # Rebuild strategy using finest base data (strategy will resample both entry TF + bias TFs)
                strategy = build_backtest_strategy(
                    df_finest,
                    strategy_ids=getattr(req, "strategy_ids", None) or getattr(req, "strategy_id", None),
                )

        df_entry = strategy.df_entry

        if len(df_entry) < 2:
            logger.warning("[BacktestEngine] %s has less than 2 candles in requested range. Returning empty response.", symbol)
            return self._build_empty_response(req, symbol, tf, market_type, exchange, reward_ratio, max_trades_per_day)

        # Detect if history is short / incomplete
        is_short_history = False
        try:
            from app.core.candle_cache import _resolve_range
            start_needed, _ = _resolve_range(req.days, req.date_from, req.date_to, timeframe=tf)
            actual_start = pd.to_datetime(df_entry["timestamp"].iloc[0] if "timestamp" in df_entry.columns else df_entry.index[0])
            if actual_start.tzinfo is not None:
                actual_start = actual_start.tz_localize(None)
            
            start_needed_naive = start_needed
            if start_needed_naive.tzinfo is not None:
                start_needed_naive = start_needed_naive.replace(tzinfo=None)
            
            if actual_start > start_needed_naive + pd.Timedelta(days=1):
                is_short_history = True
        except Exception as ex_short:
            logger.warning("[BacktestEngine] Failed to determine is_short_history for %s: %s", symbol, ex_short)

        # Resolve user's actual requested start/end date string for reporting
        if req.date_from:
            date_from_str = req.date_from[:10]
        else:
            from app.core.candle_cache import _last_closed_candle_time
            last_closed = _last_closed_candle_time(tf)
            date_from_str = str((last_closed - timedelta(days=req.days)).date())

        if req.date_to:
            date_to_str = req.date_to[:10]
        else:
            from app.core.candle_cache import _last_closed_candle_time
            last_closed = _last_closed_candle_time(tf)
            date_to_str = str(last_closed.date())

        direction = "long" if req.direction == "long" else ("short" if req.direction == "short" else "both")

        raw = strategy.backtest(
            account_size=req.account_size,
            risk_pct=req.risk_pct,
            fixed_trade_size=req.fixed_trade_size,
            max_trades_per_day=max_trades_per_day,
            max_concurrent=max_concurrent,
            reward_ratio=reward_ratio,
            direction=direction,
            account_loss_limit_usd=getattr(req, "account_loss_limit_usd", None),
            allocated_size=getattr(req, "allocated_size", None),
            loss_limit_pct=getattr(req, "loss_limit_pct", None),
            loss_limit_type=getattr(req, "loss_limit_type", "combined"),
            loss_limit_relative_to_allocated=getattr(req, "loss_limit_relative_to_allocated", False),
            compounding_enabled=getattr(req, "compounding_enabled", False),
            compounding_frequency=getattr(req, "compounding_frequency", "monthly"),
            compounding_reinvest_pct=getattr(req, "compounding_reinvest_pct", 50.0),
            compounding_custom_days=getattr(req, "compounding_custom_days", 15),
            compounding_cap=getattr(req, "compounding_cap", None),
            maker_fee=getattr(req, "maker_fee", 0.0),
            taker_fee=getattr(req, "taker_fee", 0.0),
            # ── Strategy 4 custom parameters ──
            htf_bias_enabled=getattr(req, "htf_bias_enabled", True),
            htf_bias_timeframe=getattr(req, "htf_bias_timeframe", "1h"),
            sequential_trades_only=getattr(req, "sequential_trades_only", False),
            direction_lock=getattr(req, "direction_lock", False),
            allow_pyramiding=getattr(req, "allow_pyramiding", False),
            min_conditions=getattr(req, "min_conditions", 3),
            date_from=date_from_str,
            date_to=date_to_str,
            # ── Strategy 5 custom parameters ──
            entry_offset=getattr(req, "entry_offset", None),
            use_2x_sl_3_2_rr=getattr(req, "use_2x_sl_3_2_rr", False),
            partial_rr=getattr(req, "partial_rr", None),
            partial_pct=getattr(req, "partial_pct", 50.0),
            is_multi_coin=getattr(req, "is_multi_coin", False),
            # Market Type
            market_type=market_type,
            # Entry TF: passed so strategy can resample entry candles from finer base data
            entry_timeframe=tf,
        )

        trades = self._apply_fees(raw.get("trades", []), req)
        return self._compute_metrics(trades, req, date_from_str, date_to_str, raw, is_short_history=is_short_history)

    # ── Helper: Load local CSV only if it covers the requested date range ─────

    def _load_local_pkl_if_covers(
        self,
        symbol: str,
        timeframe: str,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        market_type: str = "futures",
        exchange: str = "binance",
        days: int = 30,
    ) -> Optional[pd.DataFrame]:
        """
        Load local PKL cache only if it covers the full requested date range.
        Returns None → caller will trigger smart gap-fill sync.
        """
        df = self._load_local_pkl(symbol, timeframe, market_type, exchange)
        if df is None:
            return None

        from app.core.candle_cache import _resolve_range

        try:
            start_needed, end_needed = _resolve_range(days, date_from, date_to, timeframe=timeframe)
            req_start = pd.Timestamp(start_needed)
            req_end   = pd.Timestamp(end_needed)
            # Normalise to tz-naive for comparison
            if req_start.tzinfo is not None:
                req_start = req_start.tz_localize(None)
            if req_end.tzinfo is not None:
                req_end = req_end.tz_localize(None)
        except Exception:
            return None

        # Check actual PKL timestamps; metadata is not authoritative.
        try:
            ts_col = pd.to_datetime(df["timestamp"]) if "timestamp" in df.columns else pd.Series(dtype="datetime64[ns]")
            if not ts_col.empty:
                ts_naive = ts_col.dt.tz_localize(None) if ts_col.dt.tz is not None else ts_col
                pkl_start = ts_naive.min()
                pkl_end   = ts_naive.max()
                if req_start < pkl_start:
                    logger.info(
                        "[BacktestEngine] %s %s — PKL starts %s, need %s → gap-fill required",
                        symbol, timeframe,
                        pkl_start.strftime("%Y-%m-%d"), req_start.strftime("%Y-%m-%d"),
                    )
                    return None
                if req_end > pkl_end:
                    logger.info(
                        "[BacktestEngine] %s %s — PKL ends %s, need %s → gap-fill required",
                        symbol, timeframe,
                        pkl_end.strftime("%Y-%m-%d %H:%M"), req_end.strftime("%Y-%m-%d %H:%M"),
                    )
                    return None
                from app.core.candle_cache import _assert_latest_range_complete, metadata_has_verified_coverage
                if not metadata_has_verified_coverage(
                    symbol, market_type, timeframe, exchange, days, date_from, date_to
                ):
                    indexed = df.set_index(pd.DatetimeIndex(pd.to_datetime(df["timestamp"], utc=True)))
                    _assert_latest_range_complete(
                        indexed, start_needed, end_needed, timeframe, symbol
                    )
                return df
        except Exception as e:
            logger.warning("[BacktestEngine] PKL timestamp check failed: %s", e)
            return None

        return df

    def _load_local_pkl(
        self,
        symbol: str,
        timeframe: str,
        market_type: str = "futures",
        exchange: str = "binance",
    ) -> Optional[pd.DataFrame]:
        """
        Load local PKL cache file. Returns DataFrame with RangeIndex and 'timestamp' column.
        Checks structured cache path and legacy fallback paths (PKL only — no CSV).
        """
        ex = exchange.lower().strip()
        mt = market_type.lower().strip()

        from app.core.candle_cache import pkl_path_ohlcv

        # Primary structured path
        candidates = [
            pkl_path_ohlcv(symbol, market_type, timeframe, exchange),
        ]

        # Legacy fallback PKL paths (no CSV)
        if ex == "binance":
            candidates += [
                PROJECT_ROOT / "data" / f"{symbol}_{mt}_{timeframe}.pkl",
                PROJECT_ROOT / "data" / f"{symbol}_futures_{timeframe}.pkl",
                RAW_DATA_DIR / f"{symbol}_{timeframe}_backtest.pkl",
                RAW_DATA_DIR / f"{symbol}_{timeframe.lower()}_backtest.pkl",
            ]
        else:
            candidates.append(PROJECT_ROOT / "data" / f"{ex}_{symbol}_{mt}_{timeframe}.pkl")

        for path in candidates:
            if path.exists():
                try:
                    df = pd.read_pickle(path)
                    if "timestamp" not in df.columns:
                        if df.index.name == "timestamp":
                            df = df.reset_index()
                        elif isinstance(df.index, pd.DatetimeIndex):
                            df.index.name = "timestamp"
                            df = df.reset_index()
                    if "timestamp" in df.columns:
                        df["timestamp"] = pd.to_datetime(df["timestamp"])
                    df = df.sort_values("timestamp").reset_index(drop=True)
                    logger.info("[BacktestEngine] Loaded PKL: %s (%d rows)", path.name, len(df))
                    return df
                except Exception as e:
                    logger.warning("[BacktestEngine] PKL load failed (%s): %s", path.name, e)
        return None

    # Legacy shim names — kept for any external code that calls them
    def _load_local_csv_if_covers(self, symbol, timeframe, date_from=None, date_to=None, market_type="futures", exchange="binance"):
        return self._load_local_pkl_if_covers(symbol, timeframe, date_from, date_to, market_type, exchange)

    def _load_local_csv(self, symbol, timeframe, market_type="futures", exchange="binance"):
        return self._load_local_pkl(symbol, timeframe, market_type, exchange)

    def _apply_date_filter(
        self,
        df: pd.DataFrame,
        date_from: Optional[str],
        date_to: Optional[str],
    ) -> pd.DataFrame:
        """
        Apply date range filter matching EXACTLY how main_backtest.py does it:
          df = df[df['timestamp'] >= start_dt].reset_index(drop=True)
        Always preserves RangeIndex after filtering.
        """
        if df is None or df.empty:
            return df

        if "timestamp" not in df.columns:
            logger.warning("[BacktestEngine] No 'timestamp' column — skipping date filter")
            return df

        # Normalize timestamp column to timezone-naive datetime to prevent naive/aware comparison crashes
        try:
            ts_series = pd.to_datetime(df["timestamp"])
            if hasattr(ts_series, 'dt') and ts_series.dt.tz is not None:
                ts_series = ts_series.dt.tz_localize(None)
            df["timestamp"] = ts_series
        except Exception as e:
            logger.warning("[BacktestEngine] Timestamp timezone normalization failed: %s", e)

        ts = df["timestamp"]

        if date_from:
            try:
                dt_from = pd.Timestamp(date_from)
                if dt_from.tzinfo is not None:
                    dt_from = dt_from.tz_localize(None)
                df = df[ts >= dt_from].reset_index(drop=True)  # RangeIndex!
                ts = df["timestamp"]  # refresh after filter
            except Exception as e:
                logger.warning("[BacktestEngine] date_from parse error: %s", e)

        if date_to:
            try:
                dt_to = pd.Timestamp(date_to)
                if dt_to.tzinfo is not None:
                    dt_to = dt_to.tz_localize(None)
                dt_to = dt_to.replace(hour=23, minute=59, second=59)  # full day
                df = df[ts <= dt_to].reset_index(drop=True)  # RangeIndex!
            except Exception as e:
                logger.warning("[BacktestEngine] date_to parse error: %s", e)

        logger.info(
            "[BacktestEngine] Date filter %s → %s: result %d candles (RangeIndex)",
            date_from, date_to, len(df)
        )
        return df

    def run_multi(self, symbols: List[str], base_req: BacktestRequest):
        from concurrent.futures import ThreadPoolExecutor, as_completed
        from app.database.schemas import MultiBacktestResponse, PairBacktestResult

        pair_results: List[PairBacktestResult] = []
        errors: List[str] = []

        allocated_coin_balance = base_req.account_size
        allocated_coin_size = getattr(base_req, "allocated_size", None)

        def _run_single(sym: str) -> PairBacktestResult:
            single = base_req.model_copy(update={
                "symbol": sym,
                "account_size": allocated_coin_balance,
                "allocated_size": allocated_coin_size
            })
            res = self.run(single)
            return PairBacktestResult(symbol=sym, result=res)

        # Run all symbols in parallel; tune with RSC_BACKTEST_MULTI_WORKERS.
        max_workers = min(
            len(symbols),
            _env_int(
                "RSC_BACKTEST_MULTI_WORKERS",
                min(max((os.cpu_count() or 4) * 2, 8), 32),
                1,
                64,
            ),
        )
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futures = {pool.submit(_run_single, sym): sym for sym in symbols}
            for future in as_completed(futures):
                sym = futures[future]
                try:
                    pair_results.append(future.result())
                except Exception as e:
                    logger.warning("[BacktestEngine] Skipping coin %s due to backtest failure: %s", sym, e)

        # Sort results to match original symbol order
        order = {sym: i for i, sym in enumerate(symbols)}
        pair_results.sort(key=lambda p: order.get(p.symbol, 999))

        if not pair_results:
            raise ValueError("No symbols to backtest")

        combined = self._build_combined(pair_results, symbols, base_req)
        return MultiBacktestResponse(pairs=pair_results, combined=combined)

    def _recompute_response_metrics(self, res: "BacktestResponse") -> None:
        if not res.trades:
            return
        
        from collections import defaultdict
        from app.database.schemas import DailyPnl
        import numpy as np

        wins = [t for t in res.trades if t.status == "WIN"]
        losses = [t for t in res.trades if t.status == "LOSS"]
        longs = [t for t in res.trades if t.direction == "LONG"]
        shorts = [t for t in res.trades if t.direction == "SHORT"]

        total = len(res.trades)
        win_count = len(wins)
        gross_profit = sum(t.pnl_usd for t in wins)
        gross_loss = abs(sum(t.pnl_usd for t in losses))
        net_pnl_usd = round(sum(t.net_pnl_usd for t in res.trades), 4)
        total_fees = round(sum(t.fee_paid for t in res.trades), 6)

        res.total_trades = total
        res.winning_trades = win_count
        res.losing_trades = len(losses)
        res.long_trades = len(longs)
        res.short_trades = len(shorts)
        res.win_rate = round(win_count / max(total, 1) * 100, 2)
        res.profit_factor = round(gross_profit / max(gross_loss, 0.001), 4)
        res.total_rr_win = round(sum(t.actual_rr for t in wins), 4)
        res.total_rr_loss = round(sum(abs(t.actual_rr) for t in losses), 4)
        res.net_pnl_rr = round(sum(t.actual_rr for t in res.trades), 4)
        res.gross_pnl_usd = round(sum(t.pnl_usd for t in res.trades), 4)
        res.total_fees_usd = total_fees
        res.net_pnl_usd = net_pnl_usd
        res.largest_win_usd = max((t.pnl_usd for t in wins), default=0.0)
        res.largest_loss_usd = min((t.pnl_usd for t in losses), default=0.0)
        res.avg_win_usd = round(sum(t.pnl_usd for t in wins) / max(win_count, 1), 4)
        res.avg_loss_usd = round(sum(t.pnl_usd for t in losses) / max(len(losses), 1), 4)

        # Drawdown calculation based on daily cumulative PnL
        daily = defaultdict(lambda: {"pnl_usd": 0.0, "trades": 0, "wins": 0, "losses": 0})
        for t in res.trades:
            date_str = str(t.entry_date)[:10]
            daily[date_str]["pnl_usd"] += t.net_pnl_usd
            daily[date_str]["trades"] += 1
            if t.status == "WIN":
                daily[date_str]["wins"] += 1
            elif t.status == "LOSS":
                daily[date_str]["losses"] += 1

        daily_breakdown = [
            DailyPnl(
                date=date_str,
                pnl_usd=round(v["pnl_usd"], 4),
                trades=v["trades"],
                wins=v["wins"],
                losses=v["losses"]
            )
            for date_str, v in sorted(daily.items())
        ]
        res.daily_breakdown = daily_breakdown

        starting_balance = res.account_size
        allowed_trading_capital = res.allocated_size if res.allocated_size is not None else res.account_size
        res.roi_on_allowed_capital = round((net_pnl_usd / allowed_trading_capital * 100.0) if allowed_trading_capital > 0 else 0.0, 4)
        res.roi_on_total_capital = round((net_pnl_usd / starting_balance * 100.0) if starting_balance > 0 else 0.0, 4)

        running_balance = starting_balance
        peak = starting_balance
        max_dd_usd = 0.0
        max_dd_pct = 0.0
        for d in daily_breakdown:
            running_balance += d.pnl_usd
            if running_balance > peak:
                peak = running_balance
            dd_usd = peak - running_balance
            dd_pct = (dd_usd / peak * 100.0) if peak > 0 else 0.0
            if dd_usd > max_dd_usd:
                max_dd_usd = dd_usd
            if dd_pct > max_dd_pct:
                max_dd_pct = dd_pct
        res.max_drawdown_usd = round(max_dd_usd, 4)
        res.max_drawdown_pct = round(max_dd_pct, 4)

        # Sharpe & Sortino
        daily_pnls = [float(v.pnl_usd) for v in daily_breakdown]
        daily_returns = [pnl / starting_balance for pnl in daily_pnls] if starting_balance > 0 else []
        sharpe_ratio = 0.0
        sortino_ratio = 0.0
        if len(daily_returns) >= 2:
            avg_ret = np.mean(daily_returns)
            std_ret = np.std(daily_returns, ddof=1)
            if std_ret > 0:
                sharpe_ratio = float((avg_ret / std_ret) * np.sqrt(365))
            
            neg_ret = [r for r in daily_returns if r < 0]
            if len(neg_ret) >= 1:
                downside_std = np.sqrt(np.mean([r**2 for r in neg_ret]))
                if downside_std > 0:
                    sortino_ratio = float((avg_ret / downside_std) * np.sqrt(365))
        res.sharpe_ratio = round(sharpe_ratio, 4)
        res.sortino_ratio = round(sortino_ratio, 4)

    def _build_combined(self, pair_results: list, symbols: list, base_req: BacktestRequest) -> "BacktestResponse":
        """Build the aggregated combined BacktestResponse from a list of PairBacktestResult."""
        from collections import defaultdict
        from app.database.schemas import DailyPnl
        import numpy as np

        first = pair_results[0].result

        # Calculate Capital safety and mode aggregates
        allocation_mode = getattr(base_req, "allocation_mode", "per_coin")
        is_shared = allocation_mode in ("shared", "combined")
        num_coins = len(pair_results)

        if is_shared:
            starting_balance = base_req.account_size
            allowed_trading_capital = base_req.allocated_size if base_req.allocated_size is not None else base_req.account_size
        else: # Separate Balance (per_coin)
            starting_balance = base_req.account_size * num_coins
            allowed_trading_capital = base_req.allocated_size * num_coins if base_req.allocated_size is not None else base_req.account_size * num_coins

        # Collect all trades from all pairs
        all_trades = []
        for p in pair_results:
            all_trades.extend(p.result.trades)

        # Portfolio-level Compounding logic
        compounding_enabled = getattr(base_req, "compounding_enabled", False)
        compounding_frequency = getattr(base_req, "compounding_frequency", "monthly")
        compounding_reinvest_pct = getattr(base_req, "compounding_reinvest_pct", 50.0)
        compounding_custom_days = getattr(base_req, "compounding_custom_days", 15)
        compounding_cap = getattr(base_req, "compounding_cap", None)

        if compounding_enabled and all_trades:
            # Sort all trades chronologically by entry_date (alphabetical sort is identical for ISO strings and much faster)
            all_trades.sort(key=lambda x: x.entry_date)

            # Determine period duration in seconds
            if compounding_frequency == "daily":
                period_sec = 24 * 3600
            elif compounding_frequency == "weekly":
                period_sec = 7 * 24 * 3600
            elif compounding_frequency == "monthly":
                period_sec = 30 * 24 * 3600
            elif compounding_frequency == "custom_days":
                period_sec = compounding_custom_days * 24 * 3600
            else:
                period_sec = 30 * 24 * 3600

            from datetime import datetime

            if is_shared:
                # ── SHARED mode: one unified portfolio balance, one scale factor ──────────
                start_time_ts = datetime.fromisoformat(all_trades[0].entry_date).timestamp()

                trades_by_entry_period = defaultdict(list)
                trades_by_exit_period = defaultdict(list)
                max_exit_ts = start_time_ts
                for t in all_trades:
                    entry_ts = datetime.fromisoformat(t.entry_date).timestamp()
                    exit_ts = datetime.fromisoformat(t.exit_date).timestamp()
                    entry_p = max(0, int((entry_ts - start_time_ts) // period_sec))
                    exit_p = max(0, int((exit_ts - start_time_ts) // period_sec))
                    trades_by_entry_period[entry_p].append((t, entry_ts, exit_ts))
                    trades_by_exit_period[exit_p].append((t, entry_ts, exit_ts))
                    if exit_ts > max_exit_ts:
                        max_exit_ts = exit_ts

                max_period_idx = int((max_exit_ts - start_time_ts) // period_sec) + 1
                coin_balance = starting_balance  # shared pool

                for p_idx in range(max_period_idx + 1):
                    scale_factor = coin_balance / starting_balance
                    for t, _, _ in trades_by_entry_period[p_idx]:
                        t.quantity = round(t.quantity * scale_factor, 6)
                        t.pnl_usd = round(t.pnl_usd * scale_factor, 4)
                        t.fee_paid = round(t.fee_paid * scale_factor, 6)
                        t.net_pnl_usd = round(t.net_pnl_usd * scale_factor, 4)
                    period_net_pnl = sum(t.net_pnl_usd for t, _, _ in trades_by_exit_period[p_idx])
                    if period_net_pnl > 0:
                        coin_balance += period_net_pnl * (compounding_reinvest_pct / 100.0)
                    else:
                        coin_balance += period_net_pnl
                    if compounding_cap is not None:
                        coin_balance = min(coin_balance, float(compounding_cap))

            else:
                # ── PER-COIN mode: each coin compounds independently ───────────────────────
                # Per-coin starting capital = account_size (each coin trades its own $100)
                per_coin_start = base_req.account_size  # e.g. $100 per coin

                for p in pair_results:
                    coin_trades = p.result.trades  # already references objects in all_trades
                    if not coin_trades:
                        continue

                    coin_trades_sorted = sorted(coin_trades, key=lambda t: t.entry_date)
                    coin_start_ts = datetime.fromisoformat(coin_trades_sorted[0].entry_date).timestamp()

                    # Build per-coin period buckets
                    coin_by_entry: dict = defaultdict(list)
                    coin_by_exit: dict = defaultdict(list)
                    coin_max_exit_ts = coin_start_ts
                    for t in coin_trades_sorted:
                        entry_ts = datetime.fromisoformat(t.entry_date).timestamp()
                        exit_ts = datetime.fromisoformat(t.exit_date).timestamp()
                        entry_p = max(0, int((entry_ts - coin_start_ts) // period_sec))
                        exit_p = max(0, int((exit_ts - coin_start_ts) // period_sec))
                        coin_by_entry[entry_p].append(t)
                        coin_by_exit[exit_p].append(t)
                        if exit_ts > coin_max_exit_ts:
                            coin_max_exit_ts = exit_ts

                    coin_max_period = int((coin_max_exit_ts - coin_start_ts) // period_sec) + 1
                    coin_balance = per_coin_start

                    for p_idx in range(coin_max_period + 1):
                        scale_factor = coin_balance / per_coin_start

                        # Scale trades entering this period
                        for t in coin_by_entry[p_idx]:
                            t.quantity = round(t.quantity * scale_factor, 6)
                            t.pnl_usd = round(t.pnl_usd * scale_factor, 4)
                            t.fee_paid = round(t.fee_paid * scale_factor, 6)
                            t.net_pnl_usd = round(t.net_pnl_usd * scale_factor, 4)

                        # Compound this coin's balance at period end using its own exits
                        period_net_pnl = sum(t.net_pnl_usd for t in coin_by_exit[p_idx])
                        if period_net_pnl > 0:
                            coin_balance += period_net_pnl * (compounding_reinvest_pct / 100.0)
                        else:
                            coin_balance += period_net_pnl
                        if compounding_cap is not None:
                            coin_balance = min(coin_balance, float(compounding_cap))

            # Recompute response metrics for each pair based on their scaled trades
            for p in pair_results:
                self._recompute_response_metrics(p.result)

        # Sort all trades chronologically by entry_date
        all_trades.sort(key=lambda x: x.entry_date)

        # Apply Option A (Combined Monthly Loss Limit) if requested
        loss_limit_pct = getattr(base_req, "loss_limit_pct", None)
        loss_limit_type = getattr(base_req, "loss_limit_type", "combined")
        loss_limit_relative_to_allocated = getattr(base_req, "loss_limit_relative_to_allocated", False)

        if loss_limit_pct is not None and loss_limit_type == "combined":
            filtered_trades = []
            portfolio_balance = starting_balance
            
            current_month = None
            month_start_balance = starting_balance
            month_allocated_base = allowed_trading_capital
            month_locked = False
            lock_timestamp = None
            
            from datetime import datetime
            for t in all_trades:
                entry_dt = datetime.fromisoformat(t.entry_date)
                trade_month = (entry_dt.year, entry_dt.month)
                
                if current_month is None:
                    current_month = trade_month
                    month_start_balance = portfolio_balance
                    month_locked = False
                    lock_timestamp = None
                elif trade_month != current_month:
                    current_month = trade_month
                    month_start_balance = portfolio_balance
                    month_locked = False
                    lock_timestamp = None
                
                # If the month is locked and this trade entered after the lock timestamp, skip it
                if month_locked and entry_dt >= lock_timestamp:
                    continue
                
                filtered_trades.append(t)
                portfolio_balance += t.net_pnl_usd
                
                # Check if this trade caused a breach
                base_cap = month_allocated_base if loss_limit_relative_to_allocated else month_start_balance
                if base_cap > 0:
                    month_loss = month_start_balance - portfolio_balance
                    loss_pct = (month_loss / base_cap) * 100.0
                    if loss_pct >= loss_limit_pct:
                        month_locked = True
                        exit_dt = datetime.fromisoformat(t.exit_date)
                        if lock_timestamp is None or exit_dt > lock_timestamp:
                            lock_timestamp = exit_dt
            
            all_trades = filtered_trades

        # Recompute total trades, win rates, etc. from the final list of trades
        total_all = len(all_trades)
        wins = [t for t in all_trades if t.status == "WIN"]
        losses = [t for t in all_trades if t.status == "LOSS"]
        longs = [t for t in all_trades if t.direction == "LONG"]
        shorts = [t for t in all_trades if t.direction == "SHORT"]

        total_wins = len(wins)
        gross_profit = sum(t.pnl_usd for t in wins)
        gross_loss = abs(sum(t.pnl_usd for t in losses))

        # Collect and aggregate daily breakdowns
        daily = defaultdict(lambda: {"pnl_usd": 0.0, "trades": 0, "wins": 0, "losses": 0})
        for t in all_trades:
            date_str = str(t.entry_date)[:10]
            daily[date_str]["pnl_usd"] += t.net_pnl_usd
            daily[date_str]["trades"] += 1
            if t.status == "WIN":
                daily[date_str]["wins"] += 1
            elif t.status == "LOSS":
                daily[date_str]["losses"] += 1

        daily_breakdown = [
            DailyPnl(
                date=date_str,
                pnl_usd=round(v["pnl_usd"], 4),
                trades=v["trades"],
                wins=v["wins"],
                losses=v["losses"]
            )
            for date_str, v in sorted(daily.items())
        ]

        reserve_capital = starting_balance - allowed_trading_capital
        risk_pct = first.risk_pct

        # Single coin risk amount is based on its allocated capital
        single_allowed = base_req.allocated_size if base_req.allocated_size is not None else base_req.account_size
        risk_amount_per_trade = single_allowed * (risk_pct / 100.0)

        # Net PnL is the sum of net PnLs of all pairs
        net_pnl_usd = round(sum(t.net_pnl_usd for t in all_trades), 4)
        final_balance = starting_balance + net_pnl_usd

        # ROI calculations
        roi_on_allowed_capital = (net_pnl_usd / allowed_trading_capital * 100.0) if allowed_trading_capital > 0 else 0.0
        roi_on_total_capital = (net_pnl_usd / starting_balance * 100.0) if starting_balance > 0 else 0.0

        # Drawdown calculation based on daily cumulative PnL
        running_balance = starting_balance
        peak = starting_balance
        max_dd_usd = 0.0
        max_dd_pct = 0.0
        
        for d in daily_breakdown:
            running_balance += d.pnl_usd
            if running_balance > peak:
                peak = running_balance
            dd_usd = peak - running_balance
            dd_pct = (dd_usd / peak * 100.0) if peak > 0 else 0.0
            if dd_usd > max_dd_usd:
                max_dd_usd = dd_usd
            if dd_pct > max_dd_pct:
                max_dd_pct = dd_pct

        # Calculate Sharpe & Sortino ratios (ann. risk-free rate = 0)
        daily_pnls = [float(v.pnl_usd) for v in daily_breakdown]
        daily_returns = [pnl / starting_balance for pnl in daily_pnls] if starting_balance > 0 else []
        
        sharpe_ratio = 0.0
        sortino_ratio = 0.0
        if len(daily_returns) >= 2:
            avg_ret = np.mean(daily_returns)
            std_ret = np.std(daily_returns, ddof=1)
            if std_ret > 0:
                sharpe_ratio = float((avg_ret / std_ret) * np.sqrt(365))
            
            neg_ret = [r for r in daily_returns if r < 0]
            if len(neg_ret) >= 1:
                downside_std = np.sqrt(np.mean([r**2 for r in neg_ret]))
                if downside_std > 0:
                    sortino_ratio = float((avg_ret / downside_std) * np.sqrt(365))

        return BacktestResponse(
            symbol="MULTI (" + ", ".join(p.symbol for p in pair_results) + ")",
            timeframe=first.timeframe,
            direction=first.direction,
            date_from=first.date_from,
            date_to=pair_results[-1].result.date_to,
            account_size=starting_balance,
            risk_pct=first.risk_pct,
            reward_ratio=first.reward_ratio,
            max_trades_per_day=first.max_trades_per_day,
            sharpe_ratio=round(sharpe_ratio, 4),
            sortino_ratio=round(sortino_ratio, 4),
            total_trades=total_all,
            winning_trades=total_wins,
            losing_trades=len(losses),
            long_trades=len(longs),
            short_trades=len(shorts),
            win_rate=round(total_wins / max(total_all, 1) * 100, 2),
            profit_factor=round(gross_profit / max(gross_loss, 0.001), 4),
            gross_profit_usd=round(gross_profit, 4),
            gross_loss_usd=round(gross_loss, 4),
            total_rr_win=round(sum(t.actual_rr for t in wins), 4),
            total_rr_loss=round(sum(abs(t.actual_rr) for t in losses), 4),
            net_pnl_rr=round(sum(t.actual_rr for t in all_trades), 4),
            gross_pnl_usd=round(sum(t.pnl_usd for t in all_trades), 4),
            total_fees_usd=round(sum(t.fee_paid for t in all_trades), 6),
            net_pnl_usd=net_pnl_usd,
            largest_win_usd=max((t.pnl_usd for t in wins), default=0.0),
            largest_loss_usd=min((t.pnl_usd for t in losses), default=0.0),
            avg_win_usd=round(sum(t.pnl_usd for t in wins) / max(len(wins), 1), 4),
            avg_loss_usd=round(sum(t.pnl_usd for t in losses) / max(len(losses), 1), 4),
            max_drawdown_usd=round(max_dd_usd, 4),
            max_drawdown_pct=round(max_dd_pct, 4),
            daily_breakdown=daily_breakdown,
            trades=all_trades,
            
            allocated_size=base_req.allocated_size,
            allocation_mode=allocation_mode,
            total_account_capital=starting_balance,
            allowed_trading_capital=allowed_trading_capital,
            reserve_capital=reserve_capital,
            risk_amount_per_trade=round(risk_amount_per_trade, 4),
            roi_on_allowed_capital=round(roi_on_allowed_capital, 4),
            roi_on_total_capital=round(roi_on_total_capital, 4),
            config={
                **base_req.model_dump(),
                "symbols": symbols,
                "is_combined": True,
            },
        )

    def _apply_fees(self, trades: List[Dict[str, Any]], req: BacktestRequest) -> List[Dict[str, Any]]:
        out = []
        for t in trades:
            trade_value = float(
                t.get("trade_value_usd")
                or (t.get("position_size", 0) or t.get("quantity", 0)) * t.get("entry_price", 0)
            )
            fee = calculate_fee(trade_value, req.maker_fee, req.taker_fee)
            pnl = float(t.get("pnl", 0) or t.get("pnl_usd", 0))
            row = dict(t)
            row["fee_paid"]    = fee
            row["net_pnl_usd"] = pnl - fee
            row["pnl_usd"]     = pnl
            row["symbol"]      = req.symbol

            # Direction: trust the pre-set fields from the adapter.
            # signal is integer 1 (long) or -1 (short), never the string "BUY".
            is_long = t.get("is_long")  # adapter always sets this
            if is_long is None:
                # Fallback: derive from integer signal field
                sig = t.get("signal", -1)
                is_long = (sig == 1) if isinstance(sig, int) else (str(sig).upper() == "BUY")

            row["side"]      = t.get("side")      or ("BUY"  if is_long else "SELL")
            row["direction"] = t.get("direction") or ("LONG" if is_long else "SHORT")
            row["quantity"]  = float(t.get("quantity") or t.get("position_size", 0))
            out.append(row)
        return out

    def _compute_metrics(
        self,
        trades: List[Dict[str, Any]],
        req: BacktestRequest,
        date_from_str: str,
        date_to_str: str,
        raw: Dict[str, Any],
        is_short_history: bool = False,
    ) -> BacktestResponse:
        if not trades:
            allowed_cap = req.allocated_size if req.allocated_size is not None else req.account_size
            reserve_cap = req.account_size - allowed_cap
            risk_amt = allowed_cap * (req.risk_pct / 100.0)
            return BacktestResponse(
                symbol=req.symbol,
                timeframe=req.timeframe,
                direction=req.direction,
                date_from=date_from_str,
                date_to=date_to_str,
                account_size=req.account_size,
                risk_pct=req.risk_pct,
                reward_ratio=req.reward_ratio or Config.REWARD_RATIO,
                max_trades_per_day=req.max_trades_per_day,
                total_trades=0,
                winning_trades=0,
                losing_trades=0,
                long_trades=0,
                short_trades=0,
                win_rate=0.0,
                profit_factor=0.0,
                total_rr_win=0.0,
                total_rr_loss=0.0,
                net_pnl_rr=0.0,
                gross_pnl_usd=0.0,
                total_fees_usd=0.0,
                net_pnl_usd=0.0,
                largest_win_usd=0.0,
                largest_loss_usd=0.0,
                avg_win_usd=0.0,
                avg_loss_usd=0.0,
                max_drawdown_usd=0.0,
                max_drawdown_pct=0.0,
                daily_breakdown=[],
                trades=[],
                allocated_size=req.allocated_size,
                allocation_mode=req.allocation_mode,
                total_account_capital=req.account_size,
                allowed_trading_capital=allowed_cap,
                reserve_capital=reserve_cap,
                risk_amount_per_trade=round(risk_amt, 4),
                roi_on_allowed_capital=0.0,
                roi_on_total_capital=0.0,
                config=req.model_dump(),
                is_short_history=is_short_history,
            )

        df = pd.DataFrame(trades)
        wins = df[df["status"] == "WIN"]
        losses = df[df["status"] == "LOSS"]
        longs = df[df["direction"] == "LONG"]
        shorts = df[df["direction"] == "SHORT"]

        total = len(df)
        win_count = len(wins)
        loss_count = len(losses)
        win_rate = (win_count / total * 100) if total > 0 else 0.0

        gross_pnl = float(df["pnl_usd"].sum())
        total_fees = float(df["fee_paid"].sum())
        net_pnl = float(df["net_pnl_usd"].sum())

        gross_profit = float(wins["pnl_usd"].sum()) if len(wins) else 0.0
        gross_loss = float(abs(losses["pnl_usd"].sum())) if len(losses) else 0.0
        profit_factor = (gross_profit / gross_loss) if gross_loss > 0 else (999.0 if gross_profit > 0 else 0.0)

        total_rr_win = float(raw.get("total_rr_win", wins["actual_rr"].sum() if "actual_rr" in wins else 0))
        total_rr_loss = float(raw.get("total_rr_loss", losses["actual_rr"].sum() if "actual_rr" in losses else 0))
        net_pnl_rr = float(raw.get("total_pnl_rr", df["actual_rr"].sum() if "actual_rr" in df else 0))

        largest_win = float(wins["pnl_usd"].max()) if len(wins) else 0.0
        largest_loss = float(losses["pnl_usd"].min()) if len(losses) else 0.0
        avg_win = float(wins["pnl_usd"].mean()) if len(wins) else 0.0
        avg_loss = float(losses["pnl_usd"].mean()) if len(losses) else 0.0

        balance_curve = req.account_size + df["net_pnl_usd"].cumsum()
        running_max = balance_curve.cummax()
        drawdown = running_max - balance_curve
        max_dd_usd = float(drawdown.max())
        max_dd_pct = float((drawdown / running_max).max() * 100) if running_max.max() > 0 else 0.0

        df["date"] = pd.to_datetime(df["entry_date"]).dt.date.astype(str)
        daily: Dict[str, Dict] = defaultdict(lambda: {"pnl_usd": 0.0, "trades": 0, "wins": 0, "losses": 0})
        for _, row in df.iterrows():
            d = row["date"]
            daily[d]["pnl_usd"] += float(row["net_pnl_usd"])
            daily[d]["trades"] += 1
            if row["status"] == "WIN":
                daily[d]["wins"] += 1
            elif row["status"] == "LOSS":
                daily[d]["losses"] += 1

        daily_breakdown = [
            DailyPnl(date=d, pnl_usd=round(v["pnl_usd"], 4), trades=v["trades"], wins=v["wins"], losses=v["losses"])
            for d, v in sorted(daily.items())
        ]

        # ── Pre-compute monthly streak metrics (survive localStorage serialization) ──
        monthly_pnl: dict[str, float] = {}
        for _, row in df.iterrows():
            ym = str(row["entry_date"])[:7]  # "YYYY-MM"
            monthly_pnl[ym] = monthly_pnl.get(ym, 0.0) + float(row["net_pnl_usd"])
        sorted_months = sorted(monthly_pnl.keys())
        _streak = 0
        _max_streak = 0
        _profitable_months = 0
        for ym in sorted_months:
            if monthly_pnl[ym] > 0:
                _streak += 1
                _max_streak = max(_max_streak, _streak)
                _profitable_months += 1
            else:
                _streak = 0
        # total_months = span between date_from and date_to
        try:
            from datetime import datetime as _dt
            _d1 = _dt.fromisoformat(date_from_str[:10]) if date_from_str else None
            _d2 = _dt.fromisoformat(date_to_str[:10]) if date_to_str else None
            if _d1 and _d2:
                _total_months = (_d2.year - _d1.year) * 12 + (_d2.month - _d1.month) + 1
            else:
                _total_months = len(sorted_months)
        except Exception:
            _total_months = len(sorted_months)

        # Advanced Capital Metrics
        allowed_cap = req.allocated_size if req.allocated_size is not None else req.account_size
        reserve_cap = req.account_size - allowed_cap
        risk_amt = allowed_cap * (req.risk_pct / 100.0)
        roi_allowed = (net_pnl / allowed_cap * 100.0) if allowed_cap > 0 else 0.0
        roi_total = (net_pnl / req.account_size * 100.0) if req.account_size > 0 else 0.0

        # Calculate Sharpe & Sortino ratios (ann. risk-free rate = 0)
        import numpy as np
        daily_pnls = [float(v["pnl_usd"]) for v in daily.values()]
        daily_returns = [pnl / req.account_size for pnl in daily_pnls]
        
        sharpe_ratio = 0.0
        sortino_ratio = 0.0
        if len(daily_returns) >= 2:
            avg_ret = np.mean(daily_returns)
            std_ret = np.std(daily_returns, ddof=1)
            if std_ret > 0:
                sharpe_ratio = float((avg_ret / std_ret) * np.sqrt(365))
            
            neg_ret = [r for r in daily_returns if r < 0]
            if len(neg_ret) >= 1:
                downside_std = np.sqrt(np.mean([r**2 for r in neg_ret]))
                if downside_std > 0:
                    sortino_ratio = float((avg_ret / downside_std) * np.sqrt(365))

        trade_results = []
        for t in trades:
            duration_label, duration_minutes = _format_trade_duration(t["entry_date"], t["exit_date"])
            trade_results.append(BacktestTradeResult(
                entry_date=str(t["entry_date"]),
                exit_date=str(t["exit_date"]),
                symbol=req.symbol,
                side=t["side"],
                direction=t.get("direction", "LONG"),
                entry_price=round(float(t["entry_price"]), 6),
                exit_price=round(float(t["exit_price"]), 6),
                stop_loss=round(float(t["stop_loss"]), 6),
                take_profit=round(float(t["take_profit"]), 6),
                quantity=round(float(t["quantity"]), 8),
                pnl_usd=round(float(t["pnl_usd"]), 4),
                fee_paid=round(float(t["fee_paid"]), 6),
                net_pnl_usd=round(float(t["net_pnl_usd"]), 4),
                actual_rr=round(float(t.get("actual_rr", 0)), 4),
                status=t["status"],
                exit_reason=t.get("exit_reason", ""),
                setup_type=t.get("setup_type", ""),
                duration=duration_label,
                duration_minutes=duration_minutes,
                stop_loss_pct=round(abs(float(t["entry_price"]) - float(t["stop_loss"])) / max(float(t["entry_price"]), 0.0001) * 100, 2),
                take_profit_pct=round(abs(float(t["take_profit"]) - float(t["entry_price"])) / max(float(t["entry_price"]), 0.0001) * 100, 2),
            ))

        return BacktestResponse(
            symbol=req.symbol,
            timeframe=req.timeframe,
            direction=req.direction,
            date_from=date_from_str,
            date_to=date_to_str,
            account_size=req.account_size,
            risk_pct=req.risk_pct,
            reward_ratio=req.reward_ratio or Config.REWARD_RATIO,
            max_trades_per_day=req.max_trades_per_day,
            sharpe_ratio=round(sharpe_ratio, 4),
            sortino_ratio=round(sortino_ratio, 4),
            total_trades=total,
            winning_trades=win_count,
            losing_trades=loss_count,
            long_trades=len(longs),
            short_trades=len(shorts),
            win_rate=round(win_rate, 2),
            profit_factor=round(profit_factor, 4),
            gross_profit_usd=round(gross_profit, 4),
            gross_loss_usd=round(gross_loss, 4),
            total_rr_win=round(total_rr_win, 4),
            total_rr_loss=round(total_rr_loss, 4),
            net_pnl_rr=round(net_pnl_rr, 4),
            gross_pnl_usd=round(gross_pnl, 4),
            total_fees_usd=round(total_fees, 6),
            net_pnl_usd=round(net_pnl, 4),
            largest_win_usd=round(largest_win, 4),
            largest_loss_usd=round(largest_loss, 4),
            avg_win_usd=round(avg_win, 4),
            avg_loss_usd=round(avg_loss, 4),
            max_drawdown_usd=round(max_dd_usd, 4),
            max_drawdown_pct=round(max_dd_pct, 4),
            daily_breakdown=daily_breakdown,
            trades=trade_results,
            allocated_size=req.allocated_size,
            allocation_mode=req.allocation_mode,
            total_account_capital=req.account_size,
            allowed_trading_capital=allowed_cap,
            reserve_capital=reserve_cap,
            risk_amount_per_trade=round(risk_amt, 4),
            roi_on_allowed_capital=round(roi_allowed, 4),
            roi_on_total_capital=round(roi_total, 4),
            config=req.model_dump(),
            is_short_history=is_short_history,
            streak=_max_streak,
            profitable_months=_profitable_months,
            total_months=max(_total_months, 1),
        )


# ── BACKGROUND BACKTEST ENGINE JOB RUNNER ─────────────────────────────────────

import asyncio
import json
from datetime import datetime, timezone
from sqlalchemy import select
from app.database.session import AsyncSessionLocal
from app.database.models import BackgroundJob, BacktestRun
import sqlalchemy.exc

async def execute_db_write_with_retry(write_fn, max_retries=5, initial_delay=0.1):
    """
    Execute a database write function within a transaction with retries for SQLite lock/busy errors.
    The write_fn must accept an AsyncSession as its single parameter.
    If the transaction completes successfully, it is committed.
    """
    delay = initial_delay
    for attempt in range(max_retries):
        async with AsyncSessionLocal() as db:
            try:
                result = await write_fn(db)
                await db.commit()
                return result
            except sqlalchemy.exc.OperationalError as e:
                err_msg = str(e).lower()
                if "locked" in err_msg or "busy" in err_msg:
                    await db.rollback()
                    if attempt == max_retries - 1:
                        logger.error(f"[JobRunner] DB write failed after {max_retries} attempts due to database lock: {e}")
                        raise
                    logger.warning(f"[JobRunner] Database locked/busy (attempt {attempt + 1}/{max_retries}). Retrying in {delay}s...")
                    await asyncio.sleep(delay)
                    delay *= 2
                else:
                    await db.rollback()
                    raise
            except Exception:
                await db.rollback()
                raise

# Job ID -> List of asyncio.Queue for streaming SSE / WebSockets
active_job_listeners: dict[str, list[asyncio.Queue]] = {}
active_job_listeners_lock = asyncio.Lock()

# Job ID -> asyncio.Task running the background job
active_job_tasks: dict[str, asyncio.Task] = {}


def _result_number(result: Any, field: str) -> float:
    try:
        return float(getattr(result, field, 0) or 0)
    except Exception:
        return 0.0


def _validate_result_totals(pair_results: list[Any], aggregate: dict[str, Any] | None = None) -> None:
    expected = {
        "total_trades": sum(int(_result_number(p.result, "total_trades")) for p in pair_results),
        "winning_trades": sum(int(_result_number(p.result, "winning_trades")) for p in pair_results),
        "losing_trades": sum(int(_result_number(p.result, "losing_trades")) for p in pair_results),
        "net_pnl_usd": sum(_result_number(p.result, "net_pnl_usd") for p in pair_results),
    }
    if aggregate is None:
        aggregate = expected

    checks = (
        ("total_trades", 0.0),
        ("winning_trades", 0.0),
        ("losing_trades", 0.0),
        ("net_pnl_usd", 0.01),
    )
    mismatches = []
    for field, tolerance in checks:
        actual = float(aggregate.get(field, 0) or 0)
        wanted = float(expected[field])
        if abs(actual - wanted) > tolerance:
            mismatches.append(f"{field}: aggregate={actual} expected={wanted}")
    if mismatches:
        raise ValueError("Invalid backtest aggregate totals; " + "; ".join(mismatches))


def _build_committed_aggregate(pair_results: list[Any]) -> dict[str, Any]:
    total_trades = sum(int(_result_number(p.result, "total_trades")) for p in pair_results)
    winning_trades = sum(int(_result_number(p.result, "winning_trades")) for p in pair_results)
    losing_trades = sum(int(_result_number(p.result, "losing_trades")) for p in pair_results)
    gross_profit = sum(_result_number(p.result, "gross_profit_usd") for p in pair_results)
    gross_loss = sum(_result_number(p.result, "gross_loss_usd") for p in pair_results)
    if gross_profit == 0:
        gross_profit = sum(max(_result_number(p.result, "gross_pnl_usd"), 0.0) for p in pair_results)
    if gross_loss == 0:
        gross_loss = sum(abs(min(_result_number(p.result, "gross_pnl_usd"), 0.0)) for p in pair_results)

    aggregate = {
        "symbol": f"COMBINED ({len(pair_results)} coins)",
        "coins": len(pair_results),
        "total_trades": total_trades,
        "winning_trades": winning_trades,
        "losing_trades": losing_trades,
        "long_trades": sum(int(_result_number(p.result, "long_trades")) for p in pair_results),
        "short_trades": sum(int(_result_number(p.result, "short_trades")) for p in pair_results),
        "net_pnl_usd": round(sum(_result_number(p.result, "net_pnl_usd") for p in pair_results), 4),
        "gross_pnl_usd": round(sum(_result_number(p.result, "gross_pnl_usd") for p in pair_results), 4),
        "total_fees_usd": round(sum(_result_number(p.result, "total_fees_usd") for p in pair_results), 6),
        "gross_profit_usd": round(gross_profit, 4),
        "gross_loss_usd": round(gross_loss, 4),
        "win_rate": round((winning_trades / total_trades * 100.0) if total_trades else 0.0, 2),
        "profit_factor": round((gross_profit / gross_loss) if gross_loss > 0 else (999.0 if gross_profit > 0 else 0.0), 4),
        "total_rr_win": round(sum(_result_number(p.result, "total_rr_win") for p in pair_results), 4),
        "total_rr_loss": round(sum(_result_number(p.result, "total_rr_loss") for p in pair_results), 4),
        "net_pnl_rr": round(sum(_result_number(p.result, "net_pnl_rr") for p in pair_results), 4),
    }
    _validate_result_totals(pair_results, aggregate)
    return aggregate


def _advance_committed_aggregate(current: dict[str, Any] | None, result: Any, coins: int) -> dict[str, Any]:
    base = dict(current or {})
    total_trades = int(base.get("total_trades", 0) or 0) + int(_result_number(result, "total_trades"))
    winning_trades = int(base.get("winning_trades", 0) or 0) + int(_result_number(result, "winning_trades"))
    losing_trades = int(base.get("losing_trades", 0) or 0) + int(_result_number(result, "losing_trades"))
    gross_profit = float(base.get("gross_profit_usd", 0) or 0) + _result_number(result, "gross_profit_usd")
    gross_loss = float(base.get("gross_loss_usd", 0) or 0) + _result_number(result, "gross_loss_usd")

    gross_pnl = _result_number(result, "gross_pnl_usd")
    if _result_number(result, "gross_profit_usd") == 0:
        gross_profit += max(gross_pnl, 0.0)
    if _result_number(result, "gross_loss_usd") == 0:
        gross_loss += abs(min(gross_pnl, 0.0))

    aggregate = {
        "symbol": f"COMBINED ({coins} coins)",
        "coins": coins,
        "total_trades": total_trades,
        "winning_trades": winning_trades,
        "losing_trades": losing_trades,
        "long_trades": int(base.get("long_trades", 0) or 0) + int(_result_number(result, "long_trades")),
        "short_trades": int(base.get("short_trades", 0) or 0) + int(_result_number(result, "short_trades")),
        "net_pnl_usd": round(float(base.get("net_pnl_usd", 0) or 0) + _result_number(result, "net_pnl_usd"), 4),
        "gross_pnl_usd": round(float(base.get("gross_pnl_usd", 0) or 0) + gross_pnl, 4),
        "total_fees_usd": round(float(base.get("total_fees_usd", 0) or 0) + _result_number(result, "total_fees_usd"), 6),
        "gross_profit_usd": round(gross_profit, 4),
        "gross_loss_usd": round(gross_loss, 4),
        "win_rate": round((winning_trades / total_trades * 100.0) if total_trades else 0.0, 2),
        "profit_factor": round((gross_profit / gross_loss) if gross_loss > 0 else (999.0 if gross_profit > 0 else 0.0), 4),
        "total_rr_win": round(float(base.get("total_rr_win", 0) or 0) + _result_number(result, "total_rr_win"), 4),
        "total_rr_loss": round(float(base.get("total_rr_loss", 0) or 0) + _result_number(result, "total_rr_loss"), 4),
        "net_pnl_rr": round(float(base.get("net_pnl_rr", 0) or 0) + _result_number(result, "net_pnl_rr"), 4),
    }

    if (
        aggregate["total_trades"] != int(base.get("total_trades", 0) or 0) + int(_result_number(result, "total_trades"))
        or aggregate["winning_trades"] != int(base.get("winning_trades", 0) or 0) + int(_result_number(result, "winning_trades"))
        or aggregate["losing_trades"] != int(base.get("losing_trades", 0) or 0) + int(_result_number(result, "losing_trades"))
    ):
        raise ValueError("Invalid incremental aggregate totals")

    return aggregate


async def register_job_listener(job_id: str) -> asyncio.Queue:
    """Register a new listener queue for real-time progress updates of a running job."""
    async with active_job_listeners_lock:
        q: asyncio.Queue = asyncio.Queue()
        active_job_listeners.setdefault(job_id, []).append(q)
        return q


async def unregister_job_listener(job_id: str, q: asyncio.Queue) -> None:
    """Unregister a listener queue."""
    async with active_job_listeners_lock:
        if job_id in active_job_listeners:
            try:
                active_job_listeners[job_id].remove(q)
            except ValueError:
                pass
            if not active_job_listeners[job_id]:
                del active_job_listeners[job_id]


async def broadcast_job_event(job_id: str, event: dict) -> None:
    """Broadcast an event to all active listener queues of a job."""
    async with active_job_listeners_lock:
        queues = list(active_job_listeners.get(job_id, []))
    for q in queues:
        try:
            await q.put(event)
        except Exception:
            pass


async def _run_in_pool_global(fn, *args, **kwargs):
    """Utility wrapper to execute CPU-heavy backtest methods inside the threadpool executor."""
    from app.api.v1.backtest import _run_in_pool
    return await _run_in_pool(fn, *args, **kwargs)


async def _run_in_sync_pool(fn, *args, **kwargs):
    """Run candle cache sync work in its own high-concurrency IO pool."""
    import functools
    loop = asyncio.get_event_loop()
    if kwargs:
        fn = functools.partial(fn, *args, **kwargs)
        return await loop.run_in_executor(_candle_sync_pool, fn)
    return await loop.run_in_executor(_candle_sync_pool, fn, *args)


def _required_finest_timeframe(entry_timeframe: str, htf_bias_timeframe: object = "1h") -> str:
    tf_minutes = {
        "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "45m": 45,
        "1h": 60, "2h": 120, "3h": 180, "4h": 240, "6h": 360, "8h": 480,
        "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080,
    }
    norm = {
        "15min": "15m", "1hour": "1h", "4hour": "4h", "1day": "1d",
        "45min": "45m", "3hour": "3h",
    }
    entry_tf = norm.get(str(entry_timeframe).strip().lower(), str(entry_timeframe).strip().lower())
    if isinstance(htf_bias_timeframe, list):
        bias_tfs = [str(t).strip().lower() for t in htf_bias_timeframe if t]
    else:
        bias_tfs = [t.strip().lower() for t in str(htf_bias_timeframe or "1h").split(",") if t.strip()]
    candidates = [entry_tf, *[norm.get(tf, tf) for tf in bias_tfs]]
    finest = min(candidates, key=lambda tf: tf_minutes.get(tf, 99999))
    return finest if finest in tf_minutes else entry_tf


def _strategy_ids_contain(strategy_ids_raw: object, names: set[str]) -> bool:
    if strategy_ids_raw is None:
        return False
    if isinstance(strategy_ids_raw, str):
        values = [part.strip().lower() for part in strategy_ids_raw.split(",")]
    elif isinstance(strategy_ids_raw, list):
        values = [str(item).strip().lower() for item in strategy_ids_raw]
    else:
        values = [str(strategy_ids_raw).strip().lower()]
    return any(value in names or any(name in value for name in names) for value in values)


_GLOBAL_BACKTEST_SEMAPHORE = asyncio.Semaphore(10)  # Max 10 running multi-coin backtest jobs globally (10 concurrent users)


def reset_global_semaphore(value: int = 10):
    global _GLOBAL_BACKTEST_SEMAPHORE
    _GLOBAL_BACKTEST_SEMAPHORE = asyncio.Semaphore(value)


async def run_background_backtest_job(
    job_id: str,
    symbols: list[str],
    base_req: BacktestRequest,
    user_id: int | None,
    engine: BacktestEngine,
) -> None:
    """
    Decoupled Background execution worker for Backtesting jobs.
    Runs persistently in the background threadpool, updating state and re-transmitting to listeners.
    """
    logger.info(f"[JobRunner] Starting/resuming background job {job_id} for user {user_id}...")
    active_job_tasks[job_id] = asyncio.current_task()
    
    tasks = []
    acquired = False
    buffered_db_payloads = []
    try:
        await _GLOBAL_BACKTEST_SEMAPHORE.acquire()
        acquired = True
        
        # Broadcast slot acquisition to notify frontend that status is now RUNNING
        await broadcast_job_event(job_id, {"type": "status_change", "status": "RUNNING"})

        # 1. Update status to RUNNING if not already
        is_resume = False
        completed_symbols = set()
        pair_results = []
        
        async def _init_job_status(db):
            job = await db.get(BackgroundJob, job_id)
            if not job:
                return False, []
            is_res = bool(job.events_json and len(job.events_json) > 0)
            if not is_res:
                job.status = "RUNNING"
                job.progress = 0.0
                job.events_json = []
            else:
                job.status = "RUNNING"
            events_list = list(job.events_json or [])
            return is_res, events_list

        is_resume, events_json_list = await execute_db_write_with_retry(_init_job_status)
        
        # Extract already completed symbols and results
        for ev in events_json_list:
            if ev.get("type") == "pair":
                sym = ev.get("symbol")
                completed_symbols.add(sym)
                from app.database.schemas import PairBacktestResult, BacktestResponse
                try:
                    res_dict = ev.get("result")
                    res_obj = BacktestResponse.model_validate(res_dict)
                    pair_results.append(PairBacktestResult(symbol=sym, result=res_obj))
                except Exception as e:
                    logger.warning(f"[JobRunner] Failed to reconstruct result for {sym}: {e}")

        completed_count = len(completed_symbols)
        total_count = len(symbols)
        remaining_symbols = [s for s in symbols if s not in completed_symbols]
        
        logger.info(f"[JobRunner] Job {job_id} progress: {completed_count}/{total_count} completed. Running remaining {len(remaining_symbols)} symbols...")

        # Dedicated loop queue to get results from pool threads
        queue: asyncio.Queue = asyncio.Queue()

        strategy_ids_raw = getattr(base_req, "strategy_ids", None) or getattr(base_req, "strategy_id", None)
        needs_finest_tf = _strategy_ids_contain(strategy_ids_raw, {"smc_multi_confirmation", "strategy_4", "4", "smc4"}) and getattr(base_req, "htf_bias_enabled", True)
        finest_tf = _required_finest_timeframe(
            base_req.timeframe,
            getattr(base_req, "htf_bias_timeframe", "1h"),
        )

        allocated_coin_balance = base_req.account_size
        allocated_coin_size = getattr(base_req, "allocated_size", None)

        # Limit concurrent downloads using environment variable or default to 50
        try:
            from app.api.v1.backtest import _env_int, _safe_cpu_workers
            max_sync_concurrency = _env_int("RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS", 32, 1, 256)
            sync_timeout_sec = _env_int("RSC_BACKTEST_SYNC_TIMEOUT_SEC", 240, 30, 3600)
            sim_timeout_sec = _env_int("RSC_BACKTEST_PAIR_TIMEOUT_SEC", 600, 60, 7200)
            sim_concurrency = _env_int(
                "RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS",
                _safe_cpu_workers(8),
                1,
                128,
            )
        except ImportError:
            max_sync_concurrency = int(os.getenv("RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS", "32"))
            sync_timeout_sec = int(os.getenv("RSC_BACKTEST_SYNC_TIMEOUT_SEC", "240"))
            sim_timeout_sec = int(os.getenv("RSC_BACKTEST_PAIR_TIMEOUT_SEC", "600"))
            sim_concurrency = int(os.getenv("RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS", str(max(2, min(8, max(1, (os.cpu_count() or 4) - 2))))))
        sync_sem = asyncio.Semaphore(max_sync_concurrency)
        sim_sem = asyncio.Semaphore(sim_concurrency)
        running_tasks: set[asyncio.Task] = set()

        def _track_task(task: asyncio.Task) -> asyncio.Task:
            running_tasks.add(task)
            tasks.append(task)
            task.add_done_callback(running_tasks.discard)
            return task


        async def _sync_one_sym(sym: str) -> bool:
            async with sync_sem:
                try:
                    from app.core.candle_cache import sync_ohlcv_from_exchange
                    await asyncio.wait_for(
                        _run_in_sync_pool(
                            sync_ohlcv_from_exchange,
                            engine.exchange_manager,
                            base_req.exchange,
                            sym,
                            base_req.timeframe,
                            base_req.days,
                            base_req.market_type,
                            date_from=base_req.date_from,
                            date_to=base_req.date_to,
                            force_fresh=False,
                            return_data=False,
                        ),
                        timeout=sync_timeout_sec,
                    )
                    if needs_finest_tf and finest_tf != base_req.timeframe:
                        await asyncio.wait_for(
                            _run_in_sync_pool(
                                sync_ohlcv_from_exchange,
                                engine.exchange_manager,
                                base_req.exchange,
                                sym,
                                finest_tf,
                                base_req.days,
                                base_req.market_type,
                                date_from=base_req.date_from,
                                date_to=base_req.date_to,
                                force_fresh=False,
                                return_data=False,
                            ),
                            timeout=sync_timeout_sec,
                        )
                except asyncio.TimeoutError:
                    await queue.put(("error", sym, None, f"candle sync timed out after {sync_timeout_sec}s"))
                    return False
                except Exception as e:
                    logger.warning(f"[JobRunner] Download cache sync failed for {sym}: {e}")
                    await queue.put(("error", sym, None, str(e)))
                    return False
            return True

        async def _simulate_one_sym(sym: str) -> None:
            async with sim_sem:
                try:
                    single = base_req.model_copy(update={
                        "symbol": sym,
                        "account_size": allocated_coin_balance,
                        "allocated_size": allocated_coin_size,
                        "is_multi_coin": True
                    })

                    from app.api.v1.backtest import _run_in_process_pool, run_backtest_calc_process
                    req_dump = single.model_dump(mode="json")
                    req_dump["offline"] = True
                    res_dict = await asyncio.wait_for(
                        _run_in_process_pool(run_backtest_calc_process, req_dump),
                        timeout=sim_timeout_sec,
                    )

                    if res_dict and "error" in res_dict:
                        raise ValueError(res_dict["error"])

                    from app.database.schemas import BacktestResponse
                    result = BacktestResponse.model_validate(res_dict)

                    await queue.put(("pair", sym, result, None))
                except asyncio.TimeoutError:
                    error_msg = f"backtest calculation timed out after {sim_timeout_sec}s"
                    logger.error(f"[JobRunner] Error running backtest calculation for {sym}: {error_msg}")
                    await queue.put(("error", sym, None, error_msg))
                except Exception as exc:
                    logger.error(f"[JobRunner] Error running backtest calculation for {sym}: {exc}")
                    await queue.put(("error", sym, None, str(exc)))

        async def _sync_then_simulate(sym: str) -> None:
            try:
                if await _sync_one_sym(sym):
                    _track_task(asyncio.create_task(_simulate_one_sym(sym)))
            except Exception as exc:
                logger.warning("[JobRunner] Pipeline task failed for %s: %s", sym, exc)
                await queue.put(("error", sym, None, str(exc)))

        async def _run_readiness_pipeline() -> None:
            for sym in remaining_symbols:
                _track_task(asyncio.create_task(_sync_then_simulate(sym)))

        # Readiness pipeline: every symbol starts cache validation/download immediately
        # under sync_sem, and each symbol enters the process pool as soon as its own
        # data is verified. Slow downloads no longer block already-ready symbols.
        logger.info(
            "[JobRunner] Starting readiness pipeline for %d symbols (sync_concurrency=%d, sim_concurrency=%d)...",
            len(remaining_symbols),
            max_sync_concurrency,
            sim_concurrency,
        )
        tasks.clear()
        running_tasks.clear()
        pipeline_task = _track_task(asyncio.create_task(_run_readiness_pipeline()))

        from app.database.schemas import PairBacktestResult
        
        processed_symbols = set(completed_symbols)
        live_aggregate = _build_committed_aggregate(pair_results) if pair_results else None

        no_event_timeout_sec = max(sync_timeout_sec, sim_timeout_sec) + 60
        while completed_count < total_count:
            # Wait for any coin to complete. If every worker task has exited and
            # no completion event was queued, fail remaining symbols instead of
            # leaving the job stuck in RUNNING forever after a restart/crash.
            try:
                kind, sym, result, error = await asyncio.wait_for(
                    queue.get(),
                    timeout=no_event_timeout_sec,
                )
            except asyncio.TimeoutError:
                pending_symbols = [s for s in symbols if s not in processed_symbols]
                active_count = len([task for task in running_tasks if not task.done()])
                if active_count > 0:
                    logger.warning(
                        "[JobRunner] No backtest events for %ss; %d tasks still active for job %s.",
                        no_event_timeout_sec,
                        active_count,
                        job_id,
                    )
                    continue

                logger.error(
                    "[JobRunner] Job %s stalled with no active tasks. Marking %d remaining symbols failed.",
                    job_id,
                    len(pending_symbols),
                )
                for pending_sym in pending_symbols:
                    await queue.put((
                        "error",
                        pending_sym,
                        None,
                        "Backtest worker stalled before returning a result. Please retry this run.",
                    ))
                continue

            if sym in processed_symbols:
                logger.warning("[JobRunner] Ignoring duplicate completion event for %s", sym)
                continue

            if kind == "pair":
                pair_result = PairBacktestResult(symbol=sym, result=result)
                try:
                    live_aggregate = _advance_committed_aggregate(live_aggregate, result, len(pair_results) + 1)
                except Exception as exc:
                    logger.error("[JobRunner] Rejecting invalid aggregate for %s: %s", sym, exc)
                    await queue.put(("error", sym, None, str(exc)))
                    continue

                pair_results.append(pair_result)
                result_json = result.model_dump(mode="json")
                slim_result = {k: v for k, v in result_json.items() if k not in ("trades", "daily_breakdown")}
                slim_result["trades"] = []
                slim_result["daily_breakdown"] = []
                completed_count += 1
                processed_symbols.add(sym)
                progress_pct = round((completed_count / total_count) * 100, 2)
                payload = {
                    "type": "pair",
                    "symbol": sym,
                    "completed": completed_count,
                    "total": total_count,
                    "result": result_json,  # Send full result including trades live to frontend
                    "aggregate": live_aggregate,
                }

                db_payload = {
                    "type": "pair",
                    "symbol": sym,
                    "completed": completed_count,
                    "total": total_count,
                    "result": slim_result,  # DB remains slim to avoid database bloat
                    "aggregate": live_aggregate,
                }
            else:
                completed_count += 1
                processed_symbols.add(sym)
                progress_pct = round((completed_count / total_count) * 100, 2)
                payload = {
                    "type": "error",
                    "symbol": sym,
                    "completed": completed_count,
                    "total": total_count,
                    "error": error,
                }
                db_payload = payload

            # Add to buffer instead of writing on every loop iteration to prevent SQLite locks and CPU/disk hammering
            buffered_db_payloads.append(db_payload)

            # Throttle DB writes: update DB on final coin, or every 10% progress of total coins
            should_update_db = (
                completed_count == total_count 
                or completed_count % max(1, total_count // 10) == 0
            )

            if should_update_db:
                to_write = list(buffered_db_payloads)
                buffered_db_payloads = []  # Clear immediately to avoid duplicates in case of retry delays
                
                async def _update_progress(db):
                    job = await db.get(BackgroundJob, job_id)
                    if job:
                        events = list(job.events_json or [])
                        events.extend(to_write)
                        job.events_json = events
                        job.progress = progress_pct

                await execute_db_write_with_retry(_update_progress)

            # Broadcast live update
            await broadcast_job_event(job_id, payload)

        # Wait for all tasks to join cleanly
        await asyncio.gather(*tasks, return_exceptions=True)

        # Aggregate combined results
        combined_payload = None
        if pair_results:
            try:
                combined = engine._build_combined(pair_results, [p.symbol for p in pair_results], base_req)
                combined_json = combined.model_dump(mode="json")
                _validate_result_totals(pair_results, combined_json)
                slim_combined_json = {k: v for k, v in combined_json.items() if k not in ("trades",)}
                slim_combined_json["trades"] = []
                combined_payload = {
                    "type": "combined",
                    "combined": slim_combined_json,
                }
                
                # PERSIST Combined Portfolio to BacktestRun database table
                try:
                    async def _persist_run(db):
                        config_dump = base_req.model_dump()
                        config_dump["job_id"] = job_id
                        config_dump["is_combined"] = True
                        config_dump["symbols"] = symbols
                        
                        combined_symbol = f"Combined ({len(pair_results)} coins)"
                        
                        run = BacktestRun(
                            symbol=combined_symbol,
                            timeframe=combined.timeframe,
                            direction=combined.direction,
                            market_type=base_req.market_type,
                            date_from=combined.date_from,
                            date_to=combined.date_to,
                            account_size=combined.account_size,
                            risk_pct=combined.risk_pct,
                            maker_fee=base_req.maker_fee,
                            taker_fee=base_req.taker_fee,
                            total_trades=combined.total_trades,
                            winning_trades=combined.winning_trades,
                            losing_trades=combined.losing_trades,
                            long_trades=combined.long_trades,
                            short_trades=combined.short_trades,
                            win_rate=combined.win_rate,
                            profit_factor=combined.profit_factor,
                            total_rr_win=combined.total_rr_win,
                            total_rr_loss=combined.total_rr_loss,
                            net_pnl_rr=combined.net_pnl_rr,
                            gross_pnl_usd=combined.gross_pnl_usd,
                            total_fees_usd=combined.total_fees_usd,
                            net_pnl_usd=combined.net_pnl_usd,
                            largest_win_usd=combined.largest_win_usd,
                            largest_loss_usd=combined.largest_loss_usd,
                            trades_json=[t.model_dump() for t in combined.trades],
                            daily_breakdown_json=[d.model_dump() for d in combined.daily_breakdown],
                            config_json=config_dump,
                            created_at=datetime.utcnow(),
                            user_id=user_id,
                            sharpe_ratio=combined.sharpe_ratio,
                            sortino_ratio=combined.sortino_ratio,
                        )
                        db.add(run)

                    await execute_db_write_with_retry(_persist_run)
                except Exception as e:
                    logger.warning(f"[JobRunner] Failed to persist combined BacktestRun: {e}")
            except Exception as exc:
                combined_payload = {
                    "type": "error",
                    "symbol": "COMBINED",
                    "error": str(exc),
                }

        # Finish job and save results
        done_payload = {"type": "done"}

        async def _complete_job(db):
            job = await db.get(BackgroundJob, job_id)
            if job:
                events = list(job.events_json or [])
                if buffered_db_payloads:
                    events.extend(buffered_db_payloads)
                if combined_payload:
                    events.append(combined_payload)
                events.append(done_payload)

                job.events_json = events
                job.status = "COMPLETED"
                job.progress = 100.0
                if combined_payload and combined_payload.get("type") == "combined":
                    job.results_json = combined_json
                job.completed_at = datetime.utcnow()

        await execute_db_write_with_retry(_complete_job)

        if combined_payload:
            await broadcast_job_event(job_id, combined_payload)
        await broadcast_job_event(job_id, done_payload)

        logger.info(f"[JobRunner] Job {job_id} successfully completed.")

    except asyncio.CancelledError:
        logger.warning(f"[JobRunner] Job {job_id} was cancelled/aborted.")
        # Cancel running tasks
        for task in tasks:
            if not task.done():
                task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        
        async def _abort_job(db):
            job = await db.get(BackgroundJob, job_id)
            if job:
                events = list(job.events_json or [])
                if buffered_db_payloads:
                    events.extend(buffered_db_payloads)
                job.events_json = events
                job.status = "ABORTED"

        await execute_db_write_with_retry(_abort_job)
        await broadcast_job_event(job_id, {"type": "error", "symbol": "JOB", "error": "Job was aborted by user"})
        await broadcast_job_event(job_id, {"type": "done"})

    except Exception as e:
        logger.error(f"[JobRunner] Job {job_id} failed with critical error: {e}", exc_info=True)
        async def _fail_job(db):
            job = await db.get(BackgroundJob, job_id)
            if job:
                events = list(job.events_json or [])
                if buffered_db_payloads:
                    events.extend(buffered_db_payloads)
                job.events_json = events
                job.status = "FAILED"
                job.error_message = str(e)

        await execute_db_write_with_retry(_fail_job)
        await broadcast_job_event(job_id, {"type": "error", "symbol": "JOB", "error": str(e)})
        await broadcast_job_event(job_id, {"type": "done"})
        
    finally:
        active_job_tasks.pop(job_id, None)
        if acquired:
            _GLOBAL_BACKTEST_SEMAPHORE.release()
        import gc
        gc.collect()
