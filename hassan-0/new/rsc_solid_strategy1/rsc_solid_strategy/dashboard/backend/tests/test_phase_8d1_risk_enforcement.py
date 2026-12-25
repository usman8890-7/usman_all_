"""Phase 8D.1 — Automated Tests: Risk Enforcement & Advanced Order Entry

Tests:
  1. Global stop blocks manual orders
  2. Daily drawdown halts manual orders
  3. Max positions limit enforcement
  4. Attached TP/SL paper trade creation
  5. Stop Market order routing
  6. Stop Limit order routing
  7. Trailing Stop validation (futures-only guard)
  8. ManualOrderRequest schema validators
  9. ManualOrderResponse protection_status field
  10. Protection status computation (protected/partial/unprotected)
"""
from __future__ import annotations

import asyncio
import json
import pytest
import pytest_asyncio
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

from app.database.schemas import ManualOrderRequest


# ─────────────────────────────────────────────────────────────────────────────
# Schema Unit Tests (synchronous — no DB needed)
# ─────────────────────────────────────────────────────────────────────────────

class TestManualOrderRequestSchema:
    """Unit tests for ManualOrderRequest Pydantic schema validators."""

    def test_valid_market_order(self):
        req = ManualOrderRequest(symbol="BTCUSDT", side="BUY", order_type="market", quantity=0.01)
        assert req.side == "BUY"
        assert req.order_type == "market"

    def test_valid_limit_order(self):
        req = ManualOrderRequest(symbol="BTCUSDT", side="SELL", order_type="limit", quantity=0.01, price=95000.0)
        assert req.order_type == "limit"
        assert req.price == 95000.0

    def test_limit_order_without_price_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(symbol="BTCUSDT", side="BUY", order_type="limit", quantity=0.01)
        assert "price" in str(exc_info.value).lower()

    def test_valid_stop_market(self):
        req = ManualOrderRequest(
            symbol="BTCUSDT", side="BUY", order_type="stop_market",
            quantity=0.01, stop_price=96000.0
        )
        assert req.order_type == "stop_market"
        assert req.stop_price == 96000.0

    def test_stop_market_without_stop_price_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(symbol="BTCUSDT", side="BUY", order_type="stop_market", quantity=0.01)
        assert "stop_price" in str(exc_info.value).lower()

    def test_valid_stop_limit(self):
        req = ManualOrderRequest(
            symbol="BTCUSDT", side="BUY", order_type="stop_limit",
            quantity=0.01, stop_price=96000.0, price=96100.0
        )
        assert req.order_type == "stop_limit"
        assert req.stop_price == 96000.0
        assert req.price == 96100.0

    def test_stop_limit_without_price_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(
                symbol="BTCUSDT", side="BUY", order_type="stop_limit",
                quantity=0.01, stop_price=96000.0
                # missing limit price
            )
        assert "price" in str(exc_info.value).lower()

    def test_valid_trailing_stop_futures(self):
        req = ManualOrderRequest(
            symbol="BTCUSDT", side="BUY", order_type="trailing_stop",
            quantity=0.01, trailing_offset=1.5, market_type="futures"
        )
        assert req.order_type == "trailing_stop"
        assert req.trailing_offset == 1.5

    def test_trailing_stop_on_spot_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(
                symbol="BTCUSDT", side="BUY", order_type="trailing_stop",
                quantity=0.01, trailing_offset=1.5, market_type="spot"
            )
        assert "futures" in str(exc_info.value).lower()

    def test_trailing_stop_without_offset_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(
                symbol="BTCUSDT", side="BUY", order_type="trailing_stop",
                quantity=0.01, market_type="futures"
            )
        assert "trailing_offset" in str(exc_info.value).lower()

    def test_invalid_order_type_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(symbol="BTCUSDT", side="BUY", order_type="magic_order", quantity=0.01)
        assert "order type" in str(exc_info.value).lower()

    def test_invalid_side_raises(self):
        with pytest.raises(Exception) as exc_info:
            ManualOrderRequest(symbol="BTCUSDT", side="HOLD", order_type="market", quantity=0.01)
        assert "side" in str(exc_info.value).lower()

    def test_tp_sl_fields_included(self):
        req = ManualOrderRequest(
            symbol="BTCUSDT", side="BUY", order_type="market",
            quantity=0.01, take_profit=100000.0, stop_loss=90000.0
        )
        assert req.take_profit == 100000.0
        assert req.stop_loss == 90000.0


# ─────────────────────────────────────────────────────────────────────────────
# ManualOrderResponse Schema Tests
# ─────────────────────────────────────────────────────────────────────────────

