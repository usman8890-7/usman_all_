import crypto from 'node:crypto';
import {
  binanceHttpsJsonRequest,
  getBinanceLastAuthDiagnostic,
  invalidateBinanceOverviewCache,
  resolveBinanceKeyEndpoint,
  signedBinanceRequest,
} from './binance-spot.service.js';
import {
  cancelMultiExchangeOrder,
  cancelNonBinanceSellOrdersForBase,
  floorQtyToStep,
  getMultiExchangeAssetBalances,
  getMultiExchangeLivePrice,
  getMultiExchangeOpenOrders,
  getMultiExchangeSymbolRules,
  isSupportedSpotExchange,
  normalizeSpotExchange,
  placeMultiExchangeSpotOrder,
} from './multi-exchange.service.js';

export interface SpotSymbolRules {
  pairSymbol: string;
  baseAsset: string;
  quoteAsset: string;
  stepSize: number;
  tickSize: number;
  minQty: number;
  minNotional: number;
}

export interface PlaceRealSpotOrderParams {
  exchange: string;
  isDemo?: boolean;
  apiKey: string;
  secret: string;
  passphrase?: string;
  symbol: string;
  pair?: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  price?: number;
  quantity?: number;
  quoteAmount?: number;
  quoteAsset?: string;
  targetPrice?: number;
  stopLossPrice?: number;
}

export interface PlaceRealSpotOrderResult {
  success: boolean;
  exchange: string;
  isDemo: boolean;
  hostUsed?: string;
  status: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN';
  orderId: string;
  ocoId?: string;
  ocoAttached: boolean;
  ocoWarning?: string;
  symbol: string;
  pair: string;
  exchangeSymbol: string;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT';
  execPrice: number;
  origQty: number;
  executedQty: number;
  netQty: number;
  fillPct: number;
  allocatedQuote: number;
  quoteAsset: string;
  tpPrice?: number;
  slPrice?: number;
  placedAt: number;
  filledAt?: number;
  message: string;
  error?: string;
  code?: number | string;
}

export interface SyncSpotOrderItemInput {
  signalId?: string;
  orderId: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quoteAsset?: string;
  orderType?: 'MARKET' | 'LIMIT';
  status: 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED';
  execPrice: number;
  origQty?: number;
  quantity: number;
  allocatedUsdt: number;
  tpPrice?: number;
  slPrice?: number;
  placedAt?: number;
}

export interface SyncSpotOrderItemResult {
  signalId?: string;
  orderId: string;
  ocoId?: string;
  ocoAttached: boolean;
  ocoWarning?: string;
  symbol: string;
  pair: string;
  status: 'OPEN' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED' | 'CLOSED';
  execPrice: number;
  origQty: number;
  executedQty: number;
  fillPct: number;
  allocatedUsdt: number;
  justFilled?: boolean;
  justCancelled?: boolean;
  justClosedOnExchange?: boolean;
  exitPrice?: number;
  exitReason?: 'TP_HIT' | 'SL_HIT' | 'MANUAL_EXCHANGE_EXIT';
  realizedPnl?: number;
  realizedPnlPct?: number;
}

const symbolRulesCache = new Map<string, { at: number; rules: SpotSymbolRules }>();
const binanceBulkRulesCatalog: Record<'live' | 'demo', { at: number; map: Map<string, SpotSymbolRules> } | null> = {
  live: null,
  demo: null,
};
const binanceBulkInflight: Partial<Record<'live' | 'demo', Promise<Map<string, SpotSymbolRules>>>> = {};
const bybitEndpointCache = new Map<string, { host: string; isDemo: boolean; accountType: string; expiresAt: number }>();

const BINANCE_LIVE_HOSTS = [
  'https://api.binance.com',
  'https://data-api.binance.vision',
  'https://api1.binance.com',
  'https://api2.binance.com',
  'https://api3.binance.com',
  'https://api-gcp.binance.com',
];

const BINANCE_DEMO_HOSTS = [
  'https://demo-api.binance.com',
  'https://testnet.binance.vision',
];

function parseBinanceExchangeSymbol(s: any): SpotSymbolRules | null {
  if (!s || s.status !== 'TRADING') return null;
  if (s.isSpotTradingAllowed === false) return null;

  let stepSize = 0.0001;
  let tickSize = 0.0001;
  let minQty = 0.0001;
  let minNotional = 5.0;

  for (const f of s.filters || []) {
    if (f.filterType === 'LOT_SIZE') {
      stepSize = parseFloat(f.stepSize) || stepSize;
      minQty = parseFloat(f.minQty) || minQty;
    }
    if (f.filterType === 'PRICE_FILTER') {
      tickSize = parseFloat(f.tickSize) || tickSize;
    }
    if (f.filterType === 'NOTIONAL' || f.filterType === 'MIN_NOTIONAL') {
      minNotional = parseFloat(f.minNotional) || minNotional;
    }
  }

  return {
    pairSymbol: s.symbol,
    baseAsset: s.baseAsset,
    quoteAsset: s.quoteAsset,
    stepSize,
    tickSize,
    minQty,
    minNotional,
  };
}

async function getBinanceBulkRulesMap(mode: 'live' | 'demo'): Promise<Map<string, SpotSymbolRules>> {
  const existing = binanceBulkRulesCatalog[mode];
  if (existing && Date.now() - existing.at < 15 * 60_000 && existing.map.size > 0) {
    return existing.map;
  }
  const inflight = binanceBulkInflight[mode];
  if (inflight) return inflight;

  const hosts = mode === 'demo' ? BINANCE_DEMO_HOSTS : BINANCE_LIVE_HOSTS;
  const loader = (async () => {
    try {
      const map = await Promise.any(
        hosts.map(async (host) => {
          const res = await binanceHttpsJsonRequest(`${host}/api/v3/exchangeInfo?permissions=SPOT`, {
            timeoutMs: 14_000,
          });
          const finalRes = res.ok
            ? res
            : await binanceHttpsJsonRequest(`${host}/api/v3/exchangeInfo`, { timeoutMs: 14_000 });
          if (!finalRes.ok) throw new Error(`HTTP ${finalRes.status}`);
          const data = finalRes.data as any;
          const outMap = new Map<string, SpotSymbolRules>();
          for (const sym of data?.symbols || []) {
            const parsed = parseBinanceExchangeSymbol(sym);
            if (parsed) outMap.set(parsed.pairSymbol, parsed);
          }
          if (outMap.size === 0) throw new Error('Empty exchangeInfo');
          return outMap;
        })
      );
      binanceBulkRulesCatalog[mode] = { at: Date.now(), map };
      return map;
    } catch {
      return existing?.map || new Map<string, SpotSymbolRules>();
    } finally {
      delete binanceBulkInflight[mode];
    }
  })();

  binanceBulkInflight[mode] = loader;
  return loader;
}

export function floorByStep(value: number, step: number): { num: number; str: string } {
  if (!Number.isFinite(value) || value <= 0) return { num: 0, str: '0' };
  if (!(step > 0)) {
    const clean = value.toFixed(6).replace(/\.?0+$/, '');
    return { num: parseFloat(clean) || 0, str: clean || '0' };
  }
  if (step >= 1) {
    const units = Math.floor(value / step + 1e-9) * step;
    return { num: units, str: units.toFixed(0) };
  }
  const decimals = Math.max(0, Math.min(8, Math.round(-Math.log10(step))));
  const units = Math.floor(value / step + 1e-9);
  const floored = units * step;
  const str = floored.toFixed(decimals);
  return { num: parseFloat(str), str };
}

export function roundByTick(value: number, tick: number): { num: number; str: string } {
  if (!Number.isFinite(value) || value <= 0) return { num: 0, str: '0' };
  if (!(tick > 0)) {
    const clean = value.toFixed(6).replace(/\.?0+$/, '');
    return { num: parseFloat(clean) || 0, str: clean || '0' };
  }
  if (tick >= 1) {
    const rounded = Math.round(value / tick) * tick;
    return { num: rounded, str: rounded.toFixed(0) };
  }
  const decimals = Math.max(0, Math.min(8, Math.round(-Math.log10(tick))));
  const units = Math.round(value / tick);
  const rounded = units * tick;
  const str = rounded.toFixed(decimals);
  return { num: parseFloat(str), str };
}

export async function getSpotLivePrice(
  baseSymbol: string,
  quoteAsset = 'USDT',
  preferredHost?: string,
  exchange?: string,
  isDemo?: boolean
): Promise<number> {
  const cleanBase = baseSymbol.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const cleanQuote = (quoteAsset || 'USDT').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const normEx = normalizeSpotExchange(exchange);

  if (exchange && normEx !== 'binance' && isSupportedSpotExchange(normEx)) {
    const extPrice = await getMultiExchangeLivePrice(normEx, cleanBase, cleanQuote, Boolean(isDemo));
    if (extPrice > 0) return extPrice;
  }

  const symPair = `${cleanBase}${cleanQuote}`;
  const hosts = [
    ...(preferredHost ? [preferredHost] : []),
    ...(isDemo ? BINANCE_DEMO_HOSTS : []),
    ...BINANCE_LIVE_HOSTS,
  ];
  for (const h of hosts) {
    try {
      const r = await binanceHttpsJsonRequest(`${h}/api/v3/ticker/price?symbol=${symPair}`, {
        timeoutMs: 5000,
      });
      if (r.ok) {
        const d = r.data as { price?: string };
        const p = parseFloat(d?.price || '0');
        if (p > 0) return p;
      }
    } catch {}
  }
  return 0;
}

async function getBinanceSpotSymbolRules(
  baseUrl: string,
  symbolPair: string,
  isDemo?: boolean
): Promise<SpotSymbolRules | null> {
  const mode: 'live' | 'demo' =
    isDemo === true || baseUrl.includes('demo-api') || baseUrl.includes('testnet') ? 'demo' : 'live';
  const cacheKey = `${mode}::${symbolPair}`;
  const cached = symbolRulesCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.rules;

  // 1. O(1) lookup from ALREADY-WARM in-memory bulk catalog (0ms — never block a single close order on an 18MB bulk download!)
  const warmCatalog = binanceBulkRulesCatalog[mode];
  if (warmCatalog && Date.now() - warmCatalog.at < 15 * 60_000) {
    const bulkHit = warmCatalog.map.get(symbolPair);
    if (bulkHit) {
      symbolRulesCache.set(cacheKey, { at: Date.now(), rules: bulkHit });
      return bulkHit;
    }
  }

  // 2. Fast ~300-byte single-symbol lookup directly on matching mode hosts (~0.3s)
  const modeHosts = mode === 'demo' ? [baseUrl, ...BINANCE_DEMO_HOSTS] : [baseUrl, ...BINANCE_LIVE_HOSTS];
  const uniqueHosts = Array.from(new Set(modeHosts.filter(Boolean)));
  let sawNetworkFailure = false;

  try {
    const rules = await Promise.any(
      uniqueHosts.map(async (host) => {
        const res = await binanceHttpsJsonRequest(`${host}/api/v3/exchangeInfo?symbol=${symbolPair}`, {
          timeoutMs: 8000,
        });
        if (!res.ok) {
          if (res.status >= 500 || res.status === 0) sawNetworkFailure = true;
          throw new Error(res.data?.msg || res.errorMessage || `HTTP ${res.status}`);
        }
        const parsed = parseBinanceExchangeSymbol(res.data?.symbols?.[0]);
        if (!parsed) throw new Error('Not trading');
        return parsed;
      })
    );

    symbolRulesCache.set(cacheKey, { at: Date.now(), rules });
    return rules;
  } catch {
    if (sawNetworkFailure) {
      throw new Error(
        `Network timeout reaching Binance ${mode === 'demo' ? 'Demo' : 'Spot'} servers from backend. Ensure backend has live internet access and restart if needed.`
      );
    }
    return null;
  }
}

async function getBinanceAssetBalances(
  baseUrl: string,
  apiKey: string,
  secret: string
): Promise<Map<string, { free: number; locked: number }>> {
  const map = new Map<string, { free: number; locked: number }>();
  const res = await signedBinanceRequest(baseUrl, '/api/v3/account', apiKey, secret, {}, 'GET');
  if (!res.ok) {
    if (res.status === 0) {
      throw new Error('Network timeout fetching account balances from Binance.');
    }
    if (res.data?.msg) {
      throw new Error(`Binance Account Error (${res.data?.code ?? res.status}): ${res.data.msg}`);
    }
    throw new Error(`Binance rejected account balance lookup (HTTP ${res.status}).`);
  }
  if (Array.isArray(res.data?.balances)) {
    for (const b of res.data.balances) {
      const free = parseFloat(b.free || '0') || 0;
      const locked = parseFloat(b.locked || '0') || 0;
      if (free > 0 || locked > 0) {
        map.set(String(b.asset || '').toUpperCase(), { free, locked });
      }
    }
  }
  return map;
}

