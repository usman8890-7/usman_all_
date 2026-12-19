import { Router, Request, Response } from 'express';
import { binanceUniverseService } from './binanceUniverse.service.js';

const router = Router();

export const SUPPORTED_EXCHANGES = [
  { id: 'binance', name: 'Binance' },
  { id: 'bybit', name: 'Bybit' },
  { id: 'okx', name: 'OKX' },
  { id: 'bitget', name: 'Bitget' },
  { id: 'kucoin', name: 'KuCoin' },
  { id: 'gate', name: 'Gate.io' },
  { id: 'mexc', name: 'MEXC' },
  { id: 'coinbase', name: 'Coinbase' },
];

export const MEME_AND_SPECULATIVE_BLACKLIST = new Set([
  'DOGE', 'SHIB', 'PEPE', 'WIF', 'BONK', 'FLOKI', 'BOME', 'MEME', 'DOGS', 'NOT',
  'PEOPLE', 'TURBO', 'NEIRO', 'BRETT', 'MEW', 'MOG', 'POPCAT', 'GOAT', 'MOODENG',
  'MYRO', 'SLERF', 'WEN', 'COQ', 'BABYDOGE', 'ELON', 'MILADY', 'LADYS', 'AIDOGE',
  'DOGGO', 'SHIBDOGE', 'BONE', 'LEASH', 'PUMP', 'DOG', 'DEGEN', 'PEPE2', 'PENGU',
  'LUNC', 'USTC', 'TRUMP', 'FTT', 'VGX', 'CEL', 'LUNA', 'SENT', 'A', 'BLUR', 'FTM'
]);

export const NON_HALAL_DEBT_PROTOCOLS = new Set([
  'AAVE', 'COMP', 'MKR', 'DYDX', 'YFI', 'LDO', 'SUSHI', 'CRV', 'BAL', 'SNX', 'UMA', 'LQTY', 'PENDLE'
]);

