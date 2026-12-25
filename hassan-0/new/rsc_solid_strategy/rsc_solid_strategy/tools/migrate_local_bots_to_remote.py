import asyncio
import sqlite3
import json
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text

import os

# Database paths
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SQLITE_DB = os.path.join(SCRIPT_DIR, "dashboard", "backend", "smc_trading.db")
POSTGRES_URL = "postgresql+asyncpg://trading_admin:enterprise_password_change_me@127.0.0.1:5433/smc_trading"

async def migrate():
    print("Connecting to local SQLite...")
    conn = sqlite3.connect(SQLITE_DB)
    cursor = conn.cursor()
    
    # Fetch bots for user_id = 1
    cursor.execute("SELECT name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id FROM bots WHERE user_id = 1")
    sqlite_bots = cursor.fetchall()
    print(f"Found {len(sqlite_bots)} bots for user_id=1 in SQLite.")
    
    if not sqlite_bots:
        print("No bots to migrate.")
        conn.close()
        return

    print("Connecting to remote Postgres via SSH tunnel...")
    engine = create_async_engine(POSTGRES_URL)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session() as session:
        for b in sqlite_bots:
            name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id = b
            print(f"Migrating bot '{name}' ({symbol})...")
            
            # Check if bot already exists in Postgres
            check_q = await session.execute(
                text("SELECT id FROM bots WHERE name = :name AND user_id = :user_id"),
                {"name": name, "user_id": user_id}
            )
            existing_id = check_q.scalar()
            
            if existing_id:
                print(f" - Bot already exists with ID={existing_id} in Postgres. Skipping.")
                continue
                
            # Parse settings json
            try:
                settings_dict = json.loads(strategy_settings) if strategy_settings else {}
            except Exception:
                settings_dict = {}

            # Insert into Postgres
            insert_q = text("""
                INSERT INTO bots (name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, created_at, user_id)
                VALUES (:name, :exchange, :symbol, :timeframe, :mode, :is_demo, :active, :market_type, :strategy_settings, NOW(), :user_id)
                RETURNING id
            """)
            
            # Convert python boolean and values to JSON/DB compatible types
            # strategy_settings must be passed as JSON string or parsed JSON for sqlalchemy
            # In asyncpg/postgres, we can pass it as a JSON string and cast or pass as dict depending on dialect
            # Passing dict is safer for sqlalchemy JSON columns
            res = await session.execute(
                insert_q,
                {
                    "name": name,
                    "exchange": exchange,
                    "symbol": symbol,
                    "timeframe": timeframe,
                    "mode": mode,
                    "is_demo": bool(is_demo),
                    "active": bool(active),
                    "market_type": market_type,
                    "strategy_settings": json.dumps(settings_dict),
                    "user_id": user_id
                }
            )
            new_id = res.scalar()
            print(f" - Successfully inserted bot with ID={new_id} in Postgres!")
            
        await session.commit()
        print("Migration complete!")
        
    conn.close()
    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(migrate())
