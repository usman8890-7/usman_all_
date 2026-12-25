"""
Tests for Global Emergency Kill Switch API Router (Phase 8D.6)
==============================================================

Verifies:
  1. Toggle system-wide emergency halt (activate/deactivate).
  2. Persist state changes in database KillSwitchState table.
  3. Ensure audit logs are written for toggling events.
  4. Validate local memory cache states update immediately.
  5. Confirm real-time WebSocket V2 broadcast events propagate with active status and reasons.
"""
from __future__ import annotations

import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from app.api.v1.admin import toggle_kill_switch, get_kill_switch
from app.database.models import User, KillSwitchState, AuditLog


class TestKillSwitchAPI:
    """Verifies emergency halts and safety state transitions."""

    @pytest.mark.asyncio
    @patch("app.core.kill_switch.set_kill_switch_cached_state")
    @patch("app.ws.connection_manager.manager.broadcast", new_callable=AsyncMock)
    async def test_activate_kill_switch(self, mock_ws_broadcast, mock_set_cache):
        """Should write KillSwitchState row, audit log, update local cache, and broadcast ws alert."""
        mock_db = AsyncMock()
        current_user = User(id=1, username="ceo_user", role="CEO")
        
        from app.api.v1.admin import KillSwitchRequest
        req = KillSwitchRequest(active=True, reason="Flash crash threat")
        
        res = await toggle_kill_switch(req=req, db=mock_db, current_user=current_user)
        
        assert res["status"] == "success"
        assert res["active"] is True
        assert res["reason"] == "Flash crash threat"
        
        # Verify db insert was called for state and audit
        assert mock_db.add.call_count == 2
        mock_db.commit.assert_called_once()
        
        # Verify local cache update
        mock_set_cache.assert_called_once_with(True)
        
        # Verify WebSocket broadcast was sent
        mock_ws_broadcast.assert_called_once()
        broadcast_arg = mock_ws_broadcast.call_args[0][0]
        assert broadcast_arg["type"] == "kill_switch_activated"
        assert broadcast_arg["active"] is True
        assert broadcast_arg["reason"] == "Flash crash threat"

    @pytest.mark.asyncio
    @patch("app.core.kill_switch.set_kill_switch_cached_state")
    @patch("app.ws.connection_manager.manager.broadcast", new_callable=AsyncMock)
    async def test_deactivate_kill_switch(self, mock_ws_broadcast, mock_set_cache):
        """Should deactivate switch, update cache, and broadcast deactivation event."""
        mock_db = AsyncMock()
        current_user = User(id=1, username="ceo_user", role="CEO")
        
        from app.api.v1.admin import KillSwitchRequest
        req = KillSwitchRequest(active=False, reason="Threat averted")
        
        res = await toggle_kill_switch(req=req, db=mock_db, current_user=current_user)
        
        assert res["status"] == "success"
        assert res["active"] is False
        assert res["reason"] == "Threat averted"
        
        # Verify cache and WS
        mock_set_cache.assert_called_once_with(False)
        mock_ws_broadcast.assert_called_once()
        broadcast_arg = mock_ws_broadcast.call_args[0][0]
        assert broadcast_arg["type"] == "kill_switch_deactivated"
        assert broadcast_arg["active"] is False

    @pytest.mark.asyncio
    async def test_get_kill_switch_state(self):
        """Should query latest row from database and return current status."""
        mock_db = AsyncMock()
        
        # Simulate active state stored in DB
        ks_state = KillSwitchState(id=1, active=True, reason="Emergency maintenance", activated_at=datetime.datetime.utcnow())
        
        mock_res = MagicMock()
        mock_res.scalars.return_value.first.return_value = ks_state
        mock_db.execute.return_value = mock_res
        
        state = await get_kill_switch(db=mock_db)
        assert state["active"] is True
        assert state["reason"] == "Emergency maintenance"
        assert state["activated_at"] is not None

    @pytest.mark.asyncio
    async def test_get_kill_switch_empty_defaults_to_false(self):
        """Should default to inactive if no state rows exist in database."""
        mock_db = AsyncMock()
        
        mock_res = MagicMock()
        mock_res.scalars.return_value.first.return_value = None
        mock_db.execute.return_value = mock_res
        
        state = await get_kill_switch(db=mock_db)
        assert state["active"] is False
        assert state["reason"] is None
        assert state["activated_at"] is None
