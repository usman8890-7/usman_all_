import sqlite3
import os

print("=== Searching All Databases for Trades ===")
for root, dirs, files in os.walk("."):
    if ".venv" in root or "node_modules" in root or ".git" in root:
        continue
    for f in files:
        if f.endswith(".db") or f.endswith(".sqlite") or f.endswith(".sql"):
            db_path = os.path.join(root, f)
            try:
                conn = sqlite3.connect(db_path)
                cur = conn.cursor()
                tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
                if "trades" in tables:
                    cur.execute("SELECT COUNT(*), COALESCE(SUM(net_pnl), 0.0) FROM trades")
                    res = cur.fetchone()
                    print(f"DB: {db_path} -> Total Trades: {res[0]}, Total Net PnL: ${res[1]:.2f}")
                    cur.execute("SELECT id, user_id, mode, market_type, symbol, status, net_pnl FROM trades")
                    for row in cur.fetchall():
                        print("  Trade:", row)
                conn.close()
            except Exception as e:
                pass
