"""
Exchange Universe & Dynamic Ranking Engine.
Handles caching, querying, and ranking tickers for spot (Halal-screened) and futures markets.
"""
import logging
import time
import urllib.request
import json
from datetime import datetime, timedelta, timezone
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession
import threading
import asyncio

from app.app_state import exchange_manager
from app.database.models import ExchangeMetadata, HalalCoinRegistry
from app.core.shariah_engine import check_coin_compliance, check_coin_compliance_heuristic, MEME_AND_SPECULATIVE_BLACKLIST
from app.core.exchange_manager import clean_symbol_key

logger = logging.getLogger(__name__)

_GLOBAL_MCAP_CACHE = {}
_GLOBAL_MCAP_CACHE_TIME = 0.0

_MCAP_FETCH_LOCK = threading.Lock()

def _bg_fetch_mcap():
    """
    Background worker thread to fetch CoinLore tickers safely.
    """
    global _GLOBAL_MCAP_CACHE, _GLOBAL_MCAP_CACHE_TIME
    # Prevent concurrent fetches
    if not _MCAP_FETCH_LOCK.acquire(blocking=False):
        return
    try:
        logger.info("[UniverseEngine] Background CoinLore cache refresh started.")
        coin_data = {}
        # Fetch top 1000 coins (10 pages × 100 coins)
        all_starts = list(range(0, 1000, 100))
        for i, start in enumerate(all_starts):
            url = f"https://api.coinlore.net/api/tickers/?start={start}&limit=100"
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "SMC-Trading-Dashboard/2.0"}
                )
                with urllib.request.urlopen(req, timeout=8) as response:
                    res_data = json.loads(response.read().decode())
                    page_items = res_data.get("data", [])
                    if not page_items:
                        break
                    for item in page_items:
                        symbol = item.get("symbol", "").upper().strip()
                        mcap_str = item.get("market_cap_usd")
                        rank = item.get("rank")
                        if symbol:
                            try:
                                coin_data[symbol] = {
                                    "mcap": float(mcap_str) if mcap_str else 0.0,
                                    "rank": int(rank) if rank else 9999
                                }
                            except ValueError:
                                pass
                time.sleep(0.1)
            except Exception as e:
                logger.warning(f"[UniverseEngine] Failed background CoinLore fetch at start={start}: {e}")
                
        if coin_data:
            _GLOBAL_MCAP_CACHE = coin_data
            _GLOBAL_MCAP_CACHE_TIME = time.time()
            logger.info(f"[UniverseEngine] Background CoinLore cache refreshed: {len(coin_data)} coins.")
    finally:
        _MCAP_FETCH_LOCK.release()


def fetch_global_market_caps() -> dict[str, dict]:
    """
    Get top global market caps and ranks from CoinLore.
    Uses stale-while-revalidate pattern: returns current cache immediately (or fallback),
    and spawns a background thread to update if cache is expired/empty.
    """
    global _GLOBAL_MCAP_CACHE, _GLOBAL_MCAP_CACHE_TIME
    now = time.time()
    
    # If cache is expired (24h) or empty, trigger background reload
    if not _GLOBAL_MCAP_CACHE or (now - _GLOBAL_MCAP_CACHE_TIME >= 86400):
        t = threading.Thread(target=_bg_fetch_mcap, daemon=True)
        t.start()
        
    # If cache is completely empty, populate with fallback metadata so we return immediately
    if not _GLOBAL_MCAP_CACHE:
        temp_cache = {}
        for base, info in FALLBACK_COINS.items():
            temp_cache[base] = {
                "mcap": info["mcap"],
                "rank": info["rank"]
            }
        return temp_cache

    return _GLOBAL_MCAP_CACHE

# TTL for exchange metadata cache: 24 hours
CACHE_TTL_HOURS = 24.0


