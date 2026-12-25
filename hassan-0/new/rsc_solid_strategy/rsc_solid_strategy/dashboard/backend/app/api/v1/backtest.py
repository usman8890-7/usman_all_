"""
Backtest API — Multi-user safe, non-blocking, concurrent-limited.
─────────────────────────────────────────────────────────────────
Key changes vs old version:
  • Dedicated ThreadPoolExecutor (max 4 workers) — event loop NEVER blocked
  • asyncio.Semaphore(3) — max 3 concurrent backtests; 4th gets 429 instantly (no hang/crash)
  • Smart candle cache (candle_cache.py) — no force-fresh downloads
  • All results remain 100% accurate (same strategy, same data slice)
  • SSE streaming endpoint unchanged — still real-time per-coin progress
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.app_state import exchange_manager
from app.core.backtest_engine import BacktestEngine, normalize_trade_duration_fields
from app.core.monte_carlo import run_monte_carlo
from app.core.auth import get_current_user, get_current_user_optional, resolve_effective_user, require_permission
from app.database.models import BacktestRun, User
from app.database.schemas import (
    BacktestRequest,
    BacktestResponse,
    MultiBacktestRequest,
    MultiBacktestResponse,
)
from app.database.session import get_db, AsyncSessionLocal

logger = logging.getLogger(__name__)

router = APIRouter()
backtest_engine = BacktestEngine(exchange_manager)

# ── Concurrency control ───────────────────────────────────────────────────────
# Dedicated thread pool — backtest CPU work runs here, never on the event loop thread
def _env_int(name: str, default: int, minimum: int = 1, maximum: int = 128) -> int:
    try:
        return max(minimum, min(int(os.getenv(name, str(default))), maximum))
    except Exception:
        return default


def _safe_cpu_workers(default_cap: int = 8) -> int:
    # Keep CPU headroom for FastAPI, Next.js proxy, SQLite, and page navigation.
    return max(2, min(default_cap, max(1, _cpu_count - 2)))


_cpu_count = os.cpu_count() or 4
_default_pool_workers = _safe_cpu_workers(8)
_POOL_WORKERS = _env_int("RSC_BACKTEST_POOL_WORKERS", _default_pool_workers, 1, 128)
_backtest_pool = ThreadPoolExecutor(max_workers=_POOL_WORKERS, thread_name_prefix="backtest")

# Limit ProcessPoolExecutor; default keeps the API responsive during backtests.
from concurrent.futures import ProcessPoolExecutor

_backtest_process_pool = None

def _get_process_pool():
    global _backtest_process_pool
    if _backtest_process_pool is None:
        import multiprocessing
        _default_process_workers = _safe_cpu_workers(8)
        _PROCESS_WORKERS = _env_int("RSC_BACKTEST_MAX_WORKERS", _default_process_workers, 1, 128)
        # Use 'spawn' start method to prevent deadlocks/hangs on Unix systems (due to multi-threading in FastAPI parent process)
        ctx = multiprocessing.get_context('spawn')
        _backtest_process_pool = ProcessPoolExecutor(max_workers=_PROCESS_WORKERS, mp_context=ctx)
    return _backtest_process_pool


# Semaphore: default to one heavy multi-coin backtest so dashboard APIs do not hang.
_MAX_CONCURRENT = _env_int("RSC_BACKTEST_MAX_CONCURRENT_JOBS", 1, 1, 10)
_backtest_semaphore = asyncio.Semaphore(_MAX_CONCURRENT)


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _job_is_stale(job, max_age_minutes: int = 20) -> bool:
    """A RUNNING/PENDING DB job with no in-process task is stale after server restart/deploy."""
    updated_at = getattr(job, "updated_at", None) or getattr(job, "created_at", None)
    if not updated_at:
        return True
    if updated_at.tzinfo is not None:
        updated_at = updated_at.astimezone(timezone.utc).replace(tzinfo=None)
    return _utcnow_naive() - updated_at > timedelta(minutes=max_age_minutes)


async def _run_in_pool(fn, *args, **kwargs):
    """Run a blocking function in the dedicated backtest thread pool."""
    import functools
    loop = asyncio.get_event_loop()
    if kwargs:
        p_fn = functools.partial(fn, *args, **kwargs)
        return await loop.run_in_executor(_backtest_pool, p_fn)
    return await loop.run_in_executor(_backtest_pool, fn, *args)


async def _run_in_process_pool(fn, *args):
    """Run a CPU-bound function in the dedicated process pool (70% CPU limit)."""
    from concurrent.futures.process import BrokenProcessPool
    loop = asyncio.get_event_loop()
    pool = _get_process_pool()
    try:
        return await loop.run_in_executor(pool, fn, *args)
    except (BrokenProcessPool, RuntimeError) as e:
        err_str = str(e).lower()
        if isinstance(e, BrokenProcessPool) or "broken" in err_str or "terminated abruptly" in err_str or "abruptly" in err_str:
            logger.warning(
                f"[ProcessPool] Process pool worker crashed or terminated abruptly: {e}. "
                "Shutting down and recreating process pool..."
            )
            global _backtest_process_pool
            if _backtest_process_pool is not None:
                try:
                    _backtest_process_pool.shutdown(wait=False)
                except Exception:
                    pass
                _backtest_process_pool = None
            
            # Recreate pool
            new_pool = _get_process_pool()
            try:
                logger.info("[ProcessPool] Retrying task execution in the fresh process pool...")
                return await loop.run_in_executor(new_pool, fn, *args)
            except Exception as retry_err:
                logger.error(f"[ProcessPool] Retry failed: {retry_err}. Falling back to thread pool to prevent failure.")
                return await _run_in_pool(fn, *args)
        else:
            raise


def run_backtest_calc_process(req_dict: dict) -> dict:
    """
    Pickle-safe CPU-bound task function running inside the ProcessPoolExecutor worker.
    Initializes a local BacktestEngine and runs the strategy simulation loop offline
    (loading data from the fast .pkl cache files synced beforehand in the main process).
    """
    from app.database.schemas import BacktestRequest
    from app.core.backtest_engine import BacktestEngine, load_cached_backtest_result, save_cached_backtest_result
    from app.app_state import exchange_manager
    import logging

    logging.getLogger("app.core.backtest_engine").setLevel(logging.WARNING)
    logging.getLogger("backtest.engine").setLevel(logging.WARNING)

    try:
        offline = req_dict.pop("offline", False)
        req = BacktestRequest.model_validate(req_dict)
        if offline:
            cached = load_cached_backtest_result(req)
            if cached is not None:
                return cached
        engine = BacktestEngine(exchange_manager)
        result_obj = engine.run(req, offline=offline)
        result = result_obj.model_dump(mode="json")
        if offline:
            save_cached_backtest_result(req, result)
        return result
    except Exception as e:
        return {"error": str(e)}


async def _acquire_or_busy():
    """Try to acquire semaphore without waiting. Raise 429 if all slots taken."""
    if _backtest_semaphore._value <= 0:
        raise HTTPException(
            status_code=429,
            detail=(
                f"Server busy: {_MAX_CONCURRENT} backtests already running. "
                "Please wait a moment and try again."
            ),
        )
    await _backtest_semaphore.acquire()


def check_dataset_limits(timeframe: str, days: int, date_from: Optional[str] = None, date_to: Optional[str] = None):
    if date_from and date_to:
        try:
            from datetime import datetime
            d_from = datetime.fromisoformat(date_from.replace("Z", "+00:00"))
            d_to = datetime.fromisoformat(date_to.replace("Z", "+00:00"))
            days = (d_to - d_from).days
        except Exception:
            pass

    limits = {
        "1m": 365,
        "5m": 365 * 3,
        "15m": 365 * 5,
        "1h": 365 * 10,
        "4h": 365 * 15
    }
    limit = limits.get(timeframe)
    if limit and days > limit:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset limit exceeded for timeframe '{timeframe}'. Maximum allowed: {limit} days, requested: {days} days."
        )


# ── Single backtest ───────────────────────────────────────────────────────────

@router.post("/backtest", response_model=BacktestResponse)
async def run_backtest(
    req: BacktestRequest,
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """
    Run a full backtesting simulation.
    Non-blocking: runs in dedicated thread pool.
    Concurrent-safe: max 3 simultaneous; 4th gets 429.
    """
    check_dataset_limits(req.timeframe, req.days, req.date_from, req.date_to)
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    async with AsyncSessionLocal() as db:
        perms = await get_role_permissions(current_user.role, db)
        required_perm = "can_spot_backtest" if req.market_type == "spot" else "can_run_backtest"
        if not perms.get(required_perm, False):
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Required permission: '{required_perm}' for role '{current_user.role}'."
            )

    # Wipe previous backtest cache from RAM/ExchangeManager immediately
    try:
        import gc
        exchange_manager.clear_ticker_cache()
        gc.collect()
    except Exception as e:
        logger.warning(f"[Backtest] Failed to clear exchange manager caches: {e}")

    await _acquire_or_busy()
    try:
        result = await _run_in_pool(backtest_engine.run, req)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("[Backtest] run failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Backtest failed: {e}")
    finally:
        _backtest_semaphore.release()

    # Resolve effective user so admin actions are saved under the impersonated user
    async with AsyncSessionLocal() as db:
        effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

        # Persist to DB (async — doesn't block response)
        try:
            run = BacktestRun(
                symbol=result.symbol, timeframe=result.timeframe,
                direction=result.direction,
                market_type=req.market_type,
                date_from=result.date_from,
                date_to=result.date_to, account_size=result.account_size,
                risk_pct=result.risk_pct,
                maker_fee=req.maker_fee, taker_fee=req.taker_fee,
                total_trades=result.total_trades, winning_trades=result.winning_trades,
                losing_trades=result.losing_trades, long_trades=result.long_trades,
                short_trades=result.short_trades, win_rate=result.win_rate,
                profit_factor=result.profit_factor, total_rr_win=result.total_rr_win,
                total_rr_loss=result.total_rr_loss, net_pnl_rr=result.net_pnl_rr,
                gross_pnl_usd=result.gross_pnl_usd, total_fees_usd=result.total_fees_usd,
                net_pnl_usd=result.net_pnl_usd, largest_win_usd=result.largest_win_usd,
                largest_loss_usd=result.largest_loss_usd,
                trades_json=[t.model_dump() for t in result.trades],
                daily_breakdown_json=[d.model_dump() for d in result.daily_breakdown],
                config_json=req.model_dump(),
                created_at=datetime.utcnow(),
                user_id=effective_user.id if effective_user else None,
                sharpe_ratio=result.sharpe_ratio,
                sortino_ratio=result.sortino_ratio,
            )
            db.add(run)
            await db.commit()
            await db.refresh(run)
            result.run_id = run.id
        except Exception as e:
            logger.warning("[Backtest] DB persist failed (result still returned): %s", e)

    return result


# ── Multi backtest (blocking combined) ───────────────────────────────────────

@router.post("/backtest/multi", response_model=MultiBacktestResponse)
async def run_multi_backtest(
    req: MultiBacktestRequest,
    current_user: User = Depends(get_current_user),
):
    """Run backtest on multiple coins — per-pair parallel + combined summary."""
    check_dataset_limits(req.timeframe, req.days, req.date_from, req.date_to)
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    async with AsyncSessionLocal() as db:
        perms = await get_role_permissions(current_user.role, db)
        required_perm = "can_spot_backtest" if req.market_type == "spot" else "can_run_backtest"
        if not perms.get(required_perm, False):
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Required permission: '{required_perm}' for role '{current_user.role}'."
            )

    # Wipe previous backtest cache from RAM/ExchangeManager immediately
    try:
        import gc
        exchange_manager.clear_ticker_cache()
        gc.collect()
    except Exception as e:
        logger.warning(f"[Backtest/Multi] Failed to clear exchange manager caches: {e}")

    await _acquire_or_busy()
    try:
        base = _make_base_request(req)

        def _run():
            return backtest_engine.run_multi(req.symbols, base)

        result = await _run_in_pool(_run)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.exception("[Backtest/Multi] failed: %s", e)
        raise HTTPException(status_code=500, detail=f"Multi backtest failed: {e}")
    finally:
        _backtest_semaphore.release()


# ── SSE streaming multi backtest ──────────────────────────────────────────────

@router.post("/backtest/multi/stream")
async def stream_multi_backtest(
    req: MultiBacktestRequest,
    job_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """
    SSE streaming: Decoupled Persistent Background Job Executor.
    If a job is already running for the user + lane, it automatically re-attaches
    and streams the logs without duplicating calculations.
    """
    check_dataset_limits(req.timeframe, req.days, req.date_from, req.date_to)
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    async with AsyncSessionLocal() as db:
        perms = await get_role_permissions(current_user.role, db)
        required_perm = "can_spot_backtest" if req.market_type == "spot" else "can_run_backtest"
        if not perms.get(required_perm, False):
            raise HTTPException(
                status_code=403,
                detail=f"Access denied. Required permission: '{required_perm}' for role '{current_user.role}'."
            )

    import uuid
    import gc
    from app.database.models import BackgroundJob
    from app.core.backtest_engine import (
        run_background_backtest_job,
        register_job_listener,
        unregister_job_listener,
        active_job_tasks,
    )
    
    symbols = req.symbols
    if not symbols:
        raise HTTPException(status_code=400, detail="No symbols provided")

    # Resolve effective user & profile ID
    async with AsyncSessionLocal() as db:
        effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    
    # Lane identifier
    lane = "spot" if req.market_type == "spot" else "futures"
    should_spawn_job = False
    spawn_symbols = symbols
    spawn_base = None
    
    # ── Check for existing active job ──
    existing_job_id = None
    existing_job_config = None
    async with AsyncSessionLocal() as db:
        if job_id:
            job_obj = await db.get(BackgroundJob, job_id)
            if job_obj:
                if job_obj.user_id != user_id:
                    raise HTTPException(status_code=403, detail="Not authorized to access this job")
                existing_job_id = job_obj.id
                existing_job_config = job_obj.config_json
                if job_obj.status in ("PENDING", "RUNNING", "INTERRUPTED"):
                    task = active_job_tasks.get(job_obj.id)
                    if not task and _job_is_stale(job_obj):
                        job_obj.status = "ABORTED"
                        job_obj.completed_at = _utcnow_naive()
                        job_obj.error_message = "Backtest worker was interrupted by deploy/restart. Please start a fresh run."
                        events = list(job_obj.events_json or [])
                        events.append({
                            "type": "error",
                            "symbol": "JOB",
                            "error": job_obj.error_message,
                        })
                        events.append({"type": "done"})
                        job_obj.events_json = events
                        await db.commit()
        else:
            # Starting a new backtest run. Abort any active jobs for this user/lane first!
            stmt = select(BackgroundJob).where(
                BackgroundJob.user_id == user_id,
                BackgroundJob.lane == lane,
                BackgroundJob.status.in_(["PENDING", "RUNNING", "INTERRUPTED"])
            )
            res = await db.execute(stmt)
            active_jobs = res.scalars().all()
            for old_job in active_jobs:
                old_job.status = "ABORTED"
                old_job.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
                task = active_job_tasks.get(old_job.id)
                if task:
                    logger.info(f"[SSE] Cancelling active background backtest job task {old_job.id} for new run")
                    task.cancel()
            await db.commit()

        # Wipe previous backtest cache from RAM/ExchangeManager immediately
        if not job_id:
            try:
                exchange_manager.clear_ticker_cache()
                gc.collect()
                logger.info("[SSE] Purged previous backtest CCXT caches and triggered GC.")
            except Exception as e:
                logger.warning(f"[SSE] Failed to wipe cache: {e}")
            
    if existing_job_id:
        job_id = existing_job_id
        logger.info(f"[SSE] Re-attaching to existing background job {job_id} for user {user_id}")
        async with AsyncSessionLocal() as db:
            current_job = await db.get(BackgroundJob, job_id)
            current_status = current_job.status if current_job else None

        if current_status in ("COMPLETED", "FAILED", "ABORTED"):
            should_spawn_job = False
        elif job_id not in active_job_tasks:
            logger.info(f"[SSE] Task for active job {job_id} not running (likely server restarted). Re-spawning background task...")
            from app.database.schemas import MultiBacktestRequest
            try:
                req_obj = MultiBacktestRequest.model_validate(existing_job_config)
                base = _make_base_request(req_obj)
                job_symbols = req_obj.symbols
            except Exception as e:
                logger.warning(f"[SSE] Failed to parse existing job config: {e}")
                job_symbols = symbols
                base = _make_base_request(req)

            should_spawn_job = True
            spawn_symbols = job_symbols
            spawn_base = base
    else:
        # Generate clean ID and spawn new worker job
        job_id = f"bt_{lane}_{user_id or 'guest'}_{uuid.uuid4().hex[:8]}"
        logger.info(f"[SSE] Preparing new decoupled background job {job_id} for user {user_id}")
        
        base = _make_base_request(req)
        
        async with AsyncSessionLocal() as db:
            job = BackgroundJob(
                id=job_id,
                user_id=user_id,
                lane=lane,
                type="backtest_multi",
                status="PENDING",
                progress=0.0,
                config_json=req.model_dump(),
                events_json=[],
            )
            db.add(job)
            await db.commit()

        should_spawn_job = True
        spawn_symbols = symbols
        spawn_base = base

    # ── SSE Event Replay & Streaming Generator ──
    async def event_generator():
        # Register a listener queue for live broadcasts
        listener_q = await register_job_listener(job_id)
        spawned = False
        try:
            # 1. Catch up on all past events stored in DB
            from app.database.session import AsyncSessionLocal
            async with AsyncSessionLocal() as db_session:
                current_job = await db_session.get(BackgroundJob, job_id)
                past_events = list(current_job.events_json or []) if current_job else []
                current_status = current_job.status if current_job else "PENDING"
                
            # Yield initial status_change event to synchronize client state instantly
            yield f"data: {json.dumps({'type': 'status_change', 'status': current_status, 'job_id': job_id}, default=str)}\n\n"
            
            for event in past_events:
                yield f"data: {json.dumps(event, default=str)}\n\n"
                await asyncio.sleep(0.015)  # Small delay between replayed events for gradual UI appearance
                if event.get("type") == "done":
                    return

            if current_status in ("COMPLETED", "FAILED", "ABORTED"):
                # If terminal state is reached but no "done" event exists in past_events, terminate SSE cleanly
                yield f"data: {json.dumps({'type': 'done'}, default=str)}\n\n"
                return

            # Register the browser listener before launching the worker. Cached/PKL
            # backtests can emit hundreds of pair events very quickly, so spawning
            # earlier makes the UI miss rows until the final DB replay.
            if should_spawn_job and not spawned:
                spawned = True
                logger.info(f"[SSE] Spawning background job {job_id} after listener registration")
                asyncio.create_task(
                    run_background_backtest_job(
                        job_id=job_id,
                        symbols=spawn_symbols,
                        base_req=spawn_base,
                        user_id=user_id,
                        engine=backtest_engine,
                    )
                )

            # 2. Wait and stream live events from background task
            while True:
                try:
                    event = await asyncio.wait_for(listener_q.get(), timeout=10.0)
                    yield f"data: {json.dumps(event, default=str)}\n\n"
                    if event.get("type") == "done":
                        break
                except asyncio.TimeoutError:
                    # Send light heartbeat keepalive
                    yield f"data: {json.dumps({'type': 'heartbeat', 'job_id': job_id})}\n\n"
                    
        finally:
            await unregister_job_listener(job_id, listener_q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# ── Long-only shortcut ────────────────────────────────────────────────────────

@router.post("/backtest/long", response_model=BacktestResponse)
async def run_long_only_backtest(
    req: BacktestRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Long-only backtest — direction forcibly overridden to 'long'."""
    req.direction = "long"
    return await run_backtest(req, db, current_user)


