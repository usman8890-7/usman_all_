"""
Universe API Router.
Exposes exchange listings, ranked preset engines, and symbol listing validation status indicators.
"""
import os
import logging
from typing import List
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db
from app.database.models import ExchangeMetadata
from app.core.exchange_manager import ExchangeManager, SUPPORTED_EXCHANGES, clean_symbol_key
from app.core.universe_engine import get_fallback_metadata, get_ranked_universe_preset
from app.core.shariah_engine import check_coin_compliance
from app.app_state import exchange_manager

logger = logging.getLogger(__name__)
router = APIRouter()

MARKET_TYPE_OPTIONS = [
    {"id": "spot", "name": "Spot"},
    {"id": "futures", "name": "Futures"},
]


# ── Request / Response Schemas ────────────────────────────────────────────────

class ValidateSymbolsRequest(BaseModel):
    symbols: List[str]
    exchange: str = "binance"
    market_type: str = "futures" # spot | futures


class SymbolStatus(BaseModel):
    symbol: str
    status: str # green | yellow | red
    message: str


class ValidationResponse(BaseModel):
    exchange: str
    market_type: str
    results: List[SymbolStatus]


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/universe/exchanges")
async def get_supported_exchanges():
    """Retrieve the list of supported CCXT-compatible exchanges."""
    return {
        "exchanges": [
            {"id": "binance", "name": "Binance"},
            {"id": "bybit", "name": "Bybit"},
            {"id": "okx", "name": "OKX"},
            {"id": "bitget", "name": "Bitget"},
            {"id": "kucoin", "name": "KuCoin"},
            {"id": "gate", "name": "Gate.io"},
            {"id": "mexc", "name": "MEXC"},
            {"id": "coinbase", "name": "Coinbase"}
        ]
    }


@router.get("/universe/market-types")
async def get_supported_market_types(exchange: str = "binance"):
    """Retrieve market types currently supported for an exchange universe."""
    ex_id = exchange.lower().strip()
    if ex_id not in SUPPORTED_EXCHANGES:
        raise HTTPException(status_code=400, detail=f"Unsupported exchange source: {exchange}")

    if ex_id == "coinbase":
        return {
            "exchange": ex_id,
            "market_types": [{"id": "spot", "name": "Spot"}],
        }

    return {
        "exchange": ex_id,
        "market_types": MARKET_TYPE_OPTIONS,
    }


@router.get("/universe/coins")
async def get_universe_coins(
    exchange: str = "binance",
    market_type: str = "futures",
    preset: str = "top_20",
    db: AsyncSession = Depends(get_db)
):
    """
    Get dynamically ranked coin lists based on selected Exchange, Market Type, and Universe Presets.
    If market type is Spot, returns only Shariah-compliant coins.

    Returns:
      - ranks: real CoinMarketCap/CoinLore global rank (omitted for coins with no known CMC rank)
      - exchange_positions: 1-indexed position in this exchange's market-cap-sorted list for ALL
        symbols — used as a fallback badge on the frontend when no CMC rank is available
    """
    ex_id = exchange.lower().strip()
    m_type = market_type.lower().strip()

    if ex_id not in SUPPORTED_EXCHANGES:
        raise HTTPException(status_code=400, detail=f"Unsupported exchange source: {exchange}")

    if ex_id == "coinbase" and m_type == "futures":
        raise HTTPException(status_code=400, detail="Coinbase does not support Futures trading. It is strictly a Spot exchange.")

    try:
        symbols = await get_ranked_universe_preset(ex_id, m_type, preset, db)

        # Query absolute global ranks for these symbols
        ranks_map: dict = {}           # real CMC/CoinLore global rank (9999 excluded)
        exchange_positions: dict = {}  # 1-indexed position in exchange's sorted list (always set)

        if symbols:
            stmt = select(ExchangeMetadata.symbol, ExchangeMetadata.global_rank).where(
                ExchangeMetadata.exchange == ex_id,
                ExchangeMetadata.market_type == m_type,
                ExchangeMetadata.symbol.in_(symbols)
            )
            res = await db.execute(stmt)
            db_rows = {row[0]: row[1] for row in res.all()}

            for idx, sym in enumerate(symbols):
                global_rank = db_rows.get(sym)
                # Exchange position: 1-indexed order in the preset-sorted return list
                exchange_positions[sym] = idx + 1
                # CMC rank: only include real ranks (exclude None / 9999 unknown)
                if global_rank and global_rank != 9999:
                    ranks_map[sym] = global_rank

        return {
            "exchange": ex_id,
            "market_type": m_type,
            "preset": preset,
            "symbols": symbols,
            "ranks": ranks_map,
            "exchange_positions": exchange_positions,
            "count": len(symbols)
        }
    except Exception as e:
        logger.exception(f"[UniverseRouter] Preset generation failed for {exchange} {market_type}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate ranked coin universe: {e}")


