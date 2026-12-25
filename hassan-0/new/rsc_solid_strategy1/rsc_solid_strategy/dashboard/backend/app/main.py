"""
FastAPI main application entry point.
Mounts all routers, WebSocket endpoint, CORS, and lifespan events.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import warnings
from datetime import datetime

# Suppress all annoying warnings (deprecation, user warnings, cryptography, pydantic) globally to keep terminal clean
warnings.filterwarnings("ignore")
from contextlib import asynccontextmanager
from typing import AsyncGenerator, Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.database.session import init_db, get_db
from sqlalchemy.ext.asyncio import AsyncSession
from app.ws.connection_manager import manager as ws_manager
from app.ws.price_streamer import PriceStreamer, get_price_streamer
from app.api.v1 import dashboard, positions, bots, backtest, settings as settings_router, trades, candles, profile, universe, portfolio, sync, orders
from app.api.v1 import auth as auth_router
from app.api.v1 import admin as admin_router
from app.api.v1 import admin_syncer as admin_syncer_router
from app.api.v1 import strategies as strategies_router
from app.api.v1 import presets
from app.api.v1 import optimization
from app.api.v1 import alerts
from app.api.v1 import scanner
from app.api.v1 import automation
from app.api.v1 import newsletter
from app.middleware.rate_limit import init_rate_limit, limiter


from app.logger import setup_logging
setup_logging()
from loguru import logger

# ── CRITICAL FIX: Use shared singletons from app_state ────────────────────────
# Previously, main.py created NEW ExchangeManager + BotEngine instances,
# while all API routers imported from app_state.py (different instances).
# Bots registered via /api/v1/bots were invisible to the main engine,
# causing Start/Stop buttons to silently fail and show wrong status.
from app.app_state import exchange_manager, bot_engine  # type: ignore  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application startup and shutdown lifecycle."""
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")

    # Initialize database
    await init_db()
    logger.info("Database initialized")

    try:
        from app.api.v1.bots import repair_legacy_bot_ids
        from app.database.session import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            repaired = await repair_legacy_bot_ids(db)
            if repaired:
                logger.info(f"[Startup] Reassigned {repaired} legacy bot ID(s) to unique 8-digit IDs")
    except Exception as e:
        logger.warning(f"[Startup] Legacy bot ID repair failed: {e}")

    # Initialize price streamer (lighter when LIGHT_MODE=1)
    streamer = PriceStreamer(exchange_manager)
    if settings.LIGHT_MODE:
        streamer.set_symbols(["BTCUSDT", "ETHUSDT"])
        logger.info("LIGHT_MODE: watching 2 symbols, slower price interval")
    else:
        streamer.set_symbols(["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"])

    # Register Alert Engine price update callback
    from app.core.alert_engine import alert_engine
    streamer.register_callback(alert_engine.on_price_update)

    # Automatically subscribe streamer to any symbol that has active alerts
    try:
        from sqlalchemy import select
        from app.database.models import Alert
        from app.database.session import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            res = await db.execute(select(Alert.symbol).where(Alert.status == "active"))
            active_symbols = set(res.scalars().all())
            for sym in active_symbols:
                streamer.subscribe(sym)
            if active_symbols:
                logger.info(f"[Startup] Subscribed PriceStreamer to active alert symbols: {active_symbols}")
    except Exception as e:
        logger.warning(f"[Startup] Active alert symbols subscription failed: {e}")

    await streamer.start()
    app.state.price_streamer = streamer

    # Initialize Binance dynamic market streams
    from app.ws.market_streams import market_streamer
    await market_streamer.start()
    app.state.market_streamer = market_streamer

    app.state.exchange_manager = exchange_manager
    app.state.bot_engine = bot_engine

    logger.info("Price streamer started")
    from app.database.session import AsyncSessionLocal
    embed_worker = os.getenv("RSC_EMBED_WORKER", "1").lower() not in ("0", "false", "no")

    # BUG FIX #6: Auto-resume bots that were active before server restart
    if embed_worker:
        try:
            from sqlalchemy import select as sa_select
            from app.database.models import BotConfig
            async with AsyncSessionLocal() as db:
                result = await db.execute(sa_select(BotConfig).where(BotConfig.active == True))  # noqa: E712
                active_bots = result.scalars().all()
                for b in active_bots:
                    success, msg = bot_engine.start_bot(b.id)
                    if success:
                        logger.info(f"[Startup] Auto-resumed bot {b.id} ({b.name})")
                    else:
                        logger.warning(f"[Startup] Could not resume bot {b.id}: {msg}")
        except Exception as e:
            logger.warning(f"[Startup] Bot auto-resume failed: {e}")
    else:
        logger.info("[Startup] Embedded bot auto-resume disabled; external worker owns live bots")

    # ── FAULT TOLERANCE: Startup database cleanup of stale background jobs ──
    try:
        from app.database.models import BackgroundJob
        from sqlalchemy import select as sa_select_job
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                sa_select_job(BackgroundJob).where(BackgroundJob.status.in_(["PENDING", "RUNNING"]))
            )
            stale_jobs = result.scalars().all()
            for job in stale_jobs:
                job.status = "ABORTED"
                job.error_message = "Server restarted during this backtest. Please start a fresh run."
                job.completed_at = datetime.utcnow()
                logger.info(f"[Startup] Stale background job marked as ABORTED: {job.id}")
            if stale_jobs:
                await db.commit()
    except Exception as e:
        logger.warning(f"[Startup] Stale background jobs cleanup failed: {e}")

    # Auto-create CEO account if no users exist (from .env CEO_EMAIL/CEO_PASSWORD)
    try:
        from app.database.models import User
        from sqlalchemy import select as sa_select2, func as sa_func
        ceo_email = os.getenv("CEO_EMAIL", "admin@trading.local")
        ceo_password = os.getenv("CEO_PASSWORD", "")
        if ceo_email and ceo_password:
            async with AsyncSessionLocal() as db:
                count_result = await db.execute(sa_select2(User))
                if not count_result.scalars().first():
                    from app.core.auth import hash_password
                    db.add(User(
                        email=ceo_email,
                        username="admin",
                        hashed_password=hash_password(ceo_password),
                        role="CEO",
                        is_active=True,
                        email_verified=True,
                    ))
                    await db.commit()
                    logger.info(f"[Startup] Default CEO account created: {ceo_email}")
    except Exception as e:
        logger.warning(f"[Startup] CEO auto-create skipped: {e}")

    # Seed Role Permissions registry
    try:
        from app.database.models import RolePermission
        from sqlalchemy import select as sa_select_perm
        from app.database.session import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            result = await db.execute(sa_select_perm(RolePermission))
            if not result.scalars().first():
                # FOUNDER permissions (full absolute power)
                db.add(RolePermission(
                    role="FOUNDER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=True,
                ))
                # CEO permissions (full access by default, customizeable by Founder)
                db.add(RolePermission(
                    role="CEO",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=False,
                ))
                # CO_FOUNDER permissions (powerful, but Founder keeps permission-lock authority)
                db.add(RolePermission(
                    role="CO_FOUNDER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=False,
                ))
                # ADMIN permissions (all True by default except configure_permissions)
                db.add(RolePermission(
                    role="ADMIN",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=False,
                ))
                # MANAGER permissions (view + bots only by default)
                db.add(RolePermission(
                    role="MANAGER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=False,
                    can_manage_users=False,
                    can_configure_permissions=False,
                ))
                # VISITOR/USER permissions (read-only views by default)
                db.add(RolePermission(
                    role="VISITOR",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=False,
                    can_access_admin=False,
                    can_manage_bots=False,
                    can_modify_settings=False,
                    can_manage_users=False,
                    can_configure_permissions=False,
                ))
                # USER fallback for backwards compat
                db.add(RolePermission(
                    role="USER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=False,
                    can_manage_bots=False,      # ← Blocked until FOUNDER approves
                    can_modify_settings=False,  # ← Blocked until FOUNDER approves
                    can_manage_users=False,
                    can_configure_permissions=False,
                ))
                await db.commit()
                logger.info("[Startup] Default role permissions registry seeded successfully")
    except Exception as e:
        logger.warning(f"[Startup] Role permissions seeding failed: {e}")

    # Upgrade User ID 1 to FOUNDER, and ensure FOUNDER & USER permission records exist/are updated
    try:
        from app.database.models import User, RolePermission
        from sqlalchemy import select as sa_select_founder
        async with AsyncSessionLocal() as db:
            # Upgrade user 1
            founder_user = await db.get(User, 1)
            if founder_user and founder_user.role != "FOUNDER":
                founder_user.role = "FOUNDER"
                await db.commit()
                logger.info("[Startup] User ID 1 upgraded to FOUNDER role.")
                
            # Seed FOUNDER permission row if missing
            founder_perm_res = await db.execute(sa_select_founder(RolePermission).where(RolePermission.role == "FOUNDER"))
            founder_perm = founder_perm_res.scalar_one_or_none()
            if not founder_perm:
                db.add(RolePermission(
                    role="FOUNDER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=True,
                ))
                await db.commit()
                logger.info("[Startup] FOUNDER role permission seeded.")

            cofounder_perm_res = await db.execute(sa_select_founder(RolePermission).where(RolePermission.role == "CO_FOUNDER"))
            cofounder_perm = cofounder_perm_res.scalar_one_or_none()
            if not cofounder_perm:
                db.add(RolePermission(
                    role="CO_FOUNDER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=True,
                    can_manage_bots=True,
                    can_modify_settings=True,
                    can_manage_users=True,
                    can_configure_permissions=False,
                ))
                await db.commit()
                logger.info("[Startup] CO_FOUNDER role permission seeded.")

            # Ensure USER role permission row exists and has default active capabilities
            user_perm_res = await db.execute(sa_select_founder(RolePermission).where(RolePermission.role == "USER"))
            user_perm = user_perm_res.scalar_one_or_none()
            if not user_perm:
                db.add(RolePermission(
                    role="USER",
                    can_view_dashboard=True,
                    can_run_backtest=True,
                    can_spot_backtest=True,
                    can_access_admin=False,
                    can_manage_bots=False,      # ← Blocked until FOUNDER approves
                    can_modify_settings=False,  # ← Blocked until FOUNDER approves
                    can_manage_users=False,
                    can_configure_permissions=False,
                ))
                await db.commit()
                logger.info("[Startup] USER role permission seeded.")
            else:
                updated = False
                # NOTE: Do NOT auto-upgrade can_manage_bots/can_modify_settings for USER
                # These must be granted explicitly by FOUNDER in the Permissions panel
                if updated:
                    await db.commit()
                    logger.info("[Startup] USER role permission updated.")
    except Exception as e:
        logger.warning(f"[Startup] FOUNDER/USER startup migration failed: {e}")


    # Seed Shariah compliance registry
    try:
        from app.core.shariah_engine import seed_shariah_registry_if_empty
        from app.database.session import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            await seed_shariah_registry_if_empty(db)
    except Exception as e:
        logger.warning(f"[Lifespan] Shariah registry population skipped: {e}")
    # ── BACKGROUND EXECUTION WORKER: Spawn the Unified Bot Worker task ──
    worker_task = None
    if embed_worker:
        logger.info("[Startup] Spawning unified background Bot Worker and Signals Queue loop task...")
        from app.workers.bot_worker import worker_main
        worker_task = asyncio.create_task(worker_main())
    else:
        logger.info("[Startup] Embedded worker disabled; external worker process is expected")

    # ── OBSERVABILITY SAMPLER: Spawn metrics sampler loop task ──
    from app.core.observability import run_metrics_sampler_loop
    obs_shutdown = asyncio.Event()
    obs_task = asyncio.create_task(run_metrics_sampler_loop(obs_shutdown))

    yield  # ── Application running ──

    logger.info("Shutting down...")

    # Stop metrics sampler loop
    obs_shutdown.set()
    obs_task.cancel()
    try:
        await obs_task
    except asyncio.CancelledError:
        pass
    logger.info("[Shutdown] Background metrics sampler loop stopped cleanly")
    
    # ── Shutdown cleanup of the unified bot worker ──
    if worker_task and not worker_task.done():
        worker_task.cancel()
        try:
            await worker_task
        except asyncio.CancelledError:
            pass
        logger.info("[Shutdown] Unified background Bot Worker loop stopped cleanly")
        
    await streamer.stop()
    from app.ws.market_streams import market_streamer
    await market_streamer.stop()
    logger.info("Shutdown complete")


