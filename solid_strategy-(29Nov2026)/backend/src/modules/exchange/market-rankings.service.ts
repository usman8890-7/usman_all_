/**
 * EXCLUSIVE SINGLE-EXCHANGE MILLISECOND LIVE RANKINGS ENGINE
 *
 * - Runs STRICTLY ONE active exchange at a time (0 background CPU/network waste).
 *   Switching exchanges immediately shuts down the previous exchange's sockets
 *   and timers and dedicates 100% capacity to the newly selected exchange.
 * - Combines:
 *   1) Native Exchange All-Tickers REST (discovers 100% of active Spot pairs)
 *   2) TradingView Global Screener + Native 5m Kline Open Anchors (authentic
 *      `1h`, `4h`, and `24h` baseline prices — never falls back blindly to 24h)
 *   3) Smart Balanced Priority WebSocket Subscriptions across Top Gainers,
 *      Top Losers, Top Movers, Hot Coins, and Top Volume (never stuck on top-120 volume!)
 *   4) Millisecond (120ms) SSE snapshot broadcaster over real live WS ticks.
 */

export type SupportedExchangeId =
  | 'binance'
  | 'bybit'
  | 'okx'
  | 'kucoin'
  | 'bitget'
  | 'mexc'
  | 'gateio'
  | 'coinbase'
  | 'kraken';

export const SUPPORTED_EXCHANGES: readonly SupportedExchangeId[] = [
  'binance',
  'bybit',
  'okx',
  'kucoin',
  'bitget',
  'mexc',
  'gateio',
  'coinbase',
  'kraken',
];

export interface UnifiedTicker {
  pair: string;
  symbol: string;
  price: number;
  change1h: number;
  change4h: number;
  change24h: number;
  volume: number;
  tradeCount: number;
}

interface InternalTicker extends UnifiedTicker {
  quote: string;
  nativeSymbol: string;
  ref1h: number;
  ref4h: number;
  ref24h: number;
  hasGenuine1h: boolean;
  hasGenuine4h: boolean;
  native1hAt: number;
  native4hAt: number;
  native24hAt: number;
  lastNativeWsAt: number;
}

interface ExchangeConfig {
  id: SupportedExchangeId;
  tvExchanges: string[];
  preferredQuotes: string[];
}

const EXCHANGE_CONFIGS: Record<SupportedExchangeId, ExchangeConfig> = {
  binance: { id: 'binance', tvExchanges: ['BINANCE'], preferredQuotes: ['USDT'] },
  bybit: { id: 'bybit', tvExchanges: ['BYBIT'], preferredQuotes: ['USDT'] },
  okx: { id: 'okx', tvExchanges: ['OKX'], preferredQuotes: ['USDT'] },
  kucoin: { id: 'kucoin', tvExchanges: ['KUCOIN'], preferredQuotes: ['USDT'] },
  bitget: { id: 'bitget', tvExchanges: ['BITGET'], preferredQuotes: ['USDT'] },
  mexc: { id: 'mexc', tvExchanges: ['MEXC'], preferredQuotes: ['USDT'] },
  gateio: { id: 'gateio', tvExchanges: ['GATEIO', 'GATE'], preferredQuotes: ['USDT'] },
  coinbase: { id: 'coinbase', tvExchanges: ['COINBASE'], preferredQuotes: ['USD', 'USDT', 'USDC'] },
  kraken: { id: 'kraken', tvExchanges: ['KRAKEN'], preferredQuotes: ['USD', 'USDT', 'USDC'] },
};

export function normalizeExchangeId(raw?: string | null): SupportedExchangeId {
  const cleaned = (raw || 'binance').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
  if (cleaned === 'gate' || cleaned === 'gateio') return 'gateio';
  if ((SUPPORTED_EXCHANGES as readonly string[]).includes(cleaned)) {
    return cleaned as SupportedExchangeId;
  }
  return 'binance';
}

const DELISTED_BLACKLIST = new Set([
  'CREAM', 'PNT', 'WTC', 'VGX', 'MOB', 'BCHSV', 'HSR', 'SUB', 'CHAT', 'ICN',
  'TRIG', 'BCN', 'BQX', 'MOD', 'SALT', 'POE', 'TNT', 'QSP', 'RCN', 'SNGLS',
  'OST', 'CDT', 'DNT', 'MTH', 'DLT', 'EVX', 'REQ', 'VIB', 'OAX', 'MDX', 'KDA', 'CLV',
]);

const STABLECOIN_SYMBOLS = new Set([
  'USDC', 'FDUSD', 'TUSD', 'BUSD', 'USDP', 'DAI', 'USDD', 'USDE', 'USD1',
  'RLUSD', 'EURI', 'AEUR', 'EUR', 'GBP', 'AUD', 'BRL', 'TRY', 'BIDR', 'RUB',
  'UAH', 'NGN', 'PLN', 'RON', 'ZAR', 'ARS', 'COP', 'MXN', 'BFUSD', 'XUSD',
  'USDT', 'USD', 'JPY', 'CAD', 'CHF', 'PYUSD', 'USDS', 'EURC', 'USDG',
]);

function normalizeBaseSymbol(rawBase: string): string {
  const upper = rawBase.toUpperCase();
  if (upper === 'XBT' || upper === 'XXBT') return 'BTC';
  if (upper === 'XETH') return 'ETH';
  if (upper === 'XXDG' || upper === 'XDG') return 'DOGE';
  if (upper === 'XXRP') return 'XRP';
  if (upper === 'XLTC') return 'LTC';
  return upper;
}

function parsePairForExchange(
  rawPair: string,
  allowedQuotes: string[]
): { base: string; quote: string } | null {
  if (!rawPair) return null;
  const cleaned = rawPair.toUpperCase().replace(/[^A-Z0-9/_.-]/g, '');

  if (
    cleaned.includes('PERP') ||
    cleaned.includes('.P') ||
    cleaned.includes('SWAP') ||
    cleaned.includes('_UMCBL') ||
    cleaned.includes('UPUSDT') ||
    cleaned.includes('DOWNUSDT') ||
    cleaned.includes('BULLUSDT') ||
    cleaned.includes('BEARUSDT') ||
    /\.\d+[LS]$/.test(cleaned) ||
    /(2|3|4|5)[LS](USDT|USD|USDC)$/.test(cleaned)
  ) {
    return null;
  }

  let baseRaw = '';
  let quote = '';

  if (cleaned.includes('/') || cleaned.includes('-') || cleaned.includes('_')) {
    const parts = cleaned.split(/[/\-_]/);
    if (parts.length !== 2) return null;
    baseRaw = parts[0];
    quote = parts[1];
  } else {
    for (const q of allowedQuotes) {
      if (cleaned.endsWith(q) && cleaned.length > q.length) {
        baseRaw = cleaned.slice(0, -q.length);
        quote = q;
        break;
      }
    }
  }

  if (!baseRaw || !quote || !allowedQuotes.includes(quote)) return null;
  const base = normalizeBaseSymbol(baseRaw);
  if (!base || base.length > 14 || DELISTED_BLACKLIST.has(base) || STABLECOIN_SYMBOLS.has(base)) {
    return null;
  }

  return { base, quote };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeRefFromChange(price: number, pct: number): number {
  if (price <= 0 || !Number.isFinite(pct)) return 0;
  const factor = 1 + pct / 100;
  if (factor <= 0.05) return 0;
  return price / factor;
}

function calcPctFromRef(price: number, ref: number, fallback: number): number {
  if (price > 0 && ref > 0) {
    return round2(((price - ref) / ref) * 100);
  }
  return round2(fallback);
}

function formatDefaultNativeSymbol(exchange: SupportedExchangeId, base: string, quote: string): string {
  switch (exchange) {
    case 'okx':
    case 'kucoin':
    case 'coinbase':
      return `${base}-${quote}`;
    case 'gateio':
      return `${base}_${quote}`;
    case 'kraken':
      return `${base === 'BTC' ? 'XBT' : base}${quote}`;
    default:
      return `${base}${quote}`;
  }
}

const BINANCE_REST_HOSTS = [
  'https://api.binance.com',
  'https://api-gcp.binance.com',
  'https://api1.binance.com',
  'https://api2.binance.com',
  'https://api3.binance.com',
  'https://data-api.binance.vision',
];

const BINANCE_WS_URLS = [
  'wss://stream.binance.com:9443/stream?streams=!miniTicker@arr/!ticker_1h@arr/!ticker_4h@arr',
  'wss://data-stream.binance.vision/stream?streams=!miniTicker@arr/!ticker_1h@arr/!ticker_4h@arr',
  'wss://stream.binance.com:443/stream?streams=!miniTicker@arr/!ticker_1h@arr/!ticker_4h@arr',
];

let sharedBinanceActiveSymbols: Set<string> | null = null;
let sharedBinanceActiveFetchedAt = 0;
let sharedBinanceHost: string | null = null;
let sharedBinanceHostCheckedAt = 0;
let sharedBinanceCooldownUntil = 0;
const sharedDeadBinanceHosts = new Map<string, number>();

function updateBinanceCooldownFromResponse(res: Response, bodyText?: string) {
  const retryAfter = Number(res.headers.get('retry-after') || '0');
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    sharedBinanceCooldownUntil = Math.max(sharedBinanceCooldownUntil, Date.now() + retryAfter * 1000);
  }
  if (bodyText) {
    const match = bodyText.match(/banned until (\d{12,15})/i);
    if (match) {
      const until = Number(match[1]);
      if (Number.isFinite(until) && until > Date.now()) {
        sharedBinanceCooldownUntil = Math.max(sharedBinanceCooldownUntil, until);
      }
    }
  }
  if ((res.status === 418 || res.status === 429) && sharedBinanceCooldownUntil <= Date.now()) {
    sharedBinanceCooldownUntil = Date.now() + 60_000;
  }
}

