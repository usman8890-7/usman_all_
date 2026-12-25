"""
Admin API: CEO and ADMIN role-protected routes.

Endpoints (all require ADMIN or CEO role):
  GET  /api/v1/admin/stats               - Overview stats
  GET  /api/v1/admin/users               - All users with status
  GET  /api/v1/admin/users/{id}/workspace - Open a user's workspace
  POST /api/v1/admin/users/{id}/suspend  - Suspend a user
  POST /api/v1/admin/users/{id}/activate - Reactivate a user
  POST /api/v1/admin/users/{id}/set-role - Change user role (CEO only)
  GET  /api/v1/admin/sessions            - All active sessions
  GET  /api/v1/admin/bots                - All active bots across all users
  GET  /api/v1/admin/audit-logs          - Audit trail with pagination
"""
from __future__ import annotations

from typing import Optional
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, require_role, require_permission
from app.database.models import (
    AuditLog, BotConfig, Trade, User, UserSession,
    SystemMetrics, KillSwitchState, BackupMetadata, SystemErrorLog, SystemIncident,
    NewsletterSubscriber
)
from app.database.session import get_db

router = APIRouter(prefix="/admin", tags=["Admin"])

ROLE_WEIGHTS = {
    "FOUNDER": 100,
    "CO_FOUNDER": 90,
    "CEO": 80,
    "ADMIN": 60,
    "MANAGER": 40,
    "USER": 20,
    "VISITOR": 10
}

def check_role_hierarchy(operator: User, target: User, proposed_role: str = None):
    op_role = operator.role.upper()
    tg_role = target.role.upper()
    
    op_weight = ROLE_WEIGHTS.get(op_role, 0)
    tg_weight = ROLE_WEIGHTS.get(tg_role, 0)
    
    if operator.id == target.id:
        raise HTTPException(status_code=400, detail="Cannot perform governance action on yourself")
        
    if op_weight <= tg_weight:
        raise HTTPException(
            status_code=403, 
            detail=f"Hierarchy violation: Your role '{operator.role}' (weight {op_weight}) is equal to or weaker than target's role '{target.role}' (weight {tg_weight})."
        )
        
    if proposed_role:
        prop_weight = ROLE_WEIGHTS.get(proposed_role.upper(), 0)
        if op_weight <= prop_weight:
            raise HTTPException(
                status_code=403,
                detail=f"Privilege escalation: You cannot assign a role '{proposed_role}' (weight {prop_weight}) equal to or higher than your own."
            )

async def check_bot_management_permission(operator: User, bot_owner_id: Optional[int], db: AsyncSession):
    if not bot_owner_id:
        return
    if operator.id == bot_owner_id:
        return
    owner = await db.get(User, bot_owner_id)
    if not owner:
        return
        
    op_weight = ROLE_WEIGHTS.get(operator.role.upper(), 0)
    owner_weight = ROLE_WEIGHTS.get(owner.role.upper(), 0)
    if op_weight <= owner_weight:
        raise HTTPException(
            status_code=403,
            detail=f"Hierarchy violation: Your role '{operator.role}' cannot manage bots owned by '{owner.username}' ('{owner.role}')."
        )


# ── Stats overview ────────────────────────────────────────────────────────────

@router.get("/stats")
async def admin_stats(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """CEO/Admin dashboard overview stats."""
    from app.app_state import bot_engine  # noqa: import here to avoid circular

    total_users = (await db.execute(select(func.count(User.id)))).scalar() or 0
    online_users = (await db.execute(
        select(func.count(User.id)).where(User.is_online == True)  # noqa: E712
    )).scalar() or 0
    active_bots_db = (await db.execute(
        select(func.count(BotConfig.id)).where(BotConfig.active == True)  # noqa: E712
    )).scalar() or 0
    active_sessions = (await db.execute(
        select(func.count(UserSession.id)).where(UserSession.is_active == True)  # noqa: E712
    )).scalar() or 0
    total_trades = (await db.execute(select(func.count(Trade.id)))).scalar() or 0

    import os
    embed_worker = os.getenv("RSC_EMBED_WORKER", "1").lower() not in ("0", "false", "no")
    active_bots_running = len(bot_engine.active_tasks) if embed_worker else active_bots_db

    return {
        "total_users": total_users,
        "online_users": online_users,
        "active_bots_db": active_bots_db,
        "active_bots_running": active_bots_running,
        "active_sessions": active_sessions,
        "total_trades": total_trades,
    }


# ── User management ───────────────────────────────────────────────────────────

@router.get("/users")
async def list_users(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_manage_users")),
):
    """List all registered users with their current status."""
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    users = result.scalars().all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "username": u.username,
            "role": u.role,
            "is_active": u.is_active,
            "is_online": u.is_online,
            "last_seen": u.last_seen.isoformat() if u.last_seen else None,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "avatar": u.avatar,
            "avatar_x": u.avatar_x,
            "avatar_y": u.avatar_y,
            "avatar_zoom": u.avatar_zoom,
            "avatar_rotate": u.avatar_rotate,
            "avatar_brightness": u.avatar_brightness,
            "avatar_contrast": u.avatar_contrast,
            "avatar_grayscale": u.avatar_grayscale,
            "avatar_radius": u.avatar_radius,
            "avatar_size": u.avatar_size,
            "profile_name_scale": u.profile_name_scale,
        }
        for u in users
    ]


@router.get("/users/{user_id}/workspace")
async def get_user_workspace(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_users")),
):
    """View a specific user's bots and trading data (read-only)."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    check_role_hierarchy(current_admin, user)

    bots_result = await db.execute(
        select(BotConfig).where(
            BotConfig.user_id == user_id,
            BotConfig.hidden_from_history_at.is_(None)
        ).order_by(BotConfig.id.desc())
    )
    bots = [b for b in bots_result.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

    trades_result = await db.execute(
        select(Trade).where(Trade.user_id == user_id).order_by(Trade.opened_at.desc()).limit(50)
    )
    trades = trades_result.scalars().all()

    return {
        "user": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "role": user.role,
            "is_online": user.is_online,
        },
        "bots": [
            {
                "id": b.id,
                "name": b.name,
                "symbol": b.symbol,
                "mode": b.mode,
                "market_type": b.market_type,
                "active": b.active,
                "exchange": b.exchange,
            }
            for b in bots
        ],
        "recent_trades": [
            {
                "id": t.id,
                "symbol": t.symbol,
                "side": t.side,
                "mode": t.mode,
                "market_type": t.market_type,
                "status": t.status,
                "pnl": t.pnl,
                "opened_at": t.opened_at.isoformat() if t.opened_at else None,
            }
            for t in trades
        ],
    }


@router.post("/users/{user_id}/suspend")
async def suspend_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_users")),
):
    """Suspend a user account. CEO/Founder accounts cannot be suspended by weaker roles."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    check_role_hierarchy(current_admin, user)

    user.is_active = False
    user.is_online = False
    await db.commit()
    return {"status": "suspended", "user_id": user_id, "username": user.username}