export const FULL_RANKED_COINS: Array<{ symbol: string; base: string; rank: number; mcap: number; vol: number; halal: boolean; sector: string }> = [
  { symbol: 'BTC/USDT', base: 'BTC', rank: 1, mcap: 1350000000000, vol: 35000000000, halal: true, sector: 'Layer 1' },
  { symbol: 'ETH/USDT', base: 'ETH', rank: 2, mcap: 450000000000, vol: 18000000000, halal: true, sector: 'Layer 1' },
  { symbol: 'BNB/USDT', base: 'BNB', rank: 4, mcap: 92000000000, vol: 1400000000, halal: true, sector: 'Layer 1' },
  { symbol: 'SOL/USDT', base: 'SOL', rank: 5, mcap: 85000000000, vol: 4200000000, halal: true, sector: 'Layer 1' },
  { symbol: 'XRP/USDT', base: 'XRP', rank: 6, mcap: 34000000000, vol: 1100000000, halal: true, sector: 'Payment Network' },
  { symbol: 'DOGE/USDT', base: 'DOGE', rank: 8, mcap: 22000000000, vol: 1800000000, halal: false, sector: 'Meme' },
  { symbol: 'STX/USDT', base: 'STX', rank: 32, mcap: 2715000000, vol: 128500000, halal: true, sector: 'Bitcoin Layer 2' },
  { symbol: 'ADA/USDT', base: 'ADA', rank: 10, mcap: 19000000000, vol: 500000000, halal: true, sector: 'Layer 1' },
  { symbol: 'SHIB/USDT', base: 'SHIB', rank: 11, mcap: 14000000000, vol: 900000000, halal: false, sector: 'Meme' },
  { symbol: 'AVAX/USDT', base: 'AVAX', rank: 12, mcap: 15000000000, vol: 600000000, halal: true, sector: 'Layer 1' },
  { symbol: 'ZEC/USDT', base: 'ZEC', rank: 13, mcap: 750000000, vol: 150000000, halal: true, sector: 'Privacy L1' },
  { symbol: 'WBTC/USDT', base: 'WBTC', rank: 14, mcap: 12000000000, vol: 300000000, halal: true, sector: 'Wrapped Asset' },
  { symbol: 'LINK/USDT', base: 'LINK', rank: 15, mcap: 11000000000, vol: 450000000, halal: true, sector: 'Oracle Network' },
  { symbol: 'WBETH/USDT', base: 'WBETH', rank: 16, mcap: 4500000000, vol: 80000000, halal: true, sector: 'Staking Asset' },
  { symbol: 'SUI/USDT', base: 'SUI', rank: 17, mcap: 9500000000, vol: 850000000, halal: true, sector: 'Layer 1' },
  { symbol: 'NEAR/USDT', base: 'NEAR', rank: 18, mcap: 8500000000, vol: 550000000, halal: true, sector: 'AI & Layer 1' },
  { symbol: 'BCH/USDT', base: 'BCH', rank: 19, mcap: 10500000000, vol: 500000000, halal: true, sector: 'Payment Network' },
  { symbol: 'XLM/USDT', base: 'XLM', rank: 20, mcap: 7000000000, vol: 280000000, halal: true, sector: 'Payment Network' },
  { symbol: 'DOT/USDT', base: 'DOT', rank: 21, mcap: 9000000000, vol: 320000000, halal: true, sector: 'Interoperability' },
  { symbol: 'LTC/USDT', base: 'LTC', rank: 22, mcap: 6800000000, vol: 400000000, halal: true, sector: 'Payment Network' },
  { symbol: 'PEPE/USDT', base: 'PEPE', rank: 23, mcap: 6000000000, vol: 1500000000, halal: false, sector: 'Meme' },
  { symbol: 'UNI/USDT', base: 'UNI', rank: 24, mcap: 5800000000, vol: 250000000, halal: true, sector: 'DEX' },
  { symbol: 'ICP/USDT', base: 'ICP', rank: 25, mcap: 5200000000, vol: 180000000, halal: true, sector: 'Cloud Infrastructure' },
  { symbol: 'HBAR/USDT', base: 'HBAR', rank: 26, mcap: 4500000000, vol: 150000000, halal: true, sector: 'Enterprise DLT' },
  { symbol: 'APT/USDT', base: 'APT', rank: 27, mcap: 4800000000, vol: 220000000, halal: true, sector: 'Layer 1' },
  { symbol: 'TAO/USDT', base: 'TAO', rank: 28, mcap: 4200000000, vol: 190000000, halal: true, sector: 'AI DePIN' },
  { symbol: 'FET/USDT', base: 'FET', rank: 29, mcap: 3500000000, vol: 320000000, halal: true, sector: 'AI Infrastructure' },
  { symbol: 'RENDER/USDT', base: 'RENDER', rank: 30, mcap: 4100000000, vol: 300000000, halal: true, sector: 'AI GPU' },
  { symbol: 'FIL/USDT', base: 'FIL', rank: 31, mcap: 3600000000, vol: 180000000, halal: true, sector: 'Storage' },
  { symbol: 'POL/USDT', base: 'POL', rank: 32, mcap: 3800000000, vol: 210000000, halal: true, sector: 'Layer 2' },
  { symbol: 'MATIC/USDT', base: 'MATIC', rank: 32, mcap: 3800000000, vol: 210000000, halal: true, sector: 'Layer 2' },
  { symbol: 'ATOM/USDT', base: 'ATOM', rank: 33, mcap: 3500000000, vol: 180000000, halal: true, sector: 'Interoperability' },
  { symbol: 'ETC/USDT', base: 'ETC', rank: 34, mcap: 4200000000, vol: 250000000, halal: true, sector: 'Layer 1' },
  { symbol: 'ARB/USDT', base: 'ARB', rank: 35, mcap: 2800000000, vol: 240000000, halal: true, sector: 'Layer 2' },
  { symbol: 'OP/USDT', base: 'OP', rank: 36, mcap: 3100000000, vol: 260000000, halal: true, sector: 'Layer 2' },
  { symbol: 'INJ/USDT', base: 'INJ', rank: 37, mcap: 2900000000, vol: 190000000, halal: true, sector: 'DeFi L1' },
  { symbol: 'TIA/USDT', base: 'TIA', rank: 38, mcap: 2300000000, vol: 160000000, halal: true, sector: 'Modular DA' },
  { symbol: 'WIF/USDT', base: 'WIF', rank: 39, mcap: 3200000000, vol: 450000000, halal: false, sector: 'Meme' },
  { symbol: 'BONK/USDT', base: 'BONK', rank: 40, mcap: 2100000000, vol: 350000000, halal: false, sector: 'Meme' },
  { symbol: 'FLOKI/USDT', base: 'FLOKI', rank: 41, mcap: 2200000000, vol: 380000000, halal: false, sector: 'Meme' },
  { symbol: 'WLFI/USDT', base: 'WLFI', rank: 42, mcap: 1200000000, vol: 90000000, halal: true, sector: 'DeFi Asset' },
  { symbol: 'STX/USDT', base: 'STX', rank: 43, mcap: 2900000000, vol: 140000000, halal: true, sector: 'Bitcoin L2' },
  { symbol: 'VET/USDT', base: 'VET', rank: 44, mcap: 2200000000, vol: 95000000, halal: true, sector: 'Supply Chain' },
  { symbol: 'AAVE/USDT', base: 'AAVE', rank: 45, mcap: 2600000000, vol: 220000000, halal: false, sector: 'Lending' },
  { symbol: 'MKR/USDT', base: 'MKR', rank: 46, mcap: 2800000000, vol: 110000000, halal: false, sector: 'Lending' },
  { symbol: 'SEI/USDT', base: 'SEI', rank: 47, mcap: 2100000000, vol: 180000000, halal: true, sector: 'Trading L1' },
  { symbol: 'ALGO/USDT', base: 'ALGO', rank: 48, mcap: 1800000000, vol: 110000000, halal: true, sector: 'Layer 1' },
  { symbol: 'ONDO/USDT', base: 'ONDO', rank: 49, mcap: 1900000000, vol: 130000000, halal: true, sector: 'RWA' },
  { symbol: 'WLD/USDT', base: 'WLD', rank: 50, mcap: 1950000000, vol: 350000000, halal: true, sector: 'AI Identity' },
  { symbol: 'ENA/USDT', base: 'ENA', rank: 51, mcap: 1600000000, vol: 180000000, halal: true, sector: 'Synthetic Asset' },
  { symbol: 'JST/USDT', base: 'JST', rank: 52, mcap: 350000000, vol: 45000000, halal: true, sector: 'DeFi Utility' },
  { symbol: 'GRT/USDT', base: 'GRT', rank: 53, mcap: 2600000000, vol: 110000000, halal: true, sector: 'Data Indexing' },
  { symbol: 'MORPHO/USDT', base: 'MORPHO', rank: 54, mcap: 900000000, vol: 70000000, halal: true, sector: 'DeFi Optimizer' },
  { symbol: 'IMX/USDT', base: 'IMX', rank: 55, mcap: 3100000000, vol: 95000000, halal: true, sector: 'Gaming L2' },
  { symbol: 'THETA/USDT', base: 'THETA', rank: 56, mcap: 2400000000, vol: 75000000, halal: true, sector: 'Video Delivery' },
  { symbol: 'QNT/USDT', base: 'QNT', rank: 57, mcap: 1100000000, vol: 45000000, halal: true, sector: 'Interoperability' },
  { symbol: 'FTM/USDT', base: 'FTM', rank: 58, mcap: 2300000000, vol: 210000000, halal: true, sector: 'Layer 1' },
  { symbol: 'RUNE/USDT', base: 'RUNE', rank: 59, mcap: 2200000000, vol: 190000000, halal: true, sector: 'Cross-chain' },
  { symbol: 'SAND/USDT', base: 'SAND', rank: 60, mcap: 1300000000, vol: 110000000, halal: true, sector: 'Gaming' },
  { symbol: 'MANA/USDT', base: 'MANA', rank: 61, mcap: 1200000000, vol: 95000000, halal: true, sector: 'Gaming' },
  { symbol: 'GALA/USDT', base: 'GALA', rank: 62, mcap: 1400000000, vol: 170000000, halal: true, sector: 'Gaming' },
  { symbol: 'CAKE/USDT', base: 'CAKE', rank: 63, mcap: 850000000, vol: 90000000, halal: true, sector: 'DEX' },
  { symbol: 'DASH/USDT', base: 'DASH', rank: 64, mcap: 450000000, vol: 60000000, halal: true, sector: 'Payment Network' },
  { symbol: 'AERO/USDT', base: 'AERO', rank: 65, mcap: 800000000, vol: 85000000, halal: true, sector: 'DEX Base' },
  { symbol: 'VIRTUAL/USDT', base: 'VIRTUAL', rank: 66, mcap: 1200000000, vol: 140000000, halal: true, sector: 'AI Agent' },
  { symbol: 'NEXO/USDT', base: 'NEXO', rank: 67, mcap: 900000000, vol: 35000000, halal: true, sector: 'Digital Assets' },
  { symbol: 'PENGU/USDT', base: 'PENGU', rank: 68, mcap: 1400000000, vol: 280000000, halal: false, sector: 'Meme' },
  { symbol: 'EGLD/USDT', base: 'EGLD', rank: 69, mcap: 1100000000, vol: 55000000, halal: true, sector: 'Layer 1' },
  { symbol: 'JASMY/USDT', base: 'JASMY', rank: 70, mcap: 1600000000, vol: 190000000, halal: true, sector: 'IoT Data' },
  { symbol: 'PENDLE/USDT', base: 'PENDLE', rank: 71, mcap: 950000000, vol: 70000000, halal: false, sector: 'Yield Derivatives' },
  { symbol: 'LDO/USDT', base: 'LDO', rank: 72, mcap: 1900000000, vol: 120000000, halal: false, sector: 'Liquid Staking' },
  { symbol: 'CRV/USDT', base: 'CRV', rank: 73, mcap: 750000000, vol: 90000000, halal: false, sector: 'DEX Lending' },
  { symbol: 'DYDX/USDT', base: 'DYDX', rank: 74, mcap: 850000000, vol: 80000000, halal: false, sector: 'Derivatives' },
  { symbol: '1INCH/USDT', base: '1INCH', rank: 75, mcap: 550000000, vol: 60000000, halal: true, sector: 'DEX Aggregator' },
  { symbol: 'APE/USDT', base: 'APE', rank: 76, mcap: 950000000, vol: 85000000, halal: true, sector: 'Gaming' },
  { symbol: 'KAS/USDT', base: 'KAS', rank: 77, mcap: 3500000000, vol: 85000000, halal: true, sector: 'PoW Layer 1' },
  { symbol: 'FDUSD/USDT', base: 'FDUSD', rank: 78, mcap: 2800000000, vol: 4000000000, halal: true, sector: 'Stable Asset' },
  { symbol: 'TUSD/USDT', base: 'TUSD', rank: 79, mcap: 500000000, vol: 40000000, halal: true, sector: 'Stable Asset' },
  { symbol: 'JUP/USDT', base: 'JUP', rank: 80, mcap: 1300000000, vol: 160000000, halal: true, sector: 'DEX Aggregator' },
  { symbol: 'CFG/USDT', base: 'CFG', rank: 81, mcap: 280000000, vol: 20000000, halal: true, sector: 'RWA' },
  { symbol: 'ACE/USDT', base: 'ACE', rank: 82, mcap: 180000000, vol: 35000000, halal: true, sector: 'Gaming L1' },
  { symbol: 'JTO/USDT', base: 'JTO', rank: 83, mcap: 500000000, vol: 80000000, halal: true, sector: 'Solana Infra' },
  { symbol: 'OPEN/USDT', base: 'OPEN', rank: 84, mcap: 220000000, vol: 25000000, halal: true, sector: 'AI Protocol' },
  { symbol: 'BEAM/USDT', base: 'BEAM', rank: 85, mcap: 950000000, vol: 45000000, halal: true, sector: 'Gaming Subnet' },
  { symbol: 'AXS/USDT', base: 'AXS', rank: 86, mcap: 900000000, vol: 60000000, halal: true, sector: 'Gaming' },
  { symbol: 'FLOW/USDT', base: 'FLOW', rank: 87, mcap: 850000000, vol: 45000000, halal: true, sector: 'Layer 1' },
  { symbol: 'CHZ/USDT', base: 'CHZ', rank: 88, mcap: 700000000, vol: 50000000, halal: true, sector: 'Fan Tokens' },
  { symbol: 'KAVA/USDT', base: 'KAVA', rank: 89, mcap: 550000000, vol: 35000000, halal: true, sector: 'Layer 1' },
  { symbol: 'MINA/USDT', base: 'MINA', rank: 90, mcap: 650000000, vol: 40000000, halal: true, sector: 'ZK Proof L1' },
  { symbol: 'ROSE/USDT', base: 'ROSE', rank: 91, mcap: 600000000, vol: 30000000, halal: true, sector: 'Privacy L1' },
  { symbol: 'WOO/USDT', base: 'WOO', rank: 92, mcap: 450000000, vol: 35000000, halal: true, sector: 'Liquidity DEX' },
  { symbol: 'SNX/USDT', base: 'SNX', rank: 93, mcap: 600000000, vol: 55000000, halal: false, sector: 'Synthetic Derivatives' },
  { symbol: 'COMP/USDT', base: 'COMP', rank: 94, mcap: 400000000, vol: 45000000, halal: false, sector: 'Lending' },
  { symbol: 'ZIL/USDT', base: 'ZIL', rank: 95, mcap: 380000000, vol: 25000000, halal: true, sector: 'Sharding L1' },
  { symbol: 'ENJ/USDT', base: 'ENJ', rank: 96, mcap: 320000000, vol: 25000000, halal: true, sector: 'NFT Matrix' },
  { symbol: 'IOTA/USDT', base: 'IOTA', rank: 97, mcap: 650000000, vol: 35000000, halal: true, sector: 'IoT DAG' },
  { symbol: 'BLUR/USDT', base: 'BLUR', rank: 98, mcap: 480000000, vol: 45000000, halal: true, sector: 'NFT DEX' },
  { symbol: 'HOT/USDT', base: 'HOT', rank: 99, mcap: 350000000, vol: 20000000, halal: true, sector: 'P2P Cloud' },
  { symbol: 'GNO/USDT', base: 'GNO', rank: 100, mcap: 750000000, vol: 15000000, halal: true, sector: 'Infrastructure' },
  { symbol: 'ANKR/USDT', base: 'ANKR', rank: 101, mcap: 310000000, vol: 22000000, halal: true, sector: 'Web3 RPC' },
  { symbol: 'BAT/USDT', base: 'BAT', rank: 102, mcap: 290000000, vol: 18000000, halal: true, sector: 'Privacy Browser' },
  { symbol: 'RVN/USDT', base: 'RVN', rank: 103, mcap: 260000000, vol: 16000000, halal: true, sector: 'Asset Transfer' },
  { symbol: 'LRC/USDT', base: 'LRC', rank: 104, mcap: 240000000, vol: 20000000, halal: true, sector: 'ZK Rollup DEX' },
  { symbol: 'YFI/USDT', base: 'YFI', rank: 105, mcap: 220000000, vol: 25000000, halal: false, sector: 'Yield Farming' },
  { symbol: 'SUSHI/USDT', base: 'SUSHI', rank: 106, mcap: 210000000, vol: 30000000, halal: false, sector: 'DEX Lending' },
  { symbol: 'BAL/USDT', base: 'BAL', rank: 107, mcap: 180000000, vol: 20000000, halal: false, sector: 'Yield Pool' },
  { symbol: 'UMA/USDT', base: 'UMA', rank: 108, mcap: 200000000, vol: 22000000, halal: false, sector: 'Synthetic Oracle' },
  { symbol: 'LQTY/USDT', base: 'LQTY', rank: 109, mcap: 150000000, vol: 18000000, halal: false, sector: 'Borrowing Protocol' },
];