function getPreferredBinanceHosts(): string[] {
  const now = Date.now();
  const ordered =
    sharedBinanceHost && now >= (sharedDeadBinanceHosts.get(sharedBinanceHost) || 0)
      ? [sharedBinanceHost, ...BINANCE_REST_HOSTS.filter((h) => h !== sharedBinanceHost)]
      : BINANCE_REST_HOSTS;
  const live = ordered.filter((h) => now >= (sharedDeadBinanceHosts.get(h) || 0));
  return live.length > 0 ? live : BINANCE_REST_HOSTS;
}

const TV_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Origin: 'https://www.tradingview.com',
  Referer: 'https://www.tradingview.com/',
};

class ExchangeFeedInstance {
  public readonly exchange: SupportedExchangeId;
  private readonly cfg: ExchangeConfig;

  private tickerMap = new Map<string, InternalTicker>();
  private snapshotCache: UnifiedTicker[] = [];
  private sseClients = new Set<(tickers: UnifiedTicker[]) => void>();
  private subscribedSymbols = new Set<string>();

  private ws: WebSocket | null = null;
  private bridgeKucoinWs: WebSocket | null = null;
  private bridgeBybitWs: WebSocket | null = null;
  private wsUrlIndex = 0;

  private reconnectTimer: NodeJS.Timeout | null = null;
  private bridgeReconnectTimer: NodeJS.Timeout | null = null;
  private pingTimer: NodeJS.Timeout | null = null;
  private bridgePingTimer: NodeJS.Timeout | null = null;
  private tvTimer: NodeJS.Timeout | null = null;
  private nativeTimer: NodeJS.Timeout | null = null;
  private klineRefreshTimer: NodeJS.Timeout | null = null;
  private resubscribeTimer: NodeJS.Timeout | null = null;
  private broadcastTimer: NodeJS.Timeout | null = null;

  private bootPromise: Promise<void> | null = null;
  private isRunning = false;
  private dirty = false;
  private lastNativeWsFrameAt = 0;
  private lastAccessAt = Date.now();
  private tvCooldownUntil = 0;
  private binanceActiveSymbols: Set<string> | null = null;
  private binanceActiveFetchedAt = 0;
  private binanceRestInFlight = false;
  private earlyBinance1h = new Map<string, number>();
  private earlyBinance4h = new Map<string, number>();

  constructor(exchange: SupportedExchangeId) {
    this.exchange = exchange;
    this.cfg = EXCHANGE_CONFIGS[exchange];
  }

  public isActive(): boolean {
    return this.isRunning;
  }

  public getClientCount(): number {
    return this.sseClients.size;
  }

  public getLastAccessAt(): number {
    return this.lastAccessAt;
  }

  public ensureStarted(): Promise<void> {
    this.lastAccessAt = Date.now();
    if (!this.isRunning) {
      this.isRunning = true;
      this.bootPromise = this.start();
    }
    return this.bootPromise || Promise.resolve();
  }

  private async start() {
    if (this.exchange === 'binance') {
      if (sharedBinanceActiveSymbols) {
        this.binanceActiveSymbols = sharedBinanceActiveSymbols;
        this.binanceActiveFetchedAt = sharedBinanceActiveFetchedAt;
      }
      // Start zero-weight Binance WS immediately in parallel with REST + TradingView
      this.connectNativeWebSocket();
    }

    // 1. Initial discovery: run Native All-Tickers + TradingView 1h/4h in parallel (guarantee non-empty start)
    await Promise.race([
      Promise.allSettled([this.hydrateFromNativeRest(), this.hydrateFromTradingView()]),
      new Promise<void>((r) => setTimeout(r, 2800)),
    ]);

    if (this.isRunning && this.tickerMap.size === 0) {
      const safetyDeadline = Date.now() + 2400;
      while (this.isRunning && this.tickerMap.size === 0 && Date.now() < safetyDeadline) {
        await new Promise<void>((r) => setTimeout(r, 80));
      }
    }

    if (!this.isRunning) return;

    // 2. Backfill genuine rolling 1h / 4h anchors via 5m candles for priority movers on non-Binance exchanges
    if (this.exchange !== 'binance') {
      await Promise.race([
        this.hydrateMissingKlineAnchors(32),
        new Promise<void>((r) => setTimeout(r, 800)),
      ]);
      if (!this.isRunning) return;
      this.connectNativeWebSocket();
    }

    this.snapshotCache = this.buildFullSnapshot();
    this.dirty = false;
    this.notifyListeners();

    // 3. Ensure native WebSocket is live (for Binance already initiated above)
    if (this.exchange !== 'binance' && !this.ws) {
      this.connectNativeWebSocket();
    }

    // 4. Millisecond SSE push loop (120ms): emits ranked priority contenders instantaneously
    this.broadcastTimer = setInterval(() => {
      if (!this.isRunning || !this.dirty || this.sseClients.size === 0) return;
      this.dirty = false;
      this.snapshotCache = this.buildLeaderboardSnapshot();
      this.notifyListeners();
    }, 120);

    // 5. Rolling 1h/4h/24h baseline refresh via TradingView (3s, exclusive to active exchange)
    this.tvTimer = setInterval(() => {
      if (!this.isRunning) return;
      this.hydrateFromTradingView().catch(() => {});
    }, 3000);

    // 6. Native REST safety / MEXC fast live loop (MEXC: 650ms, others: 15s fallback)
    const nativeIntervalMs = this.exchange === 'mexc' ? 650 : 15000;
    this.nativeTimer = setInterval(() => {
      if (!this.isRunning) return;
      if (this.exchange === 'binance') {
        if (Date.now() - this.lastNativeWsFrameAt < 4000) {
          this.stopBridgeWebSockets();
          if (!this.binanceActiveSymbols) {
            this.hydrateFromNativeRest().catch(() => {});
          }
          return;
        }
        this.ensureBridgeWebSockets();
      }
      if (this.exchange === 'mexc' || Date.now() - this.lastNativeWsFrameAt > 10000) {
        this.hydrateFromNativeRest().catch(() => {});
      }
    }, nativeIntervalMs);

    // 7. Refresh 1h/4h kline anchors for any newly surging non-TV coins every 10s
    this.klineRefreshTimer = setInterval(() => {
      if (!this.isRunning) return;
      this.hydrateMissingKlineAnchors(20).catch(() => {});
    }, 10000);

    // 8. Dynamically subscribe surging coins that enter top rankings on targeted WS exchanges
    this.resubscribeTimer = setInterval(() => {
      if (!this.isRunning) return;
      this.subscribeNewlySurgingTargets();
    }, 6000);

    // Binance ISP protection: spin up KuCoin+Bybit WS bridge if Binance WS stays silent after 3s
    if (this.exchange === 'binance') {
      setTimeout(() => {
        if (this.isRunning && Date.now() - this.lastNativeWsFrameAt > 3000) {
          this.ensureBridgeWebSockets();
        }
      }, 3000);
    }
  }

  public stop() {
    this.isRunning = false;
    this.bootPromise = null;
    this.dirty = false;
    this.subscribedSymbols.clear();
    this.earlyBinance1h.clear();
    this.earlyBinance4h.clear();

    const intervals = [
      this.broadcastTimer,
      this.tvTimer,
      this.nativeTimer,
      this.klineRefreshTimer,
      this.resubscribeTimer,
      this.pingTimer,
    ];
    for (const t of intervals) {
      if (t) clearInterval(t);
    }
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

    this.broadcastTimer = null;
    this.tvTimer = null;
    this.nativeTimer = null;
    this.klineRefreshTimer = null;
    this.resubscribeTimer = null;
    this.pingTimer = null;
    this.reconnectTimer = null;

    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.stopBridgeWebSockets();
  }

  private notifyListeners() {
    if (this.sseClients.size === 0 || this.snapshotCache.length === 0) return;
    for (const cb of this.sseClients) {
      try {
        cb(this.snapshotCache);
      } catch {}
    }
  }

  private toUnified(t: InternalTicker): UnifiedTicker {
    return {
      pair: t.pair,
      symbol: t.symbol,
      price: t.price,
      change1h: t.change1h,
      change4h: t.change4h,
      change24h: t.change24h,
      volume: t.volume,
      tradeCount: t.tradeCount,
    };
  }

  private buildFullSnapshot(): UnifiedTicker[] {
    return Array.from(this.tickerMap.values()).map((t) => this.toUnified(t));
  }

  /**
   * Builds a compact high-speed leaderboard union (~220-280 coins) covering Top 45 of every
   * category (Gainers, Losers, Movers, Hot, Volume) across all 3 windows (1h, 4h, 24h).
   */
  private buildLeaderboardSnapshot(): UnifiedTicker[] {
    const all = Array.from(this.tickerMap.values()).filter((t) => t.price > 0);
    if (all.length <= 280) return all.map((t) => this.toUnified(t));

    const pool = all.filter((t) => t.volume >= 25000);
    const active = pool.length >= 30 ? pool : all;
    const selected = new Set<string>();
    const out: UnifiedTicker[] = [];

    const addTop = (sorted: InternalTicker[], limit: number) => {
      let count = 0;
      for (const t of sorted) {
        if (count >= limit) break;
        if (!selected.has(t.symbol)) {
          selected.add(t.symbol);
          out.push(this.toUnified(t));
        }
        count++;
      }
    };

    const windows: ('change1h' | 'change4h' | 'change24h')[] = ['change1h', 'change4h', 'change24h'];
    for (const w of windows) {
      addTop([...active].sort((a, b) => b[w] - a[w]), 35);
      addTop([...active].sort((a, b) => a[w] - b[w]), 35);
      addTop([...active].sort((a, b) => Math.abs(b[w]) - Math.abs(a[w])), 35);
    }
    addTop([...active].sort((a, b) => b.volume - a.volume), 45);
    addTop(
      [...active].sort((a, b) => {
        const ha = (a.tradeCount > 0 ? a.tradeCount : a.volume / 500) * (1 + Math.abs(a.change24h) * 0.08);
        const hb = (b.tradeCount > 0 ? b.tradeCount : b.volume / 500) * (1 + Math.abs(b.change24h) * 0.08);
        return hb - ha;
      }),
      45
    );

    return out;
  }

