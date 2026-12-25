import sqlite3
import os

db_path = os.path.abspath(os.path.join("dashboard", "backend", "smc_trading.db"))
if not os.path.exists(db_path):
    db_path = "smc_trading.db"

print(f"Cleaning corrupt balances in database: {db_path}")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Reset testnet, paper, and live balances to healthy $10,000.00 for all users
cursor.execute("UPDATE user_env_balances SET balance = 10000.0 WHERE balance < 0 OR balance > 100000.0")

conn.commit()

print("\n=== Cleaned UserEnvironmentBalance Rows ===")
cursor.execute("SELECT user_id, mode, market_type, balance FROM user_env_balances")
for r in cursor.fetchall():
    print(r)

conn.close()
