import fs from 'fs';
import path from 'path';

export interface Candle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: number;
}

// ─── Binance interval string mapping ──────────────────────────────────────────
// Covers ALL supported timeframes including 1D, 3D, 1W
export const BINANCE_INTERVALS: Record<string, string> = {
  '1m':  '1m',
  '3m':  '3m',
  '5m':  '5m',
  '15m': '15m',
  '30m': '30m',
  '45m': '45m',   // Spot-only; Futures will fallback to 1h
  '1h':  '1h',
  '2h':  '2h',
  '4h':  '4h',
  '6h':  '6h',
  '8h':  '8h',
  '12h': '12h',
  '1d':  '1d',
  '3d':  '3d',
  '1w':  '1w',
  '1M':  '1M',
  // Also accept uppercase aliases
  '1H':  '1h',
  '4H':  '4h',
  '1D':  '1d',
  '1W':  '1w',
  // Dual TF key: handled by caller — default here maps to 1h
  '1h_4h': '1h',
};

// Max candles per batch per market type
const BATCH_SIZE: Record<string, number> = {
  futures: 1500,
  spot: 1000,
};

// Max batches to fetch per request (1000 × 50 = 50,000 candles max ─ ~5.7 years of 1H)
const MAX_BATCHES = 50;

function getDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data/cache/binance'),
    path.resolve(process.cwd(), '../data/cache/binance'),
    path.resolve(process.cwd(), 'backend/data/cache/binance'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  const defaultPath = candidates[0];
  fs.mkdirSync(defaultPath, { recursive: true });
  return defaultPath;
}

// Resolve Binance interval string, with a fallback for unknown keys
function resolveInterval(timeframe: string): string {
  const tf = timeframe.toLowerCase();
  return BINANCE_INTERVALS[tf] || BINANCE_INTERVALS[timeframe] || '1h';
}

export class BinanceDataService {
  /**
   * Fetch OHLCV candles for a symbol, market mode, and timeframe within a date range.
   * - Checks local disk cache first.
   * - Fetches missing candles from Binance REST API (up to 50,000 candles).
   * - Merges and persists cache for future reuse.
   * - For COMBINED mode: fetches Spot data (Futures logic can be applied by caller).
   */
  static async getCandles(
    symbol: string,
    timeframe: string,
    marketMode: 'SPOT' | 'FUTURES' | 'COMBINED',
    startDateMs: number,
    endDateMs: number
  ): Promise<Candle[]> {
    const cleanSym = symbol.replace('/', '').toUpperCase();
    // COMBINED treats same as SPOT for candle data; strategy logic decides direction
    const effectiveMode = marketMode === 'COMBINED' ? 'spot' : (marketMode === 'FUTURES' ? 'futures' : 'spot');
    const tfKey = resolveInterval(timeframe);

    const cacheDir = path.join(getDataDir(), effectiveMode, tfKey);
    const cacheFile = path.join(cacheDir, `${cleanSym}.json`);

    let cachedCandles: Candle[] = [];

    // ── Step 1: Read existing cache ─────────────────────────────────────────
    if (fs.existsSync(cacheFile)) {
      try {
        const raw = fs.readFileSync(cacheFile, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          cachedCandles = parsed;
        } else if (parsed && Array.isArray(parsed.candles)) {
          cachedCandles = parsed.candles;
        }
      } catch (err) {
        console.warn(`[BinanceDataService] Cache parse error for ${cleanSym} ${tfKey}:`, err);
        cachedCandles = [];
      }
    }

    // ── Step 2: Filter cached candles to requested date range ───────────────
    const filteredCached = cachedCandles.filter(
      (c) => c.openTime >= startDateMs && c.openTime <= endDateMs
    );

    // Check if cache covers the requested window adequately
    const hasEnoughCached = filteredCached.length >= 50;
    const cacheCoversEnd = filteredCached.length > 0 &&
      filteredCached[filteredCached.length - 1].openTime >= endDateMs - this.intervalMs(tfKey) * 3;

    if (hasEnoughCached && cacheCoversEnd) {
      return filteredCached.sort((a, b) => a.openTime - b.openTime);
    }

    // ── Step 3: Fetch missing candles from Binance REST API ─────────────────
    // Determine actual start: use the latest cached candle time if partial data exists
    const latestCachedTime = cachedCandles.length > 0
      ? Math.max(...cachedCandles.map((c) => c.openTime))
      : 0;
    const fetchStart = latestCachedTime > 0 && latestCachedTime > startDateMs
      ? latestCachedTime + 1
      : startDateMs;

    try {
      const liveCandles = await this.fetchFromBinanceApi(
        cleanSym,
        tfKey,
        marketMode,
        fetchStart,
        endDateMs
      );

      if (liveCandles.length > 0) {
        // Merge with existing cache (deduplication by openTime)
        const mergedMap = new Map<number, Candle>();
        cachedCandles.forEach((c) => mergedMap.set(c.openTime, c));
        liveCandles.forEach((c) => mergedMap.set(c.openTime, c));
        const merged = Array.from(mergedMap.values()).sort((a, b) => a.openTime - b.openTime);

        // Persist merged cache to disk
        if (!fs.existsSync(cacheDir)) {
          fs.mkdirSync(cacheDir, { recursive: true });
        }
        fs.writeFileSync(cacheFile, JSON.stringify(merged), 'utf-8');

        return merged.filter((c) => c.openTime >= startDateMs && c.openTime <= endDateMs);
      }
    } catch (err) {
      console.warn(`[BinanceDataService] Binance API fetch failed for ${cleanSym} ${tfKey}:`, err);
    }

    // Fallback: return whatever cached data we have for the range
    return filteredCached.sort((a, b) => a.openTime - b.openTime);
  }

