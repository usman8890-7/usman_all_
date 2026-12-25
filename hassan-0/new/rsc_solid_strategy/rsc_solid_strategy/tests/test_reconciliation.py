import sys
import os
import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, and_, delete

# Setup project root and backend in path
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
if BACKEND not in sys.path:
    sys.path.insert(0, BACKEND)
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from app.database.models import Trade, BotConfig, OrphanExchangePosition, User, UserEnvironmentBalance
from app.database.session import AsyncSessionLocal, init_db, engine
from app.workers.bot_worker import process_position_reconciliation
from app.core.exchange_manager import ExchangeManager

class MockExchange:
    def __init__(self, positions=None, closed_orders=None, order_info=None, price=100.0):
        self.positions = positions or []
        self.closed_orders = closed_orders or []
        self.order_info = order_info or {}
        self.price = price
        self.id = "binance"
        self.has = {
            "fetchClosedOrders": True,
            "fetchOrder": True,
        }
        self.options = {"defaultType": "future"}

    def fetch_positions(self):
        return self.positions

    def fetch_closed_orders(self, symbol, limit=10):
        return self.closed_orders

    def fetch_order(self, order_id, symbol):
        return self.order_info.get(order_id, {"status": "open"})

    def fetch_balance(self, params=None):
        return {"total": {"USDT": 10000.0}, "free": {"USDT": 10000.0}}

class MockExchangeManager:
    def __init__(self, mock_exchange):
        self.mock_exchange = mock_exchange
        self._market_types = {"binance": "futures"}
        self.market_orders = []

    def is_connected(self, exchange_id):
        return True

    def get_connection_mode(self, exchange_id):
        return "testnet"

    def get_exchange(self, exchange_id):
        return self.mock_exchange

    def fetch_positions(self, exchange_id):
        return self.mock_exchange.fetch_positions()

    def fetch_price(self, exchange_id, symbol, market_type="futures"):
        return self.mock_exchange.price

    def resolve_leverage(self, *args, **kwargs):
        return 1

    def create_order(self, exchange_id, symbol, side, qty,
                     price=None, order_type="market", params=None,
                     market_type="futures", leverage=1, margin_mode="cross"):
        self.market_orders.append({
            "exchange_id": exchange_id,
            "symbol": symbol,
            "side": side,
            "qty": qty,
            "order_type": order_type,
            "params": params or {},
            "market_type": market_type,
        })
        return {"id": f"market_close_{len(self.market_orders)}"}

async def clear_db():
    async with AsyncSessionLocal() as db:
        await db.execute(delete(Trade))
        await db.execute(delete(BotConfig))
        await db.execute(delete(OrphanExchangePosition))
        await db.commit()

async def setup_test_environment():
    # Force test sqlite in-memory db for testing
    os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
    await init_db()
    
    async with AsyncSessionLocal() as db:
        user = await db.get(User, 1)
        if not user:
            user = User(
                id=1,
                email="test@example.com",
                username="testuser",
                hashed_password="hash",
                role="USER",
                is_active=True
            )
            db.add(user)
        
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(
                    UserEnvironmentBalance.user_id == 1,
                    UserEnvironmentBalance.mode == "testnet",
                    UserEnvironmentBalance.market_type == "futures"
                )
            )
        )
        bal = res_bal.scalar_one_or_none()
        if not bal:
            bal = UserEnvironmentBalance(
                user_id=1,
                mode="testnet",
                market_type="futures",
                balance=10000.0
            )
            db.add(bal)
        await db.commit()

async def test_reconciliation_matched_position():
    print("[*] Running test_reconciliation_matched_position...")
    await clear_db()
    
    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="BTCUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        
        trade = Trade(
            id=10,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="BTCUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=0.1,
            entry_price=50000.0,
            stop_loss=48000.0,
            take_profit=55000.0,
            status="OPEN"
        )
        db.add(trade)
        await db.commit()

    exchange = MockExchange(
        positions=[
            {
                "symbol": "BTCUSDT",
                "contracts": 0.1,
                "entryPrice": 50000.0,
                "side": "LONG",
                "leverage": 1.0
            }
        ],
        price=50000.0
    )
    em = MockExchangeManager(exchange)

    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)
        
        trade_db = await db.get(Trade, 10)
        assert trade_db.reconciliation_status == "MATCHED", f"Expected MATCHED, got {trade_db.reconciliation_status}"
        assert trade_db.reconciliation_error_count == 0, f"Expected error count 0, got {trade_db.reconciliation_error_count}"
    print("    [x] Matched position reconciliation verified successfully")

