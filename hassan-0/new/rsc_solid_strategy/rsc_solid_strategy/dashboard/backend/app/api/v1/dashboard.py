"""Dashboard API router — full snapshot endpoint with per-user caching."""
from __future__ import annotations

import asyncio
import hashlib
import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, Header
from sqlalchemy import func, select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.credentials import (
    get_credentials,
    has_credentials,
    normalize_profile_id,
    profile_setting_key,
)
from app.core.pnl_tracker import compute_position_pnl, compute_running_totals
from app.database.models import BotConfig, Settings, Trade, User, UserEnvironmentBalance, PendingSignal, ExchangePositionSnapshot
from app.database.schemas import (
    BalanceResponse,
    BotResponse,
    DashboardResponse,
    ModeSummaryResponse,
    PositionResponse,
    SettingsResponse,
    TradeResponse,
    PendingSignalResponse,
)
from app.database.session import get_db
from app.database.redis_client import cache_get, cache_set
from app.core.auth import get_current_user, resolve_effective_user, require_permission

logger = logging.getLogger(__name__)
router = APIRouter()


def _bot_type_label(mode: str | None, is_demo: bool | None = None) -> str:
    mode_norm = (mode or "paper").lower()
    if mode_norm == "live":
        return "Live Trading"
    if mode_norm == "testnet":
        return "Demo"
    return "Paper Trading"


def _bot_runtime_seconds(bot: BotConfig, now: datetime | None = None) -> int:
    if not bot.active or not bot.created_at:
        return 0
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    created = bot.created_at
    if created.tzinfo is not None:
        created = created.astimezone(timezone.utc).replace(tzinfo=None)
    return max(0, int((now - created).total_seconds()))

# ── Dashboard response cache ──────────────────────────────────────────────────
# Per-user, per-mode cache. TTL=3s → page navigation feels instant.
# Trade/position updates are still live (max 3s stale).
_DASHBOARD_CACHE_TTL = 3  # seconds


def _price_is_implausible(candidate: float | None, fallback: float, max_deviation: float = 0.50) -> bool:
    try:
        candidate_f = float(candidate or 0.0)
        fallback_f = float(fallback or 0.0)
    except (TypeError, ValueError):
        return True
    if candidate_f <= 0:
        return True
    if fallback_f <= 0:
        return False
    return abs(candidate_f - fallback_f) / fallback_f > max_deviation


def _prices_are_close(candidate: float, confirmed: float, tolerance: float = 0.02) -> bool:
    if candidate <= 0 or confirmed <= 0:
        return False
    return abs(confirmed - candidate) / candidate <= tolerance


def _dashboard_cache_key(user_id: int | None, mode: str, market_type: str, profile_id: str) -> str:
    uid = str(user_id or "anon")
    raw = f"dashboard:{uid}:{mode}:{market_type}:{profile_id}"
    return "cache:" + hashlib.md5(raw.encode()).hexdigest()


async def _invalidate_dashboard_cache(user_id: int | None, mode: str, market_type: str, profile_id: str) -> None:
    """Call this after trade open/close to immediately bust the cache."""
    from app.database.redis_client import get_cache
    key = _dashboard_cache_key(user_id, mode, market_type, profile_id)
    c = await get_cache()
    await c.delete(key)



async def _get_setting(db: AsyncSession, key: str, default: str = "") -> str:
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    return row.value if row and row.value else default


async def _build_settings_response(db: AsyncSession, profile_id: str = "default") -> SettingsResponse:
    from app.app_state import exchange_manager  # type: ignore
    from app.core.credentials import list_accounts, lane_for_mode, get_account_masks

    pid = normalize_profile_id(profile_id)
    exchange = (await _get_setting(db, profile_setting_key(pid, "exchange"), "binance")).lower()
    mode = await _get_setting(db, profile_setting_key(pid, "trading_mode"), "paper")
    market_type = await _get_setting(db, profile_setting_key(pid, "market_type"), "spot")

    lane = lane_for_mode(mode)
    active_acc = "Default"
    accs = ["Default"]
    account_masks = {}
    if lane:
        active_acc = await _get_setting(db, profile_setting_key(pid, f"{exchange}_{lane}_active_account"), "Default")
        accs = await list_accounts(db, pid, exchange, lane)
        if not accs:
            accs = ["Default"]
        account_masks = await get_account_masks(db, pid, exchange, lane, accs)

    has_testnet = await has_credentials(db, pid, exchange, "testnet")
    has_live = await has_credentials(db, pid, exchange, "live")
    has_current = (
        (lane == "testnet" and has_testnet)
        or (lane == "live" and has_live)
    )
    conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
    connected = True if mode == "paper" else (
        exchange_manager.is_connected(conn_key)
        and exchange_manager.get_connection_mode(conn_key) == mode
        and getattr(exchange_manager, "_market_types", {}).get(conn_key) == market_type
    )
    if mode in ("testnet", "live") and has_current and not connected:
        api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, active_acc)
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

    # ── saved_keys_status: cache for 10s to avoid 16 DB queries per poll ─────────
    # This checks has_credentials for 8 exchanges × 2 lanes = 16 queries.
    # Since keys rarely change, a 10s Redis cache eliminates this overhead.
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
        exchange=exchange,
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


async def get_user_balance(db: AsyncSession, user_id: int, mode: str, market_type: str, fallback_amount: float = 10000.0) -> float:
    result = await db.execute(
        select(UserEnvironmentBalance).where(
            UserEnvironmentBalance.user_id == user_id,
            UserEnvironmentBalance.mode == mode,
            UserEnvironmentBalance.market_type == market_type
        )
    )
    row = result.scalar_one_or_none()
    if not row:
        row = UserEnvironmentBalance(
            user_id=user_id,
            mode=mode,
            market_type=market_type,
            balance=round(fallback_amount, 2)
        )
        db.add(row)
        await db.commit()
        return round(float(row.balance), 2)
    return round(float(row.balance), 2) if row.balance is not None else round(fallback_amount, 2)


