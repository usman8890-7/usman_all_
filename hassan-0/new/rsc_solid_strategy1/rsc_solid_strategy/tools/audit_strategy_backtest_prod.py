"""Read-only production strategy/backtest validation.

This answers: did the same strategy/timeframe/settings produce the trade in the
backtest engine around the production trade time?
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "dashboard" / "backend"
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(ROOT))

from dashboard.backend.app.strategies.rsc_strategy_adapter import RSCStrategyAdapter  # noqa: E402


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


def parse_jsonish(value: Any) -> dict[str, Any]:
    if not value:
        return {}
    if isinstance(value, dict):
        return value
    try:
        return json.loads(value)
    except Exception:
        return {}


def pair_settings(base: dict[str, Any], symbol: str) -> dict[str, Any]:
    merged = dict(base or {})
    for pair in merged.get("pairs") or []:
        if str(pair.get("symbol") or "").upper() == symbol.upper():
            out = dict(merged)
            out.update(pair)
            return out
    return merged


def settings_for_trade(trade: dict[str, Any], bot: dict[str, Any] | None) -> dict[str, Any]:
    snap = parse_jsonish(trade.get("strategy_snapshot"))
    snap_settings = snap.get("settings") if isinstance(snap.get("settings"), dict) else {}
    bot_settings = parse_jsonish(bot.get("strategy_settings")) if bot else {}
    settings = pair_settings(bot_settings, trade["symbol"])
    settings.update(pair_settings(snap_settings, trade["symbol"]))
    settings.setdefault("strategy_id", snap.get("strategy_id") or "mean_reversion")
    settings.setdefault("strategy_ids", snap.get("strategy_ids") or [settings.get("strategy_id")])
    settings.setdefault("reward_ratio", trade.get("risk_reward_ratio") or 3.3)
    settings.setdefault("risk_pct", 1)
    settings.setdefault("account_size", 1000)
    settings.setdefault("direction", "both")
    settings.setdefault("market_type", trade.get("market_type") or "futures")
    return settings


def timeframe_ms(tf: str) -> int:
    unit = tf[-1].lower()
    amount = int(tf[:-1] or 1)
    if unit == "m":
        return amount * 60_000
    if unit == "h":
        return amount * 60 * 60_000
    if unit == "d":
        return amount * 24 * 60 * 60_000
    return 60 * 60_000


def fetch_binance_klines(symbol: str, timeframe: str, market_type: str, start: datetime, end: datetime) -> pd.DataFrame:
    base = "https://fapi.binance.com/fapi/v1/klines" if market_type == "futures" else "https://api.binance.com/api/v3/klines"
    start_ms = int(start.timestamp() * 1000)
    end_ms = int(end.timestamp() * 1000)
    rows: list[list[Any]] = []
    session = requests.Session()
    while start_ms <= end_ms:
        resp = session.get(
            base,
            params={"symbol": symbol.upper(), "interval": timeframe, "startTime": start_ms, "endTime": end_ms, "limit": 1000},
            timeout=20,
        )
        resp.raise_for_status()
        batch = resp.json()
        if not batch:
            break
        rows.extend(batch)
        next_ms = int(batch[-1][0]) + timeframe_ms(timeframe)
        if next_ms <= start_ms:
            break
        start_ms = next_ms
        if len(batch) < 1000:
            break
        time.sleep(0.05)
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame(rows, columns=[
        "timestamp", "open", "high", "low", "close", "volume",
        "close_time", "quote_volume", "trades", "taker_base", "taker_quote", "ignore",
    ])
    df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms", utc=True)
    for col in ("open", "high", "low", "close", "volume"):
        df[col] = df[col].astype(float)
    return df[["timestamp", "open", "high", "low", "close", "volume"]].drop_duplicates("timestamp").sort_values("timestamp")


def close_pct(a: float, b: float) -> float:
    scale = max(abs(float(b)), 1e-12)
    return abs(float(a) - float(b)) / scale * 100.0


def row_side(row: Any) -> str:
    if isinstance(row, dict):
        raw = row.get("side") or row.get("direction")
        if raw:
            return "BUY" if str(raw).upper() in ("BUY", "LONG") else "SELL"
        sig = row.get("signal")
        return "BUY" if int(sig or 0) == 1 else "SELL"
    return "BUY" if bool(getattr(row, "is_long", False)) else "SELL"


def trade_status_from_bt(bt: dict[str, Any]) -> str:
    raw = str(bt.get("status") or bt.get("result") or "OPEN").upper()
    if raw in ("WIN", "LOSS", "OPEN"):
        return raw
    return "OPEN" if raw in ("", "NONE") else raw


@dataclass
class StrategyAudit:
    trade_id: int
    mode: str
    market_type: str
    symbol: str
    timeframe: str
    side: str
    db_status: str
    db_exit_reason: str | None
    opened_at: str | None
    strategy_ids: list[str]
    signal_match: str
    signal_time: str | None
    signal_entry_diff_pct: float | None
    backtest_match: str
    backtest_time: str | None
    backtest_status: str | None
    backtest_entry_diff_pct: float | None
    verdict: str
    notes: list[str]


async def load_prod(db_url: str) -> tuple[dict[int, dict[str, Any]], list[dict[str, Any]]]:
    engine = create_async_engine(db_url)
    async with engine.connect() as conn:
        bots = (await conn.execute(text(
            """
            SELECT id, user_id, name, exchange, symbol, timeframe, mode, market_type, active, strategy_settings
            FROM bots
            WHERE user_id = 1
            """
        ))).mappings().all()
        trades = (await conn.execute(text(
            """
            SELECT id, bot_id, user_id, exchange, symbol, timeframe, market_type, mode, side, direction,
                   quantity, entry_price, stop_loss, take_profit, exit_price, status, exit_reason,
                   opened_at, closed_at, risk_reward_ratio, strategy_snapshot
            FROM trades
            WHERE user_id = 1 AND mode IN ('paper', 'testnet')
            ORDER BY opened_at DESC, id DESC
            LIMIT 80
            """
        ))).mappings().all()
    await engine.dispose()
    return {int(b["id"]): dict(b) for b in bots}, [dict(t) for t in trades]


def audit_one(trade: dict[str, Any], bot: dict[str, Any] | None) -> StrategyAudit:
    opened = parse_dt(trade.get("opened_at"))
    closed = parse_dt(trade.get("closed_at"))
    settings = settings_for_trade(trade, bot)
    timeframe = (
        trade.get("timeframe")
        or settings.get("execution_timeframe")
        or settings.get("timeframe")
        or (bot or {}).get("timeframe")
        or "1h"
    )
    market_type = (trade.get("market_type") or settings.get("market_type") or "futures").lower()
    strategy_ids = settings.get("strategy_ids") or [settings.get("strategy_id") or "mean_reversion"]
    strategy_ids = [str(s) for s in strategy_ids]
    side = "BUY" if str(trade.get("side")).upper() in ("BUY", "LONG") else "SELL"
    entry = float(trade["entry_price"])
    sl = float(trade["stop_loss"])
    tp = float(trade["take_profit"])
    notes: list[str] = []

    if opened is None:
        return StrategyAudit(
            int(trade["id"]), trade.get("mode") or "", market_type, trade["symbol"], timeframe, side,
            trade.get("status") or "", trade.get("exit_reason"), None, strategy_ids,
            "NO_OPEN_TIME", None, None, "NO_OPEN_TIME", None, None, None, "FAIL_NO_OPEN_TIME", ["missing opened_at"]
        )

    lookback = timedelta(milliseconds=timeframe_ms(timeframe) * 220)
    lookahead = timedelta(milliseconds=timeframe_ms(timeframe) * 12)
    end = max(closed or opened, opened) + lookahead
    end = min(end, datetime.now(timezone.utc))
    start = opened - lookback

    try:
        candles = fetch_binance_klines(trade["symbol"], timeframe, market_type, start, end)
    except Exception as exc:
        return StrategyAudit(
            int(trade["id"]), trade.get("mode") or "", market_type, trade["symbol"], timeframe, side,
            trade.get("status") or "", trade.get("exit_reason"), opened.isoformat(), strategy_ids,
            "FETCH_ERROR", None, None, "FETCH_ERROR", None, None, None, "FAIL_FETCH_ERROR", [str(exc)]
        )

    if candles.empty or len(candles) < 80:
        notes.append(f"insufficient candles: {len(candles)}")

    adapter = RSCStrategyAdapter(candles, strategy_ids=strategy_ids)
    reward_ratio = float(settings.get("reward_ratio") or settings.get("take_profit_rr") or trade.get("risk_reward_ratio") or 3.3)
    signals = adapter.generate_signals(
        account_size=float(settings.get("account_size") or 1000),
        risk_pct=float(settings.get("risk_pct") or 1),
        fixed_trade_size=settings.get("fixed_trade_size"),
        reward_ratio=reward_ratio,
        direction=str(settings.get("direction") or "both"),
        htf_bias_enabled=bool(settings.get("htf_bias_enabled", True)),
        htf_bias_timeframe=str(settings.get("htf_bias_timeframe") or settings.get("htf_bias_timeframes") or "1h"),
        min_conditions=int(settings.get("min_conditions") or 3),
        entry_timeframe=timeframe,
    )

    signal_match = "NO_SIGNAL"
    signal_time = None
    signal_entry_diff = None
    if not signals.empty:
        sigs = signals.copy()
        sigs.index = pd.to_datetime(sigs.index, utc=True)
        window = sigs[(sigs.index >= pd.Timestamp(opened - timedelta(milliseconds=timeframe_ms(timeframe) * 3))) & (sigs.index <= pd.Timestamp(opened + timedelta(milliseconds=timeframe_ms(timeframe) * 1)))]
        candidates = []
        for ts, row in window.iterrows():
            if row_side({"signal": row["signal"]}) != side:
                continue
            ed = close_pct(float(row["entry_price"]), entry)
            sd = close_pct(float(row["stop_loss"]), sl)
            td = close_pct(float(row["take_profit"]), tp)
            hours = abs((ts.to_pydatetime() - opened).total_seconds()) / 3600.0
            score = hours + ed * 10 + sd + td
            candidates.append((score, ts, ed, sd, td))
        if candidates:
            candidates.sort(key=lambda x: x[0])
            _, ts, ed, sd, td = candidates[0]
            signal_time = ts.isoformat()
            signal_entry_diff = round(ed, 6)
            if ed <= 0.35 and sd <= 0.50 and td <= 0.75:
                signal_match = "MATCH"
            else:
                signal_match = "NEAR_LEVEL_MISMATCH"

    bt_match = "NO_BACKTEST_TRADE"
    bt_time = None
    bt_status = None
    bt_entry_diff = None
    try:
        bt = adapter.backtest(
            account_size=float(settings.get("account_size") or 1000),
            risk_pct=float(settings.get("risk_pct") or 1),
            fixed_trade_size=settings.get("fixed_trade_size"),
            max_trades_per_day=int(settings.get("max_trades_per_day") or 0),
            max_concurrent=int(settings.get("max_concurrent") or 999),
            reward_ratio=reward_ratio,
            direction=str(settings.get("direction") or "both"),
            allocated_size=float(settings["allocated_size"]) if settings.get("allocated_size") not in (None, "") else None,
            loss_limit_pct=float(settings["loss_limit_pct"]) if settings.get("loss_limit_pct") not in (None, "") else None,
            loss_limit_type=settings.get("loss_limit_type", "combined"),
            loss_limit_relative_to_allocated=bool(settings.get("loss_limit_relative_to_allocated", False)),
            compounding_enabled=bool(settings.get("compounding_enabled", False)),
            compounding_frequency=settings.get("compounding_frequency", "monthly"),
            compounding_reinvest_pct=float(settings.get("compounding_reinvest_pct") or 50.0),
            compounding_custom_days=int(settings.get("compounding_custom_days") or 15),
            compounding_cap=settings.get("compounding_cap"),
            market_type=market_type,
            entry_timeframe=timeframe,
        )
        trades = bt.get("trades") or []
        candidates = []
        for row in trades:
            raw_time = row.get("entry_date") or row.get("entry_timestamp") or row.get("opened_at")
            if not raw_time:
                continue
            ts = parse_dt(raw_time)
            if ts is None:
                continue
            if abs((ts - opened).total_seconds()) > timeframe_ms(timeframe) / 1000 * 4:
                continue
            if row_side(row) != side:
                continue
            row_entry = float(row.get("entry_price") or row.get("entry") or 0.0)
            row_sl = float(row.get("stop_loss") or row.get("sl") or 0.0)
            row_tp = float(row.get("take_profit") or row.get("tp") or 0.0)
            ed = close_pct(row_entry, entry)
            sd = close_pct(row_sl, sl)
            td = close_pct(row_tp, tp)
            hours = abs((ts - opened).total_seconds()) / 3600.0
            candidates.append((hours + ed * 10 + sd + td, ts, ed, sd, td, row))
        if candidates:
            candidates.sort(key=lambda x: x[0])
            _, ts, ed, sd, td, row = candidates[0]
            bt_time = ts.isoformat()
            bt_status = trade_status_from_bt(row)
            bt_entry_diff = round(ed, 6)
            if ed <= 0.35 and sd <= 0.50 and td <= 0.75:
                bt_match = "MATCH"
            else:
                bt_match = "NEAR_LEVEL_MISMATCH"
    except Exception as exc:
        bt_match = "BACKTEST_ERROR"
        notes.append(f"backtest_error: {exc}")

    if signal_match == "MATCH" and bt_match == "MATCH":
        verdict = "PASS_STRATEGY_AND_BACKTEST_MATCH"
    elif signal_match == "MATCH":
        verdict = "PARTIAL_SIGNAL_MATCH_BACKTEST_NO_MATCH"
    elif bt_match == "MATCH":
        verdict = "PARTIAL_BACKTEST_MATCH_SIGNAL_NO_MATCH"
    else:
        verdict = "FAIL_NO_STRATEGY_BACKTEST_MATCH"

    return StrategyAudit(
        trade_id=int(trade["id"]),
        mode=trade.get("mode") or "",
        market_type=market_type,
        symbol=trade["symbol"],
        timeframe=timeframe,
        side=side,
        db_status=trade.get("status") or "",
        db_exit_reason=trade.get("exit_reason"),
        opened_at=opened.isoformat(),
        strategy_ids=strategy_ids,
        signal_match=signal_match,
        signal_time=signal_time,
        signal_entry_diff_pct=signal_entry_diff,
        backtest_match=bt_match,
        backtest_time=bt_time,
        backtest_status=bt_status,
        backtest_entry_diff_pct=bt_entry_diff,
        verdict=verdict,
        notes=notes,
    )


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--db-url", default=os.getenv("DATABASE_URL"))
    parser.add_argument("--out", default="reports/strategy_backtest_audit_prod.json")
    parser.add_argument("--limit", type=int, default=25)
    args = parser.parse_args()
    if not args.db_url:
        raise SystemExit("Pass --db-url or set DATABASE_URL")
    bots, trades = await load_prod(args.db_url)
    audits = [audit_one(t, bots.get(int(t["bot_id"] or 0))) for t in trades[: args.limit]]
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "trade_count": len(audits),
        "verdict_counts": {},
        "audits": [asdict(a) for a in audits],
    }
    for a in audits:
        report["verdict_counts"][a.verdict] = report["verdict_counts"].get(a.verdict, 0) + 1
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({"out": str(out), "trade_count": len(audits), "verdict_counts": report["verdict_counts"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
