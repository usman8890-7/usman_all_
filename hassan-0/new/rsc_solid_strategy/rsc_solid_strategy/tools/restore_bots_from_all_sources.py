"""
Restore bots from all available backup sources:
1. JSON dumps (/home/ubuntu/shared/data/vps_bots_dump.json, vps_trades_dump.json)
2. Trade strategy snapshots in Postgres
3. Legacy SQLite database (/home/ubuntu/app_before_symlink_20260625_122118/data/migrate_bots.db)
"""
import asyncio
import json
import os
import sqlite3
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text

POSTGRES_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://trading_admin:enterprise_password_change_me@postgres:5432/smc_trading"
)

async def scan_and_restore():
    engine = create_async_engine(POSTGRES_URL)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    restored_count = 0
    found_bots = {}

    # Source 1: PostgreSQL Trade strategy_snapshots
    print("--- Scanning Postgres Trade strategy snapshots ---")
    async with async_session() as session:
        res = await session.execute(text("SELECT bot_id, symbol, timeframe, mode, market_type, exchange, strategy_snapshot, user_id FROM trades WHERE strategy_snapshot IS NOT NULL"))
        rows = res.fetchall()
        for r in rows:
            bot_id, symbol, tf, mode, mt, ex, snap, u_id = r
            if not snap or not isinstance(snap, dict):
                try:
                    snap = json.loads(snap) if isinstance(snap, str) else {}
                except Exception:
                    snap = {}
            b_id = bot_id or snap.get("bot_id")
            if b_id:
                found_bots[int(b_id)] = {
                    "id": int(b_id),
                    "name": snap.get("bot_name") or f"Bot #{b_id}",
                    "exchange": ex or snap.get("exchange") or "binance",
                    "symbol": symbol or snap.get("symbol") or "BTCUSDT",
                    "timeframe": tf or snap.get("timeframe") or "1h",
                    "mode": mode or snap.get("mode") or "paper",
                    "market_type": mt or snap.get("market_type") or "spot",
                    "strategy_settings": snap.get("settings") or snap,
                    "user_id": u_id,
                    "active": False,
                    "source": "trade_snapshot"
                }

    # Source 2: JSON dumps in /app/data or /home/ubuntu/shared/data
    json_paths = [
        "/app/data/vps_bots_dump.json",
        "/home/ubuntu/shared/data/vps_bots_dump.json",
        "vps_bots_dump.json"
    ]
    for jp in json_paths:
        if os.path.exists(jp):
            print(f"--- Found JSON dump at {jp} ---")
            try:
                with open(jp, "r", encoding="utf-8") as f:
                    raw = json.load(f)
                    items = raw if isinstance(raw, list) else (raw.values() if isinstance(raw, dict) else [])
                    for item in items:
                        b_id = item.get("id") or item.get("bot_id")
                        if b_id:
                            found_bots[int(b_id)] = {
                                "id": int(b_id),
                                "name": item.get("name") or f"Bot #{b_id}",
                                "exchange": item.get("exchange") or "binance",
                                "symbol": item.get("symbol") or "BTCUSDT",
                                "timeframe": item.get("timeframe") or "1h",
                                "mode": item.get("mode") or "paper",
                                "market_type": item.get("market_type") or "spot",
                                "strategy_settings": item.get("strategy_settings") or item.get("settings") or {},
                                "user_id": item.get("user_id"),
                                "active": bool(item.get("active", False)),
                                "source": "json_dump"
                            }
            except Exception as e:
                print(f"Error reading {jp}: {e}")

    # Source 3: SQLite db
    sqlite_paths = [
        "/home/ubuntu/app_before_symlink_20260625_122118/data/migrate_bots.db",
        "/app/data/app.db",
        "/app/data/migrate_bots.db"
    ]
    for sp in sqlite_paths:
        if os.path.exists(sp):
            print(f"--- Found SQLite DB at {sp} ---")
            try:
                conn = sqlite3.connect(sp)
                cur = conn.cursor()
                cur.execute("SELECT id, name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id FROM bots")
                for row in cur.fetchall():
                    b_id, name, ex, sym, tf, mode, is_demo, active, mt, settings_str, u_id = row
                    try:
                        settings_dict = json.loads(settings_str) if settings_str else {}
                    except Exception:
                        settings_dict = {}
                    found_bots[int(b_id)] = {
                        "id": int(b_id),
                        "name": name,
                        "exchange": ex,
                        "symbol": sym,
                        "timeframe": tf,
                        "mode": mode,
                        "market_type": mt or "spot",
                        "strategy_settings": settings_dict,
                        "user_id": u_id,
                        "active": bool(active),
                        "source": "sqlite_db"
                    }
                conn.close()
            except Exception as e:
                print(f"Error reading {sp}: {e}")

    print(f"\nTotal unique bots discovered across all backups/snapshots: {len(found_bots)}")

    # Check which bots are missing from current Postgres DB and restore them
    async with async_session() as session:
        existing_res = await session.execute(text("SELECT id FROM bots"))
        existing_ids = set(r[0] for r in existing_res.fetchall())

        for b_id, bot_data in found_bots.items():
            if b_id in existing_ids:
                print(f"Bot #{b_id} ({bot_data['name']}) is ALREADY in Postgres.")
                continue

            print(f"Restoring Bot #{b_id} ({bot_data['name']} - {bot_data['symbol']} {bot_data['mode']} {bot_data['market_type']}) from source: {bot_data['source']}...")
            
            insert_stmt = text("""
                INSERT INTO bots (id, name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, created_at, user_id)
                VALUES (:id, :name, :exchange, :symbol, :timeframe, :mode, :is_demo, :active, :market_type, :strategy_settings, NOW(), :user_id)
            """)
            await session.execute(
                insert_stmt,
                {
                    "id": b_id,
                    "name": bot_data["name"],
                    "exchange": bot_data["exchange"],
                    "symbol": bot_data["symbol"],
                    "timeframe": bot_data["timeframe"],
                    "mode": bot_data["mode"],
                    "is_demo": bot_data["mode"] == "paper",
                    "active": False, # Restore stopped so it won't auto-execute trades unexpectedly
                    "market_type": bot_data["market_type"],
                    "strategy_settings": json.dumps(bot_data["strategy_settings"]),
                    "user_id": bot_data.get("user_id")
                }
            )
            restored_count += 1

        if restored_count > 0:
            await session.commit()
            print(f"\nSUCCESS: Restored {restored_count} bots into PostgreSQL database!")
        else:
            print("\nNo missing bots needed restoration. All backup bots are already present in PostgreSQL.")

    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(scan_and_restore())