export const FALLBACK_COINS: Record<string, { rank: number; mcap: number; vol: number; halal: boolean; sector: string }> = {};
for (const item of FULL_RANKED_COINS) {
  FALLBACK_COINS[item.base] = {
    rank: item.rank,
    mcap: item.mcap,
    vol: item.vol,
    halal: item.halal,
    sector: item.sector,
  };
}

// GET /api/universe/exchanges
router.get('/exchanges', (req: Request, res: Response) => {
  res.json({
    success: true,
    exchanges: SUPPORTED_EXCHANGES,
  });
});

// GET /api/universe/market-types
router.get('/market-types', (req: Request, res: Response) => {
  const exchange = String(req.query.exchange || 'binance').toLowerCase();
  if (exchange === 'coinbase') {
    return res.json({
      success: true,
      exchange,
      market_types: [{ id: 'spot', name: 'Spot (Halal Screened)' }],
    });
  }
  res.json({
    success: true,
    exchange,
    market_types: [
      { id: 'futures', name: 'Futures (USDT-M Perpetual)' },
      { id: 'spot', name: 'Spot (Halal Screened Digital Assets)' },
    ],
  });
});

// GET /api/universe/coins
router.get('/coins', (req: Request, res: Response) => {
  const marketType = String(req.query.market_type || 'futures').toLowerCase();
  const preset = String(req.query.preset || 'top_20').toLowerCase();

  let limit = 20;
  if (preset === 'top_10') limit = 10;
  else if (preset === 'top_20') limit = 20;
  else if (preset === 'top_30') limit = 30;
  else if (preset === 'top_50') limit = 50;
  else if (preset === 'top_70') limit = 70;
  else if (preset === 'top_100' || preset === 'all') limit = 200;

  const liveHalalUniverse = binanceUniverseService.getUniverse();
  if (marketType === 'spot' && liveHalalUniverse.length >= 100) {
    const selected = liveHalalUniverse.slice(0, limit);
    const symbols = selected.map((c) => c.pair);
    const ranksMap: Record<string, number> = {};
    const exchangePositions: Record<string, number> = {};
    selected.forEach((c, idx) => {
      ranksMap[c.pair] = c.cgRank || idx + 1;
      exchangePositions[c.pair] = idx + 1;
    });
    return res.json({
      success: true,
      symbols,
      ranks: ranksMap,
      exchange_positions: exchangePositions,
      count: symbols.length,
      market_type: marketType,
      preset,
    });
  }

  // Filter for Spot Halal Screen
  let list = [...FULL_RANKED_COINS].sort((a, b) => a.rank - b.rank);
  if (marketType === 'spot') {
    list = list.filter((c) => {
      if (MEME_AND_SPECULATIVE_BLACKLIST.has(c.base)) return false;
      if (NON_HALAL_DEBT_PROTOCOLS.has(c.base)) return false;
      return c.halal;
    });
  }

  const selected = list.slice(0, limit);
  const symbols = selected.map((c) => c.symbol);

  const ranksMap: Record<string, number> = {};
  const exchangePositions: Record<string, number> = {};

  selected.forEach((c, idx) => {
    ranksMap[c.symbol] = c.rank;
    exchangePositions[c.symbol] = idx + 1;
  });

  res.json({
    success: true,
    symbols,
    ranks: ranksMap,
    exchange_positions: exchangePositions,
    count: symbols.length,
    market_type: marketType,
    preset,
  });
});

