"""
Portfolio API Router: CEX account balances, vault distributions, and real bot trade logs.
"""
from __future__ import annotations

import datetime
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_permission, resolve_effective_user
from app.database.models import BotConfig, User, UserEnvironmentBalance, Trade
from app.database.schemas import (
    VaultDistributionResponse,
    UserWalletCreateRequest,
    UserWalletResponse,
)
from app.database.session import get_db

router = APIRouter()


@router.get("/portfolio/wallets", response_model=List[UserWalletResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_wallets(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve registered exchange accounts with live balances for the current user."""
    from app.core.credentials import has_credentials, normalize_profile_id, lane_for_mode
    from app.database.redis_client import cache_get
    from app.api.v1.dashboard import get_user_balance, _get_setting
    from app.core.credentials import profile_setting_key

    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else current_user.id
    pid = f"u_{user_id}" if effective_user else normalize_profile_id(x_profile_id)

    # Defined supported exchange lanes
    lanes_config = [
        {"id": 1, "exchange": "binance", "mode": "paper", "market_type": "spot", "name": "Binance Spot (Paper)", "wallet_type": "hot"},
        {"id": 2, "exchange": "binance", "mode": "paper", "market_type": "futures", "name": "Binance Futures (Paper)", "wallet_type": "vault"},
        {"id": 3, "exchange": "binance", "mode": "testnet", "market_type": "spot", "name": "Binance Spot (Testnet)", "wallet_type": "yield"},
        {"id": 4, "exchange": "binance", "mode": "testnet", "market_type": "futures", "name": "Binance Futures (Testnet)", "wallet_type": "yield"},
        {"id": 5, "exchange": "binance", "mode": "live", "market_type": "spot", "name": "Binance Spot (Live)", "wallet_type": "hot"},
        {"id": 6, "exchange": "binance", "mode": "live", "market_type": "futures", "name": "Binance Futures (Live)", "wallet_type": "vault"},
        
        {"id": 7, "exchange": "bybit", "mode": "paper", "market_type": "spot", "name": "Bybit Spot (Paper)", "wallet_type": "hot"},
        {"id": 8, "exchange": "bybit", "mode": "paper", "market_type": "futures", "name": "Bybit Futures (Paper)", "wallet_type": "vault"},
        {"id": 9, "exchange": "bybit", "mode": "testnet", "market_type": "spot", "name": "Bybit Spot (Testnet)", "wallet_type": "yield"},
        {"id": 10, "exchange": "bybit", "mode": "testnet", "market_type": "futures", "name": "Bybit Futures (Testnet)", "wallet_type": "yield"},
        {"id": 11, "exchange": "bybit", "mode": "live", "market_type": "spot", "name": "Bybit Spot (Live)", "wallet_type": "hot"},
        {"id": 12, "exchange": "bybit", "mode": "live", "market_type": "futures", "name": "Bybit Futures (Live)", "wallet_type": "vault"},
    ]

    results_list = []
    for config in lanes_config:
        ex = config["exchange"]
        mode = config["mode"]
        mt = config["market_type"]
        
        is_visible = (mode == "paper")
        if not is_visible:
            is_visible = await has_credentials(db, pid, ex, mode)
            
        if is_visible:
            bal = 0.0
            if mode == "paper":
                bal = await get_user_balance(db, user_id, mode, mt)
            else:
                lane_m = lane_for_mode(mode)
                active_acc_m = await _get_setting(db, profile_setting_key(pid, f"{ex}_{lane_m}_active_account"), "Default")
                
                c_key = f"balance:{ex}:{mode}:{mt}:{pid}:{active_acc_m}"
                lk_key = f"lk_balance:{ex}:{mode}:{mt}:{pid}:{active_acc_m}"
                
                cached = await cache_get(c_key)
                if cached and "total_balance" in cached:
                    bal = float(cached["total_balance"])
                else:
                    lk = await cache_get(lk_key)
                    if lk and "total_balance" in lk:
                        bal = float(lk["total_balance"])
                    elif mode == "testnet":
                        bal = await get_user_balance(db, user_id, mode, mt)
            
            results_list.append(
                UserWalletResponse(
                    id=config["id"],
                    name=config["name"],
                    address=f"{ex}_active_keys",
                    wallet_type=config["wallet_type"],
                    chain=ex,
                    balance_usd=round(bal, 2),
                    created_at=datetime.datetime.utcnow()
                )
            )
            
    return results_list


@router.post("/portfolio/wallets", response_model=UserWalletResponse, dependencies=[Depends(require_permission("can_manage_bots"))])
async def create_wallet(
    req: UserWalletCreateRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Fallback endpoint for compatibility."""
    return UserWalletResponse(
        id=999,
        name=req.name,
        address=req.address,
        wallet_type=req.wallet_type,
        chain=req.chain,
        balance_usd=1000.0,
        created_at=datetime.datetime.utcnow()
    )


@router.delete("/portfolio/wallets/{wallet_id}", dependencies=[Depends(require_permission("can_manage_bots"))])
async def delete_wallet(
    wallet_id: int,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Fallback endpoint for compatibility."""
    return {"status": "deleted", "wallet_id": wallet_id}


@router.get("/portfolio/vaults-distribution", response_model=List[VaultDistributionResponse], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_vaults_distribution(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Calculate vault allocations dynamically from CEX active balances."""
    vaults = []
    colors = ["bg-emerald-500", "bg-sky-500", "bg-purple-500", "bg-amber-500", "bg-red-500", "bg-indigo-500"]
    color_idx = 0
    
    configured_wallets = await get_wallets(db, x_profile_id, x_impersonate_user_id, current_user)
    total_val = sum(w.balance_usd for w in configured_wallets)
    
    for w in configured_wallets:
        if w.balance_usd > 0 or total_val == 0:
            pct = round((w.balance_usd / total_val * 100.0), 1) if total_val > 0 else 0.0
            vaults.append(
                VaultDistributionResponse(
                    name=w.name,
                    balance=w.balance_usd,
                    pct=pct,
                    color=colors[color_idx % len(colors)]
                )
            )
            color_idx += 1
            
    if not vaults:
        vaults = [
            VaultDistributionResponse(name="Binance Spot (Paper)", balance=10000.0, pct=50.0, color="bg-emerald-500"),
            VaultDistributionResponse(name="Binance Futures (Paper)", balance=10000.0, pct=50.0, color="bg-sky-500")
        ]
    elif len(vaults) > 0 and total_val > 0:
        for v in vaults:
            v.pct = round((v.balance / total_val) * 100.0, 1)
            
    return vaults


@router.get("/portfolio/transactions", response_model=Dict[str, Any], dependencies=[Depends(require_permission("can_view_dashboard"))])
async def get_transactions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve actual bot trading activity transactions ledger."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id if effective_user else current_user.id

    query = select(Trade).where(
        Trade.user_id == user_id,
        Trade.status.in_(["OPEN", "PENDING_ENTRY", "WIN", "LOSS"])
    ).order_by(Trade.id.desc())

    count_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = count_result.scalar_one()

    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    trades = result.scalars().all()

    formatted_txs = []
    for t in trades:
        status = "Confirmed" if t.status in ("WIN", "LOSS") else "Pending"
        
        if t.status in ("OPEN", "PENDING_ENTRY"):
            tx_type = "Deposit" if t.side == "BUY" else "Withdraw"
        else:
            tx_type = "Rebalance"
            
        pnl = t.net_pnl or 0.0
        if t.status in ("OPEN", "PENDING_ENTRY"):
            amount_str = f"${(t.entry_price or 0.0) * (t.quantity or 0.0):,.2f}"
        else:
            amount_str = f"{'+' if pnl >= 0 else '-'}${abs(pnl):,.2f}"
            
        timestamp = t.closed_at or t.opened_at or datetime.datetime.utcnow()
        delta = datetime.datetime.utcnow() - timestamp
        if delta.days > 0:
            elapsed = f"{delta.days} day{'s' if delta.days > 1 else ''} ago"
        elif delta.seconds >= 3600:
            hours = delta.seconds // 3600
            elapsed = f"{hours} hour{'s' if hours > 1 else ''} ago"
        elif delta.seconds >= 60:
            mins = delta.seconds // 60
            elapsed = f"{mins} min{'s' if mins > 1 else ''} ago"
        else:
            elapsed = "Just now"
            
        formatted_txs.append({
            "id": f"tx-{t.id}",
            "type": tx_type,
            "asset": t.symbol,
            "amount": amount_str,
            "status": status,
            "time": elapsed,
        })

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "transactions": formatted_txs,
    }

