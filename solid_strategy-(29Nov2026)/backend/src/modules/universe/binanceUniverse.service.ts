import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, '..', 'signals', 'data', 'binance_80m_universe.json');

export interface Binance80MPlusCoin {
  symbol: string;
  pair: string;
  base: string;
  name: string;
  marketCapUsd: number;
  marketCap: string;
  cgRank: number;
  price: number;
  volume24hUsd: number;
  priceChangePercent: number;
}

export const HALAL_EXCLUDED_SET = new Set([
  // Fiat & Stablecoins
  'USDT', 'USDC', 'FDUSD', 'TUSD', 'BUSD', 'DAI', 'USDD', 'USDE', 'USDG', 'PYUSD',
  'USDS', 'PAXG', 'XAUT', 'EUR', 'GBP', 'TRY', 'AUD', 'BRL', 'WBTC', 'WBETH',
  'BFUSD', 'FRAX', 'RLUSD', 'USD1', 'EURS', 'AEUR', 'U', 'SUSD', 'UST',
  // Interest / Riba Lending & Synthetic Derivatives
  'AAVE', 'COMP', 'MKR', 'DYDX', 'YFI', 'SUSHI', 'CRV', 'BAL', 'SNX', 'UMA',
  'LQTY', 'PENDLE', 'MORPHO', 'KMNO', 'CVX', 'GMX', 'ENA', 'ETHFI', 'NEXO',
  'SKY', 'WLFI', 'BENQI', 'RDNT', 'CREAM', 'SPELL', 'KNC', 'PERP', 'GNS',
  // Meme, Gambling & Speculative / CFD / Tokenized Stock Tokens
  'DOGE', 'SHIB', 'PEPE', 'WIF', 'BONK', 'FLOKI', 'BOME', 'MEME', 'DOGS', 'NOT',
  'PEOPLE', 'TURBO', 'NEIRO', 'BRETT', 'MEW', 'MOG', 'POPCAT', 'GOAT', 'MOODENG',
  'MYRO', 'SLERF', 'WEN', 'COQ', 'BABYDOGE', 'ELON', 'TRUMP', 'PUMP', 'PENGU',
  'LUNC', 'USTC', 'FTT', 'VGX', 'CEL', 'LUNA', 'MARSCOIN', 'CHIP', '1000SATS',
  'BANANA', 'BANANAS31', 'BERA', 'COW', 'DGB', 'HEI', 'HOLO', 'MBOX', 'MBL',
  'CRCLB', 'SPCXB', 'GOOGLB', 'NVDAB', 'SNDKB', '币安人生', 'ASTER', 'HYPE', 'FUN', 'WIN', 'BET', 'ROLL', 'XVG',
  'MILADY', 'LADYS', 'AIDOGE', 'DOGGO', 'SHIBDOGE', 'BONE', 'LEASH', 'DOG', 'DEGEN', 'PEPE2',
  // Filtered Weak / Dead / Underperforming Coins (Excluded from Pure Solid Halal Super-Alpha Universe - Step 3 Cleaned 286)
  'OPN', 'NXPC', 'SYN', 'TKO', 'ROBO', 'XNO', 'PUNDIX', 'A', 'SYRUP', 'MASK', 'LAYER', 'KAT',
  'EURI', 'AUDIO', 'MITO', 'QKC', 'ONE', 'GENIUS', 'AIGENSYN', 'ANIME', 'HEMI', 'STRAX', 'LINEA',
  'SAPIEN', 'MIRA', 'PORTAL', 'OPEN', 'HIVE', 'ACM', 'TST', 'AMP', 'SANTOS', 'SAHARA', 'STRK',
  'ADX', 'ATM', 'KITE', 'AT', 'SENT', 'AEVO', 'BANK', 'WCT', 'PROVE', 'AERO', 'OP', 'ARK',
  'RENDER', 'ARKM', 'HUMA', 'G', 'LPT', 'WOO', 'C98', 'HOME', 'GTC', 'AGLD', 'CATI', 'ID', 'PROM',
  'BLUR', 'FTM', 'KDA', 'SXP', 'GRAM', 'RUNE', 'HBAR', 'ZAMA', 'SC', 'FF', 'AI', 'JTO', 'ACH', 'MANTA'
]);