async def test_reconciliation_corrects_open_trade_size_drift():
    print("[*] Running test_reconciliation_corrects_open_trade_size_drift...")
    await clear_db()

    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="BTCUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)

        trade = Trade(
            id=14,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="BTCUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=0.1,
            filled_quantity=0.1,
            entry_price=50000.0,
            stop_loss=49000.0,
            take_profit=53000.0,
            leverage=5.0,
            status="OPEN",
        )
        db.add(trade)
        await db.commit()

    exchange = MockExchange(
        positions=[
            {
                "symbol": "BTCUSDT",
                "contracts": 0.05,
                "entryPrice": 50100.0,
                "side": "LONG",
                "leverage": 10.0
            }
        ],
        price=50100.0
    )
    em = MockExchangeManager(exchange)

    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)

        trade_db = await db.get(Trade, 14)
        assert trade_db.reconciliation_status == "MATCHED"
        assert trade_db.quantity == 0.05
        assert trade_db.filled_quantity == 0.05
        assert trade_db.entry_price == 50100.0
        assert trade_db.leverage == 10.0
        assert trade_db.risk_amount_usd == 55.0
        assert "Size drift corrected" in trade_db.drift_reason
    print("    [x] Open trade size drift correction verified successfully")

async def test_reconciliation_orphan_position():
    print("[*] Running test_reconciliation_orphan_position...")
    await clear_db()

    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="BTCUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        await db.commit()

    exchange = MockExchange(
        positions=[
            {
                "symbol": "ETHUSDT",
                "contracts": 1.0,
                "entryPrice": 3000.0,
                "side": "LONG",
                "leverage": 2.0
            }
        ],
        price=3000.0
    )
    em = MockExchangeManager(exchange)
    
    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)
        
        res = await db.execute(select(OrphanExchangePosition).where(OrphanExchangePosition.symbol == "ETHUSDT"))
        orphan = res.scalar_one_or_none()
        assert orphan is not None, "Orphan position record was not created"
        assert orphan.size == 1.0
        assert orphan.entry_price == 3000.0
        assert orphan.side == "LONG"
    print("    [x] Orphan position detection verified successfully")

async def test_reconciliation_auto_closes_leftover_for_closed_trade():
    print("[*] Running test_reconciliation_auto_closes_leftover_for_closed_trade...")
    await clear_db()

    closed_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=5)
    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="ONEUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        trade = Trade(
            id=15,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="ONEUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=866551.0,
            entry_price=0.001154,
            stop_loss=0.00114246,
            take_profit=0.001192082,
            status="LOSS",
            exit_reason="SL",
            closed_at=closed_at,
        )
        db.add(trade)
        await db.commit()

    exchange = MockExchange(
        positions=[
            {
                "symbol": "ONEUSDT",
                "contracts": 866551.0,
                "entryPrice": 0.001154,
                "side": "LONG",
                "leverage": 1.0
            }
        ],
        price=0.00115
    )
    em = MockExchangeManager(exchange)

    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)

        res = await db.execute(select(OrphanExchangePosition).where(OrphanExchangePosition.symbol == "ONEUSDT"))
        orphan = res.scalar_one_or_none()
        assert orphan is None, "Closed-trade leftover should be auto-closed, not turned into Exchange Only"

        trade_db = await db.get(Trade, 15)
        assert trade_db.reconciliation_status == "MATCHED"
        assert trade_db.manual_action_detected is True
        assert "Exchange leftover auto-closed" in trade_db.notes

        assert len(em.market_orders) == 1
        assert em.market_orders[0]["exchange_id"] == "binance:u_1:testnet:futures"
        assert em.market_orders[0]["side"] == "SELL"
        assert em.market_orders[0]["qty"] == 866551.0
        assert em.market_orders[0]["params"] == {"positionSide": "LONG"}
    print("    [x] Closed-trade leftover auto-close verified successfully")

async def test_reconciliation_filled_pending_entry():
    print("[*] Running test_reconciliation_filled_pending_entry...")
    await clear_db()
    
    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="SOLUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        trade = Trade(
            id=11,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="SOLUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=10.0,
            entry_price=150.0,
            stop_loss=140.0,
            take_profit=180.0,
            status="PENDING_ENTRY",
            order_id="order_999"
        )
        db.add(trade)
        await db.commit()

    exchange = MockExchange(
        positions=[
            {
                "symbol": "SOLUSDT",
                "contracts": 10.0,
                "entryPrice": 150.0,
                "side": "LONG",
                "leverage": 1.0
            }
        ],
        price=150.0
    )
    em = MockExchangeManager(exchange)
    
    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)
        
        trade_db = await db.get(Trade, 11)
        assert trade_db.status == "OPEN", f"Expected status OPEN, got {trade_db.status}"
        assert trade_db.reconciliation_status == "MATCHED", f"Expected reconciliation MATCHED, got {trade_db.reconciliation_status}"
    print("    [x] Filled pending entry order tracking verified successfully")

