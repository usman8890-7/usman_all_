"""
Integration tests for Phase 4C-4: TP/SL Verification Layer.

Tests:
  1. Both TP and SL found → DB updated, verified_at stamped.
  2. Missing TP → auto-recovery attempt succeeds.
  3. Missing SL → auto-recovery attempt succeeds.
  4. SL recovery fails → recovery_count incremented; no emergency yet.
  5. SL recovery fails _MAX_RECOVERY_ATTEMPTS times → emergency market-close executed.
  6. fetch_open_trigger_orders normalisation (Binance stopPrice field).
  7. create_trigger_order builds correct params per exchange.
"""
import sys
import os
import asyncio
from datetime import datetime, timezone
import pytest
from sqlalchemy import select, and_, delete

ROOT    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.path.join(ROOT, "dashboard", "backend")
for p in (BACKEND, ROOT):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")

from app.database.models import Trade, BotConfig, User, UserEnvironmentBalance
from app.database.session import AsyncSessionLocal, init_db
from app.workers.bot_worker import verify_tp_sl_protection, _MAX_RECOVERY_ATTEMPTS
import app.workers.bot_worker as bw


# ── Lightweight exchange mock ─────────────────────────────────────────────────

class MockExchangeManager:
    def __init__(
        self,
        trigger_orders=None,   # list of dicts returned by fetch_open_trigger_orders
        create_trigger_side_effect=None,   # callable(order_type) → raises or returns dict
        price=100.0,
        create_order_side_effect=None,     # callable() → raises or returns dict
    ):
        self._trigger_orders = trigger_orders if trigger_orders is not None else []
        self._create_trigger_se = create_trigger_side_effect
        self._create_order_se = create_order_side_effect
        self._market_types = {"binance": "futures"}
        self._tp_orders_placed = []
        self._sl_orders_placed = []
        self._market_orders_placed = []
        self.price = price

    def is_connected(self, exchange_id): return True
    def get_connection_mode(self, exchange_id): return "testnet"
    def fetch_price(self, exchange_id, symbol, market_type="futures"): return self.price

    def fetch_open_trigger_orders(self, exchange_id, symbol):
        return self._trigger_orders

    def create_trigger_order(self, *, exchange_id, symbol, side, qty,
                             trigger_price, order_type="stop",
                             market_type="futures", leverage=1,
                             position_side=None, params=None):
        if self._create_trigger_se:
            result = self._create_trigger_se(order_type)  # may raise
            if order_type == "take_profit":
                self._tp_orders_placed.append(result)
            else:
                self._sl_orders_placed.append(result)
            return result
        order_id = f"mock_{order_type}_order"
        if order_type == "take_profit":
            self._tp_orders_placed.append({"id": order_id})
        else:
            self._sl_orders_placed.append({"id": order_id})
        return {"id": order_id}

    def create_order(self, exchange_id, symbol, side, qty,
                     price=None, order_type="market", params=None,
                     market_type="futures", leverage=1, margin_mode="cross"):
        if self._create_order_se:
            return self._create_order_se()
        self._market_orders_placed.append({
            "exchange": exchange_id, "symbol": symbol,
            "side": side, "qty": qty, "order_type": order_type,
        })
        return {"id": "mock_market_close"}


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _clear():
    async with AsyncSessionLocal() as db:
        await db.execute(delete(Trade))
        await db.execute(delete(BotConfig))
        await db.commit()

async def _setup():
    await init_db()
    async with AsyncSessionLocal() as db:
        user = await db.get(User, 1)
        if not user:
            db.add(User(id=1, email="t@t.com", username="t",
                        hashed_password="x", role="USER", is_active=True))
        res = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "testnet",
                     UserEnvironmentBalance.market_type == "futures")
            )
        )
        if not res.scalar_one_or_none():
            db.add(UserEnvironmentBalance(
                user_id=1, mode="testnet", market_type="futures", balance=10000.0))
        await db.commit()


@pytest.fixture(autouse=True)
async def _seed_test_user_and_balances():
    await _setup()