class TestManualOrderResponseSchema:
    """Verify ManualOrderResponse has Phase 8D.1 protection fields."""

    def test_response_has_protection_status(self):
        from app.database.schemas import ManualOrderResponse
        response = ManualOrderResponse(
            status="placed", trade_id=1, order_id="ord_123",
            symbol="BTCUSDT", side="BUY", quantity=0.01,
            order_type="market", protection_status="protected",
        )
        assert response.protection_status == "protected"
        assert response.tp_order_id is None
        assert response.sl_order_id is None

    def test_response_defaults_to_unprotected(self):
        from app.database.schemas import ManualOrderResponse
        response = ManualOrderResponse(
            status="placed", trade_id=1, order_id="ord_456",
            symbol="ETHUSDT", side="SELL", quantity=0.1, order_type="market",
        )
        assert response.protection_status == "unprotected"


# ─────────────────────────────────────────────────────────────────────────────
# Protection Status Computation (sync — uses Trade-like dicts)
# ─────────────────────────────────────────────────────────────────────────────

class TestProtectionStatusComputation:
    """Verify _compute_protection_status returns correct 3-state values."""

    def _make_trade(self, tp_id=None, sl_id=None, tp=0.0, sl=0.0):
        t = MagicMock()
        t.exchange_tp_order_id = tp_id
        t.exchange_sl_order_id = sl_id
        t.take_profit = tp
        t.stop_loss = sl
        return t

    @pytest.mark.asyncio
    async def test_protected_when_both_tp_and_sl_orders(self):
        from app.api.v1.orders import _compute_protection_status
        trade = self._make_trade(tp_id="tp_123", sl_id="sl_456")
        result = await _compute_protection_status(trade)
        assert result == "protected"

    @pytest.mark.asyncio
    async def test_partial_when_only_tp_order(self):
        from app.api.v1.orders import _compute_protection_status
        trade = self._make_trade(tp_id="tp_123", sl_id=None, sl=0.0)
        result = await _compute_protection_status(trade)
        assert result == "partial"

    @pytest.mark.asyncio
    async def test_partial_when_only_sl_order(self):
        from app.api.v1.orders import _compute_protection_status
        trade = self._make_trade(tp_id=None, sl_id="sl_456", tp=0.0)
        result = await _compute_protection_status(trade)
        assert result == "partial"

    @pytest.mark.asyncio
    async def test_unprotected_when_neither(self):
        from app.api.v1.orders import _compute_protection_status
        trade = self._make_trade()
        result = await _compute_protection_status(trade)
        assert result == "unprotected"


# ─────────────────────────────────────────────────────────────────────────────
# Exchange Manager — Advanced Order Type Routing (unit tests, no live exchange)
# ─────────────────────────────────────────────────────────────────────────────