async def _update_env_balance_bg(
    exchange: str,
    mode: str,
    market_type: str,
    pid: str,
    active_acc: str,
    user_id: int | None = None,
):
    from app.database.session import AsyncSessionLocal
    from app.core.credentials import get_credentials
    from app.app_state import exchange_manager
    from app.database.redis_client import cache_set
    import ccxt
    import asyncio

    async with AsyncSessionLocal() as db:
        try:
            api_key, secret, passphrase = await get_credentials(db, pid, exchange, mode, active_acc)
            if not api_key or not secret:
                return

            conn_key = f"{exchange}:{pid}:{mode}:{market_type}"
            
            # Connect exchange_manager with conn_key
            success, message = exchange_manager.connect(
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
                logger.warning(f"[Balance BG] Connection failed for {conn_key}: {message}")
                return

            loop = asyncio.get_event_loop()
            raw = await loop.run_in_executor(
                None, exchange_manager.fetch_balance, conn_key, market_type
            )
            
            usdt_row = raw.get("USDT") or {}
            total = float((raw.get("total") or {}).get("USDT") or usdt_row.get("total") or 0.0)
            free = float((raw.get("free") or {}).get("USDT") or usdt_row.get("free") or total)
            
            raw_info = raw.get("info") or {}
            if exchange == "binance" and market_type == "futures":
                total_wallet = raw_info.get("totalMarginBalance") or raw_info.get("totalWalletBalance")
                avail_bal = raw_info.get("availableBalance")
                if total_wallet is not None:
                    total = float(total_wallet)
                if avail_bal is not None:
                    free = float(avail_bal)
            used = total - free
            assets = []
            for asset, amount in (raw.get("total") or {}).items():
                try:
                    amt = float(amount or 0.0)
                except Exception:
                    amt = 0.0
                if amt > 0:
                    assets.append({
                        "name": asset,
                        "amount": amt,
                        "percentage": round(amt * 100 / total, 2) if total else 0.0
                    })
            
            res_data = {
                "connected": True,
                "mode": mode,
                "exchange": exchange,
                "total_balance": round(total, 2),
                "free_balance": round(free, 2),
                "used_balance": round(used, 2),
                "assets": assets[:10],
            }
            
            balance_cache_key = f"balance:{exchange}:{mode}:{market_type}:{pid}:{active_acc}"
            lk_balance_key = f"lk_balance:{exchange}:{mode}:{market_type}:{pid}:{active_acc}"
            
            await cache_set(balance_cache_key, res_data, ex=15)
            await cache_set(lk_balance_key, res_data)
            
            # Invalidate the dashboard cache so that the new balance is immediately shown
            await _invalidate_dashboard_cache(user_id, mode, market_type, pid)
            logger.debug(f"[Balance BG] Successfully updated balance for {conn_key}: {round(total, 2)}")
        except Exception as e:
            logger.warning(f"[Balance BG] Failed to refresh background balance for {exchange}:{mode}:{market_type}: {e}")


async def _build_balance_response(
    db: AsyncSession,
    settings: SettingsResponse,
    user: User | None = None,
    positions: List[PositionResponse] | None = None,
    bots: List[BotResponse] | None = None,
) -> BalanceResponse:
    from app.app_state import exchange_manager  # type: ignore

    pid = settings.profile_id or "default"
    demo_balance = 0.0

    if user:
        demo_balance = await get_user_balance(db, user.id, settings.mode, settings.market_type)
        if demo_balance is None:
            demo_balance = 10000.0
    else:
        demo_bal_str = await _get_setting(db, profile_setting_key(pid, f"paper_balance_{settings.market_type}"), "")
        if not demo_bal_str:
            demo_bal_str = await _get_setting(db, profile_setting_key(pid, "paper_balance"), "")
        if not demo_bal_str:
            demo_bal_str = await _get_setting(db, "demo_balance", "10000.0")
        try:
            demo_balance = float(demo_bal_str)
        except ValueError:
            demo_balance = 10000.0

    # Fetch positions and bots if not provided
    if positions is None:
        positions = await _build_positions(
            db,
            settings.mode,
            settings.market_type,
            user,
            exchange=settings.exchange,
            profile_id=settings.profile_id
        )
    if bots is None:
        bots = await _build_bots(db, settings.mode, settings.market_type, user)
        
    unrealized_pnl = sum(float(p.unrealized_pnl or 0.0) for p in positions if p.market_type == settings.market_type)
    
    # Calculate active bots allocation (isolated by context market type)
    active_bot_ids = set()
    active_bots_allocation = 0.0
    for b in bots:
        is_active = getattr(b, "active", False) or getattr(b, "is_running", False)
        if is_active:
            active_bot_ids.add(b.id)
            if getattr(b, "market_type", None) == settings.market_type:
                strat_settings = getattr(b, "strategy_settings", {}) or {}
                alloc = float(strat_settings.get("fund_allocation") or 
                              strat_settings.get("total_fund_allocation") or 
                              strat_settings.get("account_size") or 0.0)
                active_bots_allocation += alloc

    # Calculate orphaned/manual trades cost (isolated by context market type)
    orphaned_trades_cost = 0.0
    open_spot_notional = 0.0
    for p in positions:
        if getattr(p, "market_type", None) == settings.market_type:
            size = float(getattr(p, "size", 0.0) or getattr(p, "quantity", 0.0) or 0.0)
            entry = float(getattr(p, "entry_price", 0.0) or 0.0)
            lev = float(getattr(p, "leverage", 1.0) or 1.0)
            if settings.market_type == "futures":
                bot_id_val = getattr(p, "bot_id", None)
                if bot_id_val is None or bot_id_val not in active_bot_ids:
                    orphaned_trades_cost += (size * entry) / lev
            else:
                open_spot_notional += size * entry

    # Reconciled paper total and free balances
    if settings.market_type == "spot":
        paper_total = demo_balance + open_spot_notional + unrealized_pnl
        paper_free = max(0.0, demo_balance)
        paper_used = max(0.0, paper_total - paper_free)
    else:
        paper_total = demo_balance + unrealized_pnl
        paper_free = max(0.0, demo_balance - active_bots_allocation - orphaned_trades_cost)
        paper_used = max(0.0, paper_total - paper_free)

    # Build multi-environment balance map
    all_balances = {
        "paper": {"spot": 0.0, "futures": 0.0},
        "testnet": {"spot": 0.0, "futures": 0.0},
        "live": {"spot": 0.0, "futures": 0.0}
    }

    # Fetch paper and testnet virtual balances
    if user:
        all_balances["paper"]["spot"] = await get_user_balance(db, user.id, "paper", "spot")
        all_balances["paper"]["futures"] = await get_user_balance(db, user.id, "paper", "futures")
        all_balances["testnet"]["spot"] = await get_user_balance(db, user.id, "testnet", "spot")
        all_balances["testnet"]["futures"] = await get_user_balance(db, user.id, "testnet", "futures")
    else:
        spot_bal_str = await _get_setting(db, profile_setting_key(pid, "paper_balance_spot"), "")
        if not spot_bal_str:
            spot_bal_str = await _get_setting(db, "demo_balance", "10000.0")
            
        futures_bal_str = await _get_setting(db, profile_setting_key(pid, "paper_balance_futures"), "")
        if not futures_bal_str:
            futures_bal_str = await _get_setting(db, "demo_balance", "10000.0")
            
        all_balances["paper"]["spot"] = float(spot_bal_str)
        all_balances["paper"]["futures"] = float(futures_bal_str)
        all_balances["testnet"]["spot"] = float(spot_bal_str)
        all_balances["testnet"]["futures"] = float(futures_bal_str)

    from app.core.credentials import lane_for_mode

    # Fetch cached/real balances for testnet and live CCXT modes
    for m in ("testnet", "live"):
        for mt in ("spot", "futures"):
            has_creds = await has_credentials(db, pid, settings.exchange, m)
            if has_creds:
                lane_m = lane_for_mode(m)
                active_acc_m = await _get_setting(db, profile_setting_key(pid, f"{settings.exchange}_{lane_m}_active_account"), "Default")
                c_key = f"balance:{settings.exchange}:{m}:{mt}:{pid}:{active_acc_m}"
                cached = await cache_get(c_key)
                if cached and "total_balance" in cached:
                    all_balances[m][mt] = float(cached["total_balance"])
                else:
                    lk_key = f"lk_balance:{settings.exchange}:{m}:{mt}:{pid}:{active_acc_m}"
                    lk = await cache_get(lk_key)
                    if lk and "total_balance" in lk:
                        all_balances[m][mt] = float(lk["total_balance"])
                    elif m == "testnet" and user:
                        all_balances[m][mt] = await get_user_balance(db, user.id, m, mt)
                    
                    # Cache expired! Refresh in background
                    # If this is the current active mode/market, it will be refreshed by the main update task below.
                    # Otherwise, spawn the isolated compound background task.
                    if not (m == settings.mode and mt == settings.market_type):
                        user_id = user.id if user else None
                        asyncio.create_task(
                            _update_env_balance_bg(
                                settings.exchange, m, mt, pid, active_acc_m, user_id
                            )
                        )

    if settings.mode in ("testnet", "live") and settings.connected and settings.has_keys:
        active_acc = settings.active_account or "Default"
        balance_cache_key = f"balance:{settings.exchange}:{settings.mode}:{settings.market_type}:{pid}:{active_acc}"
        lk_balance_key = f"lk_balance:{settings.exchange}:{settings.mode}:{settings.market_type}:{pid}:{active_acc}"
        
        cached_bal = await cache_get(balance_cache_key)
        if cached_bal:
            try:
                cached_bal["demo_balance"] = demo_balance
                cached_bal["all_balances"] = all_balances
                return BalanceResponse(**cached_bal)
            except Exception:
                pass

        conn_key = f"{settings.exchange}:{pid}:{settings.mode}:{settings.market_type}"
        async def _update_balance_bg():
            try:
                loop = asyncio.get_event_loop()
                raw = await loop.run_in_executor(
                    None, exchange_manager.fetch_balance, conn_key, settings.market_type
                )
                usdt_row = raw.get("USDT") or {}
                total = float((raw.get("total") or {}).get("USDT") or usdt_row.get("total") or 0.0)
                free = float((raw.get("free") or {}).get("USDT") or usdt_row.get("free") or total)
                
                raw_info = raw.get("info") or {}
                if settings.exchange == "binance" and settings.market_type == "futures":
                    total_wallet = raw_info.get("totalMarginBalance") or raw_info.get("totalWalletBalance")
                    avail_bal = raw_info.get("availableBalance")
                    if total_wallet is not None:
                        total = float(total_wallet)
                    if avail_bal is not None:
                        free = float(avail_bal)
                used = total - free
                assets = [
                    {"name": a, "amount": float(v or 0.0),
                     "percentage": round(float(v or 0.0) * 100 / total, 2) if total else 0.0}
                    for a, v in (raw.get("total") or {}).items()
                    if float(v or 0.0) > 0
                ]
                res_data = {
                    "connected": True, "mode": settings.mode, "exchange": settings.exchange,
                    "total_balance": round(total, 2), "free_balance": round(free, 2),
                    "used_balance": round(used, 2), "assets": assets[:10], "demo_balance": demo_balance,
                }
                await cache_set(balance_cache_key, res_data, ex=15)
                await cache_set(lk_balance_key, res_data)
                
                # Invalidate the dashboard cache so that the new balance is immediately shown
                user_id = user.id if user else None
                await _invalidate_dashboard_cache(user_id, settings.mode, settings.market_type, pid)
                return res_data
            except Exception as e:
                logger.warning(f"[Balance] Async balance fetch failed: {e}")
                return None

        # Check last known balance to return instantly
        lk_bal = await cache_get(lk_balance_key)
        if lk_bal:
            asyncio.create_task(_update_balance_bg())
            try:
                lk_bal["demo_balance"] = demo_balance
                lk_bal["all_balances"] = all_balances
                return BalanceResponse(**lk_bal)
            except Exception:
                pass

        # If no last-known balance exists yet, do not block page navigation on a slow
        # exchange API call. Return a fast placeholder and refresh the cache in background.
        asyncio.create_task(_update_balance_bg())
        return BalanceResponse(
            connected=True,
            mode=settings.mode,
            exchange=settings.exchange,
            total_balance=round(paper_total, 2) if settings.mode == "testnet" else 0.0,
            free_balance=round(paper_free, 2) if settings.mode == "testnet" else 0.0,
            used_balance=round(paper_used, 2) if settings.mode == "testnet" else 0.0,
            assets=[],
            demo_balance=demo_balance,
            all_balances=all_balances,
        )

    if settings.mode in ("testnet", "live"):
        return BalanceResponse(
            connected=False,
            mode=settings.mode,
            exchange=settings.exchange,
            total_balance=round(paper_total, 2) if settings.mode == "testnet" else 0.0,
            free_balance=round(paper_free, 2) if settings.mode == "testnet" else 0.0,
            used_balance=round(paper_used, 2) if settings.mode == "testnet" else 0.0,
            assets=[],
            demo_balance=demo_balance,
            all_balances=all_balances,
        )

    return BalanceResponse(
        connected=settings.connected, mode=settings.mode, exchange=settings.exchange,
        total_balance=round(paper_total, 2), free_balance=round(paper_free, 2), used_balance=round(paper_used, 2),
        assets=[{"name": "USDT", "amount": round(paper_total, 2), "percentage": 100.0}],
        demo_balance=demo_balance,
        all_balances=all_balances,
    )


async def _get_funding_rate_cached(exchange: str, symbol: str) -> float:
    from app.app_state import exchange_manager
    cache_key = f"funding_rate:{exchange}:{symbol}"
    try:
        cached = await cache_get(cache_key)
        if cached is not None:
            return float(cached)
    except Exception:
        pass
    
    try:
        loop = asyncio.get_event_loop()
        rate = await loop.run_in_executor(
            None, exchange_manager.fetch_funding_rate, exchange, symbol
        )
        await cache_set(cache_key, float(rate or 0.0), ex=180)
        return float(rate or 0.0)
    except Exception:
        return 0.0


async def _update_positions_bg(user_id: int, exchange: str, current_mode: str, profile_id: str):
    from app.database.session import AsyncSessionLocal
    from sqlalchemy import select
    from app.app_state import exchange_manager
    from app.core.exchange_manager import clean_symbol_key
    from app.database.models import ExchangePositionSnapshot
    from app.core.credentials import _get_setting, profile_setting_key
    
    try:
        conn_key = f"{exchange}:{profile_id}:{current_mode}:futures"
        connected = exchange_manager.is_connected(conn_key)
        async with AsyncSessionLocal() as bg_db:
            if not connected:
                from app.core.credentials import get_credentials, lane_for_mode
                lane = lane_for_mode(current_mode)
                active_acc = await _get_setting(bg_db, profile_setting_key(profile_id, f"{exchange}_{lane}_active_account"), "Default")
                api_key, secret, passphrase = await get_credentials(bg_db, profile_id, exchange, current_mode, active_acc)
                if api_key and secret:
                    loop = asyncio.get_event_loop()
                    success, _ = await loop.run_in_executor(
                        None,
                        lambda: exchange_manager.connect(
                            conn_key,
                            api_key=api_key,
                            secret=secret,
                            passphrase=passphrase,
                            is_demo=(current_mode == "testnet"),
                            trading_mode=current_mode,
                            market_type="futures",
                            validate=False,
                        )
                    )
                    connected = success
            if connected:
                loop = asyncio.get_event_loop()
                raw_positions = await loop.run_in_executor(None, exchange_manager.fetch_positions, conn_key)
                
                result = await bg_db.execute(
                    select(ExchangePositionSnapshot).where(
                        ExchangePositionSnapshot.user_id == user_id,
                        ExchangePositionSnapshot.exchange == exchange,
                        ExchangePositionSnapshot.mode == current_mode
                    )
                )
                existing_snaps = { (s.symbol, s.side): s for s in result.scalars().all() }
                
                seen_keys = set()
                for p in raw_positions:
                    contracts = float(p.get("contracts") or p.get("size") or p.get("positionAmt") or 0.0)
                    if contracts != 0.0:
                        symbol_cleaned = clean_symbol_key(p.get("symbol") or "")
                        side = (p.get("side") or "").upper()
                        if not side:
                            side = "LONG" if contracts > 0 else "SHORT"
                        
                        key = (symbol_cleaned, side)
                        seen_keys.add(key)
                        
                        size = abs(contracts)
                        entry_price = float(p.get("entryPrice") or p.get("entry_price") or 0.0)
                        unrealized_pnl = float(p.get("unrealizedPnl") or p.get("unrealisedPnl") or p.get("pnl") or 0.0)
                        leverage = float(p.get("leverage") or 1.0)
                        
                        if key in existing_snaps:
                            snap = existing_snaps[key]
                            snap.size = size
                            snap.entry_price = entry_price
                            snap.unrealized_pnl = unrealized_pnl
                            snap.leverage = leverage
                            snap.raw = p
                            snap.last_synced_at = datetime.utcnow()
                        else:
                            bg_db.add(ExchangePositionSnapshot(
                                user_id=user_id,
                                exchange=exchange,
                                mode=current_mode,
                                symbol=symbol_cleaned,
                                side=side,
                                size=size,
                                entry_price=entry_price,
                                unrealized_pnl=unrealized_pnl,
                                leverage=leverage,
                                raw=p,
                                last_synced_at=datetime.utcnow()
                            ))
                
                for key, snap in existing_snaps.items():
                    if key not in seen_keys:
                        await bg_db.delete(snap)
                
                if bg_db.new or bg_db.dirty or bg_db.deleted:
                    await bg_db.commit()
                
                await _invalidate_dashboard_cache(user_id, current_mode, "futures", profile_id)
    except Exception as bg_err:
        logger.warning(f"[Dashboard BG] Position sync background task failed: {bg_err}")


async def _build_positions(
    db: AsyncSession,
    current_mode: str = "paper",
    current_market_type: str | None = "spot",
    user: User | None = None,
    exchange: str = "binance",
    profile_id: str = "default",
) -> List[PositionResponse]:
    from app.app_state import exchange_manager  # type: ignore
    from app.core.exchange_manager import clean_symbol_key
    from app.core.pnl_tracker import compute_position_pnl

    async def get_fast_price(exchange_id: str, symbol: str, market_type: str, fallback: float) -> float:
        from app.database.redis_client import get_realtime_price

        async def confirm_or_fallback(candidate: float | None) -> float | None:
            if not _price_is_implausible(candidate, fallback):
                return float(candidate)
            if not candidate:
                return None
            try:
                ex_id = exchange_id.lower().split(":")[0]
                loop = asyncio.get_event_loop()
                ticker = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_ticker(ex_id, symbol, market_type)
                )
                confirmed = float(ticker.get("last") or ticker.get("close") or 0.0)
                candidate_f = float(candidate)
                if not _price_is_implausible(confirmed, fallback):
                    return confirmed
                if _prices_are_close(candidate_f, confirmed):
                    return confirmed
            except Exception as e:
                logger.warning(f"Price sanity check failed for {symbol}: {e}")
            logger.warning(
                "Rejected implausible cached price for %s/%s: price=%s fallback=%s",
                symbol,
                market_type,
                candidate,
                fallback,
            )
            return None

        try:
            ex_id = exchange_id.lower().split(":")[0]
            price = await get_realtime_price(ex_id, symbol, market_type)
            checked = await confirm_or_fallback(price)
            if checked is not None:
                return checked
            if hasattr(exchange_manager, "fetch_price"):
                import asyncio
                loop = asyncio.get_event_loop()
                price = await loop.run_in_executor(
                    None, lambda: exchange_manager.fetch_price(ex_id, symbol, market_type)
                )
                checked = await confirm_or_fallback(price)
                if checked is not None:
                    return checked
        except Exception as e:
            logger.warning(f"Error in get_fast_price helper: {e}")
        return fallback

    # 1. Fetch DB open trades
    query = select(Trade).where(
        Trade.status == "OPEN",
        Trade.mode == current_mode,
    )
    if current_market_type and current_market_type != "combined":
        query = query.where(Trade.market_type == current_market_type)
    if user:
        query = query.where(Trade.user_id == user.id)
    result = await db.execute(query)
    open_trades = result.scalars().all()
    open_bot_ids = sorted({int(t.bot_id) for t in open_trades if t.bot_id is not None})
    bot_settings_by_id: dict[int, dict] = {}
    bot_names_by_id: dict[int, str] = {}
    if open_bot_ids:
        bot_result = await db.execute(select(BotConfig.id, BotConfig.name, BotConfig.strategy_settings).where(BotConfig.id.in_(open_bot_ids)))
        bot_rows = bot_result.fetchall()
        bot_settings_by_id = {int(row.id): (row.strategy_settings or {}) for row in bot_rows}
        bot_names_by_id = {int(row.id): (row.name or f"Bot #{row.id}") for row in bot_rows}

    def _trade_source(trade: Trade) -> dict:
        snap = trade.strategy_snapshot or {}
        settings = snap.get("settings") if isinstance(snap.get("settings"), dict) else bot_settings_by_id.get(int(trade.bot_id or 0), {})
        strategy_id = snap.get("strategy_id") or settings.get("strategy_id")
        return {
            "bot_id": snap.get("bot_id") or trade.bot_id,
            "bot_name": snap.get("bot_name") or bot_names_by_id.get(int(trade.bot_id or 0)),
            "strategy_id": strategy_id,
            "strategy_ids": snap.get("strategy_ids") or settings.get("strategy_ids") or ([strategy_id] if strategy_id else []),
            "timeframe": snap.get("timeframe") or trade.timeframe,
            "mode": snap.get("mode") or trade.mode,
            "market_type": snap.get("market_type") or trade.market_type,
            "exchange": snap.get("exchange") or trade.exchange,
            "settings": settings,
        }

    def _positive_setting(settings: dict, *keys: str) -> float | None:
        for key in keys:
            raw = settings.get(key)
            if raw is None or raw == "":
                continue
            try:
                value = float(raw)
            except (TypeError, ValueError):
                continue
            if value > 0:
                return value
        return None

    def _allocation_pnl_pct(trade: Trade, pnl_usd: float, fallback_pct: float = 0.0) -> float:
        settings = bot_settings_by_id.get(int(trade.bot_id or 0), {})
        capital = _positive_setting(
            settings,
            "fund_allocation",
            "max_fund_allocation",
            "allowed_trading_capital",
            "allocated_size",
            "account_size",
        )
        if capital and capital > 0:
            return round((float(pnl_usd) / capital) * 100.0, 4)
        return fallback_pct

    # 2. Fetch exchange positions if not paper. Prefer the worker-synced DB snapshot
    # so the dashboard stays fast; trigger a background sync if stale or missing.
    exchange_positions_by_symbol = {}
    if current_mode in ("testnet", "live"):
        try:
            if user:
                # Retrieve any snapshot from the last 24 hours to render page instantly
                fresh_after = datetime.utcnow() - timedelta(hours=24)
                snapshot_result = await db.execute(
                    select(ExchangePositionSnapshot).where(
                        ExchangePositionSnapshot.user_id == user.id,
                        ExchangePositionSnapshot.exchange == exchange,
                        ExchangePositionSnapshot.mode == current_mode,
                        ExchangePositionSnapshot.last_synced_at >= fresh_after,
                    )
                )
                snaps = snapshot_result.scalars().all()
                
                # Check if we need to refresh in background (if snapshot is missing or older than 30s)
                needs_refresh = True
                if snaps:
                    max_synced = max(s.last_synced_at for s in snaps)
                    if datetime.utcnow() - max_synced < timedelta(seconds=30):
                        needs_refresh = False
                
                if needs_refresh:
                    asyncio.create_task(_update_positions_bg(user.id, exchange, current_mode, profile_id))

                for snap in snaps:
                    contracts = float(snap.size or 0.0)
                    if contracts == 0.0:
                        continue
                    raw = snap.raw if isinstance(snap.raw, dict) else {}
                    raw_info = raw.get("info") if isinstance(raw.get("info"), dict) else raw
                    mark_price = (
                        raw.get("markPrice")
                        or raw.get("mark_price")
                        or raw_info.get("markPrice")
                        or raw_info.get("mark_price")
                        or snap.entry_price
                    )
                    unrealized_pct = (
                        raw.get("percentage")
                        or raw.get("unrealized_pnl_pct")
                        or raw_info.get("percentage")
                        or raw_info.get("unRealizedProfitPct")
                        or 0.0
                    )
                    symbol_cleaned = clean_symbol_key(snap.symbol or "")
                    side = (snap.side or "").upper()
                    exchange_positions_by_symbol[(symbol_cleaned, side)] = {
                        "contracts": contracts,
                        "entryPrice": snap.entry_price,
                        "markPrice": mark_price,
                        "unrealizedPnl": snap.unrealized_pnl or 0.0,
                        "percentage": unrealized_pct,
                        "leverage": snap.leverage or 1.0,
                        "info": raw_info or {},
                        "datetime": snap.last_synced_at.isoformat() if snap.last_synced_at else None,
                    }
        except Exception as e:
            logger.warning(f"Failed to fetch exchange positions in _build_positions: {e}")

    # 3. Match DB trades with exchange positions
    positions = []
    emitted_trade_ids = set()
    open_trades_by_symbol_side = {}
    open_trades_by_symbol = {}
    for trade in open_trades:
        symbol_cleaned = clean_symbol_key(trade.symbol or "")
        side = "LONG" if str(trade.side).upper() == "BUY" else "SHORT"
        open_trades_by_symbol_side[(symbol_cleaned, side)] = trade
        open_trades_by_symbol.setdefault(symbol_cleaned, trade)

    for trade in open_trades:
        symbol_cleaned = clean_symbol_key(trade.symbol or "")
        side = "LONG" if str(trade.side).upper() == "BUY" else "SHORT"
        key = (symbol_cleaned, side)

        # Get cached funding rate
        funding_rate = 0.0
        if trade.market_type == "futures":
            funding_rate = await _get_funding_rate_cached(exchange, trade.symbol)

        if current_mode in ("testnet", "live") and trade.market_type == "futures":
            if key in exchange_positions_by_symbol:
                ep = exchange_positions_by_symbol.pop(key)
                contracts = abs(float(ep.get("contracts") or ep.get("size") or trade.quantity))
                entry_price = float(ep.get("entryPrice") or ep.get("entry_price") or trade.entry_price)
                mark_price = float(ep.get("markPrice") or ep.get("mark_price") or entry_price)
                unrealized_pnl = float(ep.get("unrealizedPnl") or ep.get("unrealized_pnl") or 0.0)
                exchange_unrealized_pct = float(ep.get("percentage") or ep.get("unrealized_pnl_pct") or 0.0)
                unrealized_pct = _allocation_pnl_pct(trade, unrealized_pnl, exchange_unrealized_pct)
                leverage = float(ep.get("leverage") or trade.leverage or 1.0)

                if abs(float(trade.quantity or 0.0) - contracts) > 1e-5:
                    old_qty = float(trade.quantity or 0.0)
                    trade.quantity = contracts
                    trade.filled_quantity = contracts
                    trade.entry_price = entry_price
                    trade.leverage = leverage
                    trade.risk_amount_usd = abs(entry_price - float(trade.stop_loss)) * contracts
                    trade.reconciliation_status = "MATCHED"
                    trade.reconciled_at = datetime.utcnow()
                    trade.drift_reason = f"Dashboard exchange sync corrected size: DB={old_qty}, Exchange={contracts}"
                    trade.drift_resolved_at = datetime.utcnow()
                    db.add(trade)
                    await db.commit()

                sl = float(trade.stop_loss)
                tp = float(trade.take_profit)
                sl_dist = abs(entry_price - sl)
                tp_dist = abs(tp - entry_price)
                rr = round(tp_dist / sl_dist, 2) if sl_dist > 0 else 0.0
                risk_amount = sl_dist * contracts
                unrealized_rr = round(unrealized_pnl / risk_amount, 4) if risk_amount > 0 else 0.0

                raw_info = ep.get("info") or {}
                adl_val = raw_info.get("adlQuantile") or raw_info.get("adlRank") or 0
                try:
                    adl_risk = int(adl_val)
                except (ValueError, TypeError):
                    adl_risk = 1
                if adl_val == raw_info.get("adlQuantile") and adl_risk in (0, 1, 2, 3, 4):
                    adl_risk += 1
                if adl_risk < 1:
                    adl_risk = 1

                positions.append(
                    PositionResponse(
                        id=trade.id,
                        pair=symbol_cleaned,
                        side=side,
                        direction=trade.direction or side,
                        size=contracts,
                        leverage=leverage,
                        entry_price=round(entry_price, 6),
                        stop_loss=round(sl, 6),
                        take_profit=round(tp, 6),
                        mark_price=round(mark_price, 6),
                        unrealized_pnl=round(unrealized_pnl, 2),
                        unrealized_rr=unrealized_rr,
                        unrealized_pnl_pct=round(unrealized_pct, 2),
                        risk_reward=rr,
                        status="OPEN",
                        mode=current_mode,
                        market_type=trade.market_type,
                        opened_at=trade.opened_at.isoformat() if trade.opened_at else None,
                        bot_id=trade.bot_id,
                        bot_name=_trade_source(trade).get("bot_name"),
                        timeframe=_trade_source(trade).get("timeframe"),
                        strategy_id=_trade_source(trade).get("strategy_id"),
                        strategy_name=_trade_source(trade).get("strategy_id"),
                        trade_source=_trade_source(trade),
                        reconciliation_status=trade.reconciliation_status or "MATCHED",
                        reconciled_at=trade.reconciled_at.isoformat() if trade.reconciled_at else None,
                        exchange_tp_order_id=trade.exchange_tp_order_id,
                        exchange_sl_order_id=trade.exchange_sl_order_id,
                        tp_sl_verified_at=trade.tp_sl_verified_at.isoformat() if trade.tp_sl_verified_at else None,
                        tp_sl_recovery_count=trade.tp_sl_recovery_count,
                        funding_rate=funding_rate,
                        adl_risk=adl_risk,
                        notes=trade.notes,
                    )
                )
                emitted_trade_ids.add(trade.id)
            else:
                try:
                    t_ex = (trade.exchange or "binance").lower()
                    mark_price = await get_fast_price(t_ex, trade.symbol, trade.market_type or current_market_type or "spot", float(trade.entry_price))

                    pnl_data = compute_position_pnl(trade, mark_price)
                    entry = float(trade.entry_price)
                    sl = float(trade.stop_loss)
                    tp = float(trade.take_profit)
                    sl_dist = abs(entry - sl)
                    tp_dist = abs(tp - entry)
                    rr = round(tp_dist / sl_dist, 2) if sl_dist > 0 else 0.0

                    positions.append(
                        PositionResponse(
                            id=trade.id,
                            pair=symbol_cleaned,
                            side=side,
                            direction=trade.direction or side,
                            size=float(trade.quantity or 0.0),
                            leverage=float(trade.leverage or 1.0),
                            entry_price=round(entry, 6),
                            stop_loss=round(sl, 6),
                            take_profit=round(tp, 6),
                            mark_price=pnl_data["mark_price"],
                            unrealized_pnl=pnl_data["unrealized_pnl"],
                            unrealized_rr=pnl_data["unrealized_rr"],
                            unrealized_pnl_pct=_allocation_pnl_pct(trade, pnl_data["unrealized_pnl"], pnl_data["unrealized_pct"]),
                            risk_reward=rr,
                            status="OPEN",
                            mode=current_mode,
                            market_type=trade.market_type,
                            opened_at=trade.opened_at.isoformat() if trade.opened_at else None,
                            bot_id=trade.bot_id,
                            bot_name=_trade_source(trade).get("bot_name"),
                            timeframe=_trade_source(trade).get("timeframe"),
                            strategy_id=_trade_source(trade).get("strategy_id"),
                            strategy_name=_trade_source(trade).get("strategy_id"),
                            trade_source=_trade_source(trade),
                            reconciliation_status=trade.reconciliation_status or "MISMATCHED",
                            reconciled_at=trade.reconciled_at.isoformat() if trade.reconciled_at else None,
                            exchange_tp_order_id=trade.exchange_tp_order_id,
                            exchange_sl_order_id=trade.exchange_sl_order_id,
                            tp_sl_verified_at=trade.tp_sl_verified_at.isoformat() if trade.tp_sl_verified_at else None,
                            tp_sl_recovery_count=trade.tp_sl_recovery_count,
                            funding_rate=funding_rate,
                            adl_risk=1,
                            notes=trade.notes,
                        )
                    )
                    emitted_trade_ids.add(trade.id)
                except Exception as ex_err:
                    logger.warning(f"Failed to build mismatched position for trade {trade.id}: {ex_err}")
        else:
            t_ex = (trade.exchange or "binance").lower()
            mark_price = await get_fast_price(t_ex, trade.symbol, trade.market_type or current_market_type or "spot", float(trade.entry_price))

            pnl_data = compute_position_pnl(trade, mark_price)
            entry = float(trade.entry_price)
            sl = float(trade.stop_loss)
            tp = float(trade.take_profit)
            sl_dist = abs(entry - sl)
            tp_dist = abs(tp - entry)
            rr = round(tp_dist / sl_dist, 2) if sl_dist > 0 else 0.0

            positions.append(
                PositionResponse(
                    id=trade.id,
                    pair=trade.symbol,
                    side=side,
                    direction=trade.direction or side,
                    size=float(trade.quantity or 0.0),
                    leverage=float(trade.leverage or 1.0),
                    entry_price=round(entry, 6),
                    stop_loss=round(sl, 6),
                    take_profit=round(tp, 6),
                    mark_price=pnl_data["mark_price"],
                    unrealized_pnl=pnl_data["unrealized_pnl"],
                    unrealized_rr=pnl_data["unrealized_rr"],
                    unrealized_pnl_pct=_allocation_pnl_pct(trade, pnl_data["unrealized_pnl"], pnl_data["unrealized_pct"]),
                    risk_reward=rr,
                    status="OPEN",
                    mode=trade.mode or "paper",
                    market_type=trade.market_type,
                    opened_at=trade.opened_at.isoformat() if trade.opened_at else None,
                    bot_id=trade.bot_id,
                    bot_name=_trade_source(trade).get("bot_name"),
                    timeframe=_trade_source(trade).get("timeframe"),
                    strategy_id=_trade_source(trade).get("strategy_id"),
                    strategy_name=_trade_source(trade).get("strategy_id"),
                    trade_source=_trade_source(trade),
                    reconciliation_status=trade.reconciliation_status or "MATCHED",
                    reconciled_at=trade.reconciled_at.isoformat() if trade.reconciled_at else None,
                    exchange_tp_order_id=trade.exchange_tp_order_id,
                    exchange_sl_order_id=trade.exchange_sl_order_id,
                    tp_sl_verified_at=trade.tp_sl_verified_at.isoformat() if trade.tp_sl_verified_at else None,
                    tp_sl_recovery_count=trade.tp_sl_recovery_count,
                    funding_rate=funding_rate,
                    adl_risk=1,
                    notes=trade.notes,
                )
            )
            emitted_trade_ids.add(trade.id)

    idx = 1
    for key, ep in exchange_positions_by_symbol.items():
        symbol_cleaned, side = key
        contracts = abs(float(ep.get("contracts") or ep.get("size") or 0.0))
        if contracts == 0.0:
            continue
        entry_price = float(ep.get("entryPrice") or ep.get("entry_price") or 0.0)
        mark_price = float(ep.get("markPrice") or ep.get("mark_price") or entry_price)
        unrealized_pnl = float(ep.get("unrealizedPnl") or ep.get("unrealized_pnl") or 0.0)
        exchange_unrealized_pct = float(ep.get("percentage") or ep.get("unrealized_pnl_pct") or 0.0)
        unrealized_pct = exchange_unrealized_pct
        leverage = float(ep.get("leverage") or 1.0)
        opened_at_str = ep.get("datetime")
        
        funding_rate = 0.0
        if current_market_type == "futures":
            funding_rate = await _get_funding_rate_cached(exchange, symbol_cleaned)

        raw_info = ep.get("info") or {}
        adl_val = raw_info.get("adlQuantile") or raw_info.get("adlRank") or 0
        try:
            adl_risk = int(adl_val)
        except (ValueError, TypeError):
            adl_risk = 1
        if adl_val == raw_info.get("adlQuantile") and adl_risk in (0, 1, 2, 3, 4):
            adl_risk += 1
        if adl_risk < 1:
            adl_risk = 1

        matching_trade = open_trades_by_symbol_side.get(key) or open_trades_by_symbol.get(symbol_cleaned)
        if matching_trade and matching_trade.id not in emitted_trade_ids:
            unrealized_pct = _allocation_pnl_pct(matching_trade, unrealized_pnl, exchange_unrealized_pct)
            sl = float(matching_trade.stop_loss or 0.0)
            tp = float(matching_trade.take_profit or 0.0)
            sl_dist = abs(entry_price - sl)
            tp_dist = abs(tp - entry_price)
            rr = round(tp_dist / sl_dist, 2) if sl_dist > 0 else 0.0
            risk_amount = sl_dist * contracts
            unrealized_rr = round(unrealized_pnl / risk_amount, 4) if risk_amount > 0 else 0.0

            positions.append(
                PositionResponse(
                    id=matching_trade.id,
                    pair=symbol_cleaned,
                    side=side,
                    direction=matching_trade.direction or side,
                    size=contracts,
                    leverage=leverage,
                    entry_price=round(entry_price, 6),
                    stop_loss=round(sl, 6),
                    take_profit=round(tp, 6),
                    mark_price=round(mark_price, 6),
                    unrealized_pnl=round(unrealized_pnl, 2),
                    unrealized_rr=unrealized_rr,
                    unrealized_pnl_pct=round(unrealized_pct, 2),
                    risk_reward=rr,
                    status="OPEN",
                    mode=current_mode,
                    market_type=matching_trade.market_type or "futures",
                    opened_at=matching_trade.opened_at.isoformat() if matching_trade.opened_at else opened_at_str,
                    bot_id=matching_trade.bot_id,
                    bot_name=_trade_source(matching_trade).get("bot_name"),
                    timeframe=_trade_source(matching_trade).get("timeframe"),
                    strategy_id=_trade_source(matching_trade).get("strategy_id"),
                    strategy_name=_trade_source(matching_trade).get("strategy_id"),
                    trade_source=_trade_source(matching_trade),
                    reconciliation_status=matching_trade.reconciliation_status or "MATCHED",
                    reconciled_at=matching_trade.reconciled_at.isoformat() if matching_trade.reconciled_at else None,
                    exchange_tp_order_id=matching_trade.exchange_tp_order_id,
                    exchange_sl_order_id=matching_trade.exchange_sl_order_id,
                    tp_sl_verified_at=matching_trade.tp_sl_verified_at.isoformat() if matching_trade.tp_sl_verified_at else None,
                    tp_sl_recovery_count=matching_trade.tp_sl_recovery_count,
                    funding_rate=funding_rate,
                    adl_risk=adl_risk,
                    notes=matching_trade.notes,
                )
            )
            emitted_trade_ids.add(matching_trade.id)
            continue
        
        positions.append(
            PositionResponse(
                id=-100 - idx,
                pair=symbol_cleaned,
                side=side,
                direction=side,
                size=contracts,
                leverage=leverage,
                entry_price=round(entry_price, 6),
                stop_loss=0.0,
                take_profit=0.0,
                mark_price=round(mark_price, 6),
                unrealized_pnl=round(unrealized_pnl, 2),
                unrealized_rr=0.0,
                unrealized_pnl_pct=round(unrealized_pct, 2),
                risk_reward=0.0,
                status="OPEN",
                mode=current_mode,
                market_type="futures",
                opened_at=opened_at_str,
                bot_id=None,
                bot_name="User Manual Open",
                timeframe="Exchange Direct",
                strategy_id="manual",
                strategy_name="Manual Trade (USER)",
                trade_source={
                    "bot_name": "User Manual Open",
                    "timeframe": "Exchange Direct",
                    "strategy_id": "manual",
                    "strategy_name": "Manual Trade (USER)"
                },
                reconciliation_status="UNTRACKED",
                reconciled_at=datetime.utcnow().isoformat(),
                funding_rate=funding_rate,
                adl_risk=adl_risk,
                notes="This position was opened manually on the exchange by the user.",
            )
        )
        idx += 1

    return positions