  /**
   * Compute approximate interval duration in milliseconds for a timeframe string.
   */
  private static intervalMs(interval: string): number {
    const map: Record<string, number> = {
      '1m': 60_000,
      '3m': 180_000,
      '5m': 300_000,
      '15m': 900_000,
      '30m': 1_800_000,
      '1h': 3_600_000,
      '2h': 7_200_000,
      '4h': 14_400_000,
      '6h': 21_600_000,
      '8h': 28_800_000,
      '12h': 43_200_000,
      '1d': 86_400_000,
      '3d': 259_200_000,
      '1w': 604_800_000,
      '1M': 2_592_000_000,
    };
    return map[interval] || 3_600_000; // default to 1h
  }

  /**
   * Fetch klines from Binance Spot or Futures REST API with paginated bulk fetching.
   * Up to MAX_BATCHES × batch_size candles fetched automatically.
   * Handles 45m specially (Spot only; maps to 1h for Futures).
   */
  private static async fetchFromBinanceApi(
    symbol: string,
    interval: string,
    marketMode: 'SPOT' | 'FUTURES' | 'COMBINED',
    startTime: number,
    endTime: number
  ): Promise<Candle[]> {
    const isFutures = marketMode === 'FUTURES';

    // 45m is Spot-only; fallback to 1h for Futures
    let effectiveInterval = interval;
    if (interval === '45m' && isFutures) {
      effectiveInterval = '1h';
    }

    const spotMirrors = [
      'https://data-api.binance.vision/api/v3/klines',
      'https://api1.binance.com/api/v3/klines',
      'https://api2.binance.com/api/v3/klines',
      'https://api3.binance.com/api/v3/klines',
      'https://api-gcp.binance.com/api/v3/klines',
      'https://api.binance.com/api/v3/klines',
    ];
    const futuresMirrors = [
      'https://fapi.binance.com/fapi/v1/klines',
    ];
    const mirrors = isFutures ? futuresMirrors : spotMirrors;

    const limit = isFutures ? BATCH_SIZE.futures : BATCH_SIZE.spot;
    const allCandles: Candle[] = [];
    let currentStart = startTime;

    for (let req = 0; req < MAX_BATCHES; req++) {
      if (currentStart >= endTime) break;

      let data: any = null;
      for (const mirror of mirrors) {
        const url = `${mirror}?symbol=${symbol}&interval=${effectiveInterval}&startTime=${currentStart}&endTime=${endTime}&limit=${limit}`;
        try {
          const res = await fetch(url, {
            headers: { 'User-Agent': 'SolidStrategy-QuantEngine/3.0' },
            signal: AbortSignal.timeout(4500),
          });
          if (res.ok) {
            const parsed = await res.json().catch(() => null);
            if (Array.isArray(parsed) && parsed.length > 0) {
              data = parsed;
              break;
            }
          }
        } catch {
          continue;
        }
      }

      if (!Array.isArray(data) || data.length === 0) break;

      for (const row of data) {
        allCandles.push({
          openTime: Number(row[0]),
          open: parseFloat(row[1]),
          high: parseFloat(row[2]),
          low: parseFloat(row[3]),
          close: parseFloat(row[4]),
          volume: parseFloat(row[5]),
          closeTime: Number(row[6]),
        });
      }

      const lastCandle = data[data.length - 1];
      const nextStart = Number(lastCandle[6]) + 1; // closeTime + 1ms
      if (nextStart <= currentStart || data.length < limit) {
        break; // No more data available
      }
      currentStart = nextStart;
    }

    return allCandles;
  }
}
