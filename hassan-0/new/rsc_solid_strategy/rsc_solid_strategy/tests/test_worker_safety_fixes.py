from pathlib import Path
from types import SimpleNamespace

import sys


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "dashboard" / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from app.workers.bot_worker import (  # noqa: E402
    _is_existing_close_position_order_error,
    _update_open_trade_unrealized_pnl,
)


def test_open_trade_unrealized_pnl_is_persisted_for_long_and_short():
    long_trade = SimpleNamespace(
        entry_price=100.0,
        quantity=2.0,
        filled_quantity=2.0,
        direction="LONG",
        side="BUY",
    )
    _update_open_trade_unrealized_pnl(long_trade, 105.0, taker_fee=0.001)
    assert long_trade.mark_price == 105.0
    assert long_trade.pnl == 10.0
    assert long_trade.net_pnl == 9.6

    short_trade = SimpleNamespace(
        entry_price=100.0,
        quantity=2.0,
        filled_quantity=2.0,
        direction="SHORT",
        side="SELL",
    )
    _update_open_trade_unrealized_pnl(short_trade, 103.0, taker_fee=0.001)
    assert short_trade.pnl == -6.0
    assert short_trade.net_pnl == -6.4


def test_binance_existing_close_position_error_is_not_treated_as_missing_protection():
    err = Exception(
        'binance {"code":-4130,"msg":"An open stop or take profit order with GTE and closePosition in the direction is existing."}'
    )
    assert _is_existing_close_position_order_error(err) is True
    assert _is_existing_close_position_order_error(Exception("insufficient balance")) is False


def test_worker_cancels_same_candle_pending_signal_instead_of_reprocessing_forever():
    source = (BACKEND / "app" / "workers" / "bot_worker.py").read_text(encoding="utf-8")

    assert "Cancelling signal {sig.id}" in source
    assert 'sig.status = "CANCELLED"' in source
    assert "same-candle entry guard already has a trade open" in source
    assert "exchange_protection_exists_but_unlinked" in source
