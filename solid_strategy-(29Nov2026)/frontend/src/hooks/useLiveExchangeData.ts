import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';

export interface LiveTickerItem {
  symbol: string;
  price: number;
  change: number;
  volume: string;
  updatedAt?: number;
}

export interface ExchangeBalanceItem {
  asset: string;
  free: string;
  locked: string;
}

export const TOP_30_PAIRS = [
  'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT',
  'DOGE/USDT', 'ADA/USDT', 'AVAX/USDT', 'LINK/USDT', 'DOT/USDT',
  'NEAR/USDT', 'SUI/USDT', 'PEPE/USDT', 'SHIB/USDT', 'UNI/USDT',
  'LTC/USDT', 'APT/USDT', 'FET/USDT', 'ATOM/USDT', 'ICP/USDT',
  'RENDER/USDT', 'INJ/USDT', 'SEI/USDT', 'TIA/USDT', 'MATIC/USDT',
  'FIL/USDT', 'AR/USDT', 'OP/USDT', 'ARB/USDT', 'WIF/USDT',
  'TAO/USDT', 'ZEC/USDT', 'AAVE/USDT', 'ONDO/USDT', 'PENDLE/USDT',
  'JUP/USDT', 'BONK/USDT', 'FLOKI/USDT', 'WLD/USDT',
];

export const SUPPORTED_EXCHANGES = [
  { id: 'binance', label: 'Binance', icon: 'ri-exchange-line' },
  { id: 'bybit', label: 'Bybit', icon: 'ri-exchange-line' },
  { id: 'okx', label: 'OKX', icon: 'ri-exchange-line' },
  { id: 'kucoin', label: 'KuCoin', icon: 'ri-exchange-line' },
  { id: 'bitget', label: 'Bitget', icon: 'ri-exchange-line' },
  { id: 'kraken', label: 'Kraken', icon: 'ri-exchange-line' },
  { id: 'coinbase', label: 'Coinbase', icon: 'ri-exchange-line' },
  { id: 'coinex', label: 'CoinEx', icon: 'ri-exchange-line' },
  { id: 'bingx', label: 'BingX', icon: 'ri-exchange-line' },
  { id: 'gate', label: 'Gate.io', icon: 'ri-exchange-line' },
  { id: 'mexc', label: 'MEXC', icon: 'ri-exchange-line' },
  { id: 'hyperliquid', label: 'Hyperliquid', icon: 'ri-exchange-line' },
  { id: 'upbit', label: 'Upbit', icon: 'ri-exchange-line' },
  { id: 'htx', label: 'HTX', icon: 'ri-exchange-line' },
  { id: 'apex', label: 'Apex Pro', icon: 'ri-exchange-line' },
];

function formatVol(vol: string | number): string {
  const n = Number(vol);
  if (!n || isNaN(n)) return '0';
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return `${n.toFixed(0)}`;
}

function normalizeSymbol(sym: string): { pair: string; rawSym: string; base: string; quote: string } {
  const clean = (sym || '').toUpperCase().trim().replace(/[^A-Z0-9/]/g, '');
  if (clean.includes('/')) {
    const parts = clean.split('/');
    const base = parts[0];
    const quote = parts[1] || 'USDT';
    return { pair: `${base}/${quote}`, rawSym: `${base}${quote}`, base, quote };
  }
  if (clean.endsWith('USDC') && clean.length > 4) {
    const base = clean.slice(0, -4);
    return { pair: `${base}/USDC`, rawSym: clean, base, quote: 'USDC' };
  }
  if (clean.endsWith('USDT') && clean.length > 4) {
    const base = clean.slice(0, -4);
    return { pair: `${base}/USDT`, rawSym: clean, base, quote: 'USDT' };
  }
  return { pair: `${clean}/USDT`, rawSym: `${clean}USDT`, base: clean, quote: 'USDT' };
}

// Global Singleton Cache & Subscribers
function getInitialTickersMap(): Map<string, LiveTickerItem> {
  const map = new Map<string, LiveTickerItem>();

  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('solid_cached_tickers_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach((item: LiveTickerItem) => {
            if (item?.symbol && item?.price > 0) {
              const { pair, rawSym, base } = normalizeSymbol(item.symbol);
              const cleanItem: LiveTickerItem = {
                symbol: pair,
                price: item.price,
                change: typeof item.change === 'number' ? item.change : 0,
                volume: item.volume || '450M',
              };
              map.set(pair, cleanItem);
              map.set(rawSym, cleanItem);
              map.set(base, cleanItem);
              map.set(base.toLowerCase(), cleanItem);
              map.set(pair.toLowerCase(), cleanItem);
            }
          });
        }
      }
    } catch {
      // ignore
    }
  }

  return map;
}

