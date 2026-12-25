import asyncio
import os
import sys
import json
from datetime import datetime

# Add paths to sys.path
sys.path.insert(0, "/app/dashboard/backend")
sys.path.insert(0, "/app")

from app.database.session import AsyncSessionLocal
from app.database.models import Trade, BotConfig
from sqlalchemy import select

async def main():
    print("Dumping trades from Postgres DB...")
    trades_data = []
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Trade).order_by(Trade.opened_at.asc()))
        trades = res.scalars().all()
        for t in trades:
            trades_data.append({
                "id": t.id,
                "bot_id": t.bot_id,
                "symbol": t.symbol,
                "timeframe": t.timeframe,
                "market_type": t.market_type,
                "mode": t.mode,
                "side": t.side,
                "direction": t.direction,
                "quantity": t.quantity,
                "leverage": t.leverage,
                "entry_price": t.entry_price,
                "stop_loss": t.stop_loss,
                "take_profit": t.take_profit,
                "exit_price": t.exit_price,
                "status": t.status,
                "exit_reason": t.exit_reason,
                "pnl": t.pnl,
                "net_pnl": t.net_pnl,
                "opened_at": t.opened_at.isoformat() if t.opened_at else None,
                "closed_at": t.closed_at.isoformat() if t.closed_at else None,
            })
            
    output_path = "/app/data/vps_trades_dump.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(trades_data, f, indent=2)
    print(f"Dumped {len(trades_data)} trades to {output_path}")

if __name__ == "__main__":
    asyncio.run(main())
