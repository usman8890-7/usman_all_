"""Settings API: per-profile credentials; Demo (testnet) and Live keys stay separate."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import delete as sql_delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.credentials import (
    clear_credentials,
    get_credentials,
    has_credentials,
    lane_for_mode,
    normalize_profile_id,
    profile_setting_key,
    save_credentials,
    list_accounts,
    delete_account,
    get_account_masks,
)
from app.database.models import BotConfig, Settings, Trade, User
from app.database.schemas import SettingsUpdateRequest, SettingsResponse
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission, require_role
from app.database.redis_client import cache_get, cache_set

router = APIRouter()


async def _set_setting(db: AsyncSession, key: str, value: str) -> None:
    """Atomic upsert — safe against concurrent requests (SQLite 3.24+ & PostgreSQL 9.5+)."""
    from sqlalchemy import text
    await db.execute(
        text(
            "INSERT INTO settings (key, value, updated_at) VALUES (:key, :value, CURRENT_TIMESTAMP) "
            "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP"
        ),
        {"key": key, "value": value},
    )


async def _get_setting(db: AsyncSession, key: str, default: str = "") -> str:
    from sqlalchemy import select
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    return row.value if row and row.value else default


async def _migrate_profile_prefs(db: AsyncSession, profile_id: str) -> None:
    """Copy legacy global prefs into profile-scoped keys once."""
    pid = normalize_profile_id(profile_id)
    for name, legacy in (
        ("exchange", "exchange"),
        ("trading_mode", "trading_mode"),
        ("market_type", "market_type"),
    ):
        pk = profile_setting_key(pid, name)
        if not await _get_setting(db, pk, ""):
            val = await _get_setting(db, legacy, "")
            if val:
                await _set_setting(db, pk, val)


async def _settings_response(
    db: AsyncSession,
    profile_id: str,
    exchange: str | None = None,
    auto_connect: bool = True,
) -> SettingsResponse:
    from app.app_state import exchange_manager  # type: ignore

    pid = normalize_profile_id(profile_id)
    await _migrate_profile_prefs(db, pid)
    mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")
    ex = exchange or await _get_setting(db, profile_setting_key(pid, f"exchange_{mode}"), "")
    if not ex:
        ex = await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
    ex = ex.lower()

    market_type = await _get_setting(db, profile_setting_key(pid, f"market_type_{mode}"), "")
    if not market_type:
        market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")

    lane = lane_for_mode(mode)
    active_acc = "Default"
    accs = ["Default"]
    account_masks = {}
    if lane:
        active_acc = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
        accs = await list_accounts(db, pid, ex, lane)
        if not accs:
            accs = ["Default"]
        account_masks = await get_account_masks(db, pid, ex, lane, accs)

    has_testnet = await has_credentials(db, pid, ex, "testnet")
    has_live = await has_credentials(db, pid, ex, "live")
    has_current = (
        (lane == "testnet" and has_testnet)
        or (lane == "live" and has_live)
    )

    conn_key = f"{ex}:{pid}:{mode}:{market_type}"
    connected = True if mode == "paper" else (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
        and getattr(exchange_manager, "_market_types", {}).get(conn_key) == market_type
    )
    if auto_connect and mode in ("testnet", "live") and has_current and not connected:
        api_key, secret, passphrase = await get_credentials(db, pid, ex, mode, active_acc)
        if api_key and secret:
            success, _ = exchange_manager.connect(
                conn_key,
                api_key=api_key,
                secret=secret,
                passphrase=passphrase,
                is_demo=(mode == "testnet"),
                trading_mode=mode,
                market_type=market_type,
                validate=False,
            )
            connected = success or (
                exchange_manager.is_connected(conn_key)
                and exchange_manager.get_connection_mode(conn_key) == mode
                and getattr(exchange_manager, "_market_types", {}).get(conn_key) == market_type
            )
    # ── saved_keys_status: cache for 10s to avoid 16 DB queries per call ─────────
    # Same cache key as dashboard.py so both share the same Redis entry.
    _sks_cache_key = f"saved_keys_status:{pid}"
    saved_keys_status = await cache_get(_sks_cache_key)
    if not saved_keys_status:
        saved_keys_status = {}
        for ex_name in ("binance", "bybit", "okx", "bitget", "kucoin", "gate", "mexc", "coinbase"):
            saved_keys_status[ex_name] = {
                "testnet": await has_credentials(db, pid, ex_name, "testnet"),
                "live": await has_credentials(db, pid, ex_name, "live"),
            }
        await cache_set(_sks_cache_key, saved_keys_status, ex=10)

    return SettingsResponse(
        exchange=ex,
        mode=mode,
        market_type=market_type,
        connected=connected,
        has_keys=has_current or (mode == "paper"),
        has_testnet_keys=has_testnet,
        has_live_keys=has_live,
        profile_id=pid,
        saved_keys_status=saved_keys_status,
        active_account=active_acc,
        accounts=accs,
        account_masks=account_masks,
    )


@router.get("/settings", response_model=SettingsResponse, dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_settings(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    return await _settings_response(db, pid)


@router.post("/settings", response_model=SettingsResponse, dependencies=[Depends(require_permission("can_modify_settings"))])
async def update_settings(
    req: SettingsUpdateRequest,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Save credentials for the active mode only — never overwrites the other mode's keys."""
    from app.app_state import exchange_manager  # type: ignore
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id or req.profile_id)

    current_mode = (await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")).lower()

    # Resolve exchange and market type based on whether we are switching mode
    if req.mode.lower() != current_mode:
        mode = req.mode.lower()
        exchange = await _get_setting(db, profile_setting_key(pid, f"exchange_{mode}"), "")
        if not exchange:
            exchange = await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
        exchange = exchange.lower()

        market_type = await _get_setting(db, profile_setting_key(pid, f"market_type_{mode}"), "")
        if not market_type:
            market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")
    else:
        mode = req.mode.lower()
        exchange = req.exchange.lower()
        market_type = req.market_type

    lane = lane_for_mode(mode)

    # Invalidate dashboard caches to ensure new settings reflect instantly
    from app.api.v1.dashboard import _invalidate_dashboard_cache
    async def clear_cache():
        for m in ("paper", "testnet", "live"):
            for mt in ("spot", "futures"):
                try:
                    await _invalidate_dashboard_cache(effective_user.id if effective_user else None, m, mt, pid)
                except Exception:
                    pass
        # Bust saved_keys_status cache so next poll sees updated key presence
        try:
            await cache_set(f"saved_keys_status:{pid}", None, ex=1)
        except Exception:
            pass

    # Handle delete_account
    if req.delete_account:
        await delete_account(db, pid, exchange, mode, req.delete_account)
        exchange_manager.disconnect(exchange)
        await db.commit()
        await clear_cache()
        return await _settings_response(db, pid, exchange)

    conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
    # Handle switch_to_account
    if req.switch_to_account:
        await _set_setting(db, profile_setting_key(pid, f"{exchange}_{lane}_active_account"), req.switch_to_account)
        await _set_setting(db, profile_setting_key(pid, "exchange"), exchange)
        await _set_setting(db, profile_setting_key(pid, f"exchange_{mode}"), exchange)
        await _set_setting(db, profile_setting_key(pid, "trading_mode"), mode)
        await _set_setting(db, profile_setting_key(pid, "market_type"), market_type)
        await _set_setting(db, profile_setting_key(pid, f"market_type_{mode}"), market_type)
        exchange_manager.disconnect(conn_key)
        api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, req.switch_to_account)
        if api_key and secret and mode in ("testnet", "live"):
            exchange_manager.connect(
                conn_key,
                api_key=api_key,
                secret=secret,
                passphrase=passphrase,
                is_demo=(mode == "testnet"),
                trading_mode=mode,
                market_type=market_type,
                validate=False,
            )
        await db.commit()
        await clear_cache()
        return await _settings_response(db, pid, exchange)

    await _set_setting(db, profile_setting_key(pid, "exchange"), exchange)
    await _set_setting(db, profile_setting_key(pid, f"exchange_{mode}"), exchange)
    await _set_setting(db, profile_setting_key(pid, "trading_mode"), mode)
    await _set_setting(db, profile_setting_key(pid, "market_type"), market_type)
    await _set_setting(db, profile_setting_key(pid, f"market_type_{mode}"), market_type)

    is_saving_new_keys = bool(req.api_key.strip() and req.secret.strip())
    if req.api_key.strip() and req.secret.strip():
        await save_credentials(
            db, pid, exchange, mode,
            api_key=req.api_key.strip(),
            secret=req.secret.strip(),
            passphrase=req.passphrase.strip() if req.passphrase else "",
            account_name=req.account_name or "Default",
        )

    await db.commit()
    await clear_cache()

    active_acc = await _get_setting(db, profile_setting_key(pid, f"{exchange}_{lane}_active_account"), "Default")
    api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, active_acc)
    connected = False

    conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
    if is_saving_new_keys and api_key and secret and mode in ("testnet", "live"):
        success, msg = exchange_manager.connect(
            conn_key,
            api_key=api_key,
            secret=secret,
            passphrase=passphrase,
            is_demo=(mode == "testnet"),
            trading_mode=mode,
            market_type=market_type,
            validate=is_saving_new_keys,
        )
        connected = success
        if not success:
            raise HTTPException(status_code=400, detail=msg)
    elif mode == "paper":
        connected = True

    resp = await _settings_response(db, pid, exchange, auto_connect=is_saving_new_keys)
    resp.connected = connected or (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
        and getattr(exchange_manager, "_market_types", {}).get(conn_key) == req.market_type
    )
    return resp

