"""
Alerts API: CRUD endpoints and historical triggered lists with multi-user security and audit log entries.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import Alert, AlertHistory, AuditLog, User
from app.database.schemas import AlertCreateRequest, AlertUpdateRequest, AlertResponse, AlertHistoryResponse
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)
router = APIRouter()


async def bust_alerts_cache(user_id: int) -> None:
    # Optional cache invalidation placeholder if dashboard has alert counters
    pass


@router.get("/alerts", response_model=List[AlertResponse])
async def get_alerts(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve all alerts for the current user (isolated)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    stmt = select(Alert).where(Alert.user_id == user_id).order_by(Alert.created_at.desc())
    res = await db.execute(stmt)
    alerts = res.scalars().all()
    
    # Format and serialize datetimes
    out = []
    for a in alerts:
        out.append(
            AlertResponse(
                id=a.id,
                symbol=a.symbol,
                condition=a.condition,
                value=a.value,
                secondary_value=a.secondary_value,
                priority=a.priority,
                delivery=a.delivery or [],
                status=a.status,
                note=a.note,
                created_at=a.created_at.isoformat() if a.created_at else "",
                triggered_at=a.triggered_at.isoformat() if a.triggered_at else None,
                triggered_price=a.triggered_price,
                expires_at=a.expires_at.isoformat() if a.expires_at else None,
                recurring=a.recurring or False,
                cooldown_minutes=a.cooldown_minutes or 5,
                trigger_count=a.trigger_count or 0,
                last_triggered_at=a.last_triggered_at.isoformat() if a.last_triggered_at else None
            )
        )
    return out


@router.post("/alerts", response_model=AlertResponse, status_code=status.HTTP_201_CREATED)
async def create_alert(
    req: AlertCreateRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Create a new alert (user-isolated, handles auto-subscribing in price streamer)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    expires_dt = None
    if req.expires_at:
        try:
            expires_dt = datetime.fromisoformat(req.expires_at.replace("Z", "+00:00")).replace(tzinfo=None)
        except Exception:
            pass

    alert = Alert(
        symbol=req.symbol.upper(),
        condition=req.condition,
        value=req.value,
        secondary_value=req.secondary_value,
        priority=req.priority,
        delivery=req.delivery,
        status="active",
        note=req.note,
        created_at=datetime.utcnow(),
        expires_at=expires_dt,
        recurring=req.recurring,
        cooldown_minutes=req.cooldown_minutes,
        trigger_count=0,
        user_id=user_id
    )
    db.add(alert)
    
    # Write Audit Log
    audit = AuditLog(
        user_id=current_user.id, # Action performed by current logged-in user (admin if impersonated)
        action="CREATE_ALERT",
        resource="alert",
        details={
            "symbol": req.symbol,
            "condition": req.condition,
            "value": req.value,
            "impersonated": x_impersonate_user_id is not None
        }
    )
    db.add(audit)
    await db.commit()
    await db.refresh(alert)
    
    # Dynamically register symbol in PriceStreamer
    try:
        from fastapi import Request
        # In FastAPI, we can access app state via route Request parameter, or global price_streamer singleton
        from app.ws.price_streamer import get_price_streamer
        streamer = get_price_streamer()
        streamer.subscribe(alert.symbol)
    except Exception as e:
        logger.warning(f"Could not subscribe PriceStreamer to new alert symbol: {e}")

    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "alert_updated",
        "action": "create",
        "alertId": alert.id,
        "symbol": alert.symbol,
        "status": alert.status
    })

    return AlertResponse(
        id=alert.id,
        symbol=alert.symbol,
        condition=alert.condition,
        value=alert.value,
        secondary_value=alert.secondary_value,
        priority=alert.priority,
        delivery=alert.delivery or [],
        status=alert.status,
        note=alert.note,
        created_at=alert.created_at.isoformat() if alert.created_at else "",
        triggered_at=None,
        triggered_price=None,
        expires_at=alert.expires_at.isoformat() if alert.expires_at else None,
        recurring=alert.recurring or False,
        cooldown_minutes=alert.cooldown_minutes or 5,
        trigger_count=0,
        last_triggered_at=None
    )


@router.put("/alerts/{alert_id}", response_model=AlertResponse)
async def update_alert(
    alert_id: int,
    req: AlertUpdateRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Modify details of an alert."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    alert = await db.get(Alert, alert_id)
    if not alert or alert.user_id != user_id:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    # Update fields
    if req.symbol is not None:
        alert.symbol = req.symbol.upper()
    if req.condition is not None:
        alert.condition = req.condition
    if req.value is not None:
        alert.value = req.value
    if req.secondary_value is not None:
        alert.secondary_value = req.secondary_value
    if req.priority is not None:
        alert.priority = req.priority
    if req.delivery is not None:
        alert.delivery = req.delivery
    if req.status is not None:
        alert.status = req.status
    if req.note is not None:
        alert.note = req.note
    if req.recurring is not None:
        alert.recurring = req.recurring
    if req.cooldown_minutes is not None:
        alert.cooldown_minutes = req.cooldown_minutes
    if req.expires_at is not None:
        try:
            alert.expires_at = datetime.fromisoformat(req.expires_at.replace("Z", "+00:00")).replace(tzinfo=None) if req.expires_at else None
        except Exception:
            pass

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="UPDATE_ALERT",
        resource="alert",
        resource_id=str(alert.id),
        details={"status": alert.status, "impersonated": x_impersonate_user_id is not None}
    )
    db.add(audit)
    await db.commit()
    await db.refresh(alert)
    
    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "alert_updated",
        "action": "update",
        "alertId": alert.id,
        "symbol": alert.symbol,
        "status": alert.status
    })

    return AlertResponse(
        id=alert.id,
        symbol=alert.symbol,
        condition=alert.condition,
        value=alert.value,
        secondary_value=alert.secondary_value,
        priority=alert.priority,
        delivery=alert.delivery or [],
        status=alert.status,
        note=alert.note,
        created_at=alert.created_at.isoformat() if alert.created_at else "",
        triggered_at=alert.triggered_at.isoformat() if alert.triggered_at else None,
        triggered_price=alert.triggered_price,
        expires_at=alert.expires_at.isoformat() if alert.expires_at else None,
        recurring=alert.recurring or False,
        cooldown_minutes=alert.cooldown_minutes or 5,
        trigger_count=alert.trigger_count or 0,
        last_triggered_at=alert.last_triggered_at.isoformat() if alert.last_triggered_at else None
    )


@router.delete("/alerts/{alert_id}")
async def delete_alert(
    alert_id: int,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Delete an alert."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    alert = await db.get(Alert, alert_id)
    if not alert or alert.user_id != user_id:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    await db.delete(alert)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="DELETE_ALERT",
        resource="alert",
        resource_id=str(alert_id),
        details={"symbol": alert.symbol, "impersonated": x_impersonate_user_id is not None}
    )
    db.add(audit)
    await db.commit()
    
    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "alert_updated",
        "action": "delete",
        "alertId": alert_id
    })
    
    return {"status": "success", "alert_id": alert_id}


@router.get("/alerts/history", response_model=List[AlertHistoryResponse])
async def get_alerts_history(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve history of triggered alerts (isolated)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    stmt = select(AlertHistory).where(AlertHistory.user_id == user_id).order_by(AlertHistory.timestamp.desc()).limit(100)
    res = await db.execute(stmt)
    history = res.scalars().all()
    
    out = []
    for h in history:
        out.append(
            AlertHistoryResponse(
                id=h.id,
                alert_id=h.alert_id,
                message=h.message,
                symbol=h.symbol,
                price=h.price,
                trigger_price=h.trigger_price or h.price,
                trigger_value=h.trigger_value,
                condition_type=h.condition_type,
                timestamp=h.timestamp.isoformat() if h.timestamp else "",
                priority=h.priority,
                execution_latency_ms=h.execution_latency_ms or 0.0
            )
        )
    return out
