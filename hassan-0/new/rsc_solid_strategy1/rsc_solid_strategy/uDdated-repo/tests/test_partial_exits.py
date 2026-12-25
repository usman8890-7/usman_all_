import sys
import os
import pytest
from datetime import datetime, timezone
from sqlalchemy import select, and_, delete

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
for p in (BACKEND, ROOT):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")

from app.database.models import Trade, BotConfig, User, UserEnvironmentBalance
from app.database.session import AsyncSessionLocal, init_db
from app.workers.bot_worker import process_active_paper_trades

class MockExchangeManager:
    def __init__(self, price=100.0):
        self.price = price

    def fetch_price(self, exchange_id, symbol, market_type="futures"):
        return self.price

@pytest.fixture(autouse=True)
async def _seed_test_db():
    await init_db()
    async with AsyncSessionLocal() as db:
        user = await db.get(User, 1)
        if not user:
            db.add(User(id=1, email="u@u.com", username="u", hashed_password="x", role="USER", is_active=True))
        
        # User paper futures balance
        res_fut = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "paper",
                     UserEnvironmentBalance.market_type == "futures")
            )
        )
        bal_row = res_fut.scalar_one_or_none()
        if bal_row:
            bal_row.balance = 10000.0
        else:
            db.add(UserEnvironmentBalance(user_id=1, mode="paper", market_type="futures", balance=10000.0))
            
        await db.commit()
    yield
    async with AsyncSessionLocal() as db:
        await db.execute(delete(Trade))
        await db.commit()

@pytest.mark.anyio
async def test_paper_trade_partial_exit_and_final_close():
    # 1. Seed a trade eligible for Scenario D (15RR)
    # Entry = 100, Stop Loss = 98 (risk = 2)
    # Target = 130 (RR = 15.0)
    # Half RR target = 7.5 -> Partial Level = 100 + 7.5 * 2 = 115.0
    from datetime import timedelta
    async with AsyncSessionLocal() as db:
        trade = Trade(
            id=200,
            bot_id=1,
            symbol="BTCUSDT",
            exchange="binance",
            mode="paper",
            market_type="futures",
            side="BUY",
            direction="LONG",
            quantity=10.0,  # 10 BTC
            entry_price=100.0,
            stop_loss=98.0,
            take_profit=130.0,
            status="OPEN",
            risk_reward_ratio=15.0,
            user_id=1,
            timeframe="4h",
            opened_at=datetime.now(timezone.utc) - timedelta(hours=5),
            strategy_snapshot={}
        )
        db.add(trade)
        await db.commit()

    # Create mock exchange manager at partial level (115.0)
    em = MockExchangeManager(price=115.0)

    # Run paper trades loop
    async with AsyncSessionLocal() as db:
        await process_active_paper_trades(db, em)
        
        # Fetch trade
        t = await db.get(Trade, 200)
        
        # Quantity should be cut in half
        assert t.quantity == 5.0
        assert t.status == "OPEN"
        p_exits = t.strategy_snapshot.get("partial_exits", [])
        assert len(p_exits) == 1
        assert p_exits[0]["price"] == 115.0
        assert p_exits[0]["qty"] == 5.0
        # PnL booked for 5 BTC: (115 - 100) * 5 = 75
        assert p_exits[0]["pnl"] == 75.0
        
        # Verify balance is updated with net PnL of partial exit
        # taker_fee defaults to 0.1% -> fee_partial = 100 * 5 * 0.001 * 2 = 1.0
        # net_pnl_partial = 75.0 - 1.0 = 74.0
        # balance = 10000.0 + 74.0 = 10074.0
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "paper",
                     UserEnvironmentBalance.market_type == "futures")
            )
        )
        bal = res_bal.scalar_one()
        assert float(bal.balance) == 10074.0

    # 2. Price reaches final TP level (130.0)
    em.price = 130.0
    async with AsyncSessionLocal() as db:
        await process_active_paper_trades(db, em)
        
        t = await db.get(Trade, 200)
        # Status should be WIN
        assert t.status == "WIN"
        assert t.exit_reason == "TP"
        
        # Remaining PnL = (130 - 100) * 5 = 150.0
        # Total PnL = 75.0 (partial) + 150.0 (final) = 225.0
        assert t.pnl == 225.0
        
        # Remaining fee = 100 * 5 * 0.001 * 2 = 1.0
        # Total fee = 1.0 (partial) + 1.0 (final) = 2.0
        assert t.fee_paid == 2.0
        assert t.net_pnl == 223.0
        
        # Verify final balance is 10000.0 + 223.0 = 10223.0
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "paper",
                     UserEnvironmentBalance.market_type == "futures")
            )
        )
        bal = res_bal.scalar_one()
        assert float(bal.balance) == 10223.0
