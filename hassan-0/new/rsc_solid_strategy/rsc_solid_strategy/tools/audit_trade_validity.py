"""Read-only paper/demo trade validity audit.

Usage examples:
  python tools/audit_trade_validity.py --db-url sqlite+aiosqlite:///dashboard/backend/smc_trading.db
  python tools/audit_trade_validity.py --db-url postgresql+asyncpg://USER:PASS@HOST:PORT/smc_trading

The script never writes to the database or places orders. It compares paper vs
testnet bot settings and replays each selected trade against public OHLCV to
check whether entry/TP/SL were touched after the trade opened.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "dashboard" / "backend"
sys.path.insert(0, str(BACKEND))

from app.core.exchange_manager import ExchangeManager  # noqa: E402


def parse_dt(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        dt = value
    else:
        raw = str(value).replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(raw)
        except ValueError:
            try:
                dt = datetime.strptime(str(value), "%Y-%m-%d %H:%M:%S.%f")
            except ValueError:
                dt = datetime.strptime(str(value), "%Y-%m-%d %H:%M:%S")
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def normalize_json(value: Any) -> Any:
    if value in (None, ""):
        return {}
    if isinstance(value, (dict, list)):
        return value
    try:
        return json.loads(value)
    except Exception:
        return {"_raw": str(value)}


def stable_settings(value: Any) -> str:
    parsed = normalize_json(value)
    return json.dumps(parsed, sort_keys=True, separators=(",", ":"))


def timeframe_delta(timeframe: str) -> timedelta:
    tf = (timeframe or "1h").lower().strip()
    unit = tf[-1]
    amount = int(tf[:-1] or 1)
    if unit == "m":
        return timedelta(minutes=amount)
    if unit == "h":
        return timedelta(hours=amount)
    if unit == "d":
        return timedelta(days=amount)
    return timedelta(hours=1)


def touched(row: Any, price: float) -> bool:
    return float(row["low"]) <= price <= float(row["high"])


@dataclass
class TradeAudit:
    id: int
    bot_id: int | None
    mode: str
    market_type: str
    symbol: str
    timeframe: str
    side: str
    status: str
    opened_at: str | None
    closed_at: str | None
    entry_price: float
    stop_loss: float
    take_profit: float
    entry_touched_after_open: bool
    first_entry_touch: str | None
    first_tp_touch: str | None
    first_sl_touch: str | None
    expected_exit: str
    expected_exit_time: str | None
    db_exit_reason: str | None
    verdict: str
    notes: list[str]


async def fetch_rows(db_url: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    engine = create_async_engine(db_url)
    try:
        async with engine.connect() as conn:
            bot_rows = (
                await conn.execute(
                    text(
                        """
                        SELECT id, user_id, name, exchange, symbol, timeframe, mode,
                               market_type, active, strategy_settings
                        FROM bots
                        WHERE mode IN ('paper', 'testnet')
                        ORDER BY user_id, exchange, market_type, symbol, timeframe, mode, id
                        """
                    )
                )
            ).mappings().all()
            trade_rows = (
                await conn.execute(
                    text(
                        """
                        SELECT id, bot_id, user_id, exchange, symbol, timeframe, market_type,
                               mode, side, direction, quantity, entry_price, stop_loss,
                               take_profit, exit_price, mark_price, status, exit_reason,
                               opened_at, closed_at, net_pnl, strategy_snapshot
                        FROM trades
                        WHERE mode IN ('paper', 'testnet')
                          AND (status = 'OPEN' OR closed_at >= CURRENT_TIMESTAMP - INTERVAL '14 days')
                        ORDER BY opened_at DESC, id DESC
                        """
                    )
                )
            ).mappings().all()
    except Exception:
        if not db_url.startswith("sqlite"):
            raise
        async with engine.connect() as conn:
            bot_rows = (
                await conn.execute(
                    text(
                        """
                        SELECT id, user_id, name, exchange, symbol, timeframe, mode,
                               market_type, active, strategy_settings
                        FROM bots
                        WHERE mode IN ('paper', 'testnet')
                        ORDER BY user_id, exchange, market_type, symbol, timeframe, mode, id
                        """
                    )
                )
            ).mappings().all()
            trade_rows = (
                await conn.execute(
                    text(
                        """
                        SELECT id, bot_id, user_id, exchange, symbol, timeframe, market_type,
                               mode, side, direction, quantity, entry_price, stop_loss,
                               take_profit, exit_price, mark_price, status, exit_reason,
                               opened_at, closed_at, net_pnl, strategy_snapshot
                        FROM trades
                        WHERE mode IN ('paper', 'testnet')
                        ORDER BY opened_at DESC, id DESC
                        LIMIT 250
                        """
                    )
                )
            ).mappings().all()
    finally:
        await engine.dispose()
    return [dict(r) for r in bot_rows], [dict(r) for r in trade_rows]


def compare_bots(bots: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups: dict[tuple[Any, ...], dict[str, Any]] = {}
    for bot in bots:
        key = (
            bot.get("user_id"),
            bot.get("exchange"),
            bot.get("market_type"),
            bot.get("symbol"),
            bot.get("timeframe"),
        )
        groups.setdefault(key, {"key": key, "paper": [], "testnet": []})
        if bot.get("mode") in ("paper", "testnet"):
            groups[key][bot["mode"]].append(bot)

    diffs = []
    for group in groups.values():
        paper = group["paper"]
        testnet = group["testnet"]
        if not paper or not testnet:
            diffs.append({
                "key": group["key"],
                "status": "missing_mode",
                "paper_bot_ids": [b["id"] for b in paper],
                "testnet_bot_ids": [b["id"] for b in testnet],
            })
            continue
        paper_settings = {stable_settings(b.get("strategy_settings")) for b in paper}
        testnet_settings = {stable_settings(b.get("strategy_settings")) for b in testnet}
        if paper_settings != testnet_settings:
            diffs.append({
                "key": group["key"],
                "status": "settings_drift",
                "paper_bot_ids": [b["id"] for b in paper],
                "testnet_bot_ids": [b["id"] for b in testnet],
            })
    return diffs


def audit_trade(exchange_manager: ExchangeManager, trade: dict[str, Any]) -> TradeAudit:
    opened = parse_dt(trade.get("opened_at"))
    closed = parse_dt(trade.get("closed_at"))
    timeframe = trade.get("timeframe") or normalize_json(trade.get("strategy_snapshot")).get("timeframe") or "1h"
    exchange = (trade.get("exchange") or "binance").lower()
    market_type = (trade.get("market_type") or "futures").lower()
    symbol = trade["symbol"]
    entry = float(trade["entry_price"])
    sl = float(trade["stop_loss"])
    tp = float(trade["take_profit"])
    side = "long" if str(trade.get("side")).upper() in ("BUY", "LONG") else "short"

    notes: list[str] = []
    if opened is None:
        notes.append("missing opened_at")
        start = datetime.now(timezone.utc) - timedelta(days=3)
    else:
        start = opened - timeframe_delta(timeframe)
    end = closed or datetime.now(timezone.utc)
    end = min(end + timeframe_delta(timeframe), datetime.now(timezone.utc))

    entry_touched = False
    first_entry_touch = None
    first_tp_touch = None
    first_sl_touch = None
    expected_exit = "OPEN"
    expected_exit_time = None

    try:
        df = exchange_manager.fetch_ohlcv_since(exchange, symbol, timeframe, start, end, market_type)
    except Exception as exc:
        notes.append(f"ohlcv_fetch_failed: {exc}")
        df = None

    if df is None or df.empty:
        notes.append("no candles available")
    else:
        for ts, row in df.iterrows():
            ts_dt = ts.to_pydatetime()
            if ts_dt.tzinfo is None:
                ts_dt = ts_dt.replace(tzinfo=timezone.utc)
            if opened and ts_dt + timeframe_delta(timeframe) < opened:
                continue

            if not entry_touched and touched(row, entry):
                entry_touched = True
                first_entry_touch = ts_dt.isoformat()

            if entry_touched:
                sl_hit = touched(row, sl)
                tp_hit = touched(row, tp)
                if side == "long":
                    if sl_hit:
                        expected_exit, expected_exit_time = "SL", ts_dt.isoformat()
                        first_sl_touch = expected_exit_time
                        break
                    if tp_hit:
                        expected_exit, expected_exit_time = "TP", ts_dt.isoformat()
                        first_tp_touch = expected_exit_time
                        break
                else:
                    if sl_hit:
                        expected_exit, expected_exit_time = "SL", ts_dt.isoformat()
                        first_sl_touch = expected_exit_time
                        break
                    if tp_hit:
                        expected_exit, expected_exit_time = "TP", ts_dt.isoformat()
                        first_tp_touch = expected_exit_time
                        break

    db_status = str(trade.get("status") or "")
    db_exit = trade.get("exit_reason")
    if not entry_touched:
        verdict = "SUSPECT_ENTRY_NOT_TOUCHED"
    elif db_status == "OPEN" and expected_exit in ("TP", "SL"):
        verdict = "SUSPECT_SHOULD_BE_CLOSED"
    elif db_status != "OPEN" and expected_exit == "OPEN" and db_exit in ("TP", "SL"):
        verdict = "SUSPECT_CLOSED_WITHOUT_TP_SL_TOUCH"
    elif db_exit in ("TP", "SL") and expected_exit != db_exit:
        verdict = "SUSPECT_EXIT_MISMATCH"
    else:
        verdict = "OK_REPLAY_MATCHES_BASIC_OHLCV"

    return TradeAudit(
        id=int(trade["id"]),
        bot_id=trade.get("bot_id"),
        mode=trade.get("mode") or "",
        market_type=market_type,
        symbol=symbol,
        timeframe=timeframe,
        side=side.upper(),
        status=db_status,
        opened_at=opened.isoformat() if opened else None,
        closed_at=closed.isoformat() if closed else None,
        entry_price=entry,
        stop_loss=sl,
        take_profit=tp,
        entry_touched_after_open=entry_touched,
        first_entry_touch=first_entry_touch,
        first_tp_touch=first_tp_touch,
        first_sl_touch=first_sl_touch,
        expected_exit=expected_exit,
        expected_exit_time=expected_exit_time,
        db_exit_reason=db_exit,
        verdict=verdict,
        notes=notes,
    )


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db-url", default=os.getenv("DATABASE_URL"))
    parser.add_argument("--out", default="trade_validity_audit.json")
    parser.add_argument("--limit", type=int, default=80)
    args = parser.parse_args()
    if not args.db_url:
        raise SystemExit("Pass --db-url or set DATABASE_URL")

    bots, trades = await fetch_rows(args.db_url)
    trades = trades[: args.limit]
    exchange_manager = ExchangeManager()
    audits = [audit_trade(exchange_manager, trade) for trade in trades]
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "bot_count": len(bots),
        "trade_count": len(trades),
        "paper_demo_bot_diffs": compare_bots(bots),
        "trade_audits": [asdict(a) for a in audits],
        "verdict_counts": {},
    }
    for audit in audits:
        report["verdict_counts"][audit.verdict] = report["verdict_counts"].get(audit.verdict, 0) + 1

    out = Path(args.out)
    out.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    print(json.dumps({
        "out": str(out),
        "bot_count": report["bot_count"],
        "trade_count": report["trade_count"],
        "bot_diff_count": len(report["paper_demo_bot_diffs"]),
        "verdict_counts": report["verdict_counts"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