# ── App initialization ────────────────────────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Production SMC Trading Dashboard API with real-time WebSocket streaming",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_origin_regex=r"https?://.*\.trycloudflare\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
init_rate_limit(app)

# ── Include routers ───────────────────────────────────────────────────────────
app.include_router(dashboard.router, prefix="/api/v1", tags=["Dashboard"])
app.include_router(positions.router, prefix="/api/v1", tags=["Positions"])
app.include_router(bots.router, prefix="/api/v1", tags=["Bots"])
app.include_router(backtest.router, prefix="/api/v1", tags=["Backtest"])
app.include_router(settings_router.router, prefix="/api/v1", tags=["Settings"])
app.include_router(trades.router, prefix="/api/v1", tags=["Trades"])
app.include_router(candles.router, prefix="/api/v1", tags=["Candles"])
app.include_router(auth_router.router, prefix="/api/v1", tags=["Auth"])
app.include_router(admin_router.router, prefix="/api/v1", tags=["Admin"])
app.include_router(admin_syncer_router.router, prefix="/api/v1", tags=["Admin Syncer"])
app.include_router(strategies_router.router, prefix="/api/v1", tags=["Strategies"])
app.include_router(profile.router, prefix="/api/v1", tags=["Profile"])
app.include_router(universe.router, prefix="/api/v1", tags=["Universe"])
app.include_router(portfolio.router, prefix="/api/v1", tags=["Portfolio"])
app.include_router(sync.router, prefix="/api/v1", tags=["Sync"])
app.include_router(orders.router, prefix="/api/v1", tags=["Orders"])
app.include_router(presets.router, prefix="/api/v1", tags=["Presets"])
app.include_router(optimization.router, prefix="/api/v1", tags=["Optimization"])
app.include_router(alerts.router, prefix="/api/v1", tags=["Alerts"])
app.include_router(scanner.router, prefix="/api/v1", tags=["Scanner"])
app.include_router(automation.router, prefix="/api/v1", tags=["Automation"])
app.include_router(newsletter.router, prefix="/api/v1", tags=["Newsletter"])