async def _build_bots(db: AsyncSession, current_mode: str = "paper", current_market_type: str = "spot", user: User | None = None) -> List[BotResponse]:
    from app.app_state import bot_engine  # type: ignore
    from sqlalchemy import func, case
    
    query = select(BotConfig).where(
        BotConfig.mode == current_mode,
        BotConfig.hidden_from_history_at.is_(None),
    )
    if user:
        query = query.where(BotConfig.user_id == user.id)
    query = query.order_by(BotConfig.id.desc())
    result = await db.execute(query)
    bots = [b for b in result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]
    
    # Retrieve aggregated trade stats for these bots
    stats_query = select(
        Trade.bot_id,
        func.sum(Trade.net_pnl).label("profit"),
        func.sum(case((Trade.status == "WIN", 1), else_=0)).label("wins"),
        func.count(Trade.id).label("total")
    ).where(
        Trade.mode == current_mode,
        Trade.status.in_(["WIN", "LOSS"])
    )
    if user:
        stats_query = stats_query.where(Trade.user_id == user.id)
    stats_query = stats_query.group_by(Trade.bot_id)
    
    stats_res = await db.execute(stats_query)
    bot_stats = {row.bot_id: row for row in stats_res.fetchall() if row.bot_id is not None}
    
    import os
    res = []
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    for b in bots:
        stat = bot_stats.get(b.id)
        profit_usd = float(stat.profit) if stat and stat.profit is not None else 0.0
        wins = int(stat.wins) if stat and stat.wins is not None else 0
        total = int(stat.total) if stat and stat.total is not None else 0
        win_rate_pct = round(wins / total * 100, 2) if total > 0 else 0.0
        
        res.append(
            BotResponse(
                id=b.id, name=b.name, exchange=b.exchange, symbol=b.symbol,
                timeframe=b.timeframe, mode=b.mode, market_type=b.market_type or "spot",
                active=b.active, is_running=b.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else bot_engine.is_running(b.id),
                strategy_settings=b.strategy_settings or {},
                created_at=b.created_at.isoformat() if b.created_at else None,
                profit_usd=profit_usd,
                pnl_usd=profit_usd,
                win_rate_pct=win_rate_pct,
                bot_type=_bot_type_label(b.mode, b.is_demo),
                runtime_seconds=_bot_runtime_seconds(b, now),
            )
        )
    return res


