"""
Consolidated Profile State API: enables autosaving & loading the entire cloud environment.
Fully isolates preferences, layout settings, parameters, watchlists,
exchange configurations, and UI states.
"""
from __future__ import annotations

import json
import logging
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import UserProfileState, User, Settings, NotificationHistory
from app.database.session import get_db
from app.core.auth import get_current_user_optional

logger = logging.getLogger(__name__)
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
    result = await db.execute(select(Settings).where(Settings.key == key))
    row = result.scalar_one_or_none()
    return row.value if row and row.value else default


@router.get("/profile/state")
async def get_profile_state(
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User | None = Depends(get_current_user_optional),
):
    """Retrieve the consolidated server-side environment state for the active user profile."""
    # ── Authenticated User State ──
    if current_user:
        result = await db.execute(
            select(UserProfileState).where(UserProfileState.user_id == current_user.id)
        )
        row = result.scalar_one_or_none()
        if not row:
            # Create a clean default profile state record
            row = UserProfileState(
                user_id=current_user.id,
                trading_bot_configs={},
                backtesting_configs={},
                strategy_parameters={},
                risk_settings={},
                filters={},
                exchange_selections={},
                ai_settings={},
                dashboard_preferences={},
                last_used_settings={},
                ui_preferences={},
                watchlists=[],
                notifications_settings={},
            )
            db.add(row)
            await db.commit()
            await db.refresh(row)
            
        return {
            "authenticated": True,
            "user_id": current_user.id,
            "state": {
                "trading_bot_configs": row.trading_bot_configs or {},
                "backtesting_configs": row.backtesting_configs or {},
                "strategy_parameters": row.strategy_parameters or {},
                "risk_settings": row.risk_settings or {},
                "filters": row.filters or {},
                "exchange_selections": row.exchange_selections or {},
                "ai_settings": row.ai_settings or {},
                "dashboard_preferences": row.dashboard_preferences or {},
                "last_used_settings": row.last_used_settings or {},
                "ui_preferences": row.ui_preferences or {},
                "watchlists": row.watchlists or [],
                "notifications_settings": row.notifications_settings or {},
            }
        }
        
    # ── Unauthenticated / Guest State ──
    pid = x_profile_id or "default"
    key = f"profile:guest:{pid}:state"
    raw_state = await _get_setting(db, key, "")
    if raw_state:
        try:
            state = json.loads(raw_state)
        except Exception:
            state = {}
    else:
        state = {}
        
    return {
        "authenticated": False,
        "profile_id": pid,
        "state": {
            "trading_bot_configs": state.get("trading_bot_configs", {}),
            "backtesting_configs": state.get("backtesting_configs", {}),
            "strategy_parameters": state.get("strategy_parameters", {}),
            "risk_settings": state.get("risk_settings", {}),
            "filters": state.get("filters", {}),
            "exchange_selections": state.get("exchange_selections", {}),
            "ai_settings": state.get("ai_settings", {}),
            "dashboard_preferences": state.get("dashboard_preferences", {}),
            "last_used_settings": state.get("last_used_settings", {}),
            "ui_preferences": state.get("ui_preferences", {}),
            "watchlists": state.get("watchlists", []),
            "notifications_settings": state.get("notifications_settings", {}),
        }
    }


@router.post("/profile/state")
async def save_profile_state(
    req_data: dict,
    db: AsyncSession = Depends(get_db),
    x_profile_id: str = Header(default="default", alias="X-Profile-Id"),
    current_user: User | None = Depends(get_current_user_optional),
):
    """Autosave incremental updates to the server-side environment state."""
    state_updates = req_data.get("state", {})
    if not isinstance(state_updates, dict):
        raise HTTPException(status_code=400, detail="Invalid state payload — must be a JSON dictionary")
        
    # ── Authenticated User State ──
    if current_user:
        result = await db.execute(
            select(UserProfileState).where(UserProfileState.user_id == current_user.id)
        )
        row = result.scalar_one_or_none()
        if not row:
            row = UserProfileState(
                user_id=current_user.id,
                trading_bot_configs={},
                backtesting_configs={},
                strategy_parameters={},
                risk_settings={},
                filters={},
                exchange_selections={},
                ai_settings={},
                dashboard_preferences={},
                last_used_settings={},
                ui_preferences={},
                watchlists=[],
                notifications_settings={},
            )
            db.add(row)
            
        # Update incremental fields
        for field in (
            "trading_bot_configs", "backtesting_configs", "strategy_parameters",
            "risk_settings", "filters", "exchange_selections", "ai_settings",
            "dashboard_preferences", "last_used_settings", "ui_preferences",
            "watchlists", "notifications_settings"
        ):
            if field in state_updates:
                setattr(row, field, state_updates[field])
                
        await db.commit()
        return {"status": "saved", "authenticated": True}
        
    # ── Unauthenticated / Guest State ──
    pid = x_profile_id or "default"
    key = f"profile:guest:{pid}:state"
    raw_state = await _get_setting(db, key, "")
    
    current_state = {}
    if raw_state:
        try:
            current_state = json.loads(raw_state)
        except Exception:
            pass
            
    # Update incremental fields
    for field in (
        "trading_bot_configs", "backtesting_configs", "strategy_parameters",
        "risk_settings", "filters", "exchange_selections", "ai_settings",
        "dashboard_preferences", "last_used_settings", "ui_preferences",
        "watchlists", "notifications_settings"
    ):
        if field in state_updates:
            current_state[field] = state_updates[field]
            
    await _set_setting(db, key, json.dumps(current_state))
    await db.commit()
    
    return {"status": "saved", "authenticated": False}


@router.get("/profile/notifications")
async def get_profile_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
):
    """Retrieve permanent notifications history for the authenticated user (isolated)."""
    if not current_user:
        return []
        
    stmt = select(NotificationHistory).where(NotificationHistory.user_id == current_user.id).order_by(NotificationHistory.created_at.desc()).limit(50)
    result = await db.execute(stmt)
    notes = result.scalars().all()
    
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "read": n.read,
            "created_at": n.created_at.isoformat() if n.created_at else "",
        }
        for n in notes
    ]


@router.post("/profile/notifications/clear")
async def clear_profile_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
):
    """Dismiss/clear notifications for the authenticated user."""
    if not current_user:
        return {"status": "success"}
        
    from sqlalchemy import delete
    stmt = delete(NotificationHistory).where(NotificationHistory.user_id == current_user.id)
    await db.execute(stmt)
    await db.commit()
    return {"status": "success"}
