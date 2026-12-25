from datetime import datetime, timezone
import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "dashboard" / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from app.api.v1.bots import delete_bot_history
from app.core.prioritization_engine import check_portfolio_guards
from app.database.models import BotConfig, Trade, User


@pytest.mark.asyncio
async def test_cross_bot_same_symbol_is_allowed_by_default():
    db = AsyncMock()
    bot = BotConfig(
        id=20_000_001,
        name="Bot B",
        exchange="binance",
        symbol="BTCUSDT",
        timeframe="1h",
        mode="paper",
        market_type="futures",
        active=True,
        user_id=7,
        strategy_settings={},
    )
    other_trade = Trade(
        id=1,
        bot_id=20_000_000,
        user_id=7,
        exchange="binance",
        symbol="BTCUSDT",
        timeframe="1h",
        market_type="futures",
        mode="paper",
        side="BUY",
        direction="LONG",
        quantity=0.01,
        entry_price=50000.0,
        stop_loss=49000.0,
        take_profit=54000.0,
        status="OPEN",
    )

    own_open_result = MagicMock()
    own_open_result.scalars.return_value.all.return_value = []
    user_open_result = MagicMock()
    user_open_result.scalars.return_value.all.return_value = [other_trade]
    pnl_result = MagicMock()
    pnl_result.scalar.return_value = 0.0
    db.execute.side_effect = [own_open_result, user_open_result, pnl_result]

    passed, reason = await check_portfolio_guards(
        db, bot, "BTCUSDT", "futures", "BUY", 50000.0, 0.01, 1000.0
    )

    assert passed is True
    assert reason == "Passed"


@pytest.mark.asyncio
async def test_history_delete_refuses_active_bot_to_prevent_accidental_hide(monkeypatch):
    monkeypatch.setenv("RSC_EMBED_WORKER", "0")
    bot = BotConfig(
        id=20_000_002,
        name="Live Clone",
        exchange="binance",
        symbol="BTCUSDT",
        timeframe="15m",
        mode="paper",
        market_type="futures",
        active=True,
        user_id=7,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db = AsyncMock()
    db.get.return_value = bot
    user = User(id=7, username="user7", email="u7@example.com", role="USER")

    with patch("app.api.v1.bots.bust_cache", new_callable=AsyncMock) as bust_cache:
        with pytest.raises(HTTPException) as exc:
            await delete_bot_history(
                bot_id=bot.id,
                db=db,
                current_user=user,
                x_impersonate_user_id=None,
            )

    assert exc.value.status_code == 409
    assert "Stop this bot before hiding it from history" in str(exc.value.detail)
    assert bot.active is True
    assert bot.hidden_from_history_at is None
    db.delete.assert_not_called()
    db.execute.assert_not_called()
    db.commit.assert_not_awaited()
    bust_cache.assert_not_awaited()


@pytest.mark.asyncio
async def test_history_delete_hides_stopped_bot_without_orphaning_trades(monkeypatch):
    monkeypatch.setenv("RSC_EMBED_WORKER", "0")
    bot = BotConfig(
        id=20_000_003,
        name="Stopped Clone",
        exchange="binance",
        symbol="BTCUSDT",
        timeframe="15m",
        mode="paper",
        market_type="futures",
        active=False,
        user_id=7,
        created_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db = AsyncMock()
    db.get.return_value = bot
    user = User(id=7, username="user7", email="u7@example.com", role="USER")

    with patch("app.api.v1.bots.bust_cache", new_callable=AsyncMock) as bust_cache:
        result = await delete_bot_history(
            bot_id=bot.id,
            db=db,
            current_user=user,
            x_impersonate_user_id=None,
        )

    assert result == {"status": "hidden", "bot_id": bot.id, "active": False, "is_running": False}
    assert bot.active is False
    assert bot.hidden_from_history_at is not None
    db.delete.assert_not_called()
    db.execute.assert_not_called()
    db.commit.assert_awaited_once()
    bust_cache.assert_awaited_once()