def is_professional_crypto(symbol: str) -> bool:
    """
    Returns True if the symbol is a standard digital asset (cryptocurrency),
    and False if it is a synthetic equity, metal/commodity, leveraged ETF, or junk token.
    """
    sym = symbol.upper().replace("USDT", "").replace("USDC", "").strip()
    
    # 0. Exclude stablecoin trading pairs (e.g. USDCUSDT) and Ethena USDe
    if symbol.upper() in ("USDCUSDT", "USDC/USDT", "USDEUSDT", "USDE/USDT") or sym == "USDE":
        return False
        
    # 1. Leveraged ETFs & Perpetual wrappers
    # e.g. BTC3L, DOGE3S, PePe3L, PePe3S, BULL, BEAR, UP, DOWN
    sym_lower = sym.lower()
    if any(suffix in sym_lower for suffix in ("3s", "3l", "5s", "5l", "bull", "bear", "up", "down")) and len(sym) > 3:
        return False
        
    # 2. Metals & Commodities
    # XAU = Gold, XAG = Silver, XPT, XPD, PAXG etc.
    if sym.startswith("XAU") or sym.startswith("XAG") or sym.startswith("XPT") or sym.startswith("XPD") or sym == "PAXG":
        return False
        
    # 3. Forex Fiat Pegs / Wrappers (non-crypto)
    # EUR, GBP, AUD, CAD, CHF, JPY, NZD, USD
    if sym in ("EUR", "GBP", "AUD", "CAD", "CHF", "JPY", "NZD", "USD"):
        return False
        
    # 3. Synthetic Equities, Indexes, and Meme Coins / Non-professional Assets
    # Stocks, indices, ETFs: NVDA, TSLA, MSFT, AMD, INTC, AAPL, COIN, SOXL, MSTR, MRVL, AMZN, GOOG, META, NFLX, QQQ, SPY, ARM, etc.
    non_professional_tokens = {
        "NVDA", "TSLA", "MSFT", "AMD", "INTC", "AAPL", "COIN", "SOXL", "MSTR", "MRVL", 
        "AMZN", "GOOG", "META", "NFLX", "QQQ", "SPY", "ARM", "TSL", "NVD", "SPCX", "ORCL", 
        "UBUS", "SOX", "DRAM", "ASTER", "BILL", "SAHARA", "BSB", "BEAT", "XPL", "CRC",
        "MRV", "HYPE", "LAB", "CLUS", "HUS", "BZ", "MU", "SNDK", "HOME", "ALLO", "TRUMP",
        "PUMP", "BEAT", "BSB", "DRAM", "XPL", "ORCLUS", "CBRS", "XAUT", "XAUTUSDT", "USDE", "USDEUSDT"
    }
    
    if sym in non_professional_tokens:
        return False
        
    # Exclude any stock CFD indicators
    if sym.endswith(".US") or (sym.endswith("US") and len(sym) > 5 and not sym.endswith("WUS")):
        return False
        
    return True