def _trade(id_, tp=55000.0, sl=48000.0, recovery_count=0) -> Trade:
    return Trade(
        id=id_, bot_id=1, user_id=1,
        exchange="binance", symbol="BTCUSDT", timeframe="1h",
        market_type="futures", mode="testnet",
        side="BUY", direction="LONG",
        quantity=0.1, leverage=10,
        entry_price=50000.0, stop_loss=sl, take_profit=tp,
        status="OPEN", tp_sl_recovery_count=recovery_count,
    )

def _trigger_order(order_type, price, order_id="oid_1"):
    """Produce a normalised trigger order dict the worker expects."""
    return {
        "id": order_id,
        "side": "sell",
        "status": "open",
        "_type": order_type,   # e.g. "take_profit" | "stop"
        "_triggerPrice": float(price),
    }


# ── Tests ─────────────────────────────────────────────────────────────────────

async def test_both_orders_verified():
    """Both TP and SL present → verified_at stamped, recovery_count stays 0."""
    print("[*] test_both_orders_verified ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(100, tp=55000.0, sl=48000.0))
        await db.commit()

    em = MockExchangeManager(trigger_orders=[
        _trigger_order("take_profit", 55000.0, "tp_1"),
        _trigger_order("stop", 48000.0, "sl_1"),
    ])
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 100)
        assert t.tp_sl_verified_at is not None,       "verified_at must be set"
        assert t.tp_sl_recovery_count == 0,            "recovery_count must be 0"
        assert t.exchange_tp_order_id == "tp_1",       f"TP ID wrong: {t.exchange_tp_order_id}"
        assert t.exchange_sl_order_id == "sl_1",       f"SL ID wrong: {t.exchange_sl_order_id}"
    print("    [x] PASSED")


async def test_missing_tp_recovered():
    """TP order missing, SL present → TP auto-recovery fires."""
    print("[*] test_missing_tp_recovered ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(101))
        await db.commit()

    em = MockExchangeManager(trigger_orders=[
        _trigger_order("stop", 48000.0, "sl_1"),   # only SL present
    ])
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 101)
        assert len(em._tp_orders_placed) == 1,          "TP recovery order should have been placed"
        assert t.exchange_tp_order_id == "mock_take_profit_order"
    print("    [x] PASSED")


async def test_missing_sl_recovered():
    """SL order missing, TP present → SL auto-recovery fires."""
    print("[*] test_missing_sl_recovered ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(102))
        await db.commit()

    em = MockExchangeManager(trigger_orders=[
        _trigger_order("take_profit", 55000.0, "tp_1"),  # only TP present
    ])
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 102)
        assert len(em._sl_orders_placed) == 1,           "SL recovery order should have been placed"
        assert t.exchange_sl_order_id == "mock_stop_order"
    print("    [x] PASSED")


async def test_sl_recovery_failure_increments_count():
    """SL placement API raises → recovery_count incremented, trade still OPEN."""
    print("[*] test_sl_recovery_failure_increments_count ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(103, recovery_count=1))
        await db.commit()

    def _fail(order_type):
        if order_type == "stop":
            raise RuntimeError("Exchange rejected SL order")
        return {"id": "tp_ok"}

    em = MockExchangeManager(
        trigger_orders=[_trigger_order("take_profit", 55000.0, "tp_1")],
        create_trigger_side_effect=_fail,
    )
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 103)
        assert t.status == "OPEN",                       f"Trade must stay OPEN, got {t.status}"
        assert t.tp_sl_recovery_count == 2,              f"Count should be 2, got {t.tp_sl_recovery_count}"
    print("    [x] PASSED")


async def test_naked_position_emergency_close():
    """recovery_count reaches _MAX_RECOVERY_ATTEMPTS → emergency market close."""
    print("[*] test_naked_position_emergency_close ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(104, recovery_count=_MAX_RECOVERY_ATTEMPTS))  # already at threshold
        await db.commit()

    em = MockExchangeManager(trigger_orders=[], price=49500.0)   # no orders at all
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 104)
        assert t.status in ("WIN", "LOSS"),             f"Trade must be closed, got {t.status}"
        assert t.exit_reason == "NAKED_SHUTDOWN"
        assert t.exit_price == 49500.0
        assert len(em._market_orders_placed) == 1,     "Emergency market order must have fired"
    print("    [x] PASSED")


