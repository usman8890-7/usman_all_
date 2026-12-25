import asyncio
from sqlalchemy import select
from app.database.session import AsyncSessionLocal
from app.database.models import User, BackgroundJob
from app.database.schemas import BacktestRequest
from app.core.backtest_engine import BacktestEngine, run_background_backtest_job
from app.app_state import exchange_manager

async def main():
    print("Initializing engine...")
    engine = BacktestEngine(exchange_manager)
    
    # 1. Get first user from database or use None
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(User).limit(1))
        user = res.scalar()
        user_id = user.id if user else None
        print(f"Using user_id: {user_id}")
    
    # 2. Construct BacktestRequest
    # We will test ARUSDT with 4h timeframe, mean_reversion strategy (or smc_multi_confirmation), from 2024-01-01 to 2026-06-14.
    req = BacktestRequest(
        symbol="ARUSDT",
        strategy_id="mean_reversion",
        strategy_ids=["mean_reversion"],
        timeframe="4h",
        date_from="2024-01-01",
        date_to="2026-06-14",
        days=906,
        account_size=100.0,
        risk_pct=1.0,
        direction="both",
        reward_ratio=3.3,
        allocation_mode="per_coin",
        compounding_enabled=False,
        compounding_frequency="monthly",
        compounding_reinvest_pct=50.0,
        compounding_custom_days=15,
        compounding_cap=None,
        allocated_size=100.0,
        max_trades_per_day=0,
        max_concurrent=999,
        fixed_trade_size=None,
        allow_market_catchup=True,
        market_type="futures",
        exchange="binance",
        maker_fee=0.001,
        taker_fee=0.001,
        htf_bias_enabled=True,
        htf_bias_timeframe="1h",
        sequential_trades_only=False,
        direction_lock=False,
        allow_pyramiding=False,
        min_conditions=3,
    )
    
    job_id = "test_vps_job_runner"
    
    # Delete job if it already exists to avoid primary key constraints
    async with AsyncSessionLocal() as db:
        existing = await db.get(BackgroundJob, job_id)
        if existing:
            await db.delete(existing)
            await db.commit()
            print(f"Cleared existing job {job_id}")
            
    # Create the job in the database
    async with AsyncSessionLocal() as db:
        job = BackgroundJob(
            id=job_id,
            user_id=user_id,
            lane="futures",
            type="backtest_multi",
            status="PENDING",
            progress=0.0,
            config_json=req.model_dump(),
            events_json=[],
        )
        db.add(job)
        await db.commit()
        print("Created background job entry in DB")
        
    print("Running background job...")
    await run_background_backtest_job(
        job_id=job_id,
        symbols=["ARUSDT"],
        base_req=req,
        user_id=user_id,
        engine=engine
    )
    print("Background job execution finished!")

if __name__ == "__main__":
    asyncio.run(main())
