"""
Redis async client with in-memory fallback.
If REDIS_URL is not set, all cache ops use a simple dict (no install required).
"""
import asyncio
import json
import time
from typing import Any, Optional

from app.config import settings


class _MemoryCache:
    """Thread-safe in-memory fallback that mimics basic Redis get/set/publish."""

    def __init__(self) -> None:
        self._store: dict[str, tuple[Any, float]] = {}   # key → (value, expire_at)
        self._subscribers: dict[str, list[asyncio.Queue]] = {}
        self._lock = asyncio.Lock()

    async def set(self, key: str, value: Any, ex: Optional[int] = None) -> None:
        expire_at = time.time() + ex if ex else float("inf")
        async with self._lock:
            self._store[key] = (value, expire_at)

    async def get(self, key: str) -> Optional[str]:
        async with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            value, expire_at = entry
            if time.time() > expire_at:
                del self._store[key]
                return None
            return value

    async def delete(self, key: str) -> None:
        async with self._lock:
            self._store.pop(key, None)

    async def publish(self, channel: str, message: str) -> None:
        queues = self._subscribers.get(channel, [])
        for q in queues:
            await q.put(message)

    async def subscribe(self, channel: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        self._subscribers.setdefault(channel, []).append(q)
        return q

    async def hset(self, name: str, mapping: dict) -> None:
        async with self._lock:
            existing = self._store.get(name, ({}, float("inf")))[0]
            if not isinstance(existing, dict):
                existing = {}
            existing.update(mapping)
            self._store[name] = (existing, float("inf"))

    async def hgetall(self, name: str) -> dict:
        async with self._lock:
            entry = self._store.get(name)
            if entry is None:
                return {}
            value, expire_at = entry
            if time.time() > expire_at:
                return {}
            return value if isinstance(value, dict) else {}

    async def close(self) -> None:
        pass


# ── Module-level singleton ────────────────────────────────────────────────────
_cache: Optional[Any] = None   # redis.asyncio.Redis | _MemoryCache


async def get_cache() -> Any:
    """Return the cache singleton (Redis or in-memory)."""
    global _cache
    if _cache is not None:
        return _cache

    if settings.REDIS_URL:
        try:
            import redis.asyncio as aioredis  # type: ignore
            _cache = await aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
            )
            await _cache.ping()
            return _cache
        except Exception:
            pass  # Fall through to in-memory cache

    _cache = _MemoryCache()
    return _cache


# ── Helper functions ──────────────────────────────────────────────────────────

GLOBAL_PRICE_CACHE: dict[str, float] = {}
GLOBAL_PRICE_CACHE_TS: dict[str, float] = {}
GLOBAL_PRICE_CACHE_TTL = 10.0




async def cache_set(key: str, value: Any, ex: int = 60) -> None:
    c = await get_cache()
    raw = json.dumps(value) if not isinstance(value, str) else value
    await c.set(key, raw, ex=ex)


async def cache_get(key: str) -> Optional[Any]:
    c = await get_cache()
    raw = await c.get(key)
    if raw is None:
        return None
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return raw


async def cache_price(symbol: str, price: float) -> None:
    """Store live price in cache with 10-second TTL."""
    sym = symbol.upper().replace("/", "").replace(":", "")
    GLOBAL_PRICE_CACHE[sym] = float(price)
    GLOBAL_PRICE_CACHE_TS[sym] = time.time()
    await cache_set(f"price:{sym}", price, ex=10)


async def get_cached_price(symbol: str) -> Optional[float]:
    sym = symbol.upper().replace("/", "").replace(":", "")
    val = await cache_get(f"price:{sym}")
    if val is not None:
        GLOBAL_PRICE_CACHE[sym] = float(val)
        GLOBAL_PRICE_CACHE_TS[sym] = time.time()
        return float(val)
    cached = GLOBAL_PRICE_CACHE.get(sym)
    cached_ts = GLOBAL_PRICE_CACHE_TS.get(sym, 0.0)
    if cached is not None and time.time() - cached_ts <= GLOBAL_PRICE_CACHE_TTL:
        return cached
    GLOBAL_PRICE_CACHE.pop(sym, None)
    GLOBAL_PRICE_CACHE_TS.pop(sym, None)
    return None


