"""
Exchange Manager: async-compatible CCXT wrapper for multi-exchange support.
Handles public data (prices, OHLCV) and authenticated trading operations.
"""
from __future__ import annotations

import os
import time
import threading
import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import logging
import ccxt
import pandas as pd
import requests

logger = logging.getLogger(__name__)


# Supported exchanges
SUPPORTED_EXCHANGES = ["binance", "bybit", "okx", "bitget", "kucoin", "gate", "mexc", "coinbase"]


def clean_symbol_key(symbol: str) -> str:
    """BTCUSDT:USDT / BTC/USDT → BTCUSDT"""
    s = symbol.upper().strip().replace("-", "")
    if ":" in s:
        s = s.split(":")[0]
    return s.replace("/", "")


def _normalize_symbol(symbol: str, market_type: str = "futures") -> str:
    """Convert BTCUSDT → CCXT symbol (futures: BTC/USDT:USDT)."""
    s = clean_symbol_key(symbol)
    if len(s) >= 6:
        for quote in ("USDT", "USDC", "BTC", "ETH", "BNB", "USD"):
            if s.endswith(quote):
                base = s[: -len(quote)]
                spot = f"{base}/{quote}"
                if market_type == "futures":
                    return f"{spot}:{quote}"
                return spot
    return symbol


def _normalize_symbol_display(symbol: str) -> str:
    """Convert BTC/USDT or BTCUSDT:USDT → BTCUSDT."""
    return clean_symbol_key(symbol)


def _safe_float(value: Any, default: float = 0.0) -> float:
    try:
        if value is None:
            return default
        return float(value)
    except Exception:
        return default


def _candles_per_day(timeframe: str) -> int:
    mapping = {
        "1m": 1440, "3m": 480, "5m": 288, "15m": 96, "30m": 48,
        "45m": 32, "1h": 24, "2h": 12, "3h": 8, "4h": 6, "6h": 4,
        "8h": 3, "12h": 2, "1d": 1, "3d": 1, "1w": 1,
    }
    return mapping.get(timeframe.lower(), 24)


def _env_float(name: str, default: float, minimum: float = 0.0, maximum: float = 60.0) -> float:
    try:
        return max(minimum, min(float(os.getenv(name, str(default))), maximum))
    except Exception:
        return default


def _env_int(name: str, default: int, minimum: int = 1, maximum: int = 512) -> int:
    try:
        return max(minimum, min(int(os.getenv(name, str(default))), maximum))
    except Exception:
        return default


def resolve_ccxt_class_and_params(
    exchange_id: str,
    market_type: str,
    api_key: str = "",
    secret: str = "",
    passphrase: str = "",
    timeout: int = 15000,
) -> Tuple[Any, Dict[str, Any]]:
    ex_id = exchange_id.lower().strip()
    mt = market_type.lower().strip()
    
    if ex_id == "coinbase" and mt == "futures":
        raise ValueError("Coinbase does not support Futures trading. It is strictly a Spot exchange.")
        
    # 1. Map futures/swap exchange IDs where needed
    ccxt_id = ex_id
    if mt == "futures":
        if ex_id == "kucoin":
            ccxt_id = "kucoinfutures"
            
    cls = getattr(ccxt, ccxt_id)
    
    # 2. Build defaultType
    default_type = "future"
    if mt == "futures":
        if ex_id in ("okx", "bybit", "bitget", "gate", "mexc"):
            default_type = "swap"
    else:
        default_type = "spot"
        
    params: Dict[str, Any] = {
        "enableRateLimit": True,
        "timeout": timeout,
        "options": {"defaultType": default_type},
    }
    
    if api_key:
        params["apiKey"] = api_key
    if secret:
        params["secret"] = secret
    if passphrase:
        params["password"] = passphrase
        
    # 3. Apply exchange specific hostname fixes (DNS bypass)
    if ex_id == "okx":
        params["hostname"] = "okx.cab"
        
    return cls, params


