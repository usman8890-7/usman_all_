"""
Shariah-Compliant Crypto Assets Screening Engine.
Provides whitelist validation and filtering for Halal Spot crypto assets.
Mirroring exact logic from rsc_solid_strategy.
"""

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
    ("POL", "Layer 2 Scaling", None),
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
    ("S", "Layer 1", None),
    ("GRT", "Data Indexing Infrastructure", None),
    ("SAND", "Gaming / Metaverse", None),
    ("MANA", "Gaming / Metaverse", None),
    ("EGLD", "Layer 1 Scaling", None),
    ("ATOM", "Interoperability", None),
    ("IMX", "Gaming Scaling / Layer 2", None),
    ("STX", "Bitcoin Layer 2", None),
    ("RNDR", "Decentralized GPU Rendering", None),
    ("RENDER", "Decentralized GPU Rendering", None),
    ("OP", "Layer 2 Rollup", None),
    ("ARB", "Layer 2 Rollup", None),
    ("INJ", "DeFi Core Infrastructure Layer 1", None),
    ("TIA", "Modular Data Availability", None),
    ("SUI", "Layer 1", None),
    ("SEI", "Layer 1 Optimized for Trading", None),
    ("FET", "Artificial Intelligence Infrastructure", None),
    ("TAO", "Decentralized AI Network", None),
    ("KAS", "PoW Layer 1", None),
    ("STX", "Bitcoin Layer 2 Smart Contracts", None),
    ("BCH", "Payment Network", None),
    ("UNI", "DEX Protocol", None),
    ("APT", "Layer 1", None),
    ("WLD", "AI Identity", None),
    ("RUNE", "Cross-chain Liquidity", None),
    ("GALA", "Gaming Ecosystem", None),
    ("JASMY", "IoT Data Infrastructure", None),
    ("ONDO", "RWA Tokenization", None),
    ("ZEC", "Privacy Network", None),
    ("JST", "DeFi Ecosystem", None),
    ("MORPHO", "Lending Optimizer", None),
    ("QNT", "Enterprise Interoperability", None),
    ("DASH", "Payment Network", None),
    ("AERO", "DEX Protocol", None),
    ("VIRTUAL", "AI Metaverse", None),
    ("CAKE", "DEX Protocol", None),
    ("NEXO", "Digital Assets", None),
    ("WBTC", "Wrapped Bitcoin", None),
    ("WBETH", "Wrapped Staked ETH", None),
    ("TUSD", "Stable Asset", None),
    ("FDUSD", "Stable Asset", None),
    ("ENA", "Synthetic Protocol", None),
    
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
    ("PENDLE", "Yield Derivatives", "Yield stripping and interest-rate trading derivative products"),
]

# Blacklist of meme coins, speculative assets, and collapsed/bankrupt tokens
MEME_AND_SPECULATIVE_BLACKLIST = {
    # Popular Meme Coins
    "DOGE", "SHIB", "PEPE", "WIF", "BONK", "FLOKI", "BOME", "MEME", "DOGS", "NOT",
    "PEOPLE", "TURBO", "NEIRO", "BRETT", "MEW", "MOG", "POPCAT", "GOAT", "MOODENG",
    "MYRO", "SLERF", "WEN", "COQ", "BABYDOGE", "ELON", "MILADY", "LADYS", "AIDOGE",
    "DOGGO", "SHIBDOGE", "BONE", "LEASH", "PUMP", "DOG", "DEGEN", "PEPE2", "PENGU",
    # Highly speculative, collapsed, or bankrupt tokens
    "LUNC", "USTC", "TRUMP", "FTT", "VGX", "CEL", "LUNA",
}

# Pre-computed compliance map for quick O(1) lookups
_COMPLIANCE_MAP = {}
for _sym, _cls, _exc in HALAL_PRESETS:
    _COMPLIANCE_MAP[_sym.upper()] = (_exc is None)


def is_professional_crypto(symbol: str) -> bool:
    """
    Returns True if the symbol is a standard digital asset,
    and False if it is a synthetic equity, metal/commodity, leveraged ETF, or junk token.
    """
    sym = symbol.upper().replace("USDT", "").replace("USDC", "").strip()
    
    # 0. Exclude stablecoin trading pairs (e.g. USDCUSDT) and Ethena USDe
    if symbol.upper() in ("USDCUSDT", "USDC/USDT", "USDEUSDT", "USDE/USDT") or sym == "USDE":
        return False
        
    # 1. Leveraged ETFs & Perpetual wrappers
    sym_lower = sym.lower()
    if any(suffix in sym_lower for suffix in ("3s", "3l", "5s", "5l", "bull", "bear", "up", "down")) and len(sym) > 3:
        return False
        
    # 2. Metals & Commodities (XAU = Gold, XAG = Silver, XPT, XPD, PAXG etc.)
    if sym.startswith("XAU") or sym.startswith("XAG") or sym.startswith("XPT") or sym.startswith("XPD") or sym == "PAXG":
        return False
        
    # 3. Forex Fiat Pegs / Wrappers (non-crypto)
    if sym in ("EUR", "GBP", "AUD", "CAD", "CHF", "JPY", "NZD", "USD"):
        return False
        
    # 4. Synthetic Equities, Indexes, and Meme Coins / Non-professional Assets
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


def check_coin_compliance(symbol: str) -> tuple[bool, str | None]:
    """
    Check if a coin is Shariah-compliant.
    Returns (is_halal, exclusion_reason)
    """
    clean = symbol.upper().replace("USDT", "").replace("USDC", "").replace("/", "").replace("-", "").strip()
    
    # 0. Immediate screen against meme and speculative blacklist
    if clean in MEME_AND_SPECULATIVE_BLACKLIST:
        return False, "Meme / Speculative Asset (Non-Halal)"
        
    # 1. Professional crypto check
    if not is_professional_crypto(clean):
        return False, "Non-standard Asset / Derivative / CFD"

    # 2. Query pre-defined compliance map
    if clean in _COMPLIANCE_MAP:
        is_halal = _COMPLIANCE_MAP[clean]
        return is_halal, None if is_halal else "Excluded: Interest-bearing / Lending protocol"

    # 3. Dynamic Tag-Based Rule Engine (heuristic scan for new tokens)
    sym_lower = clean.lower()
    if any(suffix in sym_lower for suffix in ("3s", "3l", "bull", "bear", "up", "down")) and len(clean) > 3:
        return False, "Leveraged ETF / Derivative"

    if (clean.startswith("C") or clean.startswith("A") or clean.startswith("Y")) and len(clean) > 4:
        return False, "Probable yield-bearing or lending-protocol derivative wrapping"

    return True, None