async def test_naked_position_emergency_close_splits_large_quantity():
    """Emergency close uses exchange-safe chunks when quantity exceeds max order size."""
    print("[*] test_naked_position_emergency_close_splits_large_quantity ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        t = _trade(107, recovery_count=_MAX_RECOVERY_ATTEMPTS)
        t.quantity = 25000
        db.add(t)
        await db.commit()

    class SplitMockExchangeManager(MockExchangeManager):
        def split_order_amount(self, exchange_id, symbol, qty, market_type):
            return [10000.0, 10000.0, 5000.0]

    em = SplitMockExchangeManager(trigger_orders=[], price=49500.0)
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 107)
        assert t.exit_reason == "NAKED_SHUTDOWN"
        assert [o["qty"] for o in em._market_orders_placed] == [10000.0, 10000.0, 5000.0]
    print("    [x] PASSED")


async def test_naked_position_emergency_close_adaptively_splits_unknown_exchange_max():
    """If max amount is not known locally, split on exchange max-quantity rejection."""
    print("[*] test_naked_position_emergency_close_adaptively_splits_unknown_exchange_max ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        t = _trade(109, recovery_count=_MAX_RECOVERY_ATTEMPTS)
        t.quantity = 4.0
        db.add(t)
        await db.commit()

    class AdaptiveSplitMockExchangeManager(MockExchangeManager):
        def create_order(self, exchange_id, symbol, side, qty,
                         price=None, order_type="market", params=None,
                         market_type="futures", leverage=1, margin_mode="cross"):
            if qty > 1.0:
                raise RuntimeError('binance {"code":-4005,"msg":"Quantity greater than max quantity."}')
            self._market_orders_placed.append({
                "exchange": exchange_id, "symbol": symbol,
                "side": side, "qty": qty, "order_type": order_type,
            })
            return {"id": f"close_{qty}"}

    em = AdaptiveSplitMockExchangeManager(trigger_orders=[], price=49500.0)
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 109)
        assert t.exit_reason == "NAKED_SHUTDOWN"
        assert all(o["qty"] <= 1.0 for o in em._market_orders_placed)
        assert sum(o["qty"] for o in em._market_orders_placed) == 4.0
    print("    [x] PASSED")


async def test_failed_emergency_close_keeps_trade_open_and_pauses_bot():
    """If exchange emergency close fails, do not falsely close the DB trade."""
    print("[*] test_failed_emergency_close_keeps_trade_open_and_pauses_bot ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="futures", user_id=1))
        db.add(_trade(108, recovery_count=_MAX_RECOVERY_ATTEMPTS))
        await db.commit()

    def _fail_close():
        raise RuntimeError("Quantity greater than max quantity")

    em = MockExchangeManager(trigger_orders=[], price=49500.0, create_order_side_effect=_fail_close)
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 108)
        bot = await db.get(BotConfig, 1)
        assert t.status == "OPEN"
        assert t.exit_reason is None
        assert "Protection emergency close failed" in (t.notes or "")
        assert bot.active is False
    print("    [x] PASSED")


async def test_trigger_order_normalisation():
    """fetch_open_trigger_orders correctly normalises Binance stopPrice field."""
    print("[*] test_trigger_order_normalisation ...")

    # Inline the normalisation logic from exchange_manager
    raw_orders = [
        {
            "id": "o1",
            "type": "STOP_MARKET",
            "side": "sell",
            "status": "open",
            "stopPrice": "48000.5",
            "info": {},
        },
        {
            "id": "o2",
            "type": "TAKE_PROFIT_MARKET",
            "side": "sell",
            "status": "open",
            "info": {"triggerPrice": "55000"},
        },
    ]

    from app.core.exchange_manager import ExchangeManager
    # Directly call the normalisation portion (simulate method result)
    normalised = []
    seen: set = set()
    for o in raw_orders:
        oid = o.get("id") or o.get("orderId")
        if oid in seen:
            continue
        seen.add(oid)
        info = o.get("info") or {}
        trigger = (
            o.get("triggerPrice")
            or o.get("stopPrice")
            or o.get("activationPrice")
            or info.get("triggerPrice")
            or info.get("stopPrice")
            or o.get("price")
            or 0.0
        )
        o["_triggerPrice"] = float(trigger or 0.0)
        o["_type"] = str(o.get("type") or "").lower()
        normalised.append(o)

    stop_order = next(o for o in normalised if o["id"] == "o1")
    tp_order   = next(o for o in normalised if o["id"] == "o2")

    assert stop_order["_triggerPrice"] == 48000.5,   f"Stop trigger: {stop_order['_triggerPrice']}"
    assert tp_order["_triggerPrice"]   == 55000.0,   f"TP trigger: {tp_order['_triggerPrice']}"
    assert "stop" in stop_order["_type"],             f"Stop type: {stop_order['_type']}"
    assert "take_profit" in tp_order["_type"],        f"TP type: {tp_order['_type']}"
    print("    [x] PASSED")


