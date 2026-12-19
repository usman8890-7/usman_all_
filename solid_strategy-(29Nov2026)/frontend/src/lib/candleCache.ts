import type { Candle } from './rscEngine';

const ohlcvCache = new Map<string, Candle[]>();

export async function fetchMultiPairOhlcv(
  symbols: string[],
  timeframe: string,
  marketType: 'spot' | 'futures',
  startDate: string,
  endDate: string,
  onProgress?: (loaded: number, total: number, currentPair: string) => void
): Promise<Map<string, Candle[]>> {
  const result = new Map<string, Candle[]>();

  for (let i = 0; i < symbols.length; i++) {
    const sym = symbols[i];
    if (onProgress) {
      onProgress(i + 1, symbols.length, sym);
    }

    const cacheKey = `${sym}_${timeframe}_${marketType}_${startDate}_${endDate}`;
    if (ohlcvCache.has(cacheKey)) {
      result.set(sym, ohlcvCache.get(cacheKey)!);
      continue;
    }

    // Generate mock OHLCV candles
    const now = Date.now();
    const candles: Candle[] = [];
    let price = sym.startsWith('BTC') ? 65000 : sym.startsWith('ETH') ? 3500 : 150;

    for (let c = 0; c < 200; c++) {
      const change = (Math.random() - 0.48) * (price * 0.02);
      const open = price;
      const close = price + change;
      const high = Math.max(open, close) + Math.random() * (price * 0.01);
      const low = Math.min(open, close) - Math.random() * (price * 0.01);
      const timestamp = now - (200 - c) * 3600000;

      candles.push({ open, high, low, close, timestamp });
      price = close;
    }

    ohlcvCache.set(cacheKey, candles);
    result.set(sym, candles);
  }

  return result;
}

export function getRamCacheStats() {
  return {
    pairsCached: ohlcvCache.size,
    memoryEstimateMb: Math.round((ohlcvCache.size * 200 * 40) / (1024 * 1024) * 100) / 100,
  };
}

export function clearRamCache() {
  ohlcvCache.clear();
}