FALLBACK_COINS = {
    "BTC": {"rank": 1, "mcap": 1200000000000.0, "vol": 30000000000.0},
    "ETH": {"rank": 2, "mcap": 400000000000.0, "vol": 15000000000.0},
    "BNB": {"rank": 3, "mcap": 85000000000.0, "vol": 1200000000.0},
    "SOL": {"rank": 5, "mcap": 70000000000.0, "vol": 3500000000.0},
    "XRP": {"rank": 6, "mcap": 30000000000.0, "vol": 900000000.0},
    "ADA": {"rank": 8, "mcap": 18000000000.0, "vol": 400000000.0},
    "DOGE": {"rank": 9, "mcap": 20000000000.0, "vol": 1500000000.0},
    "SHIB": {"rank": 11, "mcap": 13000000000.0, "vol": 800000000.0},
    "AVAX": {"rank": 12, "mcap": 14000000000.0, "vol": 500000000.0},
    "DOT": {"rank": 13, "mcap": 8000000000.0, "vol": 250000000.0},
    "TRX": {"rank": 14, "mcap": 11000000000.0, "vol": 300000000.0},
    "LINK": {"rank": 15, "mcap": 9000000000.0, "vol": 350000000.0},
    "NEAR": {"rank": 16, "mcap": 7500000000.0, "vol": 400000000.0},
    "MATIC": {"rank": 17, "mcap": 6500000000.0, "vol": 300000000.0},
    "BCH": {"rank": 18, "mcap": 9500000000.0, "vol": 450000000.0},
    "UNI": {"rank": 19, "mcap": 5000000000.0, "vol": 200000000.0},
    "LTC": {"rank": 20, "mcap": 6000000000.0, "vol": 350000000.0},
    "ICP": {"rank": 21, "mcap": 4500000000.0, "vol": 150000000.0},
    "APT": {"rank": 22, "mcap": 4200000000.0, "vol": 180000000.0},
    "ETC": {"rank": 23, "mcap": 4000000000.0, "vol": 220000000.0},
    "FIL": {"rank": 24, "mcap": 3200000000.0, "vol": 150000000.0},
    "RNDR": {"rank": 25, "mcap": 3800000000.0, "vol": 250000000.0},
    "HBAR": {"rank": 26, "mcap": 3000000000.0, "vol": 100000000.0},
    "ATOM": {"rank": 27, "mcap": 3300000000.0, "vol": 160000000.0},
    "GRT": {"rank": 28, "mcap": 2500000000.0, "vol": 90000000.0},
    "OP": {"rank": 29, "mcap": 2700000000.0, "vol": 210000000.0},
    "SUI": {"rank": 30, "mcap": 3500000000.0, "vol": 300000000.0},
    "FTM": {"rank": 31, "mcap": 2200000000.0, "vol": 190000000.0},
    "INJ": {"rank": 32, "mcap": 2400000000.0, "vol": 150000000.0},
    "TIA": {"rank": 33, "mcap": 1800000000.0, "vol": 120000000.0},
    "WLD": {"rank": 34, "mcap": 1500000000.0, "vol": 280000000.0},
    "RUNE": {"rank": 35, "mcap": 2100000000.0, "vol": 170000000.0},
    "LDO": {"rank": 36, "mcap": 1900000000.0, "vol": 110000000.0},
    "FET": {"rank": 37, "mcap": 2000000000.0, "vol": 220000000.0},
    "IMX": {"rank": 38, "mcap": 2800000000.0, "vol": 80000000.0},
    "SAND": {"rank": 39, "mcap": 1200000000.0, "vol": 90000000.0},
    "GALA": {"rank": 40, "mcap": 1300000000.0, "vol": 150000000.0},
    "APE": {"rank": 41, "mcap": 1000000000.0, "vol": 70000000.0},
    "THETA": {"rank": 42, "mcap": 2300000000.0, "vol": 60000000.0},
    "MKR": {"rank": 43, "mcap": 2500000000.0, "vol": 80000000.0},
    "STX": {"rank": 44, "mcap": 2600000000.0, "vol": 100000000.0},
    "PEPE": {"rank": 45, "mcap": 5000000000.0, "vol": 1200000000.0},
    "FLOKI": {"rank": 46, "mcap": 1800000000.0, "vol": 300000000.0},
    "BONK": {"rank": 47, "mcap": 1400000000.0, "vol": 250000000.0},
    "WIF": {"rank": 48, "mcap": 2500000000.0, "vol": 350000000.0},
    "JASMY": {"rank": 49, "mcap": 1500000000.0, "vol": 180000000.0},
    "RENDER": {"rank": 50, "mcap": 3700000000.0, "vol": 260000000.0},
}

def get_fallback_metadata(exchange_id: str, market_type: str) -> list[dict]:
    ex_id = exchange_id.lower().strip()
    m_type = market_type.lower().strip()
    entries = []
    quote = "USDT"
    for base, info in FALLBACK_COINS.items():
        if base in (quote, "USDT", "USDC"):
            continue
        clean_symbol = f"{base}{quote}"
        entries.append({
            "exchange": ex_id,
            "market_type": m_type,
            "symbol": clean_symbol,
            "volume_24h": info["vol"],
            "open_interest": 0.0,
            "liquidity_score": info["mcap"],
            "global_rank": info["rank"]
        })
    return entries

