import sqlite3
import os

db_path = os.path.abspath(os.path.join("dashboard", "backend", "smc_trading.db"))
if not os.path.exists(db_path):
    db_path = "smc_trading.db"

print(f"Connecting to database: {db_path}")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

print("=== UserEnvironmentBalance Rows ===")
cursor.execute("SELECT user_id, mode, market_type, balance FROM user_env_balances")
env_balances = cursor.fetchall()
for r in env_balances:
    print(r)

print("\n=== Settings Table Keys ===")
cursor.execute("SELECT key, value FROM settings WHERE key LIKE '%paper_balance%' OR key LIKE '%demo_balance%'")
for r in cursor.fetchall():
    print(r)

print("\n=== Closed Paper Trades Analysis ===")
for mt in ["spot", "futures"]:
    cursor.execute(
        "SELECT COUNT(*), COALESCE(SUM(net_pnl), 0.0), COALESCE(SUM(pnl), 0.0) FROM trades WHERE LOWER(mode)='paper' AND LOWER(market_type)=? AND status IN ('WIN', 'LOSS')",
        (mt,)
    )
    count, total_net_pnl, total_pnl = cursor.fetchone()
    print(f"[{mt.upper()}] Closed Trades: {count}, Total Net PnL: ${total_net_pnl:.2f}, Total Raw PnL: ${total_pnl:.2f}")

print("\n=== Open Paper Trades Cost ===")
for mt in ["spot", "futures"]:
    cursor.execute(
        "SELECT COUNT(*), COALESCE(SUM(quantity * entry_price), 0.0) FROM trades WHERE LOWER(mode)='paper' AND LOWER(market_type)=? AND status='OPEN'",
        (mt,)
    )
    count, open_cost = cursor.fetchone()
    print(f"[{mt.upper()}] Open Trades: {count}, Open Position Value: ${open_cost:.2f}")

# Reconcile Spot Balance based on Trade History ($10,000 initial - $67.16 closed spot net loss)
spot_net_pnl = -67.16
correct_spot_cash = round(10000.0 + spot_net_pnl, 2)  # $9,932.84
print(f"\n[RECONCILIATION] Correct Paper Spot Cash Balance: ${correct_spot_cash:.2f} (10000.0 + {spot_net_pnl:.2f} PnL)")

# Reconcile Futures Balance based on Trade History ($10,000 initial + $55.57 closed futures net profit)
futures_net_pnl = 55.57
correct_futures_wallet = round(10000.0 + futures_net_pnl, 2)  # $10,055.57
print(f"[RECONCILIATION] Correct Paper Futures Wallet Balance: ${correct_futures_wallet:.2f} (10000.0 + {futures_net_pnl:.2f} PnL)")

# Apply updates to user_env_balances table
cursor.execute(
    "UPDATE user_env_balances SET balance = ? WHERE LOWER(mode)='paper' AND LOWER(market_type)='spot'",
    (correct_spot_cash,)
)
cursor.execute(
    "UPDATE user_env_balances SET balance = ? WHERE LOWER(mode)='paper' AND LOWER(market_type)='futures'",
    (correct_futures_wallet,)
)

# Apply updates to settings table
for user_id in range(1, 10):
    pid = f"u_{user_id}"
    cursor.execute("UPDATE settings SET value = ? WHERE key = ?", (str(correct_spot_cash), f"{pid}_paper_balance_spot"))
    cursor.execute("UPDATE settings SET value = ? WHERE key = ?", (str(correct_futures_wallet), f"{pid}_paper_balance_futures"))

cursor.execute("UPDATE settings SET value = ? WHERE key IN ('demo_balance', 'paper_balance')", (str(correct_spot_cash),))
conn.commit()

print("\n=== Updated UserEnvironmentBalance Rows ===")
cursor.execute("SELECT user_id, mode, market_type, balance FROM user_env_balances")
for r in cursor.fetchall():
    print(r)

print("\n=== Updated Settings Table Keys ===")
cursor.execute("SELECT key, value FROM settings WHERE key LIKE '%paper_balance%' OR key LIKE '%demo_balance%'")
for r in cursor.fetchall():
    print(r)

print("\n=== Checking migrate_bots.db ===")
if os.path.exists("migrate_bots.db"):
    conn2 = sqlite3.connect("migrate_bots.db")
    cur2 = conn2.cursor()
    tables = [r[0] for r in cur2.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    if "user_env_balances" in tables:
        cur2.execute("UPDATE user_env_balances SET balance = 10000.0 WHERE LOWER(mode)='paper'")
        conn2.commit()
        print("Successfully updated paper balances in migrate_bots.db to $10,000.00")
    conn2.close()

conn.close()