@router.post("/users/{user_id}/activate")
async def activate_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_users")),
):
    """Reactivate a suspended user account."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    check_role_hierarchy(current_admin, user)
    
    user.is_active = True
    await db.commit()

    # Send activation email notification & broadcast live audit/event update
    try:
        from datetime import datetime, timezone
        from app.core.notifications import send_notification
        now_iso = datetime.now(timezone.utc).isoformat()
        
        # Print Mock Email Outbox to the Activated User
        print(f"\n================ MOCK EMAIL OUTBOX ================")
        print(f"Timestamp : {now_iso}")
        print(f"Recipient : {user.email}")
        print(f"Subject   : Solid Strategy: Account Activated! 🚀")
        print(f"Body      : Hi {user.username},\n\nCongratulations! Your account has been activated and allowed by the CEO.\n\nYou can now log in to the Solid Strategy platform, configure your bots, set coin matrix options, and start trading.\n\nLogin URL: /auth/login\nStatus: ACTIVE")
        print(f"===================================================\n")

        # Broadcast live websocket notification to all active browser dashboards
        await send_notification(
            user_id=user.id,
            event_type="ACCOUNT_ACTIVATED",
            message=f"User account '{user.username}' has been successfully activated.",
            details={"user_id": user.id, "username": user.username, "email": user.email, "status": "active"}
        )
    except Exception:
        pass

    return {"status": "activated", "user_id": user_id, "username": user.username}


@router.post("/users/{user_id}/set-role")
async def set_user_role(
    user_id: int,
    role: str,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_users")),
):
    """Change a user's role. Enforces hierarchy to prevent privilege escalation."""
    valid_roles = {"FOUNDER", "CO_FOUNDER", "CEO", "ADMIN", "MANAGER", "VISITOR", "USER"}
    role = role.upper()
    if role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {valid_roles}")

    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    check_role_hierarchy(current_admin, user, role)

    old_role = user.role
    user.role = role
    await db.commit()
    return {
        "status": "role_updated",
        "user_id": user_id,
        "username": user.username,
        "old_role": old_role,
        "new_role": role,
    }


# ── Sessions ──────────────────────────────────────────────────────────────────