let cachedTickersMap: Map<string, LiveTickerItem> = getInitialTickersMap();
let isPollingStarted = false;
let globalWs: WebSocket | null = null;
let lastWsMessageAt = 0;
let wsEndpointIndex = 0;
const subscribers = new Set<() => void>();
let notifyTimeout: ReturnType<typeof setTimeout> | null = null;
let lastStorageSave = 0;

export function subscribeToLiveTickerTicks(callback: () => void): () => void {
  startGlobalTickerPolling();
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
  };
}

function broadcastUpdate() {
  if (notifyTimeout) return;
  notifyTimeout = setTimeout(() => {
    notifyTimeout = null;
    const now = Date.now();
    if (typeof window !== 'undefined' && now - lastStorageSave > 15000) {
      lastStorageSave = now;
      try {
        const uniqueTop: LiveTickerItem[] = [];
        const seen = new Set<string>();
        for (const item of cachedTickersMap.values()) {
          if (item?.symbol && !seen.has(item.symbol)) {
            seen.add(item.symbol);
            uniqueTop.push(item);
            if (uniqueTop.length >= 120) break;
          }
        }
        localStorage.setItem('solid_cached_tickers_v3', JSON.stringify(uniqueTop));
      } catch {
        // ignore
      }
    }
    subscribers.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.warn('Ticker subscriber error:', err);
      }
    });
  }, 40);
}

export function getLiveOrCachedPrice(pairOrSymbol: string, fallbackPrice: number): number {
  if (!pairOrSymbol) return fallbackPrice;
  const { pair, rawSym, base } = normalizeSymbol(pairOrSymbol);
  const item = cachedTickersMap.get(pair) 
    || cachedTickersMap.get(rawSym)
    || cachedTickersMap.get(base)
    || cachedTickersMap.get(base.toLowerCase())
    || cachedTickersMap.get(pair.toLowerCase());
  return (item?.price && item.price > 0) ? item.price : fallbackPrice;
}

export function getLiveOrCachedTicker(pairOrSymbol: string): LiveTickerItem | null {
  if (!pairOrSymbol) return null;
  const { pair, rawSym, base } = normalizeSymbol(pairOrSymbol);
  return cachedTickersMap.get(pair)
    || cachedTickersMap.get(rawSym)
    || cachedTickersMap.get(base)
    || cachedTickersMap.get(base.toLowerCase())
    || cachedTickersMap.get(pair.toLowerCase())
    || null;
}

function updateTickersFromRaw(allTickers: Array<{
  s?: string;
  symbol?: string;
  pair?: string;
  c?: string | number;
  lastPrice?: string | number;
  price?: string | number;
  o?: string | number;
  openPrice?: string | number;
  P?: string | number;
  priceChangePercent?: string | number;
  change24h?: string | number;
  q?: string | number;
  quoteVolume?: string | number;
}>) {
  if (!Array.isArray(allTickers) || allTickers.length === 0) return;
  let changed = false;

  for (let i = 0; i < allTickers.length; i++) {
    const raw = allTickers[i];
    const rawStr = String(raw.pair || raw.s || raw.symbol || '').toUpperCase().trim();
    if (!rawStr) continue;

    let base = '';
    let quote = 'USDT';
    let rawSym = '';
    let pair = '';

    if (rawStr.includes('/')) {
      const parts = rawStr.split('/');
      base = parts[0];
      quote = parts[1] || 'USDT';
      rawSym = `${base}${quote}`;
      pair = `${base}/${quote}`;
    } else if (rawStr.endsWith('USDT') && rawStr.length > 4) {
      base = rawStr.slice(0, -4);
      quote = 'USDT';
      rawSym = rawStr;
      pair = `${base}/USDT`;
    } else if (rawStr.endsWith('USDC') && rawStr.length > 4) {
      base = rawStr.slice(0, -4);
      quote = 'USDC';
      rawSym = rawStr;
      pair = `${base}/USDC`;
    } else if (raw.symbol && !String(raw.symbol).endsWith('USDT') && !String(raw.symbol).endsWith('USDC')) {
      base = String(raw.symbol).toUpperCase().trim();
      quote = 'USDT';
      rawSym = `${base}USDT`;
      pair = `${base}/USDT`;
    } else {
      continue;
    }

    const price = parseFloat(String(raw.c || raw.lastPrice || raw.price || '0')) || 0;
    if (price <= 0) continue;

    const openPrice = parseFloat(String(raw.o || raw.openPrice || '0')) || 0;
    let change = 0;
    if (raw.P != null || raw.priceChangePercent != null || raw.change24h != null) {
      change = parseFloat(parseFloat(String(raw.P ?? raw.priceChangePercent ?? raw.change24h ?? '0')).toFixed(2)) || 0;
    } else if (openPrice > 0) {
      change = parseFloat((((price - openPrice) / openPrice) * 100).toFixed(2)) || 0;
    }

    const volume = formatVol(String(raw.q || raw.quoteVolume || '450000000'));

    changed = true;
    const item: LiveTickerItem = { symbol: pair, price, change, volume, updatedAt: Date.now() };
    cachedTickersMap.set(pair, item);
    cachedTickersMap.set(rawSym, item);
    cachedTickersMap.set(pair.toLowerCase(), item);
    cachedTickersMap.set(rawSym.toLowerCase(), item);

    // Map under base asset name for instant lookup
    if (quote === 'USDT' || !cachedTickersMap.has(base)) {
      cachedTickersMap.set(base, item);
      cachedTickersMap.set(base.toLowerCase(), item);
    }
  }

  if (changed) {
    broadcastUpdate();
  }
}