async def sync_exchange_tickers_cache(exchange_id: str, market_type: str, db: AsyncSession) -> None:
    """
    Fetch all active tickers for an exchange and market type,
    apply rankings, and cache them in the ExchangeMetadata table.
    """
    ex_id = exchange_id.lower().strip()
    m_type = market_type.lower().strip()
    
    # 1. Check if cache is still valid
    stmt = select(ExchangeMetadata).where(
        ExchangeMetadata.exchange == ex_id,
        ExchangeMetadata.market_type == m_type
    ).limit(1)
    res = await db.execute(stmt)
    existing_row = res.scalar_one_or_none()
    
    if existing_row:
        # Check if the cache contains actual ranked coins (global_rank != 9999)
        rank_stmt = select(ExchangeMetadata.id).where(
            ExchangeMetadata.exchange == ex_id,
            ExchangeMetadata.market_type == m_type,
            ExchangeMetadata.global_rank != 9999,
            ExchangeMetadata.global_rank.is_not(None)
        ).limit(1)
        rank_res = await db.execute(rank_stmt)
        has_ranks = rank_res.scalar_one_or_none() is not None
        
        age = datetime.now(timezone.utc).replace(tzinfo=None) - existing_row.updated_at
        if age < timedelta(hours=CACHE_TTL_HOURS) and has_ranks:
            logger.info(f"[UniverseEngine] Cache fresh for {ex_id} {m_type} ({age.total_seconds() / 60:.1f} mins old) and contains rankings. Skipping CCXT fetch.")
            return
        elif not has_ranks:
            logger.info(f"[UniverseEngine] Cache for {ex_id} {m_type} has zero ranked coins. Forcing CCXT + CoinLore fetch to recover rankings.")

    # 2. Cache expired or empty — fetch fresh tickers via CCXT
    logger.info(f"[UniverseEngine] Cache expired or missing for {ex_id} {m_type}. Fetching fresh tickers...")
    
    # Get ccxt public instance
    metadata_entries = []
    try:
        def fetch_ccxt_data():
            ex = exchange_manager._get_public_exchange(ex_id, m_type)
            markets = ex.load_markets()
            tickers = ex.fetch_tickers()
            return markets, tickers

        # Run CCXT HTTP calls in a thread pool to avoid freezing FastAPI's event loop
        loop = asyncio.get_running_loop()
        markets, tickers = await loop.run_in_executor(None, fetch_ccxt_data)
        
        # Fetch global market caps from CoinLore for rank mapping
        mcap_map = fetch_global_market_caps()

        # 3. Clean and process tickers
        best_entries = {}
        
        for symbol, t in tickers.items():
            # Verify symbol is in loaded markets
            if symbol not in markets:
                continue
                
            market = markets[symbol]
            
            # Verify market is active
            if not market.get("active", True):
                continue
                
            # Verify market type matches
            if m_type == "spot":
                if market.get("type") != "spot" and not market.get("spot", False):
                    continue
            elif m_type == "futures":
                is_swap_or_future = market.get("type") in ("swap", "future") or market.get("swap", False) or market.get("future", False)
                if not is_swap_or_future:
                    continue
                # Ensure it is a linear (USDT/USDC-margined) future
                if not market.get("linear", False):
                    continue
                # Enforce USDT settled linear futures only
                settle_currency = market.get("settle")
                if settle_currency != "USDT":
                    continue

            # Clean symbol display key (BTCUSDT:USDT -> BTCUSDT)
            clean_symbol = clean_symbol_key(symbol)
            
            # Only support USDT base trading pairs
            if not clean_symbol.endswith("USDT"):
                continue
                
            # Apply professional cryptocurrency token screen
            if not is_professional_crypto(clean_symbol):
                continue
                
            # Get volume and metrics safely
            quote_vol = t.get("quoteVolume")
            base_vol = t.get("baseVolume")
            last_price = t.get("last")
            
            vol_24h = 0.0
            if quote_vol is not None:
                vol_24h = float(quote_vol)
            elif base_vol is not None and last_price is not None:
                vol_24h = float(base_vol) * float(last_price)
                
            # Enforce that trading volume must be strictly greater than 0
            if vol_24h <= 0.0:
                continue
                
            # Parse open interest safely
            raw_oi = t.get("info")
            open_interest = 0.0
            if isinstance(raw_oi, dict):
                try:
                    open_interest = float(raw_oi.get("openInterest") or 0.0)
                except Exception:
                    pass
            
            # Retrieve global market cap and rank (fallback if not in CoinLore)
            base_asset = market.get("base", "").upper().strip()
            coin_info = mcap_map.get(base_asset, {"mcap": 0.0, "rank": 9999})
            mcap = coin_info["mcap"]
            rank_val = coin_info["rank"]
            
            entry = {
                "exchange": ex_id,
                "market_type": m_type,
                "symbol": clean_symbol,
                "volume_24h": vol_24h,
                "open_interest": open_interest,
                "liquidity_score": mcap,  # Store global market cap in liquidity_score
                "global_rank": rank_val
            }
            
            # Keep the one with the highest volume in case of clean symbol duplicates
            if clean_symbol in best_entries:
                if vol_24h > best_entries[clean_symbol]["volume_24h"]:
                    best_entries[clean_symbol] = entry
            else:
                best_entries[clean_symbol] = entry

        metadata_entries = list(best_entries.values())
        
        # Sort entries by market cap (liquidity_score) descending, volume_24h descending secondary
        metadata_entries.sort(key=lambda x: (x["liquidity_score"], x["volume_24h"]), reverse=True)

    except Exception as e:
        logger.warning(f"[UniverseEngine] CCXT tickers fetch failed for {ex_id}: {e}.")
        if existing_row:
            logger.info(f"[UniverseEngine] Retaining existing database cache for {ex_id} {m_type}.")
            return
        logger.warning(f"[UniverseEngine] Database has no cache for {ex_id} {m_type}. Populating with fallback list.")
        metadata_entries = get_fallback_metadata(ex_id, m_type)

    if not metadata_entries:
        logger.warning(f"[UniverseEngine] CCXT returned zero USDT pairs for {ex_id} {m_type}.")
        if existing_row:
            logger.info(f"[UniverseEngine] Retaining existing database cache for {ex_id} {m_type} due to zero CCXT tickers.")
            return
        logger.warning(f"[UniverseEngine] Populating with fallback list due to zero CCXT tickers.")
        metadata_entries = get_fallback_metadata(ex_id, m_type)

    # 4. Save to database (truncate old cache for this exchange/market)
    try:
        # Delete old cache
        await db.execute(
            delete(ExchangeMetadata).where(
                ExchangeMetadata.exchange == ex_id,
                ExchangeMetadata.market_type == m_type
            )
        )
        
        # Batch insert fresh ranks
        for entry in metadata_entries:
            db.add(ExchangeMetadata(
                exchange=entry["exchange"],
                market_type=entry["market_type"],
                symbol=entry["symbol"],
                volume_24h=entry["volume_24h"],
                open_interest=entry["open_interest"],
                liquidity_score=entry["liquidity_score"],
                global_rank=entry["global_rank"],
                updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
            ))
            
        await db.commit()
        logger.info(f"[UniverseEngine] Successfully cached {len(metadata_entries)} ranked pairs for {ex_id} {m_type}.")
    except Exception as e:
        logger.error(f"[UniverseEngine] Database cache write failed: {e}")
        await db.rollback()