async def _build_notifications(db: AsyncSession, current_mode: str = "paper", current_market_type: str = "spot", user: User | None = None) -> List[Dict[str, Any]]:
    query = select(Trade).where(Trade.status.in_(["WIN", "LOSS"]), Trade.mode == current_mode)
    if user:
        query = query.where(Trade.user_id == user.id)
    query = query.order_by(Trade.closed_at.desc()).limit(10)
    result = await db.execute(query)
    closed = result.scalars().all()
    notes = []
    for t in closed:
        notes.append({
            "id": t.id,
            "symbol": t.symbol,
            "side": t.direction or t.side,
            "status": t.status,
            "pnl": t.net_pnl,
            "time": t.closed_at.isoformat() if t.closed_at else "",
        })
    return notes


async def _build_mode_summaries(
    db: AsyncSession,
    exchange: str,
    user: User | None,
    profile_id: str = "default",
) -> List[ModeSummaryResponse]:
    """Build compact mode cards for the rotating P&L HUD.
    Cached for 5s per user+exchange — avoids 20+ DB queries on every poll tick.
    """
    from app.app_state import bot_engine  # type: ignore

    # ── 5-second cache: mode summaries don't need sub-second freshness ────────
    uid_str = str(user.id) if user else "anon"
    _summary_cache_key = f"mode_summaries:{uid_str}:{exchange}:{profile_id}"
    cached_summaries = await cache_get(_summary_cache_key)
    if cached_summaries is not None:
        try:
            return [ModeSummaryResponse(**s) for s in cached_summaries]
        except Exception:
            pass  # Deserialization failed, rebuild below

    mode_labels = {
        "paper": "Paper Trading",
        "testnet": "Demo Trading",
        "live": "Live Trading",
    }
    summaries: List[ModeSummaryResponse] = []

    for mode_name, label in mode_labels.items():
        all_positions: List[PositionResponse] = []
        market_types_seen: set[str] = set()
        bots_query = select(BotConfig).where(
            BotConfig.mode == mode_name,
            BotConfig.hidden_from_history_at.is_(None),
        )
        if user:
            bots_query = bots_query.where(or_(BotConfig.user_id == user.id, BotConfig.user_id.is_(None)))
        bots_result = await db.execute(bots_query)
        bot_rows = [b for b in bots_result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]
        import os
        embed_worker = os.getenv("RSC_EMBED_WORKER", "1").lower() not in ("0", "false", "no")
        running_bots = sum(1 for b in bot_rows if (b.active if not embed_worker else bot_engine.is_running(b.id)))
        bot_market_types = {str(b.market_type or "spot").lower() for b in bot_rows}
        market_types_seen.update(bot_market_types)

        for market_name in ("spot", "futures"):
            open_query = select(func.count(Trade.id)).where(
                Trade.mode == mode_name,
                Trade.status == "OPEN",
                Trade.market_type == market_name,
            )
            if user:
                open_query = open_query.where(Trade.user_id == user.id)
            open_result = await db.execute(open_query)
            has_open_trades = int(open_result.scalar() or 0) > 0
            has_market_bot = market_name in bot_market_types
            if not has_open_trades and not has_market_bot:
                continue

            try:
                market_positions = await _build_positions(
                    db,
                    mode_name,
                    market_name,
                    user,
                    exchange=exchange,
                    profile_id=profile_id,
                )
                all_positions.extend(market_positions)
                if market_positions:
                    market_types_seen.add(market_name)
            except Exception as e:
                logger.warning(f"Failed to build {mode_name}/{market_name} summary positions: {e}")

        totals = compute_running_totals([
            {"unrealized_pnl": p.unrealized_pnl, "unrealized_rr": p.unrealized_rr}
            for p in all_positions
        ])
        long_positions = sum(1 for p in all_positions if str(p.side).upper() == "LONG")
        short_positions = sum(1 for p in all_positions if str(p.side).upper() == "SHORT")
        rr_values = [float(p.risk_reward or 0.0) for p in all_positions if float(p.risk_reward or 0.0) > 0]
        avg_risk_reward = (sum(rr_values) / len(rr_values)) if rr_values else 0.0

        realized_query = select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
            Trade.mode == mode_name,
            Trade.status.in_(["WIN", "LOSS"]),
        )
        if user:
            realized_query = realized_query.where(Trade.user_id == user.id)
        realized_result = await db.execute(realized_query)
        realized_pnl = float(realized_result.scalar() or 0.0)

        wins_query = select(func.count(Trade.id)).where(Trade.mode == mode_name, Trade.status == "WIN")
        losses_query = select(func.count(Trade.id)).where(Trade.mode == mode_name, Trade.status == "LOSS")
        if user:
            wins_query = wins_query.where(Trade.user_id == user.id)
            losses_query = losses_query.where(Trade.user_id == user.id)
        wins_result = await db.execute(wins_query)
        losses_result = await db.execute(losses_query)
        win_trades = int(wins_result.scalar() or 0)
        loss_trades = int(losses_result.scalar() or 0)
        closed_count = win_trades + loss_trades
        win_rate = (win_trades / closed_count * 100.0) if closed_count > 0 else 0.0

        last_query = select(Trade).where(Trade.mode == mode_name, Trade.status.in_(["WIN", "LOSS"]))
        if user:
            last_query = last_query.where(Trade.user_id == user.id)
        last_result = await db.execute(last_query.order_by(Trade.closed_at.desc(), Trade.id.desc()).limit(1))
        last_trade = last_result.scalar_one_or_none()

        balance_query = select(func.coalesce(func.sum(UserEnvironmentBalance.balance), 0.0)).where(
            UserEnvironmentBalance.mode == mode_name
        )
        if user:
            balance_query = balance_query.where(UserEnvironmentBalance.user_id == user.id)
        balance_result = await db.execute(balance_query)
        total_account = float(balance_result.scalar() or 0.0)
        if mode_name == "paper" and total_account <= 0:
            total_account = 10000.0

        exposure_usd = sum(
            abs(float(p.size or 0.0) * float(p.mark_price or p.entry_price or 0.0))
            for p in all_positions
        )
        exposure_pct = (exposure_usd / total_account * 100.0) if total_account > 0 else 0.0

        summaries.append(
            ModeSummaryResponse(
                mode=mode_name,
                label=label,
                running_pnl_usd=totals["running_pnl_usd"],
                running_pnl_rr=totals["running_pnl_rr"],
                realized_pnl_usd=round(realized_pnl, 4),
                total_account=round(total_account, 2),
                open_positions=len(all_positions),
                long_positions=long_positions,
                short_positions=short_positions,
                running_bots=running_bots,
                total_bots=len(bot_rows),
                win_trades=win_trades,
                loss_trades=loss_trades,
                win_rate=round(win_rate, 2),
                avg_risk_reward=round(avg_risk_reward, 2),
                exposure_usd=round(exposure_usd, 2),
                exposure_pct=round(exposure_pct, 2),
                last_trade_pnl=round(float(last_trade.net_pnl or 0.0), 4) if last_trade else None,
                last_trade_symbol=last_trade.symbol if last_trade else None,
                last_trade_status=last_trade.status if last_trade else None,
                market_types=sorted(market_types_seen),
            )
        )

    # Store result in 5s cache
    try:
        await cache_set(_summary_cache_key, [s.model_dump(mode="json") for s in summaries], ex=5)
    except Exception:
        pass

    return summaries


