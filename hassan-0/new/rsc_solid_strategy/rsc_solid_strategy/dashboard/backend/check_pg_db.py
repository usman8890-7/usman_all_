import asyncio
from app.api.v1.dashboard import _build_bots
from app.database.models import User
from app.database.session import AsyncSessionLocal

async def main():
    async with AsyncSessionLocal() as db:
        user = User(id=1, email="hasnai3001@gmail.com", username="Hassan Ali", role="CEO")
        res = await _build_bots(db, current_mode="paper", current_market_type="futures", user=user)
        print("Bots list for u_1 in paper futures:", [r.model_dump() for r in res])

if __name__ == "__main__":
    asyncio.run(main())