# ── History & detail endpoints ────────────────────────────────────────────────

@router.get("/backtest/history")
async def get_backtest_history(
    market_type: Optional[str] = None,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Return past backtest runs for the current user (or impersonated user)."""
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{current_user.role}'."
        )

    # Resolve effective user — admin sees impersonated user's history
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    from sqlalchemy.orm import defer
    from sqlalchemy import or_
    stmt = select(BacktestRun).options(
        defer(BacktestRun.trades_json),
        defer(BacktestRun.daily_breakdown_json)
    )
    # Filter by user — every user only sees their own results
    if effective_user:
        stmt = stmt.where(BacktestRun.user_id == effective_user.id)
    if market_type:
        stmt = stmt.where(BacktestRun.market_type == market_type)

    # Database-level filtering of multi-coin individual runs
    stmt = stmt.where(
        or_(
            BacktestRun.config_json["job_id"] == None,
            BacktestRun.config_json["is_combined"].as_boolean() == True
        )
    )

    # Fetch directly the requested limit to avoid loading excess rows and parsing large JSON configs
    result = await db.execute(stmt.order_by(BacktestRun.created_at.desc()).limit(limit))
    filtered_runs = result.scalars().all()

    return [
        {
            "id": r.id, "symbol": r.symbol, "timeframe": r.timeframe,
            "direction": r.direction,
            "market_type": getattr(r, "market_type", "futures"),
            "date_from": r.date_from, "date_to": r.date_to,
            "total_trades": r.total_trades, "win_rate": r.win_rate,
            "net_pnl_usd": r.net_pnl_usd, "profit_factor": r.profit_factor,
            "sharpe_ratio": getattr(r, "sharpe_ratio", 0.0),
            "sortino_ratio": getattr(r, "sortino_ratio", 0.0),
            "created_at": r.created_at.replace(tzinfo=timezone.utc).isoformat() if r.created_at else None,
            "config": r.config_json,
        }
        for r in filtered_runs
    ]


@router.get("/backtest/active")
async def get_active_backtest_job(
    lane: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    role = current_user.role if current_user else "USER"
    perms = await get_role_permissions(role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{role}'."
        )
    """Scan and return any active executing backtesting job for the authenticated user, optionally filtered by lane."""
    from app.database.models import BackgroundJob
    from app.core.backtest_engine import active_job_tasks
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db) if current_user else None
    user_id = effective_user.id if effective_user else None
    
    stmt = select(BackgroundJob).where(
        BackgroundJob.user_id == user_id,
        BackgroundJob.status.in_(["PENDING", "RUNNING", "INTERRUPTED"])
    )
    if lane:
        stmt = stmt.where(BackgroundJob.lane == lane)
        
    stmt = stmt.order_by(BackgroundJob.created_at.desc())
    
    result = await db.execute(stmt)
    job = result.scalars().first()
    if not job:
        return {"active": False, "job": None}

    if job.id not in active_job_tasks and _job_is_stale(job):
        aborted_error = "Backtest worker was interrupted by deploy/restart. Please start a fresh run."
        job.status = "ABORTED"
        job.completed_at = _utcnow_naive()
        job.error_message = aborted_error
        events = list(job.events_json or [])
        events.append({"type": "error", "symbol": "JOB", "error": aborted_error})
        events.append({"type": "done"})
        job.events_json = events
        await db.commit()
        # Return aborted info so frontend can show clear "deploy interrupted" message
        return {
            "active": False,
            "aborted": True,
            "job": {
                "id": job.id,
                "lane": job.lane,
                "status": "ABORTED",
                "error_message": aborted_error,
                "config": job.config_json,
            },
        }
        
    return {
        "active": True,
        "job": {
            "id": job.id,
            "lane": job.lane,
            "status": job.status,
            "progress": job.progress,
            "config": job.config_json,
            "created_at": job.created_at.replace(tzinfo=timezone.utc).isoformat() if job.created_at else None,
        }
    }


@router.get("/backtest/{run_id}")
async def get_backtest_run(
    run_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{current_user.role}'."
        )
    """Return a specific backtest run by ID."""
    run = await db.get(BacktestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Backtest run not found")

    # Dynamic drawdown calculation from daily breakdown
    max_dd_usd = 0.0
    max_dd_pct = 0.0
    daily_breakdown = run.daily_breakdown_json or []
    if daily_breakdown:
        running_balance = run.account_size
        peak = run.account_size
        for d in daily_breakdown:
            pnl_usd = d.get("pnl_usd", 0.0) or d.get("pnl", 0.0)
            running_balance += pnl_usd
            if running_balance > peak:
                peak = running_balance
            dd_usd = peak - running_balance
            dd_pct = (dd_usd / peak * 100.0) if peak > 0 else 0.0
            if dd_usd > max_dd_usd:
                max_dd_usd = dd_usd
            if dd_pct > max_dd_pct:
                max_dd_pct = dd_pct

    # Dynamic Capital & ROI calculations
    cfg = run.config_json or {}
    allocation_mode = cfg.get("allocation_mode", "per_coin")
    is_shared = allocation_mode in ("shared", "combined")
    
    symbols = cfg.get("symbols", [])
    num_coins = len(symbols) if symbols else 1
    
    account_size = run.account_size
    allocated_size = cfg.get("allocated_size")
    if allocated_size is None:
        allocated_size = cfg.get("account_size", account_size)
    try:
        allocated_size = float(allocated_size)
    except (ValueError, TypeError):
        allocated_size = account_size

    if is_shared:
        total_account_capital = account_size
        allowed_trading_capital = allocated_size
    else:
        total_account_capital = account_size
        allowed_trading_capital = allocated_size * num_coins
        
    reserve_capital = max(0.0, total_account_capital - allowed_trading_capital)
    
    risk_pct = run.risk_pct
    risk_amount_per_trade = allocated_size * (risk_pct / 100.0)
    
    roi_on_allowed_capital = (run.net_pnl_usd / allowed_trading_capital * 100.0) if allowed_trading_capital > 0 else 0.0
    roi_on_total_capital = (run.net_pnl_usd / total_account_capital * 100.0) if total_account_capital > 0 else 0.0

    return {
        "id": run.id,
        "symbol": run.symbol,
        "timeframe": run.timeframe,
        "direction": run.direction,
        "total_trades": run.total_trades,
        "winning_trades": run.winning_trades,
        "losing_trades": run.losing_trades,
        "long_trades": getattr(run, "long_trades", 0),
        "short_trades": getattr(run, "short_trades", 0),
        "win_rate": run.win_rate,
        "profit_factor": run.profit_factor,
        "total_rr_win": getattr(run, "total_rr_win", 0.0),
        "total_rr_loss": getattr(run, "total_rr_loss", 0.0),
        "net_pnl_rr": getattr(run, "net_pnl_rr", 0.0),
        "gross_pnl_usd": getattr(run, "gross_pnl_usd", 0.0),
        "total_fees_usd": run.total_fees_usd,
        "net_pnl_usd": run.net_pnl_usd,
        "largest_win_usd": getattr(run, "largest_win_usd", 0.0),
        "largest_loss_usd": getattr(run, "largest_loss_usd", 0.0),
        "sharpe_ratio": getattr(run, "sharpe_ratio", 0.0),
        "sortino_ratio": getattr(run, "sortino_ratio", 0.0),
        "date_from": run.date_from,
        "date_to": run.date_to,
        "account_size": run.account_size,
        "risk_pct": run.risk_pct,
        "maker_fee": run.maker_fee,
        "taker_fee": run.taker_fee,
        "daily_breakdown": run.daily_breakdown_json,
        "trades": normalize_trade_duration_fields(run.trades_json),
        "config": run.config_json,
        "created_at": run.created_at.replace(tzinfo=timezone.utc).isoformat() if run.created_at else None,
        
        "max_drawdown_usd": round(max_dd_usd, 4),
        "max_drawdown_pct": round(max_dd_pct, 4),
        "total_account_capital": round(total_account_capital, 4),
        "allowed_trading_capital": round(allowed_trading_capital, 4),
        "reserve_capital": round(reserve_capital, 4),
        "risk_amount_per_trade": round(risk_amount_per_trade, 4),
        "roi_on_allowed_capital": round(roi_on_allowed_capital, 4),
        "roi_on_total_capital": round(roi_on_total_capital, 4),
        "monte_carlo": (lambda: run_monte_carlo(run.trades_json, run.account_size, runs=1000))() if run.trades_json else {},
    }


# ── Helper ────────────────────────────────────────────────────────────────────

def _make_base_request(req: MultiBacktestRequest) -> BacktestRequest:
    """Build a single BacktestRequest from a MultiBacktestRequest."""
    return BacktestRequest(
        symbol=req.symbols[0],
        strategy_id=req.strategy_id,
        strategy_ids=req.strategy_ids,
        timeframe=req.timeframe,
        date_from=req.date_from,
        date_to=req.date_to,
        days=req.days,
        account_size=req.account_size,
        risk_pct=req.risk_pct,
        direction=req.direction,
        reward_ratio=req.reward_ratio,
        max_trades_per_day=req.max_trades_per_day,
        max_concurrent=req.max_concurrent,
        fixed_trade_size=req.fixed_trade_size,
        market_type=req.market_type,
        exchange=req.exchange,
        maker_fee=req.maker_fee,
        taker_fee=req.taker_fee,
        account_loss_limit_usd=req.account_loss_limit_usd,
        loss_limit_pct=req.loss_limit_pct,
        loss_limit_type=req.loss_limit_type,
        loss_limit_relative_to_allocated=req.loss_limit_relative_to_allocated,
        allocated_size=req.allocated_size,
        allocation_mode=req.allocation_mode,
        compounding_enabled=req.compounding_enabled,
        compounding_frequency=req.compounding_frequency,
        compounding_reinvest_pct=req.compounding_reinvest_pct,
        compounding_custom_days=req.compounding_custom_days,
        compounding_cap=req.compounding_cap,
        # ── Strategy 4 custom parameters ──
        htf_bias_enabled=req.htf_bias_enabled,
        htf_bias_timeframe=req.htf_bias_timeframe,
        sequential_trades_only=req.sequential_trades_only,
        direction_lock=req.direction_lock,
        allow_pyramiding=req.allow_pyramiding,
        min_conditions=req.min_conditions,
    )


# ── Reset endpoint ────────────────────────────────────────────────────────────

@router.post("/backtest/reset")
async def reset_backtest_state(
    lane: Optional[str] = None,
    market_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_modify_settings", False) and current_user.role not in ("FOUNDER", "CEO", "ADMIN"):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required management permission for role '{current_user.role}'."
        )
    """Reset backtest state without touching the other market lane."""
    reset_lane = (lane or market_type or "").strip().lower() or None
    if reset_lane == "future":
        reset_lane = "futures"
    if reset_lane not in (None, "spot", "futures"):
        raise HTTPException(status_code=400, detail="Invalid lane. Use 'spot' or 'futures'.")

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    if not user_id:
        raise HTTPException(status_code=400, detail="User ID not resolved")

    global _backtest_semaphore
    _backtest_semaphore = asyncio.Semaphore(_MAX_CONCURRENT)
    
    # Also reset the global multi-coin background job semaphore
    from app.core.backtest_engine import reset_global_semaphore, active_job_tasks
    reset_global_semaphore(10)

    from app.database.models import BackgroundJob
    stmt = select(BackgroundJob).where(
        BackgroundJob.user_id == user_id,
        BackgroundJob.status.in_(["PENDING", "RUNNING", "INTERRUPTED"])
    )
    if reset_lane:
        stmt = stmt.where(BackgroundJob.lane == reset_lane)

    result = await db.execute(stmt)
    jobs = result.scalars().all()
    for job in jobs:
        task = active_job_tasks.get(job.id)
        if task and not task.done():
            task.cancel()
        job.status = "ABORTED"
        job.completed_at = _utcnow_naive()
        job.error_message = (
            f"{reset_lane.title()} backtest state was reset by the user. Please start a fresh run."
            if reset_lane
            else "Backtest state was reset by the user. Please start a fresh run."
        )
    if jobs:
        await db.commit()
    
    logger.info(
        "[Backtest] State reset requested for user=%s lane=%s. Semaphores reset and %d active DB jobs aborted.",
        user_id,
        reset_lane or "all",
        len(jobs),
    )
    return {
        "status": "ok",
        "message": "Backtest state reset successfully",
        "lane": reset_lane or "all",
        "aborted_jobs": len(jobs),
    }



@router.get("/backtest/{run_id}/export/{format}")
async def export_backtest_run(
    run_id: int,
    format: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{current_user.role}'."
        )
    """
    Export a specific backtest run by ID as CSV, Excel (xlsx), or styled HTML (print-to-pdf).
    """
    from fastapi.responses import Response, StreamingResponse
    from app.core.backtest_export import export_as_csv, export_as_xlsx, export_as_html

    run = await db.get(BacktestRun, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Backtest run not found")

    fmt = format.lower().strip()
    if fmt == "csv":
        csv_str = export_as_csv(run)
        return Response(
            content=csv_str,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=backtest_{run_id}.csv"},
        )
    elif fmt in ("xlsx", "excel"):
        xlsx_buf = export_as_xlsx(run)
        return StreamingResponse(
            xlsx_buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=backtest_{run_id}.xlsx"},
        )
    elif fmt in ("html", "pdf"):
        html_str = export_as_html(run)
        return Response(
            content=html_str,
            media_type="text/html",
            headers={"Content-Disposition": f"inline; filename=backtest_{run_id}.html"},
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid export format. Supported formats: csv, xlsx, html")


# ── BACKGROUND JOBS TRACKING & MANAGEMENT ENDPOINTS ───────────────────────────


@router.get("/backtest/job/{job_id}")
async def get_backtest_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{current_user.role}'."
        )
    """Retrieve detailed state, progress, and computed results of a background backtesting job."""
    from app.database.models import BackgroundJob
    job = await db.get(BackgroundJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Background job not found")
        
    # Authorization check
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    if job.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this job's status")
        
    events = job.events_json or []
    pairs = []
    for ev in events:
        if isinstance(ev, dict) and ev.get("type") == "pair":
            pairs.append({
                "symbol": ev.get("symbol"),
                "result": ev.get("result"),
            })

    return {
        "id": job.id,
        "lane": job.lane,
        "type": job.type,
        "status": job.status,
        "progress": job.progress,
        "config": job.config_json,
        "results": job.results_json,
        "pairs": pairs,
        "error_message": job.error_message,
        "created_at": job.created_at.replace(tzinfo=timezone.utc).isoformat() if job.created_at else None,
        "completed_at": job.completed_at.replace(tzinfo=timezone.utc).isoformat() if job.completed_at else None,
    }


@router.post("/backtest/job/{job_id}/abort")
async def abort_backtest_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    # Dynamic permission validation
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Required backtesting permissions for role '{current_user.role}'."
        )
    """Forcefully cancel and abort a running background backtest job."""
    from app.database.models import BackgroundJob
    from app.core.backtest_engine import active_job_tasks
    
    job = await db.get(BackgroundJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Background job not found")
        
    # Authorization check
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    if job.user_id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to abort this job")
        
    if job.status not in ("PENDING", "RUNNING"):
        return {"status": job.status, "message": "Job is already completed or inactive"}
        
    # Set status to ABORTED in DB
    job.status = "ABORTED"
    await db.commit()
    
    # Locate and cancel active task
    task = active_job_tasks.get(job_id)
    if task:
        logger.info(f"[SSE] Cancelling active background backtest job task {job_id}")
        task.cancel()
        return {"status": "aborted", "message": "Job cancelled and task terminated successfully"}
        
    return {"status": "aborted", "message": "Job marked as aborted (no active running task found)"}


# ── Deletion APIs for Backtest History ────────────────────────────────────────

from pydantic import BaseModel
from typing import List

class BatchDeleteBacktestsRequest(BaseModel):
    run_ids: List[int]

@router.delete("/backtest/history/batch")
async def delete_backtests_batch(
    req: BatchDeleteBacktestsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Delete a batch of selected backtest runs for the user."""
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail="Access denied. Required backtesting permissions."
        )
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    if not user_id:
        raise HTTPException(status_code=400, detail="User ID not resolved")
        
    from sqlalchemy import delete as sql_delete
    stmt = sql_delete(BacktestRun).where(
        BacktestRun.id.in_(req.run_ids),
        BacktestRun.user_id == user_id
    )
    await db.execute(stmt)
    await db.commit()
    return {"status": "success", "message": f"Successfully deleted {len(req.run_ids)} backtest runs"}


@router.delete("/backtest/history/clear")
async def clear_backtest_history(
    market_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Wipe out all backtest history for the current user (optionally filtered by market type)."""
    from app.core.auth import get_role_permissions
    perms = await get_role_permissions(current_user.role, db)
    if not perms.get("can_run_backtest", False) and not perms.get("can_spot_backtest", False):
        raise HTTPException(
            status_code=403,
            detail="Access denied. Required backtesting permissions."
        )
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else None
    if not user_id:
        raise HTTPException(status_code=400, detail="User ID not resolved")
        
    from sqlalchemy import delete as sql_delete
    stmt = sql_delete(BacktestRun).where(BacktestRun.user_id == user_id)
    if market_type:
        stmt = stmt.where(BacktestRun.market_type == market_type)
        
    await db.execute(stmt)
    await db.commit()
    return {"status": "success", "message": "Successfully cleared backtest history"}