@router.get("/dashboard", response_model=DashboardResponse, dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Full dashboard snapshot: settings, balance, positions, trades, bots, PnL.
    All data is filtered by the current trading mode (paper/testnet/live).
    ADMIN/CEO: pass X-Impersonate-User-Id header to view any user's dashboard.
    Response is cached per-user for 3 seconds — page navigation is instant.
    """
    # Resolve effective user (impersonation support for ADMIN/CEO)
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)

    pid = f"u_{effective_user.id}" if effective_user else normalize_profile_id(x_profile_id)

    # ── Try cache first ───────────────────────────────────────────────────────
    cfg_quick = await _build_settings_response(db, pid)
    logger.debug("Dashboard settings snapshot: %s", cfg_quick.model_dump())
    current_mode = cfg_quick.mode or "paper"
    current_market_type = cfg_quick.market_type or "spot"
    user_id = effective_user.id if effective_user else None
    cache_key = _dashboard_cache_key(user_id, current_mode, current_market_type, pid)

    cached_raw = await cache_get(cache_key)
    if cached_raw is not None:
        try:
            return DashboardResponse(**cached_raw)
        except Exception:
            pass  # Cache deserialization failed — rebuild below

    # ── Cache miss: build full payload ────────────────────────────────────────
    cfg = cfg_quick  # already built above
    positions = await _build_positions(
        db,
        current_mode,
        "combined",
        effective_user,
        exchange=cfg.exchange,
        profile_id=pid
    )
    bots = await _build_bots(db, current_mode, current_market_type, effective_user)
    balance = await _build_balance_response(db, cfg, effective_user, positions=positions, bots=bots)
    notifications = await _build_notifications(db, current_mode, current_market_type, effective_user)

    # Recent trades (last 100) — filtered by current mode, market type and effective user
    query = select(Trade).where(Trade.mode == current_mode, Trade.status.in_(["WIN", "LOSS", "FAILED", "CANCELLED"]))
    if effective_user:
        query = query.where(Trade.user_id == effective_user.id)
    query = query.order_by(Trade.id.desc()).limit(100)
    result = await db.execute(query)
    raw_trades = result.scalars().all()
    trades_list = [
        TradeResponse(
            id=t.id, bot_id=t.bot_id, exchange=t.exchange or "binance",
            symbol=t.symbol, timeframe=t.timeframe, market_type=t.market_type or "spot",
            mode=t.mode or "paper", side=t.side, direction=t.direction,
            quantity=float(t.quantity or 0.0), leverage=float(t.leverage or 1.0),
            entry_price=float(t.entry_price), stop_loss=float(t.stop_loss),
            take_profit=float(t.take_profit), exit_price=float(t.exit_price) if t.exit_price else None,
            mark_price=float(t.mark_price) if t.mark_price else None,
            status=t.status or "OPEN", exit_reason=t.exit_reason, setup_type=t.setup_type,
            risk_amount_usd=float(t.risk_amount_usd or 0.0),
            risk_reward_ratio=float(t.risk_reward_ratio or 0.0),
            actual_rr=float(t.actual_rr) if t.actual_rr else None,
            pnl=float(t.pnl or 0.0), pnl_pct=float(t.pnl_pct or 0.0),
            fee_paid=float(t.fee_paid or 0.0), net_pnl=float(t.net_pnl or 0.0),
            opened_at=t.opened_at.isoformat() if t.opened_at else None,
            closed_at=t.closed_at.isoformat() if t.closed_at else None,
            order_id=t.order_id,
            filled_quantity=float(t.filled_quantity or 0.0),
            journal_notes=t.journal_notes,
            emotional_state=t.emotional_state,
            mistake_type=t.mistake_type,
            tags=t.tags if isinstance(t.tags, list) else (t.tags or []),
            trade_rating=t.trade_rating,
            post_review_analysis=t.post_review_analysis,
            screenshot_url=t.screenshot_url,
        )
        for t in raw_trades
    ]

    # Running PnL totals (from open positions only) - filter by current_market_type to get correct active mode totals
    totals = compute_running_totals([
        {"unrealized_pnl": p.unrealized_pnl, "unrealized_rr": p.unrealized_rr} 
        for p in positions 
        if p.market_type == current_market_type
    ])
    mode_summaries = await _build_mode_summaries(db, cfg.exchange, effective_user, profile_id=pid)

    # Fetch pending signals (Section 17 Smart Queue System)
    from sqlalchemy import and_, or_
    query_sig = select(PendingSignal).where(
        PendingSignal.status == "PENDING"
    )
    if effective_user:
        query_sig = query_sig.join(BotConfig, PendingSignal.bot_id == BotConfig.id).where(BotConfig.user_id == effective_user.id)
        
    result_sig = await db.execute(query_sig)
    pending_rows = result_sig.scalars().all()
    pending_list = [
        PendingSignalResponse(
            id=s.id,
            bot_id=s.bot_id,
            symbol=s.symbol,
            market_type=s.market_type,
            strategy_name=s.strategy_name or "Strategy",
            side=s.side,
            entry_price=float(s.entry_price),
            stop_loss=float(s.stop_loss),
            take_profit=float(s.take_profit),
            quantity=float(s.quantity),
            risk_amount_usd=float(s.risk_amount_usd),
            risk_reward_ratio=float(s.risk_reward_ratio),
            status=s.status,
            expiry=s.expiry.isoformat(),
            created_at=s.created_at.isoformat()
        )
        for s in pending_rows
    ]

    # ── Calculate Prioritization & Queue Stats (Section 18) ───────────────
    from app.database.schemas import PrioritizationStats
    
    # Base queries for signals count
    query_total_sig = select(PendingSignal).where(
        or_(PendingSignal.mode == current_mode, PendingSignal.mode.is_(None)),
        or_(PendingSignal.market_type == current_market_type, PendingSignal.market_type.is_(None)),
    )
    if effective_user:
        query_total_sig = query_total_sig.join(BotConfig, PendingSignal.bot_id == BotConfig.id).where(BotConfig.user_id == effective_user.id)
    
    res_total_sig = await db.execute(query_total_sig)
    all_signals = res_total_sig.scalars().all()
    
    total_signals = len(all_signals)
    executed_signals = sum(1 for s in all_signals if s.status == "EXECUTED")
    pending_signals_cnt = sum(1 for s in all_signals if s.status == "PENDING")
    expired_signals_cnt = sum(1 for s in all_signals if s.status == "EXPIRED")
    cancelled_signals_cnt = sum(1 for s in all_signals if s.status == "CANCELLED")
    
    avg_score = sum(float(s.score or 0) for s in all_signals) / total_signals if total_signals > 0 else 0.0
    
    # Capital & Risk Reserved
    capital_reserved = sum(float(s.quantity) * float(s.entry_price) for s in all_signals if s.status == "PENDING")
    risk_reserved = sum(float(s.risk_amount_usd) for s in all_signals if s.status == "PENDING")
    
    # Capacity and exposure
    allocated_capital = float(balance.total_balance)
    
    # Add open positions cost from DB
    res_open = await db.execute(
        select(Trade).where(
            and_(
                Trade.status == "OPEN",
                Trade.mode == current_mode,
                Trade.market_type == current_market_type
            )
        )
    )
    if effective_user:
        res_open = await db.execute(
            select(Trade).where(
                and_(
                    Trade.status == "OPEN",
                    Trade.mode == current_mode,
                    Trade.market_type == current_market_type,
                    Trade.user_id == effective_user.id
                )
            )
        )
    open_trades = res_open.scalars().all()
    total_used_cost = sum(float(t.quantity or 0) * float(t.entry_price or 0) for t in open_trades)
    
    exposure_pct = (total_used_cost / allocated_capital * 100.0) if allocated_capital > 0 else 0.0
    available_capacity = max(0.0, allocated_capital - total_used_cost)
    
    p_stats = PrioritizationStats(
        total_signals=total_signals,
        executed_signals=executed_signals,
        pending_signals=pending_signals_cnt,
        expired_signals=expired_signals_cnt,
        cancelled_signals=cancelled_signals_cnt,
        avg_signal_score=round(avg_score, 2),
        queue_length=pending_signals_cnt,
        capital_reserved=round(capital_reserved, 2),
        risk_reserved=round(risk_reserved, 2),
        exposure_pct=round(exposure_pct, 2),
        available_capacity=round(available_capacity, 2)
    )

    response = DashboardResponse(
        settings=cfg, balance=balance, positions=positions,
        trades=trades_list, bots=bots,
        running_pnl_usd=totals["running_pnl_usd"],
        running_pnl_rr=totals["running_pnl_rr"],
        total_open=len(positions),
        notifications=notifications,
        pending_signals=pending_list,
        prioritization_stats=p_stats,
        mode_summaries=mode_summaries,
    )


    # ── Store in cache (fire-and-forget, never blocks response) ───────────────
    try:
        await cache_set(cache_key, response.model_dump(mode="json"), ex=_DASHBOARD_CACHE_TTL)
    except Exception as e:
        logger.debug("[Dashboard] Cache store failed (non-critical): %s", e)

    return response
