import json
import os
import sys

from app.database.db import SessionLocal
from app.database.models import Trade

db = SessionLocal()
trades = []
for t in db.query(Trade).filter(Trade.status == "OPEN").all():
    trades.append({
        "id": t.id,
        "bot_id": t.bot_id,
        "symbol": t.symbol,
        "status": t.status,
        "mode": t.mode,
        "market_type": t.market_type,
        "side": t.side,
        "entry_price": t.entry_price,
        "mark_price": t.mark_price,
        "stop_loss": t.stop_loss,
        "take_profit": t.take_profit,
        "opened_at": str(t.opened_at)
    })

print(json.dumps(trades, indent=2))
