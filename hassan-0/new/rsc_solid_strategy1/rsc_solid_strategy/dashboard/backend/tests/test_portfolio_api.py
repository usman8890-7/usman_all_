"""
Tests for Portfolio API Router (Phase 8C.1)
===========================================

Verifies:
  1. Retrieve active CEX configurations and dynamically query paper, testnet, and live balances.
  2. Dynamic calculation of CEX asset percentage distribution (allocations).
  3. Retrieve activity ledger dynamically from actual database trade rows.

Run:
    cd dashboard/backend
    .venv\\Scripts\\pytest tests/test_portfolio_api.py -v
"""
from __future__ import annotations

import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.api.v1.portfolio import (
    get_wallets,
    create_wallet,
    delete_wallet,
    get_vaults_distribution,
    get_transactions,
)
from app.database.models import User
from app.database.schemas import UserWalletCreateRequest, UserWalletResponse


class TestPortfolioAPI:
    """Tests for the transitioned CEX portfolio API router endpoints."""

    @pytest.mark.asyncio
    @patch("app.api.v1.dashboard._get_setting")
    @patch("app.core.credentials.has_credentials")
    @patch("app.api.v1.dashboard.get_user_balance")
    @patch("app.database.redis_client.cache_get")
    @patch("app.api.v1.portfolio.resolve_effective_user")
    async def test_get_wallets_dynamic_cex_balances(
        self,
        mock_resolve_user,
        mock_cache_get,
        mock_get_balance,
        mock_has_creds,
        mock_get_setting,
    ):
        """Should filter and retrieve dynamic CEX account values correctly."""
        # Setup mocks
        mock_get_setting.return_value = "Default"
        mock_user = MagicMock(spec=User)
        mock_user.id = 123
        mock_resolve_user.return_value = mock_user

        # mock credentials check: only Binance live & paper are visible
        # has_credentials(db, pid, exchange, mode)
        async def side_effect_has_creds(db, pid, exchange, mode):
            return exchange == "binance" and mode == "live"
        mock_has_creds.side_effect = side_effect_has_creds

        # get_user_balance(db, user_id, mode, market_type) for paper
        async def side_effect_get_balance(db, user_id, mode, market_type):
            if market_type == "spot":
                return 5000.0
            return 15000.0
        mock_get_balance.side_effect = side_effect_get_balance

        # cache_get for redis: return cached balance for binance live spot/futures
        async def side_effect_cache_get(key):
            if "spot" in key:
                return {"total_balance": 8000.0}
            if "futures" in key:
                return {"total_balance": 25000.0}
            return None
        mock_cache_get.side_effect = side_effect_cache_get

        mock_db = AsyncMock()

        # Call endpoint
        wallets = await get_wallets(
            db=mock_db,
            x_profile_id="default",
            x_impersonate_user_id=None,
            current_user=mock_user,
        )

        # Assertions
        assert len(wallets) > 0
        names = [w.name for w in wallets]
        
        # Paper should always be visible
        assert "Binance Spot (Paper)" in names
        assert "Binance Futures (Paper)" in names
        
        # Live should be visible because has_credentials returned True
        assert "Binance Spot (Live)" in names
        assert "Binance Futures (Live)" in names

        # Bybit should NOT be in the results (since has_credentials is False and Bybit live keys aren't added)
        assert "Bybit Spot (Live)" not in names

        # Verify balances mapped correctly
        for w in wallets:
            if w.name == "Binance Spot (Paper)":
                assert w.balance_usd == 5000.0
            elif w.name == "Binance Futures (Paper)":
                assert w.balance_usd == 15000.0
            elif w.name == "Binance Spot (Live)":
                assert w.balance_usd == 8000.0
            elif w.name == "Binance Futures (Live)":
                assert w.balance_usd == 25000.0

    @pytest.mark.asyncio
    @patch("app.api.v1.portfolio.get_wallets")
    async def test_get_vaults_distribution_percentages(self, mock_get_wallets):
        """Should calculate asset allocation percentages dynamically based on exchange balances."""
        # Setup wallets return
        mock_get_wallets.return_value = [
            UserWalletResponse(
                id=1,
                name="Binance Spot (Paper)",
                address="binance_active_keys",
                wallet_type="hot",
                chain="binance",
                balance_usd=10000.0,
                created_at=datetime.datetime.utcnow(),
            ),
            UserWalletResponse(
                id=2,
                name="Binance Futures (Paper)",
                address="binance_active_keys",
                wallet_type="vault",
                chain="binance",
                balance_usd=30000.0,
                created_at=datetime.datetime.utcnow(),
            ),
        ]

        mock_db = AsyncMock()
        mock_user = MagicMock(spec=User)

        # Call endpoint
        allocations = await get_vaults_distribution(
            db=mock_db,
            x_profile_id="default",
            x_impersonate_user_id=None,
            current_user=mock_user,
        )

        assert len(allocations) == 2
        assert allocations[0].name == "Binance Spot (Paper)"
        assert allocations[0].balance == 10000.0
        assert allocations[0].pct == 25.0

        assert allocations[1].name == "Binance Futures (Paper)"
        assert allocations[1].balance == 30000.0
        assert allocations[1].pct == 75.0

    @pytest.mark.asyncio
    @patch("app.api.v1.portfolio.resolve_effective_user")
    async def test_get_transactions_from_trades_table(self, mock_resolve_user):
        """Should format database Trade rows into the ledger response schema."""
        # Setup user
        mock_user = MagicMock(spec=User)
        mock_user.id = 123
        mock_resolve_user.return_value = mock_user

        # Create mock trades
        mock_trade_1 = MagicMock()
        mock_trade_1.id = 101
        mock_trade_1.status = "OPEN"
        mock_trade_1.side = "BUY"
        mock_trade_1.symbol = "BTCUSDT"
        mock_trade_1.entry_price = 50000.0
        mock_trade_1.quantity = 0.5
        mock_trade_1.net_pnl = 0.0
        mock_trade_1.opened_at = datetime.datetime.utcnow() - datetime.timedelta(minutes=15)
        mock_trade_1.closed_at = None

        mock_trade_2 = MagicMock()
        mock_trade_2.id = 102
        mock_trade_2.status = "WIN"
        mock_trade_2.side = "SELL"
        mock_trade_2.symbol = "ETHUSDT"
        mock_trade_2.entry_price = 3000.0
        mock_trade_2.quantity = 2.0
        mock_trade_2.net_pnl = 150.0
        mock_trade_2.opened_at = datetime.datetime.utcnow() - datetime.timedelta(hours=2)
        mock_trade_2.closed_at = datetime.datetime.utcnow() - datetime.timedelta(hours=1)

        # Mock DB executes
        mock_db = AsyncMock()
        
        # We need mock_db.execute to return mock results
        # First query is select(func.count()) -> scalar_one() -> total count
        # Second query is select(Trade) -> scalars().all() -> trades list
        mock_scalar_res = MagicMock()
        mock_scalar_res.scalar_one.return_value = 2
        
        mock_scalars_res = MagicMock()
        mock_scalars_res.scalars.return_value.all.return_value = [mock_trade_2, mock_trade_1]

        mock_db.execute.side_effect = [mock_scalar_res, mock_scalars_res]

        # Call endpoint
        response = await get_transactions(
            page=1,
            page_size=10,
            db=mock_db,
            x_impersonate_user_id=None,
            current_user=mock_user,
        )

        assert response["total"] == 2
        txs = response["transactions"]
        assert len(txs) == 2

        # Verify trade 2 (closed trade, net pnl = 150.0, ETHUSDT) -> Rebalance type
        assert txs[0]["id"] == "tx-102"
        assert txs[0]["type"] == "Rebalance"
        assert txs[0]["asset"] == "ETHUSDT"
        assert txs[0]["amount"] == "+$150.00"
        assert txs[0]["status"] == "Confirmed"
        assert "hour" in txs[0]["time"]

        # Verify trade 1 (open trade, entry = 50000.0, qty = 0.5, BTCUSDT) -> Deposit type
        assert txs[1]["id"] == "tx-101"
        assert txs[1]["type"] == "Deposit"
        assert txs[1]["asset"] == "BTCUSDT"
        assert txs[1]["amount"] == "$25,000.00"
        assert txs[1]["status"] == "Pending"
        assert "min" in txs[1]["time"]

    @pytest.mark.asyncio
    async def test_fallback_endpoints_compatibility(self):
        """Should maintain compatible POST and DELETE endpoints for UI widgets."""
        mock_db = AsyncMock()
        req = UserWalletCreateRequest(
            name="New Account",
            address="bybit_active_keys",
            wallet_type="hot",
            chain="bybit",
        )
        
        # Test create compatibility
        res_create = await create_wallet(req=req, db=mock_db, current_user=MagicMock())
        assert res_create.name == "New Account"
        assert res_create.chain == "bybit"
        assert res_create.balance_usd == 1000.0

        # Test delete compatibility
        res_delete = await delete_wallet(wallet_id=999, db=mock_db, current_user=MagicMock())
        assert res_delete == {"status": "deleted", "wallet_id": 999}
