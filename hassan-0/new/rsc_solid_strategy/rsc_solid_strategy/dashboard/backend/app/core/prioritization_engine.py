"""
SMC Prioritization & Signal Scoring Engine (Section 18).
Evaluates, ranks, and prioritizes signals based on performance weights,
risk-to-reward ratios, trend strength, and manual settings.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import BotConfig, Trade, BacktestRun
from app.strategies.rsc_strategy_adapter import Config

logger = logging.getLogger(__name__)


def get_asset_sector(symbol: str) -> str:
    """Map ticker symbols to broad crypto asset classes/sectors to prevent correlation risk."""
    sym = symbol.upper().replace("USDT", "").replace("USDC", "").replace("/", "").strip()
    
    sectors = {
        # Majors / Bluechips
        "BTC": "Major", "ETH": "Major",
        
        # Layer 1 Networks / Infrastructure
        "SOL": "Layer1", "AVAX": "Layer1", "ADA": "Layer1", "DOT": "Layer1",
        "MATIC": "Layer1", "ATOM": "Layer1", "LINK": "Layer1", "NEAR": "Layer1",
        "FTM": "Layer1", "ALGO": "Layer1", "APT": "Layer1", "SUI": "Layer1",
        
        # Decentralized Finance (DeFi)
        "UNI": "DeFi", "AAVE": "DeFi", "CRV": "DeFi", "CAKE": "DeFi",
        "COMP": "DeFi", "MKR": "DeFi", "SUSHI": "DeFi", "RUNE": "DeFi",
        
        # Memes
        "DOGE": "Meme", "SHIB": "Meme", "PEPE": "Meme", "FLOKI": "Meme",
        "BONK": "Meme", "WIF": "Meme",
    }
    return sectors.get(sym, "Altcoins")


async def calculate_strategy_performance_score(
    db: AsyncSession,
    bot_id: int,
    strategy_name: str,
    symbol: str,
    mode: str,
    market_type: str,
) -> float:
    """
    Calculate strategy performance score (0 to 100).
    Looks at actual live/paper closed trade metrics first,
    then falls back to past backtest runs, then defaults to 60.
    """
    try:
        # 1. Look up closed trades history for this bot & symbol
        res = await db.execute(
            select(Trade).where(
                and_(
                    Trade.bot_id == bot_id,
                    Trade.symbol == symbol,
                    Trade.mode == mode,
                    Trade.market_type == market_type,
                    Trade.status.in_(["WIN", "LOSS"])
                )
            )
        )
        trades = res.scalars().all()
        if trades:
            wins = sum(1 for t in trades if t.status == "WIN")
            win_rate = wins / len(trades)
            
            # Simple profit factor proxy
            gross_profits = sum(t.net_pnl for t in trades if t.net_pnl > 0)
            gross_losses = sum(abs(t.net_pnl) for t in trades if t.net_pnl < 0)
            
            pf = gross_profits / gross_losses if gross_losses > 0 else (2.0 if gross_profits > 0 else 1.0)
            pf_score = min(100.0, pf * 40.0)
            
            wr_score = win_rate * 100.0
            return (wr_score * 0.6) + (pf_score * 0.4)

        # 2. Fallback: Check past backtest runs
        res_bt = await db.execute(
            select(BacktestRun).where(
                and_(
                    BacktestRun.symbol == symbol,
                    BacktestRun.total_trades > 0
                )
            ).order_by(BacktestRun.created_at.desc()).limit(1)
        )
        bt_run = res_bt.scalar_one_or_none()
        if bt_run:
            wr_score = float(bt_run.win_rate) if hasattr(bt_run, "win_rate") else 50.0
            pf = float(bt_run.profit_factor) if hasattr(bt_run, "profit_factor") else 1.0
            pf_score = min(100.0, pf * 40.0)
            return (wr_score * 0.6) + (pf_score * 0.4)

    except Exception as e:
        logger.debug(f"[Prioritization] Performance score calc failed: {e}")
        
    return 60.0  # Safe default baseline


def calculate_trend_strength_score(df: pd.DataFrame, side: str) -> float:
    """
    Calculate price trend alignment and strength score (0 to 100).
    Checks EMA 50/200 crossover and RSI momentum.
    """
    if df is None or df.empty or len(df) < 50:
        return 50.0
        
    try:
        # Crossover checks
        ema_50 = df["close"].ewm(span=50, adjust=False).mean().iloc[-1]
        ema_200 = df["close"].ewm(span=200, adjust=False).mean().iloc[-1] if len(df) >= 200 else df["close"].ewm(span=len(df), adjust=False).mean().iloc[-1]
        
        is_uptrend = ema_50 >= ema_200
        
        # RSI 14 checks
        delta = df["close"].diff()
        gain = (delta.where(delta > 0, 0)).ewm(alpha=1/14, adjust=False).mean()
        loss = (-delta.where(delta < 0, 0)).ewm(alpha=1/14, adjust=False).mean()
        
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        latest_rsi = rsi.iloc[-1]
        
        trend_aligned = (side.upper() == "BUY" and is_uptrend) or (side.upper() == "SELL" and not is_uptrend)
        
        score = 50.0
        if trend_aligned:
            score += 20.0
            
        if side.upper() == "BUY" and latest_rsi > 50:
            score += 15.0
        elif side.upper() == "SELL" and latest_rsi < 50:
            score += 15.0
            
        # Volatility index
        if "close" in df:
            atr = df["high"].combine(df["close"].shift(), max) - df["low"].combine(df["close"].shift(), min)
            atr_pct = (atr.ewm(span=14).mean().iloc[-1] / df["close"].iloc[-1]) * 100.0
            # Normalize: healthy volatility (1% to 3%) adds bonus points
            if 1.0 <= atr_pct <= 3.0:
                score += 15.0
                
        return min(100.0, max(0.0, score))
    except Exception:
        return 50.0


def calculate_risk_reward_score(entry: float, sl: float, tp: float) -> float:
    """Score the setup R:R. 1:4 to 1:5+ earns a perfect 100, poor R:R gets penalized."""
    stop_dist = abs(entry - sl)
    target_dist = abs(tp - entry)
    
    if stop_dist <= 0:
        return 0.0
        
    rr = target_dist / stop_dist
    
    # 1:3 earns 75, 1:4 earns 90, 1:5+ earns 100
    if rr >= 5.0:
        return 100.0
    elif rr >= 4.0:
        return 90.0
    elif rr >= 3.0:
        return 75.0
    elif rr >= 2.0:
        return 50.0
    else:
        return max(0.0, rr * 20.0)


def get_market_quality_score(symbol: str) -> float:
    """Major pairings have excellent depth and tiny slippage, low-caps carry higher spread risk."""
    sector = get_asset_sector(symbol)
    if sector == "Major":
        return 95.0
    elif sector == "Layer1":
        return 85.0
    elif sector == "DeFi":
        return 75.0
    elif sector == "Meme":
        return 60.0
    return 50.0


async def evaluate_and_score_signal(
    db: AsyncSession,
    bot: BotConfig,
    symbol: str,
    side: str,
    entry: float,
    sl: float,
    tp: float,
    strategy_df: Optional[pd.DataFrame] = None,
    market_type: Optional[str] = None,
) -> float:
    """
    Compile cumulative priority score (0 to 100) combining win rate, R:R ratios,
    trend strengths, major asset premiums, confidence limits, and manual priorities.
    """
    settings = bot.strategy_settings or {}
    
    # Weights configuration (defaults to 100% total)
    w_perf = float(settings.get("weight_performance", 30.0))
    w_rr = float(settings.get("weight_rr", 25.0))
    w_trend = float(settings.get("weight_trend", 20.0))
    w_mkt = float(settings.get("weight_market", 15.0))
    w_conf = float(settings.get("weight_confidence", 10.0))
    
    # Calculate scores
    # Fix #17: bot.name is NOT the strategy name — strategy_name param should identify
    # the strategy, not the bot. Until strategy_name is passed into evaluate_and_score_signal(),
    # we use a placeholder that at minimum doesn't mislead future strategy-level filtering.
    # The query currently only filters by bot_id + symbol so this does not affect scoring yet.
    strategy_label = settings.get("strategy_type") or settings.get("strategy") or bot.name
    effective_market_type = market_type or bot.market_type or "futures"
    s_perf = await calculate_strategy_performance_score(
        db, bot.id, strategy_label, symbol, bot.mode, effective_market_type
    )
    s_rr = calculate_risk_reward_score(entry, sl, tp)
    s_trend = calculate_trend_strength_score(strategy_df, side)
    s_mkt = get_market_quality_score(symbol)
    
    # Default confidence based on strategy confirm ratio
    s_conf = float(settings.get("ai_confidence_pct", settings.get("confidence_pct", 80.0)))
    
    # Weighted calculation
    base_score = (
        (s_perf * (w_perf / 100.0)) +
        (s_rr * (w_rr / 100.0)) +
        (s_trend * (w_trend / 100.0)) +
        (s_mkt * (w_mkt / 100.0)) +
        (s_conf * (w_conf / 100.0))
    )
    
    # Apply manual strategy priority settings boost (Strategy priorities range 1 to 10)
    manual_priority = int(settings.get("manual_strategy_priority", 5))
    priority_boost = (manual_priority - 5) * 2.0  # Priority 10 adds +10 pts, Priority 1 subtracts -8 pts
    
    final_score = min(100.0, max(0.0, base_score + priority_boost))
    return round(final_score, 2)


async def check_portfolio_guards(
    db: AsyncSession,
    bot: BotConfig,
    symbol: str,
    market_type: str,
    side: str,
    entry_price: float,
    quantity: float,
    tradable_capital: float,
) -> tuple[bool, str]:
    """
    Evaluate defensive portfolio layers:
    - Maximum open position limits (Spot 10 / Futures 5)
    - Single coin exposure % caps
    - Sector correlation bounds
    - Duplicate position locks (Ignore / Merge / Reject)
    - Emergency risk shutdown (Daily loss locks)
    """
    settings = bot.strategy_settings or {}
    new_cost = quantity * entry_price
    
    # 1. Fetch current open trades for this bot
    res_open = await db.execute(
        select(Trade).where(
            and_(
                Trade.bot_id == bot.id,
                Trade.mode == bot.mode,
                Trade.market_type == market_type,
                Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"])
            )
        )
    )
    open_trades = res_open.scalars().all()

    # Fetch all open trades for this user across all bots (Cross-Engine Sync)
    user_open_trades = []
    if bot.user_id is not None:
        res_user_open = await db.execute(
            select(Trade).where(
                and_(
                    Trade.user_id == bot.user_id,
                    Trade.status.in_(["OPEN", "PLACING", "PENDING_ENTRY"]),
                    Trade.mode == bot.mode,
                    Trade.market_type == market_type,
                    Trade.exchange == bot.exchange,
                )
            )
        )
        user_open_trades = res_user_open.scalars().all()
    
    # 2. Maximum open position limits check
    if market_type == "spot":
        max_open = int(settings.get("max_open_trades_spot", settings.get("max_concurrent", 999)))
    else:
        max_open = int(settings.get("max_open_trades_futures", settings.get("max_concurrent", 999)))
        
    if len(open_trades) >= max_open:
        return False, f"Maximum Open Positions Reached ({len(open_trades)} >= {max_open})"
        
    # 3. Duplicate Position check
    target_direction = "LONG" if side.upper() == "BUY" else "SHORT"
    
    # Check within the same bot first (uses local duplicate_trade_action)
    for t in open_trades:
        if t.symbol == symbol and t.direction == target_direction:
            dup_action = settings.get("duplicate_trade_action", "IGNORE").upper()
            allow_multi = (
                dup_action in ("MULTIPOSITION", "MERGE")
                or bool(settings.get("allow_multiposition", False))
            )
            if allow_multi:
                continue
            return False, f"DUPLICATE_TRADE_{dup_action}"

    # Cross-Engine check: Check duplicate positions across all other bots of the same user
    cross_engine_sync = bool(settings.get("cross_engine_sync", False))
    if cross_engine_sync and bot.user_id is not None:
        for t in user_open_trades:
            if t.bot_id == bot.id:
                continue
            if t.symbol == symbol and t.direction == target_direction:
                # Cross-engine duplicates cannot be merged, so we default to IGNORE
                return False, "DUPLICATE_TRADE_IGNORE"

    # 4. Single Coin Exposure Protection (Disabled by User Request)
    # coin_base = symbol.upper().replace("USDT", "").replace("USDC", "").split(":")[0].split("/")[0].strip()
    # coin_exposure = sum(float(t.quantity or 0) * float(t.entry_price or 0) for t in open_trades if coin_base in t.symbol.upper())
    # 
    # if tradable_capital > 0:
    #     max_coin_exposure_pct = float(settings.get("max_coin_exposure_pct", 20.0))
    #     max_coin_allowed = tradable_capital * (max_coin_exposure_pct / 100.0)
    #     if (coin_exposure + new_cost) > max_coin_allowed:
    #         return False, f"Max Single Coin Exposure Exceeded for {coin_base} (${coin_exposure + new_cost:.2f} > ${max_coin_allowed:.2f})"
            
    # 5. Sector Exposure Protection (Disabled by User Request)
    # target_sector = get_asset_sector(symbol)
    # sector_exposure = sum(float(t.quantity or 0) * float(t.entry_price or 0) for t in open_trades if get_asset_sector(t.symbol) == target_sector)
    # 
    # if tradable_capital > 0:
    #     max_sector_exposure_pct = float(settings.get("max_sector_exposure_pct", 40.0))
    #     max_sector_allowed = tradable_capital * (max_sector_exposure_pct / 100.0)
    #     if (sector_exposure + new_cost) > max_sector_allowed:
    #         return False, f"Max Sector Exposure Exceeded for {target_sector} (${sector_exposure + new_cost:.2f} > ${max_sector_allowed:.2f})"
            
    # 6. Emergency Risk Shutdown (Daily Loss Limits check)
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    day_start = now_utc.replace(hour=0, minute=0, second=0, microsecond=0)
    res_pnl = await db.execute(
        select(func.coalesce(func.sum(Trade.net_pnl), 0.0)).where(
            and_(
                Trade.bot_id == bot.id,
                Trade.mode == bot.mode,
                Trade.market_type == market_type,
                Trade.status.in_(["WIN", "LOSS"]),
                Trade.closed_at >= day_start
            )
        )
    )
    daily_net_pnl = float(res_pnl.scalar() or 0.0)
    daily_loss_limit = float(settings.get("daily_loss_limit_usd", 0.0))
    
    if daily_loss_limit > 0.0 and daily_net_pnl <= -abs(daily_loss_limit):
        return False, f"Emergency Shutdown Activated (Daily Loss Limit ${daily_loss_limit:.2f} hit: current daily PnL is ${daily_net_pnl:.2f})"

    return True, "Passed"