function parseBinanceFillMetrics(data: any, fallbackPrice: number, baseAsset: string): {
  origQty: number;
  executedQty: number;
  netQty: number;
  cummulativeQuoteQty: number;
  avgFillPrice: number;
} {
  const origQty = parseFloat(data?.origQty || '0') || 0;
  const executedQty = parseFloat(data?.executedQty || '0') || 0;
  const cummulativeQuoteQty = parseFloat(data?.cummulativeQuoteQty || '0') || 0;

  let weightedSum = 0;
  let weightedQty = 0;
  let baseCommission = 0;
  if (Array.isArray(data?.fills)) {
    for (const f of data.fills) {
      const fp = parseFloat(f.price || '0') || 0;
      const fq = parseFloat(f.qty || '0') || 0;
      if (fp > 0 && fq > 0) {
        weightedSum += fp * fq;
        weightedQty += fq;
      }
      if (String(f.commissionAsset || '').toUpperCase() === baseAsset.toUpperCase()) {
        baseCommission += parseFloat(f.commission || '0') || 0;
      }
    }
  }

  let avgFillPrice = fallbackPrice;
  if (cummulativeQuoteQty > 0 && executedQty > 0) {
    avgFillPrice = cummulativeQuoteQty / executedQty;
  } else if (weightedQty > 0) {
    avgFillPrice = weightedSum / weightedQty;
  } else if (parseFloat(data?.price || '0') > 0) {
    avgFillPrice = parseFloat(data.price);
  }

  const netQty = Math.max(0, executedQty - baseCommission);
  return {
    origQty: origQty > 0 ? origQty : executedQty,
    executedQty,
    netQty,
    cummulativeQuoteQty,
    avgFillPrice: +avgFillPrice.toFixed(8),
  };
}

export async function attachBinanceSpotOco(params: {
  baseUrl: string;
  apiKey: string;
  secret: string;
  rules: SpotSymbolRules;
  targetQty: number;
  tpPrice: number;
  slPrice: number;
  referenceMarketPrice?: number;
}): Promise<{ ocoAttached: boolean; ocoId?: string; ocoQty?: number; ocoWarning?: string }> {
  const { baseUrl, apiKey, secret, rules, targetQty, tpPrice, slPrice } = params;
  if (!(tpPrice > 0) || !(slPrice > 0)) {
    return { ocoAttached: false };
  }

  // Query live post-fee free balance so OCO NEVER fails with -2010 Insufficient Balance due to 0.1% spot fee!
  let freeBase = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    const balances = await getBinanceAssetBalances(baseUrl, apiKey, secret);
    freeBase = balances.get(rules.baseAsset.toUpperCase())?.free || 0;
    if (freeBase > 0 || attempt === 1) break;
    await new Promise((r) => setTimeout(r, 250));
  }

  const maxSellable = freeBase > 0 ? Math.min(targetQty > 0 ? targetQty : freeBase, freeBase) : targetQty;
  const { num: ocoQtyNum, str: ocoQtyStr } = floorByStep(maxSellable, rules.stepSize);

  if (ocoQtyNum <= 0 || ocoQtyNum < rules.minQty) {
    return {
      ocoAttached: false,
      ocoWarning: `Available ${rules.baseAsset} (${freeBase}) is below minimum lot size (${rules.minQty}) for TP/SL OCO.`,
    };
  }

  const livePrice =
    (await getSpotLivePrice(rules.baseAsset, rules.quoteAsset, baseUrl)) ||
    params.referenceMarketPrice ||
    0;

  if (livePrice > 0) {
    if (tpPrice <= livePrice) {
      return {
        ocoAttached: false,
        ocoWarning: `TP ($${tpPrice}) must be above current market price ($${livePrice}) to place Spot OCO.`,
      };
    }
    if (slPrice >= livePrice) {
      return {
        ocoAttached: false,
        ocoWarning: `SL ($${slPrice}) must be below current market price ($${livePrice}) to place Spot OCO.`,
      };
    }
  }

  const tpFormatted = roundByTick(tpPrice, rules.tickSize);
  const slFormatted = roundByTick(slPrice, rules.tickSize);
  const slLimitRaw = Math.min(slFormatted.num - rules.tickSize, slPrice * 0.997);
  const slLimitFormatted = roundByTick(Math.max(rules.tickSize, slLimitRaw), rules.tickSize);

  const ocoRes = await signedBinanceRequest(
    baseUrl,
    '/api/v3/order/oco',
    apiKey,
    secret,
    {
      symbol: rules.pairSymbol,
      side: 'SELL',
      quantity: ocoQtyStr,
      price: tpFormatted.str,
      stopPrice: slFormatted.str,
      stopLimitPrice: slLimitFormatted.str,
      stopLimitTimeInForce: 'GTC',
    },
    'POST'
  );

  if (ocoRes.ok && ocoRes.data?.orderListId !== undefined) {
    return {
      ocoAttached: true,
      ocoId: String(ocoRes.data.orderListId),
      ocoQty: ocoQtyNum,
    };
  }

  const errMsg = ocoRes.data?.msg || `HTTP ${ocoRes.status}`;
  return {
    ocoAttached: false,
    ocoWarning: `TP/SL OCO could not be placed automatically (${errMsg}). Position is open; use Manage Position (⚙️) to set TP/SL.`,
  };
}

// ─── BYBIT V5 SIGNED HELPERS ───
async function resolveBybitEndpoint(apiKey: string, secret: string, preferDemo?: boolean) {
  const modeScope = preferDemo === true ? 'demo' : preferDemo === false ? 'live' : 'auto';
  const cacheKey = `${apiKey.slice(0, 12)}_${modeScope}`;
  const cached = bybitEndpointCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const hosts =
    preferDemo === true
      ? [
          { host: 'https://api-demo.bybit.com', isDemo: true },
          { host: 'https://api-testnet.bybit.com', isDemo: true },
        ]
      : preferDemo === false
      ? [{ host: 'https://api.bybit.com', isDemo: false }]
      : [
          { host: 'https://api.bybit.com', isDemo: false },
          { host: 'https://api-demo.bybit.com', isDemo: true },
          { host: 'https://api-testnet.bybit.com', isDemo: true },
        ];

  for (const h of hosts) {
    for (const accType of ['UNIFIED', 'SPOT']) {
      try {
        const ts = Date.now().toString();
        const recv = '10000';
        const query = `accountType=${accType}`;
        const sig = crypto.createHmac('sha256', secret).update(`${ts}${apiKey}${recv}${query}`).digest('hex');
        const res = await fetch(`${h.host}/v5/account/wallet-balance?${query}`, {
          headers: {
            'X-BAPI-API-KEY': apiKey,
            'X-BAPI-SIGN': sig,
            'X-BAPI-TIMESTAMP': ts,
            'X-BAPI-RECV-WINDOW': recv,
          },
          signal: AbortSignal.timeout(4500),
        });
        const data: any = await res.json().catch(() => null);
        if (res.ok && data?.retCode === 0) {
          const resolved = { ...h, accountType: accType, expiresAt: Date.now() + 10 * 60_000 };
          bybitEndpointCache.set(cacheKey, resolved);
          return resolved;
        }
      } catch {}
    }
  }
  return null;
}