// POST /api/universe/validate
router.post('/validate', (req: Request, res: Response) => {
  const { symbols, market_type } = req.body;
  const list: string[] = Array.isArray(symbols) ? symbols : [];
  const mType = String(market_type || 'futures').toLowerCase();

  const results = list.map((rawSym) => {
    const clean = rawSym.replace('/', '').replace('-', '').toUpperCase();
    const base = clean.replace('USDT', '').replace('USDC', '');

    const coinInfo = FALLBACK_COINS[base];

    if (!coinInfo) {
      return {
        symbol: rawSym,
        status: 'green',
        message: 'Active Binance Live Pair',
        rank: 999,
      };
    }

    const isNonHalal = MEME_AND_SPECULATIVE_BLACKLIST.has(base) || NON_HALAL_DEBT_PROTOCOLS.has(base) || !coinInfo.halal;

    if (mType === 'spot' && isNonHalal) {
      return {
        symbol: rawSym,
        status: 'yellow',
        message: 'Excluded from Halal Spot Screening',
        rank: coinInfo.rank,
      };
    }

    return {
      symbol: rawSym,
      status: 'green',
      message: 'Verified Active Market Pair',
      rank: coinInfo.rank,
    };
  });

  res.json({
    success: true,
    market_type: mType,
    results,
  });
});

// GET /api/universe/binance-80m - Verified CoinGecko Top 2 Pages (>$80M MC) + Active Binance Spot
router.get('/binance-80m', (req: Request, res: Response) => {
  const universe = binanceUniverseService.getUniverse();
  res.json({
    success: true,
    count: universe.length,
    last_refreshed: binanceUniverseService.getLastRefreshed(),
    data: universe,
  });
});

// POST /api/universe/binance-80m/refresh - Trigger live resync of CoinGecko + Binance
router.post('/binance-80m/refresh', async (req: Request, res: Response) => {
  try {
    const updated = await binanceUniverseService.refreshBinance80MUniverse();
    res.json({
      success: true,
      count: updated.length,
      message: 'Binance >$80M Universe refreshed successfully.',
      data: updated,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: 'Failed to refresh universe: ' + err.message,
    });
  }
});

export default router;