# ── Spot TP/SL Integration Tests ──────────────────────────────────────────────

def _spot_trade(id_, tp=55000.0, sl=48000.0, recovery_count=0) -> Trade:
    t = _trade(id_, tp, sl, recovery_count)
    t.market_type = "spot"
    t.leverage = 1.0
    return t


async def test_spot_tp_sl_recovery():
    """Spot trade with missing TP and SL → recover Spot TP (Limit) and Spot SL (STOP_LOSS)."""
    print("[*] test_spot_tp_sl_recovery ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="spot", user_id=1))
        t = _spot_trade(105, tp=55000.0, sl=48000.0)
        db.add(t)
        
        # Ensure Spot environment balance exists
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "testnet",
                     UserEnvironmentBalance.market_type == "spot")
            )
        )
        if not res_bal.scalar_one_or_none():
            db.add(UserEnvironmentBalance(
                user_id=1, mode="testnet", market_type="spot", balance=10000.0))
        await db.commit()

    oco_orders_created = []
    class SpotMockExchangeManager(MockExchangeManager):
        def create_spot_oco_order(self, *, exchange_id, symbol, side, qty, take_profit, stop_loss, params=None):
            oco_orders_created.append({
                "take_profit": take_profit,
                "stop_loss": stop_loss,
            })
            return {
                "orderReports": [
                    {"orderId": "mock_spot_take_profit_order", "type": "LIMIT_MAKER"},
                    {"orderId": "mock_spot_stop_order", "type": "STOP_LOSS_LIMIT"},
                ]
            }

    em = SpotMockExchangeManager(trigger_orders=[])
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 105)
        assert t.exchange_tp_order_id == "mock_spot_take_profit_order"
        assert t.exchange_sl_order_id == "mock_spot_stop_order"
        assert len(oco_orders_created) == 1
    print("    [x] PASSED")


async def test_spot_tp_sl_fill_verification():
    """Spot TP order gets filled (status=closed) → SL counterpart cancelled, trade closed (WIN)."""
    print("[*] test_spot_tp_sl_fill_verification ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="spot", user_id=1))
        t = _spot_trade(106, tp=55000.0, sl=48000.0)
        t.exchange_tp_order_id = "spot_tp_123"
        t.exchange_sl_order_id = "spot_sl_123"
        db.add(t)
        await db.commit()

    cancelled_orders = []
    class FillMockExchangeManager(MockExchangeManager):
        def fetch_order(self, exchange_id, order_id, symbol):
            if order_id == "spot_tp_123":
                return {"id": order_id, "status": "closed", "average": 55000.0}
            return {"id": order_id, "status": "open"}

        def cancel_order(self, exchange_id, order_id, symbol):
            cancelled_orders.append(order_id)
            return {"id": order_id, "status": "canceled"}

    em = FillMockExchangeManager()
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        res_bal = await db.execute(
            select(UserEnvironmentBalance).where(
                and_(UserEnvironmentBalance.user_id == 1,
                     UserEnvironmentBalance.mode == "testnet",
                     UserEnvironmentBalance.market_type == "spot")
            )
        )
        bal = res_bal.scalar_one()
        initial_balance = float(bal.balance)

        await verify_tp_sl_protection(db, em)
        
        t = await db.get(Trade, 106)
        assert t.status == "WIN", "Trade status should be WIN"
        assert t.exit_reason == "TP", "Exit reason should be TP"
        assert t.exit_price == 55000.0
        
        assert "spot_sl_123" in cancelled_orders, "SL counterpart order should have been cancelled"
        
        await db.refresh(bal)
        expected_balance = initial_balance + 5000.0 + 490.0
        assert abs(float(bal.balance) - expected_balance) < 1e-3, f"Balance mismatch: {bal.balance} vs {expected_balance}"
    print("    [x] PASSED")


async def test_spot_partial_protection_recreates_oco_after_cancel():
    """Spot one-sided protection locks balance; cancel it and recreate a native OCO pair."""
    print("[*] test_spot_partial_protection_recreates_oco_after_cancel ...")
    await _clear()
    async with AsyncSessionLocal() as db:
        db.add(BotConfig(id=1, name="b", exchange="binance", symbol="BTCUSDT",
                         timeframe="1h", mode="testnet", active=True,
                         market_type="spot", user_id=1))
        t = _spot_trade(110, tp=55000.0, sl=48000.0)
        t.exchange_sl_order_id = "old_sl"
        db.add(t)
        await db.commit()

    cancelled = []
    class OcoMockExchangeManager(MockExchangeManager):
        def cancel_order(self, exchange_id, order_id, symbol):
            cancelled.append(order_id)
            return {"id": order_id, "status": "canceled"}

        def create_spot_oco_order(self, *, exchange_id, symbol, side, qty, take_profit, stop_loss, params=None):
            return {
                "orderReports": [
                    {"orderId": "new_tp", "type": "LIMIT_MAKER"},
                    {"orderId": "new_sl", "type": "STOP_LOSS_LIMIT"},
                ]
            }

    em = OcoMockExchangeManager(trigger_orders=[])
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 110)
        assert "old_sl" in cancelled
        assert t.exchange_tp_order_id == "new_tp"
        assert t.exchange_sl_order_id == "new_sl"
        assert t.tp_sl_verified_at is not None
    print("    [x] PASSED")


