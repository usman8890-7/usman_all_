import asyncio
import os
import sys

sys.path.insert(0, "/app/dashboard/backend")
sys.path.insert(0, "/app")
# For local run
sys.path.insert(0, r"c:\Users\Hassan Ali\Desktop\rsc_solid_strategy")
sys.path.insert(0, r"c:\Users\Hassan Ali\Desktop\rsc_solid_strategy\dashboard\backend")

from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

DATABASE_URL = "postgresql+asyncpg://trading_admin:enterprise_password_change_me@postgres:5432/smc_trading"

async def check_matching():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    try:
        from app.database.models import Trade, BotConfig
        from strategy.registry import get_strategy
        
        async with async_session() as session:
            # Fetch all OPEN trades
            res = await session.execute(select(Trade).where(Trade.status == "OPEN"))
            open_trades = res.scalars().all()
            
            print("="*80)
            print(" ACTIVE TRADES vs STRATEGY LOGIC AUDIT ".center(80, "="))
            print("="*80)
            
            if not open_trades:
                print("No active open trades found in the live database.")
                return

            print(f"Found {len(open_trades)} active open trades on the VPS. Auditing logic...")
            print("-"*90)
            print(f"{'ID':<4} | {'Symbol':<12} | {'Direction':<6} | {'Live Entry':<10} | {'Live SL':<10} | {'Live TP':<10} | {'Expected SL':<10} | {'Expected TP':<10} | {'Math Match?'}")
            print("-"*90)
            
            for t in open_trades:
                # Load bot config to see settings
                bot_res = await session.execute(select(BotConfig).where(BotConfig.id == t.bot_id))
                bot = bot_res.scalar_one_or_none()
                
                if not bot:
                    print(f"{t.id:<4} | {t.symbol:<12} | Bot config not found!")
                    continue
                
                settings = bot.strategy_settings or {}
                reward_ratio = float(settings.get("reward_ratio", t.risk_reward_ratio or 3.3))
                
                # Retrieve expected math based on direction
                is_long = t.direction == "LONG"
                entry = float(t.entry_price)
                sl = float(t.stop_loss)
                tp = float(t.take_profit)
                
                # Mathematical verification of risk/reward relation:
                # For long: TP = Entry + (Entry - SL) * reward_ratio
                # For short: TP = Entry - (SL - Entry) * reward_ratio
                risk_dist = abs(entry - sl)
                
                if is_long:
                    expected_tp = entry + (risk_dist * reward_ratio)
                else:
                    expected_tp = entry - (risk_dist * reward_ratio)
                
                # Check discrepancy
                tp_diff = abs(tp - expected_tp)
                # Allowing tiny floating point precision differences
                is_matched = tp_diff < 1e-4
                
                match_str = "✅ YES (100% Match)" if is_matched else f"❌ NO (Diff: {tp_diff:.6f})"
                
                print(f"{t.id:<4} | {t.symbol:<12} | {t.direction:<6} | {entry:<10.5f} | {sl:<10.5f} | {tp:<10.5f} | {sl:<10.5f} | {expected_tp:<10.5f} | {match_str}")
            
            print("="*80)
            
    except Exception as e:
        print(f"Error during validation: {e}")
    finally:
        await engine.dispose()

if __name__ == "__main__":
    asyncio.run(check_matching())