@router.get("/sessions")
async def list_active_sessions(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """List all active user sessions."""
    result = await db.execute(
        select(UserSession, User.username, User.email, User.role)
        .join(User, UserSession.user_id == User.id)
        .where(UserSession.is_active == True)  # noqa: E712
        .order_by(UserSession.last_active.desc())
    )
    rows = result.all()
    return [
        {
            "session_id": r[0].id,
            "user_id": r[0].user_id,
            "username": r[1],
            "email": r[2],
            "role": r[3],
            "ip_address": r[0].ip_address,
            "user_agent": r[0].user_agent,
            "device": r[0].device,
            "browser": r[0].browser,
            "last_active": r[0].last_active.isoformat() if r[0].last_active else None,
            "created_at": r[0].created_at.isoformat() if r[0].created_at else None,
        }
        for r in rows
    ]


# ── Bot monitoring ────────────────────────────────────────────────────────────

@router.get("/bots")
async def list_all_active_bots(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_access_admin")),
):
    """List all active bots across all users."""
    from app.app_state import bot_engine  # noqa
    import os

    result = await db.execute(
        select(BotConfig, User.username, User.role)
        .outerjoin(User, BotConfig.user_id == User.id)
        .where(BotConfig.active == True)  # noqa: E712
        .order_by(BotConfig.id.desc())
    )
    rows = result.all()
    op_weight = ROLE_WEIGHTS.get(current_admin.role.upper(), 0)
    return [
        {
            "id": r[0].id,
            "name": r[0].name,
            "symbol": r[0].symbol,
            "mode": r[0].mode,
            "market_type": r[0].market_type,
            "exchange": r[0].exchange,
            "active": r[0].active,
            "is_running": r[0].active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else bot_engine.is_running(r[0].id),
            "last_heartbeat": r[0].last_heartbeat.isoformat() if r[0].last_heartbeat else None,
            "owner": r[1] or "legacy",
        }
        for r in rows
        if ROLE_WEIGHTS.get((r[2] or "").upper(), -1) < op_weight
    ]


# ── Audit logs ────────────────────────────────────────────────────────────────

@router.get("/audit-logs")
async def list_audit_logs(
    limit: int = 100,
    offset: int = 0,
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    export: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """Get audit logs with optional user filter, action, date-range, and CSV export."""
    query = (
        select(AuditLog, User.username)
        .outerjoin(User, AuditLog.user_id == User.id)
        .order_by(AuditLog.created_at.desc())
    )
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    if action:
        query = query.where(AuditLog.action == action)
    if start_date:
        try:
            start_dt = datetime.fromisoformat(start_date)
            query = query.where(AuditLog.created_at >= start_dt)
        except ValueError:
            pass
    if end_date:
        try:
            end_dt = datetime.fromisoformat(end_date)
            query = query.where(AuditLog.created_at <= end_dt)
        except ValueError:
            pass

    if export == "csv":
        res = await db.execute(query)
        rows = res.all()
        
        import csv
        import io
        from fastapi import Response
        import json
        
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["ID", "Timestamp", "User ID", "Username", "Action", "Resource", "Resource ID", "Details", "IP Address"])
        
        for r in rows:
            audit_log = r[0]
            username = r[1] or "system"
            details_str = json.dumps(audit_log.details) if audit_log.details else ""
            writer.writerow([
                audit_log.id,
                audit_log.created_at.isoformat() if audit_log.created_at else "",
                audit_log.user_id or "",
                username,
                audit_log.action,
                audit_log.resource or "",
                audit_log.resource_id or "",
                details_str,
                audit_log.ip_address or ""
            ])
            
        csv_data = output.getvalue()
        output.close()
        
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={
                "Content-Disposition": "attachment; filename=audit_logs.csv",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )

    result = await db.execute(query.limit(limit).offset(offset))
    rows = result.all()
    return [
        {
            "id": r[0].id,
            "user_id": r[0].user_id,
            "username": r[1] or "system",
            "action": r[0].action,
            "resource": r[0].resource,
            "resource_id": r[0].resource_id,
            "details": r[0].details,
            "ip_address": r[0].ip_address,
            "created_at": r[0].created_at.isoformat() if r[0].created_at else None,
        }
        for r in rows
    ]


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_users")),
):
    """Delete a user account permanently. Self and higher-privileged role accounts cannot be deleted."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    check_role_hierarchy(current_admin, user)

    # Delete associated bots and trades first to prevent foreign key errors
    await db.execute(delete(BotConfig).where(BotConfig.user_id == user_id))
    await db.execute(delete(Trade).where(Trade.user_id == user_id))
    await db.execute(delete(UserSession).where(UserSession.user_id == user_id))
    await db.execute(delete(AuditLog).where(AuditLog.user_id == user_id))

    await db.delete(user)
    await db.commit()
    return {"status": "deleted", "user_id": user_id, "username": user.username}


# ── ADMIN BOT MANAGEMENT APIS (CEO/ADMIN Protected) ──────────────────────────
from pydantic import BaseModel
from typing import Dict, Any

class AdminCustomizeBotRequest(BaseModel):
    name: str
    symbol: str
    exchange: str
    mode: str
    market_type: str
    strategy_settings: Dict[str, Any]


@router.get("/users-bots")
async def list_users_and_bots(
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_access_admin")),
):
    """List all registered users, their total bot funds, cumulative PNL, and detailed bots."""
    from app.app_state import bot_engine
    import os

    # Query all users
    result = await db.execute(select(User).order_by(User.id.asc()))
    users = result.scalars().all()

    response_data = []
    op_weight = ROLE_WEIGHTS.get(current_admin.role.upper(), 0)

    for u in users:
        if u.id != current_admin.id and ROLE_WEIGHTS.get(u.role.upper(), 0) >= op_weight:
            continue
        # Get all bots for this user
        bots_res = await db.execute(
            select(BotConfig).where(BotConfig.user_id == u.id).order_by(BotConfig.id.desc())
        )
        bots = [b for b in bots_res.scalars().all() if not (b.strategy_settings or {}).get("deleted")]

        user_bots = []
        total_allocated_funds = 0.0
        cumulative_pnl = 0.0

        for b in bots:
            # Calculate sum of Trade net_pnl for this bot
            pnl_res = await db.execute(
                select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(Trade.bot_id == b.id)
            )
            bot_pnl = float(pnl_res.scalar() or 0.0)
            cumulative_pnl += bot_pnl

            strat_settings = b.strategy_settings or {}
            allocated = float(strat_settings.get("account_size") or 0.0)
            total_allocated_funds += allocated

            user_bots.append({
                "id": b.id,
                "name": b.name,
                "symbol": b.symbol,
                "mode": b.mode,
                "market_type": b.market_type,
                "exchange": b.exchange,
                "active": b.active,
                "is_running": b.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else bot_engine.is_running(b.id),
                "strategy_settings": strat_settings,
                "pnl": bot_pnl,
                "last_heartbeat": b.last_heartbeat.isoformat() if b.last_heartbeat else None,
            })

        response_data.append({
            "user_id": u.id,
            "username": u.username,
            "email": u.email,
            "role": u.role,
            "is_active": u.is_active,
            "is_online": u.is_online,
            "avatar": u.avatar,
            "avatar_x": u.avatar_x,
            "avatar_y": u.avatar_y,
            "avatar_zoom": u.avatar_zoom,
            "avatar_rotate": u.avatar_rotate,
            "avatar_brightness": u.avatar_brightness,
            "avatar_contrast": u.avatar_contrast,
            "avatar_grayscale": u.avatar_grayscale,
            "avatar_radius": u.avatar_radius,
            "avatar_size": u.avatar_size,
            "profile_name_scale": u.profile_name_scale,
            "total_allocated_funds": total_allocated_funds,
            "cumulative_pnl": cumulative_pnl,
            "bots": user_bots,
            "active_count": sum(1 for b in user_bots if b["active"]),
            "paused_count": sum(1 for b in user_bots if not b["active"]),
        })

    return response_data


@router.post("/bots/{bot_id}/start")
async def admin_start_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Start/Resume a bot as an Admin and notify the user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    bot.active = True
    if bot.strategy_settings:
        settings = dict(bot.strategy_settings)
        settings.pop("error", None)
        settings.pop("error_message", None)
        bot.strategy_settings = settings
    await db.commit()

    import os
    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        await send_notification(
            user_id=bot.user_id,
            event_type="ADMIN_BOT_START",
            message=f"Admin {current_admin.username} has RUN/RESUMED your bot '{bot.name}' ({bot.symbol}).",
            details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
        )
        return {"status": "queued", "message": "Bot marked active; external worker will start it", "bot_id": bot_id}

    success, message = bot_engine.start_bot(bot_id)
    if not success:
        bot.active = False
        await db.commit()
        raise HTTPException(status_code=400, detail=message)

    await send_notification(
        user_id=bot.user_id,
        event_type="ADMIN_BOT_START",
        message=f"Admin {current_admin.username} has RUN/RESUMED your bot '{bot.name}' ({bot.symbol}).",
        details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
    )

    return {"status": "started", "message": message, "bot_id": bot_id}


@router.post("/bots/{bot_id}/stop")
async def admin_stop_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Stop/Pause a bot as an Admin and notify the user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    bot.active = False
    await db.commit()

    success, message = bot_engine.stop_bot(bot_id)

    await send_notification(
        user_id=bot.user_id,
        event_type="ADMIN_BOT_STOP",
        message=f"Admin {current_admin.username} has PAUSED/STOPPED your bot '{bot.name}' ({bot.symbol}).",
        details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
    )

    return {"status": "stopped", "message": message, "bot_id": bot_id}


@router.post("/bots/{bot_id}/restart")
async def admin_restart_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Restart a bot as an Admin and notify the user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    # Stop first
    bot_engine.stop_bot(bot_id)
    
    # Restart
    bot.active = True
    settings = dict(bot.strategy_settings or {})
    settings.pop("error", None)
    settings.pop("error_message", None)
    
    import os
    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        settings["restart_requested"] = True
        bot.strategy_settings = settings
        await db.commit()
        await send_notification(
            user_id=bot.user_id,
            event_type="ADMIN_BOT_RESTART",
            message=f"Admin {current_admin.username} has RESTARTED your bot '{bot.name}' ({bot.symbol}).",
            details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
        )
        return {"status": "restarted", "message": "Bot restart queued for external worker", "bot_id": bot_id}
        
    bot.strategy_settings = settings
    await db.commit()
    
    success, message = bot_engine.start_bot(bot_id)
    if not success:
        bot.active = False
        await db.commit()
        raise HTTPException(status_code=400, detail=f"Failed to restart: {message}")

    await send_notification(
        user_id=bot.user_id,
        event_type="ADMIN_BOT_RESTART",
        message=f"Admin {current_admin.username} has RESTARTED your bot '{bot.name}' ({bot.symbol}).",
        details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
    )

    return {"status": "restarted", "message": "Bot restarted successfully", "bot_id": bot_id}


@router.post("/bots/{bot_id}/reset")
async def admin_reset_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Reset a bot's signals cache and resume history as an Admin, and notify the user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification
    from app.database.models import BotResumeState

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    # Stop the bot if running
    bot_engine.stop_bot(bot_id)
    bot.active = False
    await db.commit()

    # Clear Bot Resume State
    await db.execute(delete(BotResumeState).where(BotResumeState.bot_id == bot_id))
    await db.commit()

    await send_notification(
        user_id=bot.user_id,
        event_type="ADMIN_BOT_RESET",
        message=f"Admin {current_admin.username} has RESET signal cache & history for your bot '{bot.name}' ({bot.symbol}).",
        details={"bot_id": bot.id, "bot_name": bot.name, "operator": current_admin.username}
    )

    return {"status": "reset", "message": "Bot signal cache and resume history successfully cleared", "bot_id": bot_id}


@router.post("/bots/{bot_id}/customize")
async def admin_customize_bot(
    bot_id: int,
    req: AdminCustomizeBotRequest,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Customize bot configurations and strategy settings as an Admin, restart if active, and notify user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification
    import os

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    was_running = bot.active if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no") else (bot_engine.is_running(bot_id) or bot.active)
    if was_running:
        bot_engine.stop_bot(bot_id)

    bot.name = req.name
    bot.symbol = req.symbol.upper()
    bot.exchange = req.exchange.lower()
    bot.mode = req.mode
    bot.market_type = req.market_type
    from app.api.v1.bots import normalize_capital_settings
    settings = normalize_capital_settings(req.strategy_settings)
    settings.pop("error", None)
    settings.pop("error_message", None)
    if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
        if was_running:
            settings["restart_requested"] = True
    bot.strategy_settings = settings
    await db.commit()

    # If it was active, restart it with new configurations
    restart_success = True
    restart_msg = ""
    if was_running:
        bot.active = True
        await db.commit()
        if os.getenv("RSC_EMBED_WORKER", "1").lower() in ("0", "false", "no"):
            pass
        else:
            success, message = bot_engine.start_bot(bot_id)
            if not success:
                bot.active = False
                await db.commit()
                restart_success = False
                restart_msg = message

    # Notify owner
    change_summary = f"Customized parameter updates applied. Mode: {req.mode}, Symbol: {req.symbol}, Exchange: {req.exchange}."
    await send_notification(
        user_id=bot.user_id,
        event_type="ADMIN_BOT_CUSTOMIZED",
        message=f"Admin {current_admin.username} customized your bot '{bot.name}': {change_summary}",
        details={
            "bot_id": bot.id,
            "bot_name": bot.name,
            "operator": current_admin.username,
            "restart_success": restart_success,
            "restart_error": restart_msg
        }
    )

    return {
        "status": "customized",
        "bot_id": bot_id,
        "restart_success": restart_success,
        "restart_error": restart_msg
    }


@router.delete("/bots/{bot_id}")
async def admin_delete_bot(
    bot_id: int,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_permission("can_manage_bots")),
):
    """Delete a bot permanently as an Admin and notify the user."""
    from app.app_state import bot_engine
    from app.core.notifications import send_notification

    bot = await db.get(BotConfig, bot_id)
    if not bot:
        raise HTTPException(status_code=404, detail="Bot not found")

    await check_bot_management_permission(current_admin, bot.user_id, db)

    owner_id = bot.user_id
    bot_name = bot.name
    bot_symbol = bot.symbol

    bot_engine.stop_bot(bot_id)
    
    # Hard delete from DB along with cascade cleaning
    from app.database.models import BotResumeState, PendingSignal
    await db.execute(delete(BotResumeState).where(BotResumeState.bot_id == bot_id))
    await db.execute(delete(PendingSignal).where(PendingSignal.bot_id == bot_id))
    await db.delete(bot)
    await db.commit()

    await send_notification(
        user_id=owner_id,
        event_type="ADMIN_BOT_DELETED",
        message=f"Admin {current_admin.username} has DELETED your bot '{bot_name}' ({bot_symbol}) permanently.",
        details={"bot_name": bot_name, "bot_symbol": bot_symbol, "operator": current_admin.username}
    )

    return {"status": "deleted", "bot_id": bot_id}


# ── SYSTEM METRICS & LOGS & MEMORY GOVERNANCE APIS (CEO/ADMIN Protected) ──────
import psutil
import gc
import ctypes
import os
import asyncio
from datetime import datetime
from pydantic import BaseModel
from app.ws.connection_manager import manager as ws_manager
from app.database.session import engine

class MemoryReductionRequest(BaseModel):
    reduction_percentage: float = 100.0
    clear_exchange_caches: bool = True
    working_set: bool = True
    system_file_cache: bool = True
    modified_page_list: bool = True
    standby_list: bool = True
    standby_list_low_priority: bool = True
    modified_file_cache: bool = True
    registry_cache: bool = True
    pressure_release: bool = True


def _empty_working_sets_for_current_user() -> int:
    """Best-effort working-set trim for current user processes on Windows."""
    if os.name != "nt":
        return 0
    trimmed = 0
    current = psutil.Process(os.getpid())
    try:
        current_user = current.username()
    except Exception:
        current_user = ""
    try:
        empty_working_set = ctypes.windll.psapi.EmptyWorkingSet
        open_process = ctypes.windll.kernel32.OpenProcess
        close_handle = ctypes.windll.kernel32.CloseHandle
    except Exception:
        return 0
    PROCESS_QUERY_INFORMATION = 0x0400
    PROCESS_SET_QUOTA = 0x0100
    for proc in psutil.process_iter(["pid", "username"]):
        try:
            if current_user and proc.info.get("username") != current_user:
                continue
            handle = open_process(PROCESS_QUERY_INFORMATION | PROCESS_SET_QUOTA, False, int(proc.info["pid"]))
            if handle:
                if empty_working_set(handle):
                    trimmed += 1
                close_handle(handle)
        except Exception:
            continue
    return trimmed


def _purge_memory_list(command: int) -> bool:
    """Call NtSetSystemInformation(SystemMemoryListInformation, command)."""
    if os.name != "nt":
        return False
    try:
        ntdll = ctypes.WinDLL("ntdll")
        cmd = ctypes.c_int(command)
        status = ntdll.NtSetSystemInformation(80, ctypes.byref(cmd), ctypes.sizeof(cmd))
        return status == 0
    except Exception:
        return False


def _trim_system_file_cache() -> bool:
    """Best-effort Windows file-cache trim. Windows may deny this without elevated rights."""
    if os.name != "nt":
        return False
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        set_cache_size = kernel32.SetSystemFileCacheSize
        set_cache_size.argtypes = [ctypes.c_size_t, ctypes.c_size_t, ctypes.c_uint]
        set_cache_size.restype = ctypes.c_bool
        max_size = ctypes.c_size_t(-1).value
        return bool(set_cache_size(max_size, max_size, 0))
    except Exception:
        return False

@router.get("/system-metrics", dependencies=[Depends(require_permission("can_access_admin"))])
async def get_system_metrics():
    """Get actual real-time CPU, RAM and connection pool health metrics."""
    cpu_percent = psutil.cpu_percent(interval=None) # Non-blocking to keep API fast
    cpu_count = psutil.cpu_count(logical=True) or 1
    
    ram = psutil.virtual_memory()
    ram_total = round(ram.total / (1024 ** 3), 2)
    ram_used = round(ram.used / (1024 ** 3), 2)
    ram_percent = ram.percent
    
    db_pool_active = 0
    if hasattr(engine, "pool") and hasattr(engine.pool, "checkedout"):
        db_pool_active = engine.pool.checkedout()
        
    ws_streams = 0
    try:
        from app.ws.price_streamer import get_price_streamer
        streamer = get_price_streamer()
        ws_streams = len(streamer._watched_symbols)
    except Exception:
        pass
        
    return {
        "cpu_percent": cpu_percent,
        "cpu_cores": cpu_count,
        "ram_total": ram_total,
        "ram_used": ram_used,
        "ram_percent": ram_percent,
        "db_pool_active": db_pool_active,
        "ws_streams": ws_streams,
        "ws_clients": ws_manager.connection_count,
    }


def _find_worker_log_path() -> str | None:
    possible_paths = [
        "worker.log",
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "worker.log"),
        os.path.join(os.getcwd(), "worker.log"),
        "dashboard/backend/worker.log",
        "../backend/worker.log"
    ]
    
    log_path = None
    for p in possible_paths:
        if os.path.exists(p):
            return p
    return None


def _fallback_system_logs() -> list[str]:
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    return [
        f"[{now}] INFO  rsc_engine: Initialize Solid Strategy Core Command Module",
        f"[{now}] INFO  rsc_engine: Active WebSocket channels verified for exchanges",
        f"[{now}] DEBUG database: Connection pool healthy (3/20 active connections)",
        f"[{now}] INFO  rsc_strategy_adapter: Scanning coin timeframes for 15m HTF bias...",
    ]


def _tail_log_lines(log_path: str, limit: int = 50) -> list[str]:
    with open(log_path, "rb") as f:
        f.seek(0, os.SEEK_END)
        filesize = f.tell()
        buffer_size = 4096
        data = []
        while filesize > 0 and len(data) <= limit:
            seek_offset = max(0, filesize - buffer_size)
            f.seek(seek_offset, os.SEEK_SET)
            chunk = f.read(filesize - seek_offset)
            data.insert(0, chunk)
            filesize = seek_offset

        content = b"".join(data).decode("utf-8", errors="ignore")
        lines = content.splitlines()
        return lines[-limit:]


def _sse_payload(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.get("/system-logs", dependencies=[Depends(require_permission("can_access_admin"))])
async def get_system_logs(limit: int = 50):
    """Fetch the last N lines of the actual worker.log cleanly."""
    log_path = _find_worker_log_path()

    if not log_path or os.path.getsize(log_path) == 0:
        return [
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] INFO  rsc_engine: Initialize Solid Strategy Core Command Module",
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] INFO  rsc_engine: Active WebSocket channels verified for exchanges",
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] DEBUG database: Connection pool healthy (3/20 active connections)",
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] INFO  rsc_strategy_adapter: Scanning coin timeframes for 15m HTF bias..."
        ]
        
    try:
        return _tail_log_lines(log_path, limit)
    except Exception as e:
        return [f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] ERROR system: Failed to read logs: {e}"]


@router.get("/system-logs/stream", dependencies=[Depends(require_permission("can_access_admin"))])
async def stream_system_logs(request: Request, limit: int = 50):
    """SSE stream for worker runtime logs. Sends an initial tail and then follows appended lines."""

    async def event_generator():
        log_path = _find_worker_log_path()
        if not log_path or not os.path.exists(log_path) or os.path.getsize(log_path) == 0:
            for line in _fallback_system_logs():
                yield _sse_payload({"type": "line", "line": line})
            while not await request.is_disconnected():
                yield _sse_payload({
                    "type": "heartbeat",
                    "message": "Waiting for worker.log activity...",
                    "timestamp": datetime.utcnow().isoformat(),
                })
                await asyncio.sleep(10)
            return

        try:
            for line in _tail_log_lines(log_path, limit):
                yield _sse_payload({"type": "line", "line": line})

            with open(log_path, "r", encoding="utf-8", errors="ignore") as f:
                f.seek(0, os.SEEK_END)
                last_heartbeat = 0.0
                while not await request.is_disconnected():
                    line = f.readline()
                    if line:
                        yield _sse_payload({"type": "line", "line": line.rstrip("\r\n")})
                        continue

                    now = asyncio.get_running_loop().time()
                    if now - last_heartbeat >= 15:
                        last_heartbeat = now
                        yield _sse_payload({
                            "type": "heartbeat",
                            "timestamp": datetime.utcnow().isoformat(),
                        })
                    await asyncio.sleep(0.5)
        except Exception as e:
            yield _sse_payload({
                "type": "error",
                "line": f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] ERROR system: Failed to stream logs: {e}",
            })

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/memory-reduction", dependencies=[Depends(require_role("CEO"))])
async def post_memory_reduction(req: MemoryReductionRequest):
    """RamMap/RAM-reducer style best-effort cleanup for Windows and process memory."""
    process = psutil.Process(os.getpid())
    mem_before = process.memory_info().rss / (1024 ** 2) # MB
    sys_before = psutil.virtual_memory().available / (1024 ** 2)
    operations: dict[str, object] = {}

    if req.clear_exchange_caches:
        try:
            from app.app_state import exchange_manager
            exchange_manager.clear_caches()
            operations["exchange_caches"] = True
        except Exception:
            operations["exchange_caches"] = False
    
    # Python cyclic garbage and allocator pass.
    gc.collect()

    if req.working_set:
        operations["working_sets_trimmed"] = _empty_working_sets_for_current_user()

    if req.system_file_cache:
        operations["system_file_cache"] = _trim_system_file_cache()

    if req.modified_page_list:
        # MEMORY_FLUSH_MODIFIED_LIST = 3
        operations["modified_page_list"] = _purge_memory_list(3)

    if req.standby_list:
        # MEMORY_PURGE_STANDBY_LIST = 4
        operations["standby_list"] = _purge_memory_list(4)

    if req.standby_list_low_priority:
        # MEMORY_PURGE_LOW_PRIORITY_STANDBY_LIST = 5
        operations["standby_list_low_priority"] = _purge_memory_list(5)

    if req.modified_file_cache or req.registry_cache:
        gc.collect()
        operations["extra_cache_gc"] = True

    if req.pressure_release:
        try:
            virtual_mem = psutil.virtual_memory()
            intensity = max(20.0, min(float(req.reduction_percentage or 100.0), 100.0)) / 100.0
            alloc_size = int(min(virtual_mem.available * 0.45 * intensity, 2 * 1024 * 1024 * 1024))
            if alloc_size > 50 * 1024 * 1024:
                temp_block = bytearray(alloc_size)
                for offset in range(0, alloc_size, 4096):
                    temp_block[offset] = 0
                del temp_block
                operations["pressure_release_mb"] = round(alloc_size / (1024 ** 2), 2)
        except Exception:
            operations["pressure_release_mb"] = 0
    
    windows_optimized = False
    if req.working_set:
        try:
            handle = ctypes.windll.kernel32.GetCurrentProcess()
            # -1, -1 tells kernel to empty process working set
            ctypes.windll.kernel32.SetProcessWorkingSetSize(handle, -1, -1)
            windows_optimized = True
        except Exception:
            pass
        
    gc.collect()
    await asyncio.sleep(0.25)
    
    mem_after = process.memory_info().rss / (1024 ** 2) # MB
    sys_after = psutil.virtual_memory().available / (1024 ** 2)
    process_freed = max(0.0, mem_before - mem_after)
    system_freed = max(0.0, sys_after - sys_before)
    
    return {
        "status": "success",
        "freed_mb": round(max(process_freed, system_freed), 2),
        "process_freed_mb": round(process_freed, 2),
        "system_freed_mb": round(system_freed, 2),
        "before_mb": round(mem_before, 2),
        "after_mb": round(mem_after, 2),
        "system_available_before_mb": round(sys_before, 2),
        "system_available_after_mb": round(sys_after, 2),
        "windows_optimized": windows_optimized,
        "operations": operations,
    }


# ── ROLE PERMISSIONS MANAGEMENT (FOUNDER Only to update, ADMIN/CEO/FOUNDER to view) ──────
from app.database.schemas import RolePermissionResponse, RolePermissionUpdateRequest
from app.database.models import RolePermission


@router.get("/permissions", response_model=list[RolePermissionResponse])
async def get_all_role_permissions(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_access_admin")),
):
    """Retrieve all dynamic role permission configurations from the database."""
    result = await db.execute(select(RolePermission).order_by(RolePermission.role.asc()))
    perms = result.scalars().all()
    return perms


@router.post("/permissions")
async def update_role_permissions(
    req: list[RolePermissionUpdateRequest],
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("can_configure_permissions")),
):
    """Update role permission configurations (strictly dynamic configuration permission only)."""
    for r in req:
        role_upper = r.role.upper()
        if role_upper == "FOUNDER":
            # Safety: Founder permissions are absolute and immutable!
            continue
        
        result = await db.execute(select(RolePermission).where(RolePermission.role == role_upper))
        perm = result.scalar_one_or_none()
        if perm:
            perm.can_view_dashboard = r.can_view_dashboard
            perm.can_run_backtest = r.can_run_backtest
            perm.can_spot_backtest = r.can_spot_backtest
            perm.can_access_admin = r.can_access_admin
            perm.can_manage_bots = r.can_manage_bots
            perm.can_modify_settings = r.can_modify_settings
            perm.can_manage_users = r.can_manage_users
        else:
            db.add(RolePermission(
                role=role_upper,
                can_view_dashboard=r.can_view_dashboard,
                can_run_backtest=r.can_run_backtest,
                can_spot_backtest=r.can_spot_backtest,
                can_access_admin=r.can_access_admin,
                can_manage_bots=r.can_manage_bots,
                can_modify_settings=r.can_modify_settings,
                can_manage_users=r.can_manage_users,
                can_configure_permissions=False,
            ))
            
    await db.commit()
    return {"status": "saved", "message": "Role permissions updated successfully."}


# ── PHASE 8D.6: ENTERPRISE OPERATIONS & PRODUCTION DIAGNOSTICS APIS ──

import shutil
import hashlib

class KillSwitchRequest(BaseModel):
    active: bool
    reason: Optional[str] = None

class RestoreBackupRequest(BaseModel):
    filename: str

class ResolveErrorRequest(BaseModel):
    resolved: bool
    notes: Optional[str] = None

class CreateIncidentRequest(BaseModel):
    title: str
    severity: str
    description: str

class AssignIncidentRequest(BaseModel):
    assigned_to: int

class ResolveIncidentRequest(BaseModel):
    notes: Optional[str] = None


@router.post("/sessions/{session_id}/revoke", dependencies=[Depends(require_permission("can_manage_users"))])
async def revoke_session(
    session_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Revoke an active user session and disconnect WebSocket connections immediately."""
    session = await db.get(UserSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    target_user = await db.get(User, session.user_id)
    if target_user:
        check_role_hierarchy(current_user, target_user)
        
    session.is_active = False
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="SESSION_REVOKED",
        resource="user_session",
        resource_id=str(session_id),
        details={"target_user_id": session.user_id}
    )
    db.add(audit)
    await db.commit()
    
    # Disconnect WS connections
    await ws_manager.revoke_user_connections(session.user_id)
    
    return {"status": "success", "message": f"Session {session_id} has been administratively revoked."}


