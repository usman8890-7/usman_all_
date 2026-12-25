"""
Shariah-Compliant Crypto Assets Screening Engine.
Provides whitelist validation and database seed population for Halal crypto assets.
"""
import logging
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.models import HalalCoinRegistry

logger = logging.getLogger(__name__)

# Standard halal assets pre-approvals
HALAL_PRESETS = [
    # Symbol, Classification, Exclusion Reason (if not halal)
    ("BTC", "Layer 1", None),
    ("ETH", "Layer 1", None),
    ("SOL", "Layer 1", None),
    ("BNB", "Layer 1 / Utility", None),
    ("XRP", "Payment Network", None),
    ("ADA", "Layer 1", None),
    ("AVAX", "Layer 1", None),
    ("LINK", "Oracle Network", None),
    ("DOT", "Interoperability", None),
    ("MATIC", "Layer 2 Scaling", None),
    ("NEAR", "Layer 1 / AI Cloud", None),
    ("LTC", "Payment Network", None),
    ("ETC", "Layer 1", None),
    ("XLM", "Payment Network", None),
    ("ALGO", "Layer 1", None),
    ("HBAR", "Enterprise DLT", None),
    ("VET", "Supply Chain Infrastructure", None),
    ("FIL", "Decentralized Storage", None),
    ("ICP", "Decentralized Cloud Infrastructure", None),
    ("THETA", "Decentralized Video Delivery", None),
    ("FTM", "Layer 1", None),
    ("GRT", "Data Indexing Infrastructure", None),
    ("SAND", "Gaming / Metaverse", None),
    ("MANA", "Gaming / Metaverse", None),
    ("EGLD", "Layer 1 Scaling", None),
    ("ATOM", "Interoperability", None),
    ("IMX", "Gaming Scaling / Layer 2", None),
    ("STX", "Bitcoin Layer 2", None),
    ("RNDR", "Decentralized GPU Rendering", None),
    ("OP", "Layer 2 Rollup", None),
    ("ARB", "Layer 2 Rollup", None),
    ("INJ", "DeFi Core Infrastructure Layer 1", None),
    ("TIA", "Modular Data Availability", None),
    ("SUI", "Layer 1", None),
    ("SEI", "Layer 1 Optimized for Trading", None),
    ("FET", "Artificial Intelligence Infrastructure", None),
    
    # Excluded Assets (Non-compliant due to borrowing, interest, or synthetic derivatives)
    ("AAVE", "Lending Protocol", "Interest-based debt market protocol"),
    ("COMP", "Lending Protocol", "Interest-based borrowing/lending protocol"),
    ("MKR", "Collateralized Debt / Lending", "Algorithmic interest-bearing debt generation protocol (DAI collateralization)"),
    ("DYDX", "Derivatives Exchange", "Exclusively supports leverage and margin perpetual derivatives products"),
    ("YFI", "Yield Aggregator", "Automated yield interest aggregation maximizing leverage yield farming"),
    ("LDO", "Liquid Staking Derivative", "Synthesized interest-bearing derivative product (stETH value accrual)"),
    ("SUSHI", "Lending & DEX", "Integrated interest margin lending protocol (Kashi)"),
    ("CRV", "Liquidity Lending Pool", "Involves interest yield farming pools and derivative staking rewards"),
    ("BAL", "Yield Liquidity Pool", "Integrates yield-bearing derivative products and interest-farming"),
    ("SNX", "Synthetic Derivatives", "Synthetic asset debt pools and perpetual leveraging collateralization"),
    ("UMA", "Synthetic Products", "Supports issuance of synthetic interest-bearing products"),
    ("LQTY", "Borrowing Protocol", "Interest-bearing leverage borrowing and collateralized debt generation"),
]

