"""
PKL-Only OHLCV Smart Cache — No CSV, No overwrite, No duplicates, Blazing fast.
────────────────────────────────────────────────────────────────────────────────
Cache file: data/cache/{exchange}/{market_type}/{timeframe}/{SYMBOL}.pkl
Metadata  : data/cache/{exchange}/{market_type}/{timeframe}/{SYMBOL}.json

Algorithm (before every backtest coin):
  1. Load metadata.json → check synced_from / synced_to
  2. Compute gaps:
       head_gap = requested_start < synced_from  → fetch [requested_start, synced_from)
       tail_gap = requested_end   > synced_to    → fetch (synced_to, last_closed_candle]
  3. If gaps exist: download ONLY missing slices, append to .pkl (no overwrite)
  4. If .pkl is corrupt or append truly impossible: delete + fresh full download
  5. Return requested slice — zero duplicates guaranteed (dedup on DatetimeIndex)

Rules:
  • NEVER use CSV (old CSV files are silently migrated to .pkl on first load)
  • NEVER overwrite the whole file for a tail update
  • NEVER duplicate candles (index dedup keep='last')
  • ALWAYS use the last CLOSED candle as upper bound (current forming candle excluded)
  • Thread-safe: one lock per symbol key, shared across all concurrent workers
"""
from __future__ import annotations

import json
import logging
import os
import threading
import time
from contextlib import contextmanager
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import pandas as pd

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[4]
DATA_DIR = PROJECT_ROOT / "data"

# ── Per-symbol write locks ────────────────────────────────────────────────────
# Key = "{exchange}_{market_type}_{timeframe}_{clean_symbol}" for maximum granularity
_pkl_locks: defaultdict[str, threading.Lock] = defaultdict(threading.Lock)


@contextmanager
def _file_lock(path: Path, timeout: float = 30.0):
    """Small cross-process lock for cache writers."""
    lock_path = path.with_suffix(path.suffix + ".lock")
    deadline = time.time() + timeout
    fd: int | None = None
    while True:
        try:
            fd = os.open(str(lock_path), os.O_CREAT | os.O_EXCL | os.O_RDWR)
            os.write(fd, str(os.getpid()).encode("ascii", errors="ignore"))
            break
        except FileExistsError:
            if time.time() >= deadline:
                logger.warning("[CandleCache] Timed out waiting for file lock: %s", lock_path.name)
                break
            time.sleep(0.05)
    try:
        yield
    finally:
        if fd is not None:
            try:
                os.close(fd)
            except Exception:
                pass
            try:
                lock_path.unlink(missing_ok=True)
            except Exception:
                pass


# ── Symbol normalisation ──────────────────────────────────────────────────────

def clean_symbol(symbol: str) -> str:
    """BTCUSDT:USDT / BTC/USDT → BTCUSDT"""
    s = symbol.upper().strip().replace("-", "")
    if ":" in s:
        s = s.split(":")[0]
    return s.replace("/", "")


# ── Timeframe helpers ─────────────────────────────────────────────────────────

_TF_MINUTES: dict[str, int] = {
    "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "45m": 45,
    "1h": 60, "2h": 120, "3h": 180, "4h": 240, "6h": 360, "8h": 480,
    "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080,
}


def get_timeframe_minutes(timeframe: str) -> int:
    return _TF_MINUTES.get(timeframe.lower().strip(), 60)


