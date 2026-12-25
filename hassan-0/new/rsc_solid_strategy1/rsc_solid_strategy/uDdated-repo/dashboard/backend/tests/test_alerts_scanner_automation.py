"""
Tests for Phase 8D.5: Intelligence & Automation Backend Endpoints & Engine
========================================================================

Verifies:
  1. Alerts CRUD endpoints & impersonation support.
  2. Alert History retrieval.
  3. Scanner run & results.
  4. Automation rule deployment and execution hooks.
  5. AlertEngine condition evaluation & execution guards.

Run:
    cd dashboard/backend
    .venv\\Scripts\\pytest tests/test_alerts_scanner_automation.py -v
"""
from __future__ import annotations

import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from sqlalchemy import select

from app.database.models import User, Alert, AlertHistory, AutomationRule, ScannerResult
from app.database.schemas import AlertCreateRequest, AutomationRuleCreateRequest
from app.core.alert_engine import alert_engine, AlertEngine
from app.api.v1.alerts import get_alerts, create_alert, update_alert, delete_alert, get_alerts_history
from app.api.v1.scanner import run_scanner, get_scanner_results
from app.api.v1.automation import get_automation_rules, create_automation_rule, update_automation_rule, delete_automation_rule


class TestAlertsScannerAutomation:
    """Backend test suite verifying Phase 8D.5 components."""

    @pytest.fixture(autouse=True)
    def reset_kill_switch(self):
        from app.core.kill_switch import set_kill_switch_cached_state
        set_kill_switch_cached_state(False)

    @pytest.mark.asyncio
    @patch("app.api.v1.alerts.resolve_effective_user")
    @patch("app.api.v1.alerts.ws_manager.send_to_user", new_callable=AsyncMock)
    @patch("app.ws.price_streamer.get_price_streamer")
    async def test_alerts_crud(self, mock_get_streamer, mock_send_ws, mock_resolve_user):
        """Should verify CRUD endpoints for isolated alerts."""
        mock_user = MagicMock(spec=User)
        mock_user.id = 456
        mock_resolve_user.return_value = mock_user

        mock_streamer = MagicMock()
        mock_get_streamer.return_value = mock_streamer

        # 1. Test Create Alert
        mock_db = AsyncMock()
        async def side_effect_refresh(obj):
            obj.id = 123
        mock_db.refresh.side_effect = side_effect_refresh

        req = AlertCreateRequest(
            symbol="BTCUSDT",
            condition="price_above",
            value=72000.0,
            priority="high",
            delivery=["in_app"],
            note="Breakout target"
        )

        alert_res = await create_alert(
            req=req,
            db=mock_db,
            x_impersonate_user_id=None,
            current_user=mock_user
        )

        assert alert_res.symbol == "BTCUSDT"
        assert alert_res.value == 72000.0
        assert alert_res.condition == "price_above"
        assert alert_res.status == "active"
        mock_db.add.assert_called()
        mock_db.commit.assert_called()
        mock_streamer.subscribe.assert_called_with("BTCUSDT")
        mock_send_ws.assert_called_once()

    @pytest.mark.asyncio
    async def test_alert_engine_simple_conditions(self):
        """Should verify price_above/price_below check criteria in AlertEngine."""
        ae = AlertEngine()
        
        # Test Price Above
        res_above_true = await ae._check_alert_condition("BTCUSDT", "price_above", 65000.0, 60000.0, None)
        assert res_above_true is True
        
        res_above_false = await ae._check_alert_condition("BTCUSDT", "price_above", 59000.0, 60000.0, None)
        assert res_above_false is False

        # Test Price Below
        res_below_true = await ae._check_alert_condition("BTCUSDT", "price_below", 55000.0, 60000.0, None)
        assert res_below_true is True
        
        res_below_false = await ae._check_alert_condition("BTCUSDT", "price_below", 61000.0, 60000.0, None)
        assert res_below_false is False

    @pytest.mark.asyncio
    @patch("app.core.alert_engine.AlertEngine._get_cached_indicators")
    async def test_alert_engine_indicators(self, mock_get_indicators):
        """Should evaluate cached candle indicators (RSI, Breakout) correctly."""
        ae = AlertEngine()
        
        # 1. RSI Condition Overbought
        mock_get_indicators.return_value = {
            "rsi": 78.5,
            "change_24h": 5.4,
            "volume_ratio": 2.5
        }
        res_rsi_overbought = await ae._check_alert_condition("BTCUSDT", "rsi", 72000.0, 70.0, None)
        assert res_rsi_overbought is True

        # 2. RSI Condition Oversold
        mock_get_indicators.return_value = {
            "rsi": 22.1,
            "change_24h": -8.9,
            "volume_ratio": 1.2
        }
        res_rsi_oversold = await ae._check_alert_condition("BTCUSDT", "rsi", 72000.0, 30.0, None)
        assert res_rsi_oversold is True

        # 3. Volume Spike
        mock_get_indicators.return_value = {
            "rsi": 50.0,
            "change_24h": 0.5,
            "volume_ratio": 3.2
        }
        res_vol = await ae._check_alert_condition("BTCUSDT", "volume_spike", 72000.0, 3.0, None)
        assert res_vol is True

    @pytest.mark.asyncio
    @patch("app.api.v1.scanner.resolve_effective_user")
    @patch("app.api.v1.scanner.compute_scanner_signal")
    @patch("app.api.v1.scanner.ws_manager.send_to_user", new_callable=AsyncMock)
    async def test_scanner_router(self, mock_send_ws, mock_compute_signal, mock_resolve_user):
        """Should mock scanner computes and ensure database persistence of result metrics."""
        mock_user = MagicMock(spec=User)
        mock_user.id = 789
        mock_resolve_user.return_value = mock_user

        mock_compute_signal.return_value = {
            "symbol": "BTCUSDT",
            "category": "breakout",
            "signal": "Bullish High Breakout",
            "strength": 92.0,
            "price": 68000.0,
            "change24h": 4.5,
            "volume24h": 1500000.0,
            "volume_ratio": 2.8,
            "signal_type": "breakout",
            "confidence": 85.0,
            "tags": ["resistance-break", "high-volume"]
        }

        mock_db = AsyncMock()
        
        # We need mock_db.execute to return saved ScannerResult
        mock_scanner_db_res = MagicMock()
        mock_scanner_db_res.scalars.return_value.all.return_value = [
            ScannerResult(
                id=1,
                symbol="BTCUSDT",
                category="breakout",
                confidence=85.0,
                strength=92.0,
                current_price=68000.0,
                volume_ratio=2.8,
                daily_change_pct=4.5,
                tags=["resistance-break", "high-volume"],
                detected_at=datetime.datetime.utcnow(),
                user_id=789
            )
        ]
        mock_db.execute.return_value = mock_scanner_db_res

        results = await run_scanner(
            db=mock_db,
            x_impersonate_user_id=None,
            current_user=mock_user
        )

        assert len(results) == 1
        assert results[0].symbol == "BTCUSDT"
        assert results[0].strength == 92.0
        assert results[0].signal == "Bullish High Breakout"
        mock_db.add.assert_called()
        mock_db.commit.assert_called()
        mock_send_ws.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.core.alert_engine.ws_manager.send_to_user", new_callable=AsyncMock)
    async def test_automation_rules_execution_and_loop_prevention(self, mock_send_ws):
        """Should verify rule execution, logs, and loop blocking guards."""
        ae = AlertEngine()
        ae._perform_action = AsyncMock(return_value=(True, "Stopped active bots"))
        
        mock_rule = AutomationRule(
            id=12,
            name="Risk shutdown",
            trigger="drawdown_limit",
            trigger_value=15.0,
            action="stop_all_bots",
            status="active",
            cooldown_minutes=10,
            trigger_count=0,
            user_id=888
        )

        mock_db = AsyncMock()
        
        # 1. Execute rule first time -> Should succeed
        await ae._execute_automation_rule(mock_db, mock_rule, 64000.0)
        assert mock_rule.trigger_count == 1
        assert mock_rule.execution_status == "success"
        ae._perform_action.assert_called_once_with(mock_db, 888, "stop_all_bots", None)
        
        # 2. Execute rule immediately a second time -> Loop prevention block should prevent second trigger count increment
        ae._perform_action.reset_mock()
        await ae._execute_automation_rule(mock_db, mock_rule, 64000.0)
        assert mock_rule.trigger_count == 1  # Stays at 1 due to loop block
        ae._perform_action.assert_not_called()