# Blacklist of meme coins, speculative assets, and collapsed/bankrupt tokens
MEME_AND_SPECULATIVE_BLACKLIST = {
    # Popular Meme Coins
    "DOGE", "SHIB", "PEPE", "WIF", "BONK", "FLOKI", "BOME", "MEME", "DOGS", "NOT",
    "PEOPLE", "TURBO", "NEIRO", "BRETT", "MEW", "MOG", "POPCAT", "GOAT", "MOODENG",
    "MYRO", "SLERF", "WEN", "COQ", "BABYDOGE", "ELON", "MILADY", "LADYS", "AIDOGE",
    "DOGGO", "SHIBDOGE", "BONE", "LEASH", "PUMP", "DOG", "DEGEN", "PEPE2",
    # Highly speculative, collapsed, or bankrupt tokens
    "LUNC", "USTC", "TRUMP", "FTT", "VGX", "CEL", "LUNA",
}


async def seed_shariah_registry_if_empty(db: AsyncSession) -> None:
    """Pre-populate the Shariah validation table with standard approved/excluded assets."""
    try:
        stmt = select(HalalCoinRegistry).limit(1)
        res = await db.execute(stmt)
        if res.scalar_one_or_none():
            # Already seeded
            return

        logger.info("[ShariahEngine] Seeding Shariah-Compliant Spot assets registry...")
        
        for symbol, classification, exclusion in HALAL_PRESETS:
            is_halal = exclusion is None
            db.add(HalalCoinRegistry(
                symbol=symbol.upper(),
                is_halal=is_halal,
                classification=classification,
                exclusion_reason=exclusion,
                updated_at=datetime.utcnow()
            ))
            
        await db.commit()
        logger.info(f"[ShariahEngine] Seeded {len(HALAL_PRESETS)} default coins in Shariah registry.")
    except Exception as e:
        logger.warning(f"[ShariahEngine] Shariah registry seeding skipped: {e}")
        await db.rollback()


def check_coin_compliance_heuristic(base_symbol: str) -> tuple[bool, str | None, str | None]:
    """
    Pure, synchronous heuristic compliance scan for tokens NOT found in the
    database registry.  Used both by ``check_coin_compliance`` (async DB path)
    and directly by ``universe_engine`` (in-memory fast path) to avoid
    duplicating the rule logic.

    Returns: (is_halal, classification, exclusion_reason)
    """
    sym = base_symbol.upper().strip()
    lowercase_sym = sym.lower()

    # Exclude leveraged ETF prefixes or suffixes (3S, 3L, BULL, BEAR, UP, DOWN)
    if any(suffix in lowercase_sym for suffix in ("3s", "3l", "bull", "bear", "up", "down")) and len(sym) > 3:
        return False, "Leveraged ETF", "Leveraged ETF / Perpetual derivative spot asset"

    # Exclude interest or lending naming prefixes (cTokens, yTokens, aTokens)
    if (sym.startswith("C") or sym.startswith("A") or sym.startswith("Y")) and len(sym) > 4:
        return False, "Derivative product", "Probable yield-bearing or lending-protocol derivative wrapping"

    # Default fallback: treat as compliant if not blacklisted
    return True, "General Utility Token (Unclassified)", None


async def check_coin_compliance(symbol: str, db: AsyncSession) -> tuple[bool, str | None, str | None]:
    """
    Check if a coin is Shariah-compliant.
    Returns (is_halal, classification, exclusion_reason)
    If coin is not explicitly defined in registry, performs tag-based rule scanning.
    """
    base_symbol = symbol.upper().replace("USDT", "").replace("USDC", "").strip()
    
    # 0. Immediate screen against meme and speculative blacklist
    if base_symbol in MEME_AND_SPECULATIVE_BLACKLIST:
        return False, "Meme / Speculative Asset", "Excluded: Speculative meme coin or collapsed asset"
    
    # 1. Query registry first
    stmt = select(HalalCoinRegistry).where(HalalCoinRegistry.symbol == base_symbol)
    res = await db.execute(stmt)
    row = res.scalar_one_or_none()
    if row:
        return row.is_halal, row.classification, row.exclusion_reason

    # 2. Dynamic Tag-Based Rule Engine (heuristic scan for new tokens)
    return check_coin_compliance_heuristic(base_symbol)
