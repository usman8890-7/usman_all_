"""
Global Emergency Kill Switch status manager.
Caches state in memory to prevent excessive DB query overhead during ticks.
"""
from __future__ import annotations

import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.models import KillSwitchState

logger = logging.getLogger(__name__)

# Cached state in memory
_kill_switch_active: bool | None = None


async def is_kill_switch_active(db: AsyncSession, force_refresh: bool = False) -> bool:
    """
    Check if the global kill switch is active.
    Uses memory cache unless force_refresh is True.
    """
    global _kill_switch_active
    if _kill_switch_active is not None and not force_refresh:
        return _kill_switch_active

    try:
        stmt = select(KillSwitchState).order_by(KillSwitchState.id.desc())
        res = await db.execute(stmt)
        row = res.scalars().first()
        _kill_switch_active = row.active if row else False
        return _kill_switch_active
    except Exception as e:
        logger.error(f"[KillSwitch] Failed to query kill switch state: {e}")
        # In case of DB errors, default to safe fallback (False, or True if previously active)
        return _kill_switch_active if _kill_switch_active is not None else False


def set_kill_switch_cached_state(active: bool) -> None:
    """Manually update the cached state (called by REST API operations)."""
    global _kill_switch_active
    _kill_switch_active = active
    logger.info(f"[KillSwitch] Cached state updated to: {active}")
