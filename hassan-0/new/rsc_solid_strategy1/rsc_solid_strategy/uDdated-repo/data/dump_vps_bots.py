import asyncio
import os
import sys
import json

# Add paths to sys.path
sys.path.insert(0, "/app/dashboard/backend")
sys.path.insert(0, "/app")

from app.database.session import AsyncSessionLocal
from app.database.models import BotConfig
from sqlalchemy import select

async def main():
    print("Dumping bots from Postgres DB...")
    bots_data = []
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(BotConfig))
        bots = res.scalars().all()
        for b in bots:
            bots_data.append({
                "id": b.id,
                "name": b.name,
                "exchange": b.exchange,
                "symbol": b.symbol,
                "timeframe": b.timeframe,
                "mode": b.mode,
                "is_demo": b.is_demo,
                "active": b.active,
                "market_type": b.market_type,
                "strategy_settings": b.strategy_settings,
                "created_at": b.created_at.isoformat() if b.created_at else None,
            })
            
    output_path = "/app/data/vps_bots_dump.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(bots_data, f, indent=2)
    print(f"Dumped {len(bots_data)} bots to {output_path}")

if __name__ == "__main__":
    asyncio.run(main())