@router.get("/settings/all-configured-accounts", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_all_configured_accounts(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    
    exchanges = ["binance", "bybit", "okx", "bitget", "kucoin", "gate", "mexc", "coinbase"]
    lanes = ["testnet", "live"]
    
    results = []
    for ex in exchanges:
        for lane in lanes:
            accs = await list_accounts(db, pid, ex, lane)
            if accs:
                active_acc = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane}_active_account"), "Default")
                masks = await get_account_masks(db, pid, ex, lane, accs)
                for acc in accs:
                    has_creds = await has_credentials(db, pid, ex, lane, acc)
                    if has_creds:
                        results.append({
                            "exchange": ex,
                            "lane": lane,
                            "account_name": acc,
                            "is_active": (active_acc == acc),
                            "mask": masks.get(acc, "••••...••••")
                        })
    return results

@router.get("/settings/validate-symbol", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def validate_symbol(
    symbol: str,
    market_type: str = "futures",
    exchange: str = "",
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
):
    from app.core.exchange_manager import clean_symbol_key
    from app.app_state import exchange_manager  # type: ignore

    pid = normalize_profile_id(x_profile_id)
    clean = clean_symbol_key(symbol)
    if not clean or len(clean) < 5:
        return {"valid": False, "symbol": clean, "message": "Invalid ticker format (e.g. BTCUSDT)."}

    ex = exchange or await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
    mt = market_type or await _get_setting(db, profile_setting_key(pid, "market_type"), "futures")
    markets = exchange_manager.fetch_markets(ex, market_type=mt, search=clean.replace("USDT", ""))
    if clean in markets:
        return {"valid": True, "symbol": clean, "message": "Pair is available."}
    return {
        "valid": False,
        "symbol": clean,
        "message": f"{clean} is not listed on {ex} {mt}. Check spelling or market type.",
    }


@router.get("/settings/markets", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def list_markets(
    search: str = "",
    market_type: str = "futures",
    exchange: str = "",
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
):
    from app.app_state import exchange_manager  # type: ignore

    pid = normalize_profile_id(x_profile_id)
    ex = exchange or await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
    mt = market_type or await _get_setting(db, profile_setting_key(pid, "market_type"), "futures")
    symbols = exchange_manager.fetch_markets(ex, market_type=mt, search=search)
    return {"exchange": ex, "market_type": mt, "symbols": symbols, "count": len(symbols)}


async def get_connection_status(
    db: AsyncSession,
    profile_id: str,
    exchange: str,
    mode: str | None = None,
    auto_connect: bool = True,
):
    from app.app_state import exchange_manager
    from app.core.credentials import lane_for_mode, get_credentials, has_credentials, profile_setting_key, normalize_profile_id
    
    pid = normalize_profile_id(profile_id)
    if not mode:
        mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")
    mode = mode.lower()
    
    market_type = await _get_setting(db, profile_setting_key(pid, f"market_type_{mode}"), "")
    if not market_type:
        market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "futures")
        
    lane = lane_for_mode(mode)
    if not lane:
        lane = "live"
        
    active_acc = await _get_setting(db, profile_setting_key(pid, f"{exchange.lower()}_{lane}_active_account"), "Default")
    has_keys = await has_credentials(db, pid, exchange, lane, active_acc)
    
    conn_key = f"{exchange.lower()}:{pid}:{mode}:{market_type}"
    connected = exchange_manager.is_connected(conn_key)
    
    if auto_connect and has_keys and not connected:
        api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode if mode != "paper" else "live", active_acc)
        if api_key and secret:
            exchange_manager.connect(
                conn_key,
                api_key=api_key,
                secret=secret,
                passphrase=passphrase,
                is_demo=(mode == "testnet"),
                trading_mode=mode,
                market_type=market_type,
                validate=False,
            )


@router.get("/settings/max-leverage", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_max_leverage_api(
    symbol: str,
    exchange: str,
    market_type: str = "futures",
    mode: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
):
    from app.app_state import exchange_manager
    from app.core.credentials import normalize_profile_id
    pid = normalize_profile_id(x_profile_id)
    effective_mode = mode or "paper"
    conn_key = f"{exchange.lower()}:{pid}:{effective_mode.lower()}:{market_type.lower()}"
    try:
        # Automatically connect/restore connection if API keys exist
        await get_connection_status(db, x_profile_id, exchange=exchange, mode=mode, auto_connect=True)
        max_lev = exchange_manager.get_max_leverage(conn_key, symbol, market_type)
        return {"symbol": symbol, "max_leverage": max_lev}
    except Exception:
        try:
            max_lev = exchange_manager.get_max_leverage(conn_key, symbol, market_type)
            return {"symbol": symbol, "max_leverage": max_lev}
        except Exception:
            return {"symbol": symbol, "max_leverage": 20}



@router.post("/settings/reset", dependencies=[Depends(require_permission("can_modify_settings"))])
async def reset_settings(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
):
    """Clear API keys for the current profile's active mode only."""
    from app.app_state import exchange_manager  # type: ignore

    pid = normalize_profile_id(x_profile_id)
    exchange = await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
    mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")

    market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")
    conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
    exchange_manager.disconnect(conn_key)
    if mode in ("testnet", "live"):
        await clear_credentials(db, pid, exchange, mode)

    await db.commit()
    return await _settings_response(db, pid, exchange)


@router.post("/settings/reset-paper", dependencies=[Depends(require_permission("can_modify_settings"))])
async def reset_paper_trading(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Paper-only reset for this profile/user. Does NOT touch Demo/Live API keys."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)

    if effective_user:
        from app.database.models import UserEnvironmentBalance
        from sqlalchemy import select
        # Reset User's paper balance for spot and futures
        for mt in ("spot", "futures"):
            result = await db.execute(
                select(UserEnvironmentBalance).where(
                    UserEnvironmentBalance.user_id == effective_user.id,
                    UserEnvironmentBalance.mode == "paper",
                    UserEnvironmentBalance.market_type == mt
                )
            )
            row = result.scalar_one_or_none()
            if row:
                row.balance = 0.0
            else:
                db.add(UserEnvironmentBalance(
                    user_id=effective_user.id,
                    mode="paper",
                    market_type=mt,
                    balance=0.0
                ))
        
        # Only delete THIS user's paper trades and bots!
        await db.execute(sql_delete(Trade).where(Trade.mode == "paper", Trade.user_id == effective_user.id))
        await db.execute(sql_delete(BotConfig).where(BotConfig.mode == "paper", BotConfig.user_id == effective_user.id))
    else:
        await _set_setting(db, profile_setting_key(pid, "paper_balance_spot"), "0.0")
        await _set_setting(db, profile_setting_key(pid, "paper_balance_futures"), "0.0")
        await _set_setting(db, profile_setting_key(pid, "paper_balance"), "0.0")
        await _set_setting(db, "demo_balance", "0.0")
        await db.execute(sql_delete(Trade).where(Trade.mode == "paper"))
        await db.execute(sql_delete(BotConfig).where(BotConfig.mode == "paper"))

    await db.commit()
    return {
        "status": "reset",
        "demo_balance": 0.0,
        "message": "Paper trading fully reset — balance $0, all paper trades & bots cleared",
    }


@router.post("/settings/resume", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def resume_connection(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    from app.app_state import exchange_manager  # type: ignore

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    exchange = await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")
    mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")
    market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")

    if mode != "paper":
        from app.core.credentials import lane_for_mode
        lane = lane_for_mode(mode)
        active_acc = await _get_setting(db, profile_setting_key(pid, f"{exchange}_{lane}_active_account"), "Default")
        api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, active_acc)
        if not api_key or not secret:
            raise HTTPException(status_code=400, detail="No saved API credentials found. Please re-enter API keys.")

        conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
        success, msg = exchange_manager.connect(
            conn_key,
            api_key=api_key,
            secret=secret,
            passphrase=passphrase,
            is_demo=(mode == "testnet"),
            trading_mode=mode,
            market_type=market_type,
            validate=False,
        )

        if not success:
            raise HTTPException(status_code=503, detail=f"Reconnect failed: {msg}")

    import os
    from sqlalchemy import select
    from app.database.models import BotConfig
    query = select(BotConfig)
    if effective_user:
        query = query.where(BotConfig.user_id == effective_user.id)
    result = await db.execute(query)
    all_user_bots = [b for b in result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

    for bot in all_user_bots:
        bot.active = True

    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        for bot in all_user_bots:
            s = dict(bot.strategy_settings or {})
            s["restart_requested"] = True
            bot.strategy_settings = s
        await db.commit()
    else:
        from app.app_state import bot_engine
        for bot in all_user_bots:
            bot_engine.stop_bot(bot.id)
            bot_engine.start_bot(bot.id)

    resp = await _settings_response(db, pid, exchange)
    resp.connected = True
    return resp


@router.post("/settings/demo-balance", dependencies=[Depends(require_permission("can_modify_settings"))])
async def set_demo_balance(
    amount: float,
    mode: str | None = None,
    market_type: str | None = None,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    if amount < 0:
        raise HTTPException(status_code=400, detail="Balance cannot be negative")
    amount = round(amount, 2)
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    
    # Resolve target mode and market type
    if not mode:
        mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")
    if mode == "demo":
        mode = "testnet"
        
    if not market_type:
        market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")
        
    if mode not in ("paper", "testnet", "live") or market_type not in ("spot", "futures"):
        raise HTTPException(status_code=400, detail="Invalid trading mode or market type")

    # Save standard setting as fallback/backward compatibility
    if mode == "paper":
        await _set_setting(db, profile_setting_key(pid, f"paper_balance_{market_type}"), str(amount))
        await _set_setting(db, profile_setting_key(pid, "paper_balance"), str(amount))
        await _set_setting(db, "demo_balance", str(amount))
    elif mode == "testnet":
        await _set_setting(db, profile_setting_key(pid, f"demo_balance_{market_type}"), str(amount))

    if effective_user:
        from app.database.models import UserEnvironmentBalance
        from sqlalchemy import select
        
        result = await db.execute(
            select(UserEnvironmentBalance).where(
                UserEnvironmentBalance.user_id == effective_user.id,
                UserEnvironmentBalance.mode == mode,
                UserEnvironmentBalance.market_type == market_type
            )
        )
        row = result.scalar_one_or_none()
        if row:
            row.balance = amount
        else:
            db.add(UserEnvironmentBalance(
                user_id=effective_user.id,
                mode=mode,
                market_type=market_type,
                balance=amount
            ))
            
    await db.commit()
    return {"status": "updated", "demo_balance": amount, "mode": mode, "market_type": market_type}


@router.get("/settings/deploy-balance", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_deploy_balance(
    exchange: str = "binance",
    mode: str = "paper",
    market_type: str = "futures",
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Fetch balance for the exact exchange/mode/market selected in Deploy Bot."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    ex_id = exchange.lower().strip()
    selected_mode = mode.lower().strip()
    selected_market = market_type.lower().strip()

    if selected_mode == "paper":
      if effective_user:
          from app.api.v1.dashboard import get_user_balance
          amount = await get_user_balance(db, effective_user.id, "paper", selected_market)
      else:
          amount = float(await _get_setting(db, profile_setting_key(pid, f"paper_balance_{selected_market}"), "10000.0") or 10000.0)
      return {
          "connected": True,
          "has_keys": True,
          "exchange": ex_id,
          "mode": selected_mode,
          "market_type": selected_market,
          "total_balance": amount,
          "free_balance": amount,
          "used_balance": 0.0,
          "assets": [{"name": "USDT", "amount": amount, "percentage": 100.0}],
          "message": "Paper balance",
      }

    from app.core.credentials import lane_for_mode
    lane = lane_for_mode(selected_mode)
    if not lane:
        raise HTTPException(status_code=400, detail=f"Unsupported trading mode: {mode}")

    active_acc = await _get_setting(db, profile_setting_key(pid, f"{ex_id}_{lane}_active_account"), "Default")
    api_key, secret, passphrase = await get_credentials(db, pid, ex_id, selected_mode, active_acc)
    if not api_key or not secret:
        return {
            "connected": False,
            "has_keys": False,
            "exchange": ex_id,
            "mode": selected_mode,
            "market_type": selected_market,
            "total_balance": 0.0,
            "free_balance": 0.0,
            "used_balance": 0.0,
            "assets": [],
            "message": f"No {selected_mode} API keys configured for {ex_id.upper()}",
        }

    import asyncio
    from app.app_state import exchange_manager  # type: ignore

    conn_key = f"{ex_id}:{pid}:{selected_mode}:{selected_market}"
    already_connected = exchange_manager.is_connected(conn_key)
    current_mode = exchange_manager.get_connection_mode(conn_key)
    current_market = exchange_manager._market_types.get(conn_key)

    if not already_connected or current_mode != selected_mode or current_market != selected_market:
        success, message = exchange_manager.connect(
            conn_key,
            api_key=api_key,
            secret=secret,
            passphrase=passphrase,
            is_demo=(selected_mode == "testnet"),
            trading_mode=selected_mode,
            market_type=selected_market,
            validate=False,
        )
        if not success:
            return {
                "connected": False,
                "has_keys": True,
                "exchange": ex_id,
                "mode": selected_mode,
                "market_type": selected_market,
                "total_balance": 0.0,
                "free_balance": 0.0,
                "used_balance": 0.0,
                "assets": [],
                "message": message,
            }

    loop = asyncio.get_running_loop()
    try:
        bal = await loop.run_in_executor(None, exchange_manager.fetch_balance, conn_key, selected_market)
    except Exception as e:
        return {
            "connected": False,
            "has_keys": True,
            "exchange": ex_id,
            "mode": selected_mode,
            "market_type": selected_market,
            "total_balance": 0.0,
            "free_balance": 0.0,
            "used_balance": 0.0,
            "assets": [],
            "message": f"Balance fetch failed: {e}",
        }

    totals = bal.get("total") or {}
    frees = bal.get("free") or {}
    used = bal.get("used") or {}
    usdt_row = bal.get("USDT") or {}
    total = float(totals.get("USDT") or usdt_row.get("total") or bal.get("total_balance") or 0.0)
    free = float(frees.get("USDT") or usdt_row.get("free") or total)
    used_total = float(used.get("USDT") or usdt_row.get("used") or max(total - free, 0.0))
    
    raw_info = bal.get("info") or {}
    if ex_id == "binance" and selected_market == "futures":
        total_wallet = raw_info.get("totalMarginBalance") or raw_info.get("totalWalletBalance")
        avail_bal = raw_info.get("availableBalance")
        if total_wallet is not None:
            total = float(total_wallet)
        if avail_bal is not None:
            free = float(avail_bal)
        used_total = max(total - free, 0.0)
    assets = []
    for asset, amount in totals.items():
        try:
            amt = float(amount or 0.0)
        except Exception:
            amt = 0.0
        if amt > 0:
            assets.append({"name": asset, "amount": amt, "percentage": 0.0})

    res_data = {
        "connected": True,
        "has_keys": True,
        "exchange": ex_id,
        "mode": selected_mode,
        "market_type": selected_market,
        "total_balance": round(total, 2),
        "free_balance": round(free, 2),
        "used_balance": round(used_total, 2),
        "assets": assets[:10],
        "message": "Live balance fetched",
    }
    try:
        from app.database.redis_client import cache_set
        from app.api.v1.dashboard import _invalidate_dashboard_cache

        active_acc = await _get_setting(
            db,
            profile_setting_key(pid, f"{ex_id}_{lane}_active_account"),
            "Default",
        )
        cache_key = f"balance:{ex_id}:{selected_mode}:{selected_market}:{pid}:{active_acc}"
        lk_key = f"lk_balance:{ex_id}:{selected_mode}:{selected_market}:{pid}:{active_acc}"
        await cache_set(cache_key, res_data, ex=15)
        await cache_set(lk_key, res_data)
        await _invalidate_dashboard_cache(
            effective_user.id if effective_user else None,
            selected_mode,
            selected_market,
            pid,
        )
    except Exception:
        pass
    return res_data


@router.get("/settings/strategies")
async def list_strategies():
    """Return available strategy options for the frontend bot creation form."""
    from app.strategies.rsc_strategy_adapter import STRATEGY_OPTIONS
    return {"strategies": STRATEGY_OPTIONS}


@router.get("/settings/layout", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_dashboard_layout(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:dashboard_layout"
    layout_str = await _get_setting(db, key, "")
    import json
    if layout_str:
        try:
            return {"layout": json.loads(layout_str)}
        except Exception:
            return {"layout": None}
    return {"layout": None}


@router.post("/settings/layout", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def save_dashboard_layout(
    layout_data: dict,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:dashboard_layout"
    import json
    layout_str = json.dumps(layout_data.get("layout", []))
    await _set_setting(db, key, layout_str)
    await db.commit()
    return {"status": "saved"}


@router.get("/settings/matrix-config", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_matrix_config(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:matrix_config"
    config_str = await _get_setting(db, key, "")
    import json
    if config_str:
        try:
            return {"config": json.loads(config_str)}
        except Exception:
            return {"config": None}
    return {"config": None}


@router.post("/settings/matrix-config", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def save_matrix_config(
    config_data: dict,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:matrix_config"
    import json
    config_str = json.dumps(config_data.get("config", {}))
    await _set_setting(db, key, config_str)
    await db.commit()
    return {"status": "saved"}


@router.get("/settings/deploy-factory-config", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_deploy_factory_config(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:deploy_factory_config"
    config_str = await _get_setting(db, key, "")
    import json
    if config_str:
        try:
            return {"config": json.loads(config_str)}
        except Exception:
            return {"config": None}
    return {"config": None}


@router.post("/settings/deploy-factory-config", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def save_deploy_factory_config(
    config_data: dict,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    key = f"profile:{pid}:deploy_factory_config"
    import json
    config_str = json.dumps(config_data.get("config", {}))
    await _set_setting(db, key, config_str)
    await db.commit()
    return {"status": "saved"}



@router.get("/settings/branding")
async def get_branding_settings(db: AsyncSession = Depends(get_db)):
    branding_str = await _get_setting(db, "global:branding_settings", "")
    import json
    if branding_str:
        try:
            return {"branding": json.loads(branding_str)}
        except Exception:
            return {"branding": None}
    return {"branding": None}


@router.post("/settings/branding", dependencies=[Depends(require_permission("can_modify_settings"))])
async def save_branding_settings(
    req_data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Only hasnai3001@gmail.com can save global branding/logo settings
    if not current_user or current_user.email != "hasnai3001@gmail.com":
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Only the specific owner hasnai3001@gmail.com can change global logo and branding settings.",
        )
    key = "global:branding_settings"
    import json
    branding_str = json.dumps(req_data.get("branding", {}))
    await _set_setting(db, key, branding_str)
    await db.commit()
    return {"status": "saved"}


@router.get("/settings/backtest/{lane}", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_backtest_persistence(
    lane: str,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Retrieve database-persisted backtest form configurations and results for this profile/user."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    form_key = f"profile:{pid}:backtest_form_{lane}"
    results_key = f"profile:{pid}:backtest_results_{lane}"
    
    import json
    form_str = await _get_setting(db, form_key, "")
    results_str = await _get_setting(db, results_key, "")
    
    form_data = None
    results_data = None
    
    if form_str:
        try:
            form_data = json.loads(form_str)
        except Exception:
            pass
            
    if results_str:
        try:
            results_data = json.loads(results_str)
        except Exception:
            pass
            
    return {
        "form": form_data,
        "results": results_data
    }


@router.post("/settings/backtest/{lane}", dependencies=[Depends(require_permission("can_view_dashboard"))])
async def save_backtest_persistence(
    lane: str,
    req_data: dict,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Persist backtest form parameters and/or results on the server-side database."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)
    form_key = f"profile:{pid}:backtest_form_{lane}"
    results_key = f"profile:{pid}:backtest_results_{lane}"
    
    import json
    
    if "form" in req_data:
        form_str = json.dumps(req_data["form"])
        await _set_setting(db, form_key, form_str)
        
    if "results" in req_data:
        results_str = json.dumps(req_data["results"])
        await _set_setting(db, results_key, results_str)
        
    await db.commit()
    return {"status": "saved"}


@router.post("/settings/ram-clean", dependencies=[Depends(require_role("CEO"))])
async def ram_clean():
    """Clear CCXT exchange caches, trigger garbage collection, and release process working set to OS on Windows."""
    import psutil
    import gc
    import ctypes
    import os
    import asyncio
    from app.app_state import exchange_manager
    
    process = psutil.Process(os.getpid())
    
    # Track system-wide memory before
    sys_mem_before = psutil.virtual_memory().available / (1024 ** 2)  # MB available
    
    # 1. Clear exchange manager caches
    try:
        exchange_manager.clear_caches()
    except Exception:
        pass
        
    # 2. Trigger garbage collection
    gc.collect()
    
    # 3. Trim working sets of all processes under the current user (Node, Python, Chrome, etc.)
    try:
        current_user = process.username()
        for proc in psutil.process_iter(['pid', 'username']):
            try:
                if proc.info['username'] == current_user:
                    pid = proc.info['pid']
                    if pid != os.getpid():
                        h = ctypes.windll.kernel32.OpenProcess(0x1F0FFF, False, pid)
                        if h:
                            ctypes.windll.kernel32.SetProcessWorkingSetSize(h, -1, -1)
                            ctypes.windll.kernel32.CloseHandle(h)
            except Exception:
                pass
    except Exception:
        pass

    # 4. Force OS standby list/cache trim using non-privilege memory pressure allocation trick
    try:
        virtual_mem = psutil.virtual_memory()
        # Allocate up to 60% of available RAM (max 3GB) to force page out of unused processes
        alloc_size = int(min(virtual_mem.available * 0.6, 3 * 1024 * 1024 * 1024))
        if alloc_size > 50 * 1024 * 1024:
            temp_block = bytearray(alloc_size)
            # Write to block to commit memory physically
            temp_block[0:alloc_size:4096] = b'\x00' * (alloc_size // 4096)
            # Instantly release
            del temp_block
    except Exception:
        pass

    # 5. Garbage collect again
    gc.collect()
    
    # 6. Clean up Windows Working Set of current process at the very end
    windows_optimized = False
    try:
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        # -1, -1 tells kernel to empty process working set (RAM clean)
        ctypes.windll.kernel32.SetProcessWorkingSetSize(handle, -1, -1)
        windows_optimized = True
    except Exception:
        pass
        
    # Tiny sleep to let OS finalize pages pageout
    await asyncio.sleep(0.05)
    
    sys_mem_after = psutil.virtual_memory().available / (1024 ** 2)  # MB available
    system_freed = max(0.0, sys_mem_after - sys_mem_before)
    
    return {
        "status": "success",
        "freed_mb": round(system_freed, 2),
        "before_mb": round(sys_mem_before, 2),
        "after_mb": round(sys_mem_after, 2),
        "windows_optimized": windows_optimized,
        "message": f"System RAM cleaned up successfully. Freed {round(system_freed, 2)} MB."
    }
