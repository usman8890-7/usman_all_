import uuid
import asyncio
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database.session import get_db
from app.database.models import User, OptimizationJob
from app.database.schemas import BacktestRequest, OptimizationJobCreate, OptimizationJobResponse
from app.api.v1.auth import get_current_user
from app.core.backtest_engine import BacktestEngine
from app.core.optimizer import OptimizationEngine, active_optimization_tasks
from app.app_state import exchange_manager

router = APIRouter(prefix="/optimize", tags=["Optimization"])

# Global engine singleton instantiated inside api context
from app.api.v1.backtest import backtest_engine
optimizer_engine = OptimizationEngine(backtest_engine)


def check_dataset_limits(timeframe: str, days: int, date_from: Optional[str] = None, date_to: Optional[str] = None):
    # Determine days from range if applicable
    if date_from and date_to:
        try:
            d_from = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
            d_to = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
            days = (d_to - d_from).days
        except Exception:
            pass

    limits = {
        "1m": 90,
        "5m": 365,
        "15m": 365 * 2,
        "1h": 365 * 5,
        "4h": 365 * 10
    }
    limit = limits.get(timeframe)
    if limit and days > limit:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset limit exceeded for timeframe '{timeframe}'. Maximum allowed: {limit} days, requested: {days} days."
        )


@router.post("", response_model=OptimizationJobResponse)
async def create_optimization_job(
    req: OptimizationJobCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Enforce timeframe dataset limits
    days_val = req.days or 45
    check_dataset_limits(req.timeframe, days_val, req.date_from, req.date_to)

    # Clean cache
    try:
        import gc
        exchange_manager.clear_ticker_cache()
        gc.collect()
    except Exception:
        pass

    job_id = str(uuid.uuid4())
    
    # 1. Persist the optimization job record as PENDING
    job = OptimizationJob(
        id=job_id,
        user_id=current_user.id,
        status="PENDING",
        progress=0.0,
        strategy_id=req.strategy_id,
        symbol=req.symbol,
        timeframe=req.timeframe,
        date_from=req.date_from,
        date_to=req.date_to,
        days=req.days,
        param_grid=req.param_grid,
        best_config={},
        best_metrics={},
        results_json=[],
        created_at=datetime.utcnow()
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    # 2. Construct base BacktestRequest
    base_backtest_req = BacktestRequest(
        symbol=req.symbol,
        strategy_id=req.strategy_id,
        strategy_ids=[req.strategy_id],
        timeframe=req.timeframe,
        date_from=req.date_from,
        date_to=req.date_to,
        days=days_val,
        account_size=req.account_size,
        market_type="futures",
        exchange="binance"
    )

    # 3. Schedule the background execution task
    async def _execute_job():
        # Retrieve db connection pool session inside async execution
        await optimizer_engine.run_optimization_job(
            job_id=job_id,
            user_id=current_user.id,
            req=base_backtest_req,
            param_grid=req.param_grid
        )

    # Run in asyncio background task (not FastAPI BackgroundTasks since we want full async execution in loop)
    asyncio.create_task(_execute_job())

    return OptimizationJobResponse(
        id=job.id,
        status=job.status,
        progress=job.progress,
        strategy_id=job.strategy_id,
        symbol=job.symbol,
        timeframe=job.timeframe,
        date_from=job.date_from,
        date_to=job.date_to,
        days=job.days,
        param_grid=job.param_grid or {},
        best_config=job.best_config or {},
        best_metrics=job.best_metrics or {},
        results_json=job.results_json or [],
        error_message=job.error_message,
        created_at=job.created_at.replace(tzinfo=timezone.utc).isoformat() if job.created_at else "",
        completed_at=job.completed_at.replace(tzinfo=timezone.utc).isoformat() if job.completed_at else None,
    )


@router.get("/job/{job_id}", response_model=OptimizationJobResponse)
async def get_optimization_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = await db.get(OptimizationJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Optimization job not found")
    if job.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this job")

    return OptimizationJobResponse(
        id=job.id,
        status=job.status,
        progress=job.progress,
        strategy_id=job.strategy_id,
        symbol=job.symbol,
        timeframe=job.timeframe,
        date_from=job.date_from,
        date_to=job.date_to,
        days=job.days,
        param_grid=job.param_grid or {},
        best_config=job.best_config or {},
        best_metrics=job.best_metrics or {},
        results_json=job.results_json or [],
        error_message=job.error_message,
        created_at=job.created_at.replace(tzinfo=timezone.utc).isoformat() if job.created_at else "",
        completed_at=job.completed_at.replace(tzinfo=timezone.utc).isoformat() if job.completed_at else None,
    )


@router.post("/job/{job_id}/abort", status_code=status.HTTP_200_OK)
async def abort_optimization_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = await db.get(OptimizationJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Optimization job not found")
    if job.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this job")

    # Cancel active task if running
    task = active_optimization_tasks.get(job_id)
    if task:
        task.cancel()
        logger.info(f"[Optimizer API] Cancel signal sent to active task {job_id}")
    else:
        # If not active in memory but marked RUNNING/PENDING, update directly in DB
        if job.status in ("PENDING", "RUNNING"):
            job.status = "ABORTED"
            job.completed_at = datetime.utcnow()
            await db.commit()

    return {"status": "abort_requested", "job_id": job_id}


@router.get("/history", response_model=List[OptimizationJobResponse])
async def get_optimization_history(
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(OptimizationJob).where(OptimizationJob.user_id == current_user.id).order_by(OptimizationJob.created_at.desc()).limit(limit)
    res = await db.execute(stmt)
    jobs = res.scalars().all()

    out = []
    for job in jobs:
        out.append(OptimizationJobResponse(
            id=job.id,
            status=job.status,
            progress=job.progress,
            strategy_id=job.strategy_id,
            symbol=job.symbol,
            timeframe=job.timeframe,
            date_from=job.date_from,
            date_to=job.date_to,
            days=job.days,
            param_grid=job.param_grid or {},
            best_config=job.best_config or {},
            best_metrics=job.best_metrics or {},
            results_json=job.results_json or [],
            error_message=job.error_message,
            created_at=job.created_at.replace(tzinfo=timezone.utc).isoformat() if job.created_at else "",
            completed_at=job.completed_at.replace(tzinfo=timezone.utc).isoformat() if job.completed_at else None,
        ))
    return out