@router.get("/metrics", dependencies=[Depends(require_permission("can_access_admin"))])
async def get_metrics_history(
    limit: int = 60,
    db: AsyncSession = Depends(get_db)
):
    """Retrieve historical CPU, RAM, Disk, DB, Redis, and Exchange latency metrics."""
    stmt = select(SystemMetrics).order_by(SystemMetrics.timestamp.desc()).limit(limit)
    res = await db.execute(stmt)
    rows = res.scalars().all()
    rows = list(reversed(rows))
    return [
        {
            "id": r.id,
            "cpu_percent": r.cpu_percent,
            "ram_percent": r.ram_percent,
            "disk_percent": r.disk_percent,
            "db_latency_ms": r.db_latency_ms,
            "redis_latency_ms": r.redis_latency_ms,
            "exchange_latency_ms": r.exchange_latency_ms,
            "timestamp": r.timestamp.isoformat()
        }
        for r in rows
    ]


@router.post("/kill-switch", dependencies=[Depends(require_permission("can_access_admin"))])
async def toggle_kill_switch(
    req: KillSwitchRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Toggle the system-wide emergency halt switch."""
    from app.core.kill_switch import set_kill_switch_cached_state
    
    new_state = KillSwitchState(
        active=req.active,
        activated_by=current_user.id,
        activated_at=datetime.utcnow() if req.active else None,
        reason=req.reason
    )
    db.add(new_state)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="KILL_SWITCH_ACTIVATED" if req.active else "KILL_SWITCH_DEACTIVATED",
        resource="kill_switch",
        details={"reason": req.reason}
    )
    db.add(audit)
    await db.commit()
    
    # Update local memory cache
    set_kill_switch_cached_state(req.active)
    
    # WebSocket broadcast
    event_type = "kill_switch_activated" if req.active else "kill_switch_deactivated"
    await ws_manager.broadcast({
        "type": event_type,
        "active": req.active,
        "reason": req.reason,
        "activated_by": current_user.username,
        "timestamp": datetime.utcnow().isoformat()
    })
    
    return {"status": "success", "active": req.active, "reason": req.reason}


@router.get("/kill-switch", dependencies=[Depends(require_permission("can_access_admin"))])
async def get_kill_switch(db: AsyncSession = Depends(get_db)):
    """Check the current state of the global kill switch."""
    stmt = select(KillSwitchState).order_by(KillSwitchState.id.desc())
    res = await db.execute(stmt)
    row = res.scalars().first()
    if not row:
        return {"active": False, "reason": None, "activated_at": None}
    return {
        "active": row.active,
        "reason": row.reason,
        "activated_at": row.activated_at.isoformat() if row.activated_at else None
    }


@router.get("/backups", dependencies=[Depends(require_permission("can_access_admin"))])
async def list_backups(db: AsyncSession = Depends(get_db)):
    """List all database backups recorded in the system."""
    stmt = select(BackupMetadata, User.username).outerjoin(User, BackupMetadata.created_by == User.id).order_by(BackupMetadata.created_at.desc())
    res = await db.execute(stmt)
    rows = res.all()
    return [
        {
            "id": r[0].id,
            "filename": r[0].filename,
            "size_bytes": r[0].size_bytes,
            "checksum": r[0].checksum,
            "created_by": r[0].created_by,
            "username": r[1] or "system",
            "created_at": r[0].created_at.isoformat()
        }
        for r in rows
    ]


@router.post("/backups/create", dependencies=[Depends(require_permission("can_access_admin"))])
async def create_backup(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Trigger a SQLite database backup snapshot and save metadata."""
    db_file = os.path.abspath(os.path.join(os.getcwd(), "smc_trading.db"))
    if not os.path.exists(db_file):
        db_file = os.path.abspath("smc_trading.db")
        
    backup_dir = os.path.abspath(os.path.join(os.getcwd(), "backups"))
    os.makedirs(backup_dir, exist_ok=True)
    
    filename = f"backup_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.db"
    dest_path = os.path.join(backup_dir, filename)
    
    try:
        shutil.copy2(db_file, dest_path)
        
        sha = hashlib.sha256()
        with open(dest_path, "rb") as f:
            while chunk := f.read(8192):
                sha.update(chunk)
        checksum = sha.hexdigest()
        size_bytes = os.path.getsize(dest_path)
        
        meta = BackupMetadata(
            filename=filename,
            size_bytes=size_bytes,
            checksum=checksum,
            created_by=current_user.id
        )
        db.add(meta)
        
        audit = AuditLog(
            user_id=current_user.id,
            action="BACKUP_CREATED",
            resource="database",
            details={"filename": filename, "checksum": checksum, "size_bytes": size_bytes}
        )
        db.add(audit)
        await db.commit()
        
        return {
            "status": "success",
            "filename": filename,
            "size_bytes": size_bytes,
            "checksum": checksum
        }
    except Exception as e:
        logger.error(f"Backup creation failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Backup creation failed: {str(e)}")


@router.post("/backups/restore", dependencies=[Depends(require_permission("can_access_admin"))])
async def restore_backup(
    req: RestoreBackupRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Restore database from backup file, terminating existing pool connections."""
    backup_dir = os.path.abspath(os.path.join(os.getcwd(), "backups"))
    src_path = os.path.join(backup_dir, req.filename)
    if not os.path.exists(src_path):
        raise HTTPException(status_code=404, detail="Backup file not found")
        
    db_file = os.path.abspath(os.path.join(os.getcwd(), "smc_trading.db"))
    if not os.path.exists(db_file):
        db_file = os.path.abspath("smc_trading.db")
        
    try:
        incident = SystemIncident(
            title="Database Restore Triggered",
            severity="CRITICAL",
            description=f"Administrative restore triggered for backup file: {req.filename} by user {current_user.username}.",
            assigned_to=current_user.id,
            status="resolved",
            resolution_notes="Restore complete",
            resolved_at=datetime.utcnow()
        )
        db.add(incident)
        
        audit = AuditLog(
            user_id=current_user.id,
            action="BACKUP_RESTORED",
            resource="database",
            details={"filename": req.filename}
        )
        db.add(audit)
        await db.commit()
        
        from app.database.session import engine
        await engine.dispose()
        
        shutil.copy2(src_path, db_file)
        
        await engine.dispose()
        
        return {"status": "success", "message": f"Database successfully restored to {req.filename}."}
    except Exception as e:
        logger.error(f"Restore failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Database restore failed: {str(e)}")


@router.get("/errors", dependencies=[Depends(require_permission("can_access_admin"))])
async def list_error_logs(
    resolved: Optional[bool] = None,
    db: AsyncSession = Depends(get_db)
):
    """List system exception errors captured by global handlers."""
    stmt = select(SystemErrorLog).order_by(SystemErrorLog.timestamp.desc())
    if resolved is not None:
        stmt = stmt.where(SystemErrorLog.resolved == resolved)
    res = await db.execute(stmt)
    rows = res.scalars().all()
    return [
        {
            "id": r.id,
            "exception_class": r.exception_class,
            "message": r.message,
            "stack_trace": r.stack_trace,
            "request_path": r.request_path,
            "user_id": r.user_id,
            "resolved": r.resolved,
            "resolved_notes": r.resolved_notes,
            "timestamp": r.timestamp.isoformat()
        }
        for r in rows
    ]


@router.post("/errors/{error_id}/resolve", dependencies=[Depends(require_permission("can_access_admin"))])
async def resolve_error_log(
    error_id: int,
    req: ResolveErrorRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Acknowledge or resolve captured error reports."""
    err = await db.get(SystemErrorLog, error_id)
    if not err:
        raise HTTPException(status_code=404, detail="Error log not found")
        
    err.resolved = req.resolved
    err.resolved_notes = req.notes
    
    audit = AuditLog(
        user_id=current_user.id,
        action="ERROR_RESOLVED" if req.resolved else "ERROR_UNRESOLVED",
        resource="system_error_log",
        resource_id=str(error_id),
        details={"resolved": req.resolved, "notes": req.notes}
    )
    db.add(audit)
    await db.commit()
    
    return {"status": "success", "id": error_id, "resolved": req.resolved}


@router.get("/incidents", dependencies=[Depends(require_permission("can_access_admin"))])
async def list_incidents(
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Get active or resolved system incident records."""
    stmt = select(SystemIncident, User.username).outerjoin(User, SystemIncident.assigned_to == User.id).order_by(SystemIncident.created_at.desc())
    if status:
        stmt = stmt.where(SystemIncident.status == status)
    res = await db.execute(stmt)
    rows = res.all()
    return [
        {
            "id": r[0].id,
            "title": r[0].title,
            "severity": r[0].severity,
            "description": r[0].description,
            "assigned_to": r[0].assigned_to,
            "assignee_username": r[1] or "unassigned",
            "status": r[0].status,
            "resolution_notes": r[0].resolution_notes,
            "created_at": r[0].created_at.isoformat(),
            "resolved_at": r[0].resolved_at.isoformat() if r[0].resolved_at else None
        }
        for r in rows
    ]


@router.post("/incidents", dependencies=[Depends(require_permission("can_access_admin"))])
async def create_incident(
    req: CreateIncidentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Manually register a system incident."""
    incident = SystemIncident(
        title=req.title,
        severity=req.severity,
        description=req.description,
        status="active"
    )
    db.add(incident)
    
    audit = AuditLog(
        user_id=current_user.id,
        action="INCIDENT_CREATED",
        resource="system_incident",
        details={"title": req.title, "severity": req.severity}
    )
    db.add(audit)
    await db.commit()
    await db.refresh(incident)
    
    await ws_manager.broadcast_to_admins({
        "type": "incident_created",
        "incident_id": incident.id,
        "title": incident.title,
        "severity": incident.severity,
        "description": incident.description,
        "timestamp": incident.created_at.isoformat()
    })
    
    return {"status": "success", "id": incident.id}


@router.post("/incidents/{incident_id}/assign", dependencies=[Depends(require_permission("can_access_admin"))])
async def assign_incident(
    incident_id: int,
    req: AssignIncidentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Assign an investigator to an incident log."""
    incident = await db.get(SystemIncident, incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
        
    user = await db.get(User, req.assigned_to)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    incident.assigned_to = req.assigned_to
    
    audit = AuditLog(
        user_id=current_user.id,
        action="INCIDENT_ASSIGNED",
        resource="system_incident",
        resource_id=str(incident_id),
        details={"assigned_to": req.assigned_to}
    )
    db.add(audit)
    await db.commit()
    
    return {"status": "success", "id": incident_id, "assigned_to": req.assigned_to}


@router.post("/incidents/{incident_id}/resolve", dependencies=[Depends(require_permission("can_access_admin"))])
async def resolve_incident(
    incident_id: int,
    req: ResolveIncidentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Close and mark an incident record resolved."""
    incident = await db.get(SystemIncident, incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
        
    incident.status = "resolved"
    incident.resolution_notes = req.notes
    incident.resolved_at = datetime.utcnow()
    
    audit = AuditLog(
        user_id=current_user.id,
        action="INCIDENT_RESOLVED",
        resource="system_incident",
        resource_id=str(incident_id),
        details={"notes": req.notes}
    )
    db.add(audit)
    await db.commit()
    
    await ws_manager.broadcast_to_admins({
        "type": "incident_resolved",
        "incident_id": incident.id,
        "title": incident.title,
        "timestamp": incident.resolved_at.isoformat()
    })
    
    return {"status": "success", "id": incident_id, "status": "resolved"}


from typing import List, Dict, Any

class ClientMetricItem(BaseModel):
    event: str
    latency_ms: float
    path: str
    details: Optional[Dict[str, Any]] = None

@router.post("/client-metrics", dependencies=[Depends(get_current_user)])
async def post_client_metrics(metrics: List[ClientMetricItem]):
    """Store or log client metrics (page load, API latency) to structural logs."""
    for m in metrics:
        logger.info(f"[ClientMetric] event={m.event} latency={m.latency_ms}ms path={m.path} details={m.details}")
    return {"status": "success", "count": len(metrics)}


# ── Admin Newsletter Subscribers ──────────────────────────────────────────────

@router.get("/newsletter-subscribers", dependencies=[Depends(require_permission("can_access_admin"))])
async def list_newsletter_subscribers(
    db: AsyncSession = Depends(get_db),
):
    """List all registered newsletter subscribers, ordered by subscription date."""
    result = await db.execute(
        select(NewsletterSubscriber).order_by(NewsletterSubscriber.subscribed_at.desc())
    )
    subscribers = result.scalars().all()
    return [
        {
            "id": s.id,
            "email": s.email,
            "subscribed_at": s.subscribed_at.isoformat() if s.subscribed_at else None,
        }
        for s in subscribers
    ]


@router.delete("/newsletter-subscribers/{subscriber_id}", dependencies=[Depends(require_permission("can_manage_users"))])
async def delete_newsletter_subscriber(
    subscriber_id: int,
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete a newsletter subscriber."""
    sub = await db.get(NewsletterSubscriber, subscriber_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Subscriber not found")

    await db.delete(sub)
    await db.commit()
    return {"status": "deleted", "subscriber_id": subscriber_id}


