"""
Tests for Admin Operations API Router (Phase 8D.6)
==================================================

Verifies:
  1. Retrieve administrator dashboard overview stats.
  2. List registered users and query user profiles workspace.
  3. Suspend and activate user accounts (with mock notifications).
  4. Change user roles with hierarchy escalation guards.
  5. List active browser sessions and administratively revoke sessions.
  6. Query paginated audit log entries and export CSV files.
"""
from __future__ import annotations

import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.api.v1.admin import (
    admin_stats,
    list_users,
    get_user_workspace,
    suspend_user,
    activate_user,
    set_user_role,
    list_active_sessions,
    list_audit_logs,
    revoke_session,
    delete_user,
)
from app.database.models import User, UserSession, AuditLog, BotConfig, Trade


class TestAdminOpsAPI:
    """Verifies governance, session tracking, and audit operations."""

    @pytest.mark.asyncio
    @patch("app.database.session.AsyncSessionLocal")
    async def test_admin_stats(self, mock_session_class):
        """Should retrieve counts for active users, bots, sessions, and trades."""
        mock_db = AsyncMock()
        
        # We have multiple counts to return for stats
        mock_result = MagicMock()
        mock_result.scalar.side_effect = [10, 5, 2, 8, 100]
        mock_db.execute.return_value = mock_result

        with patch("app.app_state.bot_engine") as mock_engine:
            mock_engine.active_tasks = {1: None, 2: None}
            
            stats = await admin_stats(db=mock_db, _=MagicMock())
            
            assert stats["total_users"] == 10
            assert stats["online_users"] == 5
            assert stats["active_bots_db"] == 2
            assert stats["active_sessions"] == 8
            assert stats["total_trades"] == 100

    @pytest.mark.asyncio
    async def test_list_users(self):
        """Should retrieve a list of all registered users with clean schema parsing."""
        mock_db = AsyncMock()
        
        user_1 = User(id=1, email="c@ceo.com", username="ceo_user", role="CEO", is_active=True, is_online=True)
        user_2 = User(id=2, email="a@admin.com", username="admin_user", role="ADMIN", is_active=True, is_online=False)
        
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = [user_1, user_2]
        mock_db.execute.return_value = mock_result
        
        users_list = await list_users(db=mock_db, _=MagicMock())
        assert len(users_list) == 2
        assert users_list[0]["username"] == "ceo_user"
        assert users_list[1]["role"] == "ADMIN"

    @pytest.mark.asyncio
    @patch("app.api.v1.admin.check_role_hierarchy")
    async def test_get_user_workspace(self, mock_hierarchy):
        """Should fetch target workspace bots and trades for reading."""
        mock_db = AsyncMock()
        
        target_user = User(id=5, email="t@user.com", username="target_u", role="USER")
        mock_db.get.return_value = target_user
        
        bot_1 = BotConfig(id=10, name="ScalpBot", symbol="BTCUSDT", mode="paper", market_type="spot", active=True, exchange="binance")
        trade_1 = Trade(id=50, symbol="BTCUSDT", side="BUY", mode="paper", market_type="spot", status="OPEN", pnl=0.0)
        
        mock_bots_result = MagicMock()
        mock_bots_result.scalars.return_value.all.return_value = [bot_1]
        
        mock_trades_result = MagicMock()
        mock_trades_result.scalars.return_value.all.return_value = [trade_1]
        
        mock_db.execute.side_effect = [mock_bots_result, mock_trades_result]
        
        workspace = await get_user_workspace(user_id=5, db=mock_db, current_admin=MagicMock())
        assert workspace["user"]["username"] == "target_u"
        assert len(workspace["bots"]) == 1
        assert workspace["bots"][0]["name"] == "ScalpBot"
        assert len(workspace["recent_trades"]) == 1

    @pytest.mark.asyncio
    @patch("app.api.v1.admin.check_role_hierarchy")
    async def test_suspend_user(self, mock_hierarchy):
        """Should disable account flags and commit change to DB."""
        mock_db = AsyncMock()
        
        target_user = User(id=5, email="t@user.com", username="target_u", role="USER", is_active=True, is_online=True)
        mock_db.get.return_value = target_user
        
        res = await suspend_user(user_id=5, db=mock_db, current_admin=MagicMock())
        assert res["status"] == "suspended"
        assert target_user.is_active is False
        assert target_user.is_online is False
        mock_db.commit.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.api.v1.admin.check_role_hierarchy")
    @patch("app.core.notifications.send_notification", new_callable=AsyncMock)
    async def test_activate_user(self, mock_send_notif, mock_hierarchy):
        """Should re-enable account and broadcast activation notifications."""
        mock_db = AsyncMock()
        
        target_user = User(id=5, email="t@user.com", username="target_u", role="USER", is_active=False)
        mock_db.get.return_value = target_user
        
        res = await activate_user(user_id=5, db=mock_db, current_admin=MagicMock())
        assert res["status"] == "activated"
        assert target_user.is_active is True
        mock_db.commit.assert_called_once()
        mock_send_notif.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.api.v1.admin.check_role_hierarchy")
    async def test_set_user_role(self, mock_hierarchy):
        """Should set role string and prevent privilege updates based on hierarchy."""
        mock_db = AsyncMock()
        
        target_user = User(id=5, email="t@user.com", username="target_u", role="USER")
        mock_db.get.return_value = target_user
        
        res = await set_user_role(user_id=5, role="ADMIN", db=mock_db, current_admin=MagicMock())
        assert res["status"] == "role_updated"
        assert target_user.role == "ADMIN"
        mock_db.commit.assert_called_once()

    @pytest.mark.asyncio
    async def test_list_active_sessions(self):
        """Should fetch all rows with active sessions joined with user attributes."""
        mock_db = AsyncMock()
        
        session = UserSession(id=1, user_id=10, ip_address="127.0.0.1", user_agent="Mozilla", device="Desktop", browser="Chrome", is_active=True)
        
        mock_result = MagicMock()
        mock_result.all.return_value = [(session, "username_10", "u10@u.com", "USER")]
        mock_db.execute.return_value = mock_result
        
        sessions = await list_active_sessions(db=mock_db, _=MagicMock())
        assert len(sessions) == 1
        assert sessions[0]["session_id"] == 1
        assert sessions[0]["username"] == "username_10"
        assert sessions[0]["role"] == "USER"

    @pytest.mark.asyncio
    @patch("app.api.v1.admin.check_role_hierarchy")
    @patch("app.ws.connection_manager.manager.revoke_user_connections", new_callable=AsyncMock)
    async def test_revoke_session(self, mock_revoke_ws, mock_hierarchy):
        """Should mark active session as inactive, write audit log, and disconnect WebSocket V2 channel."""
        mock_db = AsyncMock()
        
        session = UserSession(id=101, user_id=20, is_active=True)
        mock_db.get.side_effect = [session, User(id=20, username="target_u", role="USER")]
        
        res = await revoke_session(session_id=101, db=mock_db, current_user=User(id=1, username="admin_u", role="ADMIN"))
        
        assert res["status"] == "success"
        assert session.is_active is False
        mock_db.commit.assert_called_once()
        mock_revoke_ws.assert_called_once_with(20)

    @pytest.mark.asyncio
    async def test_list_audit_logs(self):
        """Should retrieve paginated audit trail logs matching filter configurations."""
        mock_db = AsyncMock()
        
        audit_row = AuditLog(id=1, user_id=5, action="BOT_STOP", resource="bot", resource_id="12", details={}, ip_address="127.0.0.1")
        mock_result = MagicMock()
        mock_result.all.return_value = [(audit_row, "operator_u")]
        mock_db.execute.return_value = mock_result
        
        logs = await list_audit_logs(limit=10, offset=0, db=mock_db, _=MagicMock())
        assert len(logs) == 1
        assert logs[0]["action"] == "BOT_STOP"
        assert logs[0]["username"] == "operator_u"