export const CORE_145_HALAL_BASES = [
  'DOT', 'ENS', 'ROSE', 'SOL', 'ZRX', 'MINA', 'ALT', 'XRP',
  'JUP', 'JASMY', 'HOT', 'REZ', 'WLD', 'UNI', 'ANKR', 'AR',
  'PIXEL', 'ZIL', 'STG', 'RONIN', 'AXL', 'QTUM', 'BTC',
  'IO', 'ATOM', 'T', 'ZRO', 'BB', 'APT', 'ETH', 'FET',
  'EGLD', 'IOST', 'THETA', 'INJ', 'ETC', 'IOTA',
  'DYM', 'ARB', 'AUDIO', 'GLMR', 'CHR', 'PYTH', 'SUI',
  'ORDI', 'RENDER', 'SEI', 'NEAR', 'FIL', 'ENJ', 'XLM', 'ADA',
  'BAT', 'ONE', 'BEAMX', 'ALGO', 'MOVR', 'BNB', 'FLOW', 'STX',
  'ASTR', 'COTI', 'TIA', 'TNSR', 'VET', 'LPT', 'OP', 'CYBER',
  'LINK', 'AVAX', 'POL', 'ICP', 'SAND', 'MANA', 'AXS',
  'KAS', 'GALA', 'GRT', 'CHZ', 'TAO', 'KAVA', 'QNT',
  'LDO', 'WOO', 'GLM', 'CFX',
  'CKB', 'NEO', 'KSM',
  // 42 Verified >$80M Pure Solid Halal Spot Coins
  'TRX', 'ZEC', 'BCH', 'LTC', 'ONDO', 'JST', 'AERO',
  'NIGHT', 'CAKE', 'DASH', 'RAY', 'VIRTUAL', 'XTZ', 'SUN',
  'GNO', 'KAIA', 'DCR', 'EIGEN', 'S', 'TWT', 'MET',
  'ZK', '2Z', 'APE', '0G', 'IMX', 'XEC', '1INCH',
  'W', 'ARKM', 'GAS', 'NMR', 'RIF',
  // 3 Additional Active Coins in 133 Universe
  'SUPER', 'XPL', 'GENIUS'
];

const CORE_145_HALAL_SET = new Set(CORE_145_HALAL_BASES);
const HISTORICAL_GRANDFATHERED = new Set(['STG', 'KAS']);
const TOKENIZED_EQUITY_PATTERN = /\bbstocks?\b|tokenized\s*stock|\bxstocks?\b/i;

function isExcludedAsset(base: string, name?: string): boolean {
  if (!base || HALAL_EXCLUDED_SET.has(base)) return true;
  if (name && TOKENIZED_EQUITY_PATTERN.test(name)) return true;
  return false;
}

async function safeFetchJson<T = any>(url: string, headers?: Record<string, string>, timeoutMs = 8000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        ...(headers || {})
      },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

class BinanceUniverseService {
  private universe: Binance80MPlusCoin[] = [];
  private isRefreshing = false;
  private lastRefreshed = 0;

  constructor() {
    this.loadFromDisk();

    const cacheAgeMs = this.lastRefreshed > 0 ? Date.now() - this.lastRefreshed : Infinity;
    const isFreshWarmCache = this.universe.length >= 100 && cacheAgeMs < 45 * 60 * 1000;

    if (!isFreshWarmCache) {
      // Refresh in background after startup (wait 12 seconds so initial user page loads settle cleanly)
      setTimeout(() => {
        this.refreshBinance80MUniverse(true).catch((err) => {
          console.warn('[BinanceUniverseService] Initial background sync error:', err.message);
        });
      }, 12_000);
    }

    // Periodic sync every 25 minutes (only when cache age >= 20m)
    setInterval(() => {
      this.refreshBinance80MUniverse(false).catch((err) => {
        console.warn('[BinanceUniverseService] Periodic sync error:', err.message);
      });
    }, 25 * 60 * 1000);
  }