# ── Health check ─────────────────────────────────────────────────────────────
@app.get("/health", tags=["Health"])
@app.get("/api/v1/health", tags=["Health"])
async def health_check(db: AsyncSession = Depends(get_db)):
    embed_worker = os.getenv("RSC_EMBED_WORKER", "1").lower() not in ("0", "false", "no")
    if embed_worker:
        active_bots_count = len(bot_engine.active_tasks)
    else:
        from app.database.models import BotConfig
        from sqlalchemy import select, func
        try:
            active_bots_count = (await db.execute(
                select(func.count(BotConfig.id)).where(BotConfig.active == True)  # noqa: E712
            )).scalar() or 0
        except Exception:
            active_bots_count = 0

    return {
        "status": "ok",
        "version": settings.APP_VERSION,
        "active_bots": active_bots_count,
        "ws_clients": ws_manager.connection_count,
    }


# ── WebSocket endpoint ────────────────────────────────────────────────────────
@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket, token: Optional[str] = None):
    """
    Bidirectional WebSocket endpoint with JWT token authentication.
    Server → Client: price updates, position snapshots, bot status, PnL
    Client → Server: subscribe/unsubscribe symbol commands
    """
    # Optional is imported at module level (typing) to avoid Pydantic ForwardRef resolution failure
    if not token:
        await websocket.close(code=3000, reason="Authentication token missing")
        return

    from jose import JWTError
    from fastapi import HTTPException
    from app.core.auth import decode_access_token
    from app.database.session import AsyncSessionLocal
    from app.database.models import User

    try:
        payload = decode_access_token(token)
        user_id_str = payload.get("sub")
        if not user_id_str:
            await websocket.close(code=3000, reason="Malformed token")
            return
        user_id = int(user_id_str)
    except HTTPException as e:
        if "expired" in str(e.detail).lower():
            await websocket.close(code=4001, reason="Access token expired")
        else:
            await websocket.close(code=3000, reason="Invalid access token")
        return
    except Exception:
        await websocket.close(code=3000, reason="Invalid access token")
        return

    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        if not user:
            await websocket.close(code=3000, reason="User not found")
            return
        if not user.is_active:
            await websocket.close(code=4003, reason="Account suspended")
            return

    await ws_manager.connect(websocket, user_id)
    logger.info(f"[WS] New connection. User ID: {user_id}. Total clients: {ws_manager.connection_count}")

    try:
        # Send initial connection confirmation
        await ws_manager.send_personal(
            websocket,
            {
                "type": "connected",
                "message": "Connected to SMC Trading Dashboard live feed",
                "version": settings.APP_VERSION,
            },
        )

        # Listen for client commands
        while True:
            try:
                raw = await asyncio.wait_for(websocket.receive_text(), timeout=1.0)
                try:
                    msg = json.loads(raw)
                    action = msg.get("action") or msg.get("type", "")

                    if action == "subscribe":
                        stream = msg.get("stream")
                        symbol = msg.get("symbol")
                        if stream and symbol:
                            sym_upper = symbol.upper()
                            channel = f"{stream}:{sym_upper}"
                            await ws_manager.subscribe(websocket, [channel])
                            market_st = getattr(websocket.app.state, "market_streamer", None)
                            if market_st:
                                await market_st.subscribe(stream, sym_upper)
                            await ws_manager.send_personal(
                                websocket,
                                {
                                    "type": "subscribed",
                                    "action": "subscribe",
                                    "stream": stream,
                                    "symbol": sym_upper,
                                    "channel": channel
                                }
                            )
                        else:
                            symbols = msg.get("symbols", [])
                            streamer = getattr(websocket.app.state, "price_streamer", None)
                            if symbols:
                                symbols = [s for s in symbols if isinstance(s, str) and s]
                                await ws_manager.subscribe(websocket, symbols)
                                if streamer:
                                    public_symbols = [s for s in symbols if s not in ("positions", "notifications")]
                                    for sym in public_symbols:
                                        streamer.subscribe(sym)
                                await ws_manager.send_personal(
                                    websocket,
                                    {"type": "subscribed", "symbols": symbols},
                                )

                    elif action == "unsubscribe":
                        stream = msg.get("stream")
                        symbol = msg.get("symbol")
                        if stream and symbol:
                            sym_upper = symbol.upper()
                            channel = f"{stream}:{sym_upper}"
                            await ws_manager.unsubscribe(websocket, [channel])
                            market_st = getattr(websocket.app.state, "market_streamer", None)
                            if market_st:
                                await market_st.unsubscribe(stream, sym_upper)
                            await ws_manager.send_personal(
                                websocket,
                                {
                                    "type": "unsubscribed",
                                    "action": "unsubscribe",
                                    "stream": stream,
                                    "symbol": sym_upper,
                                    "channel": channel
                                }
                            )
                        else:
                            symbols = msg.get("symbols", [])
                            streamer = getattr(websocket.app.state, "price_streamer", None)
                            if symbols:
                                symbols = [s for s in symbols if isinstance(s, str) and s]
                                await ws_manager.unsubscribe(websocket, symbols)
                                if streamer:
                                    public_symbols = [s for s in symbols if s not in ("positions", "notifications")]
                                    for sym in public_symbols:
                                        streamer.unsubscribe(sym)

                    elif action == "ping":
                        await ws_manager.send_personal(websocket, {"type": "pong"})

                except json.JSONDecodeError:
                    pass

            except asyncio.TimeoutError:
                # No message received, continue loop (allows price broadcasts)
                continue

    except WebSocketDisconnect:
        logger.info(f"[WS] Client {user_id} disconnected normally")
    except Exception as e:
        logger.error(f"[WS] Connection error for client {user_id}: {e}")
    finally:
        await ws_manager.disconnect(websocket)


