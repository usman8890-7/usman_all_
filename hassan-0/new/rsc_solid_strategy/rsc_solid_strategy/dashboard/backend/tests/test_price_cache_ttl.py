import time

import pytest

from app.database import redis_client


@pytest.mark.anyio
async def test_realtime_memory_price_expires_after_ttl():
    key = ("binance", "futures", "XMRUSDT")
    redis_client.GLOBAL_REALTIME_PRICE_CACHE[key] = 118.70
    redis_client.GLOBAL_REALTIME_PRICE_CACHE_TS[key] = time.time() - (
        redis_client.GLOBAL_REALTIME_PRICE_CACHE_TTL + 1.0
    )

    assert await redis_client.get_realtime_price("binance", "XMRUSDT", "futures") is None
    assert key not in redis_client.GLOBAL_REALTIME_PRICE_CACHE


@pytest.mark.anyio
async def test_realtime_memory_price_is_used_while_fresh():
    key = ("binance", "futures", "ARKUSDT")
    redis_client.GLOBAL_REALTIME_PRICE_CACHE[key] = 0.1095
    redis_client.GLOBAL_REALTIME_PRICE_CACHE_TS[key] = time.time()

    assert await redis_client.get_realtime_price("binance", "ARKUSDT", "futures") == 0.1095


def test_sync_memory_price_expires_after_ttl():
    redis_client.GLOBAL_PRICE_CACHE["SUSHIUSDT"] = 0.1598
    redis_client.GLOBAL_PRICE_CACHE_TS["SUSHIUSDT"] = time.time() - (
        redis_client.GLOBAL_PRICE_CACHE_TTL + 1.0
    )

    assert redis_client.get_cached_price_sync("SUSHIUSDT") is None
    assert "SUSHIUSDT" not in redis_client.GLOBAL_PRICE_CACHE
