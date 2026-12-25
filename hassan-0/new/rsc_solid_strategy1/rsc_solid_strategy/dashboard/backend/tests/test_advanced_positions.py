"""Phase 8D.3 — Automated Tests: Advanced Position Management

Tests:
  1. Partial close reduces original size, clones trade ledger, and updates trigger orders.
  2. Scale In updates quantity and average entry price.
  3. Reverse position closes current trade and opens mirror trade.
  4. Breakeven moves SL to entry (with or without 0.2% fee buffer).
  5. Leverage/Margin updates DB and exchange properties.
  6. Position notes update column in DB.
  7. Bulk close-all respects direction filter.
"""
from __future__ import annotations

import asyncio
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import HTTPException
from app.database.models import Trade, AuditLog, User
from app.database.schemas import (
    ClosePositionRequest, ScaleInRequest, ReversePositionRequest,
    BreakevenRequest, MarginLeverageRequest, UpdateNotesRequest,
)

class TestAdvancedPositionManagement:
    """Automated backend test suite validating advanced positions endpoints."""

    def _make_mock_trade(self, id=1, qty=1.0, entry=100.0, side="BUY", direction="LONG"):
        t = Trade()
        t.id = id
        t.user_id = 99
        t.bot_id = 10
        t.exchange = "binance"
        t.symbol = "BTCUSDT"
        t.timeframe = "1h"
        t.market_type = "futures"
        t.mode = "testnet"
        t.side = side
        t.direction = direction
        t.quantity = qty
        t.entry_price = entry
        t.stop_loss = entry * 0.95 if direction == "LONG" else entry * 1.05
        t.take_profit = entry * 1.10 if direction == "LONG" else entry * 0.90
        t.status = "OPEN"
        t.exchange_tp_order_id = "tp_123"
        t.exchange_sl_order_id = "sl_123"
        t.notes = ""
        t.opened_at = datetime.utcnow()
        return t

    @pytest.mark.asyncio
    async def test_partial_close_db_cloning(self):
        from app.api.v1.positions import close_position
        from app.app_state import exchange_manager
        
        trade = self._make_mock_trade(id=101, qty=2.0, entry=100.0)
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = ClosePositionRequest(trade_id=101, close_price=105.0, quantity=0.8)

        # Set market types on exchange_manager to bypass credential loading
        exchange_manager._market_types = {"binance": "futures"}

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions._cancel_and_recreate_protection_orders", new_callable=AsyncMock) as mock_sync_orders, \
             patch("app.app_state.exchange_manager.is_connected", return_value=True), \
             patch("app.app_state.exchange_manager.get_connection_mode", return_value="testnet"), \
             patch("app.app_state.exchange_manager.create_order", new_callable=AsyncMock) as mock_create_order:
            
            res = await close_position(req, db, current_user=current_user)

            assert res["status"] == "partial_closed"
            assert trade.quantity == 1.2  # 2.0 - 0.8
            db.add.assert_called()  # cloned closed trade + audit log
            db.commit.assert_called()
            mock_sync_orders.assert_called_once()

    @pytest.mark.asyncio
    async def test_scale_in_average_price(self):
        from app.api.v1.positions import scale_in_position
        trade = self._make_mock_trade(id=102, qty=1.0, entry=100.0)
        trade.mode = "paper" # set to paper for simple db flow
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = ScaleInRequest(trade_id=102, quantity=1.0, price=102.0)

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions._cancel_and_recreate_protection_orders", new_callable=AsyncMock) as mock_sync_orders:
            
            res = await scale_in_position(req, db, current_user=current_user)

            assert res["status"] == "scaled_in"
            assert trade.quantity == 2.0
            # (100*1 + 102*1) / 2 = 101
            assert trade.entry_price == 101.0
            db.commit.assert_called()

    @pytest.mark.asyncio
    async def test_reverse_position_swaps_direction(self):
        from app.api.v1.positions import reverse_position
        trade = self._make_mock_trade(id=103, qty=1.0, entry=100.0, side="BUY", direction="LONG")
        trade.mode = "paper"
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = ReversePositionRequest(trade_id=103)

        mock_close = AsyncMock()
        mock_place = AsyncMock()
        mock_place.return_value = MagicMock(trade_id=104)

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions.close_position", mock_close), \
             patch("app.api.v1.orders.place_order", mock_place), \
             patch("app.app_state.exchange_manager.fetch_price", new_callable=AsyncMock, return_value=100.0):
            
            res = await reverse_position(req, db, current_user=current_user)

            assert res["status"] == "reversed"
            assert res["new_trade_id"] == 104
            mock_close.assert_called_once()
            # Verify mirrored parameters: direction should swap, BUY -> SELL
            args = mock_place.call_args[0][0]
            assert args.side == "SELL"
            assert args.quantity == 1.0

    @pytest.mark.asyncio
    async def test_breakeven_moves_sl_exact(self):
        from app.api.v1.positions import breakeven_position
        trade = self._make_mock_trade(id=104, qty=1.0, entry=100.0, direction="LONG")
        trade.mode = "paper"
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = BreakevenRequest(trade_id=104, fee_buffer=False)

        mock_modify = AsyncMock()

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions.modify_position", mock_modify):
            
            res = await breakeven_position(req, db, current_user=current_user)

            assert res["status"] == "breakeven_set"
            assert res["stop_loss"] == 100.0
            args = mock_modify.call_args[0][0]
            assert args.stop_loss == 100.0

    @pytest.mark.asyncio
    async def test_breakeven_moves_sl_with_buffer(self):
        from app.api.v1.positions import breakeven_position
        trade = self._make_mock_trade(id=105, qty=1.0, entry=100.0, direction="LONG")
        trade.mode = "paper"
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = BreakevenRequest(trade_id=105, fee_buffer=True)

        mock_modify = AsyncMock()

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions.modify_position", mock_modify):
            
            res = await breakeven_position(req, db, current_user=current_user)

            assert res["status"] == "breakeven_set"
            # LONG breakeven with buffer: entry * 1.002 = 100.2
            assert res["stop_loss"] == 100.2

    @pytest.mark.asyncio
    async def test_leverage_margin_updates_db(self):
        from app.api.v1.positions import update_margin_leverage
        trade = self._make_mock_trade(id=106, qty=1.0, entry=100.0)
        trade.mode = "paper"
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = MarginLeverageRequest(trade_id=106, leverage=15, margin_mode="isolated")

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user):
            res = await update_margin_leverage(req, db, current_user=current_user)

            assert res["status"] == "leverage_updated"
            assert trade.leverage == 15.0
            db.commit.assert_called()

    @pytest.mark.asyncio
    async def test_update_notes_saves_text(self):
        from app.api.v1.positions import update_position_notes
        trade = self._make_mock_trade(id=107, qty=1.0, entry=100.0)
        
        db = AsyncMock()
        db.get.return_value = trade
        
        current_user = User(id=99, role="user")
        req = UpdateNotesRequest(trade_id=107, notes="Test trade setup details")

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user):
            res = await update_position_notes(req, db, current_user=current_user)

            assert res["status"] == "success"
            assert trade.notes == "Test trade setup details"
            db.commit.assert_called()

    @pytest.mark.asyncio
    async def test_close_all_filters_by_direction(self):
        from app.api.v1.positions import close_all_positions
        trade_long = self._make_mock_trade(id=108, qty=1.0, direction="LONG")
        trade_long.mode = "paper"
        
        db = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = [trade_long]
        db.execute.return_value = mock_result
        
        current_user = User(id=99, role="user")

        with patch("app.api.v1.positions.resolve_effective_user", return_value=current_user), \
             patch("app.api.v1.positions.close_position", new_callable=AsyncMock) as mock_close:
            
            res = await close_all_positions(direction="LONG", db=db, current_user=current_user)

            assert res["status"] == "success"
            assert res["closed_count"] == 1
            # Check the first query executed which retrieves open trades matching direction
            stmt = db.execute.call_args_list[0][0][0]
            assert "direction" in str(stmt)