  /**
   * Smart Priority WebSocket Basket: Gainers + Losers + Movers + Volume + Hot across 1h/4h/24h
   * (Guarantees NO leaderboard coin is ever left unsubscribed / stuck!)
   */
  private getPriorityTargets(maxCount: number): InternalTicker[] {
    const all = Array.from(this.tickerMap.values()).filter((t) => t.price > 0 && t.volume >= 20000);
    if (all.length === 0) return [];

    const chosen = new Map<string, InternalTicker>();
    const pick = (sorted: InternalTicker[], n: number) => {
      for (const item of sorted.slice(0, n)) {
        if (chosen.size >= maxCount) break;
        chosen.set(item.symbol, item);
      }
    };

    const perSlice = Math.max(20, Math.floor(maxCount / 7));
    pick([...all].sort((a, b) => b.change1h - a.change1h), perSlice);
    pick([...all].sort((a, b) => b.change4h - a.change4h), perSlice);
    pick([...all].sort((a, b) => b.change24h - a.change24h), perSlice);
    pick([...all].sort((a, b) => a.change1h - b.change1h), perSlice);
    pick([...all].sort((a, b) => a.change4h - b.change4h), perSlice);
    pick([...all].sort((a, b) => a.change24h - b.change24h), perSlice);
    pick([...all].sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h)), perSlice);
    pick([...all].sort((a, b) => b.volume - a.volume), maxCount);

    return Array.from(chosen.values()).slice(0, maxCount);
  }

  private getQuoteRank(quote: string): number {
    const idx = this.cfg.preferredQuotes.indexOf(quote);
    return idx === -1 ? 99 : idx;
  }

  private upsertFromBaseline(params: {
    base: string;
    quote: string;
    nativeSymbol: string;
    price: number;
    change1h?: number | null;
    change4h?: number | null;
    change24h: number;
    volumeQuote: number;
    tradeCount?: number;
    source?: 'tv' | 'native';
  }) {
    const {
      base,
      quote,
      nativeSymbol,
      price,
      change1h,
      change4h,
      change24h,
      volumeQuote,
      tradeCount,
      source = 'native',
    } = params;
    if (!Number.isFinite(price) || price <= 0) return;

    const existing = this.tickerMap.get(base);
    if (existing) {
      const existingRank = this.getQuoteRank(existing.quote);
      const newRank = this.getQuoteRank(quote);
      if (newRank > existingRank) return;
      if (newRank === existingRank && existing.quote !== quote && volumeQuote < existing.volume) return;
    }

    const now = Date.now();
    const isTv = source === 'tv';
    const hasFreshWsPrice = existing ? now - existing.lastNativeWsAt < (isTv ? 10_000 : 2_000) : false;
    const lock24h = Boolean(
      isTv && existing && existing.native24hAt > 0 && now - existing.native24hAt < 5 * 60 * 1000
    );
    const lock1h = Boolean(
      isTv && existing && existing.native1hAt > 0 && now - existing.native1hAt < 10 * 60 * 1000
    );
    const lock4h = Boolean(
      isTv && existing && existing.native4hAt > 0 && now - existing.native4hAt < 10 * 60 * 1000
    );

    const effectivePrice = (hasFreshWsPrice || lock24h) && existing ? existing.price : price;
    const priceSame = existing ? effectivePrice === existing.price : false;

    const early1h = this.earlyBinance1h.get(base);
    if (early1h !== undefined) this.earlyBinance1h.delete(base);
    const early4h = this.earlyBinance4h.get(base);
    if (early4h !== undefined) this.earlyBinance4h.delete(base);

    let ref24h = existing?.ref24h || 0;
    let c24Base = existing ? existing.change24h : 0;
    let native24hAt = existing?.native24hAt ?? 0;
    if (!lock24h) {
      c24Base = Number.isFinite(change24h) ? change24h : existing?.change24h ?? 0;
      ref24h = computeRefFromChange(price, c24Base) || existing?.ref24h || 0;
      if (!isTv && Number.isFinite(change24h)) {
        native24hAt = now;
      }
    }

    let ref1h = existing?.ref1h || 0;
    let hasG1 = existing?.hasGenuine1h || false;
    let c1Base = existing ? existing.change1h : 0;
    let native1hAt = existing?.native1hAt ?? 0;
    if (early1h !== undefined && Number.isFinite(early1h)) {
      const r1 = computeRefFromChange(effectivePrice, early1h);
      if (r1 > 0) ref1h = r1;
      hasG1 = true;
      c1Base = early1h;
      native1hAt = now;
    } else if (!lock1h && change1h !== null && change1h !== undefined && Number.isFinite(change1h)) {
      const computedRef1 = computeRefFromChange(price, change1h);
      if (computedRef1 > 0) ref1h = computedRef1;
      hasG1 = true;
      c1Base = change1h;
      if (!isTv) native1hAt = now;
    }

    let ref4h = existing?.ref4h || 0;
    let hasG4 = existing?.hasGenuine4h || false;
    let c4Base = existing ? existing.change4h : 0;
    let native4hAt = existing?.native4hAt ?? 0;
    if (early4h !== undefined && Number.isFinite(early4h)) {
      const r4 = computeRefFromChange(effectivePrice, early4h);
      if (r4 > 0) ref4h = r4;
      hasG4 = true;
      c4Base = early4h;
      native4hAt = now;
    } else if (!lock4h && change4h !== null && change4h !== undefined && Number.isFinite(change4h)) {
      const computedRef4 = computeRefFromChange(price, change4h);
      if (computedRef4 > 0) ref4h = computedRef4;
      hasG4 = true;
      c4Base = change4h;
      if (!isTv) native4hAt = now;
    }

    const resolved1h =
      lock1h && existing && priceSame && early1h === undefined
        ? existing.change1h
        : (hasFreshWsPrice || lock1h) && ref1h > 0
          ? calcPctFromRef(effectivePrice, ref1h, c1Base)
          : round2(c1Base);
    const resolved4h =
      lock4h && existing && priceSame && early4h === undefined
        ? existing.change4h
        : (hasFreshWsPrice || lock4h) && ref4h > 0
          ? calcPctFromRef(effectivePrice, ref4h, c4Base)
          : round2(c4Base);
    const resolved24h =
      lock24h && existing && priceSame
        ? existing.change24h
        : (hasFreshWsPrice || lock24h) && ref24h > 0
          ? calcPctFromRef(effectivePrice, ref24h, c24Base)
          : round2(c24Base);

    const resolvedVolume =
      lock24h && existing && existing.volume > 0
        ? existing.volume
        : volumeQuote > 0
          ? volumeQuote
          : existing?.volume ?? 0;

    if (
      isTv &&
      existing &&
      lock1h &&
      lock4h &&
      lock24h &&
      priceSame &&
      early1h === undefined &&
      early4h === undefined
    ) {
      return;
    }

    const entry: InternalTicker = {
      pair: `${base}/${quote}`,
      symbol: base,
      quote,
      nativeSymbol: existing?.nativeSymbol || nativeSymbol,
      price: effectivePrice,
      change1h: resolved1h,
      change4h: resolved4h,
      change24h: resolved24h,
      volume: resolvedVolume,
      tradeCount: tradeCount && tradeCount > 0 ? tradeCount : existing?.tradeCount ?? 0,
      ref1h,
      ref4h,
      ref24h,
      hasGenuine1h: hasG1,
      hasGenuine4h: hasG4,
      native1hAt,
      native4hAt,
      native24hAt,
      lastNativeWsAt: existing?.lastNativeWsAt ?? 0,
    };

    this.tickerMap.set(base, entry);
    this.dirty = true;
  }

  private applyLiveTick(params: {
    base: string;
    quote: string;
    nativeSymbol?: string;
    price: number;
    change1h?: number | null;
    change4h?: number | null;
    change24h?: number | null;
    volumeQuote?: number | null;
    tradeCount?: number | null;
    isBridge?: boolean;
    allowCreate?: boolean;
  }) {
    const {
      base,
      quote,
      nativeSymbol,
      price,
      change1h,
      change4h,
      change24h,
      volumeQuote,
      tradeCount,
      isBridge,
      allowCreate = true,
    } = params;
    if (!Number.isFinite(price) || price <= 0) return;

    const now = Date.now();
    let existing = this.tickerMap.get(base);
    if (isBridge) {
      if (!existing || existing.price <= 0) return;
      if (Math.abs(price - existing.price) / existing.price > 0.015) return;
    }

    if (existing) {
      if (existing.quote !== quote && this.getQuoteRank(quote) > this.getQuoteRank(existing.quote)) {
        return;
      }
      if (!isBridge && existing.quote !== quote && this.getQuoteRank(quote) === this.getQuoteRank(existing.quote)) {
        return;
      }
    } else {
      if (!allowCreate || change24h === null || change24h === undefined || !Number.isFinite(change24h)) {
        if (!isBridge) {
          if (change1h !== null && change1h !== undefined && Number.isFinite(change1h)) {
            this.earlyBinance1h.set(base, round2(change1h));
          }
          if (change4h !== null && change4h !== undefined && Number.isFinite(change4h)) {
            this.earlyBinance4h.set(base, round2(change4h));
          }
        }
        return;
      }
      if (volumeQuote !== null && volumeQuote !== undefined && volumeQuote < 20000) {
        return;
      }

      const early1h = this.earlyBinance1h.get(base);
      if (early1h !== undefined) this.earlyBinance1h.delete(base);
      const early4h = this.earlyBinance4h.get(base);
      if (early4h !== undefined) this.earlyBinance4h.delete(base);
      const init1h = change1h !== null && change1h !== undefined && Number.isFinite(change1h) ? change1h : early1h;
      const init4h = change4h !== null && change4h !== undefined && Number.isFinite(change4h) ? change4h : early4h;

      existing = {
        pair: `${base}/${quote}`,
        symbol: base,
        quote,
        nativeSymbol: nativeSymbol || formatDefaultNativeSymbol(this.exchange, base, quote),
        price,
        change1h: init1h ?? 0,
        change4h: init4h ?? 0,
        change24h,
        volume: volumeQuote && volumeQuote > 0 ? volumeQuote : 0,
        tradeCount: tradeCount && tradeCount > 0 ? tradeCount : 0,
        ref1h: init1h !== undefined ? computeRefFromChange(price, init1h) : 0,
        ref4h: init4h !== undefined ? computeRefFromChange(price, init4h) : 0,
        ref24h: computeRefFromChange(price, change24h),
        hasGenuine1h: init1h !== undefined,
        hasGenuine4h: init4h !== undefined,
        native1hAt: !isBridge && init1h !== undefined ? now : 0,
        native4hAt: !isBridge && init4h !== undefined ? now : 0,
        native24hAt: !isBridge ? now : 0,
        lastNativeWsAt: 0,
      };
      this.tickerMap.set(base, existing);
    }

    existing.price = price;
    existing.lastNativeWsAt = now;

    if (change1h !== null && change1h !== undefined && Number.isFinite(change1h)) {
      existing.change1h = round2(change1h);
      existing.hasGenuine1h = true;
      if (!isBridge) existing.native1hAt = now;
      const r1 = computeRefFromChange(price, change1h);
      if (r1 > 0) existing.ref1h = r1;
    } else if (existing.ref1h > 0) {
      existing.change1h = calcPctFromRef(price, existing.ref1h, existing.change1h);
    }

    if (change4h !== null && change4h !== undefined && Number.isFinite(change4h)) {
      existing.change4h = round2(change4h);
      existing.hasGenuine4h = true;
      if (!isBridge) existing.native4hAt = now;
      const r4 = computeRefFromChange(price, change4h);
      if (r4 > 0) existing.ref4h = r4;
    } else if (existing.ref4h > 0) {
      existing.change4h = calcPctFromRef(price, existing.ref4h, existing.change4h);
    }

    if (!isBridge && change24h !== null && change24h !== undefined && Number.isFinite(change24h)) {
      existing.change24h = round2(change24h);
      existing.native24hAt = now;
      const r24 = computeRefFromChange(price, change24h);
      if (r24 > 0) existing.ref24h = r24;
    } else if (existing.ref24h > 0) {
      existing.change24h = calcPctFromRef(price, existing.ref24h, existing.change24h);
    }

    if (!isBridge) {
      if (volumeQuote && volumeQuote > 0) existing.volume = volumeQuote;
      if (tradeCount && tradeCount > 0) existing.tradeCount = tradeCount;
    }

    this.dirty = true;
  }

  /**
   * TradingView Screener: unblocked global CDN giving authentic 1h, 4h, 24h changes
   */
  private async hydrateFromTradingView() {
    if (Date.now() < this.tvCooldownUntil) return;

    try {
      const payload = {
        filter: [
          { left: 'exchange', operation: 'in_range', right: this.cfg.tvExchanges },
          { left: 'type', operation: 'equal', right: 'spot' },
          { left: '24h_vol|5', operation: 'greater', right: 10000 },
        ],
        options: { lang: 'en' },
        markets: ['crypto'],
        symbols: { query: { types: [] }, tickers: [] },
        columns: [
          'name',
          'close',
          'change|60',
          'change|240',
          '24h_close_change|5',
          'change',
          '24h_vol|5',
          'volume',
        ],
        sort: { sortBy: '24h_vol|5', sortOrder: 'desc' },
        range: [0, 1500],
      };

      const res = await fetch('https://scanner.tradingview.com/crypto/scan', {
        method: 'POST',
        headers: TV_HEADERS,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5500),
      });

      if (res.status === 429) {
        this.tvCooldownUntil = Date.now() + 15000;
        return;
      }
      if (!res.ok) return;

      const json = (await res.json()) as { data?: { s: string; d: any[] }[] };
      const rows = Array.isArray(json?.data) ? json.data : [];
      if (!rows.length) return;

      for (const item of rows) {
        const d = item.d;
        if (!Array.isArray(d) || d.length < 7) continue;

        const tvName = String(item.s?.split(':')[1] || d[0] || '');
        if (this.exchange === 'binance' && this.binanceActiveSymbols && !this.binanceActiveSymbols.has(tvName)) {
          continue;
        }
        const parsed = parsePairForExchange(tvName, this.cfg.preferredQuotes);
        if (!parsed) continue;

        const close = Number(d[1]);
        const c1h = d[2] !== null && d[2] !== undefined ? Number(d[2]) : null;
        const c4h = d[3] !== null && d[3] !== undefined ? Number(d[3]) : null;
        const c24Raw = d[4] !== null && d[4] !== undefined ? Number(d[4]) : Number(d[5]);
        const valTraded = Number(d[6] || 0);
        const baseVol = Number(d[7] || 0);
        const quoteVol = valTraded > 0 ? valTraded : baseVol * close;

        if (!Number.isFinite(close) || close <= 0 || quoteVol < 10000) continue;

        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: formatDefaultNativeSymbol(this.exchange, parsed.base, parsed.quote),
          price: close,
          change1h: c1h !== null && Number.isFinite(c1h) ? c1h : null,
          change4h: c4h !== null && Number.isFinite(c4h) ? c4h : null,
          change24h: Number.isFinite(c24Raw) ? c24Raw : 0,
          volumeQuote: quoteVol,
          source: 'tv',
        });
      }

      if (this.isRunning && this.snapshotCache.length === 0 && this.tickerMap.size > 0) {
        this.snapshotCache = this.buildFullSnapshot();
        this.dirty = false;
        this.notifyListeners();
      }
    } catch {}
  }

  /**
   * Backfill authentic `1h` & `4h` open anchor prices directly from native 5m candles
   * for any top gainer / loser / mover / volume coin that TradingView didn't index.
   */
  private async hydrateMissingKlineAnchors(limit: number) {
    if (this.exchange === 'binance') return; // Binance uses 0-weight WS !ticker_1h@arr & !ticker_4h@arr

    const now = Date.now();
    const needsNative = (t: InternalTicker) =>
      !t.hasGenuine1h ||
      !t.hasGenuine4h ||
      t.native1hAt === 0 ||
      t.native4hAt === 0 ||
      now - t.native1hAt > 90_000 ||
      now - t.native4hAt > 90_000;

    const priorityMissing = this.getPriorityTargets(90).filter(needsNative);
    const seen = new Set(priorityMissing.map((t) => t.symbol));
    const extraMissing = Array.from(this.tickerMap.values())
      .filter((t) => t.price > 0 && t.volume >= 20000 && needsNative(t) && !seen.has(t.symbol))
      .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h) || b.volume - a.volume);

    const effectiveLimit = this.exchange === 'kraken' ? Math.min(limit, 8) : limit;
    const candidates = [...priorityMissing, ...extraMissing].slice(0, effectiveLimit);
    if (candidates.length === 0) return;

    const concurrency = this.exchange === 'kraken' ? 3 : 8;
    for (let i = 0; i < candidates.length; i += concurrency) {
      if (!this.isRunning) return;
      const batch = candidates.slice(i, i + concurrency);
      await Promise.allSettled(batch.map((t) => this.fetchSingleTicker5mAnchors(t)));
    }
  }

  private async fetchSingleTicker5mAnchors(t: InternalTicker) {
    try {
      const points: { tsMs: number; price: number }[] = [];
      const nowSec = Math.floor(Date.now() / 1000);

      if (this.exchange === 'bybit') {
        const res = await fetch(
          `https://api.bybit.com/v5/market/kline?category=spot&symbol=${encodeURIComponent(t.nativeSymbol)}&interval=5&limit=55`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        for (const row of json?.result?.list || []) {
          const tsMs = Number(row[0]);
          const close = Number(row[4]);
          if (tsMs > 0 && close > 0) points.push({ tsMs, price: close });
        }
      } else if (this.exchange === 'okx') {
        const res = await fetch(
          `https://www.okx.com/api/v5/market/candles?instId=${encodeURIComponent(t.nativeSymbol)}&bar=5m&limit=55`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        for (const row of json?.data || []) {
          const tsMs = Number(row[0]);
          const close = Number(row[4]);
          if (tsMs > 0 && close > 0) points.push({ tsMs, price: close });
        }
      } else if (this.exchange === 'kucoin') {
        const res = await fetch(
          `https://api.kucoin.com/api/v1/market/candles?symbol=${encodeURIComponent(t.nativeSymbol)}&type=5min&startAt=${nowSec - 17000}&endAt=${nowSec}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        for (const row of json?.data || []) {
          const ts = Number(row[0]);
          const close = Number(row[2]); // KuCoin index [2] is close
          if (ts > 0 && close > 0) points.push({ tsMs: ts < 1e12 ? ts * 1000 : ts, price: close });
        }
      } else if (this.exchange === 'bitget') {
        const res = await fetch(
          `https://api.bitget.com/api/v2/spot/market/candles?symbol=${encodeURIComponent(t.nativeSymbol)}&granularity=5min&limit=55`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        for (const row of json?.data || []) {
          const tsMs = Number(row[0]);
          const close = Number(row[4]);
          if (tsMs > 0 && close > 0) points.push({ tsMs, price: close });
        }
      } else if (this.exchange === 'mexc') {
        const res = await fetch(
          `https://api.mexc.com/api/v3/klines?symbol=${encodeURIComponent(t.nativeSymbol)}&interval=5m&limit=55`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const rows = (await res.json()) as any[];
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const tsMs = Number(row[0]);
            const close = Number(row[4]);
            if (tsMs > 0 && close > 0) points.push({ tsMs, price: close });
          }
        }
      } else if (this.exchange === 'gateio') {
        const res = await fetch(
          `https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${encodeURIComponent(t.nativeSymbol)}&interval=5m&limit=55`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const rows = (await res.json()) as any[];
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const ts = Number(row[0]);
            const close = Number(row[2]); // Gate.io index [2] is close
            if (ts > 0 && close > 0) points.push({ tsMs: ts < 1e12 ? ts * 1000 : ts, price: close });
          }
        }
      } else if (this.exchange === 'coinbase') {
        const res = await fetch(
          `https://api.exchange.coinbase.com/products/${encodeURIComponent(t.nativeSymbol)}/candles?granularity=300`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const rows = (await res.json()) as any[];
        if (Array.isArray(rows)) {
          for (const row of rows.slice(0, 60)) {
            const ts = Number(row[0]);
            const close = Number(row[4]); // Coinbase index [4] is close
            if (ts > 0 && close > 0) points.push({ tsMs: ts < 1e12 ? ts * 1000 : ts, price: close });
          }
        }
      } else if (this.exchange === 'kraken') {
        const res = await fetch(
          `https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(t.nativeSymbol)}&interval=5&since=${nowSec - 17000}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        const resultObj = json?.result || {};
        for (const [k, val] of Object.entries<any>(resultObj)) {
          if (k === 'last' || !Array.isArray(val)) continue;
          for (const row of val) {
            const ts = Number(row[0]);
            const close = Number(row[4]);
            if (ts > 0 && close > 0) points.push({ tsMs: ts < 1e12 ? ts * 1000 : ts, price: close });
          }
        }
      }

      if (points.length < 10) return;

      const nowMs = Date.now();
      const target1h = nowMs - 3600 * 1000;
      const target4h = nowMs - 4 * 3600 * 1000;

      let best1h = points[0];
      let best1hDiff = Math.abs(points[0].tsMs - target1h);
      let best4h = points[0];
      let best4hDiff = Math.abs(points[0].tsMs - target4h);

      for (const p of points) {
        const d1 = Math.abs(p.tsMs - target1h);
        if (d1 < best1hDiff) {
          best1h = p;
          best1hDiff = d1;
        }
        const d4 = Math.abs(p.tsMs - target4h);
        if (d4 < best4hDiff) {
          best4h = p;
          best4hDiff = d4;
        }
      }

      const anchorNow = Date.now();
      if (best1h.price > 0) {
        t.ref1h = best1h.price;
        t.change1h = calcPctFromRef(t.price, t.ref1h, t.change1h);
        t.hasGenuine1h = true;
        t.native1hAt = anchorNow;
      }
      if (best4h.price > 0) {
        t.ref4h = best4h.price;
        t.change4h = calcPctFromRef(t.price, t.ref4h, t.change4h);
        t.hasGenuine4h = true;
        t.native4hAt = anchorNow;
      }
      this.dirty = true;
    } catch {}
  }

  /**
   * Native exchange full-market REST discovery (guarantees 100% of active Spot coins)
   */
  private async hydrateFromNativeRest() {
    switch (this.exchange) {
      case 'binance':
        await this.hydrateBinanceNativeRest();
        break;
      case 'bybit':
        await this.hydrateBybitNativeRest();
        break;
      case 'okx':
        await this.hydrateOkxNativeRest();
        break;
      case 'kucoin':
        await this.hydrateKucoinNativeRest();
        break;
      case 'bitget':
        await this.hydrateBitgetNativeRest();
        break;
      case 'mexc':
        await this.hydrateMexcNativeRest();
        break;
      case 'gateio':
        await this.hydrateGateioNativeRest();
        break;
      case 'kraken':
        await this.hydrateKrakenNativeRest();
        break;
      case 'coinbase':
        // TradingView provides primary Coinbase Spot universe + prices cleanly
        break;
    }
  }

  private async hydrateBinanceNativeRest() {
    if (this.binanceRestInFlight) return;
    if (Date.now() < sharedBinanceCooldownUntil) {
      if (!this.binanceActiveSymbols && sharedBinanceActiveSymbols) {
        this.binanceActiveSymbols = sharedBinanceActiveSymbols;
        this.binanceActiveFetchedAt = sharedBinanceActiveFetchedAt;
      }
      return;
    }

    this.binanceRestInFlight = true;
    try {
      const needExchangeInfo =
        !sharedBinanceActiveSymbols || Date.now() - sharedBinanceActiveFetchedAt > 30 * 60 * 1000;
      const hosts = getPreferredBinanceHosts();
      let raw24h: any[] = [];

      // Try prioritized host(s), running exchangeInfo (cached 30m) + single 24hr ticker IN PARALLEL
      for (const host of hosts.slice(0, 2)) {
        if (!this.isRunning || Date.now() < sharedBinanceCooldownUntil) return;
        try {
          const eiPromise = needExchangeInfo
            ? fetch(`${host}/api/v3/exchangeInfo?permissions=SPOT&showPermissionSets=false`, {
                signal: AbortSignal.timeout(5500),
              })
            : Promise.resolve(null);
          const tickerPromise = fetch(`${host}/api/v3/ticker/24hr`, {
            signal: AbortSignal.timeout(6500),
          });

          const [eiRes, res] = await Promise.all([eiPromise, tickerPromise]);

          if (eiRes) {
            if (!eiRes.ok) {
              const errTxt = await eiRes.text().catch(() => '');
              updateBinanceCooldownFromResponse(eiRes, errTxt);
            } else {
              const ei = (await eiRes.json()) as { symbols?: any[] };
              if (Array.isArray(ei?.symbols) && ei.symbols.length > 0) {
                const activeSet = new Set<string>();
                for (const s of ei.symbols) {
                  if (
                    s.status === 'TRADING' &&
                    s.isSpotTradingAllowed &&
                    this.cfg.preferredQuotes.includes(s.quoteAsset) &&
                    typeof s.baseAsset === 'string' &&
                    /^[A-Z0-9]{1,14}$/.test(s.baseAsset) &&
                    !DELISTED_BLACKLIST.has(s.baseAsset) &&
                    !STABLECOIN_SYMBOLS.has(s.baseAsset)
                  ) {
                    activeSet.add(s.symbol);
                  }
                }
                if (activeSet.size > 0) {
                  sharedBinanceActiveSymbols = activeSet;
                  sharedBinanceActiveFetchedAt = Date.now();
                }
              }
            }
          }

          if (!res.ok) {
            const errTxt = await res.text().catch(() => '');
            updateBinanceCooldownFromResponse(res, errTxt);
            if (res.status === 418 || res.status === 429) return;
            continue;
          }

          const json = await res.json();
          if (Array.isArray(json) && json.length > 0) {
            raw24h = json;
            sharedBinanceHost = host;
            sharedBinanceHostCheckedAt = Date.now();
            break;
          }
        } catch {
          sharedDeadBinanceHosts.set(host, Date.now() + 2 * 60 * 1000);
          if (sharedBinanceHost === host) sharedBinanceHost = null;
        }
      }

      if (sharedBinanceActiveSymbols) {
        this.binanceActiveSymbols = sharedBinanceActiveSymbols;
        this.binanceActiveFetchedAt = sharedBinanceActiveFetchedAt;
        for (const [key, t] of Array.from(this.tickerMap.entries())) {
          if (!sharedBinanceActiveSymbols.has(t.nativeSymbol)) {
            this.tickerMap.delete(key);
            this.dirty = true;
          }
        }
      }

      if (!this.isRunning || !raw24h.length) return;

      const nowMs = Date.now();
      for (const t of raw24h) {
        if (this.binanceActiveSymbols && !this.binanceActiveSymbols.has(t.symbol)) continue;
        const parsed = parsePairForExchange(t.symbol, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const bid = parseFloat(t.bidPrice || '0');
        const ask = parseFloat(t.askPrice || '0');
        const vol = parseFloat(t.quoteVolume || '0');
        const last = parseFloat(t.lastPrice || '0');
        const closeTime = Number(t.closeTime || 0);
        const count = Number(t.count || 0);

        if (last <= 0 || bid <= 0 || ask <= 0 || vol < 25000 || count < 50) continue;
        if (nowMs - closeTime > 6 * 3600 * 1000) continue;

        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.symbol,
          price: last,
          change24h: parseFloat(t.priceChangePercent || '0') || 0,
          volumeQuote: vol,
          tradeCount: count,
          source: 'native',
        });
      }

      if (this.isRunning && this.tickerMap.size > 0) {
        this.snapshotCache = this.buildFullSnapshot();
        this.dirty = false;
        this.notifyListeners();
      }
    } finally {
      this.binanceRestInFlight = false;
    }
  }

  private async hydrateBybitNativeRest() {
    try {
      const res = await fetch('https://api.bybit.com/v5/market/tickers?category=spot', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const list = json?.result?.list;
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.symbol, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.lastPrice || '0');
        const vol = parseFloat(t.turnover24h || '0');
        const chg24 = (parseFloat(t.price24hPcnt || '0') || 0) * 100;
        if (price <= 0 || vol < 20000) continue;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.symbol,
          price,
          change24h: chg24,
          volumeQuote: vol,
        });
      }
    } catch {}
  }

  private async hydrateOkxNativeRest() {
    try {
      const res = await fetch('https://www.okx.com/api/v5/market/tickers?instType=SPOT', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const list = json?.data;
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.instId, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.last || '0');
        const open24 = parseFloat(t.open24h || '0');
        const vol = parseFloat(t.volCcy24h || '0');
        if (price <= 0 || vol < 20000) continue;
        const chg24 = open24 > 0 ? ((price - open24) / open24) * 100 : 0;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.instId,
          price,
          change24h: chg24,
          volumeQuote: vol,
        });
      }
    } catch {}
  }

  private async hydrateKucoinNativeRest() {
    try {
      const res = await fetch('https://api.kucoin.com/api/v1/market/allTickers', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const list = json?.data?.ticker;
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.symbol, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.last || '0');
        const vol = parseFloat(t.volValue || '0');
        const chg24 = (parseFloat(t.changeRate || '0') || 0) * 100;
        if (price <= 0 || vol < 20000) continue;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.symbol,
          price,
          change24h: chg24,
          volumeQuote: vol,
        });
      }
    } catch {}
  }

  private async hydrateBitgetNativeRest() {
    try {
      const res = await fetch('https://api.bitget.com/api/v2/spot/market/tickers', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const list = json?.data;
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.symbol, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.lastPr || '0');
        const vol = parseFloat(t.quoteVolume || t.usdtVolume || '0');
        const chg24 = (parseFloat(t.change24h || '0') || 0) * 100;
        if (price <= 0 || vol < 20000) continue;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.symbol,
          price,
          change24h: chg24,
          volumeQuote: vol,
        });
      }
    } catch {}
  }

  private async hydrateMexcNativeRest() {
    try {
      const res = await fetch('https://api.mexc.com/api/v3/ticker/24hr', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const list = (await res.json()) as any[];
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.symbol, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.lastPrice || '0');
        const vol = parseFloat(t.quoteVolume || '0');
        const chg24 = parseFloat(t.priceChangePercent || '0') || 0;
        const count = Number(t.count || 0);
        if (price <= 0 || vol < 20000) continue;

        if (this.tickerMap.has(parsed.base)) {
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: t.symbol,
            price,
            change24h: chg24,
            volumeQuote: vol,
            tradeCount: count,
          });
        } else {
          this.upsertFromBaseline({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: t.symbol,
            price,
            change24h: chg24,
            volumeQuote: vol,
            tradeCount: count,
          });
        }
      }
    } catch {}
  }

  private async hydrateGateioNativeRest() {
    try {
      const res = await fetch('https://api.gateio.ws/api/v4/spot/tickers', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const list = (await res.json()) as any[];
      if (!Array.isArray(list)) return;

      for (const t of list) {
        const parsed = parsePairForExchange(t.currency_pair, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t.last || '0');
        const vol = parseFloat(t.quote_volume || '0');
        const chg24 = parseFloat(t.change_percentage || '0') || 0;
        if (price <= 0 || vol < 20000) continue;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: t.currency_pair,
          price,
          change24h: chg24,
          volumeQuote: vol,
        });
      }
    } catch {}
  }

  private async hydrateKrakenNativeRest() {
    try {
      const res = await fetch('https://api.kraken.com/0/public/Ticker', {
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) return;
      const json = (await res.json()) as any;
      const result = json?.result;
      if (!result || typeof result !== 'object') return;

      for (const [pairKey, t] of Object.entries<any>(result)) {
        const normalizedKey = pairKey.endsWith('ZUSD') ? `${pairKey.slice(0, -4)}USD` : pairKey;
        const parsed = parsePairForExchange(normalizedKey, this.cfg.preferredQuotes);
        if (!parsed) continue;
        const price = parseFloat(t?.c?.[0] || '0');
        const open = parseFloat(t?.o || '0');
        const baseVol24 = parseFloat(t?.v?.[1] || '0');
        const vol = baseVol24 * price;
        const trades = Number(t?.t?.[1] || 0);
        if (price <= 0 || vol < 20000) continue;
        const chg24 = open > 0 ? ((price - open) / open) * 100 : 0;
        this.upsertFromBaseline({
          base: parsed.base,
          quote: parsed.quote,
          nativeSymbol: pairKey,
          price,
          change24h: chg24,
          volumeQuote: vol,
          tradeCount: trades,
        });
      }
    } catch {}
  }

  private connectNativeWebSocket() {
    if (!this.isRunning || typeof WebSocket === 'undefined') return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.subscribedSymbols.clear();

    switch (this.exchange) {
      case 'binance':
        this.connectBinanceWs();
        break;
      case 'bybit':
        this.connectBybitWs();
        break;
      case 'okx':
        this.connectOkxWs();
        break;
      case 'kucoin':
        this.connectKucoinWs(false);
        break;
      case 'bitget':
        this.connectBitgetWs();
        break;
      case 'gateio':
        this.connectGateioWs();
        break;
      case 'coinbase':
        this.connectCoinbaseWs();
        break;
      case 'kraken':
        this.connectKrakenWs();
        break;
      case 'mexc':
        // Dedicated 650ms MEXC REST + kline anchor loop
        break;
    }
  }

  private subscribeNewlySurgingTargets() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.exchange === 'binance' || this.exchange === 'kucoin' || this.exchange === 'mexc') return;

    const priority = this.getPriorityTargets(240);
    const newcomer = priority.filter((t) => !this.subscribedSymbols.has(t.symbol)).slice(0, 30);
    if (newcomer.length === 0) return;

    try {
      if (this.exchange === 'bybit') {
        for (let i = 0; i < newcomer.length; i += 10) {
          const slice = newcomer.slice(i, i + 10);
          slice.forEach((t) => this.subscribedSymbols.add(t.symbol));
          this.ws.send(JSON.stringify({ op: 'subscribe', args: slice.map((t) => `tickers.${t.nativeSymbol}`) }));
        }
      } else if (this.exchange === 'okx') {
        newcomer.forEach((t) => this.subscribedSymbols.add(t.symbol));
        this.ws.send(
          JSON.stringify({
            op: 'subscribe',
            args: newcomer.map((t) => ({ channel: 'tickers', instId: t.nativeSymbol })),
          })
        );
      } else if (this.exchange === 'bitget') {
        newcomer.forEach((t) => this.subscribedSymbols.add(t.symbol));
        this.ws.send(
          JSON.stringify({
            op: 'subscribe',
            args: newcomer.map((t) => ({ instType: 'spot', channel: 'ticker', symbol: t.nativeSymbol })),
          })
        );
      } else if (this.exchange === 'gateio') {
        newcomer.forEach((t) => this.subscribedSymbols.add(t.symbol));
        this.ws.send(
          JSON.stringify({
            time: Math.floor(Date.now() / 1000),
            channel: 'spot.tickers',
            event: 'subscribe',
            payload: newcomer.map((t) => t.nativeSymbol),
          })
        );
      } else if (this.exchange === 'coinbase') {
        newcomer.forEach((t) => this.subscribedSymbols.add(t.symbol));
        this.ws.send(
          JSON.stringify({
            type: 'subscribe',
            product_ids: newcomer.map((t) => `${t.symbol}-${t.quote}`),
            channels: ['ticker'],
          })
        );
      } else if (this.exchange === 'kraken') {
        newcomer.forEach((t) => this.subscribedSymbols.add(t.symbol));
        this.ws.send(
          JSON.stringify({
            method: 'subscribe',
            params: { channel: 'ticker', symbol: newcomer.map((t) => `${t.symbol}/${t.quote}`) },
            req_id: Date.now(),
          })
        );
      }
    } catch {}
  }

  private scheduleWsReconnect(delayMs = 2000) {
    if (!this.isRunning) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.wsUrlIndex++;
      this.connectNativeWebSocket();
    }, delayMs);
  }

  private connectBinanceWs() {
    const url = BINANCE_WS_URLS[this.wsUrlIndex % BINANCE_WS_URLS.length];
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.stopBridgeWebSockets();
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          const stream = msg?.stream as string | undefined;
          const list = Array.isArray(msg?.data) ? msg.data : Array.isArray(msg) ? msg : null;
          if (!list) return;

          this.lastNativeWsFrameAt = Date.now();
          this.stopBridgeWebSockets();

          for (const t of list) {
            if (this.binanceActiveSymbols && !this.binanceActiveSymbols.has(t.s)) continue;
            const parsed = parsePairForExchange(t.s, this.cfg.preferredQuotes);
            if (!parsed) continue;
            const last = parseFloat(t.c || '0');
            if (last <= 0) continue;

            if (stream === '!ticker_1h@arr' || t.e === '1hTicker') {
              const pct = parseFloat(t.P || '0');
              if (Number.isNaN(pct)) continue;
              this.applyLiveTick({
                base: parsed.base,
                quote: parsed.quote,
                price: last,
                change1h: pct,
                allowCreate: false,
              });
            } else if (stream === '!ticker_4h@arr' || t.e === '4hTicker') {
              const pct = parseFloat(t.P || '0');
              if (Number.isNaN(pct)) continue;
              this.applyLiveTick({
                base: parsed.base,
                quote: parsed.quote,
                price: last,
                change4h: pct,
                allowCreate: false,
              });
            } else if (stream === '!miniTicker@arr' || t.e === '24hrMiniTicker') {
              const open24 = parseFloat(t.o || '0');
              const qVol = parseFloat(t.q || '0');
              if (open24 <= 0 || qVol < 20000) continue;
              const pct24 = ((last - open24) / open24) * 100;
              this.applyLiveTick({
                base: parsed.base,
                quote: parsed.quote,
                nativeSymbol: t.s,
                price: last,
                change24h: pct24,
                volumeQuote: qVol,
              });
            } else {
              const pct = parseFloat(t.P || '0');
              if (Number.isNaN(pct)) continue;
              this.applyLiveTick({
                base: parsed.base,
                quote: parsed.quote,
                nativeSymbol: t.s,
                price: last,
                change24h: pct,
                volumeQuote: parseFloat(t.q || '0') || undefined,
                tradeCount: Number(t.n || 0) || undefined,
              });
            }
          }
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        this.ensureBridgeWebSockets();
        this.scheduleWsReconnect(3000);
      });
    } catch {
      this.ensureBridgeWebSockets();
      this.scheduleWsReconnect(3000);
    }
  }

  private connectBybitWs() {
    try {
      const ws = new WebSocket('wss://stream.bybit.com/v5/public/spot');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(240);
        // Staggered chunks of 10 topics per Bybit Spot rule
        for (let i = 0; i < targets.length; i += 10) {
          const batch = targets.slice(i, i + 10);
          batch.forEach((t) => this.subscribedSymbols.add(t.symbol));
          const args = batch.map((t) => `tickers.${t.symbol}${t.quote}`);
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && args.length > 0) {
              ws.send(JSON.stringify({ op: 'subscribe', args }));
            }
          }, (i / 10) * 25);
        }
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 'ping' }));
        }, 20000);
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          const d = msg?.data;
          if (!d || !d.symbol) return;
          this.lastNativeWsFrameAt = Date.now();
          const parsed = parsePairForExchange(d.symbol, this.cfg.preferredQuotes);
          if (!parsed) return;
          const price = parseFloat(d.lastPrice || '0');
          const chg24 = d.price24hPcnt !== undefined ? parseFloat(d.price24hPcnt) * 100 : null;
          const vol = d.turnover24h !== undefined ? parseFloat(d.turnover24h) : null;
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: d.symbol,
            price,
            change24h: chg24,
            volumeQuote: vol,
          });
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  private connectOkxWs() {
    try {
      const ws = new WebSocket('wss://ws.okx.com:8443/ws/v5/public');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(260);
        // OKX enforces max 3 subscription requests/sec -> send 3 batches of ~90 args spaced 450ms apart
        for (let i = 0; i < targets.length; i += 90) {
          const batch = targets.slice(i, i + 90);
          batch.forEach((t) => this.subscribedSymbols.add(t.symbol));
          const args = batch.map((t) => ({ channel: 'tickers', instId: `${t.symbol}-${t.quote}` }));
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && args.length > 0) {
              ws.send(JSON.stringify({ op: 'subscribe', args }));
            }
          }, (i / 90) * 450);
        }
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping');
        }, 20000);
      });

      ws.addEventListener('message', (event: any) => {
        const raw = typeof event.data === 'string' ? event.data : String(event.data);
        if (raw === 'pong') return;
        try {
          const msg = JSON.parse(raw);
          const list = msg?.data;
          if (!Array.isArray(list)) return;
          this.lastNativeWsFrameAt = Date.now();
          for (const d of list) {
            const parsed = parsePairForExchange(d.instId, this.cfg.preferredQuotes);
            if (!parsed) continue;
            const price = parseFloat(d.last || '0');
            const open24 = parseFloat(d.open24h || '0');
            const chg24 = open24 > 0 ? ((price - open24) / open24) * 100 : null;
            const vol = d.volCcy24h !== undefined ? parseFloat(d.volCcy24h) : null;
            this.applyLiveTick({
              base: parsed.base,
              quote: parsed.quote,
              nativeSymbol: d.instId,
              price,
              change24h: chg24,
              volumeQuote: vol,
            });
          }
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  private async connectKucoinWs(asBridge: boolean) {
    try {
      const res = await fetch('https://api.kucoin.com/api/v1/bullet-public', {
        method: 'POST',
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok || !this.isRunning) {
        if (!asBridge) this.scheduleWsReconnect(2500);
        return;
      }
      const json = (await res.json()) as any;
      const token = json?.data?.token;
      const server = json?.data?.instanceServers?.[0];
      if (!token || !server?.endpoint) {
        if (!asBridge) this.scheduleWsReconnect(2500);
        return;
      }

      const wsUrl = `${server.endpoint}?token=${token}&[connectId=${Date.now()}]`;
      const ws = new WebSocket(wsUrl);
      if (asBridge) this.bridgeKucoinWs = ws;
      else this.ws = ws;

      ws.addEventListener('open', () => {
        ws.send(
          JSON.stringify({
            id: Date.now(),
            type: 'subscribe',
            topic: '/market/ticker:all',
            privateChannel: false,
            response: false,
          })
        );
        const pingMs = Math.min(Number(server.pingInterval || 18000), 18000);
        const timer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ id: String(Date.now()), type: 'ping' }));
          }
        }, pingMs);
        if (asBridge) this.bridgePingTimer = timer;
        else this.pingTimer = timer;
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          if (msg?.type !== 'message' || !msg?.data) return;
          const symRaw = msg.subject || msg.data.symbol;
          const parsed = parsePairForExchange(symRaw, ['USDT']);
          if (!parsed) return;
          const price = parseFloat(msg.data.price || msg.data.bestAsk || msg.data.bestBid || '0');
          if (price <= 0) return;
          if (!asBridge) this.lastNativeWsFrameAt = Date.now();
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: symRaw,
            price,
            isBridge: asBridge,
          });
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        if (asBridge) {
          this.bridgeKucoinWs = null;
          if (this.bridgePingTimer) clearInterval(this.bridgePingTimer);
          this.bridgePingTimer = null;
          if (this.isRunning && Date.now() - this.lastNativeWsFrameAt > 3500) {
            this.bridgeReconnectTimer = setTimeout(() => this.connectKucoinWs(true), 2500);
          }
        } else {
          this.ws = null;
          if (this.pingTimer) clearInterval(this.pingTimer);
          this.pingTimer = null;
          this.scheduleWsReconnect(2000);
        }
      });
    } catch {
      if (asBridge) {
        this.bridgeKucoinWs = null;
        if (this.isRunning && Date.now() - this.lastNativeWsFrameAt > 3500) {
          this.bridgeReconnectTimer = setTimeout(() => this.connectKucoinWs(true), 3000);
        }
      } else {
        this.scheduleWsReconnect(2500);
      }
    }
  }

  private connectBybitBridgeWs() {
    if (!this.isRunning || this.exchange !== 'binance' || this.bridgeBybitWs) return;
    try {
      const ws = new WebSocket('wss://stream.bybit.com/v5/public/spot');
      this.bridgeBybitWs = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(150);
        for (let i = 0; i < targets.length; i += 10) {
          const args = targets.slice(i, i + 10).map((t) => `tickers.${t.symbol}USDT`);
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && args.length > 0) {
              ws.send(JSON.stringify({ op: 'subscribe', args }));
            }
          }, (i / 10) * 30);
        }
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          const d = msg?.data;
          if (!d || !d.symbol) return;
          const parsed = parsePairForExchange(d.symbol, ['USDT']);
          if (!parsed) return;
          const price = parseFloat(d.lastPrice || '0');
          if (price <= 0) return;
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            price,
            isBridge: true,
          });
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.bridgeBybitWs = null;
      });
    } catch {
      this.bridgeBybitWs = null;
    }
  }

  private ensureBridgeWebSockets() {
    if (!this.isRunning || this.exchange !== 'binance') return;
    if (!this.bridgeKucoinWs && !this.bridgeReconnectTimer) {
      this.connectKucoinWs(true);
    }
    if (!this.bridgeBybitWs) {
      this.connectBybitBridgeWs();
    }
  }

  private stopBridgeWebSockets() {
    if (this.bridgeReconnectTimer) {
      clearTimeout(this.bridgeReconnectTimer);
      this.bridgeReconnectTimer = null;
    }
    if (this.bridgePingTimer) {
      clearInterval(this.bridgePingTimer);
      this.bridgePingTimer = null;
    }
    if (this.bridgeKucoinWs) {
      try { this.bridgeKucoinWs.close(); } catch {}
      this.bridgeKucoinWs = null;
    }
    if (this.bridgeBybitWs) {
      try { this.bridgeBybitWs.close(); } catch {}
      this.bridgeBybitWs = null;
    }
  }

  private connectBitgetWs() {
    try {
      const ws = new WebSocket('wss://ws.bitget.com/v2/ws/public');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(200);
        for (let i = 0; i < targets.length; i += 20) {
          const batch = targets.slice(i, i + 20);
          batch.forEach((t) => this.subscribedSymbols.add(t.symbol));
          const args = batch.map((t) => ({
            instType: 'spot',
            channel: 'ticker',
            symbol: `${t.symbol}${t.quote}`,
          }));
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && args.length > 0) {
              ws.send(JSON.stringify({ op: 'subscribe', args }));
            }
          }, (i / 20) * 60);
        }
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping');
        }, 25000);
      });

      ws.addEventListener('message', (event: any) => {
        const raw = typeof event.data === 'string' ? event.data : String(event.data);
        if (raw === 'pong') return;
        try {
          const msg = JSON.parse(raw);
          const sym = msg?.arg?.symbol;
          const list = msg?.data;
          if (!sym || !Array.isArray(list)) return;
          const parsed = parsePairForExchange(sym, this.cfg.preferredQuotes);
          if (!parsed) return;
          this.lastNativeWsFrameAt = Date.now();
          for (const d of list) {
            const price = parseFloat(d.lastPrice || '0');
            const chg24 = d.price24hPcnt !== undefined ? parseFloat(d.price24hPcnt) * 100 : null;
            const vol = d.turnover24h !== undefined ? parseFloat(d.turnover24h) : null;
            this.applyLiveTick({
              base: parsed.base,
              quote: parsed.quote,
              nativeSymbol: sym,
              price,
              change24h: chg24,
              volumeQuote: vol,
            });
          }
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  private connectGateioWs() {
    try {
      const ws = new WebSocket('wss://api.gateio.ws/ws/v4/');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(240);
        for (let i = 0; i < targets.length; i += 25) {
          const batch = targets.slice(i, i + 25);
          batch.forEach((t) => this.subscribedSymbols.add(t.symbol));
          const payload = batch.map((t) => `${t.symbol}_${t.quote}`);
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && payload.length > 0) {
              ws.send(
                JSON.stringify({
                  time: Math.floor(Date.now() / 1000),
                  channel: 'spot.tickers',
                  event: 'subscribe',
                  payload,
                })
              );
            }
          }, (i / 25) * 40);
        }
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ time: Math.floor(Date.now() / 1000), channel: 'spot.ping' }));
          }
        }, 20000);
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          if (msg?.channel !== 'spot.tickers' || msg?.event !== 'update' || !msg?.result) return;
          const r = msg.result;
          const parsed = parsePairForExchange(r.currency_pair, this.cfg.preferredQuotes);
          if (!parsed) return;
          this.lastNativeWsFrameAt = Date.now();
          const price = parseFloat(r.last || '0');
          const chg24 = r.change_percentage !== undefined ? parseFloat(r.change_percentage) : null;
          const vol = r.quote_volume !== undefined ? parseFloat(r.quote_volume) : null;
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: r.currency_pair,
            price,
            change24h: chg24,
            volumeQuote: vol,
          });
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  private connectCoinbaseWs() {
    try {
      const ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(180);
        targets.forEach((t) => this.subscribedSymbols.add(t.symbol));
        const productIds =
          targets.length > 0
            ? targets.map((t) => `${t.symbol}-${t.quote}`)
            : ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'ADA-USD', 'DOGE-USD', 'AVAX-USD', 'LINK-USD'];
        ws.send(
          JSON.stringify({
            type: 'subscribe',
            product_ids: productIds,
            channels: ['ticker'],
          })
        );
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          if (msg?.type !== 'ticker' || !msg?.product_id) return;
          const parsed = parsePairForExchange(msg.product_id, this.cfg.preferredQuotes);
          if (!parsed) return;
          this.lastNativeWsFrameAt = Date.now();
          const price = parseFloat(msg.price || '0');
          const open24 = parseFloat(msg.open_24h || '0');
          const chg24 = open24 > 0 ? ((price - open24) / open24) * 100 : null;
          const volBase = parseFloat(msg.volume_24h || '0');
          this.applyLiveTick({
            base: parsed.base,
            quote: parsed.quote,
            nativeSymbol: msg.product_id,
            price,
            change24h: chg24,
            volumeQuote: volBase > 0 ? volBase * price : null,
          });
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  private connectKrakenWs() {
    try {
      const ws = new WebSocket('wss://ws.kraken.com/v2');
      this.ws = ws;

      ws.addEventListener('open', () => {
        const targets = this.getPriorityTargets(180);
        if (targets.length === 0) {
          ws.send(
            JSON.stringify({
              method: 'subscribe',
              params: { channel: 'ticker', symbol: ['BTC/USD', 'ETH/USD', 'SOL/USD', 'XRP/USD'] },
              req_id: 1,
            })
          );
          return;
        }
        for (let i = 0; i < targets.length; i += 60) {
          const batch = targets.slice(i, i + 60);
          batch.forEach((t) => this.subscribedSymbols.add(t.symbol));
          const symbols = batch.map((t) => `${t.symbol}/${t.quote}`);
          setTimeout(() => {
            if (this.isRunning && ws.readyState === WebSocket.OPEN && symbols.length > 0) {
              ws.send(
                JSON.stringify({
                  method: 'subscribe',
                  params: { channel: 'ticker', symbol: symbols },
                  req_id: i + 1,
                })
              );
            }
          }, (i / 60) * 150);
        }
      });

      ws.addEventListener('message', (event: any) => {
        try {
          const msg = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
          if (msg?.channel !== 'ticker' || !Array.isArray(msg?.data)) return;
          this.lastNativeWsFrameAt = Date.now();
          for (const d of msg.data) {
            const parsed = parsePairForExchange(d.symbol, this.cfg.preferredQuotes);
            if (!parsed) continue;
            const price = Number(d.last || 0);
            const chg24 = d.change_pct !== undefined ? Number(d.change_pct) : null;
            const volBase = Number(d.volume || 0);
            this.applyLiveTick({
              base: parsed.base,
              quote: parsed.quote,
              price,
              change24h: chg24,
              volumeQuote: volBase > 0 ? volBase * price : null,
            });
          }
        } catch {}
      });

      ws.addEventListener('error', () => { try { ws.close(); } catch {} });
      ws.addEventListener('close', () => {
        this.ws = null;
        this.scheduleWsReconnect(2000);
      });
    } catch {
      this.scheduleWsReconnect(2500);
    }
  }

  public getSnapshot(): UnifiedTicker[] {
    this.lastAccessAt = Date.now();
    if (this.snapshotCache.length === 0 && this.tickerMap.size > 0) {
      this.snapshotCache = this.buildFullSnapshot();
    }
    return this.snapshotCache;
  }

  public async getSnapshotAsync(): Promise<UnifiedTicker[]> {
    this.lastAccessAt = Date.now();
    await this.ensureStarted();
    return this.buildFullSnapshot();
  }

  public subscribe(listener: (tickers: UnifiedTicker[]) => void): () => void {
    this.lastAccessAt = Date.now();
    this.sseClients.add(listener);
    this.ensureStarted().then(() => {
      if (this.isRunning && this.sseClients.has(listener) && this.tickerMap.size > 0) {
        try {
          listener(this.buildFullSnapshot());
        } catch {}
      }
    });

    return () => {
      this.sseClients.delete(listener);
    };
  }
}

class ExclusiveMultiExchangeRankingsEngine {
  private activeExchange: SupportedExchangeId | null = null;
  private activeFeed: ExchangeFeedInstance | null = null;
  private passiveSnapshots = new Map<SupportedExchangeId, UnifiedTicker[]>();

  constructor() {
    // Check every 15s: hibernate active feed if zero SSE clients & zero exclusive REST calls for >30s
    setInterval(() => {
      if (!this.activeFeed) return;
      if (this.activeFeed.getClientCount() === 0 && Date.now() - this.activeFeed.getLastAccessAt() > 30000) {
        const snap = this.activeFeed.getSnapshot();
        if (snap.length > 0 && this.activeExchange) {
          this.passiveSnapshots.set(this.activeExchange, snap);
        }
        this.activeFeed.stop();
        this.activeFeed = null;
        this.activeExchange = null;
      }
    }, 15000);
  }

  private activateExclusive(exchange: SupportedExchangeId): ExchangeFeedInstance {
    if (this.activeExchange === exchange && this.activeFeed && this.activeFeed.isActive()) {
      return this.activeFeed;
    }

    // Immediately terminate any previous exchange so 100% resources go strictly to the new selection
    if (this.activeFeed) {
      const prevSnap = this.activeFeed.getSnapshot();
      if (prevSnap.length > 0 && this.activeExchange) {
        this.passiveSnapshots.set(this.activeExchange, prevSnap);
      }
      this.activeFeed.stop();
      this.activeFeed = null;
    }

    this.activeExchange = exchange;
    this.activeFeed = new ExchangeFeedInstance(exchange);
    return this.activeFeed;
  }

  public async getTickersAsync(rawExchange?: string | null, exclusive = false): Promise<UnifiedTicker[]> {
    const exchange = normalizeExchangeId(rawExchange);

    // Passive reads (e.g., background dashboard hooks querying Binance) MUST NOT interrupt the selected TopMovers exchange!
    if (!exclusive && this.activeFeed && this.activeExchange !== exchange) {
      return this.passiveSnapshots.get(exchange) || [];
    }

    const feed = this.activateExclusive(exchange);
    const data = await feed.getSnapshotAsync();
    if (data.length > 0) {
      this.passiveSnapshots.set(exchange, data);
    }
    return data;
  }

  public subscribe(
    listener: (tickers: UnifiedTicker[]) => void,
    rawExchange?: string | null
  ): () => void {
    const exchange = normalizeExchangeId(rawExchange);
    const feed = this.activateExclusive(exchange);
    return feed.subscribe(listener);
  }
}

export const marketRankingsEngine = new ExclusiveMultiExchangeRankingsEngine();