class ExchangeManager:
    """
    Multi-exchange CCXT manager.
    Maintains separate instances per (exchange, mode) pair.
    """

    def __init__(self) -> None:
        self._exchanges: Dict[str, ccxt.Exchange] = {}
        self._modes: Dict[str, str] = {}    # exchange → mode
        self._market_types: Dict[str, str] = {}  # exchange → spot | futures
        self._last_ticker: Dict[str, Tuple[float, float]] = {}  # symbol → (price, ts)
        self._ticker_ttl = 2.0   # seconds
        self._http = requests.Session()
        self._http.headers.update({"User-Agent": "SMC-Trading-Dashboard/2.0"})
        pool_size = _env_int("RSC_PUBLIC_HTTP_POOL_SIZE", 256, 32, 512)
        adapter = requests.adapters.HTTPAdapter(pool_connections=pool_size, pool_maxsize=pool_size)
        self._http.mount("https://", adapter)
        self._http.mount("http://", adapter)
        self._thread_local = threading.local()
        # Market list cache: {(exchange, market_type): (symbols_list, timestamp)}
        self._market_cache: Dict[Tuple[str, str], Tuple[List[str], float]] = {}
        self._market_cache_ttl = 1800  # 30 minutes
        self._public_exchanges: Dict[Tuple[str, str], ccxt.Exchange] = {}
        # New cache layers for high-volume optimizations
        self._ohlcv_cache: Dict[Tuple[str, str, str, int, str], Tuple[pd.DataFrame, float]] = {}
        self._trigger_orders_cache: Dict[Tuple[str, str], Tuple[List[Dict[str, Any]], float]] = {}
        
        # Thread-safe rate limiter to serialize all public endpoint requests
        self._request_lock = threading.Lock()
        self._last_request_time = 0.0
        self._min_request_interval = 0.05 # 50ms spacing between any consecutive exchange hits
        self._binance_kline_pause = _env_float("RSC_BINANCE_KLINE_PAGE_PAUSE", 0.1, 0.0, 10.0)

    def _get_thread_http(self) -> requests.Session:
        """Per-thread session for high-volume public candle downloads."""
        session = getattr(self._thread_local, "http_session", None)
        if session is None:
            session = requests.Session()
            session.headers.update({"User-Agent": "SMC-Trading-Dashboard/2.0"})
            pool_size = _env_int("RSC_PUBLIC_HTTP_POOL_SIZE", 256, 16, 512)
            adapter = requests.adapters.HTTPAdapter(pool_connections=pool_size, pool_maxsize=pool_size)
            session.mount("https://", adapter)
            session.mount("http://", adapter)
            self._thread_local.http_session = session
        return session

    def _public_http_get(self, url: str, **kwargs):
        """
        Fast candle endpoint path.

        OHLCV backtest sync runs many independent symbols at once. Serializing those
        GETs through the global CCXT lock turns 50-worker sync into one-at-a-time
        networking, so Binance public kline requests use per-thread sessions instead.
        """
        return self._get_thread_http().get(url, **kwargs)

    def _execute_with_rate_limit(self, func, *args, **kwargs):
        with self._request_lock:
            now = time.time()
            elapsed = now - self._last_request_time
            if elapsed < self._min_request_interval:
                time.sleep(self._min_request_interval - elapsed)
            try:
                res = func(*args, **kwargs)
                return res
            finally:
                self._last_request_time = time.time()

    def _get_base_ex_id(self, exchange_id: str) -> str:
        return exchange_id.lower().split(":")[0]

    def _balance_params(self, exchange_id: str, market_type: str) -> Dict[str, Any]:
        base_id = self._get_base_ex_id(exchange_id)
        market_type = (market_type or "futures").lower()
        if market_type == "futures":
            if base_id == "binance":
                return {"type": "future"}
            if base_id in ("bybit", "bitget", "okx", "gate", "mexc"):
                return {"type": "swap"}
            if base_id == "kucoin":
                return {"type": "future"}
        else:
            return {"type": "spot"}
        return {}

    def _set_auth_market_type(self, ex: ccxt.Exchange, market_type: str) -> None:
        ex.options = ex.options or {}
        ex_id = ex.id.lower()
        if market_type == "futures":
            ex.options["defaultType"] = "swap" if ex_id in ("okx", "bybit", "bitget", "gate", "mexc") else "future"
        else:
            ex.options["defaultType"] = "spot"

    # ── Connection ────────────────────────────────────────────────────────────

    def connect(
        self,
        exchange_id: str,
        api_key: str = "",
        secret: str = "",
        passphrase: str = "",
        is_demo: bool = True,
        trading_mode: str = "paper",
        market_type: str = "futures",
        validate: bool = True,
    ) -> Tuple[bool, str]:
        """Connect to exchange. Returns (success, message)."""
        key = exchange_id.lower()
        base_ex_id = self._get_base_ex_id(key)
        if base_ex_id not in SUPPORTED_EXCHANGES:
            return False, f"Unsupported exchange: {base_ex_id}"

        try:
            cls, params = resolve_ccxt_class_and_params(
                base_ex_id, market_type, api_key, secret, passphrase, timeout=15000
            )
            ex: ccxt.Exchange = cls(params)
            self._market_types: Dict[str, str] = getattr(self, "_market_types", {})
            self._market_types[key] = market_type

            if trading_mode == "testnet":
                # Binance futures testnet/sandbox deprecated — use Demo Trading API
                if base_ex_id == "binance" and hasattr(ex, "enable_demo_trading"):
                    try:
                        ex.enable_demo_trading(True)
                        if validate and api_key and secret:
                            ex.fetch_balance(self._balance_params(key, market_type))
                    except Exception:
                        # Fallback: standard testnet/sandbox mode
                        ex.enable_demo_trading(False)
                        ex.set_sandbox_mode(True)
                        if validate and api_key and secret:
                            ex.fetch_balance(self._balance_params(key, market_type))
                else:
                    try:
                        ex.set_sandbox_mode(True)
                    except Exception:
                        pass
                    if validate and api_key and secret:
                        ex.fetch_balance(self._balance_params(key, market_type))
            else:
                if validate and api_key and secret:
                    ex.fetch_balance(self._balance_params(key, market_type))

            self._exchanges[key] = ex
            self._modes[key] = trading_mode
            return True, f"Connected to {exchange_id} ({trading_mode})"

        except ccxt.AuthenticationError as e:
            return False, f"Authentication failed: {e}"
        except ccxt.NetworkError as e:
            return False, f"Network error: {e}"
        except Exception as e:
            return False, f"Connection error: {e}"

    def get_exchange(self, exchange_id: str) -> Optional[ccxt.Exchange]:
        return self._exchanges.get(exchange_id.lower())

    def get_connection_mode(self, exchange_id: str) -> Optional[str]:
        return self._modes.get(exchange_id.lower())

    def is_connected(self, exchange_id: str) -> bool:
        return exchange_id.lower() in self._exchanges

    def disconnect(self, exchange_id: str) -> None:
        """Remove cached authenticated exchange instance."""
        key = exchange_id.lower()
        self._exchanges.pop(key, None)
        self._modes.pop(key, None)
        self._market_types.pop(key, None)

    # ── Public Data ────────────────────────────────────────────────────────────

    def fetch_ticker(self, exchange_id: str, symbol: str, market_type: str = "futures") -> Dict[str, Any]:
        """Fetch current ticker. Returns cached value if fresh."""
        cache_key = f"{exchange_id}:{market_type}:{symbol}"
        now = time.time()

        if cache_key in self._last_ticker:
            cached_price, cached_ts = self._last_ticker[cache_key]
            if now - cached_ts < self._ticker_ttl:
                return {"last": cached_price, "symbol": symbol}

        ccxt_symbol = _normalize_symbol(symbol, market_type)
        ex = self._exchanges.get(exchange_id.lower())

        if ex is None:
            # Use public endpoint without auth
            base_ex_id = self._get_base_ex_id(exchange_id)
            try:
                ex = self._get_public_exchange(base_ex_id, market_type)
            except Exception:
                return {"last": 0.0, "symbol": symbol}

        try:
            ticker = self._execute_with_rate_limit(ex.fetch_ticker, ccxt_symbol)
            price = float(ticker.get("last") or ticker.get("close") or 0.0)
            self._last_ticker[cache_key] = (price, now)
            return ticker
        except Exception:
            return {"last": 0.0, "symbol": symbol}

    def fetch_price(self, exchange_id: str, symbol: str, market_type: str = "futures") -> float:
        """Convenience: returns just the price."""
        from app.database.redis_client import get_realtime_price_sync
        realtime = get_realtime_price_sync(exchange_id, symbol, market_type)
        if realtime is not None and realtime > 0:
            return realtime
        ticker = self.fetch_ticker(exchange_id, symbol, market_type)
        return float(ticker.get("last") or ticker.get("close") or 0.0)

    def _get_public_exchange(
        self, exchange_id: str, market_type: str = "futures"
    ) -> ccxt.Exchange:
        base_ex_id = self._get_base_ex_id(exchange_id)
        cache_key = (base_ex_id, market_type)
        if not hasattr(self, "_public_exchanges"):
            self._public_exchanges = {}
        if cache_key not in self._public_exchanges:
            cls, params = resolve_ccxt_class_and_params(
                base_ex_id, market_type, timeout=30000
            )
            self._public_exchanges[cache_key] = cls(params)
        return self._public_exchanges[cache_key]

    def fetch_markets(
        self, exchange_id: str, market_type: str = "futures", search: str = ""
    ) -> List[str]:
        """List tradable symbols (USDT pairs) from connected or public exchange.
        Uses 30-min in-memory cache for instant responses."""
        base_ex_id = self._get_base_ex_id(exchange_id)
        cache_key = (base_ex_id, market_type)
        now = time.time()

        # Check cache first
        if cache_key in self._market_cache:
            cached_symbols, cached_ts = self._market_cache[cache_key]
            if now - cached_ts < self._market_cache_ttl:
                # Filter from cache (instant)
                q = search.upper().replace("/", "").strip()
                if q:
                    return [s for s in cached_symbols if q in s]
                return cached_symbols

        # Cache miss — fetch from exchange
        ex = self._get_public_exchange(exchange_id, market_type)
        try:
            markets = ex.load_markets()
        except Exception:
            return []

        symbols: List[str] = []
        for sym, m in markets.items():
            if not m.get("active", True):
                continue
            if market_type == "futures":
                is_swap_or_future = m.get("swap") or m.get("future") or m.get("type") in ("swap", "future")
                if not is_swap_or_future:
                    continue
                if not m.get("linear", False):
                    continue
                # Enforce USDT settled linear futures only
                settle_currency = m.get("settle")
                if settle_currency != "USDT":
                    continue
            elif market_type == "spot":
                if m.get("type") != "spot" and not m.get("spot", False):
                    continue

            display = clean_symbol_key(sym)
            if display.upper() in ("USDCUSDT", "USDC/USDT"):
                continue
            if not display.endswith("USDT"):
                continue
            symbols.append(display)

        symbols = sorted(set(symbols))
        # Store full list in cache (no limit)
        self._market_cache[cache_key] = (symbols, now)

        # Filter by search query
        q = search.upper().replace("/", "").strip()
        if q:
            return [s for s in symbols if q in s]
        return symbols

    def fetch_ohlcv(
        self,
        exchange_id: str,
        symbol: str,
        timeframe: str,
        limit: int = 500,
        market_type: str = "futures",
    ) -> pd.DataFrame:
        """Fetch OHLCV candles and return as DataFrame."""
        # Check Cache
        cache_key = (exchange_id.lower(), symbol.upper(), timeframe.lower(), limit, market_type.lower())
        now = time.time()
        if hasattr(self, "_ohlcv_cache") and cache_key in self._ohlcv_cache:
            df, cached_time = self._ohlcv_cache[cache_key]
            if now - cached_time < 120.0:  # 120 seconds TTL (reduced rate limits)
                return df.copy()

        tf = timeframe.lower().strip()
        is_3h = tf == "3h"
        is_45m = tf == "45m"
        
        if is_3h:
            fetch_tf = "1h"
            fetch_limit = limit * 3
        elif is_45m:
            fetch_tf = "15m"
            fetch_limit = limit * 3
        else:
            fetch_tf = timeframe
            fetch_limit = limit
            
        ccxt_symbol = _normalize_symbol(symbol, market_type)
        ex = self._get_public_exchange(exchange_id, market_type)

        try:
            raw = self._execute_with_rate_limit(ex.fetch_ohlcv, ccxt_symbol, timeframe=fetch_tf, limit=fetch_limit)
            if not raw:
                raise ValueError(f"No OHLCV data returned for {symbol} {timeframe}")

            df = pd.DataFrame(
                raw, columns=["timestamp", "open", "high", "low", "close", "volume"]
            )
            df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
            df = df.set_index("timestamp").sort_index()
            for col in ["open", "high", "low", "close", "volume"]:
                df[col] = df[col].astype(float)
            
            if is_3h:
                out = pd.DataFrame()
                out["open"] = df["open"].resample("3h").first()
                out["high"] = df["high"].resample("3h").max()
                out["low"] = df["low"].resample("3h").min()
                out["close"] = df["close"].resample("3h").last()
                out["volume"] = df["volume"].resample("3h").sum()
                df = out.dropna().tail(limit)
            elif is_45m:
                out = pd.DataFrame()
                out["open"] = df["open"].resample("45min").first()
                out["high"] = df["high"].resample("45min").max()
                out["low"] = df["low"].resample("45min").min()
                out["close"] = df["close"].resample("45min").last()
                out["volume"] = df["volume"].resample("45min").sum()
                df = out.dropna().tail(limit)

            # Save to cache
            if hasattr(self, "_ohlcv_cache"):
                self._ohlcv_cache[cache_key] = (df, now)

            return df

        except ccxt.BadSymbol as e:
            raise ValueError(f"Invalid symbol {symbol}: {e}")
        except ccxt.NetworkError as e:
            raise ConnectionError(f"Network error fetching OHLCV: {e}")
        except Exception as e:
            raise RuntimeError(f"OHLCV fetch failed: {e}")

    def fetch_ohlcv_for_days(
        self,
        exchange_id: str,
        symbol: str,
        timeframe: str,
        days: int,
        max_candles: int = 5000,
        market_type: str = "futures",
    ) -> pd.DataFrame:
        """Paginated fetch to cover full `days` of history (Binance Futures compatible)."""
        import time as _time
        from datetime import datetime, timedelta, timezone

        tf = timeframe.lower().strip()
        is_3h = tf == "3h"
        is_45m = tf == "45m"
        fetch_tf = "1h" if is_3h else ("15m" if is_45m else timeframe)

        needed = days * _candles_per_day(fetch_tf)
        ccxt_symbol = _normalize_symbol(symbol, market_type)
        ex = self._get_public_exchange(exchange_id, market_type)

        end_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
        start_ms = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp() * 1000)
        all_rows: List[list] = []
        since = start_ms

        while since < end_ms and len(all_rows) < max_candles:
            batch = self._execute_with_rate_limit(ex.fetch_ohlcv, ccxt_symbol, timeframe=fetch_tf, since=since, limit=1000)
            if not batch:
                break
            all_rows.extend(batch)
            if batch[-1][0] + 1 <= since:
                break
            since = batch[-1][0] + 1
            _time.sleep(ex.rateLimit / 1000 if ex.rateLimit else 0.2)

        if not all_rows:
            raise ValueError(f"No OHLCV data for {symbol} {timeframe} ({market_type})")

        df = pd.DataFrame(
            all_rows, columns=["timestamp", "open", "high", "low", "close", "volume"]
        )
        df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
        df = df.set_index("timestamp").sort_index()
        for col in ["open", "high", "low", "close", "volume"]:
            df[col] = df[col].astype(float)
        df = df[~df.index.duplicated(keep="last")]

        if is_3h:
            out = pd.DataFrame()
            out["open"] = df["open"].resample("3h").first()
            out["high"] = df["high"].resample("3h").max()
            out["low"] = df["low"].resample("3h").min()
            out["close"] = df["close"].resample("3h").last()
            out["volume"] = df["volume"].resample("3h").sum()
            df = out.dropna()
        elif is_45m:
            out = pd.DataFrame()
            out["open"] = df["open"].resample("45min").first()
            out["high"] = df["high"].resample("45min").max()
            out["low"] = df["low"].resample("45min").min()
            out["close"] = df["close"].resample("45min").last()
            out["volume"] = df["volume"].resample("45min").sum()
            df = out.dropna()

        return df

    def _fetch_binance_futures_ohlcv_since(
        self,
        symbol: str,
        timeframe: str,
        start: datetime,
        end: datetime,
    ) -> pd.DataFrame:
        """Fast path: Binance Futures REST klines (limit 1500, no CCXT overhead)."""
        clean = clean_symbol_key(symbol)
        start_ms = int(
            start.timestamp() * 1000
            if start.tzinfo
            else start.replace(tzinfo=timezone.utc).timestamp() * 1000
        )
        end_ms = int(
            end.timestamp() * 1000
            if end.tzinfo
            else end.replace(tzinfo=timezone.utc).timestamp() * 1000
        )

        all_rows: List[list] = []
        since = start_ms
        url = "https://fapi.binance.com/fapi/v1/klines"

        import time as _time
        import random

        while since <= end_ms:
            max_retries = 5
            batch = None
            for attempt in range(max_retries):
                try:
                    resp = self._public_http_get(
                        url,
                        params={
                            "symbol": clean,
                            "interval": timeframe,
                            "startTime": since,
                            "limit": 1500,
                        },
                        timeout=30,
                    )

                    # ── Detect delist / invalid symbol BEFORE raise_for_status ──
                    if resp.status_code == 400:
                        try:
                            err = resp.json()
                            code = err.get("code", 0)
                            msg  = err.get("msg", "")
                            if code == -1121 or "Invalid symbol" in msg:
                                raise ValueError(
                                    f"{clean} is delisted or not available on Binance Futures. "
                                    f"Please remove it from your selection."
                                )
                            raise ValueError(f"Binance API error for {clean}: {msg} (code {code})")
                        except ValueError:
                            raise  # re-raise our descriptive errors
                        except Exception:
                            pass  # fall through to raise_for_status

                    if resp.status_code == 429:
                        retry_after = int(resp.headers.get("Retry-After", 5))
                        sleep_time = retry_after + random.uniform(0.5, 1.5)
                        _time.sleep(sleep_time)
                        continue

                    resp.raise_for_status()
                    batch = resp.json()
                    break  # Success
                except ValueError:
                    raise
                except Exception as e:
                    if attempt == max_retries - 1:
                        raise e
                    sleep_time = (2 ** attempt) + random.uniform(0.1, 0.5)
                    _time.sleep(sleep_time)

            if not batch:
                break
            all_rows.extend(batch)
            since = batch[-1][0] + 1
            if batch[-1][0] >= end_ms or len(batch) < 1500:
                break
            if self._binance_kline_pause:
                _time.sleep(self._binance_kline_pause)

        if not all_rows:
            return pd.DataFrame()

        df = pd.DataFrame(
            all_rows,
            columns=[
                "timestamp", "open", "high", "low", "close", "volume",
                "close_time", "quote_volume", "trades", "taker_buy_base",
                "taker_buy_quote", "ignore",
            ],
        )
        df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
        df = df.set_index("timestamp").sort_index()
        for col in ["open", "high", "low", "close", "volume"]:
            df[col] = df[col].astype(float)
        df = df[~df.index.duplicated(keep="last")]
        end_ts = pd.Timestamp(end)
        if end_ts.tzinfo is None:
            end_ts = end_ts.tz_localize("UTC")
        else:
            end_ts = end_ts.tz_convert("UTC")
        return df[df.index <= end_ts]

    def _fetch_binance_spot_ohlcv_since(
        self,
        symbol: str,
        timeframe: str,
        start: datetime,
        end: datetime,
    ) -> pd.DataFrame:
        """Fast path: Binance Spot REST klines (limit 1000, no CCXT overhead)."""
        clean = clean_symbol_key(symbol)
        start_ms = int(
            start.timestamp() * 1000
            if start.tzinfo
            else start.replace(tzinfo=timezone.utc).timestamp() * 1000
        )
        end_ms = int(
            end.timestamp() * 1000
            if end.tzinfo
            else end.replace(tzinfo=timezone.utc).timestamp() * 1000
        )

        all_rows: List[list] = []
        since = start_ms
        url = "https://api.binance.com/api/v3/klines"

        import time as _time
        import random

        while since <= end_ms:
            max_retries = 5
            batch = None
            for attempt in range(max_retries):
                try:
                    resp = self._public_http_get(
                        url,
                        params={
                            "symbol": clean,
                            "interval": timeframe,
                            "startTime": since,
                            "limit": 1000,
                        },
                        timeout=30,
                    )

                    # ── Detect delist / invalid symbol BEFORE raise_for_status ──
                    if resp.status_code == 400:
                        try:
                            err = resp.json()
                            code = err.get("code", 0)
                            msg  = err.get("msg", "")
                            if code == -1121 or "Invalid symbol" in msg:
                                raise ValueError(
                                    f"{clean} is delisted or not available on Binance Spot. "
                                    f"Please remove it from your selection."
                                )
                            raise ValueError(f"Binance API error for {clean}: {msg} (code {code})")
                        except ValueError:
                            raise  # re-raise our descriptive errors
                        except Exception:
                            pass  # fall through to raise_for_status

                    if resp.status_code == 429:
                        retry_after = int(resp.headers.get("Retry-After", 5))
                        sleep_time = retry_after + random.uniform(0.5, 1.5)
                        _time.sleep(sleep_time)
                        continue

                    resp.raise_for_status()
                    batch = resp.json()
                    break  # Success
                except ValueError:
                    raise
                except Exception as e:
                    if attempt == max_retries - 1:
                        raise e
                    sleep_time = (2 ** attempt) + random.uniform(0.1, 0.5)
                    _time.sleep(sleep_time)

            if not batch:
                break
            all_rows.extend(batch)
            since = batch[-1][0] + 1
            if batch[-1][0] >= end_ms or len(batch) < 1000:
                break
            if self._binance_kline_pause:
                _time.sleep(self._binance_kline_pause)

        if not all_rows:
            return pd.DataFrame()

        df = pd.DataFrame(
            all_rows,
            columns=[
                "timestamp", "open", "high", "low", "close", "volume",
                "close_time", "quote_volume", "trades", "taker_buy_base",
                "taker_buy_quote", "ignore",
            ],
        )
        df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
        df = df.set_index("timestamp").sort_index()
        for col in ["open", "high", "low", "close", "volume"]:
            df[col] = df[col].astype(float)
        df = df[~df.index.duplicated(keep="last")]
        end_ts = pd.Timestamp(end)
        if end_ts.tzinfo is None:
            end_ts = end_ts.tz_localize("UTC")
        else:
            end_ts = end_ts.tz_convert("UTC")
        return df[df.index <= end_ts]

    def fetch_ohlcv_since(
        self,
        exchange_id: str,
        symbol: str,
        timeframe: str,
        start: datetime,
        end: datetime,
        market_type: str = "futures",
    ) -> pd.DataFrame:
        """Fetch OHLCV between start and end (paginated)."""
        clean = clean_symbol_key(symbol)
        tf = timeframe.lower().strip()
        is_3h = tf == "3h"
        is_45m = tf == "45m"
        fetch_tf = "1h" if is_3h else ("15m" if is_45m else timeframe)

        df = pd.DataFrame()
        if exchange_id.lower() == "binance":
            if market_type == "futures":
                try:
                    df = self._fetch_binance_futures_ohlcv_since(clean, fetch_tf, start, end)
                except ValueError:
                    raise  # propagate delist / invalid symbol errors immediately
                except Exception:
                    pass  # other errors → fall back to CCXT
            elif market_type == "spot":
                try:
                    df = self._fetch_binance_spot_ohlcv_since(clean, fetch_tf, start, end)
                except ValueError:
                    raise  # propagate delist / invalid symbol errors immediately
                except Exception:
                    pass  # other errors → fall back to CCXT

        if df.empty:
            ex = self._get_public_exchange(exchange_id, market_type)
            ccxt_symbol = _normalize_symbol(symbol, market_type)
            start_ms = int(start.timestamp() * 1000) if start.tzinfo else int(
                start.replace(tzinfo=timezone.utc).timestamp() * 1000
            )
            end_ms = int(end.timestamp() * 1000) if end.tzinfo else int(
                end.replace(tzinfo=timezone.utc).timestamp() * 1000
            )

            ex_id = exchange_id.lower().strip()
            fetch_limit = 1000
            if ex_id == "okx":
                fetch_limit = 100
            elif ex_id != "binance":
                fetch_limit = 200

            all_rows: List[list] = []
            since = start_ms

            import random
            while since <= end_ms:
                max_retries = 5
                batch = None
                for attempt in range(max_retries):
                    try:
                        batch = ex.fetch_ohlcv(ccxt_symbol, timeframe=fetch_tf, since=since, limit=fetch_limit)
                        break
                    except (ccxt.RateLimitExceeded, ccxt.DDoSProtection) as e:
                        if attempt == max_retries - 1:
                            raise e
                        sleep_time = (2 ** attempt) + random.uniform(0.5, 1.5)
                        time.sleep(sleep_time)
                    except ccxt.NetworkError as e:
                        if attempt == max_retries - 1:
                            raise e
                        sleep_time = (2 ** attempt) + random.uniform(0.1, 0.5)
                        time.sleep(sleep_time)
                    except Exception as e:
                        raise e

                if not batch:
                    break
                all_rows.extend(batch)
                if batch[-1][0] + 1 <= since:
                    break
                since = batch[-1][0] + 1
                if batch[-1][0] >= end_ms:
                    break
                time.sleep(ex.rateLimit / 1000 if ex.rateLimit else 0.05)

            if not all_rows:
                return pd.DataFrame()

            df = pd.DataFrame(
                all_rows, columns=["timestamp", "open", "high", "low", "close", "volume"]
            )
            df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
            df = df.set_index("timestamp").sort_index()
            for col in ["open", "high", "low", "close", "volume"]:
                df[col] = df[col].astype(float)
            df = df[~df.index.duplicated(keep="last")]

        end_ts = pd.Timestamp(end)
        if end_ts.tzinfo is None:
            end_ts = end_ts.tz_localize("UTC")
        else:
            end_ts = end_ts.tz_convert("UTC")
        df = df[df.index <= end_ts]

        if is_3h and not df.empty:
            out = pd.DataFrame()
            out["open"] = df["open"].resample("3h").first()
            out["high"] = df["high"].resample("3h").max()
            out["low"] = df["low"].resample("3h").min()
            out["close"] = df["close"].resample("3h").last()
            out["volume"] = df["volume"].resample("3h").sum()
            df = out.dropna()
        elif is_45m and not df.empty:
            out = pd.DataFrame()
            out["open"] = df["open"].resample("45min").first()
            out["high"] = df["high"].resample("45min").max()
            out["low"] = df["low"].resample("45min").min()
            out["close"] = df["close"].resample("45min").last()
            out["volume"] = df["volume"].resample("45min").sum()
            df = out.dropna()

        return df

    # ── Authenticated Operations ───────────────────────────────────────────────

    def fetch_balance(self, exchange_id: str, market_type: str | None = None) -> Dict[str, Any]:
        ex = self._get_auth_exchange(exchange_id)
        mt = (market_type or self._market_types.get(exchange_id.lower()) or "futures").lower()
        self._set_auth_market_type(ex, mt)
        return self._execute_with_rate_limit(ex.fetch_balance, self._balance_params(exchange_id, mt))

    def set_leverage(
        self,
        exchange_id: str,
        symbol: str,
        leverage: int,
        margin_mode: str = "cross",
        market_type: str = "futures",
    ) -> None:
        if market_type != "futures":
            return
        ex = self._get_auth_exchange(exchange_id)
        ccxt_symbol = _normalize_symbol(symbol, market_type)
        lev = max(1, min(int(leverage), 150))
        try:
            if hasattr(ex, "set_position_mode"):
                ex.set_position_mode(True)
        except Exception:
            pass
        try:
            if hasattr(ex, "set_margin_mode"):
                ex.set_margin_mode(margin_mode.lower(), ccxt_symbol)
        except Exception:
            pass
        try:
            if hasattr(ex, "set_leverage"):
                ex.set_leverage(lev, ccxt_symbol)
                return
        except Exception as exc:
            logger.debug("set_leverage via ccxt failed for %s %s: %s", exchange_id, symbol, exc)

        # Binance futures testnet can be inconsistent through the unified ccxt
        # helper. Fall back to the native endpoint so future entries do not stay
        # at 1x silently.
        try:
            if self._get_base_ex_id(exchange_id) == "binance" and hasattr(ex, "fapiPrivatePostLeverage"):
                raw_symbol = ccxt_symbol.replace("/", "").replace(":USDT", "").replace(":USDC", "")
                ex.fapiPrivatePostLeverage({"symbol": raw_symbol, "leverage": lev})
        except Exception as exc:
            logger.warning("set_leverage failed for %s %s to %sx: %s", exchange_id, symbol, lev, exc)

    def create_order(
        self,
        exchange_id: str,
        symbol: str,
        side: str,
        quantity: float,
        price: Optional[float] = None,
        order_type: str = "market",
        params: Optional[Dict] = None,
        market_type: str = "futures",
        leverage: int = 1,
        margin_mode: str = "cross",
        stop_price: Optional[float] = None,
        trailing_offset: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Create an order — supports market, limit, stop_market, stop_limit, trailing_stop.

        Advanced order type mapping per exchange:
          stop_market  → STOP_MARKET (Binance) / stop (Bybit/OKX)
          stop_limit   → STOP (Binance) / stop_limit (Bybit/OKX)
          trailing_stop→ TRAILING_STOP_MARKET (Binance) / trailing_stop (others)
        """
        ex = self._get_auth_exchange(exchange_id)
        ex_key = exchange_id.lower()
        base_ex_id = self._get_base_ex_id(ex_key)
        mt = market_type or self._market_types.get(ex_key, "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        if mt == "futures":
            self.set_leverage(exchange_id, symbol, leverage, margin_mode, mt)

        order_params = dict(params or {})
        side_lower = side.lower()
        side_upper = side.upper()
        omit_position_side = bool(order_params.pop("_omit_position_side", False))

        # ── Hedge mode position side (futures / swaps) ───────────────────────
        if mt == "futures" and not omit_position_side:
            order_params.setdefault("positionSide", "LONG" if side_upper == "BUY" else "SHORT")

        # ── Advanced order type routing ──────────────────────────────────────
        ccxt_type = order_type  # default: pass-through

        if order_type == "stop_market":
            if base_ex_id == "binance":
                ccxt_type = "STOP_MARKET"
                if stop_price is not None:
                    order_params["stopPrice"] = stop_price
            elif base_ex_id in ("bybit", "okx", "bitget", "gate", "mexc"):
                ccxt_type = "stop"
                if stop_price is not None:
                    order_params["triggerPrice"] = stop_price
                    order_params["orderType"] = "Market"
            else:
                ccxt_type = "stop_market"
                if stop_price is not None:
                    order_params["stopPrice"] = stop_price

        elif order_type == "stop_limit":
            if base_ex_id == "binance":
                ccxt_type = "STOP"
                if stop_price is not None:
                    order_params["stopPrice"] = stop_price
            elif base_ex_id in ("bybit", "okx", "bitget", "gate", "mexc"):
                ccxt_type = "stop_limit"
                if stop_price is not None:
                    order_params["triggerPrice"] = stop_price
            else:
                ccxt_type = "stop_limit"
                if stop_price is not None:
                    order_params["stopPrice"] = stop_price

        elif order_type == "trailing_stop":
            if base_ex_id == "binance":
                ccxt_type = "TRAILING_STOP_MARKET"
                if trailing_offset is not None:
                    # Binance uses callback rate as integer basis points (e.g. 1.0 = 1%)
                    order_params["callbackRate"] = round(float(trailing_offset), 1)
            elif base_ex_id == "bybit":
                ccxt_type = "trailing_stop"
                if trailing_offset is not None:
                    order_params["trailingStop"] = str(trailing_offset)
            elif base_ex_id == "okx":
                ccxt_type = "move_order_stop"
                if trailing_offset is not None:
                    order_params["moveTriggerPct"] = str(trailing_offset)
            else:
                ccxt_type = "trailing_stop"
                if trailing_offset is not None:
                    order_params["trailingDelta"] = trailing_offset

            # Trailing stops do not use a fixed price
            price = None

        return self._execute_with_rate_limit(
            ex.create_order,
            ccxt_symbol,
            ccxt_type,
            side_lower,
            quantity,
            price,
            order_params,
        )

    def cancel_order(
        self, exchange_id: str, order_id: str, symbol: str
    ) -> Dict[str, Any]:
        ex = self._get_auth_exchange(exchange_id)
        mt = self._market_types.get(exchange_id.lower(), "futures")
        return self._execute_with_rate_limit(ex.cancel_order, order_id, _normalize_symbol(symbol, mt))

    def fetch_order(self, exchange_id: str, order_id: str, symbol: str) -> Dict[str, Any]:
        ex = self._get_auth_exchange(exchange_id)
        mt = self._market_types.get(exchange_id.lower(), "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        return self._execute_with_rate_limit(ex.fetch_order, order_id, ccxt_symbol)

    def fetch_orders(
        self,
        exchange_id: str,
        symbol: Optional[str],
        since: Optional[int] = None,
        limit: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        ex = self._get_auth_exchange(exchange_id)
        mt = self._market_types.get(exchange_id.lower(), "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt) if symbol else None
        try:
            return self._execute_with_rate_limit(ex.fetch_orders, ccxt_symbol, since, limit)
        except Exception:
            try:
                if hasattr(ex, "fetch_open_orders"):
                    return self._execute_with_rate_limit(ex.fetch_open_orders, ccxt_symbol, since, limit)
            except Exception:
                pass
            return []

    def fetch_positions(self, exchange_id: str) -> List[Dict[str, Any]]:
        ex = self._get_auth_exchange(exchange_id)
        try:
            return self._execute_with_rate_limit(ex.fetch_positions)
        except Exception:
            return []

    def get_market_amount_limits(self, exchange_id: str, symbol: str, market_type: str = "futures") -> Dict[str, float]:
        """Return exchange amount limits for a symbol with conservative fallbacks."""
        ex = self._get_auth_exchange(exchange_id)
        mt = market_type or self._market_types.get(exchange_id.lower(), "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        try:
            if not getattr(ex, "markets", None):
                ex.load_markets()
            market = ex.market(ccxt_symbol)
        except Exception:
            return {"min": 0.0, "max": 0.0}

        limits = market.get("limits") or {}
        amount_limits = limits.get("amount") or {}
        cost_limits = limits.get("cost") or {}
        min_notional = _safe_float(cost_limits.get("min"), 0.0)
        step_size = 0.0
        for filt in ((market.get("info") or {}).get("filters") or []):
            if not isinstance(filt, dict):
                continue
            filter_type = str(filt.get("filterType") or "").upper()
            if filter_type in ("LOT_SIZE", "MARKET_LOT_SIZE") and not step_size:
                step_size = _safe_float(filt.get("stepSize"), 0.0)
            if filter_type in ("MIN_NOTIONAL", "NOTIONAL"):
                min_notional = max(
                    min_notional,
                    _safe_float(filt.get("notional"), 0.0),
                    _safe_float(filt.get("minNotional"), 0.0),
                )
        return {
            "min": _safe_float(amount_limits.get("min"), 0.0),
            "max": _safe_float(amount_limits.get("max"), 0.0),
            "min_notional": min_notional,
            "step": step_size,
        }

    def minimum_order_amount(
        self,
        exchange_id: str,
        symbol: str,
        price: float,
        market_type: str = "futures",
    ) -> float:
        """Return the smallest amount that should satisfy amount and notional filters."""
        limits = self.get_market_amount_limits(exchange_id, symbol, market_type)
        min_amount = limits.get("min") or 0.0
        min_notional = limits.get("min_notional") or 0.0
        px = _safe_float(price, 0.0)
        required = min_amount
        if min_notional > 0.0 and px > 0.0:
            required = max(required, min_notional / px)

        step = limits.get("step") or 0.0
        if step > 0.0 and required > 0.0:
            required = math.ceil((required - 1e-12) / step) * step

        amount = self.normalize_order_amount(exchange_id, symbol, required, market_type)
        if min_notional > 0.0 and px > 0.0 and amount * px < min_notional and step > 0.0:
            amount = self.normalize_order_amount(exchange_id, symbol, amount + step, market_type)
        return amount

    def normalize_order_amount(self, exchange_id: str, symbol: str, qty: float, market_type: str = "futures") -> float:
        """Apply exchange precision and min/max amount limits before placing orders."""
        ex = self._get_auth_exchange(exchange_id)
        mt = market_type or self._market_types.get(exchange_id.lower(), "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        amount = max(0.0, float(qty or 0.0))
        try:
            amount = float(ex.amount_to_precision(ccxt_symbol, amount))
        except Exception:
            amount = float(f"{amount:.12f}".rstrip("0").rstrip(".") or 0.0)

        limits = self.get_market_amount_limits(exchange_id, symbol, mt)
        min_amount = limits.get("min") or 0.0
        max_amount = limits.get("max") or 0.0
        if min_amount and amount < min_amount:
            raise ValueError(f"Quantity {amount} below exchange minimum {min_amount} for {symbol}")
        if max_amount and amount > max_amount:
            amount = max_amount
            try:
                amount = float(ex.amount_to_precision(ccxt_symbol, amount))
            except Exception:
                pass
        if amount <= 0.0:
            raise ValueError(f"Quantity normalised to zero for {symbol}")
        return amount

    def split_order_amount(self, exchange_id: str, symbol: str, qty: float, market_type: str = "futures") -> List[float]:
        """Split an amount into exchange-safe chunks when a max amount limit applies."""
        total = max(0.0, float(qty or 0.0))
        if total <= 0.0:
            return []
        limits = self.get_market_amount_limits(exchange_id, symbol, market_type)
        max_amount = limits.get("max") or 0.0
        if not max_amount or total <= max_amount:
            return [self.normalize_order_amount(exchange_id, symbol, total, market_type)]

        chunks: List[float] = []
        remaining = total
        while remaining > 0.0:
            chunk = min(remaining, max_amount)
            normalised = self.normalize_order_amount(exchange_id, symbol, chunk, market_type)
            chunks.append(normalised)
            remaining = max(0.0, remaining - normalised)
            if remaining and remaining < (limits.get("min") or 0.0):
                break
        return chunks

    def fetch_open_trigger_orders(self, exchange_id: str, symbol: str) -> List[Dict[str, Any]]:
        """Fetch open conditional/stop orders (TP/SL triggers) for a given symbol.

        Returns a normalised list of dicts, each with at minimum:
          - id, type, side, triggerPrice (float), status
        """
        # Check Cache
        cache_key = (exchange_id.lower(), symbol.upper())
        now = time.time()
        if hasattr(self, "_trigger_orders_cache") and cache_key in self._trigger_orders_cache:
            cached_orders, cached_time = self._trigger_orders_cache[cache_key]
            if now - cached_time < 10.0:  # 10 seconds TTL
                import copy
                return copy.deepcopy(cached_orders)

        ex = self._get_auth_exchange(exchange_id)
        mt = self._market_types.get(exchange_id.lower(), "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        orders: List[Dict[str, Any]] = []

        # Strategy 1: fetch_open_orders (covers most exchanges)
        try:
            raw = self._execute_with_rate_limit(ex.fetch_open_orders, ccxt_symbol)
            orders.extend(raw or [])
        except Exception:
            pass

        # Strategy 2: Bybit / OKX keep stop orders in a separate endpoint
        base_ex_id = self._get_base_ex_id(exchange_id)
        if base_ex_id in ("bybit", "okx", "bitget", "gate"):
            try:
                stop_raw = self._execute_with_rate_limit(
                    ex.fetch_open_orders,
                    ccxt_symbol,
                    params={"orderFilter": "StopOrder"} if base_ex_id == "bybit" else {"ordType": "Conditional"},
                )
                orders.extend(stop_raw or [])
            except Exception:
                pass

        # Normalise trigger price field across exchanges
        normalised: List[Dict[str, Any]] = []
        seen_ids: set = set()
        for o in orders:
            if not isinstance(o, dict):
                continue
            oid = o.get("id") or o.get("orderId")
            if oid in seen_ids:
                continue
            seen_ids.add(oid)
            # Extract trigger price — field varies by exchange / order type
            info = o.get("info") or {}
            trigger = (
                o.get("triggerPrice")
                or o.get("stopPrice")
                or o.get("activationPrice")
                or info.get("triggerPrice")
                or info.get("stopPrice")
                or info.get("trigger_price")
                or o.get("price")
                or 0.0
            )
            o["_triggerPrice"] = float(trigger or 0.0)
            o["_type"] = str(o.get("type") or "").lower()
            normalised.append(o)

        # Save to cache
        if hasattr(self, "_trigger_orders_cache"):
            self._trigger_orders_cache[cache_key] = (normalised, now)

        return normalised

    def create_trigger_order(
        self,
        exchange_id: str,
        symbol: str,
        side: str,
        qty: float,
        trigger_price: float,
        order_type: str = "stop",  # "stop" | "take_profit"
        market_type: str = "futures",
        leverage: int = 1,
        margin_mode: str = "cross",
        position_side: Optional[str] = None,   # LONG | SHORT (Binance hedge-mode)
        params: Optional[Dict] = None,
    ) -> Dict[str, Any]:
        """Place an independent TP or SL trigger order (STOP_MARKET / TAKE_PROFIT_MARKET).

        Uses reduceOnly=True so it can only close an existing position (for Futures).
        Handles per-exchange naming differences automatically.
        """
        ex = self._get_auth_exchange(exchange_id)
        ex_key = exchange_id.lower()
        base_ex_id = self._get_base_ex_id(ex_key)
        mt = market_type or self._market_types.get(ex_key, "futures")
        ccxt_symbol = _normalize_symbol(symbol, mt)
        qty = self.normalize_order_amount(exchange_id, symbol, qty, mt)

        if mt == "futures":
            self.set_leverage(exchange_id, symbol, leverage, margin_mode, mt)

        # Determine the correct CCXT order-type string per exchange
        if order_type == "stop":
            if base_ex_id == "binance":
                ccxt_type = "STOP_MARKET" if mt == "futures" else "STOP_LOSS"
            elif base_ex_id in ("bybit", "okx", "bitget", "gate", "mexc"):
                ccxt_type = "stop"
            else:
                ccxt_type = "stop_market"
        else:  # take_profit
            if base_ex_id == "binance":
                ccxt_type = "TAKE_PROFIT_MARKET" if mt == "futures" else "LIMIT"
            elif base_ex_id in ("bybit", "okx", "bitget", "gate", "mexc"):
                ccxt_type = "take_profit" if mt == "futures" else "limit"
            else:
                ccxt_type = "take_profit_market" if mt == "futures" else "limit"

        order_params: Dict[str, Any] = dict(params or {})
        if mt == "futures":
            if base_ex_id in ("binance", "bybit"):
                order_params.setdefault("closePosition", True)
            else:
                order_params.setdefault("reduceOnly", True)

        if mt == "futures" and position_side:
            order_params.setdefault("positionSide", position_side)

        try:
            trigger_price = float(ex.price_to_precision(ccxt_symbol, trigger_price))
        except Exception:
            trigger_price = float(trigger_price)

        # Spot TP is a plain limit close order. Supplying stopPrice on a LIMIT
        # order makes Binance treat it like a stop-style request and can reject
        # with "Stop price would trigger immediately".
        is_plain_spot_limit = mt == "spot" and ccxt_type.upper() in ("LIMIT", "LIMIT_MAKER")
        if not is_plain_spot_limit:
            if base_ex_id == "binance":
                order_params["stopPrice"] = trigger_price
            elif base_ex_id == "bybit":
                order_params["triggerPrice"] = trigger_price
                if mt == "futures":
                    order_params["triggerBy"] = "MarkPrice"
            elif base_ex_id == "okx":
                order_params["triggerPrice"] = trigger_price
            elif base_ex_id in ("bitget", "gate", "mexc"):
                order_params["stopPrice"] = trigger_price
            else:
                order_params["stopPrice"] = trigger_price

        order_price = None
        if ccxt_type.upper() in ("LIMIT", "LIMIT_MAKER"):
            order_price = trigger_price

        return self._execute_with_rate_limit(
            ex.create_order,
            ccxt_symbol,
            ccxt_type,
            side.lower(),
            qty,
            order_price,  # Pass price if it is a Limit order (like Spot TP)
            order_params,
        )

    def create_spot_oco_order(
        self,
        exchange_id: str,
        symbol: str,
        side: str,
        qty: float,
        take_profit: float,
        stop_loss: float,
        params: Optional[Dict] = None,
    ) -> Dict[str, Any]:
        """Create a native Binance Spot OCO close order when the client exposes it."""
        ex = self._get_auth_exchange(exchange_id)
        base_ex_id = self._get_base_ex_id(exchange_id)
        if base_ex_id != "binance":
            raise NotImplementedError("Native OCO is only implemented for Binance spot")

        ccxt_symbol = _normalize_symbol(symbol, "spot")
        qty = self.normalize_order_amount(exchange_id, symbol, qty, "spot")
        try:
            take_profit = float(ex.price_to_precision(ccxt_symbol, take_profit))
            stop_loss = float(ex.price_to_precision(ccxt_symbol, stop_loss))
        except Exception:
            take_profit = float(take_profit)
            stop_loss = float(stop_loss)

        payload = dict(params or {})
        payload.update({
            "symbol": ccxt_symbol.replace("/", ""),
            "side": side.upper(),
            "quantity": qty,
            "price": take_profit,
            "stopPrice": stop_loss,
        })
        if hasattr(ex, "privatePostOrderOco"):
            return self._execute_with_rate_limit(ex.privatePostOrderOco, payload)
        if hasattr(ex, "private_post_order_oco"):
            return self._execute_with_rate_limit(ex.private_post_order_oco, payload)
        raise NotImplementedError("Exchange client does not expose a spot OCO endpoint")


    def get_max_leverage(self, exchange_id: str, symbol: str, market_type: str = "futures") -> int:
        if market_type != "futures":
            return 1
        
        # 1. Try to fetch authenticated leverage brackets if API keys are set
        try:
            ex_auth = self._get_auth_exchange(exchange_id)
            if ex_auth and ex_auth.has.get("fetchLeverageTiers"):
                ccxt_symbol = _normalize_symbol(symbol, market_type)
                tiers = ex_auth.fetch_leverage_tiers([ccxt_symbol])
                if ccxt_symbol in tiers:
                    brackets = tiers[ccxt_symbol]
                    if brackets:
                        max_lev = brackets[0].get("maxLeverage")
                        if max_lev:
                            return int(max_lev)
        except Exception:
            pass

        # 2. Try to get leverage limit from public CCXT market info
        try:
            base_ex_id = self._get_base_ex_id(exchange_id)
            ex = self._get_public_exchange(base_ex_id, market_type)
            ccxt_symbol = _normalize_symbol(symbol, market_type)
            if not ex.markets:
                ex.load_markets()
            market = ex.market(ccxt_symbol)

            # Check limits.leverage.max
            max_lev = market.get("limits", {}).get("leverage", {}).get("max")
            if max_lev is not None:
                return int(max_lev)

            info = market.get("info", {})
            if "leverageLimit" in info:
                return int(info["leverageLimit"])
            if "leverage_filter" in info:
                return int(float(info["leverage_filter"].get("max_leverage", 125)))
            if "max_leverage" in info:
                return int(float(info["max_leverage"]))
            if "maxLeverage" in info:
                return int(float(info["maxLeverage"]))
        except Exception as e:
            logger.debug(f"Error fetching max leverage for {symbol} on {exchange_id} (falling back to lookup): {e}")

        # 3. Fallbacks matching real Binance/Bybit Specifications
        sym_clean = symbol.upper().replace("/", "").replace(":", "")
        for quote in ("USDT", "USDC", "BUSD", "USD"):
            if sym_clean.endswith(quote):
                sym_clean = sym_clean[:-len(quote)]
                break

        if base_ex_id == "binance":
            if sym_clean == "BTC":
                return 150
            if sym_clean == "ETH":
                return 125
            if sym_clean in ("BNB", "SOL", "XRP", "ADA", "DOGE", "LTC", "BCH", "LINK", "AVAX", "DOT", "TRX", "ETC", "NEAR", "SHIB"):
                return 75
            if sym_clean in (
                "MATIC", "ATOM", "FIL", "APT", "ARB", "OP", "SUI", "FTM", "INJ", "TIA", "LDO", "WLD", 
                "IMX", "GALA", "RUNE", "STX", "GRT", "ICP", "PEPE", "FLOKI", "BONK", "WIF", "FET", 
                "JASMY", "RENDER", "PEOPLE", "XVS", "ENA", "STRK", "ZRO", "WOO", "SSV", "IO", 
                "LISTA", "ETHFI", "POLYX", "1INCH", "KSM", "VANRY", "MEW", "MEME", "STEER", "STG", 
                "1MBABYDOGE"
            ):
                return 50
            return 20  # Default fallback for minor binance futures is 20x

        
        # General fallbacks for other exchanges (Bybit, OKX, etc.)
        if sym_clean == "BTC":
            return 150
        if sym_clean == "ETH":
            return 125
        return 20

    def resolve_leverage(
        self,
        exchange_id: str,
        symbol: str,
        market_type: str,
        settings: Dict[str, Any],
        global_settings: Dict[str, Any],
    ) -> int:
        if market_type != "futures":
            return 1
            
        # 1. Direct manual leverage override in pair settings
        if "leverage" in settings and settings["leverage"] is not None:
            try:
                val = int(settings["leverage"])
                max_leverage = self.get_max_leverage(exchange_id, symbol, market_type)
                return max(1, min(val, max_leverage))
            except (ValueError, TypeError):
                pass
                
        max_leverage = self.get_max_leverage(exchange_id, symbol, market_type)

        # 2. Leverage mode. If the user did not explicitly choose a leverage
        # mode/value, default to the exchange maximum for that pair.
        mode = settings.get("leverage_mode") or global_settings.get("leverage_mode") or "max"
        global_leverage = int(global_settings.get("leverage", max_leverage))

        if mode == "global":
            return max(1, min(global_leverage, max_leverage))
        
        if mode == "max":
            return max_leverage
        elif mode == "pct_max":
            pct = float(settings.get("leverage_val", 50))
            resolved = int(max_leverage * (pct / 100.0))
            return max(1, min(resolved, max_leverage))
        elif mode == "custom":
            val = int(settings.get("leverage_val", global_leverage))
            return max(1, min(val, max_leverage))
            
        return max_leverage

    def fetch_funding_rate(self, exchange_id: str, symbol: str) -> float:
        """Fetch the current funding rate of a futures symbol."""
        ex = self._exchanges.get(exchange_id.lower())
        if ex is None:
            try:
                ex = self._get_public_exchange(exchange_id, "futures")
            except Exception:
                return 0.0

        try:
            if ex.has.get("fetchFundingRate"):
                ccxt_symbol = _normalize_symbol(symbol, "futures")
                res = self._execute_with_rate_limit(ex.fetch_funding_rate, ccxt_symbol)
                rate = res.get("fundingRate") or res.get("info", {}).get("fundingRate")
                if rate is not None:
                    return float(rate)
        except Exception:
            pass
        return 0.0

    # ── Internal ──────────────────────────────────────────────────────────────

    def clear_caches(self) -> None:
        """Clear all public exchange instances, markets and ticker caches to release memory."""
        self._last_ticker.clear()
        self._market_cache.clear()
        if hasattr(self, "_public_exchanges"):
            for ex in list(self._public_exchanges.values()):
                try:
                    ex.close()
                except Exception:
                    pass
            self._public_exchanges.clear()

    def clear_ticker_cache(self) -> None:
        """Clear only short-lived price cache; keep market and OHLCV fetch state warm."""
        self._last_ticker.clear()

    def _get_auth_exchange(self, exchange_id: str) -> ccxt.Exchange:
        ex_id_lower = exchange_id.lower()
        ex = self._exchanges.get(ex_id_lower)
        if ex is not None:
            return ex
        # Try prefix matching for conn_key (e.g. "binance:default:paper:futures")
        for k, v in self._exchanges.items():
            if k.startswith(f"{ex_id_lower}:") and v is not None:
                return v
        raise RuntimeError(
            f"Not connected to {exchange_id}. Add API keys in Settings."
        )