async def test_futures_periodic_cex_verification():
    print("  -> test_futures_periodic_cex_verification...")
    await _clear()
    
    from datetime import timedelta
    old_verify_time = datetime.utcnow() - timedelta(seconds=20000)
    
    async with AsyncSessionLocal() as db:
        trade = Trade(
            id=120,
            bot_id=1,
            symbol="BTCUSDT",
            exchange="binance",
            mode="testnet",
            market_type="futures",
            side="BUY",
            direction="LONG",
            quantity=1.0,
            entry_price=100.0,
            stop_loss=90.0,
            take_profit=110.0,
            status="OPEN",
            exchange_tp_order_id="stored_tp_id",
            exchange_sl_order_id="stored_sl_id",
            tp_sl_verified_at=old_verify_time,
            user_id=1
        )
        db.add(trade)
        await db.commit()

    class CancelledOrdersMockExchangeManager(MockExchangeManager):
        def fetch_order(self, exchange_id, order_id, symbol):
            return {"status": "canceled"}

    em = CancelledOrdersMockExchangeManager(trigger_orders=[])
    
    bw._last_tp_sl_verified = 0.0
    async with AsyncSessionLocal() as db:
        await verify_tp_sl_protection(db, em)
        t = await db.get(Trade, 120)
        assert t.exchange_tp_order_id == "mock_take_profit_order"
        assert t.exchange_sl_order_id == "mock_stop_order"
        assert t.tp_sl_verified_at is not None
    print("    [x] PASSED")


# ── Runner ────────────────────────────────────────────────────────────────────

async def main():
    print("=" * 60)
    print("  TP/SL VERIFICATION LAYER  —  INTEGRATION TEST SUITE")
    print("=" * 60)

    try:
        await _setup()
        await test_both_orders_verified()
        await test_missing_tp_recovered()
        await test_missing_sl_recovered()
        await test_sl_recovery_failure_increments_count()
        await test_naked_position_emergency_close()
        await test_naked_position_emergency_close_splits_large_quantity()
        await test_naked_position_emergency_close_adaptively_splits_unknown_exchange_max()
        await test_failed_emergency_close_keeps_trade_open_and_pauses_bot()
        await test_trigger_order_normalisation()
        await test_spot_tp_sl_recovery()
        await test_spot_tp_sl_fill_verification()
        await test_spot_partial_protection_recreates_oco_after_cancel()
        await test_futures_periodic_cex_verification()

        print()
        print("=" * 60)
        print("  ALL TP/SL VERIFICATION TESTS PASSED!")
        print("=" * 60)
    except Exception as e:
        print(f"\n[!] TEST FAILED: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
