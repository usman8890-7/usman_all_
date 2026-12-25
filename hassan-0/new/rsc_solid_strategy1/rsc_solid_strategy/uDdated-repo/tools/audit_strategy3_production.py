"""Read-only VPS audit for Strategy 3 live trades versus 4H strategy/backtest output."""
from __future__ import annotations

import asyncio
import json
import os
from datetime import datetime, timedelta, timezone

import pandas as pd
from sqlalchemy import or_, select

from app.core.exchange_manager import ExchangeManager
from app.database.models import BotConfig, Trade
from app.database.session import AsyncSessionLocal
from app.strategies.rsc_strategy_adapter import RSCStrategyAdapter


BOT_IDS = tuple(
    int(value)
    for value in os.getenv("STRATEGY3_BOT_IDS", "4,16").split(",")
    if value.strip()
)
TF_DELTA = pd.Timedelta(hours=4)


def utc_ts(value) -> pd.Timestamp:
    ts = pd.Timestamp(value)
    return ts.tz_localize("UTC") if ts.tzinfo is None else ts.tz_convert("UTC")


def close_enough(a: float, b: float, relative: float = 0.002) -> bool:
    scale = max(abs(float(a)), abs(float(b)), 1.0e-12)
    return abs(float(a) - float(b)) <= scale * relative


def closed_4h(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df
    now = pd.Timestamp.now(tz="UTC")
    return df[df.index + TF_DELTA <= now].copy()


def trade_dict(t: Trade) -> dict:
    return {
        "id": t.id,
        "bot_id": t.bot_id,
        "symbol": t.symbol,
        "market_type": t.market_type,
        "side": t.side,
        "direction": t.direction,
        "entry": float(t.entry_price),
        "sl": float(t.stop_loss),
        "tp": float(t.take_profit),
        "exit": float(t.exit_price) if t.exit_price is not None else None,
        "status": t.status,
        "reason": t.exit_reason,
        "opened": t.opened_at.isoformat() if t.opened_at else None,
        "closed": t.closed_at.isoformat() if t.closed_at else None,
        "duration_seconds": (
            (t.closed_at - t.opened_at).total_seconds()
            if t.closed_at and t.opened_at
            else None
        ),
    }


def candidate_dict(row: pd.Series, timestamp) -> dict:
    return {
        "timestamp": utc_ts(timestamp).isoformat(),
        "side": "BUY" if int(row["signal"]) == 1 else "SELL",
        "entry": float(row["entry_price"]),
        "sl": float(row["stop_loss"]),
        "tp": float(row["take_profit"]),
    }


async def main() -> None:
    async with AsyncSessionLocal() as db:
        bots = {
            b.id: b
            for b in (
                await db.execute(select(BotConfig).where(BotConfig.id.in_(BOT_IDS)))
            ).scalars()
        }
        trades = (
            await db.execute(
                select(Trade)
                .where(Trade.bot_id.in_(BOT_IDS))
                .order_by(Trade.opened_at.asc())
            )
        ).scalars().all()

    em = ExchangeManager()
    reports = []
    for t in trades:
        opened = utc_ts(t.opened_at)
        try:
            df = em.fetch_ohlcv(
                "binance",
                t.symbol,
                "4h",
                limit=500,
                market_type=t.market_type or "futures",
            )
            df = closed_4h(df)
            if df.empty:
                raise ValueError("No fully closed 4H candles returned")

            frame = df.reset_index()
            adapter = RSCStrategyAdapter(frame, strategy_ids=["mean_reversion"])
            signals = adapter.generate_signals(
                account_size=1000.0,
                risk_pct=1.0,
                reward_ratio=3.3,
                direction="both",
            )
            nonzero = signals[signals["signal"] != 0] if not signals.empty else signals
            if not nonzero.empty:
                nonzero = nonzero.copy()
                nonzero.index = pd.to_datetime(nonzero.index, utc=True)
            nearby = nonzero[
                (nonzero.index >= opened - pd.Timedelta(hours=12))
                & (nonzero.index <= opened)
            ]
            candidates = [
                candidate_dict(row, idx) for idx, row in nearby.iterrows()
            ]
            exact_signal = any(
                c["side"] == t.side
                and close_enough(c["entry"], t.entry_price)
                and close_enough(c["sl"], t.stop_loss)
                and close_enough(c["tp"], t.take_profit)
                for c in candidates
            )

            raw = adapter.backtest(
                account_size=1000.0,
                risk_pct=1.0,
                reward_ratio=3.3,
                direction="both",
                max_trades_per_day=0,
                max_concurrent=999,
                market_type=t.market_type or "futures",
                entry_timeframe="4h",
            )
            backtest_nearby = []
            for bt in raw.get("trades", []):
                entry_date = bt.get("entry_date")
                if not entry_date:
                    continue
                bt_time = utc_ts(entry_date)
                if abs(bt_time - opened) <= pd.Timedelta(hours=8):
                    backtest_nearby.append(
                        {
                            "entry_date": bt_time.isoformat(),
                            "side": bt.get("side"),
                            "entry": float(bt.get("entry_price", 0.0)),
                            "sl": float(bt.get("stop_loss", 0.0)),
                            "tp": float(bt.get("take_profit", 0.0)),
                            "status": bt.get("status"),
                            "exit_date": bt.get("exit_date"),
                        }
                    )
            backtest_match = any(
                bt["side"] == t.side
                and close_enough(bt["entry"], t.entry_price)
                and close_enough(bt["sl"], t.stop_loss)
                and close_enough(bt["tp"], t.take_profit)
                for bt in backtest_nearby
            )

            reports.append(
                {
                    "trade": trade_dict(t),
                    "exact_closed_candle_signal": exact_signal,
                    "nearby_closed_candle_signals": candidates,
                    "backtest_match": backtest_match,
                    "nearby_backtest_trades": backtest_nearby,
                    "last_closed_candle": df.index[-1].isoformat(),
                }
            )
        except Exception as exc:
            reports.append({"trade": trade_dict(t), "error": str(exc)})

    print(json.dumps(reports, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