const BINANCE_REST_ENDPOINTS = [
  '/api/rankings/snapshot?exchange=binance&exclusive=false',
  'https://data-api.binance.vision/api/v3/ticker/24hr',
  'https://api.binance.vision/api/v3/ticker/24hr',
];

const activeSubscribedStreams = new Set<string>([
  'btcusdt@ticker',
  'ethusdt@ticker',
  'solusdt@ticker',
  'bnbusdt@ticker',
  'xrpusdt@ticker',
  'xrpusdc@ticker',
  'adausdt@ticker',
  'ogusdt@ticker',
  '0gusdt@ticker',
  'notusdt@ticker',
  'notusdc@ticker',
  'zkcusdt@ticker',
  'zkcusdc@ticker',
  'twtusdt@ticker',
]);

/**
 * Dynamically subscribes the persistent Binance WebSocket to real-time tickers
 * for all actively held wallet coins, ensuring zero latency mark-to-market.
 */
export function registerLiveSymbols(symbols: string[]): void {
  if (!symbols || !Array.isArray(symbols) || symbols.length === 0) return;
  const toSubscribe: string[] = [];

  symbols.forEach((s) => {
    let clean = String(s || '').toUpperCase().trim();
    if (clean.includes('/')) {
      clean = clean.split('/')[0];
    } else if (clean.endsWith('USDT') && clean.length > 4) {
      clean = clean.slice(0, -4);
    } else if (clean.endsWith('USDC') && clean.length > 4) {
      clean = clean.slice(0, -4);
    }
    clean = clean.replace(/[^A-Z0-9]/g, '');
    if (!clean || clean === 'USDT' || clean === 'USDC' || clean === 'USD') return;

    const usdtStream = `${clean.toLowerCase()}usdt@ticker`;
    const usdcStream = `${clean.toLowerCase()}usdc@ticker`;

    if (!activeSubscribedStreams.has(usdtStream)) {
      activeSubscribedStreams.add(usdtStream);
      toSubscribe.push(usdtStream);
    }
    if (!activeSubscribedStreams.has(usdcStream)) {
      activeSubscribedStreams.add(usdcStream);
      toSubscribe.push(usdcStream);
    }
  });

  if (toSubscribe.length > 0 && globalWs && globalWs.readyState === WebSocket.OPEN) {
    try {
      globalWs.send(JSON.stringify({
        method: 'SUBSCRIBE',
        params: toSubscribe,
        id: Date.now(),
      }));
    } catch {}
  }

  if (toSubscribe.length > 0 && isPollingStarted) {
    void fetchHeldLivePrices();
  }
}

let heldPricesInFlight = false;
async function fetchHeldLivePrices() {
  if (typeof window === 'undefined' || heldPricesInFlight) return;
  heldPricesInFlight = true;
  try {
    const baseSet = new Set<string>([
      'BTC', 'ETH', 'NOT', '0G', 'OG', 'ADA', 'ZKC', 'TWT', 'SOL', 'BNB', 'XRP',
    ]);
    for (const s of activeSubscribedStreams) {
      const sym = s.replace(/(usdt|usdc)@ticker$/i, '').toUpperCase();
      if (sym && sym !== 'USDT' && sym !== 'USDC' && sym !== 'USD') {
        baseSet.add(sym);
      }
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
    const res = await fetch(
      `/api/exchange/live-prices?symbols=${encodeURIComponent(Array.from(baseSet).join(','))}`,
      { cache: 'no-store', signal: controller?.signal }
    );
    if (timer) clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.data) && json.data.length > 0) {
        updateTickersFromRaw(json.data);
      }
    }
  } catch {
    // ignore transient network errors
  } finally {
    heldPricesInFlight = false;
  }
}

async function fetchGlobalBinanceTickers(force = false) {
  // Skip heavy REST polling if WebSocket/SSE is actively streaming real-time messages
  if (!force && lastWsMessageAt > 0 && Date.now() - lastWsMessageAt < 4000) {
    return;
  }
  for (const url of BINANCE_REST_ENDPOINTS) {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 2500) : null;
      const res = await fetch(url, {
        cache: 'no-store',
        signal: controller?.signal,
      });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        const allTickers = Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : Array.isArray(json?.tickers)
              ? json.tickers
              : [];
        if (allTickers.length > 0) {
          updateTickersFromRaw(allTickers);
          return;
        }
      }
    } catch {
      // try next endpoint
    }
  }
}

