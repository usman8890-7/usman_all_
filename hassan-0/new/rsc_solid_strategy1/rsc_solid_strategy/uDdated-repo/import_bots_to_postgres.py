import asyncio
import sqlite3
import json
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text

SQLITE_DB = "/app/data/migrate_bots.db"
# Inside container, postgres host is 'postgres'
POSTGRES_URL = "postgresql+asyncpg://trading_admin:enterprise_password_change_me@postgres:5432/smc_trading"

async def migrate():
    print("Connecting to SQLite inside container...")
    try:
        conn = sqlite3.connect(SQLITE_DB)
        cursor = conn.cursor()
        cursor.execute("SELECT name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id FROM bots")
        sqlite_bots = cursor.fetchall()
        print(f"Found {len(sqlite_bots)} bots in SQLite.")
    except Exception as e:
        print(f"Error reading SQLite: {e}")
        return

    if not sqlite_bots:
        print("No bots found to migrate.")
        conn.close()
        return

    print("Connecting to Postgres...")
    engine = create_async_engine(POSTGRES_URL)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session() as session:
        for b in sqlite_bots:
            name, exchange, symbol, timeframe, mode, is_demo, active, market_type, strategy_settings, user_id = b
            print(f"Migrating bot '{name}' ({symbol}) for user_id={user_id}...")
            
            # Check if bot already exists in Postgres
            check_q = await session.execute(
                text("SELECT id FROM bots WHERE name = :name AND user_id = :user_id"),
                {"name": name, "user_id": user_id}
            )
            existing_id = check_q.scalar()
            
            if existing_id:
                print(f" - Bot already exists with ID={existing_id} in Postgres. Skipping.")
                continue
                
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