async def get_ranked_universe_preset(
    exchange_id: str,
    market_type: str,
    preset: str,
    db: AsyncSession
) -> list[str]:
    """
    Query database cache, filter Shariah compliance if spot, and return ranked symbol universe.
    Presets: "top_10", "top_20", "top_30", "top_50", "top_70", "top_100", "all", "custom"
    """
    ex_id = exchange_id.lower().strip()
    m_type = market_type.lower().strip()
    preset_key = preset.lower().strip()
    
    if preset_key == "custom":
        return []

    # 1. Sync cache (idempotent, skips if TTL is fresh)
    await sync_exchange_tickers_cache(ex_id, m_type, db)

    # 2. Fetch ranked symbols from database (sort by global market cap first, then 24h volume)
    stmt = select(ExchangeMetadata).where(
        ExchangeMetadata.exchange == ex_id,
        ExchangeMetadata.market_type == m_type
    ).order_by(ExchangeMetadata.liquidity_score.desc(), ExchangeMetadata.volume_24h.desc())
    
    res = await db.execute(stmt)
    rows = res.scalars().all()
    
    # 3. Parse preset size limit
    limit_mapping = {
        "top_10": 10, "top_20": 20, "top_30": 30,
        "top_50": 50, "top_70": 70, "top_100": 100
    }
    limit = limit_mapping.get(preset_key, 9999) # fallback for 'all'

    # Load all Shariah registry entries into memory at once if Spot to avoid N+1 query bottleneck
    shariah_map = {}
    if m_type == "spot" and rows:
        reg_stmt = select(HalalCoinRegistry)
        reg_res = await db.execute(reg_stmt)
        for reg_row in reg_res.scalars().all():
            shariah_map[reg_row.symbol.upper()] = reg_row.is_halal

    output_symbols: list[str] = []
    
    for row in rows:
        if len(output_symbols) >= limit:
            break
            
        # 4. If Spot, apply Shariah screen (uses fast in-memory check to avoid N+1 database queries)
        if m_type == "spot":
            base_symbol = row.symbol.upper().replace("USDT", "").replace("USDC", "").strip()
            
            # 0. Immediate screen against meme and speculative blacklist
            if base_symbol in MEME_AND_SPECULATIVE_BLACKLIST:
                continue
                
            # 1. Query preloaded memory registry map
            if base_symbol in shariah_map:
                is_halal = shariah_map[base_symbol]
            else:
                # 2. Dynamic heuristic scan for tokens not in registry
                is_halal, _, _ = check_coin_compliance_heuristic(base_symbol)
            
            if not is_halal:
                continue
                
        output_symbols.append(row.symbol)
        
    return output_symbols