def get_cached_price_sync(symbol: str) -> Optional[float]:
    """Retrieve price synchronously from memory cache."""
    sym = symbol.upper().replace("/", "").replace(":", "")
    cached = GLOBAL_PRICE_CACHE.get(sym)
    cached_ts = GLOBAL_PRICE_CACHE_TS.get(sym, 0.0)
    if cached is not None and time.time() - cached_ts <= GLOBAL_PRICE_CACHE_TTL:
        return cached
    GLOBAL_PRICE_CACHE.pop(sym, None)
    GLOBAL_PRICE_CACHE_TS.pop(sym, None)
    return None


GLOBAL_REALTIME_PRICE_CACHE: dict[tuple[str, str, str], float] = {}
GLOBAL_REALTIME_PRICE_CACHE_TS: dict[tuple[str, str, str], float] = {}
GLOBAL_REALTIME_PRICE_CACHE_TTL = 10.0


async def set_realtime_price(exchange: str, symbol: str, market_type: str, price: float) -> None:
    """Store live price in Redis cache and memory cache with 10-second TTL."""
    ex_key = exchange.lower()
    m_type = market_type.lower()
    sym = symbol.upper().replace("/", "").replace(":", "")
    key = (ex_key, m_type, sym)
    GLOBAL_REALTIME_PRICE_CACHE[key] = float(price)
    GLOBAL_REALTIME_PRICE_CACHE_TS[key] = time.time()
    await cache_set(f"realtime_price:{ex_key}:{m_type}:{sym}", price, ex=10)


async def get_realtime_price(exchange: str, symbol: str, market_type: str) -> Optional[float]:
    """Retrieve real-time price from Redis cache or memory fallback."""
    ex_key = exchange.lower()
    m_type = market_type.lower()
    sym = symbol.upper().replace("/", "").replace(":", "")
    key = (ex_key, m_type, sym)
    val = await cache_get(f"realtime_price:{ex_key}:{m_type}:{sym}")
    if val is not None:
        GLOBAL_REALTIME_PRICE_CACHE[key] = float(val)
        GLOBAL_REALTIME_PRICE_CACHE_TS[key] = time.time()
        return float(val)
    cached = GLOBAL_REALTIME_PRICE_CACHE.get(key)
    cached_ts = GLOBAL_REALTIME_PRICE_CACHE_TS.get(key, 0.0)
    if cached is not None and time.time() - cached_ts <= GLOBAL_REALTIME_PRICE_CACHE_TTL:
        return cached
    GLOBAL_REALTIME_PRICE_CACHE.pop(key, None)
    GLOBAL_REALTIME_PRICE_CACHE_TS.pop(key, None)
    return None


def get_realtime_price_sync(exchange: str, symbol: str, market_type: str) -> Optional[float]:
    """Retrieve real-time price synchronously from memory cache."""
    sym = symbol.upper().replace("/", "").replace(":", "")
    key = (exchange.lower(), market_type.lower(), sym)
    cached = GLOBAL_REALTIME_PRICE_CACHE.get(key)
    cached_ts = GLOBAL_REALTIME_PRICE_CACHE_TS.get(key, 0.0)
    if cached is not None and time.time() - cached_ts <= GLOBAL_REALTIME_PRICE_CACHE_TTL:
        return cached
    GLOBAL_REALTIME_PRICE_CACHE.pop(key, None)
    GLOBAL_REALTIME_PRICE_CACHE_TS.pop(key, None)
    return None


async def publish_ws_event(channel: str, data: dict) -> None:
    """Publish a JSON event to a pub/sub channel."""
    c = await get_cache()
    await c.publish(channel, json.dumps(data))