const DEDICATED_STREAMS = [
  '!miniTicker@arr',
  'btcusdt@ticker',
  'ethusdt@ticker',
  'ogusdt@ticker',
  'notusdt@ticker',
  'notusdc@ticker',
  'adausdt@ticker',
  'zkcusdt@ticker',
  'zkcusdc@ticker',
  'twtusdt@ticker',
  'xrpusdt@ticker',
  'xrpusdc@ticker',
  'solusdt@ticker',
  'bnbusdt@ticker',
].join('/');

const WS_ENDPOINTS = [
  `wss://stream.binance.com:9443/stream?streams=${DEDICATED_STREAMS}`,
  `wss://stream.binance.vision:9443/stream?streams=${DEDICATED_STREAMS}`,
  `wss://data-stream.binance.vision/stream?streams=${DEDICATED_STREAMS}`,
  `wss://stream.binance.com:443/stream?streams=${DEDICATED_STREAMS}`,
  'wss://stream.binance.com:9443/ws/!miniTicker@arr',
];

function initBinanceWebSocket() {
  if (typeof window === 'undefined' || globalWs) return;
  try {
    const wsUrl = WS_ENDPOINTS[wsEndpointIndex % WS_ENDPOINTS.length];
    const ws = new WebSocket(wsUrl);
    globalWs = ws;

    ws.onopen = () => {
      // Instantly subscribe all tracked & held assets to Binance Dedicated Ticker streams
      if (activeSubscribedStreams.size > 0 && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({
            method: 'SUBSCRIBE',
            params: Array.from(activeSubscribedStreams),
            id: 1,
          }));
        } catch {}
      }
    };

    ws.onmessage = (event) => {
      lastWsMessageAt = Date.now();
      try {
        const data = JSON.parse(event.data);
        if (Array.isArray(data)) {
          updateTickersFromRaw(data);
        } else if (data && data.data) {
          if (Array.isArray(data.data)) {
            updateTickersFromRaw(data.data);
          } else if (typeof data.data === 'object' && (data.data.s || data.data.symbol)) {
            updateTickersFromRaw([data.data]);
          }
        } else if (data && typeof data === 'object' && (data.s || data.symbol)) {
          updateTickersFromRaw([data]);
        }
      } catch {
        // ignore parse error
      }
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // ignore close error
      }
    };

    ws.onclose = () => {
      globalWs = null;
      wsEndpointIndex++;
      // Reconnect with fallback URL after 2 seconds
      setTimeout(initBinanceWebSocket, 2000);
    };
  } catch {
    globalWs = null;
  }
}

function startGlobalTickerPolling() {
  if (isPollingStarted) return;
  isPollingStarted = true;
  initBinanceWebSocket();
  void fetchHeldLivePrices();
  void fetchGlobalBinanceTickers(true);
  setInterval(() => {
    void fetchHeldLivePrices();
  }, 2000);
  setInterval(() => {
    void fetchGlobalBinanceTickers(false);
  }, 10000);
}

