"""
Strategies API Router: per-user CRUD operations for custom strategy definitions.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.database.models import Strategy, User
from app.database.session import get_db

router = APIRouter(prefix="/strategies", tags=["Strategies"], dependencies=[Depends(require_permission("can_run_backtest"))])


# ── Schemas ───────────────────────────────────────────────────────────────────

class StrategyCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    indicators: Dict[str, Any] = {}
    conditions: Dict[str, Any] = {}


class StrategyResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    user_id: int
    indicators: Dict[str, Any]
    conditions: Dict[str, Any]
    created_at: str
    updated_at: str


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("", response_model=List[StrategyResponse])
async def list_strategies(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """List all custom strategies owned by the user (impersonation supported)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    
    stmt = select(Strategy).where(Strategy.user_id == effective_user.id).order_by(Strategy.id.desc())
    result = await db.execute(stmt)
    strategies = result.scalars().all()
    
    return [
        StrategyResponse(
            id=s.id,
            name=s.name,
            description=s.description,
            user_id=s.user_id,
            indicators=s.indicators or {},
            conditions=s.conditions or {},
            created_at=s.created_at.isoformat() if s.created_at else "",
            updated_at=s.updated_at.isoformat() if s.updated_at else "",
        )
        for s in strategies
    ]


@router.post("", response_model=StrategyResponse)
async def create_strategy(
    req: StrategyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Create a new custom strategy configuration."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    strategy = Strategy(
        name=req.name,
        description=req.description,
        user_id=effective_user.id,
        indicators=req.indicators,
        conditions=req.conditions,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        updated_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(strategy)
    await db.commit()
    await db.refresh(strategy)
    
    return StrategyResponse(
        id=strategy.id,
        name=strategy.name,
        description=strategy.description,
        user_id=strategy.user_id,
        indicators=strategy.indicators or {},
        conditions=strategy.conditions or {},
        created_at=strategy.created_at.isoformat(),
        updated_at=strategy.updated_at.isoformat(),
    )


@router.get("/{strategy_id}", response_model=StrategyResponse)
async def get_strategy(
    strategy_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Retrieve details of a specific custom strategy."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    strategy = await db.get(Strategy, strategy_id)
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if strategy.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this strategy")
        
    return StrategyResponse(
        id=strategy.id,
        name=strategy.name,
        description=strategy.description,
        user_id=strategy.user_id,
        indicators=strategy.indicators or {},
        conditions=strategy.conditions or {},
        created_at=strategy.created_at.isoformat() if strategy.created_at else "",
        updated_at=strategy.updated_at.isoformat() if strategy.updated_at else "",
    )


@router.put("/{strategy_id}", response_model=StrategyResponse)
async def update_strategy(
    strategy_id: int,
    req: StrategyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Update a custom strategy configuration."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    strategy = await db.get(Strategy, strategy_id)
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if strategy.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this strategy")
        
    strategy.name = req.name
    strategy.description = req.description
    strategy.indicators = req.indicators
    strategy.conditions = req.conditions
    strategy.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    
    await db.commit()
    await db.refresh(strategy)
    
    return StrategyResponse(
        id=strategy.id,
        name=strategy.name,
        description=strategy.description,
        user_id=strategy.user_id,
        indicators=strategy.indicators or {},
        conditions=strategy.conditions or {},
        created_at=strategy.created_at.isoformat() if strategy.created_at else "",
        updated_at=strategy.updated_at.isoformat() if strategy.updated_at else "",
    )


@router.post("/{strategy_id}/clone", response_model=StrategyResponse)
async def clone_strategy(
    strategy_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Clone an existing strategy configuration."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    strategy = await db.get(Strategy, strategy_id)
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if strategy.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to clone this strategy")
        
    cloned = Strategy(
        name=f"{strategy.name} (Clone)",
        description=strategy.description,
        user_id=effective_user.id,
        indicators=strategy.indicators,
        conditions=strategy.conditions,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
        updated_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(cloned)
    await db.commit()
    await db.refresh(cloned)
    
    return StrategyResponse(
        id=cloned.id,
        name=cloned.name,
        description=cloned.description,
        user_id=cloned.user_id,
        indicators=cloned.indicators or {},
        conditions=cloned.conditions or {},
        created_at=cloned.created_at.isoformat(),
        updated_at=cloned.updated_at.isoformat(),
    )


@router.delete("/{strategy_id}")
async def delete_strategy(
    strategy_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_impersonate_user_id: str | None = Header(default=None, alias="X-Impersonate-User-Id"),
):
    """Delete a custom strategy."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    strategy = await db.get(Strategy, strategy_id)
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if strategy.user_id != effective_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this strategy")
        
    await db.delete(strategy)
    await db.commit()
    return {"status": "success", "message": f"Strategy {strategy_id} deleted successfully."}