# ── Global error handler ──────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    import traceback
    from datetime import datetime, timezone
    logger.error(f"Unhandled exception: {exc}", exc_info=True)

    # Track error in database SystemErrorLog
    try:
        from app.database.session import AsyncSessionLocal
        from app.database.models import SystemErrorLog

        # Resolve user ID
        user_id = None
        try:
            auth_header = request.headers.get("Authorization")
            if auth_header and auth_header.startswith("Bearer "):
                token = auth_header.split(" ")[1]
                from jose import jwt
                from app.core.auth import ALGORITHM
                from app.config import settings
                payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
                user_id = int(payload.get("sub"))
        except Exception:
            pass

        stack_trace = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))

        async with AsyncSessionLocal() as db:
            error_log = SystemErrorLog(
                exception_class=exc.__class__.__name__,
                message=str(exc),
                stack_trace=stack_trace,
                request_path=str(request.url.path),
                user_id=user_id,
                resolved=False
            )
            db.add(error_log)
            await db.commit()

            # Broadcast to admins via websockets
            from app.ws.connection_manager import manager as ws_manager
            await ws_manager.broadcast_to_admins({
                "type": "incident_created",
                "incident": {
                    "title": f"System Error: {exc.__class__.__name__}",
                    "severity": "CRITICAL",
                    "description": f"Unhandled error at {request.url.path}: {str(exc)}",
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
            })
    except Exception as e:
        logger.error(f"Failed to record exception in error logs: {e}")

    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "error": str(exc)},
    )