async function bybitSignedPost(host: string, path: string, apiKey: string, secret: string, bodyObj: Record<string, any>) {
  const ts = Date.now().toString();
  const recv = '10000';
  const bodyStr = JSON.stringify(bodyObj);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}${apiKey}${recv}${bodyStr}`).digest('hex');
  const res = await fetch(`${host}${path}`, {
    method: 'POST',
    headers: {
      'X-BAPI-API-KEY': apiKey,
      'X-BAPI-SIGN': sig,
      'X-BAPI-TIMESTAMP': ts,
      'X-BAPI-RECV-WINDOW': recv,
      'Content-Type': 'application/json',
    },
    body: bodyStr,
    signal: AbortSignal.timeout(6000),
  });
  const data: any = await res.json().catch(() => null);
  return { ok: res.ok && data?.retCode === 0, status: res.status, data };
}

async function bybitSignedGet(host: string, path: string, apiKey: string, secret: string, queryParams: Record<string, string>) {
  const ts = Date.now().toString();
  const recv = '10000';
  const qs = new URLSearchParams(queryParams).toString();
  const sig = crypto.createHmac('sha256', secret).update(`${ts}${apiKey}${recv}${qs}`).digest('hex');
  const res = await fetch(`${host}${path}?${qs}`, {
    headers: {
      'X-BAPI-API-KEY': apiKey,
      'X-BAPI-SIGN': sig,
      'X-BAPI-TIMESTAMP': ts,
      'X-BAPI-RECV-WINDOW': recv,
    },
    signal: AbortSignal.timeout(5000),
  });
  const data: any = await res.json().catch(() => null);
  return { ok: res.ok && data?.retCode === 0, status: res.status, data };
}

// ─── PLACE REAL SPOT ORDER ACROSS CONNECTED EXCHANGES ───
export async function placeRealSpotOrder(params: PlaceRealSpotOrderParams): Promise<PlaceRealSpotOrderResult> {
  const normEx = normalizeSpotExchange(params.exchange);
  const apiKey = String(params.apiKey || '').trim();
  const secret = String(params.secret || '').trim();
  const passphrase = String(params.passphrase || '').trim();

  const rawSym = String(params.symbol || '').toUpperCase().replace(/\/(USDT|USDC|USD|FDUSD|EUR)$/i, '').replace(/[^A-Z0-9]/g, '');
  const pairQuote =
    params.quoteAsset
      ? String(params.quoteAsset).toUpperCase().replace(/[^A-Z0-9]/g, '')
      : params.pair && params.pair.includes('/')
      ? params.pair.split('/')[1].trim().toUpperCase()
      : normEx === 'coinbase' || normEx === 'kraken'
      ? 'USD'
      : 'USDT';
  const cleanBase = rawSym.endsWith(pairQuote) && rawSym.length > pairQuote.length
    ? rawSym.slice(0, -pairQuote.length)
    : rawSym;

  const side = (params.side || 'BUY').toUpperCase() as 'BUY' | 'SELL';
  const orderType = (params.type || 'LIMIT').toUpperCase() as 'MARKET' | 'LIMIT';

  if (!apiKey || !secret) {
    throw new Error(`No ${normEx.toUpperCase()} API credentials provided. Please link an active API key first.`);
  }
  if (!cleanBase) {
    throw new Error('Valid trading symbol is required.');
  }

  const liveRefPrice = await getSpotLivePrice(cleanBase, pairQuote, undefined, normEx, params.isDemo);
  const requestedLimitPrice = params.price && Number(params.price) > 0 ? Number(params.price) : liveRefPrice;
  const estPrice = orderType === 'LIMIT' ? requestedLimitPrice : liveRefPrice;
  if (!(estPrice > 0)) {
    throw new Error(`Unable to fetch live market price for ${cleanBase}/${pairQuote}.`);
  }

  const allocatedQuote =
    params.quoteAmount && Number(params.quoteAmount) > 0
      ? Number(params.quoteAmount)
      : params.quantity && Number(params.quantity) > 0
      ? Number(params.quantity) * estPrice
      : 0;

  if (!(allocatedQuote > 0)) {
    throw new Error('Order amount must be greater than 0.');
  }

  // =========================================================================
  // 1. BINANCE (LIVE SPOT + DEMO SPOT + SPOT TESTNET)
  // =========================================================================
  if (normEx === 'binance') {
    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, params.isDemo);
    if (!endpoint) {
      const diag = getBinanceLastAuthDiagnostic(apiKey, params.isDemo);
      throw new Error(
        diag
          ? `Binance ${params.isDemo ? 'Demo ' : 'Live '}auth failed — ${diag}`
          : `Binance rejected your ${params.isDemo ? 'Demo ' : 'Live '}API key or secret. Please re-verify your API key in Manage API.`
      );
    }

    const candidateQuotes = Array.from(new Set([pairQuote, 'USDT', 'USDC', 'FDUSD']));
    let activeRules: SpotSymbolRules | null = null;
    for (const q of candidateQuotes) {
      const r = await getBinanceSpotSymbolRules(endpoint.baseUrl, `${cleanBase}${q}`, endpoint.mode === 'demo');
      if (r) {
        activeRules = r;
        break;
      }
    }
    if (!activeRules) {
      throw new Error(`Spot pair ${cleanBase}/${pairQuote} is not available for trading on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'}.`);
    }

    if (allocatedQuote < activeRules.minNotional) {
      throw new Error(
        `Order value ($${allocatedQuote.toFixed(2)}) is below Binance minimum order notional ($${activeRules.minNotional.toFixed(2)}) for ${activeRules.pairSymbol}.`
      );
    }

    // Pre-check available balance on the exact verified endpoint
    const balances = await getBinanceAssetBalances(endpoint.baseUrl, apiKey, secret);
    if (side === 'BUY') {
      const availQuote = balances.get(activeRules.quoteAsset)?.free ?? 0;
      if (availQuote + 0.01 < allocatedQuote) {
        throw new Error(
          `Insufficient free ${activeRules.quoteAsset} on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'}: available ${availQuote.toFixed(2)} ${activeRules.quoteAsset}, requested ${allocatedQuote.toFixed(2)} ${activeRules.quoteAsset}.`
        );
      }
    } else {
      const availBase = balances.get(activeRules.baseAsset)?.free ?? 0;
      const reqBase = params.quantity && params.quantity > 0 ? params.quantity : allocatedQuote / estPrice;
      if (availBase <= 0 || availBase + 1e-8 < reqBase * 0.99) {
        throw new Error(
          `Insufficient free ${activeRules.baseAsset} on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'}: available ${availBase}, requested ${reqBase.toFixed(6)}.`
        );
      }
    }

    const reqParams: Record<string, string | number> = {
      symbol: activeRules.pairSymbol,
      side,
      type: orderType,
      newOrderRespType: 'FULL',
    };

    let submittedQty = 0;
    let submittedPrice = estPrice;

    if (orderType === 'LIMIT') {
      const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / requestedLimitPrice;
      const qtyFmt = floorByStep(rawQty, activeRules.stepSize);
      const priceFmt = roundByTick(requestedLimitPrice, activeRules.tickSize);
      if (qtyFmt.num < activeRules.minQty) {
        throw new Error(`Quantity ${qtyFmt.str} ${activeRules.baseAsset} is below minimum lot size ${activeRules.minQty}.`);
      }
      reqParams.timeInForce = 'GTC';
      reqParams.quantity = qtyFmt.str;
      reqParams.price = priceFmt.str;
      submittedQty = qtyFmt.num;
      submittedPrice = priceFmt.num;
    } else {
      if (side === 'BUY') {
        reqParams.quoteOrderQty = allocatedQuote.toFixed(2);
        submittedQty = +(allocatedQuote / estPrice).toFixed(6);
      } else {
        const rawSellQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
        const sellFmt = floorByStep(rawSellQty, activeRules.stepSize);
        if (sellFmt.num < activeRules.minQty) {
          throw new Error(`Quantity ${sellFmt.str} ${activeRules.baseAsset} is below minimum lot size ${activeRules.minQty}.`);
        }
        reqParams.quantity = sellFmt.str;
        submittedQty = sellFmt.num;
      }
    }

    const orderRes = await signedBinanceRequest(
      endpoint.baseUrl,
      '/api/v3/order',
      apiKey,
      secret,
      reqParams,
      'POST'
    );

    if (!orderRes.ok || !orderRes.data?.orderId) {
      const msg = orderRes.data?.msg || `Order rejected with HTTP ${orderRes.status}`;
      const code = orderRes.data?.code;
      throw new Error(`Binance Error${code ? ` (${code})` : ''}: ${msg}`);
    }

    const data = orderRes.data;
    const rawStatus = String(data.status || 'NEW').toUpperCase();
    const fillMetrics = parseBinanceFillMetrics(data, submittedPrice, activeRules.baseAsset);

    let normalizedStatus: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN' = 'OPEN';
    if (rawStatus === 'FILLED') normalizedStatus = 'FILLED';
    else if (rawStatus === 'PARTIALLY_FILLED') normalizedStatus = 'PARTIALLY_FILLED';
    else if (rawStatus === 'EXPIRED' || rawStatus === 'CANCELED' || rawStatus === 'REJECTED') {
      throw new Error(`Binance ${orderType} order did not fill (status: ${rawStatus}). Please check market liquidity or price.`);
    }

    const finalExecPrice = normalizedStatus === 'OPEN' ? submittedPrice : fillMetrics.avgFillPrice;
    const finalOrigQty = fillMetrics.origQty > 0 ? fillMetrics.origQty : submittedQty;
    const finalExecQty = normalizedStatus === 'FILLED' ? fillMetrics.executedQty : fillMetrics.executedQty;
    const finalNetQty = normalizedStatus === 'FILLED' ? (fillMetrics.netQty > 0 ? fillMetrics.netQty : fillMetrics.executedQty) : fillMetrics.netQty;
    const fillPct = finalOrigQty > 0 ? Math.min(100, +((finalExecQty / finalOrigQty) * 100).toFixed(1)) : (normalizedStatus === 'FILLED' ? 100 : 0);
    const actualQuoteSpent = fillMetrics.cummulativeQuoteQty > 0 ? +fillMetrics.cummulativeQuoteQty.toFixed(2) : allocatedQuote;

    let ocoId: string | undefined;
    let ocoAttached = false;
    let ocoWarning: string | undefined;

    // Attach real TP/SL OCO ONLY if BUY order is genuinely FILLED on the exchange!
    if (
      side === 'BUY' &&
      normalizedStatus === 'FILLED' &&
      params.targetPrice &&
      params.stopLossPrice &&
      Number(params.targetPrice) > 0 &&
      Number(params.stopLossPrice) > 0
    ) {
      const ocoOut = await attachBinanceSpotOco({
        baseUrl: endpoint.baseUrl,
        apiKey,
        secret,
        rules: activeRules,
        targetQty: finalNetQty,
        tpPrice: Number(params.targetPrice),
        slPrice: Number(params.stopLossPrice),
        referenceMarketPrice: finalExecPrice,
      });
      ocoAttached = ocoOut.ocoAttached;
      ocoId = ocoOut.ocoId;
      ocoWarning = ocoOut.ocoWarning;
    }

    const venueName = endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot';
    const placedAt = data.transactTime ? Number(data.transactTime) : Date.now();

    return {
      success: true,
      exchange: 'binance',
      isDemo: endpoint.mode === 'demo',
      hostUsed: endpoint.baseUrl,
      status: normalizedStatus,
      orderId: String(data.orderId),
      ocoId,
      ocoAttached,
      ocoWarning,
      symbol: activeRules.baseAsset,
      pair: `${activeRules.baseAsset}/${activeRules.quoteAsset}`,
      exchangeSymbol: activeRules.pairSymbol,
      side,
      orderType,
      execPrice: +finalExecPrice.toFixed(6),
      origQty: finalOrigQty,
      executedQty: finalExecQty,
      netQty: ocoAttached ? finalNetQty : finalNetQty,
      fillPct,
      allocatedQuote: actualQuoteSpent,
      quoteAsset: activeRules.quoteAsset,
      tpPrice: params.targetPrice ? Number(params.targetPrice) : undefined,
      slPrice: params.stopLossPrice ? Number(params.stopLossPrice) : undefined,
      placedAt,
      filledAt: normalizedStatus === 'FILLED' ? placedAt : undefined,
      message:
        normalizedStatus === 'FILLED'
          ? ocoAttached
            ? `Order #${data.orderId} FILLED on ${venueName} @ $${finalExecPrice.toFixed(4)} (${finalNetQty} ${activeRules.baseAsset}). TP/SL OCO #${ocoId} attached on exchange.`
            : `Order #${data.orderId} FILLED on ${venueName} @ $${finalExecPrice.toFixed(4)}. ${ocoWarning || ''}`.trim()
          : `Limit ${side} Order #${data.orderId} placed on ${venueName} orderbook @ $${submittedPrice} (${fillPct}% filled). TP/SL will auto-attach once filled on exchange.`,
    };
  }

  // =========================================================================
  // 2-9. UNIFIED SPOT ADAPTER (BYBIT, OKX, COINBASE, KRAKEN, KUCOIN, BITGET, GATE, MEXC)
  // =========================================================================
  if (normEx !== 'binance' && isSupportedSpotExchange(normEx)) {
    const desiredQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const out = await placeMultiExchangeSpotOrder({
      exchange: normEx,
      apiKey,
      secret,
      passphrase,
      isDemo: params.isDemo,
      symbol: cleanBase,
      quoteAsset: pairQuote,
      side,
      type: orderType,
      quantity: desiredQty,
      price: orderType === 'LIMIT' ? requestedLimitPrice : estPrice,
    });
    if (!out.success || !out.orderId) {
      throw new Error(out.error || `${normEx.toUpperCase()} Spot order failed.`);
    }
    const execQty = out.executedQty && out.executedQty > 0 ? out.executedQty : desiredQty;
    const execPrice = out.executedPrice && out.executedPrice > 0 ? out.executedPrice : estPrice;
    const normStatus: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN' =
      out.status === 'OPEN' || out.status === 'NEW' || out.status === 'LIVE' ? 'OPEN' : 'FILLED';
    const exSymbol = out.symbol || `${cleanBase}${pairQuote}`;
    const venueLabel = `${normEx.toUpperCase()}${out.mode === 'demo' ? ' Demo' : ''}`;

    return {
      success: true,
      exchange: normEx,
      isDemo: out.mode === 'demo',
      status: normStatus,
      orderId: out.orderId,
      ocoAttached: false,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: exSymbol,
      side,
      orderType,
      execPrice: +execPrice.toFixed(6),
      origQty: execQty,
      executedQty: normStatus === 'OPEN' ? 0 : execQty,
      netQty: normStatus === 'OPEN' ? 0 : execQty,
      fillPct: normStatus === 'OPEN' ? 0 : 100,
      allocatedQuote: +(execQty * execPrice).toFixed(2),
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: normStatus === 'FILLED' ? Date.now() : undefined,
      message:
        normStatus === 'FILLED'
          ? `Order #${out.orderId} FILLED on ${venueLabel} @ $${execPrice.toFixed(4)} (${execQty} ${cleanBase}).`
          : `Limit ${side} Order #${out.orderId} placed on ${venueLabel} orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // Legacy per-exchange path preserved for type fallback (unreachable for all 9 supported exchanges above)
  if (normEx === 'bybit') {
    const ep = await resolveBybitEndpoint(apiKey, secret, params.isDemo);
    if (!ep) {
      throw new Error('Bybit rejected API credentials. Please verify your Bybit API key and Spot trading permission.');
    }
    const exSymbol = `${cleanBase}${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const qtyStr = floorByStep(rawQty, 0.0001).str;
    const bodyObj: Record<string, any> = {
      category: 'spot',
      symbol: exSymbol,
      side: side === 'BUY' ? 'Buy' : 'Sell',
      orderType: orderType === 'LIMIT' ? 'Limit' : 'Market',
      qty: orderType === 'MARKET' && side === 'BUY' ? allocatedQuote.toFixed(2) : qtyStr,
    };
    if (orderType === 'MARKET' && side === 'BUY') {
      bodyObj.marketUnit = 'quoteCoin';
    }
    if (orderType === 'LIMIT') {
      bodyObj.price = roundByTick(requestedLimitPrice, 0.0001).str;
      bodyObj.timeInForce = 'GTC';
    }
    if (side === 'BUY' && params.targetPrice && Number(params.targetPrice) > 0) {
      bodyObj.takeProfit = roundByTick(Number(params.targetPrice), 0.0001).str;
    }
    if (side === 'BUY' && params.stopLossPrice && Number(params.stopLossPrice) > 0) {
      bodyObj.stopLoss = roundByTick(Number(params.stopLossPrice), 0.0001).str;
    }

    const createRes = await bybitSignedPost(ep.host, '/v5/order/create', apiKey, secret, bodyObj);
    if (!createRes.ok || !createRes.data?.result?.orderId) {
      throw new Error(`Bybit Error: ${createRes.data?.retMsg || `HTTP ${createRes.status}`}`);
    }
    const orderId = String(createRes.data.result.orderId);
    await new Promise((r) => setTimeout(r, 350));

    let status: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN' = orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    let avgPx = estPrice;
    let execQty = parseFloat(qtyStr) || rawQty;
    let origQty = execQty;

    const rtRes = await bybitSignedGet(ep.host, '/v5/order/realtime', apiKey, secret, {
      category: 'spot',
      orderId,
    });
    const ordInfo = rtRes.data?.result?.list?.[0];
    if (ordInfo) {
      const st = String(ordInfo.orderStatus || '');
      if (st === 'Filled') status = 'FILLED';
      else if (st === 'PartiallyFilled') status = 'PARTIALLY_FILLED';
      else status = 'OPEN';
      if (parseFloat(ordInfo.avgPrice || '0') > 0) avgPx = parseFloat(ordInfo.avgPrice);
      if (parseFloat(ordInfo.cumExecQty || '0') > 0) execQty = parseFloat(ordInfo.cumExecQty);
      if (parseFloat(ordInfo.qty || '0') > 0) origQty = parseFloat(ordInfo.qty);
    }

    const ocoAttached = Boolean(status === 'FILLED' && (bodyObj.takeProfit || bodyObj.stopLoss));
    const fillPct = origQty > 0 ? Math.min(100, +((execQty / origQty) * 100).toFixed(1)) : (status === 'FILLED' ? 100 : 0);

    return {
      success: true,
      exchange: 'bybit',
      isDemo: ep.isDemo,
      hostUsed: ep.host,
      status,
      orderId,
      ocoAttached,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: exSymbol,
      side,
      orderType,
      execPrice: avgPx,
      origQty,
      executedQty: status === 'OPEN' ? 0 : execQty,
      netQty: status === 'OPEN' ? 0 : execQty,
      fillPct: status === 'OPEN' ? 0 : fillPct,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on Bybit ${ep.isDemo ? 'Demo' : 'Spot'} @ $${avgPx.toFixed(4)}.`
          : `Limit Order #${orderId} placed on Bybit ${ep.isDemo ? 'Demo' : 'Spot'} orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 3. OKX V5 SPOT
  // =========================================================================
  if (normEx === 'okx') {
    if (!passphrase) {
      throw new Error('OKX requires your API Passphrase to execute orders. Please update your OKX connection with passphrase.');
    }
    const instId = `${cleanBase}-${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const bodyObj: Record<string, any> = {
      instId,
      tdMode: 'cash',
      side: side.toLowerCase(),
      ordType: orderType.toLowerCase(),
      sz: orderType === 'MARKET' && side === 'BUY' ? allocatedQuote.toFixed(2) : floorByStep(rawQty, 0.0001).str,
    };
    if (orderType === 'MARKET' && side === 'BUY') {
      bodyObj.tgtCcy = 'quote_ccy';
    }
    if (orderType === 'LIMIT') {
      bodyObj.px = roundByTick(requestedLimitPrice, 0.0001).str;
    }
    if (side === 'BUY' && (params.targetPrice || params.stopLossPrice)) {
      const algo: Record<string, string> = {};
      if (params.targetPrice) {
        algo.tpTriggerPx = roundByTick(Number(params.targetPrice), 0.0001).str;
        algo.tpOrdPx = '-1';
      }
      if (params.stopLossPrice) {
        algo.slTriggerPx = roundByTick(Number(params.stopLossPrice), 0.0001).str;
        algo.slOrdPx = '-1';
      }
      bodyObj.attachAlgoOrds = [algo];
    }

    const ts = new Date().toISOString();
    const bodyStr = JSON.stringify(bodyObj);
    const sig = crypto.createHmac('sha256', secret).update(`${ts}POST/api/v5/trade/order${bodyStr}`).digest('base64');
    const headers: Record<string, string> = {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sig,
      'OK-ACCESS-TIMESTAMP': ts,
      'OK-ACCESS-PASSPHRASE': passphrase,
      'Content-Type': 'application/json',
    };
    if (params.isDemo) headers['x-simulated-trading'] = '1';

    const res = await fetch('https://www.okx.com/api/v5/trade/order', {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    const ord = data?.data?.[0];
    if (!res.ok || data?.code !== '0' || !ord?.ordId) {
      throw new Error(`OKX Error: ${ord?.sMsg || data?.msg || `HTTP ${res.status}`}`);
    }

    const orderId = String(ord.ordId);
    await new Promise((r) => setTimeout(r, 350));
    const qTs = new Date().toISOString();
    const qPath = `/api/v5/trade/order?instId=${instId}&ordId=${orderId}`;
    const qSig = crypto.createHmac('sha256', secret).update(`${qTs}GET${qPath}`).digest('base64');
    const qRes = await fetch(`https://www.okx.com${qPath}`, {
      headers: { ...headers, 'OK-ACCESS-SIGN': qSig, 'OK-ACCESS-TIMESTAMP': qTs },
      signal: AbortSignal.timeout(4500),
    });
    const qData: any = await qRes.json().catch(() => null);
    const detail = qData?.data?.[0];

    let status: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN' = orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    let avgPx = estPrice;
    let execQty = rawQty;
    if (detail) {
      if (detail.state === 'filled') status = 'FILLED';
      else if (detail.state === 'partially_filled') status = 'PARTIALLY_FILLED';
      else status = 'OPEN';
      if (parseFloat(detail.avgPx || '0') > 0) avgPx = parseFloat(detail.avgPx);
      if (parseFloat(detail.accFillSz || '0') > 0) execQty = parseFloat(detail.accFillSz);
    }

    return {
      success: true,
      exchange: 'okx',
      isDemo: Boolean(params.isDemo),
      hostUsed: 'https://www.okx.com',
      status,
      orderId,
      ocoAttached: Boolean(status === 'FILLED' && bodyObj.attachAlgoOrds),
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: instId,
      side,
      orderType,
      execPrice: avgPx,
      origQty: rawQty,
      executedQty: status === 'OPEN' ? 0 : execQty,
      netQty: status === 'OPEN' ? 0 : execQty,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on OKX @ $${avgPx.toFixed(4)}.`
          : `Limit Order #${orderId} placed on OKX orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 4. BITGET V2 SPOT
  // =========================================================================
  if (normEx === 'bitget') {
    if (!passphrase) {
      throw new Error('Bitget requires your API Passphrase to execute orders.');
    }
    const exSymbol = `${cleanBase}${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const bodyObj: Record<string, any> = {
      symbol: exSymbol,
      side: side.toLowerCase(),
      orderType: orderType.toLowerCase(),
      force: 'gtc',
      size: orderType === 'MARKET' && side === 'BUY' ? allocatedQuote.toFixed(2) : floorByStep(rawQty, 0.0001).str,
    };
    if (orderType === 'LIMIT') {
      bodyObj.price = roundByTick(requestedLimitPrice, 0.0001).str;
    }
    if (side === 'BUY' && params.targetPrice) {
      bodyObj.presetTakeProfitPrice = roundByTick(Number(params.targetPrice), 0.0001).str;
    }
    if (side === 'BUY' && params.stopLossPrice) {
      bodyObj.presetStopLossPrice = roundByTick(Number(params.stopLossPrice), 0.0001).str;
    }

    const ts = Date.now().toString();
    const path = '/api/v2/spot/trade/place-order';
    const bodyStr = JSON.stringify(bodyObj);
    const sig = crypto.createHmac('sha256', secret).update(`${ts}POST${path}${bodyStr}`).digest('base64');
    const headers: Record<string, string> = {
      'ACCESS-KEY': apiKey,
      'ACCESS-SIGN': sig,
      'ACCESS-TIMESTAMP': ts,
      'ACCESS-PASSPHRASE': passphrase,
      'Content-Type': 'application/json',
    };
    if (params.isDemo) headers['paptrading'] = '1';

    const res = await fetch(`https://api.bitget.com${path}`, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || data?.code !== '00000' || !data?.data?.orderId) {
      throw new Error(`Bitget Error: ${data?.msg || `HTTP ${res.status}`}`);
    }
    const orderId = String(data.data.orderId);
    const status: 'FILLED' | 'OPEN' = orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    return {
      success: true,
      exchange: 'bitget',
      isDemo: Boolean(params.isDemo),
      hostUsed: 'https://api.bitget.com',
      status,
      orderId,
      ocoAttached: Boolean(status === 'FILLED' && (bodyObj.presetTakeProfitPrice || bodyObj.presetStopLossPrice)),
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: exSymbol,
      side,
      orderType,
      execPrice: estPrice,
      origQty: rawQty,
      executedQty: status === 'FILLED' ? rawQty : 0,
      netQty: status === 'FILLED' ? rawQty : 0,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on Bitget @ $${estPrice.toFixed(4)}.`
          : `Limit Order #${orderId} placed on Bitget orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 5. KUCOIN V1 SPOT
  // =========================================================================
  if (normEx === 'kucoin') {
    if (!passphrase) {
      throw new Error('KuCoin requires your API Passphrase to execute orders.');
    }
    const exSymbol = `${cleanBase}-${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const bodyObj: Record<string, any> = {
      clientOid: `ss_${Date.now()}`,
      side: side.toLowerCase(),
      symbol: exSymbol,
      type: orderType.toLowerCase(),
    };
    if (orderType === 'LIMIT') {
      bodyObj.price = roundByTick(requestedLimitPrice, 0.0001).str;
      bodyObj.size = floorByStep(rawQty, 0.0001).str;
    } else if (side === 'BUY') {
      bodyObj.funds = allocatedQuote.toFixed(2);
    } else {
      bodyObj.size = floorByStep(rawQty, 0.0001).str;
    }

    const ts = Date.now().toString();
    const path = '/api/v1/orders';
    const bodyStr = JSON.stringify(bodyObj);
    const sig = crypto.createHmac('sha256', secret).update(`${ts}POST${path}${bodyStr}`).digest('base64');
    const passSig = crypto.createHmac('sha256', secret).update(passphrase).digest('base64');

    const res = await fetch(`https://api.kucoin.com${path}`, {
      method: 'POST',
      headers: {
        'KC-API-KEY': apiKey,
        'KC-API-SIGN': sig,
        'KC-API-TIMESTAMP': ts,
        'KC-API-PASSPHRASE': passSig,
        'KC-API-KEY-VERSION': '2',
        'Content-Type': 'application/json',
      },
      body: bodyStr,
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || data?.code !== '200000' || !data?.data?.orderId) {
      throw new Error(`KuCoin Error: ${data?.msg || `HTTP ${res.status}`}`);
    }
    const orderId = String(data.data.orderId);
    const status: 'FILLED' | 'OPEN' = orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    return {
      success: true,
      exchange: 'kucoin',
      isDemo: false,
      hostUsed: 'https://api.kucoin.com',
      status,
      orderId,
      ocoAttached: false,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: exSymbol,
      side,
      orderType,
      execPrice: estPrice,
      origQty: rawQty,
      executedQty: status === 'FILLED' ? rawQty : 0,
      netQty: status === 'FILLED' ? rawQty : 0,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on KuCoin @ $${estPrice.toFixed(4)}.`
          : `Limit Order #${orderId} placed on KuCoin orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 6. MEXC V3 SPOT
  // =========================================================================
  if (normEx === 'mexc') {
    const exSymbol = `${cleanBase}${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const ts = Date.now();
    const qsParams = new URLSearchParams({
      symbol: exSymbol,
      side,
      type: orderType,
      timestamp: String(ts),
      recvWindow: '60000',
    });
    if (orderType === 'LIMIT') {
      qsParams.set('quantity', floorByStep(rawQty, 0.0001).str);
      qsParams.set('price', roundByTick(requestedLimitPrice, 0.0001).str);
    } else if (side === 'BUY') {
      qsParams.set('quoteOrderQty', allocatedQuote.toFixed(2));
    } else {
      qsParams.set('quantity', floorByStep(rawQty, 0.0001).str);
    }
    const qs = qsParams.toString();
    const sig = crypto.createHmac('sha256', secret).update(qs).digest('hex');
    const res = await fetch(`https://api.mexc.com/api/v3/order?${qs}&signature=${sig}`, {
      method: 'POST',
      headers: { 'X-MEXC-APIKEY': apiKey, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || !data?.orderId) {
      throw new Error(`MEXC Error: ${data?.msg || `HTTP ${res.status}`}`);
    }
    const orderId = String(data.orderId);
    const status: 'FILLED' | 'OPEN' = orderType === 'MARKET' || data.status === 'FILLED' ? 'FILLED' : 'OPEN';
    return {
      success: true,
      exchange: 'mexc',
      isDemo: false,
      hostUsed: 'https://api.mexc.com',
      status,
      orderId,
      ocoAttached: false,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: exSymbol,
      side,
      orderType,
      execPrice: parseFloat(data.price || '0') || estPrice,
      origQty: rawQty,
      executedQty: status === 'FILLED' ? rawQty : 0,
      netQty: status === 'FILLED' ? rawQty : 0,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on MEXC @ $${estPrice.toFixed(4)}.`
          : `Limit Order #${orderId} placed on MEXC orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 7. GATE.IO V4 SPOT
  // =========================================================================
  if (normEx === 'gate') {
    const currencyPair = `${cleanBase}_${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const bodyObj: Record<string, any> = {
      currency_pair: currencyPair,
      side: side.toLowerCase(),
      type: orderType.toLowerCase(),
      account: 'spot',
    };
    if (orderType === 'LIMIT') {
      bodyObj.amount = floorByStep(rawQty, 0.0001).str;
      bodyObj.price = roundByTick(requestedLimitPrice, 0.0001).str;
      bodyObj.time_in_force = 'gtc';
    } else {
      bodyObj.time_in_force = 'ioc';
      bodyObj.amount = side === 'BUY' ? allocatedQuote.toFixed(2) : floorByStep(rawQty, 0.0001).str;
    }
    const ts = Math.floor(Date.now() / 1000).toString();
    const path = '/api/v4/spot/orders';
    const bodyStr = JSON.stringify(bodyObj);
    const bodyHash = crypto.createHash('sha512').update(bodyStr).digest('hex');
    const signPayload = `POST\n${path}\n\n${bodyHash}\n${ts}`;
    const sig = crypto.createHmac('sha512', secret).update(signPayload).digest('hex');

    const res = await fetch(`https://api.gateio.ws${path}`, {
      method: 'POST',
      headers: {
        KEY: apiKey,
        Timestamp: ts,
        SIGN: sig,
        'Content-Type': 'application/json',
      },
      body: bodyStr,
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || !data?.id) {
      throw new Error(`Gate.io Error: ${data?.message || `HTTP ${res.status}`}`);
    }
    const orderId = String(data.id);
    const status: 'FILLED' | 'OPEN' = data.status === 'closed' || orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    const avgPx = parseFloat(data.fill_price || '0') > 0 && parseFloat(data.filled_amount || '0') > 0
      ? parseFloat(data.fill_price) / parseFloat(data.filled_amount)
      : estPrice;
    return {
      success: true,
      exchange: 'gate',
      isDemo: false,
      hostUsed: 'https://api.gateio.ws',
      status,
      orderId,
      ocoAttached: false,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: currencyPair,
      side,
      orderType,
      execPrice: avgPx,
      origQty: rawQty,
      executedQty: status === 'FILLED' ? rawQty : 0,
      netQty: status === 'FILLED' ? rawQty : 0,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on Gate.io @ $${avgPx.toFixed(4)}.`
          : `Limit Order #${orderId} placed on Gate.io orderbook @ $${requestedLimitPrice}.`,
    };
  }

  // =========================================================================
  // 8. KRAKEN SPOT
  // =========================================================================
  if (normEx === 'kraken') {
    const krakenPair = `${cleanBase}${pairQuote}`;
    const rawQty = params.quantity && params.quantity > 0 ? Number(params.quantity) : allocatedQuote / estPrice;
    const nonce = (Date.now() * 1000).toString();
    const form = new URLSearchParams({
      nonce,
      ordertype: orderType.toLowerCase(),
      type: side.toLowerCase(),
      volume: floorByStep(rawQty, 0.0001).str,
      pair: krakenPair,
    });
    if (orderType === 'LIMIT') {
      form.set('price', roundByTick(requestedLimitPrice, 0.0001).str);
    }
    const postData = form.toString();
    const path = '/0/private/AddOrder';
    const sha256Hash = crypto.createHash('sha256').update(nonce + postData).digest();
    const hmacKey = Buffer.from(secret, 'base64');
    const sig = crypto.createHmac('sha512', hmacKey).update(Buffer.concat([Buffer.from(path), sha256Hash])).digest('base64');

    const res = await fetch(`https://api.kraken.com${path}`, {
      method: 'POST',
      headers: {
        'API-Key': apiKey,
        'API-Sign': sig,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: postData,
      signal: AbortSignal.timeout(6000),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok || (Array.isArray(data?.error) && data.error.length > 0) || !data?.result?.txid?.[0]) {
      throw new Error(`Kraken Error: ${data?.error?.join(', ') || `HTTP ${res.status}`}`);
    }
    const orderId = String(data.result.txid[0]);
    const status: 'FILLED' | 'OPEN' = orderType === 'MARKET' ? 'FILLED' : 'OPEN';
    return {
      success: true,
      exchange: 'kraken',
      isDemo: false,
      hostUsed: 'https://api.kraken.com',
      status,
      orderId,
      ocoAttached: false,
      symbol: cleanBase,
      pair: `${cleanBase}/${pairQuote}`,
      exchangeSymbol: krakenPair,
      side,
      orderType,
      execPrice: estPrice,
      origQty: rawQty,
      executedQty: status === 'FILLED' ? rawQty : 0,
      netQty: status === 'FILLED' ? rawQty : 0,
      fillPct: status === 'FILLED' ? 100 : 0,
      allocatedQuote,
      quoteAsset: pairQuote,
      tpPrice: params.targetPrice,
      slPrice: params.stopLossPrice,
      placedAt: Date.now(),
      filledAt: status === 'FILLED' ? Date.now() : undefined,
      message:
        status === 'FILLED'
          ? `Order #${orderId} FILLED on Kraken @ $${estPrice.toFixed(4)}.`
          : `Limit Order #${orderId} placed on Kraken orderbook @ $${requestedLimitPrice}.`,
    };
  }

  throw new Error(`Real Spot order execution is not yet configured for '${normEx}'.`);
}

// ─── REAL-TIME ORDER & OCO SYNC (POLLS EXCHANGE FOR LIMIT FILLS, CANCELS & TP/SL HITS) ───
export async function syncRealSpotOrdersOnExchange(params: {
  exchange: string;
  isDemo?: boolean;
  apiKey: string;
  secret: string;
  passphrase?: string;
  orders: SyncSpotOrderItemInput[];
}): Promise<SyncSpotOrderItemResult[]> {
  const normEx = normalizeSpotExchange(params.exchange);
  const apiKey = String(params.apiKey || '').trim();
  const secret = String(params.secret || '').trim();
  const passphrase = String(params.passphrase || '').trim();

  if (!apiKey || !secret || !Array.isArray(params.orders) || params.orders.length === 0) {
    return [];
  }

  // 1. BINANCE REAL-TIME ORDER & OCO RECONCILIATION
  if (normEx === 'binance') {
    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, params.isDemo);
    if (!endpoint) return [];

    const balances = await getBinanceAssetBalances(endpoint.baseUrl, apiKey, secret);
    const out: SyncSpotOrderItemResult[] = [];

    for (const item of params.orders) {
      const cleanSym = String(item.symbol || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const quoteAsset =
        item.quoteAsset
          ? String(item.quoteAsset).toUpperCase()
          : item.pair && item.pair.includes('/')
          ? item.pair.split('/')[1].trim().toUpperCase()
          : 'USDT';
      const exSym = `${cleanSym}${quoteAsset}`;
      const pairStr = item.pair || `${cleanSym}/${quoteAsset}`;

      // CASE A: PENDING LIMIT ORDER ('OPEN' or 'PARTIALLY_FILLED') -> CHECK REAL EXCHANGE ORDER STATUS
      if (item.status === 'OPEN' || item.status === 'PARTIALLY_FILLED') {
        const ordRes = await signedBinanceRequest(
          endpoint.baseUrl,
          '/api/v3/order',
          apiKey,
          secret,
          { symbol: exSym, orderId: item.orderId },
          'GET'
        );

        if (!ordRes.ok || !ordRes.data) {
          out.push({
            signalId: item.signalId,
            orderId: item.orderId,
            ocoId: item.ocoId,
            ocoAttached: Boolean(item.ocoId),
            symbol: cleanSym,
            pair: pairStr,
            status: item.status,
            execPrice: item.execPrice,
            origQty: item.origQty || item.quantity,
            executedQty: 0,
            fillPct: 0,
            allocatedUsdt: item.allocatedUsdt,
          });
          continue;
        }

        const d = ordRes.data;
        const binStatus = String(d.status || 'NEW').toUpperCase();
        const metrics = parseBinanceFillMetrics(d, item.execPrice, cleanSym);
        const origQty = metrics.origQty > 0 ? metrics.origQty : item.origQty || item.quantity;

        if (binStatus === 'CANCELED' || binStatus === 'EXPIRED' || binStatus === 'REJECTED') {
          out.push({
            signalId: item.signalId,
            orderId: item.orderId,
            symbol: cleanSym,
            pair: pairStr,
            status: 'CANCELLED',
            execPrice: item.execPrice,
            origQty,
            executedQty: metrics.executedQty,
            fillPct: origQty > 0 ? +((metrics.executedQty / origQty) * 100).toFixed(1) : 0,
            allocatedUsdt: item.allocatedUsdt,
            ocoAttached: false,
            justCancelled: true,
          });
          continue;
        }

        if (binStatus === 'FILLED') {
          // LIMIT ORDER JUST FILLED ON BINANCE! Auto-attach staged TP/SL OCO immediately!
          let ocoId = item.ocoId;
          let ocoAttached = Boolean(item.ocoId);
          let ocoWarning: string | undefined;

          if (!ocoId && item.tpPrice && item.slPrice && item.tpPrice > 0 && item.slPrice > 0) {
            const rules = await getBinanceSpotSymbolRules(endpoint.baseUrl, exSym);
            if (rules) {
              const ocoOut = await attachBinanceSpotOco({
                baseUrl: endpoint.baseUrl,
                apiKey,
                secret,
                rules,
                targetQty: metrics.netQty > 0 ? metrics.netQty : metrics.executedQty,
                tpPrice: item.tpPrice,
                slPrice: item.slPrice,
                referenceMarketPrice: metrics.avgFillPrice,
              });
              ocoAttached = ocoOut.ocoAttached;
              ocoId = ocoOut.ocoId;
              ocoWarning = ocoOut.ocoWarning;
            }
          }

          out.push({
            signalId: item.signalId,
            orderId: item.orderId,
            ocoId,
            ocoAttached,
            ocoWarning,
            symbol: cleanSym,
            pair: pairStr,
            status: 'FILLED',
            execPrice: +metrics.avgFillPrice.toFixed(6),
            origQty,
            executedQty: metrics.netQty > 0 ? metrics.netQty : metrics.executedQty,
            fillPct: 100,
            allocatedUsdt: metrics.cummulativeQuoteQty > 0 ? +metrics.cummulativeQuoteQty.toFixed(2) : item.allocatedUsdt,
            justFilled: true,
          });
          continue;
        }

        // Still NEW or PARTIALLY_FILLED resting on the exchange orderbook
        const partialPct = origQty > 0 ? Math.min(99.9, +((metrics.executedQty / origQty) * 100).toFixed(1)) : 0;
        out.push({
          signalId: item.signalId,
          orderId: item.orderId,
          symbol: cleanSym,
          pair: pairStr,
          status: binStatus === 'PARTIALLY_FILLED' && metrics.executedQty > 0 ? 'PARTIALLY_FILLED' : 'OPEN',
          execPrice: metrics.executedQty > 0 ? +metrics.avgFillPrice.toFixed(6) : item.execPrice,
          origQty,
          executedQty: metrics.executedQty,
          fillPct: partialPct,
          allocatedUsdt: item.allocatedUsdt,
          ocoAttached: false,
        });
        continue;
      }

      // CASE B: ACTIVE FILLED POSITION -> CHECK OCO TP/SL FILL OR EXTERNAL MANUAL EXIT ON BINANCE
      const assetBal = balances.get(cleanSym) || { free: 0, locked: 0 };
      const totalHeld = assetBal.free + assetBal.locked;
      const rules = await getBinanceSpotSymbolRules(endpoint.baseUrl, exSym);
      const minLot = rules?.minQty || 0.0001;

      if (item.ocoId) {
        const ocoRes = await signedBinanceRequest(
          endpoint.baseUrl,
          '/api/v3/orderList',
          apiKey,
          secret,
          { orderListId: item.ocoId },
          'GET'
        );

        if (ocoRes.ok && ocoRes.data) {
          const listOrderStatus = String(ocoRes.data.listOrderStatus || '').toUpperCase();
          if (listOrderStatus === 'ALL_DONE' && Array.isArray(ocoRes.data.orders)) {
            // Check which child order (TP or SL) filled on Binance!
            for (const child of ocoRes.data.orders) {
              const childRes = await signedBinanceRequest(
                endpoint.baseUrl,
                '/api/v3/order',
                apiKey,
                secret,
                { symbol: exSym, orderId: child.orderId },
                'GET'
              );
              if (childRes.ok && String(childRes.data?.status || '').toUpperCase() === 'FILLED') {
                const exitMetrics = parseBinanceFillMetrics(childRes.data, item.execPrice, cleanSym);
                const ordTypeStr = String(childRes.data?.type || '').toUpperCase();
                const exitReason: 'TP_HIT' | 'SL_HIT' = ordTypeStr.includes('STOP') ? 'SL_HIT' : 'TP_HIT';
                const pnlPct = item.execPrice > 0 ? ((exitMetrics.avgFillPrice - item.execPrice) / item.execPrice) * 100 : 0;
                const pnlUsd = (item.allocatedUsdt * pnlPct) / 100;
                out.push({
                  signalId: item.signalId,
                  orderId: item.orderId,
                  ocoId: item.ocoId,
                  ocoAttached: false,
                  symbol: cleanSym,
                  pair: pairStr,
                  status: 'CLOSED',
                  execPrice: item.execPrice,
                  origQty: item.quantity,
                  executedQty: exitMetrics.executedQty,
                  fillPct: 100,
                  allocatedUsdt: item.allocatedUsdt,
                  justClosedOnExchange: true,
                  exitPrice: +exitMetrics.avgFillPrice.toFixed(6),
                  exitReason,
                  realizedPnl: +pnlUsd.toFixed(2),
                  realizedPnlPct: +pnlPct.toFixed(2),
                });
                break;
              }
            }
            if (out[out.length - 1]?.orderId === item.orderId && out[out.length - 1]?.status === 'CLOSED') {
              continue;
            }
          }
        }
      }

      // Check if user manually liquidated the coin directly on Binance UI (>20s after fill)
      const ageMs = item.placedAt ? Date.now() - item.placedAt : 30_000;
      if (ageMs > 20_000 && totalHeld < minLot) {
        const livePx = (await getSpotLivePrice(cleanSym, quoteAsset, endpoint.baseUrl)) || item.execPrice;
        const pnlPct = item.execPrice > 0 ? ((livePx - item.execPrice) / item.execPrice) * 100 : 0;
        const pnlUsd = (item.allocatedUsdt * pnlPct) / 100;
        out.push({
          signalId: item.signalId,
          orderId: item.orderId,
          ocoAttached: false,
          symbol: cleanSym,
          pair: pairStr,
          status: 'CLOSED',
          execPrice: item.execPrice,
          origQty: item.quantity,
          executedQty: item.quantity,
          fillPct: 100,
          allocatedUsdt: item.allocatedUsdt,
          justClosedOnExchange: true,
          exitPrice: livePx,
          exitReason: 'MANUAL_EXCHANGE_EXIT',
          realizedPnl: +pnlUsd.toFixed(2),
          realizedPnlPct: +pnlPct.toFixed(2),
        });
        continue;
      }

      out.push({
        signalId: item.signalId,
        orderId: item.orderId,
        ocoId: item.ocoId,
        ocoAttached: Boolean(item.ocoId && assetBal.locked >= minLot),
        symbol: cleanSym,
        pair: pairStr,
        status: 'FILLED',
        execPrice: item.execPrice,
        origQty: item.quantity,
        executedQty: totalHeld > 0 ? totalHeld : item.quantity,
        fillPct: 100,
        allocatedUsdt: item.allocatedUsdt,
      });
    }

    return out;
  }

  // 2. BYBIT REAL-TIME ORDER SYNC
  if (normEx === 'bybit') {
    const ep = await resolveBybitEndpoint(apiKey, secret, params.isDemo);
    if (!ep) return [];
    const out: SyncSpotOrderItemResult[] = [];
    for (const item of params.orders) {
      const cleanSym = String(item.symbol || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const quoteAsset = item.quoteAsset || 'USDT';
      const pairStr = item.pair || `${cleanSym}/${quoteAsset}`;
      if (item.status === 'OPEN' || item.status === 'PARTIALLY_FILLED') {
        const rt = await bybitSignedGet(ep.host, '/v5/order/realtime', apiKey, secret, {
          category: 'spot',
          orderId: item.orderId,
        });
        let ord = rt.data?.result?.list?.[0];
        if (!ord) {
          const hist = await bybitSignedGet(ep.host, '/v5/order/history', apiKey, secret, {
            category: 'spot',
            orderId: item.orderId,
          });
          ord = hist.data?.result?.list?.[0];
        }
        if (ord) {
          const st = String(ord.orderStatus || '');
          const avgPx = parseFloat(ord.avgPrice || '0') || item.execPrice;
          const execQty = parseFloat(ord.cumExecQty || '0') || 0;
          const origQty = parseFloat(ord.qty || '0') || item.quantity;
          if (st === 'Filled') {
            out.push({
              signalId: item.signalId,
              orderId: item.orderId,
              ocoAttached: Boolean(item.tpPrice || item.slPrice),
              symbol: cleanSym,
              pair: pairStr,
              status: 'FILLED',
              execPrice: avgPx,
              origQty,
              executedQty: execQty,
              fillPct: 100,
              allocatedUsdt: item.allocatedUsdt,
              justFilled: true,
            });
            continue;
          }
          if (st === 'Cancelled' || st === 'Rejected' || st === 'Deactivated') {
            out.push({
              signalId: item.signalId,
              orderId: item.orderId,
              ocoAttached: false,
              symbol: cleanSym,
              pair: pairStr,
              status: 'CANCELLED',
              execPrice: item.execPrice,
              origQty,
              executedQty: execQty,
              fillPct: 0,
              allocatedUsdt: item.allocatedUsdt,
              justCancelled: true,
            });
            continue;
          }
        }
      }
      out.push({
        signalId: item.signalId,
        orderId: item.orderId,
        ocoId: item.ocoId,
        ocoAttached: Boolean(item.ocoId),
        symbol: cleanSym,
        pair: pairStr,
        status: item.status,
        execPrice: item.execPrice,
        origQty: item.origQty || item.quantity,
        executedQty: item.quantity,
        fillPct: item.status === 'FILLED' ? 100 : 0,
        allocatedUsdt: item.allocatedUsdt,
      });
    }
    return out;
  }

  // 3. OKX REAL-TIME ORDER SYNC
  if (normEx === 'okx' && passphrase) {
    const out: SyncSpotOrderItemResult[] = [];
    for (const item of params.orders) {
      const cleanSym = String(item.symbol || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const quoteAsset = item.quoteAsset || 'USDT';
      const instId = `${cleanSym}-${quoteAsset}`;
      const pairStr = item.pair || `${cleanSym}/${quoteAsset}`;
      if (item.status === 'OPEN' || item.status === 'PARTIALLY_FILLED') {
        const qTs = new Date().toISOString();
        const qPath = `/api/v5/trade/order?instId=${instId}&ordId=${item.orderId}`;
        const qSig = crypto.createHmac('sha256', secret).update(`${qTs}GET${qPath}`).digest('base64');
        const headers: Record<string, string> = {
          'OK-ACCESS-KEY': apiKey,
          'OK-ACCESS-SIGN': qSig,
          'OK-ACCESS-TIMESTAMP': qTs,
          'OK-ACCESS-PASSPHRASE': passphrase,
        };
        if (params.isDemo) headers['x-simulated-trading'] = '1';
        const qRes = await fetch(`https://www.okx.com${qPath}`, { headers, signal: AbortSignal.timeout(4500) }).catch(() => null);
        const qData: any = qRes ? await qRes.json().catch(() => null) : null;
        const d = qData?.data?.[0];
        if (d) {
          if (d.state === 'filled') {
            out.push({
              signalId: item.signalId,
              orderId: item.orderId,
              ocoAttached: true,
              symbol: cleanSym,
              pair: pairStr,
              status: 'FILLED',
              execPrice: parseFloat(d.avgPx || '0') || item.execPrice,
              origQty: parseFloat(d.sz || '0') || item.quantity,
              executedQty: parseFloat(d.accFillSz || '0') || item.quantity,
              fillPct: 100,
              allocatedUsdt: item.allocatedUsdt,
              justFilled: true,
            });
            continue;
          }
          if (d.state === 'canceled') {
            out.push({
              signalId: item.signalId,
              orderId: item.orderId,
              ocoAttached: false,
              symbol: cleanSym,
              pair: pairStr,
              status: 'CANCELLED',
              execPrice: item.execPrice,
              origQty: item.quantity,
              executedQty: 0,
              fillPct: 0,
              allocatedUsdt: item.allocatedUsdt,
              justCancelled: true,
            });
            continue;
          }
        }
      }
      out.push({
        signalId: item.signalId,
        orderId: item.orderId,
        ocoId: item.ocoId,
        ocoAttached: Boolean(item.ocoId),
        symbol: cleanSym,
        pair: pairStr,
        status: item.status,
        execPrice: item.execPrice,
        origQty: item.origQty || item.quantity,
        executedQty: item.quantity,
        fillPct: item.status === 'FILLED' ? 100 : 0,
        allocatedUsdt: item.allocatedUsdt,
      });
    }
    return out;
  }

  if (normEx !== 'binance' && isSupportedSpotExchange(normEx)) {
    const openRes = await getMultiExchangeOpenOrders({
      exchange: normEx,
      apiKey,
      secret,
      passphrase,
      isDemo: params.isDemo,
    });
    const openIds = new Set(openRes.ok ? openRes.orders.map((o) => o.orderId) : []);

    return params.orders.map((item) => {
      const stillOpen = openRes.ok ? openIds.has(String(item.orderId)) : item.status === 'OPEN';
      const resolvedStatus =
        item.status === 'OPEN' && openRes.ok && !stillOpen ? ('FILLED' as const) : item.status;
      return {
        signalId: item.signalId,
        orderId: item.orderId,
        ocoId: item.ocoId,
        ocoAttached: Boolean(item.ocoId),
        symbol: String(item.symbol || '').toUpperCase(),
        pair: item.pair || `${String(item.symbol || '').toUpperCase()}/USDT`,
        status: resolvedStatus,
        execPrice: item.execPrice,
        origQty: item.origQty || item.quantity,
        executedQty: resolvedStatus === 'FILLED' ? item.quantity : 0,
        fillPct: resolvedStatus === 'FILLED' ? 100 : 0,
        allocatedUsdt: item.allocatedUsdt,
        justFilled: item.status === 'OPEN' && resolvedStatus === 'FILLED' ? true : undefined,
      };
    });
  }

  return params.orders.map((item) => ({
    signalId: item.signalId,
    orderId: item.orderId,
    ocoId: item.ocoId,
    ocoAttached: Boolean(item.ocoId),
    symbol: String(item.symbol || '').toUpperCase(),
    pair: item.pair || `${String(item.symbol || '').toUpperCase()}/USDT`,
    status: item.status,
    execPrice: item.execPrice,
    origQty: item.origQty || item.quantity,
    executedQty: item.quantity,
    fillPct: item.status === 'FILLED' ? 100 : 0,
    allocatedUsdt: item.allocatedUsdt,
  }));
}

// ─── CANCEL REAL PENDING ORDER ON EXCHANGE ───
export async function cancelRealSpotOrder(params: {
  exchange: string;
  isDemo?: boolean;
  apiKey: string;
  secret: string;
  passphrase?: string;
  orderId: string;
  symbol: string;
  pair?: string;
}): Promise<{
  success: boolean;
  status: 'CANCELLED' | 'ALREADY_FILLED';
  orderId: string;
  execPrice?: number;
  executedQty?: number;
  message: string;
}> {
  const normEx = normalizeSpotExchange(params.exchange);
  const apiKey = String(params.apiKey || '').trim();
  const secret = String(params.secret || '').trim();
  const passphrase = String(params.passphrase || '').trim();
  const cleanSym = String(params.symbol || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const quoteAsset = params.pair && params.pair.includes('/') ? params.pair.split('/')[1].trim().toUpperCase() : 'USDT';

  if (!apiKey || !secret) {
    throw new Error(`No ${normEx.toUpperCase()} API credentials provided to cancel order.`);
  }

  if (normEx === 'binance') {
    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, params.isDemo);
    if (!endpoint) {
      throw new Error(`Binance rejected ${params.isDemo ? 'Demo ' : 'Live '}API credentials while cancelling order.`);
    }
    const candidatePairs = Array.from(new Set([`${cleanSym}${quoteAsset}`, `${cleanSym}USDT`, `${cleanSym}USDC`, `${cleanSym}FDUSD`]));
    let lastErr = '';
    for (const binPair of candidatePairs) {
      const cancelRes = await signedBinanceRequest(
        endpoint.baseUrl,
        '/api/v3/order',
        apiKey,
        secret,
        { symbol: binPair, orderId: params.orderId },
        'DELETE'
      );
      if (cancelRes.ok) {
        return {
          success: true,
          status: 'CANCELLED',
          orderId: params.orderId,
          message: `Limit Order #${params.orderId} cancelled on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'}.`,
        };
      }
      // If Binance says -2011 Unknown order, check whether it already FILLED or was already CANCELED!
      if (cancelRes.data?.code === -2011) {
        const checkRes = await signedBinanceRequest(
          endpoint.baseUrl,
          '/api/v3/order',
          apiKey,
          secret,
          { symbol: binPair, orderId: params.orderId },
          'GET'
        );
        if (checkRes.ok && checkRes.data) {
          const st = String(checkRes.data.status || '').toUpperCase();
          if (st === 'FILLED') {
            const m = parseBinanceFillMetrics(checkRes.data, 0, cleanSym);
            return {
              success: true,
              status: 'ALREADY_FILLED',
              orderId: params.orderId,
              execPrice: m.avgFillPrice,
              executedQty: m.netQty > 0 ? m.netQty : m.executedQty,
              message: `Order #${params.orderId} had already FILLED on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'} before cancel!`,
            };
          }
          if (st === 'CANCELED' || st === 'EXPIRED' || st === 'REJECTED') {
            return {
              success: true,
              status: 'CANCELLED',
              orderId: params.orderId,
              message: `Order #${params.orderId} is already cancelled on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'}.`,
            };
          }
        }
      }
      if (cancelRes.data?.msg) lastErr = cancelRes.data.msg;
    }
    throw new Error(`Binance Cancel Error: ${lastErr || 'Unable to cancel order on exchange.'}`);
  }

  if (normEx !== 'binance' && isSupportedSpotExchange(normEx)) {
    const rules = await getMultiExchangeSymbolRules(normEx, cleanSym, quoteAsset, Boolean(params.isDemo));
    const pairSymbol = rules?.pairSymbol || `${cleanSym}${quoteAsset}`;
    const cancelRes = await cancelMultiExchangeOrder(
      { exchange: normEx, apiKey, secret, passphrase, isDemo: params.isDemo },
      pairSymbol,
      params.orderId,
      false
    );
    if (!cancelRes.success) {
      // Retry as algo/plan/stop order in case orderId belongs to a trigger order
      const algoRes = await cancelMultiExchangeOrder(
        { exchange: normEx, apiKey, secret, passphrase, isDemo: params.isDemo },
        pairSymbol,
        params.orderId,
        true
      );
      if (!algoRes.success) {
        throw new Error(`${normEx.toUpperCase()} Cancel Error: ${cancelRes.error || algoRes.error || 'Failed to cancel order.'}`);
      }
    }
    return {
      success: true,
      status: 'CANCELLED',
      orderId: params.orderId,
      message: `Order #${params.orderId} cancelled on ${normEx.toUpperCase()}${params.isDemo ? ' Demo' : ''}.`,
    };
  }

  throw new Error(`Cancel order is not yet supported for '${normEx}'.`);
}

// ─── 1-CLICK CLOSE SPOT POSITION AT MARKET PRICE ON EXCHANGE ───
export async function closeRealSpotPosition(params: {
  exchange: string;
  isDemo?: boolean;
  apiKey: string;
  secret: string;
  passphrase?: string;
  orderId?: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quantity?: number;
  allocatedUsdt?: number;
  execPrice?: number;
  targetQuoteAsset?: string;
}): Promise<{
  success: boolean;
  status: 'CLOSED';
  exchange: string;
  isDemo: boolean;
  sellOrderId?: string;
  symbol: string;
  pair: string;
  executedQty: number;
  exitPrice: number;
  receivedQuote: number;
  realizedPnl: number;
  realizedPnlPct: number;
  cancelledSellOrders?: number;
  cancelledOcoLists?: number;
  preservedBuyOrders?: number;
  closedAt: number;
  message: string;
}> {
  const normEx = normalizeSpotExchange(params.exchange);
  const apiKey = String(params.apiKey || '').trim();
  const secret = String(params.secret || '').trim();
  const passphrase = String(params.passphrase || '').trim();
  const cleanSym = String(params.symbol || '').replace(/\/.*$/, '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const defaultQuote = normEx === 'coinbase' || normEx === 'kraken' ? 'USD' : 'USDT';
  const targetQuote = (
    params.targetQuoteAsset ||
    (params.pair && params.pair.includes('/') ? params.pair.split('/')[1].trim() : defaultQuote)
  ).toUpperCase();

  if (!apiKey || !secret) {
    throw new Error(`No ${normEx.toUpperCase()} API credentials provided to close position.`);
  }

  let entryPrice = Number(params.execPrice) || 0;

  if (normEx === 'binance') {
    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, params.isDemo);
    if (!endpoint) {
      const diag = getBinanceLastAuthDiagnostic(apiKey, params.isDemo);
      throw new Error(
        diag
          ? `Binance ${params.isDemo ? 'Demo ' : 'Live '}auth failed — ${diag}`
          : `Binance rejected ${params.isDemo ? 'Demo ' : 'Live '}API credentials while closing position.`
      );
    }

    const candidateQuotes = Array.from(new Set([targetQuote, 'USDT', 'USDC', 'FDUSD', 'USD']));
    const primaryQuote = candidateQuotes[0];

    // Fast path: probe ONLY the primary quote pair (~300B) in parallel with balances & open orders!
    const [primaryRules, openListsRes, openOrdersRes, initialBalances, fetchedEntryPx] = await Promise.all([
      getBinanceSpotSymbolRules(endpoint.baseUrl, `${cleanSym}${primaryQuote}`, endpoint.mode === 'demo'),
      signedBinanceRequest(endpoint.baseUrl, '/api/v3/openOrderList', apiKey, secret, {}, 'GET').catch(() => null),
      signedBinanceRequest(endpoint.baseUrl, '/api/v3/openOrders', apiKey, secret, {}, 'GET').catch(() => null),
      getBinanceAssetBalances(endpoint.baseUrl, apiKey, secret),
      entryPrice > 0 ? Promise.resolve(entryPrice) : getSpotLivePrice(cleanSym, targetQuote, endpoint.baseUrl, 'binance', endpoint.mode === 'demo'),
    ]);

    if (!entryPrice && fetchedEntryPx > 0) {
      entryPrice = fetchedEntryPx;
    }

    let activeRules: SpotSymbolRules | null = primaryRules;
    if (!activeRules && candidateQuotes.length > 1) {
      const fallbackRules = await Promise.all(
        candidateQuotes.slice(1).map((q) => getBinanceSpotSymbolRules(endpoint.baseUrl, `${cleanSym}${q}`, endpoint.mode === 'demo'))
      );
      activeRules = fallbackRules.find((r): r is SpotSymbolRules => r !== null) || null;
    }
    if (!activeRules) {
      throw new Error(`No active Spot market found on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'} to close ${cleanSym} into ${targetQuote}.`);
    }

    // 1. Selectively cancel ONLY pending SELL orders & SELL OCO lists for THIS coin (`cleanSym`),
    // while strictly PRESERVING all pending BUY orders (including new Buy orders with TP/SL)
    const matchesBaseSymbol = (pairSym: string) => {
      const upper = String(pairSym || '').toUpperCase().trim();
      if (!upper.startsWith(cleanSym)) return false;
      const suffix = upper.slice(cleanSym.length);
      return ['USDT', 'USDC', 'FDUSD', 'TUSD', 'DAI', 'BUSD', 'BTC', 'ETH', 'BNB', 'EUR', 'TRY'].includes(suffix);
    };

    let cancelledOcoLists = 0;
    let cancelledSellOrders = 0;
    let preservedBuyOrders = 0;

    const openOrders: any[] = Array.isArray(openOrdersRes?.data) ? openOrdersRes.data : [];
    const openLists: any[] = Array.isArray(openListsRes?.data) ? openListsRes.data : [];
    const ordersByListId = new Map<string, any[]>();
    for (const ord of openOrders) {
      const lid = ord?.orderListId !== undefined && Number(ord.orderListId) >= 0 ? String(ord.orderListId) : '';
      if (lid) {
        const arr = ordersByListId.get(lid) || [];
        arr.push(ord);
        ordersByListId.set(lid, arr);
      }
    }

    const cancelledListIds = new Set<string>();
    const preservedListIds = new Set<string>();

    // Cancel explicit ocoId if supplied (and check it isn't a BUY list)
    if (params.ocoId) {
      const targetId = String(params.ocoId);
      const legs = ordersByListId.get(targetId) || [];
      const isBuyOnly = legs.length > 0 && legs.every((o) => String(o?.side || '').toUpperCase() === 'BUY');
      if (!isBuyOnly) {
        const cancelOcoRes = await signedBinanceRequest(
          endpoint.baseUrl,
          '/api/v3/orderList',
          apiKey,
          secret,
          { symbol: activeRules.pairSymbol, orderListId: targetId },
          'DELETE'
        ).catch(() => null);
        cancelledListIds.add(targetId);
        if (cancelOcoRes?.ok) cancelledOcoLists++;
      }
    }

    // Cancel ONLY SELL OCO order lists for this symbol
    for (const oco of openLists) {
      const ocoSym = String(oco?.symbol || '');
      const listId = oco?.orderListId !== undefined ? String(oco.orderListId) : '';
      if (!listId || cancelledListIds.has(listId) || !matchesBaseSymbol(ocoSym)) continue;

      const legs = ordersByListId.get(listId) || (Array.isArray(oco?.orders) ? oco.orders : []);
      const hasBuyLegOnly = legs.length > 0 && legs.every((o: any) => String(o?.side || '').toUpperCase() === 'BUY');
      if (hasBuyLegOnly) {
        preservedListIds.add(listId);
        preservedBuyOrders += legs.length;
        continue;
      }

      const cancelRes = await signedBinanceRequest(
        endpoint.baseUrl,
        '/api/v3/orderList',
        apiKey,
        secret,
        { symbol: ocoSym, orderListId: listId },
        'DELETE'
      ).catch(() => null);
      cancelledListIds.add(listId);
      if (cancelRes?.ok) cancelledOcoLists++;
    }

    // Cancel standalone SELL orders (Limit Sell, Take Profit, Stop Loss, Stop Limit) individually;
    // NEVER cancel pending BUY orders!
    for (const ord of openOrders) {
      const ordSym = String(ord?.symbol || '');
      if (!matchesBaseSymbol(ordSym)) continue;

      const lid = ord?.orderListId !== undefined && Number(ord.orderListId) >= 0 ? String(ord.orderListId) : '';
      if (lid && (cancelledListIds.has(lid) || preservedListIds.has(lid))) continue;

      const ordSide = String(ord?.side || '').toUpperCase();
      if (ordSide === 'BUY') {
        preservedBuyOrders++;
        continue;
      }

      if (ordSide === 'SELL' && ord?.orderId !== undefined) {
        const cancelSingle = await signedBinanceRequest(
          endpoint.baseUrl,
          '/api/v3/order',
          apiKey,
          secret,
          { symbol: ordSym, orderId: String(ord.orderId) },
          'DELETE'
        ).catch(() => null);
        if (cancelSingle?.ok) cancelledSellOrders++;
      }
    }

    // Only re-poll balances if we actually cancelled a SELL/OCO order (to let Binance unlock coins from `locked` -> `free`)
    let balances = initialBalances;
    if (cancelledOcoLists > 0 || cancelledSellOrders > 0) {
      for (let attempt = 0; attempt < 3; attempt++) {
        await new Promise((r) => setTimeout(r, 250));
        balances = await getBinanceAssetBalances(endpoint.baseUrl, apiKey, secret);
        const balEntry = balances.get(cleanSym);
        if ((balEntry?.free || 0) >= activeRules.minQty && (balEntry?.locked || 0) <= 0) {
          break;
        }
      }
    }

    // 2. Fetch real live free coin balance
    const liveFree = balances.get(cleanSym)?.free || 0;

    if (liveFree < activeRules.minQty) {
      throw new Error(
        `No sellable ${cleanSym} balance found on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'} (available: ${liveFree} ${cleanSym}, minimum lot: ${activeRules.minQty}). It may have already been sold or hit TP/SL.`
      );
    }

    const desiredQty = params.quantity && params.quantity > 0 ? Math.min(Number(params.quantity) * 1.002, liveFree) : liveFree;
    const sellQty = floorByStep(desiredQty, activeRules.stepSize);

    if (sellQty.num < activeRules.minQty) {
      throw new Error(`Formatted quantity ${sellQty.str} ${cleanSym} is below Binance minimum lot size (${activeRules.minQty}).`);
    }

    // 3. Execute real Market SELL on Binance
    const sellRes = await signedBinanceRequest(
      endpoint.baseUrl,
      '/api/v3/order',
      apiKey,
      secret,
      {
        symbol: activeRules.pairSymbol,
        side: 'SELL',
        type: 'MARKET',
        quantity: sellQty.str,
        newOrderRespType: 'FULL',
      },
      'POST'
    );

    if (!sellRes.ok || !sellRes.data?.orderId) {
      throw new Error(`Binance Sell Error: ${sellRes.data?.msg || `HTTP ${sellRes.status}`}`);
    }

    const metrics = parseBinanceFillMetrics(sellRes.data, entryPrice, cleanSym);
    const exitPrice = metrics.avgFillPrice;
    const costBasis = params.allocatedUsdt && Number(params.allocatedUsdt) > 0
      ? Number(params.allocatedUsdt)
      : metrics.executedQty * entryPrice;
    const receivedQuote = metrics.cummulativeQuoteQty > 0 ? metrics.cummulativeQuoteQty : metrics.executedQty * exitPrice;
    const pnlPct = entryPrice > 0 ? ((exitPrice - entryPrice) / entryPrice) * 100 : 0;
    const pnlUsd = receivedQuote > 0 && costBasis > 0 ? receivedQuote - costBasis : (costBasis * pnlPct) / 100;

    // Immediately invalidate cached Binance overview & fills so balance/position refreshes reflect 0 coin & credited cash
    invalidateBinanceOverviewCache(apiKey);

    return {
      success: true,
      status: 'CLOSED',
      exchange: 'binance',
      isDemo: endpoint.mode === 'demo',
      sellOrderId: String(sellRes.data.orderId),
      symbol: cleanSym,
      pair: `${cleanSym}/${activeRules.quoteAsset}`,
      executedQty: metrics.executedQty,
      exitPrice: +exitPrice.toFixed(6),
      receivedQuote: +receivedQuote.toFixed(2),
      realizedPnl: +pnlUsd.toFixed(2),
      realizedPnlPct: +pnlPct.toFixed(2),
      cancelledSellOrders,
      cancelledOcoLists,
      preservedBuyOrders,
      closedAt: Date.now(),
      message: `Sold ${metrics.executedQty} ${cleanSym} @ $${exitPrice.toFixed(4)} on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'} (Received $${receivedQuote.toFixed(2)} ${activeRules.quoteAsset}).`,
    };
  }

  // All 8 non-Binance supported exchanges:
  // 1) Resolve strict Demo vs Live rules & live balances
  // 2) Selectively cancel ONLY pending SELL / TP / SL / OCO orders (preserving all BUY orders)
  // 3) Poll free balance briefly if SELL orders unlocked coins, clamp qty to available free balance, execute Market SELL
  if (!isSupportedSpotExchange(normEx)) {
    throw new Error(`Unsupported exchange '${normEx}' for Spot market close.`);
  }

  const creds = {
    exchange: normEx,
    apiKey,
    secret,
    passphrase,
    isDemo: params.isDemo,
  };

  const [initialBalRes, sellCancelRes, activeRules] = await Promise.all([
    getMultiExchangeAssetBalances(creds),
    cancelNonBinanceSellOrdersForBase(creds, cleanSym),
    getMultiExchangeSymbolRules(normEx, cleanSym, targetQuote, Boolean(params.isDemo)),
  ]);

  if (!initialBalRes.ok) {
    throw new Error(initialBalRes.error || `${normEx.toUpperCase()} rejected API credentials while closing ${cleanSym}.`);
  }
  const actualIsDemo = initialBalRes.mode === 'demo';
  const venueLabel = `${normEx.toUpperCase()}${actualIsDemo ? ' Demo' : ''}`;

  const rules = activeRules || (await getMultiExchangeSymbolRules(normEx, cleanSym, targetQuote, actualIsDemo));
  if (!rules) {
    throw new Error(`No active Spot market found on ${venueLabel} to close ${cleanSym} into ${targetQuote}.`);
  }

  if (!entryPrice) {
    entryPrice = (await getMultiExchangeLivePrice(normEx, rules.baseAsset, rules.quoteAsset, actualIsDemo)) || 0;
  }

  let balancesList = initialBalRes.balances;
  if (sellCancelRes.cancelledSellOrders > 0) {
    for (let attempt = 0; attempt < 2; attempt++) {
      await new Promise((r) => setTimeout(r, 250));
      const refreshed = await getMultiExchangeAssetBalances({ ...creds, isDemo: actualIsDemo });
      if (refreshed.ok) {
        balancesList = refreshed.balances;
        const entry = balancesList.find((b) => b.asset === rules.baseAsset);
        if (entry && entry.free >= rules.minQty && entry.locked <= 0) break;
      }
    }
  }

  const balEntry = balancesList.find((b) => b.asset === rules.baseAsset);
  const liveFree = balEntry?.free || 0;
  if (liveFree < rules.minQty) {
    throw new Error(
      `No sellable ${rules.baseAsset} balance found on ${venueLabel} (available: ${liveFree} ${rules.baseAsset}, minimum lot: ${rules.minQty}).`
    );
  }

  const desiredQty = params.quantity && params.quantity > 0 ? Math.min(Number(params.quantity) * 1.002, liveFree) : liveFree;
  const sellQtyStr = floorQtyToStep(desiredQty, rules.stepSize);
  const sellQtyNum = parseFloat(sellQtyStr);
  if (!Number.isFinite(sellQtyNum) || sellQtyNum < rules.minQty) {
    throw new Error(`Formatted quantity ${sellQtyStr} ${rules.baseAsset} is below ${venueLabel} minimum lot size (${rules.minQty}).`);
  }

  const sellOut = await placeMultiExchangeSpotOrder({
    exchange: normEx,
    apiKey,
    secret,
    passphrase,
    isDemo: actualIsDemo,
    symbol: rules.baseAsset,
    quoteAsset: rules.quoteAsset,
    side: 'SELL',
    type: 'MARKET',
    quantity: sellQtyNum,
    price: entryPrice > 0 ? entryPrice : undefined,
  });

  if (!sellOut.success || !sellOut.orderId) {
    throw new Error(sellOut.error || `${venueLabel} Market Sell failed for ${rules.baseAsset}/${rules.quoteAsset}.`);
  }

  const executedQty = sellOut.executedQty && sellOut.executedQty > 0 ? sellOut.executedQty : sellQtyNum;
  const exitPrice = sellOut.executedPrice && sellOut.executedPrice > 0 ? sellOut.executedPrice : entryPrice;
  const receivedQuote = +(executedQty * exitPrice).toFixed(2);
  const costBasis = params.allocatedUsdt && Number(params.allocatedUsdt) > 0 ? Number(params.allocatedUsdt) : executedQty * entryPrice;
  const pnlPct = entryPrice > 0 ? ((exitPrice - entryPrice) / entryPrice) * 100 : 0;
  const pnlUsd = costBasis > 0 && receivedQuote > 0 ? receivedQuote - costBasis : (costBasis * pnlPct) / 100;

  return {
    success: true,
    status: 'CLOSED',
    exchange: normEx,
    isDemo: actualIsDemo,
    sellOrderId: sellOut.orderId,
    symbol: rules.baseAsset,
    pair: `${rules.baseAsset}/${rules.quoteAsset}`,
    executedQty,
    exitPrice: +exitPrice.toFixed(6),
    receivedQuote,
    realizedPnl: +pnlUsd.toFixed(2),
    realizedPnlPct: +pnlPct.toFixed(2),
    cancelledSellOrders: sellCancelRes.cancelledSellOrders,
    cancelledOcoLists: 0,
    preservedBuyOrders: sellCancelRes.preservedBuyOrders,
    closedAt: Date.now(),
    message: `Sold ${executedQty} ${rules.baseAsset} @ $${exitPrice.toFixed(4)} on ${venueLabel} (Received $${receivedQuote.toFixed(2)} ${rules.quoteAsset}).`,
  };
}

// ─── UPDATE / ATTACH REAL TP & SL OCO ON EXCHANGE ───
export async function updateRealSpotTpSl(params: {
  exchange: string;
  isDemo?: boolean;
  apiKey: string;
  secret: string;
  passphrase?: string;
  orderId?: string;
  ocoId?: string;
  symbol: string;
  pair?: string;
  quantity?: number;
  targetPrice: number;
  stopLossPrice: number;
}): Promise<{
  success: boolean;
  ocoId?: string;
  ocoQty?: number;
  tpPrice: number;
  slPrice: number;
  message: string;
}> {
  const normEx = normalizeSpotExchange(params.exchange);
  const apiKey = String(params.apiKey || '').trim();
  const secret = String(params.secret || '').trim();
  const cleanSym = String(params.symbol || '').replace(/\/.*$/, '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const quoteAsset = params.pair && params.pair.includes('/') ? params.pair.split('/')[1].trim().toUpperCase() : 'USDT';

  if (!apiKey || !secret) {
    throw new Error(`No ${normEx.toUpperCase()} API credentials provided.`);
  }

  if (normEx === 'binance') {
    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, params.isDemo);
    if (!endpoint) {
      throw new Error(`Binance rejected ${params.isDemo ? 'Demo ' : 'Live '}API credentials while updating TP/SL.`);
    }
    const rules =
      (await getBinanceSpotSymbolRules(endpoint.baseUrl, `${cleanSym}${quoteAsset}`, endpoint.mode === 'demo')) ||
      (await getBinanceSpotSymbolRules(endpoint.baseUrl, `${cleanSym}USDT`, endpoint.mode === 'demo'));
    if (!rules) {
      throw new Error(`Spot symbol ${cleanSym}/${quoteAsset} not found on Binance.`);
    }

    // Cancel existing OCO or open SELL orders locking this coin first
    if (params.ocoId) {
      await signedBinanceRequest(
        endpoint.baseUrl,
        '/api/v3/orderList',
        apiKey,
        secret,
        { symbol: rules.pairSymbol, orderListId: params.ocoId },
        'DELETE'
      ).catch(() => null);
    } else {
      await signedBinanceRequest(
        endpoint.baseUrl,
        '/api/v3/openOrders',
        apiKey,
        secret,
        { symbol: rules.pairSymbol },
        'DELETE'
      ).catch(() => null);
    }

    await new Promise((r) => setTimeout(r, 200));

    const ocoOut = await attachBinanceSpotOco({
      baseUrl: endpoint.baseUrl,
      apiKey,
      secret,
      rules,
      targetQty: Number(params.quantity) || 0,
      tpPrice: Number(params.targetPrice),
      slPrice: Number(params.stopLossPrice),
    });

    if (!ocoOut.ocoAttached) {
      throw new Error(ocoOut.ocoWarning || 'Binance rejected the TP/SL OCO order.');
    }

    return {
      success: true,
      ocoId: ocoOut.ocoId,
      ocoQty: ocoOut.ocoQty,
      tpPrice: Number(params.targetPrice),
      slPrice: Number(params.stopLossPrice),
      message: `TP ($${params.targetPrice}) & SL ($${params.stopLossPrice}) OCO #${ocoOut.ocoId} placed on ${endpoint.mode === 'demo' ? 'Binance Demo' : 'Binance Spot'} (${ocoOut.ocoQty} ${cleanSym} locked).`,
    };
  }

  throw new Error(`Live OCO TP/SL modification is currently supported directly on Binance Spot/Demo; manage conditional orders on ${normEx.toUpperCase()} terminal.`);
}
