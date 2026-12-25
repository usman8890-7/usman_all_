import os
import sys
import pytest
import asyncio

backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dashboard", "backend"))
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from unittest.mock import MagicMock, AsyncMock, patch
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.database.models import Base, Trade, BotConfig, User, UserEnvironmentBalance
from app.core.bot_engine import BotRunner


@pytest.fixture
async def async_db():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with async_session() as session:
        # Create test user
        user = User(id=1, username="testuser", email="test@example.com", hashed_password="pw")
        session.add(user)
        # Create paper spot and futures initial balances
        spot_bal = UserEnvironmentBalance(user_id=1, mode="paper", market_type="spot", balance=10000.0)
        futures_bal = UserEnvironmentBalance(user_id=1, mode="paper", market_type="futures", balance=10000.0)
        session.add(spot_bal)
        session.add(futures_bal)
        await session.commit()
        yield session

    await engine.dispose()


@pytest.mark.asyncio
async def test_bot_engine_adjust_cached_balance_paper_spot_restores_principal(async_db):
    """Verify that paper spot close restores released principal + net PnL to UserEnvironmentBalance."""
    engine = BotRunner(bot_id=1, exchange_manager=MagicMock(), stop_event=asyncio.Event())
    
    trade = Trade(
        id=101,
        user_id=1,
        mode="paper",
        market_type="spot",
        symbol="BTC/USDT",
        quantity=1.0,
        entry_price=50000.0,
    )
    
    initial_bal = 5000.0
    from sqlalchemy import select, and_
    res = await async_db.execute(
        select(UserEnvironmentBalance).where(
            and_(
                UserEnvironmentBalance.user_id == 1,
                UserEnvironmentBalance.mode == "paper",
                UserEnvironmentBalance.market_type == "spot",
            )
        )
    )
    bal_row = res.scalar_one()
    bal_row.balance = initial_bal
    await async_db.commit()

    # Full close with +$500 net PnL
    trade_value = 50000.0
    net_pnl = 500.0
    await engine._adjust_cached_balance_after_close(
        async_db, trade, "paper", "spot", net_pnl, released_principal=trade_value
    )
    await async_db.commit()

    await async_db.refresh(bal_row)
    # Total expected balance = initial (5000) + principal (50000) + net_pnl (500) = 55500.0
    assert bal_row.balance == 55500.0


@pytest.mark.asyncio
async def test_bot_engine_adjust_cached_balance_paper_futures_applies_net_pnl_only(async_db):
    """Verify that paper futures close applies net PnL without duplicating principal."""
    engine = BotRunner(bot_id=1, exchange_manager=MagicMock(), stop_event=asyncio.Event())
    
    trade = Trade(
        id=102,
        user_id=1,
        mode="paper",
        market_type="futures",
        symbol="BTC/USDT",
        quantity=1.0,
        entry_price=50000.0,
    )

    from sqlalchemy import select, and_
    res = await async_db.execute(
        select(UserEnvironmentBalance).where(
            and_(
                UserEnvironmentBalance.user_id == 1,
                UserEnvironmentBalance.mode == "paper",
                UserEnvironmentBalance.market_type == "futures",
            )
        )
    )
    bal_row = res.scalar_one()
    bal_row.balance = 10000.0
    await async_db.commit()

    # Full close with +$500 net PnL
    net_pnl = 500.0
    await engine._adjust_cached_balance_after_close(
        async_db, trade, "paper", "futures", net_pnl, released_principal=50000.0
    )
    await async_db.commit()

    await async_db.refresh(bal_row)
    # Total expected balance = 10000 + 500 = 10500.0
    assert bal_row.balance == 10500.0


@pytest.mark.asyncio
async def test_positions_manual_close_spot_balance_refund(async_db):
    """Verify positions.py _adjust_cached_balance_after_manual_close refunds spot entry capital."""
    from app.api.v1.positions import _adjust_cached_balance_after_manual_close
    
    trade = Trade(
        id=103,
        user_id=1,
        mode="paper",
        market_type="spot",
        symbol="ETH/USDT",
        quantity=2.0,
        entry_price=3000.0,
    )

    from sqlalchemy import select, and_
    res = await async_db.execute(
        select(UserEnvironmentBalance).where(
            and_(
                UserEnvironmentBalance.user_id == 1,
                UserEnvironmentBalance.mode == "paper",
                UserEnvironmentBalance.market_type == "spot",
            )
        )
    )
    bal_row = res.scalar_one()
    bal_row.balance = 4000.0
    await async_db.commit()

    # Manual close with -$100 net loss
    released_principal = 6000.0
    net_pnl = -100.0
    await _adjust_cached_balance_after_manual_close(
        async_db, trade, "paper", "spot", net_pnl, released_principal=released_principal
    )
    await async_db.commit()

    await async_db.refresh(bal_row)
    # Total expected balance = 4000 + 6000 - 100 = 9900.0
    assert bal_row.balance == 9900.0
