export interface UniverseCoin {
  symbol: string;
  name: string;
  rank: number;
  isRanked: boolean;
  marketType: 'futures' | 'spot';
}

export const PRESET_OPTIONS = [
  { id: 'top_10', label: 'Top 10 Ranked Coins', count: 10 },
  { id: 'top_20', label: 'Top 20 Ranked Coins', count: 20 },
  { id: 'top_50', label: 'Top 50 Ranked Coins', count: 50 },
  { id: 'all_coins', label: 'All Supported Pairs', count: 100 },
];

export const FALLBACK_RANKED_COINS: UniverseCoin[] = [
  { symbol: 'BTC/USDT', name: 'Bitcoin', rank: 1, isRanked: true, marketType: 'futures' },
  { symbol: 'ETH/USDT', name: 'Ethereum', rank: 2, isRanked: true, marketType: 'futures' },
  { symbol: 'SOL/USDT', name: 'Solana', rank: 3, isRanked: true, marketType: 'futures' },
  { symbol: 'BNB/USDT', name: 'BNB', rank: 4, isRanked: true, marketType: 'futures' },
  { symbol: 'XRP/USDT', name: 'XRP', rank: 5, isRanked: true, marketType: 'futures' },
  { symbol: 'ADA/USDT', name: 'Cardano', rank: 6, isRanked: true, marketType: 'futures' },
  { symbol: 'AVAX/USDT', name: 'Avalanche', rank: 7, isRanked: true, marketType: 'futures' },
  { symbol: 'DOT/USDT', name: 'Polkadot', rank: 8, isRanked: true, marketType: 'futures' },
  { symbol: 'LINK/USDT', name: 'Chainlink', rank: 9, isRanked: true, marketType: 'futures' },
  { symbol: 'NEAR/USDT', name: 'NEAR Protocol', rank: 10, isRanked: true, marketType: 'futures' },
  { symbol: 'MATIC/USDT', name: 'Polygon', rank: 11, isRanked: true, marketType: 'futures' },
  { symbol: 'LTC/USDT', name: 'Litecoin', rank: 12, isRanked: true, marketType: 'futures' },
  { symbol: 'ICP/USDT', name: 'Internet Computer', rank: 13, isRanked: true, marketType: 'futures' },
  { symbol: 'APT/USDT', name: 'Aptos', rank: 14, isRanked: true, marketType: 'futures' },
  { symbol: 'FIL/USDT', name: 'Filecoin', rank: 15, isRanked: true, marketType: 'futures' },
  { symbol: 'RENDER/USDT', name: 'Render', rank: 16, isRanked: true, marketType: 'futures' },
  { symbol: 'ATOM/USDT', name: 'Cosmos', rank: 17, isRanked: true, marketType: 'futures' },
  { symbol: 'GRT/USDT', name: 'The Graph', rank: 18, isRanked: true, marketType: 'futures' },
  { symbol: 'OP/USDT', name: 'Optimism', rank: 19, isRanked: true, marketType: 'futures' },
  { symbol: 'SUI/USDT', name: 'Sui', rank: 20, isRanked: true, marketType: 'futures' },
];

export function syncGetPresetCoins(presetId: string): string[] {
  const preset = PRESET_OPTIONS.find(p => p.id === presetId);
  const count = preset ? preset.count : 20;
  return FALLBACK_RANKED_COINS.slice(0, count).map(c => c.symbol);
}
