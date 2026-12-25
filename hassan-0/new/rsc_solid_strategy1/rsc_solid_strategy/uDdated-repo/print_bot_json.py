import sqlite3
import json
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SQLITE_DB = os.path.join(SCRIPT_DIR, "dashboard", "backend", "smc_trading.db")
conn = sqlite3.connect(SQLITE_DB)
cursor = conn.cursor()

# Fetch bots for user_id = 1
cursor.execute("SELECT name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id FROM bots WHERE user_id = 1")
rows = cursor.fetchall()

bots = []
for r in rows:
    bots.append({
        "name": r[0],
        "exchange": r[1],
        "symbol": r[2],
        "timeframe": r[3],
        "mode": r[4],
        "is_demo": bool(r[5]),
        "active": bool(r[6]),
        "market_type": r[7],
        "strategy_settings": json.loads(r[8]) if r[9] else {}
    })

print(json.dumps(bots))
conn.close()