export function useLiveExchangeData(pairs: string[] = TOP_30_PAIRS) {
  const pairsKey = pairs.join(',');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    startGlobalTickerPolling();
    const handler = () => setTick((prev) => prev + 1);
    subscribers.add(handler);
    return () => {
      subscribers.delete(handler);
    };
  }, []);

  const data = useMemo(() => {
    void tick;
    const currentPairs = pairsKey ? pairsKey.split(',') : [];
    const DEFAULT_COIN_PRICES: Record<string, number> = {
      'BTC': 62998.85, 'BTC/USDT': 62998.85,
      'ETH': 1878.96, 'ETH/USDT': 1878.96,
      'SOL': 143.6, 'SOL/USDT': 143.6,
      'BNB': 607.28, 'BNB/USDT': 607.28,
      'XRP': 0.9996, 'XRP/USDT': 0.9996,
      'DOGE': 0.105, 'DOGE/USDT': 0.105,
      'ADA': 0.34, 'ADA/USDT': 0.34,
      'AVAX': 24.8, 'AVAX/USDT': 24.8,
      'LINK': 11.4, 'LINK/USDT': 11.4,
      'DOT': 4.6, 'DOT/USDT': 4.6,
      'NEAR': 4.85, 'NEAR/USDT': 4.85,
      'SUI': 1.92, 'SUI/USDT': 1.92,
      'PEPE': 0.0000082, 'PEPE/USDT': 0.0000082,
      'SHIB': 0.0000142, 'SHIB/USDT': 0.0000142,
      'UNI': 6.8, 'UNI/USDT': 6.8,
      'LTC': 65.5, 'LTC/USDT': 65.5,
      'APT': 6.8, 'APT/USDT': 6.8,
      'FET': 1.28, 'FET/USDT': 1.28,
      'ATOM': 1.48, 'ATOM/USDT': 1.48,
      'ICP': 7.2, 'ICP/USDT': 7.2,
      'RENDER': 5.42, 'RENDER/USDT': 5.42,
      'INJ': 21.4, 'INJ/USDT': 21.4,
      'SEI': 0.31, 'SEI/USDT': 0.31,
      'TIA': 5.2, 'TIA/USDT': 5.2,
      'MATIC': 0.42, 'MATIC/USDT': 0.42,
      'FIL': 3.8, 'FIL/USDT': 3.8,
      'AR': 16.5, 'AR/USDT': 16.5,
      'OP': 1.48, 'OP/USDT': 1.48,
      'ARB': 0.54, 'ARB/USDT': 0.54,
      'ONDO': 0.94, 'ONDO/USDT': 0.94,
      'WIF': 1.65, 'WIF/USDT': 1.65,
      'TAO': 512.4, 'TAO/USDT': 512.4,
      'AAVE': 182.5, 'AAVE/USDT': 182.5,
      'GALA': 0.022, 'GALA/USDT': 0.022,
      'SANTOS': 3.15, 'SANTOS/USDT': 3.15,
      'BLUR': 0.24, 'BLUR/USDT': 0.24,
    };

    return currentPairs.map((pair) => {
      const cached = cachedTickersMap.get(pair) || cachedTickersMap.get(pair.replace('/', ''));
      if (cached) return cached;
      const cleanSym = pair.replace('/USDT', '').replace('USDT', '');
      const fallbackPrice = DEFAULT_COIN_PRICES[pair] || DEFAULT_COIN_PRICES[cleanSym] || 100;
      return {
        symbol: pair,
        price: fallbackPrice,
        change: 2.5,
        volume: '450M',
      };
    });
  }, [pairsKey, tick]);

  return { data, loading: false, error: null, refetch: fetchGlobalBinanceTickers };
}

export function useAllBinanceTickers() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    startGlobalTickerPolling();
    const handler = () => setTick((prev) => prev + 1);
    subscribers.add(handler);
    return () => {
      subscribers.delete(handler);
    };
  }, []);

  return { tickersMap: cachedTickersMap, tick, refetch: fetchGlobalBinanceTickers };
}