@router.post("/universe/validate", response_model=ValidationResponse)
async def validate_symbols(
    req: ValidateSymbolsRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Validate a list of trading pairs against an exchange's listed assets,
    historical cache files status, and Shariah-compliance guidelines.
    """
    ex_id = req.exchange.lower().strip()
    m_type = req.market_type.lower().strip()
    
    if ex_id not in SUPPORTED_EXCHANGES:
        raise HTTPException(status_code=400, detail=f"Unsupported exchange source: {req.exchange}")

    # Fetch active markets from exchange (cached internally for 30 minutes in exchange_manager)
    try:
        available_markets = exchange_manager.fetch_markets(ex_id, market_type=m_type)
    except Exception as e:
        logger.warning(f"[UniverseRouter] Could not fetch markets for {ex_id}: {e}")
        available_markets = []

    available_market_set = {clean_symbol_key(sym) for sym in available_markets}
    if not available_market_set:
        stmt = select(ExchangeMetadata.symbol).where(
            ExchangeMetadata.exchange == ex_id,
            ExchangeMetadata.market_type == m_type,
        )
        res = await db.execute(stmt)
        available_market_set = {clean_symbol_key(row[0]) for row in res.all()}

    if not available_market_set:
        available_market_set = {
            clean_symbol_key(entry["symbol"])
            for entry in get_fallback_metadata(ex_id, m_type)
        }

    results: List[SymbolStatus] = []
    
    for symbol in req.symbols:
        clean = clean_symbol_key(symbol)
        
        # 1. Shariah Compliance Screen (only for Spot markets)
        if m_type == "spot":
            is_halal, classification, reason = await check_coin_compliance(clean, db)
            if not is_halal:
                results.append(SymbolStatus(
                    symbol=clean,
                    status="red",
                    message=f"❌ Excluded: Shariah Non-Compliant Spot Asset ({reason})"
                ))
                continue

        # 2. Exchange Listing Screen
        if clean not in available_market_set:
            results.append(SymbolStatus(
                symbol=clean,
                status="red",
                message=f"❌ Not Available on {req.exchange.capitalize()} {m_type.capitalize()}"
            ))
            continue

        # 3. Cache / History Sync Screen
        # Check if local CSV covers the history directory
        if ex_id == "binance":
            csv_file = f"{clean}_{m_type}_1m.csv"
        else:
            csv_file = f"{ex_id}_{clean}_{m_type}_1m.csv"
        # We check data/ directory
        data_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), "data")
        csv_path = os.path.join(data_dir, csv_file)
        
        if os.path.exists(csv_path):
            results.append(SymbolStatus(
                symbol=clean,
                status="green",
                message="✅ Available with local history cache"
            ))
        else:
            results.append(SymbolStatus(
                symbol=clean,
                status="yellow",
                message="⚠ Listed but historical candle cache will download on first run"
            ))

    return ValidationResponse(
        exchange=ex_id,
        market_type=m_type,
        results=results
    )
