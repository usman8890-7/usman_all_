# tests/test_rate_limit.py
import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app

@pytest.mark.asyncio
async def test_rate_limit_enforces_5_requests_per_minute():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        # make 5 allowed requests to a simple endpoint (health)
        for _ in range(5):
            resp = await client.get("/health")
            assert resp.status_code == 200
        # 6th request should be rate limited
        resp = await client.get("/health")
        assert resp.status_code == 429
        # ensure response contains appropriate message
        json_data = resp.json()
        assert "error" in json_data
        # optional: wait for a minute to reset (skip in test)
        # cleanup: none
