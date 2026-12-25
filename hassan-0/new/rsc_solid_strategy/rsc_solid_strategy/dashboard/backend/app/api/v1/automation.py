"""
Automation API: CRUD endpoints for managing visual IF-THEN rules,
with user record isolation, admin impersonation, and database auditing.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import AutomationRule, AuditLog, User
from app.database.schemas import AutomationRuleCreateRequest, AutomationRuleUpdateRequest, AutomationRuleResponse
from app.database.session import get_db
from app.core.auth import get_current_user, resolve_effective_user, require_permission
from app.ws.connection_manager import manager as ws_manager

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/automation", response_model=List[AutomationRuleResponse])
async def get_automation_rules(
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Retrieve all automation rules (isolated)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    stmt = select(AutomationRule).where(AutomationRule.user_id == user_id).order_by(AutomationRule.created_at.desc())
    res = await db.execute(stmt)
    rules = res.scalars().all()
    
    out = []
    for r in rules:
        out.append(
            AutomationRuleResponse(
                id=r.id,
                name=r.name,
                trigger=r.trigger,
                trigger_value=r.trigger_value,
                trigger_symbol=r.trigger_symbol,
                action=r.action,
                action_target=r.action_target,
                status=r.status,
                cooldown_minutes=r.cooldown_minutes or 5,
                trigger_count=r.trigger_count or 0,
                last_triggered_at=r.last_triggered_at.isoformat() if r.last_triggered_at else None,
                last_executed_at=r.last_executed_at.isoformat() if r.last_executed_at else None,
                execution_status=r.execution_status,
                execution_error=r.execution_error,
                created_at=r.created_at.isoformat() if r.created_at else "",
                note=r.note
            )
        )
    return out


@router.post("/automation", response_model=AutomationRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_automation_rule(
    req: AutomationRuleCreateRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Create a new automation rule (user-isolated)."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id

    rule = AutomationRule(
        name=req.name,
        trigger=req.trigger,
        trigger_value=req.trigger_value,
        trigger_symbol=req.trigger_symbol.upper() if req.trigger_symbol else None,
        action=req.action,
        action_target=req.action_target,
        status="active",
        cooldown_minutes=req.cooldown_minutes,
        trigger_count=0,
        created_at=datetime.utcnow(),
        note=req.note,
        user_id=user_id
    )
    db.add(rule)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="CREATE_AUTOMATION",
        resource="automation_rule",
        details={
            "name": req.name,
            "trigger": req.trigger,
            "action": req.action,
            "impersonated": x_impersonate_user_id is not None
        }
    )
    db.add(audit)
    await db.commit()
    await db.refresh(rule)

    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "automation_updated",
        "action": "create",
        "ruleId": rule.id,
        "name": rule.name,
        "status": rule.status
    })

    return AutomationRuleResponse(
        id=rule.id,
        name=rule.name,
        trigger=rule.trigger,
        trigger_value=rule.trigger_value,
        trigger_symbol=rule.trigger_symbol,
        action=rule.action,
        action_target=rule.action_target,
        status=rule.status,
        cooldown_minutes=rule.cooldown_minutes or 5,
        trigger_count=0,
        last_triggered_at=None,
        last_executed_at=None,
        execution_status=None,
        execution_error=None,
        created_at=rule.created_at.isoformat() if rule.created_at else "",
        note=rule.note
    )


@router.put("/automation/{rule_id}", response_model=AutomationRuleResponse)
async def update_automation_rule(
    rule_id: int,
    req: AutomationRuleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Modify details of an automation rule."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    rule = await db.get(AutomationRule, rule_id)
    if not rule or rule.user_id != user_id:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    # Update fields
    if req.name is not None:
        rule.name = req.name
    if req.trigger is not None:
        rule.trigger = req.trigger
    if req.trigger_value is not None:
        rule.trigger_value = req.trigger_value
    if req.trigger_symbol is not None:
        rule.trigger_symbol = req.trigger_symbol.upper() if req.trigger_symbol else None
    if req.action is not None:
        rule.action = req.action
    if req.action_target is not None:
        rule.action_target = req.action_target
    if req.status is not None:
        rule.status = req.status
    if req.cooldown_minutes is not None:
        rule.cooldown_minutes = req.cooldown_minutes
    if req.note is not None:
        rule.note = req.note

    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="UPDATE_AUTOMATION",
        resource="automation_rule",
        resource_id=str(rule.id),
        details={"status": rule.status, "impersonated": x_impersonate_user_id is not None}
    )
    db.add(audit)
    await db.commit()
    await db.refresh(rule)
    
    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "automation_updated",
        "action": "update",
        "ruleId": rule.id,
        "name": rule.name,
        "status": rule.status
    })

    return AutomationRuleResponse(
        id=rule.id,
        name=rule.name,
        trigger=rule.trigger,
        trigger_value=rule.trigger_value,
        trigger_symbol=rule.trigger_symbol,
        action=rule.action,
        action_target=rule.action_target,
        status=rule.status,
        cooldown_minutes=rule.cooldown_minutes or 5,
        trigger_count=rule.trigger_count or 0,
        last_triggered_at=rule.last_triggered_at.isoformat() if rule.last_triggered_at else None,
        last_executed_at=rule.last_executed_at.isoformat() if rule.last_executed_at else None,
        execution_status=rule.execution_status,
        execution_error=rule.execution_error,
        created_at=rule.created_at.isoformat() if rule.created_at else "",
        note=rule.note
    )


@router.delete("/automation/{rule_id}")
async def delete_automation_rule(
    rule_id: int,
    db: AsyncSession = Depends(get_db),
    x_impersonate_user_id: Optional[str] = Header(default=None, alias="X-Impersonate-User-Id"),
    current_user: User = Depends(get_current_user),
):
    """Delete an automation rule."""
    effective_user = await resolve_effective_user(current_user, x_impersonate_user_id, db)
    user_id = effective_user.id
    
    rule = await db.get(AutomationRule, rule_id)
    if not rule or rule.user_id != user_id:
        raise HTTPException(status_code=404, detail="Rule not found")
        
    await db.delete(rule)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="DELETE_AUTOMATION",
        resource="automation_rule",
        resource_id=str(rule_id),
        details={"name": rule.name, "impersonated": x_impersonate_user_id is not None}
    )
    db.add(audit)
    await db.commit()
    
    # WS push
    await ws_manager.send_to_user(user_id, {
        "type": "automation_updated",
        "action": "delete",
        "ruleId": rule_id
    })
    
    return {"status": "success", "rule_id": rule_id}