async def test_reconciliation_exchange_manual_close():
    print("[*] Running test_reconciliation_exchange_manual_close...")
    await clear_db()
    
    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="ADAUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        trade = Trade(
            id=12,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="ADAUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=100.0,
            entry_price=0.50,
            stop_loss=0.45,
            take_profit=0.60,
            status="OPEN",
            reconciliation_error_count=0
        )
        db.add(trade)
        await db.commit()

    exchange = MockExchange(positions=[], price=0.48)
    em = MockExchangeManager(exchange)
    
    import app.workers.bot_worker as bw
    
    async with AsyncSessionLocal() as db:
        # Tick 1: sets mismatch state and error count to 1
        bw._last_reconciled = 0.0
        await process_position_reconciliation(db, em)
        trade_db = await db.get(Trade, 12)
        assert trade_db.status == "OPEN", f"Expected OPEN, got {trade_db.status}"
        assert trade_db.reconciliation_error_count == 1
        assert trade_db.reconciliation_status == "MISMATCHED"
        
        # Tick 2: error count to 2
        bw._last_reconciled = 0.0
        await process_position_reconciliation(db, em)
        trade_db = await db.get(Trade, 12)
        assert trade_db.reconciliation_error_count == 2
        
        # Tick 3: error count to 3 -> closed
        bw._last_reconciled = 0.0
        await process_position_reconciliation(db, em)
        trade_db = await db.get(Trade, 12)
        assert trade_db.status in ("WIN", "LOSS"), f"Expected closed state, got {trade_db.status}"
        assert trade_db.exit_reason == "MANUAL_EXCHANGE"
        assert trade_db.exit_price == 0.48
    print("    [x] Manual exchange closure detection verified successfully")

async def test_reconciliation_tp_sl_hit():
    print("[*] Running test_reconciliation_tp_sl_hit...")
    await clear_db()
    
    async with AsyncSessionLocal() as db:
        bot = BotConfig(
            id=1,
            name="Test Bot",
            exchange="binance",
            symbol="XRPUSDT",
            timeframe="1h",
            mode="testnet",
            active=True,
            market_type="futures",
            user_id=1
        )
        db.add(bot)
        trade = Trade(
            id=13,
            bot_id=1,
            user_id=1,
            exchange="binance",
            symbol="XRPUSDT",
            timeframe="1h",
            market_type="futures",
            mode="testnet",
            side="BUY",
            direction="LONG",
            quantity=100.0,
            entry_price=0.60,
            stop_loss=0.50,
            take_profit=0.80,
            status="OPEN",
            reconciliation_error_count=2
        )
        db.add(trade)
        await db.commit()

    closed_orders = [
        {
            "id": "tp_order_123",
            "status": "closed",
            "symbol": "XRP/USDT:USDT",
            "type": "take_profit",
            "side": "sell",
            "price": 0.80,
            "average": 0.80,
            "info": {"takeProfit": True}
        }
    ]
    
    exchange = MockExchange(positions=[], closed_orders=closed_orders, price=0.80)
    em = MockExchangeManager(exchange)
    
    import app.workers.bot_worker as bw
    bw._last_reconciled = 0.0

    async with AsyncSessionLocal() as db:
        await process_position_reconciliation(db, em)
        
        trade_db = await db.get(Trade, 13)
        assert trade_db.status == "WIN", f"Expected status WIN, got {trade_db.status}"
        assert trade_db.exit_reason == "TP", f"Expected exit reason TP, got {trade_db.exit_reason}"
        assert trade_db.exit_price == 0.80
    print("    [x] Manual TP/SL hit identification verified successfully")

async def main():
    print("=" * 60)
    print("  POSITION RECONCILIATION ENGINE INTEGRATION TEST SUITE")
    print("=" * 60)
    
    try:
        await setup_test_environment()
        await test_reconciliation_matched_position()
        await test_reconciliation_corrects_open_trade_size_drift()
        await test_reconciliation_orphan_position()
        await test_reconciliation_auto_closes_leftover_for_closed_trade()
        await test_reconciliation_filled_pending_entry()
        await test_reconciliation_exchange_manual_close()
        await test_reconciliation_tp_sl_hit()
        
        print()
        print("=" * 60)
        print("  ALL POSITION RECONCILIATION VERIFICATION TESTS PASSED!")
        print("=" * 60)
    except Exception as e:
        print(f"\n[!] RECONCILIATION TEST CRITICALLY FAILED: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