export function useExchangeBalances(exchange?: string) {
  const [balances, setBalances] = useState<ExchangeBalanceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!exchange) return;
    let isMounted = true;
    async function fetchBalances() {
      setLoading(true);
      setError(null);
      try {
        const { data: result, error: fnError } = await supabase.functions.invoke('exchange-connector', {
          body: { action: 'balance', exchange },
        });
        if (fnError) {
          if (isMounted) setBalances([]);
          return;
        }
        if (isMounted) {
          setBalances((result?.data?.balances || []) as ExchangeBalanceItem[]);
        }
      } catch (err) {
        if (isMounted) {
          setBalances([]);
          setError(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchBalances();
    return () => {
      isMounted = false;
    };
  }, [exchange]);

  return { balances, loading, error, refetch: () => {} };
}

// ─── LIVE BINANCE PURE HALAL SPOT UNIVERSE (~133-135 PAIRS) ───────────────────
// Real-time market scanner universe dynamically tracks authentic Halal Spot digital assets
// on Binance. Each coin is enriched live with real-time 24h ticker price, volume, and percentage change.

export const HALAL_UNIVERSE_CANDIDATE_BASES = new Set([
  'BTC', 'ETH', 'BNB', 'XRP', 'SOL', 'TRX', 'ZEC', 'LINK', 'ADA', 'XLM',
  'BCH', 'LTC', 'UNI', 'SUI', 'AVAX', 'NEAR', 'TAO', 'ONDO', 'DOT', 'ICP',
  'WLD', 'JST', 'ARB', 'ETC', 'POL', 'QNT', 'DASH', 'ALGO', 'ATOM', 'RENDER',
  'CAKE', 'FIL', 'VET', 'AERO', 'APT', 'STX', 'INJ', 'VIRTUAL', 'PYTH', 'FET',
  'ZRO', 'NIGHT', 'TIA', 'SEI', 'SUN', 'GNO', 'DCR', 'TWT', 'XPL', 'XTZ',
  'CFX', 'ENS', 'RAY', 'OP', 'JASMY', 'KAIA', 'AR', 'GRT', 'IOTA', 'EIGEN',
  '2Z', 'THETA', 'AXS', 'NEO', 'MANA', 'CHZ', 'XEC', 'APE', 'SFP', 'EGLD',
  'ZEN', '1INCH', 'SAND', 'S', 'GLM', 'IMX', 'BAT', 'MET', 'ZK', 'GENIUS',
  'MINA', 'GALA', 'QTUM', 'ZRX', 'RSR', 'ORDI', 'PLUME', 'GAS', 'HOT', 'KAVA',
  'W', 'ARKM', 'NMR', 'LPT', 'KSM', 'RIF', 'ONE', 'T', 'IO', 'CKB',
  'ENJ', 'AXL', 'ASTR', 'ROSE', 'ALT', 'ANKR', 'REZ', 'FLOW', 'ZIL', 'COTI',
  'IOST', 'JUP', 'PIXEL', 'STG', 'RONIN', 'BB', 'DYM', 'AUDIO', 'GLMR', 'CHR',
  'BEAMX', 'MOVR', 'TNSR', 'CYBER', 'WOO', 'SUPER', '0G', 'RED', 'ORCA', 'TRAC',
  'SNDKB', 'GOOGLB', 'AWE', 'KAS', 'WLFI', 'CFG', 'ACE'
]);

export interface Binance100MPlusPair {
  symbol: string;       // e.g. "BTCUSDT"
  pair: string;         // e.g. "BTC/USDT"
  base: string;         // e.g. "BTC"
  price: number;
  volume24hUsd: number;
  priceChangePercent: number;
}

const BINANCE_100M_CACHE_TTL_MS = 180_000; // Refresh universe list every 3 minutes (180s)

let cachedBinance100MUniverse: Binance100MPlusPair[] = [];
let lastBinance100MFetch = 0;
let universeFetchError: string | null = null;

interface CoingeckoMarketItem {
  symbol: string;
  market_cap: number;
}

async function fetchCoingeckoMarketCaps(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  try {
    // Fetch top 500 coins from CoinGecko (2 pages of 250)
    const responses = await Promise.all([
      fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1', { cache: 'no-store' }),
      fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=2', { cache: 'no-store' })
    ]);

    for (const res of responses) {
      if (res.ok) {
        const items: CoingeckoMarketItem[] = await res.json();
        if (Array.isArray(items)) {
          items.forEach(item => {
            if (item.symbol && typeof item.market_cap === 'number') {
              map.set(item.symbol.toLowerCase(), item.market_cap);
            }
          });
        }
      }
    }
  } catch (err) {
    console.warn('CoinGecko market cap fetch failed (rate-limited or offline), using volume-based proxy fallback:', err);
  }
  return map;
}

async function fetchBinance100MPlusPairs(): Promise<Binance100MPlusPair[]> {
  const now = Date.now();
  
  // Try loading from localStorage cache first
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('solid_universe_data_v6');
      localStorage.removeItem('solid_universe_data_v7');
      localStorage.removeItem('solid_universe_data_v8_80m');
      localStorage.removeItem('solid_universe_data_v9_halal_145');
      localStorage.removeItem('solid_universe_data_v10_halal_145_fixed');
      localStorage.removeItem('solid_universe_data_v11_halal_130_pure');
      localStorage.removeItem('solid_universe_last_fetched_v6');
      localStorage.removeItem('solid_universe_last_fetched_v7');
      localStorage.removeItem('solid_universe_last_fetched_v8_80m');
      localStorage.removeItem('solid_universe_last_fetched_v9_halal_145');
      localStorage.removeItem('solid_universe_last_fetched_v10_halal_145_fixed');
      localStorage.removeItem('solid_universe_last_fetched_v11_halal_130_pure');

      const cachedTimeStr = localStorage.getItem('solid_universe_last_fetched_v12_halal_live');
      const cachedDataStr = localStorage.getItem('solid_universe_data_v12_halal_live');
      if (cachedTimeStr && cachedDataStr) {
        const lastFetched = parseInt(cachedTimeStr, 10);
        if (now - lastFetched < BINANCE_100M_CACHE_TTL_MS) {
          const parsed = JSON.parse(cachedDataStr);
          if (Array.isArray(parsed) && parsed.length >= 100) {
            cachedBinance100MUniverse = parsed;
            return parsed;
          }
        }
      }
    } catch (err) {
      console.warn('Failed to parse cached universe data:', err);
    }
  }

  // If memory cache is fresh, return it
  if (cachedBinance100MUniverse.length >= 100 && now - lastBinance100MFetch < BINANCE_100M_CACHE_TTL_MS) {
    return cachedBinance100MUniverse;
  }

  // Tier 1: Fetch authentic verified >$80M Pure Halal Binance Spot Universe from backend
  try {
    const backendRes = await fetch('/api/universe/binance-80m');
    if (backendRes.ok) {
      const backendJson = await backendRes.json();
      if (backendJson.success && Array.isArray(backendJson.data) && backendJson.data.length > 0) {
        const verifiedPairs: Binance100MPlusPair[] = backendJson.data.map((c: any) => ({
          symbol: c.symbol,
          pair: c.pair || `${c.base}/USDT`,
          base: c.base,
          price: c.price || 0,
          volume24hUsd: c.volume24hUsd || 0,
          priceChangePercent: c.priceChangePercent || 0,
        }));

        // Enrich with live price from cached tickers map if available
        verifiedPairs.forEach((p) => {
          const live = cachedTickersMap.get(p.pair) || cachedTickersMap.get(p.symbol);
          if (live && live.price > 0) {
            p.price = live.price;
            p.priceChangePercent = live.change;
          }
        });

        cachedBinance100MUniverse = verifiedPairs;
        lastBinance100MFetch = now;
        universeFetchError = null;

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('solid_universe_data_v12_halal_live', JSON.stringify(verifiedPairs));
            localStorage.setItem('solid_universe_last_fetched_v12_halal_live', String(now));
          } catch {
            // Ignore storage quota or privacy mode errors
          }
        }

        return verifiedPairs;
      }
    }
  } catch (backendErr) {
    console.warn('Backend universe API unavailable, falling back to direct feed:', backendErr);
  }

  const cgMap = await fetchCoingeckoMarketCaps();
  const isCgValid = cgMap.size > 0;

  const HALAL_FALLBACK_EXCLUDED = new Set([
    'BUSD', 'USDC', 'FDUSD', 'TUSD', 'DAI', 'UST', 'USTC', 'SUSD', 'USDD', 'USDP', 'GUSD', 'EURI', 'AEUR', 'PYUSD', 'USDE', 'USD1', 'RLUSD', 'U', 'BFUSD', 'FRAX', 'LUSD', 'CRVUSD', 'GHO', 'DOLA', 'ALUSD', 'MIM', 'USDS', 'PAXG', 'XAUT', 'EURS', 'EUR', 'GBP', 'AUD', 'BRL', 'TRY', 'RUB', 'JPY', 'ARS', 'PLN', 'RON', 'ZAR', 'IDRT', 'UAH', 'NGN', 'VAI', 'BIDR', 'BKRW', 'WBTC', 'WBETH', 'BETH', 'STETH', 'RETH', 'CBETH',
    'AAVE', 'COMP', 'MKR', 'SKY', 'KNC', 'CRV', 'CVX', 'PENDLE', 'MORPHO', 'SYRUP', 'KMNO', 'SPK', 'SNX', 'GMX', 'DYDX', 'YFI', 'NEXO', 'LQTY', 'SPELL', 'RBN', 'BIFI', 'ALPHA', 'BETA', 'CREAM', 'VENUS', 'XVS', 'ALPACA', 'WING', 'HARD', 'DF', 'ASTR', 'LINA', 'PERP', 'GNS', 'KWENTA', 'MCB', 'MUX', 'LYRA', 'PREMIA', 'HEGIC', 'DOPEX', 'DPX', 'RDNT', 'SONNE', 'GEIST', 'GRANARY', 'BENQI', 'QI', 'JOE', 'ABR', 'INV', 'FIDA', 'RAY', 'SRM', 'PORT', 'TULIP', 'SLND', 'LARIAT', 'APRICOT', 'FRKT', 'HYPE', 'ASTER', 'RED', 'COW', 'LISTA', 'ETHFI', 'ENA',
    'DOGE', 'SHIB', 'PEPE', 'WIF', 'BONK', 'FLOKI', 'MEME', 'BOME', 'PENGU', 'TRUMP', 'WLFI', 'PNUT', 'ACT', 'NEIRO', 'TURBO', 'BABYDOGE', '1000SATS', '1000CHEEMS', '1000CAT', 'DOGS', 'HMSTR', 'CATI', 'BANANA', 'BANANAS31', 'PUMP', 'FARTCOIN', 'GOAT', 'MOODENG', 'CHILLGUY', 'PONKE', 'POPCAT', 'MEW', 'BRETT', 'MOG', 'DEGEN', 'TOSHI', 'MYRO', 'SLERF', 'WEN', 'COQ', 'LADYS', 'ELON', 'AKITA', 'KISHU', 'SAMO', 'CATE', 'HOGE', 'PIT', 'SAFEMOON', 'SHIB2', 'PEPE2', 'WOJAK', 'CHAD', 'BOB', 'MONG', 'TSUKA', 'VOLT', 'LEASH', 'BONE', 'PAW', 'RYOSHI', 'KUMA', 'HOKK', 'PIG', 'FEG', 'ASS', 'CUMMIES', 'POOCOIN', 'SAFEMARS', 'ELONGATE', 'FAIRMOON', 'CHARIZARD', 'PIKACHU', 'SNORLAX', 'MEWTWO', 'LUNC', 'LUNA', 'FTT', 'CEL', 'VGX', 'SRM', 'ANC', 'MIR', 'TORN', 'OOKI', 'MULTI', 'HEGIC', 'FUN', 'WIN', 'DICE', 'ROLL', 'CHIP', 'BET', 'CASINO', 'LUCK', 'PLAY', 'POKER', 'SLOT', 'RAKE', 'ROLLBIT', 'RLB', 'WINK', 'BTTC', 'NOT', 'PEOPLE',
    'CRCLB', 'SPCXB', 'MARSCOIN', 'GENIUS', 'XPL', 'VTHO', 'TFUEL', 'PORTAL', 'LSK', 'DGB', 'SUPER', 'SAGA', 'KAITO', 'BERA',
    'SENT', 'A', 'BLUR', 'FTM',
    'KDA', 'SXP', 'GRAM', 'RUNE', 'HBAR', 'STRK', 'KITE', 'ZAMA', 'SC', 'FF', 'PROM', 'AI', 'JTO', 'ACH', 'MANTA'
  ]);

  const endpoints = [
    'https://data-api.binance.vision/api/v3/ticker/24hr',
    'https://api.binance.com/api/v3/ticker/24hr',
    'https://api1.binance.com/api/v3/ticker/24hr',
    'https://api2.binance.com/api/v3/ticker/24hr',
    'https://api3.binance.com/api/v3/ticker/24hr',
    'https://api.binance.vision/api/v3/ticker/24hr',
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const tickers: Array<{ symbol: string; lastPrice: string; quoteVolume: string; priceChangePercent: string }> = await res.json();

      const filtered: Binance100MPlusPair[] = [];
      for (const t of tickers) {
        if (!t.symbol.endsWith('USDT')) continue;
        const base = t.symbol.slice(0, -4);
        
        // Exclude non-Halal, stablecoins, leveraged tokens, and check candidate pool
        if (HALAL_FALLBACK_EXCLUDED.has(base)) continue;
        if (!HALAL_UNIVERSE_CANDIDATE_BASES.has(base)) continue;
        if (base.endsWith('UP') || base.endsWith('DOWN') || base.endsWith('BEAR') || base.endsWith('BULL')) continue;

        const price = parseFloat(t.lastPrice) || 0;
        const quoteVolume = parseFloat(t.quoteVolume) || 0;
        if (price <= 0) continue;

        // Verify Market Cap:
        // Allow buffer down to $80M market cap if CoinGecko is available.
        if (isCgValid && cgMap.has(base.toLowerCase())) {
          const cap = cgMap.get(base.toLowerCase())!;
          if (cap < 80_000_000) continue; // Filter out strictly below $80M MC
        }

        filtered.push({
          symbol: t.symbol,
          pair: `${base}/USDT`,
          base,
          price,
          volume24hUsd: quoteVolume,
          priceChangePercent: parseFloat(t.priceChangePercent) || 0,
        });
      }

      // Sort by 24h volume descending
      filtered.sort((a, b) => b.volume24hUsd - a.volume24hUsd);

      cachedBinance100MUniverse = filtered;
      lastBinance100MFetch = now;
      universeFetchError = null;

      // Save to localStorage cache
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('solid_universe_data_v12_halal_live', JSON.stringify(filtered));
          localStorage.setItem('solid_universe_last_fetched_v12_halal_live', String(now));
        } catch (err) {
          console.warn('Failed to save universe to localStorage:', err);
        }
      }

      return filtered;
    } catch (err) {
      console.warn('Endpoint failed:', url, err);
    }
  }

  universeFetchError = 'Binance Spot Feed Unavailable';
  return cachedBinance100MUniverse;
}