def _last_closed_candle_time(timeframe: str) -> datetime:
    """Return the open time of the most recently CLOSED candle (current forming excluded)."""
    now = datetime.now(timezone.utc)
    tf_mins = get_timeframe_minutes(timeframe)
    # Round down to last completed bar
    bar_open_epoch = (int(now.timestamp()) // (tf_mins * 60)) * (tf_mins * 60)
    # Subtract one bar → previous (fully closed) candle
    return datetime.fromtimestamp(bar_open_epoch - tf_mins * 60, tz=timezone.utc)


# ── Path helpers ──────────────────────────────────────────────────────────────

def _cache_dir(
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    d = DATA_DIR / "cache" / exchange_id.lower() / market_type.lower() / timeframe.lower()
    d.mkdir(parents=True, exist_ok=True)
    return d


def pkl_path_ohlcv(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    return _cache_dir(market_type, timeframe, exchange_id) / f"{clean_symbol(symbol)}.pkl"


def _meta_path(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    return pkl_path_ohlcv(symbol, market_type, timeframe, exchange_id).with_suffix(".json")


def _lock_key(symbol: str, market_type: str, timeframe: str, exchange_id: str) -> str:
    return f"{exchange_id}_{market_type}_{timeframe}_{clean_symbol(symbol)}"


# ── Metadata JSON ─────────────────────────────────────────────────────────────

def load_metadata(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Optional[dict]:
    path = _meta_path(clean_symbol(symbol), market_type, timeframe, exchange_id)
    if not path.exists():
        return None
    try:
        with open(path, "r") as f:
            return json.load(f)
    except Exception as e:
        logger.warning("[CandleCache] Metadata load failed (%s): %s", path.name, e)
        return None


def _save_metadata(
    symbol: str,
    market_type: str,
    timeframe: str,
    exchange_id: str,
    synced_from: datetime,
    synced_to: datetime,
) -> None:
    path = _meta_path(clean_symbol(symbol), market_type, timeframe, exchange_id)
    existing = load_metadata(symbol, market_type, timeframe, exchange_id) or {}
    # Store exact verified PKL bounds; this repairs stale legacy metadata.
    existing["synced_from"] = pd.Timestamp(synced_from).isoformat()
    existing["synced_to"] = pd.Timestamp(synced_to).isoformat()
    try:
        with open(path, "w") as f:
            json.dump(existing, f, indent=2)
    except Exception as e:
        logger.warning("[CandleCache] Metadata save failed (%s): %s", path.name, e)


def _coverage_key(start: datetime, end: datetime, timeframe: str) -> str:
    first_needed, last_needed = _aligned_candle_bounds(start, end, timeframe)
    return f"{timeframe.lower()}|{first_needed.isoformat()}|{last_needed.isoformat()}"


def _mark_verified_coverage(
    symbol: str,
    market_type: str,
    timeframe: str,
    exchange_id: str,
    start_needed: datetime,
    end_needed: datetime,
) -> None:
    meta = load_metadata(symbol, market_type, timeframe, exchange_id) or {}
    ranges = meta.get("verified_complete_ranges")
    if not isinstance(ranges, dict):
        ranges = {}
    now = datetime.now(timezone.utc)
    # Prune stale entries to keep metadata file small
    cutoff = now.timestamp() - _COVERAGE_TTL_SECONDS
    pruned = {}
    for k, v in ranges.items():
        try:
            ts = _to_utc_timestamp(v).timestamp()
            if ts >= cutoff:
                pruned[k] = v
        except Exception:
            pass  # discard malformed entries
    pruned[_coverage_key(start_needed, end_needed, timeframe)] = now.isoformat()
    meta["verified_complete_ranges"] = pruned
    save_metadata(symbol, meta, market_type, timeframe, exchange_id)


# Verified coverage entries expire after this many seconds (4 hours).
# After expiry the cache is still used for candle data — only the
# "skip re-verification" shortcut is skipped so a fresh tail-check is done.
_COVERAGE_TTL_SECONDS = 4 * 3600


def metadata_has_verified_coverage(
    symbol: str,
    market_type: str,
    timeframe: str,
    exchange_id: str,
    days: int,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> bool:
    """Return True only when coverage was verified recently (within TTL)."""
    try:
        start_needed, end_needed = _resolve_range(days, date_from, date_to, timeframe=timeframe)
        meta = load_metadata(symbol, market_type, timeframe, exchange_id) or {}
        ranges = meta.get("verified_complete_ranges")
        if not isinstance(ranges, dict):
            return False
        key = _coverage_key(start_needed, end_needed, timeframe)
        verified_at_str = ranges.get(key)
        if not verified_at_str:
            return False
        # Check TTL — treat missing/malformed timestamp as expired
        try:
            verified_at = _to_utc_timestamp(verified_at_str).to_pydatetime()
            age_seconds = (datetime.now(timezone.utc) - verified_at).total_seconds()
            return age_seconds < _COVERAGE_TTL_SECONDS
        except Exception:
            return False
    except Exception:
        return False


# Legacy shim (called by some old code paths)
def save_metadata(
    symbol: str,
    metadata: dict,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> None:
    path = _meta_path(clean_symbol(symbol), market_type, timeframe, exchange_id)
    try:
        with open(path, "w") as f:
            json.dump(metadata, f, indent=2)
    except Exception as e:
        logger.warning("[CandleCache] save_metadata failed (%s): %s", path.name, e)


def update_metadata_range(
    symbol: str,
    market_type: str,
    timeframe: str,
    exchange_id: str,
    start_needed: datetime,
    end_needed: datetime,
) -> None:
    _save_metadata(symbol, market_type, timeframe, exchange_id, start_needed, end_needed)


# ── DataFrame helpers ─────────────────────────────────────────────────────────


def _to_utc_timestamp(dt) -> pd.Timestamp:
    """
    Safely convert any datetime / ISO string / pd.Timestamp to a UTC-aware
    pd.Timestamp, regardless of whether the input is already tz-aware.

    ``pd.Timestamp(x, tz="UTC")`` raises TypeError when *x* is already
    tz-aware (e.g. an ISO string ending in "+00:00").  This helper avoids
    that crash by inspecting tz information first.
    """
    ts = pd.Timestamp(dt)          # parse without forcing tz
    if ts.tzinfo is None:
        return ts.tz_localize("UTC")
    return ts.tz_convert("UTC")


def _to_utc(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure DatetimeIndex is UTC-aware."""
    if df.index.tz is None:
        df.index = df.index.tz_localize("UTC")
    else:
        df.index = df.index.tz_convert("UTC")
    return df


def _dedup(df: pd.DataFrame) -> pd.DataFrame:
    """Remove duplicate index rows (keep newest), sort ascending."""
    return df[~df.index.duplicated(keep="last")].sort_index()


def _aligned_candle_bounds(
    start: datetime,
    end: datetime,
    timeframe: str,
) -> tuple[pd.Timestamp, pd.Timestamp]:
    """Return the first/last candle-open timestamps inside a requested range."""
    tf_seconds = get_timeframe_minutes(timeframe) * 60
    start_ts = _to_utc_timestamp(start)
    end_ts = _to_utc_timestamp(end)
    first_epoch = ((int(start_ts.timestamp()) + tf_seconds - 1) // tf_seconds) * tf_seconds
    last_epoch = (int(end_ts.timestamp()) // tf_seconds) * tf_seconds
    return (
        pd.Timestamp(first_epoch, unit="s", tz="UTC"),
        pd.Timestamp(last_epoch, unit="s", tz="UTC"),
    )


def _missing_ranges(
    df: Optional[pd.DataFrame],
    start: datetime,
    end: datetime,
    timeframe: str,
) -> list[tuple[pd.Timestamp, pd.Timestamp]]:
    """Find missing head, internal and tail candle ranges."""
    first_needed, last_needed = _aligned_candle_bounds(start, end, timeframe)
    if first_needed > last_needed:
        return []
    if df is None or df.empty:
        return [(first_needed, last_needed)]

    delta = pd.Timedelta(minutes=get_timeframe_minutes(timeframe))
    idx = pd.DatetimeIndex(df.index).tz_convert("UTC").sort_values().unique()
    idx = idx[(idx >= first_needed) & (idx <= last_needed)]
    if len(idx) == 0:
        return [(first_needed, last_needed)]

    gaps: list[tuple[pd.Timestamp, pd.Timestamp]] = []
    if idx[0] > first_needed:
        gaps.append((first_needed, idx[0] - delta))

    previous = idx[0]
    for current in idx[1:]:
        if current - previous > delta:
            gaps.append((previous + delta, current - delta))
        previous = current

    if idx[-1] < last_needed:
        gaps.append((idx[-1] + delta, last_needed))
    return gaps


def _assert_latest_range_complete(
    df: pd.DataFrame,
    start: datetime,
    end: datetime,
    timeframe: str,
    symbol: str,
) -> None:
    """
    Require an unbroken series from the coin's first available candle through
    the requested last closed candle. A pre-listing head shortage is allowed.
    """
    if df is None or df.empty:
        raise ValueError(f"{symbol} — exchange returned no candles for the requested range.")

    first_needed, last_needed = _aligned_candle_bounds(start, end, timeframe)
    idx = pd.DatetimeIndex(df.index).tz_convert("UTC").sort_values().unique()
    idx = idx[(idx >= first_needed) & (idx <= last_needed)]
    if len(idx) == 0:
        raise ValueError(f"{symbol} — no candles exist inside the requested range.")

    delta = pd.Timedelta(minutes=get_timeframe_minutes(timeframe))
    if idx[-1] != last_needed:
        raise ValueError(
            f"{symbol} {timeframe} cache is stale: latest candle is "
            f"{idx[-1].isoformat()}, required {last_needed.isoformat()}."
        )

    for previous, current in zip(idx[:-1], idx[1:]):
        if current - previous > delta:
            raise ValueError(
                f"{symbol} {timeframe} candle history is incomplete: missing "
                f"{(previous + delta).isoformat()} → {(current - delta).isoformat()}."
            )


# ── PKL load / save ───────────────────────────────────────────────────────────

def _load_pkl(path: Path) -> Optional[pd.DataFrame]:
    """Load .pkl; return None on any error."""
    if not path.exists():
        return None
    try:
        df = pd.read_pickle(path)
        df = _to_utc(df)
        return _dedup(df)
    except Exception as e:
        logger.warning("[CandleCache] PKL load failed (%s): %s", path.name, e)
        return None


def _save_pkl(path: Path, df: pd.DataFrame) -> None:
    """Atomically write DataFrame to .pkl."""
    tmp = path.with_name(f"{path.stem}.{os.getpid()}.{threading.get_ident()}.tmp")
    try:
        with _file_lock(path):
            df.to_pickle(tmp)
            tmp.replace(path)  # atomic rename
    except Exception as e:
        logger.error("[CandleCache] PKL save failed (%s): %s", path.name, e)
        try:
            tmp.unlink(missing_ok=True)
        except Exception:
            pass
        raise


def _migrate_csv_to_pkl(pkl_path: Path) -> Optional[pd.DataFrame]:
    """If a legacy CSV exists next to the PKL path, migrate it and delete CSV."""
    csv_path = pkl_path.with_suffix(".csv")
    if not csv_path.exists():
        return None
    try:
        df = pd.read_csv(csv_path, index_col=0, parse_dates=True)
        df = _to_utc(df)
        df = _dedup(df)
        _save_pkl(pkl_path, df)
        csv_path.unlink(missing_ok=True)
        logger.info("[CandleCache] Migrated CSV → PKL: %s", pkl_path.name)
        return df
    except Exception as e:
        logger.warning("[CandleCache] CSV migration failed (%s): %s", csv_path.name, e)
        return None


def load_ohlcv_csv(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Optional[pd.DataFrame]:
    """Public loader — PKL first, migrate CSV if found, else None."""
    pkl_p = pkl_path_ohlcv(symbol, market_type, timeframe, exchange_id)
    df = _load_pkl(pkl_p)
    if df is not None:
        return df
    return _migrate_csv_to_pkl(pkl_p)


def save_ohlcv_csv(
    symbol: str,
    df: pd.DataFrame,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    """Public save shim — saves as PKL (named 'csv' for legacy compat)."""
    pkl_p = pkl_path_ohlcv(symbol, market_type, timeframe, exchange_id)
    _save_pkl(pkl_p, df)
    return pkl_p


# Legacy alias shims
def csv_path_ohlcv(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    """Legacy shim — returns the .csv path (may not exist; callers should prefer pkl)."""
    return pkl_path_ohlcv(symbol, market_type, timeframe, exchange_id).with_suffix(".csv")


def metadata_path_ohlcv(
    symbol: str,
    market_type: str = "futures",
    timeframe: str = "1h",
    exchange_id: str = "binance",
) -> Path:
    return _meta_path(symbol, market_type, timeframe, exchange_id)


def csv_path_1m(symbol: str, market_type: str = "futures", exchange_id: str = "binance") -> Path:
    return csv_path_ohlcv(symbol, market_type, "1m", exchange_id)


def load_1m_csv(symbol: str, market_type: str = "futures", exchange_id: str = "binance") -> Optional[pd.DataFrame]:
    return load_ohlcv_csv(symbol, market_type, "1m", exchange_id)


def save_1m_csv(symbol: str, df: pd.DataFrame, market_type: str = "futures", exchange_id: str = "binance") -> Path:
    return save_ohlcv_csv(symbol, df, market_type, "1m", exchange_id)


# ── Date range resolver ───────────────────────────────────────────────────────

def _resolve_range(
    days: int,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    timeframe: Optional[str] = None,
) -> tuple[datetime, datetime]:
    """Return (start, end) as UTC-aware datetimes. end = last closed candle."""
    last_closed = _last_closed_candle_time(timeframe or "1h")

    if date_from:
            # Fix #16: Use _to_utc_timestamp() to safely handle both tz-naive and tz-aware inputs.
            # pd.Timestamp(x, tz="UTC") raises TypeError when x already has timezone info.
            start = _to_utc_timestamp(date_from).to_pydatetime()
    else:
        start = last_closed - timedelta(days=days)

    if date_to:
        try:
            # Fix #16: Same tz-safe conversion for date_to.
            end = _to_utc_timestamp(date_to).to_pydatetime()
            # Cap at last closed candle — never request a forming candle
            end = min(end.replace(hour=23, minute=59, second=59, tzinfo=timezone.utc), last_closed)
        except Exception:
            end = last_closed
    else:
        end = last_closed

    if end <= start:
        end = last_closed
    return start, end


# ── Core sync function ────────────────────────────────────────────────────────

def sync_ohlcv_from_exchange(
    exchange_manager,
    exchange_id: str,
    symbol: str,
    timeframe: str,
    days: int,
    market_type: str = "futures",
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    force_fresh: bool = False,
    return_data: bool = True,
) -> pd.DataFrame:
    """
    Smart PKL-only candle sync.

    force_fresh=True  → skip cache entirely, download fresh from exchange (not saved)
    force_fresh=False → PKL-first; download only missing head/tail gaps; save to PKL

    Returns the requested date slice as a UTC-indexed DataFrame.
    """
    clean = clean_symbol(symbol)
    tf_mins = get_timeframe_minutes(timeframe)
    tf_delta = timedelta(minutes=tf_mins)
    lock_key = _lock_key(clean, market_type, timeframe, exchange_id)

    start_needed, end_needed = _resolve_range(days, date_from, date_to, timeframe=timeframe)

    # ── FORCE FRESH: download directly, don't touch cache ────────────────────
    if force_fresh:
        logger.info(
            "[CandleCache] %s %s %s — FORCE FRESH: %s → %s",
            clean, market_type, timeframe,
            start_needed.strftime("%Y-%m-%d"), end_needed.strftime("%Y-%m-%d"),
        )
        fresh = exchange_manager.fetch_ohlcv_since(
            exchange_id, clean, timeframe, start_needed, end_needed, market_type=market_type
        )
        if fresh is None or fresh.empty:
            raise ValueError(
                f"{clean} — no data on {exchange_id.upper()} {market_type} "
                f"for {start_needed:%Y-%m-%d} → {end_needed:%Y-%m-%d}. "
                "May be delisted or unavailable."
            )
        fresh = _to_utc(fresh)
        return fresh[
            (fresh.index >= _to_utc_timestamp(start_needed)) &
            (fresh.index <= _to_utc_timestamp(end_needed))
        ].copy()

    # ── SMART PKL CACHE PATH ─────────────────────────────────────────────────
    with _pkl_locks[lock_key]:
        pkl_p = pkl_path_ohlcv(clean, market_type, timeframe, exchange_id)

        # ── Verified coverage shortcut (return_data=False pre-sync mode only) ──
        # Skip full sync only when:
        #   1. We only need to pre-warm the cache (not return data)
        #   2. Coverage was verified recently (within TTL)
        #   3. The .pkl tail is fresh enough — i.e., the last stored candle is
        #      within one interval of the expected latest closed candle.
        #      Without check #3, new closed candles that formed since the last
        #      verification would silently be skipped, leaving .pkl stale.
        meta = load_metadata(clean, market_type, timeframe, exchange_id) or {}
        ranges = meta.get("verified_complete_ranges")
        coverage_key = _coverage_key(start_needed, end_needed, timeframe)
        _skip_sync = False
        if (
            not return_data
            and pkl_p.exists()
            and isinstance(ranges, dict)
        ):
            _now_utc = datetime.now(timezone.utc)
            _verified_at_str = ranges.get(coverage_key)
            if _verified_at_str:
                try:
                    _verified_at = _to_utc_timestamp(_verified_at_str).to_pydatetime()
                    _age_ok = (_now_utc - _verified_at).total_seconds() < _COVERAGE_TTL_SECONDS
                except Exception:
                    _age_ok = False

                if _age_ok:
                    # Additional check: is the .pkl tail still current?
                    # If date_to is open-ended, latest closed candle must be in .pkl.
                    _tail_fresh = True
                    if not date_to:
                        # expected last candle = last aligned closed candle as of now
                        _, _expected_tail = _aligned_candle_bounds(start_needed, end_needed, timeframe)
                        _cached_check = _load_pkl(pkl_p)
                        if _cached_check is not None and not _cached_check.empty:
                            _actual_tail = _cached_check.index[-1]
                            _tail_fresh = _actual_tail >= _to_utc_timestamp(_expected_tail) - pd.Timedelta(minutes=tf_mins * 2)
                        else:
                            _tail_fresh = False

                    if _tail_fresh:
                        logger.info(
                            "[CandleCache] %s %s %s - verified cache hit (tail fresh), audit skipped",
                            clean, market_type, timeframe,
                        )
                        _skip_sync = True

        if _skip_sync:
            return pd.DataFrame()

        # Step 1: Load existing PKL (migrate CSV if present)
        cached = _load_pkl(pkl_p)
        if cached is None:
            cached = _migrate_csv_to_pkl(pkl_p)

        # Audit actual PKL timestamps before every backtest. Metadata is only
        # informational because an older cache writer could advance synced_to
        # even when the exchange returned fewer candles.
        if cached is not None and not cached.empty:
            fetched_parts: list[pd.DataFrame] = []
            gaps = _missing_ranges(cached, start_needed, end_needed, timeframe)
            meta_before = load_metadata(clean, market_type, timeframe, exchange_id) or {}
            first_needed, _ = _aligned_candle_bounds(
                start_needed, end_needed, timeframe
            )
            checked_from = meta_before.get("history_checked_from")
            available_from = meta_before.get("available_from")
            if checked_from and available_from:
                try:
                    known_checked = _to_utc_timestamp(checked_from)
                    known_available = _to_utc_timestamp(available_from)
                    delta = pd.Timedelta(minutes=tf_mins)
                    gaps = [
                        gap
                        for gap in gaps
                        if not (
                            gap[0] == first_needed
                            and gap[1] == known_available - delta
                            and known_checked <= first_needed
                            and cached.index[0] == known_available
                        )
                    ]
                except Exception:
                    pass

            for gap_start, gap_end in gaps:
                logger.info(
                    "[CandleCache] %s %s %s — fetching missing candles %s → %s",
                    clean,
                    market_type,
                    timeframe,
                    gap_start.strftime("%Y-%m-%d %H:%M"),
                    gap_end.strftime("%Y-%m-%d %H:%M"),
                )
                try:
                    part = exchange_manager.fetch_ohlcv_since(
                        exchange_id,
                        clean,
                        timeframe,
                        gap_start.to_pydatetime(),
                        gap_end.to_pydatetime(),
                        market_type=market_type,
                    )
                except Exception as exc:
                    raise ConnectionError(
                        f"{clean} {timeframe} candle refresh failed for "
                        f"{gap_start.isoformat()} → {gap_end.isoformat()}: {exc}"
                    ) from exc
                if part is not None and not part.empty:
                    fetched_parts.append(_to_utc(part))

            merged = (
                _dedup(pd.concat([cached, *fetched_parts]))
                if fetched_parts
                else cached
            )
            req_s = _to_utc_timestamp(start_needed)
            req_e = _to_utc_timestamp(end_needed)
            result = merged[(merged.index >= req_s) & (merged.index <= req_e)].copy()
            _assert_latest_range_complete(
                result, start_needed, end_needed, timeframe, clean
            )
            if fetched_parts:
                _save_pkl(pkl_p, merged)
            meta = load_metadata(clean, market_type, timeframe, exchange_id) or {}
            actual_from = merged.index[0].isoformat()
            actual_to = merged.index[-1].isoformat()
            if (
                meta.get("synced_from") != actual_from
                or meta.get("synced_to") != actual_to
            ):
                _save_metadata(
                    clean,
                    market_type,
                    timeframe,
                    exchange_id,
                    merged.index[0].to_pydatetime(),
                    merged.index[-1].to_pydatetime(),
                )
            if first_needed < merged.index[0]:
                repaired_meta = load_metadata(
                    clean, market_type, timeframe, exchange_id
                ) or {}
                repaired_meta["history_checked_from"] = first_needed.isoformat()
                repaired_meta["available_from"] = merged.index[0].isoformat()
                save_metadata(
                    clean,
                    repaired_meta,
                    market_type,
                    timeframe,
                    exchange_id,
                )
            _mark_verified_coverage(
                clean, market_type, timeframe, exchange_id, start_needed, end_needed
            )
            logger.info(
                "[CandleCache] %s %s %s — audit complete: returning %d candles",
                clean, market_type, timeframe, len(result),
            )
            return result if return_data else pd.DataFrame()

        # Step 2: Check metadata to see if range is already covered
        meta = load_metadata(clean, market_type, timeframe, exchange_id)
        if meta and meta.get("synced_from") and meta.get("synced_to"):
            try:
                m_from = _to_utc_timestamp(meta["synced_from"])
                m_to   = _to_utc_timestamp(meta["synced_to"])
                req_s  = _to_utc_timestamp(start_needed)
                req_e  = _to_utc_timestamp(end_needed)
                if m_from <= req_s and m_to >= req_e - tf_delta:
                    if cached is not None and not cached.empty:
                        result = cached[
                            (cached.index >= req_s) & (cached.index <= req_e)
                        ].copy()
                        if len(result) > 5:
                            _assert_latest_range_complete(
                                result, start_needed, end_needed, timeframe, clean
                            )
                            _mark_verified_coverage(
                                clean, market_type, timeframe, exchange_id, start_needed, end_needed
                            )
                            logger.info(
                                "[CandleCache] %s %s %s — Cache HIT (meta covers %s→%s): %d candles",
                                clean, market_type, timeframe,
                                m_from.strftime("%Y-%m-%d"), m_to.strftime("%Y-%m-%d"), len(result),
                            )
                            return result if return_data else pd.DataFrame()
            except Exception as e:
                logger.warning("[CandleCache] Metadata verification error: %s", e)

        # Step 3: Determine gaps (head / tail)
        head_df: Optional[pd.DataFrame] = None
        tail_df: Optional[pd.DataFrame] = None

        if cached is not None and not cached.empty:
            cache_start = cached.index[0].to_pydatetime()
            cache_end   = cached.index[-1].to_pydatetime()

            needs_head = start_needed < cache_start - tf_delta
            needs_tail = end_needed   > cache_end   + tf_delta

            if not needs_head and not needs_tail:
                # Cache covers range even without metadata — slice and return
                req_s = _to_utc_timestamp(start_needed)
                req_e = _to_utc_timestamp(end_needed)
                result = cached[(cached.index >= req_s) & (cached.index <= req_e)].copy()
                if len(result) > 5:
                    # Update metadata to reflect this
                    _save_metadata(clean, market_type, timeframe, exchange_id, start_needed, end_needed)
                    _assert_latest_range_complete(
                        result, start_needed, end_needed, timeframe, clean
                    )
                    _mark_verified_coverage(
                        clean, market_type, timeframe, exchange_id, start_needed, end_needed
                    )
                    return result if return_data else pd.DataFrame()

            # ── Download head gap ─────────────────────────────────────────────
            if needs_head:
                head_end = min(cache_start, end_needed)
                logger.info(
                    "[CandleCache] %s %s %s — HEAD gap: fetching %s → %s",
                    clean, market_type, timeframe,
                    start_needed.strftime("%Y-%m-%d %H:%M"),
                    head_end.strftime("%Y-%m-%d %H:%M"),
                )
                try:
                    head_df = exchange_manager.fetch_ohlcv_since(
                        exchange_id, clean, timeframe,
                        start_needed, head_end, market_type=market_type,
                    )
                    if head_df is not None and not head_df.empty:
                        head_df = _to_utc(head_df)
                        logger.info(
                            "[CandleCache] %s — HEAD fetched %d candles", clean, len(head_df)
                        )
                except Exception as e:
                    logger.warning("[CandleCache] %s HEAD fetch failed: %s", clean, e)

            # ── Download tail gap ─────────────────────────────────────────────
            if needs_tail:
                tail_start = cache_end + tf_delta
                logger.info(
                    "[CandleCache] %s %s %s — TAIL gap: fetching %s → %s",
                    clean, market_type, timeframe,
                    tail_start.strftime("%Y-%m-%d %H:%M"),
                    end_needed.strftime("%Y-%m-%d %H:%M"),
                )
                try:
                    tail_df = exchange_manager.fetch_ohlcv_since(
                        exchange_id, clean, timeframe,
                        tail_start, end_needed, market_type=market_type,
                    )
                    if tail_df is not None and not tail_df.empty:
                        tail_df = _to_utc(tail_df)
                        logger.info(
                            "[CandleCache] %s — TAIL fetched %d candles", clean, len(tail_df)
                        )
                except Exception as e:
                    logger.warning("[CandleCache] %s TAIL fetch failed: %s", clean, e)

            # ── Merge and save ────────────────────────────────────────────────
            parts = [p for p in (head_df, cached, tail_df) if p is not None and not p.empty]
            if parts:
                merged = _dedup(pd.concat(parts))
                try:
                    _save_pkl(pkl_p, merged)
                    _save_metadata(clean, market_type, timeframe, exchange_id, start_needed, end_needed)
                except Exception as save_err:
                    logger.error("[CandleCache] %s — PKL append failed: %s", clean, save_err)
                    # Try fresh full download as last resort
                    merged = None

                if merged is not None and not merged.empty:
                    req_s = _to_utc_timestamp(start_needed)
                    req_e = _to_utc_timestamp(end_needed)
                    result = merged[(merged.index >= req_s) & (merged.index <= req_e)].copy()
                    if not result.empty:
                        _assert_latest_range_complete(
                            result, start_needed, end_needed, timeframe, clean
                        )
                        _mark_verified_coverage(
                            clean, market_type, timeframe, exchange_id, start_needed, end_needed
                        )
                        logger.info(
                            "[CandleCache] %s %s %s — Gap-fill complete: returning %d candles",
                            clean, market_type, timeframe, len(result),
                        )
                        return result if return_data else pd.DataFrame()

        # Step 4: Full download — cache is missing or corrupt
        logger.info(
            "[CandleCache] %s %s %s — FULL download: %s → %s",
            clean, market_type, timeframe,
            start_needed.strftime("%Y-%m-%d"), end_needed.strftime("%Y-%m-%d"),
        )
        full = exchange_manager.fetch_ohlcv_since(
            exchange_id, clean, timeframe,
            start_needed, end_needed, market_type=market_type,
        )
        if full is None or full.empty:
            raise ValueError(
                f"{clean} — no data on {exchange_id.upper()} {market_type} "
                f"for {start_needed:%Y-%m-%d} → {end_needed:%Y-%m-%d}. "
                "May be delisted or unavailable."
            )
        full = _to_utc(full)
        requested_full = full[
            (full.index >= _to_utc_timestamp(start_needed))
            & (full.index <= _to_utc_timestamp(end_needed))
        ].copy()
        _assert_latest_range_complete(
            requested_full, start_needed, end_needed, timeframe, clean
        )

        # Merge with any existing cached data to preserve older history
        if cached is not None and not cached.empty:
            full = _dedup(pd.concat([cached, full]))

        try:
            _save_pkl(pkl_p, full)
            _save_metadata(
                clean,
                market_type,
                timeframe,
                exchange_id,
                full.index[0].to_pydatetime(),
                full.index[-1].to_pydatetime(),
            )
            _mark_verified_coverage(
                clean, market_type, timeframe, exchange_id, start_needed, end_needed
            )
            logger.info(
                "[CandleCache] %s %s %s — Saved %d candles total to PKL",
                clean, market_type, timeframe, len(full),
            )
        except Exception as e:
            logger.error("[CandleCache] %s — PKL save failed after full download: %s", clean, e)
            # Last resort: delete corrupt file and save fresh
            try:
                pkl_p.unlink(missing_ok=True)
                _save_pkl(pkl_p, full)
                logger.info("[CandleCache] %s — Deleted corrupt PKL and saved fresh", clean)
            except Exception as e2:
                logger.error("[CandleCache] %s — Could not save PKL at all: %s", clean, e2)

        req_s = _to_utc_timestamp(start_needed)
        req_e = _to_utc_timestamp(end_needed)
        result = full[(full.index >= req_s) & (full.index <= req_e)].copy()
        return result if return_data else pd.DataFrame()


# ── Live bot append helper ────────────────────────────────────────────────────

def append_ohlcv_to_cache(
    exchange_id: str,
    symbol: str,
    market_type: str,
    timeframe: str,
    df_new: pd.DataFrame,
) -> None:
    """Append new candles to PKL cache (called by live bots on each tick)."""
    if df_new is None or df_new.empty:
        return
    clean = clean_symbol(symbol)
    lock_key = _lock_key(clean, market_type, timeframe, exchange_id)
    with _pkl_locks[lock_key]:
        pkl_p = pkl_path_ohlcv(clean, market_type, timeframe, exchange_id)
        try:
            cached = _load_pkl(pkl_p)
            df_new = _to_utc(df_new)
            if cached is not None and not cached.empty:
                merged = _dedup(pd.concat([cached, df_new]))
            else:
                merged = _dedup(df_new)
            _save_pkl(pkl_p, merged)
            if not merged.empty:
                _save_metadata(
                    clean, market_type, timeframe, exchange_id,
                    merged.index[0].to_pydatetime(),
                    merged.index[-1].to_pydatetime(),
                )
        except Exception as e:
            logger.warning("[CandleCache] append_ohlcv_to_cache failed for %s: %s", clean, e)


# ── Legacy compat shims ───────────────────────────────────────────────────────

def sync_1m_from_exchange(
    exchange_manager,
    exchange_id: str,
    symbol: str,
    days: int,
    market_type: str = "futures",
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> pd.DataFrame:
    return sync_ohlcv_from_exchange(
        exchange_manager, exchange_id, symbol, "1m",
        days, market_type, date_from, date_to,
    )


def _merge_frames(existing: Optional[pd.DataFrame], new: pd.DataFrame) -> pd.DataFrame:
    """Legacy shim used by some callers."""
    if existing is None or existing.empty:
        return _dedup(new.copy())
    return _dedup(pd.concat([existing, new]))


# ── One-time CSV cleanup on import ───────────────────────────────────────────

def _cleanup_stale_csvs() -> None:
    """
    On startup: scan cache dirs for any leftover .csv files that have a
    corresponding .pkl file, and delete them (already migrated).
    Does NOT delete .csv files that have no .pkl counterpart — those will
    be migrated lazily on first load.
    """
    cache_root = DATA_DIR / "cache"
    if not cache_root.exists():
        return
    removed = 0
    for csv_file in cache_root.rglob("*.csv"):
        pkl_file = csv_file.with_suffix(".pkl")
        if pkl_file.exists():
            try:
                csv_file.unlink()
                removed += 1
            except Exception:
                pass
    if removed:
        logger.info("[CandleCache] Startup: removed %d stale .csv files (PKL counterparts exist)", removed)


try:
    _cleanup_stale_csvs()
except Exception as _e:
    logger.warning("[CandleCache] Startup cleanup error: %s", _e)