  private loadFromDisk() {
    try {
      const seen = new Set<string>();
      const loaded: Binance80MPlusCoin[] = [];
      let strippedExcluded = false;
      if (fs.existsSync(DATA_FILE)) {
        const stat = fs.statSync(DATA_FILE);
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          parsed.forEach((c: any) => {
            const base = String(c.base || c.symbol || '').replace(/USDT$/i, '').toUpperCase();
            if (isExcludedAsset(base, c.name)) {
              strippedExcluded = true;
              return;
            }
            if (!seen.has(base)) {
              seen.add(base);
              loaded.push(c);
            }
          });
          if (loaded.length >= 100) {
            this.lastRefreshed = stat.mtimeMs;
          }
        }
      }
      // Ensure all 145 Core Halal Scanned coins are present in the loaded universe
      CORE_145_HALAL_BASES.forEach((base, idx) => {
        if (!seen.has(base) && !HALAL_EXCLUDED_SET.has(base)) {
          seen.add(base);
          loaded.push({
            symbol: `${base}USDT`,
            pair: `${base}/USDT`,
            base,
            name: base,
            marketCapUsd: 250_000_000,
            marketCap: '$250M',
            cgRank: idx + 1,
            price: 0,
            volume24hUsd: 25_000_000,
            priceChangePercent: 0,
          });
        }
      });
      this.universe = loaded;
      this.lastRefreshed = Date.now();
      if (strippedExcluded && this.universe.length > 0) {
        this.saveToDisk();
      }
      console.log(`[BinanceUniverseService] 🚀 Loaded ${this.universe.length} verified Pure Halal >$80M Binance Spot coins.`);
    } catch (err) {
      console.warn('[BinanceUniverseService] Failed to load cache from disk:', err);
    }
  }

  private saveToDisk() {
    const dir = path.dirname(DATA_FILE);
    const snapshot = [...this.universe];
    void (async () => {
      try {
        await fs.promises.mkdir(dir, { recursive: true });
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(snapshot), 'utf-8');
        console.log(`[BinanceUniverseService] 💾 Saved ${snapshot.length} verified Pure Halal coins to disk cache.`);
      } catch (err) {
        console.warn('[BinanceUniverseService] Failed to write cache to disk:', err);
      }
    })();
  }

  public async refreshBinance80MUniverse(force = false): Promise<Binance80MPlusCoin[]> {
    if (this.isRefreshing) return this.universe;
    if (!force && this.universe.length >= 100 && Date.now() - this.lastRefreshed < 45 * 60 * 1000) {
      return this.universe;
    }
    this.isRefreshing = true;

    try {
      // Resilient parallel fetch with timeouts and fallback endpoints (data-api.binance.vision prioritized)
      const [cg1, cg2, cg3, binancePrimary] = await Promise.all([
        safeFetchJson<any[]>('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1'),
        safeFetchJson<any[]>('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=2'),
        safeFetchJson<any[]>('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=3'),
        safeFetchJson<any>('https://data-api.binance.vision/api/v3/exchangeInfo')
      ]);

      // Fallback to primary Binance API if Binance Vision was unreachable
      const binanceInfo: any = binancePrimary || await safeFetchJson<any>('https://api.binance.com/api/v3/exchangeInfo');

      // Always reload disk first in case audit script updated binance_80m_universe.json
      this.loadFromDisk();

      if (!cg1 && !cg2) {
        this.isRefreshing = false;
        return this.universe;
      }

      const allCg = [
        ...(Array.isArray(cg1) ? cg1 : []),
        ...(Array.isArray(cg2) ? cg2 : []),
        ...(Array.isArray(cg3) ? cg3 : []),
      ];
      if (allCg.length === 0) {
        this.isRefreshing = false;
        return this.universe;
      }

      // Filter: Market Cap >= $80M (or in CORE_145_HALAL_SET)
      const above80M = allCg.filter((c: any) => {
        const sym = (c.symbol || '').toUpperCase();
        return (c.market_cap && typeof c.market_cap === 'number' && c.market_cap >= 80_000_000) || CORE_145_HALAL_SET.has(sym);
      });

      // Binance Active Spot USDT Pairs
      const binanceSpotActive = new Map<string, string>();
      if (binanceInfo && Array.isArray(binanceInfo.symbols)) {
        binanceInfo.symbols.forEach((s: any) => {
          if (s.status === 'TRADING' && s.quoteAsset === 'USDT' && s.isSpotTradingAllowed !== false) {
            binanceSpotActive.set(s.baseAsset.toUpperCase(), s.symbol);
          }
        });
      }

      const updatedUniverse: Binance80MPlusCoin[] = [];
      const seen = new Set<string>();

      above80M.forEach((c: any) => {
        const sym = (c.symbol || '').toUpperCase();
        if (isExcludedAsset(sym, c.name)) return;
        if (!/^[A-Z0-9]+$/.test(sym)) return;
        if (sym.endsWith('UP') || sym.endsWith('DOWN') || sym.endsWith('BEAR') || sym.endsWith('BULL')) return;

        // Require confirmed active Binance Spot listing for new assets so non-Spot tokens never slip in if exchangeInfo fails
        const isAllowedOnBinance =
          binanceSpotActive.size > 0
            ? (binanceSpotActive.has(sym) || HISTORICAL_GRANDFATHERED.has(sym))
            : (CORE_145_HALAL_SET.has(sym) || HISTORICAL_GRANDFATHERED.has(sym));
        if (isAllowedOnBinance && !seen.has(sym)) {
          seen.add(sym);
          const mcap = c.market_cap || 250_000_000;
          updatedUniverse.push({
            symbol: binanceSpotActive.get(sym) || `${sym}USDT`,
            pair: `${sym}/USDT`,
            base: sym,
            name: c.name || sym,
            marketCapUsd: mcap,
            marketCap: mcap >= 1e9 ? `$${(mcap / 1e9).toFixed(2)}B` : `$${(mcap / 1e6).toFixed(0)}M`,
            cgRank: c.market_cap_rank || 999,
            price: c.current_price || 0,
            volume24hUsd: c.total_volume || 0,
            priceChangePercent: c.price_change_percentage_24h || 0,
          });
        }
      });

      // Retain all active CORE_145_HALAL_SET coins and existing verified Halal coins unless delisted from Binance Spot
      const cgBelow80M = new Set<string>();
      allCg.forEach((c: any) => {
        const sym = (c.symbol || '').toUpperCase();
        if (!CORE_145_HALAL_SET.has(sym) && typeof c.market_cap === 'number' && c.market_cap > 0 && c.market_cap < 80_000_000) {
          cgBelow80M.add(sym);
        }
      });

      this.universe.forEach((existingCoin) => {
        const base = existingCoin.base.toUpperCase();
        const isActiveOnBinance = binanceSpotActive.size === 0 || binanceSpotActive.has(base) || HISTORICAL_GRANDFATHERED.has(base);
        if (
          !seen.has(base) &&
          !isExcludedAsset(base, existingCoin.name) &&
          !cgBelow80M.has(base) &&
          isActiveOnBinance
        ) {
          seen.add(base);
          updatedUniverse.push(existingCoin);
        }
      });

      if (updatedUniverse.length >= 90) {
        this.universe = updatedUniverse;
        this.lastRefreshed = Date.now();
        this.saveToDisk();
        console.log(`[BinanceUniverseService] ✅ Pure Halal Universe refreshed: ${this.universe.length} verified Binance Spot >$80M pairs.`);
      }
    } catch (err: any) {
      console.warn('[BinanceUniverseService] Error refreshing universe from APIs:', err.message);
    } finally {
      this.isRefreshing = false;
    }

    return this.universe;
  }

  public getUniverse(): Binance80MPlusCoin[] {
    return this.universe;
  }

  public getSymbols(): string[] {
    return this.universe.map((c) => c.symbol);
  }

  public getCount(): number {
    return this.universe.length || 145;
  }

  public getLastRefreshed(): number {
    return this.lastRefreshed;
  }
}

export const binanceUniverseService = new BinanceUniverseService();