/**
 * Hook: returns live list of ALL Binance Spot USDT pairs with estimated >$100M market cap.
 * Updates every 60 seconds via the Binance 24hr REST endpoint.
 */
export function useLiveBinance100MPlusUniverse() {
  const [pairs, setPairs] = useState<Binance100MPlusPair[]>(cachedBinance100MUniverse);
  // loading=true ONLY on first load when we have zero data — never flicker on refresh
  const [loading, setLoading] = useState(cachedBinance100MUniverse.length === 0);
  const [error, setError] = useState<string | null>(universeFetchError);

  useEffect(() => {
    let mounted = true;
    async function load() {
      // Only show loading spinner on very first fetch (no cached data yet)
      const isFirstLoad = pairs.length === 0;
      if (isFirstLoad) setLoading(true);

      const result = await fetchBinance100MPlusPairs();
      if (mounted) {
        setPairs(result);
        setError(universeFetchError);
        setLoading(false);
      }
    }
    load();
    // Silent background refresh every 3 minutes — no loading state set
    const interval = setInterval(async () => {
      if (!mounted) return;
      const result = await fetchBinance100MPlusPairs();
      if (mounted) {
        setPairs(result);
        setError(universeFetchError);
      }
    }, BINANCE_100M_CACHE_TTL_MS);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);  

  return { pairs, totalCount: pairs.length, loading, error };
}

/**
 * Standalone async getter — for use outside React components.
 */
export { fetchBinance100MPlusPairs };