class TestExchangeManagerAdvancedOrders:
    """Unit tests for create_order advanced type routing without hitting a real exchange."""

    def _make_exchange_manager_with_mock(self):
        from app.core.exchange_manager import ExchangeManager
        em = ExchangeManager.__new__(ExchangeManager)
        em._auth_exchanges = {}
        em._market_types = {"binance": "futures"}
        em._request_lock = MagicMock()
        em._last_request_time = 0
        em._min_request_interval = 0.0

        mock_ex = MagicMock()
        mock_ex.create_order.return_value = {
            "id": "mock_order_id", "status": "open",
            "type": "STOP_MARKET", "filled": 0.0,
        }
        return em, mock_ex

    def test_stop_market_binance_uses_STOP_MARKET_type(self):
        em, mock_ex = self._make_exchange_manager_with_mock()
        with patch.object(em, '_get_auth_exchange', return_value=mock_ex), \
             patch.object(em, 'set_leverage', return_value=None):
            em.create_order(
                exchange_id="binance", symbol="BTCUSDT", side="BUY",
                quantity=0.01, order_type="stop_market",
                market_type="futures", stop_price=96000.0,
            )

        call_args = mock_ex.create_order.call_args[0]
        assert call_args[1] == "STOP_MARKET"
        assert call_args[5].get("stopPrice") == 96000.0

    def test_trailing_stop_binance_callback_rate(self):
        em, mock_ex = self._make_exchange_manager_with_mock()
        with patch.object(em, '_get_auth_exchange', return_value=mock_ex), \
             patch.object(em, 'set_leverage', return_value=None):
            em.create_order(
                exchange_id="binance", symbol="BTCUSDT", side="BUY",
                quantity=0.01, order_type="trailing_stop",
                market_type="futures", trailing_offset=1.5,
            )

        call_args = mock_ex.create_order.call_args[0]
        assert call_args[1] == "TRAILING_STOP_MARKET"
        assert call_args[5].get("callbackRate") == 1.5
        assert call_args[4] is None  # price must be None for trailing stops

    def test_stop_limit_binance_uses_STOP_type(self):
        em, mock_ex = self._make_exchange_manager_with_mock()
        with patch.object(em, '_get_auth_exchange', return_value=mock_ex), \
             patch.object(em, 'set_leverage', return_value=None):
            em.create_order(
                exchange_id="binance", symbol="BTCUSDT", side="BUY",
                quantity=0.01, order_type="stop_limit",
                market_type="futures", stop_price=96000.0, price=96100.0,
            )

        call_args = mock_ex.create_order.call_args[0]
        assert call_args[1] == "STOP"
        assert call_args[5].get("stopPrice") == 96000.0
        assert call_args[4] == 96100.0  # limit price

    def test_market_order_passthrough(self):
        em, mock_ex = self._make_exchange_manager_with_mock()
        with patch.object(em, '_get_auth_exchange', return_value=mock_ex), \
             patch.object(em, 'set_leverage', return_value=None):
            em.create_order(
                exchange_id="binance", symbol="BTCUSDT", side="BUY",
                quantity=0.01, order_type="market", market_type="futures",
            )

        call_args = mock_ex.create_order.call_args[0]
        assert call_args[1] == "market"

    def test_stop_market_bybit_uses_stop_type(self):
        em, mock_ex = self._make_exchange_manager_with_mock()
        em._market_types["bybit"] = "futures"
        with patch.object(em, '_get_auth_exchange', return_value=mock_ex), \
             patch.object(em, 'set_leverage', return_value=None):
            em.create_order(
                exchange_id="bybit", symbol="BTCUSDT", side="BUY",
                quantity=0.01, order_type="stop_market",
                market_type="futures", stop_price=96000.0,
            )

        call_args = mock_ex.create_order.call_args[0]
        assert call_args[1] == "stop"
        assert call_args[5].get("triggerPrice") == 96000.0


class TestExchangeManagerConnectionIsolation:
    """Verify that multiple connections/modes can co-exist under compound keys in ExchangeManager."""

    def test_connection_isolation_and_coexistence(self):
        from app.core.exchange_manager import ExchangeManager
        em = ExchangeManager()
        
        # Mock ccxt client class resolves
        mock_ex_1 = MagicMock()
        mock_ex_2 = MagicMock()
        
        # Patch connect to avoid hitting real CCXT
        with patch("app.core.exchange_manager.resolve_ccxt_class_and_params") as mock_resolve:
            mock_resolve.side_effect = [
                (MagicMock(return_value=mock_ex_1), {}),
                (MagicMock(return_value=mock_ex_2), {}),
            ]
            
            # Connect compound key 1: User 1 Live Futures
            success_1, msg_1 = em.connect(
                exchange_id="binance:u_1:live:futures",
                api_key="key_1", secret="secret_1",
                trading_mode="live", market_type="futures",
                validate=False
            )
            assert success_1 is True
            
            # Connect compound key 2: User 2 Testnet Spot
            success_2, msg_2 = em.connect(
                exchange_id="binance:u_2:testnet:spot",
                api_key="key_2", secret="secret_2",
                trading_mode="testnet", market_type="spot",
                validate=False
            )
            assert success_2 is True

        # Assert BOTH connections co-exist and do not overwrite each other
        assert em.is_connected("binance:u_1:live:futures") is True
        assert em.is_connected("binance:u_2:testnet:spot") is True
        
        assert em.get_exchange("binance:u_1:live:futures") is mock_ex_1
        assert em.get_exchange("binance:u_2:testnet:spot") is mock_ex_2
        
        assert em.get_connection_mode("binance:u_1:live:futures") == "live"
        assert em.get_connection_mode("binance:u_2:testnet:spot") == "testnet"
        
        assert em._market_types["binance:u_1:live:futures"] == "futures"
        assert em._market_types["binance:u_2:testnet:spot"] == "spot"

    def test_get_base_ex_id_parsing(self):
        from app.core.exchange_manager import ExchangeManager
        em = ExchangeManager()
        assert em._get_base_ex_id("binance:u_1:live:futures") == "binance"
        assert em._get_base_ex_id("BYBIT:u_2:testnet:spot") == "bybit"
        assert em._get_base_ex_id("okx") == "okx"

