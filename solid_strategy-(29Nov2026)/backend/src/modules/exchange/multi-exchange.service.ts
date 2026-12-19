import crypto from 'node:crypto';
import { binanceHttpsJsonRequest } from './binance-spot.service.js';

export type SupportedSpotExchangeId =
  | 'binance'
  | 'coinbase'
  | 'bybit'
  | 'okx'
  | 'kraken'
  | 'kucoin'
  | 'bitget'
  | 'gate'
  | 'mexc';

export const ALL_SPOT_EXCHANGES: readonly SupportedSpotExchangeId[] = [
  'binance',
  'coinbase',
  'bybit',
  'okx',
  'kraken',
  'kucoin',
  'bitget',
  'gate',
  'mexc',
] as const;

export interface MultiExchangeSymbolRules {
  exchange: SupportedSpotExchangeId;
  pairSymbol: string;       // Canonical pair e.g. TWTUSDT, TWT-USDT, TWT_USDT, TWT/USD
  exchangeInstId: string;   // Native API symbol identifier if different (e.g. Kraken XBTUSDT)
  baseAsset: string;
  quoteAsset: string;
  stepSize: number;
  tickSize: number;
  minQty: number;
  minNotional: number;
}

export interface MultiExchangeBalanceItem {
  asset: string;
  free: number;
  locked: number;
  total: number;
}

export interface MultiExchangeOpenOrder {
  orderId: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  side: 'BUY' | 'SELL';
  type: string;
  status: string;
  price: number;
  origQty: number;
  executedQty: number;
  isAlgo?: boolean;
  raw?: any;
}

export interface MultiExchangeOrderResult {
  success: boolean;
  exchange: string;
  mode: 'live' | 'demo';
  orderId?: string;
  symbol?: string;
  side?: string;
  type?: string;
  executedQty?: number;
  executedPrice?: number;
  status?: string;
  rawResponse?: any;
  error?: string;
}

export interface MultiExchangeVerifyResult {
  valid: boolean;
  exchange: string;
  detectedMode?: 'live' | 'demo';
  accountType?: string;
  permissions: string[];
  balancesCount: number;
  topAssets: Array<{ asset: string; free: number; locked: number; total: number }>;
  error?: string;
}

export interface MultiExchangeSpotOverview {
  exchange: SupportedSpotExchangeId;
  mode: 'live' | 'demo';
  accountType: string;
  balances: MultiExchangeBalanceItem[];
  openOrders: MultiExchangeOpenOrder[];
  livePrices: Record<string, number>;
  accountUid?: string;
}

export interface ExchangeCredentialInput {
  exchange: string;
  apiKey: string;
  secret: string;
  passphrase?: string;
  isDemo?: boolean;
}

const DEFAULT_HTTP_TIMEOUT_MS = 9500;
const RULES_CACHE_TTL_MS = 15 * 60_000;
const PRICE_CACHE_TTL_MS = 10_000;
const ENDPOINT_CACHE_TTL_MS = 30 * 60_000;

const STABLE_QUOTES = new Set(['USDT', 'USDC', 'USD', 'FDUSD', 'EUR', 'BUSD', 'DAI', 'TUSD', 'USDE']);

// Strict per-exchange cached catalog of Spot trading rules (keyed by exchange::mode)
const rulesCatalogCache = new Map<string, { at: number; rules: MultiExchangeSymbolRules[] }>();
const rulesInflight = new Map<string, Promise<MultiExchangeSymbolRules[]>>();

// Strict price cache keyed by exchange::mode::base::quote
const priceCache = new Map<string, { at: number; price: number }>();

// Strict endpoint cache keyed by sha256(exchange::requestedMode::apiKey::secretPrefix)
const verifiedEndpointCache = new Map<string, { host: string; mode: 'live' | 'demo'; updatedAt: number }>();

// Monotonic Kraken nonce generator to avoid EAPI:Invalid nonce on parallel requests
let lastKrakenNonce = 0;
function nextKrakenNonce(): string {
  const nowMicro = Date.now() * 1000;
  lastKrakenNonce = Math.max(nowMicro, lastKrakenNonce + 1);
  return String(lastKrakenNonce);
}

/**
 * Normalizes any exchange alias (e.g. 'gateio', 'gate.io', 'Coinbase Advanced') into canonical SupportedSpotExchangeId.
 */
export function normalizeSpotExchange(exchange?: string): string {
  const clean = (exchange || 'binance').trim().toLowerCase();
  if (clean === 'gateio' || clean === 'gate.io' || clean === 'gate') return 'gate';
  if (clean.startsWith('coinbase')) return 'coinbase';
  if (clean === 'okex' || clean === 'okx') return 'okx';
  if (clean.startsWith('kucoin')) return 'kucoin';
  if (clean.startsWith('binance')) return 'binance';
  return clean;
}

/**
 * Checks whether the normalized exchange is one of the 9 supported Spot exchanges.
 */
export function isSupportedSpotExchange(exchange?: string): exchange is SupportedSpotExchangeId {
  return (ALL_SPOT_EXCHANGES as readonly string[]).includes(normalizeSpotExchange(exchange));
}

/**
 * Builds deterministic quote-asset priority list anchored on preferredQuote + exchange defaults.
 */
export function buildQuotePreference(exchange: SupportedSpotExchangeId, preferredQuote?: string): string[] {
  const cleanPref = (preferredQuote || '').trim().toUpperCase();
  const baseOrder =
    exchange === 'coinbase' || exchange === 'kraken'
      ? ['USD', 'USDC', 'USDT', 'EUR']
      : ['USDT', 'USDC', 'FDUSD', 'USD', 'EUR', 'BTC'];

  const out: string[] = [];
  if (cleanPref && !out.includes(cleanPref)) out.push(cleanPref);
  for (const q of baseOrder) {
    if (!out.includes(q)) out.push(q);
  }
  return out;
}

/**
 * Splits a trading pair like TWTUSDT, TWT/USDT, TWT-USD, TWT_USDC into { base, quote }.
 */
export function splitPairSymbol(pair?: string): { base: string; quote: string } {
  const clean = (pair || '').trim().toUpperCase();
  if (!clean) return { base: '', quote: 'USDT' };

  for (const sep of ['/', '-', '_']) {
    if (clean.includes(sep)) {
      const parts = clean.split(sep).filter(Boolean);
      if (parts.length >= 2) {
        return { base: normalizeAssetTicker(parts[0]), quote: normalizeAssetTicker(parts[1]) };
      }
    }
  }

  for (const q of ['USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'USDE', 'EUR', 'GBP', 'USD', 'BTC', 'ETH']) {
    if (clean.endsWith(q) && clean.length > q.length) {
      return { base: normalizeAssetTicker(clean.slice(0, -q.length)), quote: q };
    }
  }

  return { base: normalizeAssetTicker(clean), quote: 'USDT' };
}

/**
 * Normalizes exchange-specific legacy asset codes (notably Kraken XXBT/ZUSD/XETH/XDG).
 */
export function normalizeAssetTicker(rawAsset: string): string {
  const a = (rawAsset || '').trim().toUpperCase();
  const KRAKEN_MAP: Record<string, string> = {
    XBT: 'BTC',
    XXBT: 'BTC',
    XETH: 'ETH',
    XXRP: 'XRP',
    XLTC: 'LTC',
    XXLM: 'XLM',
    XXMR: 'XMR',
    XXDG: 'DOGE',
    XDG: 'DOGE',
    ZUSD: 'USD',
    ZEUR: 'EUR',
    ZGBP: 'GBP',
    ZCAD: 'CAD',
    ZJPY: 'JPY',
    ZAUD: 'AUD',
    XETC: 'ETC',
    XZEC: 'ZEC',
    XREP: 'REP',
    XMLN: 'MLN',
  };
  if (KRAKEN_MAP[a]) return KRAKEN_MAP[a];
  if (a.length > 3 && (a.startsWith('X') || a.startsWith('Z')) && /^[XZ][A-Z]{3,}$/.test(a)) {
    const trimmed = a.slice(1);
    if (KRAKEN_MAP[trimmed]) return KRAKEN_MAP[trimmed];
    return trimmed;
  }
  // Remove staking suffixes like .F, .S on Kraken Earn/Spot only if not standard asset
  return a;
}

export function stepFromPrecision(decimals: number | string | undefined, fallback = 0.0001): number {
  const d = Number(decimals);
  if (!Number.isFinite(d) || d < 0 || d > 12) return fallback;
  return Number(Math.pow(10, -Math.round(d)).toFixed(Math.round(d)));
}

export function countStepDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 6;
  const s = step.toFixed(10).replace(/0+$/, '');
  const idx = s.indexOf('.');
  return idx === -1 ? 0 : Math.min(8, s.length - idx - 1);
}

/**
 * Floors quantity cleanly to an exact exchange stepSize without floating point drift.
 */
export function floorQtyToStep(value: number, step: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (!Number.isFinite(step) || step <= 0) return value.toFixed(6).replace(/\.?0+$/, '');
  const decimals = countStepDecimals(step);
  const scale = Math.pow(10, decimals);
  const stepInt = Math.max(1, Math.round(step * scale));
  const valueInt = Math.floor(value * scale + 1e-8);
  const flooredInt = Math.floor(valueInt / stepInt) * stepInt;
  const out = flooredInt / scale;
  if (out <= 0) return '0';
  return decimals === 0 ? String(Math.round(out)) : out.toFixed(decimals).replace(/\.?0+$/, '');
}

/**
 * Rounds price cleanly to an exact exchange tickSize.
 */
export function roundPriceToTick(value: number, tick: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (!Number.isFinite(tick) || tick <= 0) return value.toFixed(6).replace(/\.?0+$/, '');
  const decimals = countStepDecimals(tick);
  const scale = Math.pow(10, decimals);
  const tickInt = Math.max(1, Math.round(tick * scale));
  const roundedInt = Math.round((value * scale) / tickInt) * tickInt;
  const out = roundedInt / scale;
  return decimals === 0 ? String(Math.round(out)) : out.toFixed(decimals).replace(/\.?0+$/, '');
}

function getEndpointCacheKey(exchange: string, modeScope: 'live' | 'demo' | 'auto', apiKey: string, secret: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${exchange}::${modeScope}::${apiKey.trim()}::${secret.trim().slice(0, 16)}`)
    .digest('hex')
    .slice(0, 24);
  return `${exchange}::${modeScope}::${hash}`;
}

export function assertDemoSupportedForExchange(exchange: SupportedSpotExchangeId, isDemo?: boolean): string | null {
  if (isDemo !== true) return null;
  if (exchange === 'kraken') {
    return 'Kraken Spot does not provide a Spot Demo/Sandbox REST trading environment. Use a Live Kraken key or switch to Binance/Bybit/OKX/Bitget/KuCoin/Gate Demo.';
  }
  if (exchange === 'mexc') {
    return 'MEXC Spot does not provide a Spot Demo/Testnet REST trading environment. Use a Live MEXC key or switch to Binance/Bybit/OKX/Bitget/KuCoin/Gate Demo.';
  }
  return null;
}

async function fetchJsonSafe(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_HTTP_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; data: any; rawText: string }> {
  const flatHeaders: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'SolidStrategyEngine/2.0',
  };
  if (init.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => { flatHeaders[k] = v; });
    } else if (Array.isArray(init.headers)) {
      for (const [k, v] of init.headers) flatHeaders[k] = v;
    } else {
      Object.assign(flatHeaders, init.headers as Record<string, string>);
    }
  }
  const bodyStr = typeof init.body === 'string' ? init.body : undefined;
  const res = await binanceHttpsJsonRequest(url, {
    method: init.method || 'GET',
    headers: flatHeaders,
    body: bodyStr,
    timeoutMs,
  });
  const rawText = res.rawText || '';
  if (res.status === 0) {
    return {
      ok: false,
      status: 0,
      data: { error: res.errorMessage || `Request timeout after ${timeoutMs}ms` },
      rawText,
    };
  }
  const data = res.data !== null && res.data !== undefined ? res.data : (rawText ? { rawText } : {});
  return { ok: res.ok, status: res.status, data, rawText };
}

async function fetchFirstOk(
  hosts: string[],
  buildUrl: (host: string) => string,
  buildInit: (host: string) => RequestInit = () => ({}),
  timeoutMs = DEFAULT_HTTP_TIMEOUT_MS
): Promise<{ ok: boolean; status: number; data: any; host: string; rawText: string }> {
  // Race multi-mirror pools (such as OKX global/AWS/app/my mirrors) in parallel so unreachable mirrors never stall 30s+
  if (hosts.length > 2) {
    const mirrorTimeout = Math.min(timeoutMs, 6000);
    let lastErrRes: { ok: boolean; status: number; data: any; host: string; rawText: string } = {
      ok: false,
      status: 0,
      data: {},
      host: hosts[0] || '',
      rawText: '',
    };
    try {
      return await Promise.any(
        hosts.map(async (host) => {
          const res = await fetchJsonSafe(buildUrl(host), buildInit(host), mirrorTimeout);
          const wrapped = { ...res, host };
          if (res.ok) return wrapped;
          lastErrRes = wrapped;
          throw new Error(`Mirror ${host} failed (${res.status})`);
        })
      );
    } catch {
      return lastErrRes;
    }
  }

  let last = { ok: false, status: 0, data: {} as any, host: hosts[0] || '', rawText: '' };
  for (const host of hosts) {
    const res = await fetchJsonSafe(buildUrl(host), buildInit(host), timeoutMs);
    last = { ...res, host };
    if (res.ok) return last;
    // Do not retry other mirrors on hard auth/validation errors (400/401/403)
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return last;
    }
  }
  return last;
}

function getOkxHosts(): string[] {
  return ['https://www.okx.com', 'https://aws.okx.com', 'https://app.okx.com', 'https://my.okx.com'];
}

function buildCoinbaseCdpJwt(apiKey: string, privateKeyPem: string, method: string, host: string, pathWithoutQuery: string): string {
  const cleanHost = host.replace(/^https?:\/\//i, '');
  const normalizedPem = privateKeyPem.replace(/\\n/g, '\n').trim();
  const header = Buffer.from(
    JSON.stringify({
      alg: 'ES256',
      kid: apiKey,
      nonce: crypto.randomBytes(16).toString('hex'),
      typ: 'JWT',
    })
  ).toString('base64url');

  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: apiKey,
      iss: 'cdp',
      nbf: now,
      exp: now + 120,
      uri: `${method.toUpperCase()} ${cleanHost}${pathWithoutQuery}`,
    })
  ).toString('base64url');

  const signingInput = `${header}.${payload}`;
  const sig = crypto
    .createSign('SHA256')
    .update(signingInput)
    .sign({ key: normalizedPem, dsaEncoding: 'ieee-p1363' })
    .toString('base64url');

  return `${signingInput}.${sig}`;
}

function buildCoinbaseHeaders(
  apiKey: string,
  secret: string,
  method: string,
  host: string,
  pathWithoutQuery: string,
  bodyString = ''
): Record<string, string> {
  const cleanKey = apiKey.trim();
  const cleanSecret = secret.trim();
  if (cleanSecret.includes('BEGIN EC PRIVATE KEY') || cleanSecret.includes('BEGIN PRIVATE KEY') || cleanKey.startsWith('organizations/')) {
    const jwt = buildCoinbaseCdpJwt(cleanKey, cleanSecret, method, host, pathWithoutQuery);
    return {
      Authorization: `Bearer ${jwt}`,
      'Content-Type': 'application/json',
    };
  }
  const ts = Math.floor(Date.now() / 1000).toString();
  const prehash = ts + method.toUpperCase() + pathWithoutQuery + bodyString;
  const sig = crypto.createHmac('sha256', cleanSecret).update(prehash).digest('hex');
  return {
    'CB-ACCESS-KEY': cleanKey,
    'CB-ACCESS-SIGN': sig,
    'CB-ACCESS-TIMESTAMP': ts,
    'Content-Type': 'application/json',
  };
}

function buildBybitHeaders(apiKey: string, secret: string, payload: string): Record<string, string> {
  // Subtract 1500ms buffer so minor positive PC clock skew never triggers Bybit >1000ms future-timestamp rejection
  const ts = (Date.now() - 1500).toString();
  const recvWindow = '10000';
  const sign = crypto.createHmac('sha256', secret.trim()).update(`${ts}${apiKey.trim()}${recvWindow}${payload}`).digest('hex');
  return {
    'X-BAPI-API-KEY': apiKey.trim(),
    'X-BAPI-TIMESTAMP': ts,
    'X-BAPI-RECV-WINDOW': recvWindow,
    'X-BAPI-SIGN': sign,
    'Content-Type': 'application/json',
  };
}

function buildOkxHeaders(
  apiKey: string,
  secret: string,
  passphrase: string,
  method: string,
  requestPath: string,
  bodyString = '',
  isDemo = false
): Record<string, string> {
  const ts = new Date().toISOString();
  const sign = crypto
    .createHmac('sha256', secret.trim())
    .update(`${ts}${method.toUpperCase()}${requestPath}${bodyString}`)
    .digest('base64');
  const headers: Record<string, string> = {
    'OK-ACCESS-KEY': apiKey.trim(),
    'OK-ACCESS-SIGN': sign,
    'OK-ACCESS-TIMESTAMP': ts,
    'OK-ACCESS-PASSPHRASE': passphrase.trim(),
    'Content-Type': 'application/json',
  };
  if (isDemo) headers['x-simulated-trading'] = '1';
  return headers;
}

function buildBitgetHeaders(
  apiKey: string,
  secret: string,
  passphrase: string,
  method: string,
  requestPath: string,
  bodyString = '',
  isDemo = false
): Record<string, string> {
  const ts = Date.now().toString();
  const sign = crypto
    .createHmac('sha256', secret.trim())
    .update(`${ts}${method.toUpperCase()}${requestPath}${bodyString}`)
    .digest('base64');
  const headers: Record<string, string> = {
    'ACCESS-KEY': apiKey.trim(),
    'ACCESS-SIGN': sign,
    'ACCESS-TIMESTAMP': ts,
    'ACCESS-PASSPHRASE': passphrase.trim(),
    locale: 'en-US',
    'Content-Type': 'application/json',
  };
  if (isDemo) headers['paptrading'] = '1';
  return headers;
}

function buildKucoinHeaders(
  apiKey: string,
  secret: string,
  passphrase: string,
  method: string,
  requestPath: string,
  bodyString = ''
): Record<string, string> {
  const ts = Date.now().toString();
  const sign = crypto
    .createHmac('sha256', secret.trim())
    .update(`${ts}${method.toUpperCase()}${requestPath}${bodyString}`)
    .digest('base64');
  const signedPass = crypto.createHmac('sha256', secret.trim()).update(passphrase.trim()).digest('base64');
  return {
    'KC-API-KEY': apiKey.trim(),
    'KC-API-SIGN': sign,
    'KC-API-TIMESTAMP': ts,
    'KC-API-PASSPHRASE': signedPass,
    'KC-API-KEY-VERSION': '2',
    'Content-Type': 'application/json',
  };
}

function buildGateHeaders(
  apiKey: string,
  secret: string,
  method: string,
  fullPathNoQuery: string,
  queryStringNoQuestion = '',
  bodyString = ''
): Record<string, string> {
  const ts = Math.floor(Date.now() / 1000).toString();
  const payloadHash = crypto.createHash('sha512').update(bodyString).digest('hex');
  const signStr = `${method.toUpperCase()}\n${fullPathNoQuery}\n${queryStringNoQuestion}\n${payloadHash}\n${ts}`;
  const sign = crypto.createHmac('sha512', secret.trim()).update(signStr).digest('hex');
  return {
    KEY: apiKey.trim(),
    Timestamp: ts,
    SIGN: sign,
    'Content-Type': 'application/json',
  };
}

function buildKrakenHeaders(apiKey: string, secret: string, uriPath: string, nonce: string, postBody: string): Record<string, string> {
  const cleanSecret = secret.trim();
  const sha256Digest = crypto.createHash('sha256').update(`${nonce}${postBody}`).digest();
  const secretBuf = Buffer.from(cleanSecret, 'base64');
  const hmacDigest = crypto
    .createHmac('sha512', secretBuf)
    .update(Buffer.concat([Buffer.from(uriPath, 'utf8'), sha256Digest]))
    .digest('base64');
  return {
    'API-Key': apiKey.trim(),
    'API-Sign': hmacDigest,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
}

function signMexcQuery(secret: string, queryObj: Record<string, string | number>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(queryObj)) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
  }
  const str = qs.toString();
  const sig = crypto.createHmac('sha256', secret.trim()).update(str).digest('hex');
  return `${str}&signature=${sig}`;
}

/**
 * Resolves strict Demo vs Live hosts per exchange. Never crosses between Demo and Live when preferredIsDemo is defined.
 */
function getExchangeHosts(exchange: SupportedSpotExchangeId, preferredIsDemo?: boolean): Array<{ host: string; mode: 'live' | 'demo' }> {
  const liveOnly = (host: string): Array<{ host: string; mode: 'live' | 'demo' }> => [{ host, mode: 'live' }];
  switch (exchange) {
    case 'bybit':
      if (preferredIsDemo === true) {
        return [
          { host: 'https://api-demo.bybit.com', mode: 'demo' },
          { host: 'https://api-testnet.bybit.com', mode: 'demo' },
        ];
      }
      if (preferredIsDemo === false) return liveOnly('https://api.bybit.com');
      return [
        { host: 'https://api.bybit.com', mode: 'live' },
        { host: 'https://api-demo.bybit.com', mode: 'demo' },
        { host: 'https://api-testnet.bybit.com', mode: 'demo' },
      ];
    case 'kucoin':
      if (preferredIsDemo === true) return [{ host: 'https://openapi-sandbox.kucoin.com', mode: 'demo' }];
      if (preferredIsDemo === false) return liveOnly('https://api.kucoin.com');
      return [
        { host: 'https://api.kucoin.com', mode: 'live' },
        { host: 'https://openapi-sandbox.kucoin.com', mode: 'demo' },
      ];
    case 'gate':
      if (preferredIsDemo === true) return [{ host: 'https://api-testnet.gateapi.io', mode: 'demo' }];
      if (preferredIsDemo === false) return liveOnly('https://api.gateio.ws');
      return [
        { host: 'https://api.gateio.ws', mode: 'live' },
        { host: 'https://api-testnet.gateapi.io', mode: 'demo' },
      ];
    case 'coinbase':
      if (preferredIsDemo === true) return [{ host: 'https://api-sandbox.coinbase.com', mode: 'demo' }];
      if (preferredIsDemo === false) return liveOnly('https://api.coinbase.com');
      return [
        { host: 'https://api.coinbase.com', mode: 'live' },
        { host: 'https://api-sandbox.coinbase.com', mode: 'demo' },
      ];
    case 'okx':
      return getOkxHosts().map((host) => ({ host, mode: preferredIsDemo === true ? 'demo' : 'live' }));
    case 'bitget':
      return [{ host: 'https://api.bitget.com', mode: preferredIsDemo === true ? 'demo' : 'live' }];
    case 'kraken':
      return preferredIsDemo === true ? [] : liveOnly('https://api.kraken.com');
    case 'mexc':
      return preferredIsDemo === true ? [] : liveOnly('https://api.mexc.com');
    default:
      return [];
  }
}

/**
 * Fetches and caches the full Spot rules catalog for a given non-Binance exchange in strict Demo/Live mode.
 */
async function loadExchangeRulesCatalog(
  exchange: SupportedSpotExchangeId,
  isDemo = false
): Promise<MultiExchangeSymbolRules[]> {
  const modeKey = isDemo ? 'demo' : 'live';
  const cacheKey = `${exchange}::${modeKey}`;
  const cached = rulesCatalogCache.get(cacheKey);
  if (cached && Date.now() - cached.at < RULES_CACHE_TTL_MS && cached.rules.length > 0) {
    return cached.rules;
  }

  const pending = rulesInflight.get(cacheKey);
  if (pending) return pending;

  const task = (async (): Promise<MultiExchangeSymbolRules[]> => {
    const list: MultiExchangeSymbolRules[] = [];
    try {
      if (exchange === 'bybit') {
        const host = isDemo ? 'https://api-demo.bybit.com' : 'https://api.bybit.com';
        // Fallback to live instruments metadata only for precision decimals if demo instruments endpoint is slow,
        // still returning rules cleanly tagged for market execution
        const hostsToTry = isDemo ? [host, 'https://api-testnet.bybit.com', 'https://api.bybit.com'] : [host];
        const res = await fetchFirstOk(hostsToTry, (h) => `${h}/v5/market/instruments-info?category=spot&limit=1000`);
        for (const item of res.data?.result?.list || []) {
          if (item.status && item.status !== 'Trading') continue;
          const stepSize = Number(item.lotSizeFilter?.basePrecision || 0.0001) || 0.0001;
          const tickSize = Number(item.priceFilter?.tickSize || 0.0001) || 0.0001;
          const minQty = Number(item.lotSizeFilter?.minOrderQty || stepSize) || stepSize;
          const minNotional = Number(item.lotSizeFilter?.minOrderAmt || 1) || 1;
          list.push({
            exchange: 'bybit',
            pairSymbol: item.symbol,
            exchangeInstId: item.symbol,
            baseAsset: String(item.baseCoin || '').toUpperCase(),
            quoteAsset: String(item.quoteCoin || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'okx') {
        const res = await fetchFirstOk(getOkxHosts(), (h) => `${h}/api/v5/public/instruments?instType=SPOT`, () =>
          isDemo ? { headers: { 'x-simulated-trading': '1' } } : {}
        );
        for (const item of res.data?.data || []) {
          if (item.state && item.state !== 'live') continue;
          const stepSize = Number(item.lotSz || 0.0001) || 0.0001;
          const tickSize = Number(item.tickSz || 0.0001) || 0.0001;
          const minQty = Number(item.minSz || stepSize) || stepSize;
          list.push({
            exchange: 'okx',
            pairSymbol: item.instId,
            exchangeInstId: item.instId,
            baseAsset: String(item.baseCcy || '').toUpperCase(),
            quoteAsset: String(item.quoteCcy || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional: 1,
          });
        }
      } else if (exchange === 'bitget') {
        const res = await fetchJsonSafe('https://api.bitget.com/api/v2/spot/public/symbols');
        for (const item of res.data?.data || []) {
          if (item.status && item.status !== 'online') continue;
          const stepSize = stepFromPrecision(item.quantityPrecision, 0.0001);
          const tickSize = stepFromPrecision(item.pricePrecision, 0.0001);
          const minQty = Number(item.minTradeAmount || stepSize) || stepSize;
          const minNotional = Number(item.minTradeUSDT || 1) || 1;
          list.push({
            exchange: 'bitget',
            pairSymbol: item.symbol,
            exchangeInstId: item.symbol,
            baseAsset: String(item.baseCoin || '').toUpperCase(),
            quoteAsset: String(item.quoteCoin || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'kucoin') {
        const hostsToTry = isDemo
          ? ['https://openapi-sandbox.kucoin.com', 'https://api.kucoin.com']
          : ['https://api.kucoin.com'];
        const res = await fetchFirstOk(hostsToTry, (h) => `${h}/api/v2/symbols`);
        for (const item of res.data?.data || []) {
          if (item.enableTrading === false) continue;
          const stepSize = Number(item.baseIncrement || 0.0001) || 0.0001;
          const tickSize = Number(item.priceIncrement || 0.0001) || 0.0001;
          const minQty = Number(item.baseMinSize || stepSize) || stepSize;
          const minNotional = Number(item.minFunds || 0.1) || 0.1;
          list.push({
            exchange: 'kucoin',
            pairSymbol: item.symbol,
            exchangeInstId: item.symbol,
            baseAsset: String(item.baseCurrency || '').toUpperCase(),
            quoteAsset: String(item.quoteCurrency || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'gate') {
        const hostsToTry = isDemo
          ? ['https://api-testnet.gateapi.io', 'https://api.gateio.ws']
          : ['https://api.gateio.ws'];
        const res = await fetchFirstOk(hostsToTry, (h) => `${h}/api/v4/spot/currency_pairs`);
        const items = Array.isArray(res.data) ? res.data : [];
        for (const item of items) {
          if (item.trade_status && item.trade_status !== 'tradable') continue;
          const stepSize = stepFromPrecision(item.amount_precision, 0.0001);
          const tickSize = stepFromPrecision(item.precision, 0.0001);
          const minQty = Number(item.min_base_amount || stepSize) || stepSize;
          const minNotional = Number(item.min_quote_amount || 1) || 1;
          list.push({
            exchange: 'gate',
            pairSymbol: item.id,
            exchangeInstId: item.id,
            baseAsset: String(item.base || '').toUpperCase(),
            quoteAsset: String(item.quote || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'mexc') {
        // MEXC full exchangeInfo covers active spot instruments + precision
        const res = await fetchJsonSafe('https://api.mexc.com/api/v3/exchangeInfo', {}, 14_000);
        for (const item of res.data?.symbols || []) {
          if (item.isSpotTradingAllowed === false) continue;
          if (item.status && item.status !== '1' && item.status !== 'TRADING') continue;
          const stepSize = Number(item.baseSizePrecision || stepFromPrecision(item.baseAssetPrecision, 0.0001)) || 0.0001;
          const tickSize = stepFromPrecision(item.quotePrecision, 0.0001);
          const minQty = Number(item.baseSizePrecision || stepSize) || stepSize;
          const minNotional = Number(item.quoteAmountPrecisionMarket || item.quoteAmountPrecision || 1) || 1;
          list.push({
            exchange: 'mexc',
            pairSymbol: item.symbol,
            exchangeInstId: item.symbol,
            baseAsset: String(item.baseAsset || '').toUpperCase(),
            quoteAsset: String(item.quoteAsset || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'kraken') {
        const res = await fetchJsonSafe('https://api.kraken.com/0/public/AssetPairs', {}, 6500);
        const pairsObj = res.data?.result || {};
        for (const [instId, item] of Object.entries<any>(pairsObj)) {
          if (item.status && item.status !== 'online') continue;
          const wsname = String(item.wsname || '');
          const parts = wsname.includes('/') ? wsname.split('/') : [];
          const baseAsset = parts[0] ? normalizeAssetTicker(parts[0]) : normalizeAssetTicker(String(item.base || ''));
          const quoteAsset = parts[1] ? normalizeAssetTicker(parts[1]) : normalizeAssetTicker(String(item.quote || ''));
          if (!baseAsset || !quoteAsset) continue;
          const stepSize = stepFromPrecision(item.lot_decimals, 0.0001);
          const tickSize = stepFromPrecision(item.pair_decimals, 0.0001);
          const minQty = Number(item.ordermin || stepSize) || stepSize;
          const minNotional = Number(item.costmin || 1) || 1;
          list.push({
            exchange: 'kraken',
            pairSymbol: wsname || `${baseAsset}/${quoteAsset}`,
            exchangeInstId: String(item.altname || instId),
            baseAsset,
            quoteAsset,
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      } else if (exchange === 'coinbase') {
        // Coinbase Exchange public products catalog works globally for spot pair rules
        const res = await fetchJsonSafe('https://api.exchange.coinbase.com/products', {}, 12_000);
        const items = Array.isArray(res.data) ? res.data : [];
        for (const item of items) {
          if (item.status && item.status !== 'online') continue;
          if (item.trading_disabled === true) continue;
          const stepSize = Number(item.base_increment || 0.000001) || 0.000001;
          const tickSize = Number(item.quote_increment || 0.01) || 0.01;
          const minQty = Number(item.base_min_size || stepSize) || stepSize;
          const minNotional = Number(item.min_market_funds || 1) || 1;
          list.push({
            exchange: 'coinbase',
            pairSymbol: item.id,
            exchangeInstId: item.id,
            baseAsset: String(item.base_currency || '').toUpperCase(),
            quoteAsset: String(item.quote_currency || '').toUpperCase(),
            stepSize,
            tickSize,
            minQty,
            minNotional,
          });
        }
      }

      if (list.length > 0) {
        rulesCatalogCache.set(cacheKey, { at: Date.now(), rules: list });
      }
      return list;
    } finally {
      rulesInflight.delete(cacheKey);
    }
  })();

  rulesInflight.set(cacheKey, task);
  return task;
}

const singleRuleCache = new Map<string, { at: number; rules: MultiExchangeSymbolRules }>();

/**
 * Resolves exact trading rules (stepSize, tickSize, minQty, pairSymbol) for a base asset across quote priorities.
 */
export async function getMultiExchangeSymbolRules(
  exchangeRaw: string,
  baseAssetRaw: string,
  preferredQuote?: string,
  isDemo = false
): Promise<MultiExchangeSymbolRules | null> {
  const exchange = normalizeSpotExchange(exchangeRaw);
  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') return null;

  const demoErr = assertDemoSupportedForExchange(exchange, isDemo);
  if (demoErr) return null;

  const base = normalizeAssetTicker(baseAssetRaw);
  if (!base) return null;

  const modeKey = isDemo ? 'demo' : 'live';
  const quotes = buildQuotePreference(exchange, preferredQuote).filter((q) => q !== base);
  const catalogKey = `${exchange}::${modeKey}`;
  const cachedCatalog = rulesCatalogCache.get(catalogKey);

  // 1. Instant hit from warm catalog
  if (cachedCatalog && Date.now() - cachedCatalog.at < RULES_CACHE_TTL_MS && cachedCatalog.rules.length > 0) {
    for (const q of quotes) {
      const found = cachedCatalog.rules.find((r) => r.baseAsset === base && r.quoteAsset === q);
      if (found) return found;
    }
  }

  // 2. Fast-path single-pair check for MEXC & Gate (avoids 2-4MB catalog download on cold calls)
  if (exchange === 'mexc' || exchange === 'gate') {
    const primaryQuote = quotes[0] || 'USDT';
    const srk = `${exchange}::${modeKey}::${base}::${primaryQuote}`;
    const singleCached = singleRuleCache.get(srk);
    if (singleCached && Date.now() - singleCached.at < RULES_CACHE_TTL_MS) {
      return singleCached.rules;
    }

    const topQuotes = quotes.slice(0, 3);
    const probes = await Promise.all(
      topQuotes.map(async (q): Promise<MultiExchangeSymbolRules | null> => {
        if (exchange === 'mexc') {
          const single = await fetchJsonSafe(`https://api.mexc.com/api/v3/exchangeInfo?symbol=${base}${q}`, {}, 5000);
          const item = single.data?.symbols?.[0];
          if (item && item.isSpotTradingAllowed !== false && (!item.status || item.status === '1' || item.status === 'TRADING')) {
            const stepSize = Number(item.baseSizePrecision || stepFromPrecision(item.baseAssetPrecision, 0.0001)) || 0.0001;
            const tickSize = stepFromPrecision(item.quotePrecision, 0.0001);
            return {
              exchange: 'mexc',
              pairSymbol: item.symbol,
              exchangeInstId: item.symbol,
              baseAsset: base,
              quoteAsset: q,
              stepSize,
              tickSize,
              minQty: stepSize,
              minNotional: Number(item.quoteAmountPrecisionMarket || item.quoteAmountPrecision || 1) || 1,
            };
          }
          return null;
        }
        const gateHost = isDemo ? 'https://api-testnet.gateapi.io' : 'https://api.gateio.ws';
        const single = await fetchJsonSafe(`${gateHost}/api/v4/spot/currency_pairs/${base}_${q}`, {}, 5000);
        const item = single.data;
        if (single.ok && item?.id && (!item.trade_status || item.trade_status === 'tradable')) {
          const stepSize = stepFromPrecision(item.amount_precision, 0.0001);
          const tickSize = stepFromPrecision(item.precision, 0.0001);
          return {
            exchange: 'gate',
            pairSymbol: item.id,
            exchangeInstId: item.id,
            baseAsset: String(item.base || base).toUpperCase(),
            quoteAsset: String(item.quote || q).toUpperCase(),
            stepSize,
            tickSize,
            minQty: Number(item.min_base_amount || stepSize) || stepSize,
            minNotional: Number(item.min_quote_amount || 1) || 1,
          };
        }
        return null;
      })
    );

    const winner = probes.find((r): r is MultiExchangeSymbolRules => r !== null);
    if (winner) {
      singleRuleCache.set(srk, { at: Date.now(), rules: winner });
      return winner;
    }
  }

  // 3. Full exchange catalog lookup
  const catalog = await loadExchangeRulesCatalog(exchange, isDemo);
  for (const q of quotes) {
    const found = catalog.find((r) => r.baseAsset === base && r.quoteAsset === q);
    if (found) return found;
  }

  return null;
}

/**
 * Fetches live Spot ticker price for any non-Binance exchange + quote preference.
 */
export async function getMultiExchangeLivePrice(
  exchangeRaw: string,
  baseAssetRaw: string,
  quoteAssetRaw = 'USDT',
  isDemo = false
): Promise<number> {
  const exchange = normalizeSpotExchange(exchangeRaw);
  const base = normalizeAssetTicker(baseAssetRaw);
  const quote = normalizeAssetTicker(quoteAssetRaw || 'USDT');
  if (!base) return 0;
  if (STABLE_QUOTES.has(base) && STABLE_QUOTES.has(quote)) return 1.0;
  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') return 0;

  const ck = `${exchange}::${isDemo ? 'demo' : 'live'}::${base}::${quote}`;
  const cached = priceCache.get(ck);
  if (cached && Date.now() - cached.at < PRICE_CACHE_TTL_MS) return cached.price;

  let price = 0;
  const rules = await getMultiExchangeSymbolRules(exchange, base, quote, isDemo);
  const pair = rules?.pairSymbol;
  const inst = rules?.exchangeInstId;

  if (exchange === 'bybit' && pair) {
    const hosts = isDemo ? ['https://api-demo.bybit.com', 'https://api.bybit.com'] : ['https://api.bybit.com'];
    const r = await fetchFirstOk(hosts, (h) => `${h}/v5/market/tickers?category=spot&symbol=${pair}`);
    price = Number(r.data?.result?.list?.[0]?.lastPrice || 0);
  } else if (exchange === 'okx' && pair) {
    const r = await fetchFirstOk(getOkxHosts(), (h) => `${h}/api/v5/market/ticker?instId=${pair}`, () =>
      isDemo ? { headers: { 'x-simulated-trading': '1' } } : {}
    );
    price = Number(r.data?.data?.[0]?.last || 0);
  } else if (exchange === 'bitget' && pair) {
    const r = await fetchJsonSafe(`https://api.bitget.com/api/v2/spot/market/tickers?symbol=${pair}`);
    price = Number(r.data?.data?.[0]?.lastPr || 0);
  } else if (exchange === 'kucoin' && pair) {
    const hosts = isDemo ? ['https://openapi-sandbox.kucoin.com', 'https://api.kucoin.com'] : ['https://api.kucoin.com'];
    const r = await fetchFirstOk(hosts, (h) => `${h}/api/v1/market/orderbook/level1?symbol=${pair}`);
    price = Number(r.data?.data?.price || 0);
  } else if (exchange === 'gate' && pair) {
    const hosts = isDemo ? ['https://api-testnet.gateapi.io', 'https://api.gateio.ws'] : ['https://api.gateio.ws'];
    const r = await fetchFirstOk(hosts, (h) => `${h}/api/v4/spot/tickers?currency_pair=${pair}`);
    price = Number((Array.isArray(r.data) ? r.data[0]?.last : 0) || 0);
  } else if (exchange === 'mexc') {
    const targetPair = pair || `${base}${quote}`;
    const r = await fetchJsonSafe(`https://api.mexc.com/api/v3/ticker/price?symbol=${targetPair}`);
    price = Number(r.data?.price || 0);
  } else if (exchange === 'kraken') {
    const targetInst = inst || `${base === 'BTC' ? 'XBT' : base}${quote}`;
    const r = await fetchJsonSafe(`https://api.kraken.com/0/public/Ticker?pair=${encodeURIComponent(targetInst)}`);
    const firstKey = Object.keys(r.data?.result || {})[0];
    if (firstKey) price = Number(r.data.result[firstKey]?.c?.[0] || 0);
  } else if (exchange === 'coinbase') {
    const targetPair = pair || `${base}-${quote === 'USDT' ? 'USD' : quote}`;
    const r = await fetchJsonSafe(`https://api.exchange.coinbase.com/products/${targetPair}/ticker`);
    price = Number(r.data?.price || 0);
  }

  if (Number.isFinite(price) && price > 0) {
    priceCache.set(ck, { at: Date.now(), price });
    return price;
  }
  return 0;
}

/**
 * Fetches Spot wallet balances for any non-Binance exchange using strict Demo/Live isolation.
 */
export async function getMultiExchangeAssetBalances(
  creds: ExchangeCredentialInput
): Promise<{ ok: boolean; mode: 'live' | 'demo'; host: string; balances: MultiExchangeBalanceItem[]; accountType: string; error?: string }> {
  const exchange = normalizeSpotExchange(creds.exchange);
  const cleanKey = (creds.apiKey || '').trim();
  const cleanSecret = (creds.secret || '').trim();
  const cleanPass = (creds.passphrase || '').trim();

  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') {
    return { ok: false, mode: creds.isDemo ? 'demo' : 'live', host: '', balances: [], accountType: 'UNSUPPORTED', error: `Unsupported exchange: ${creds.exchange}` };
  }
  if (!cleanKey || !cleanSecret) {
    return { ok: false, mode: creds.isDemo ? 'demo' : 'live', host: '', balances: [], accountType: 'UNAUTHENTICATED', error: 'API key and secret are required.' };
  }

  const demoErr = assertDemoSupportedForExchange(exchange, creds.isDemo);
  if (demoErr) {
    return { ok: false, mode: 'demo', host: '', balances: [], accountType: 'DEMO_UNSUPPORTED', error: demoErr };
  }

  if ((exchange === 'okx' || exchange === 'bitget' || exchange === 'kucoin') && !cleanPass) {
    return {
      ok: false,
      mode: creds.isDemo ? 'demo' : 'live',
      host: '',
      balances: [],
      accountType: 'MISSING_PASSPHRASE',
      error: `${exchange.toUpperCase()} requires an API Passphrase. Update your API Key connection in Exchange -> API Keys.`,
    };
  }

  const modeScope = creds.isDemo === true ? 'demo' : creds.isDemo === false ? 'live' : 'auto';
  const epKey = getEndpointCacheKey(exchange, modeScope, cleanKey, cleanSecret);
  const cachedEp = verifiedEndpointCache.get(epKey);
  const hostsList =
    cachedEp && Date.now() - cachedEp.updatedAt < ENDPOINT_CACHE_TTL_MS
      ? [{ host: cachedEp.host, mode: cachedEp.mode }]
      : getExchangeHosts(exchange, creds.isDemo);

  let lastErr = `Unable to reach ${exchange.toUpperCase()} Spot balance API.`;

  for (const target of hostsList) {
    const isDemoTarget = target.mode === 'demo';
    try {
      if (exchange === 'bybit') {
        const res = await fetchJsonSafe(`${target.host}/v5/account/wallet-balance?accountType=UNIFIED`, {
          headers: buildBybitHeaders(cleanKey, cleanSecret, 'accountType=UNIFIED'),
        });
        if (res.ok && res.data?.retCode === 0) {
          const coins = res.data?.result?.list?.[0]?.coin || [];
          const balances: MultiExchangeBalanceItem[] = coins
            .map((c: any) => {
              const wallet = parseFloat(c.walletBalance || c.equity || '0') || 0;
              const locked = parseFloat(c.locked || '0') || 0;
              const freeRaw = c.free !== undefined && c.free !== '' ? parseFloat(c.free) : parseFloat(c.availableToWithdraw || '');
              const free = Number.isFinite(freeRaw) ? Math.max(0, freeRaw) : Math.max(0, wallet - locked);
              const total = Math.max(wallet, free + locked);
              return { asset: String(c.coin || '').toUpperCase(), free, locked, total };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'BYBIT_UNIFIED_SPOT' };
        }
        // Fallback to classic SPOT coin balance query if account is Classic instead of Unified
        const spotRes = await fetchJsonSafe(`${target.host}/v5/asset/transfer/query-account-coins-balance?accountType=SPOT`, {
          headers: buildBybitHeaders(cleanKey, cleanSecret, 'accountType=SPOT'),
        });
        if (spotRes.ok && spotRes.data?.retCode === 0) {
          const coins = spotRes.data?.result?.balance || [];
          const balances: MultiExchangeBalanceItem[] = coins
            .map((c: any) => {
              const wallet = parseFloat(c.walletBalance || '0') || 0;
              const free = parseFloat(c.transferBalance || c.walletBalance || '0') || 0;
              const locked = Math.max(0, wallet - free);
              return { asset: String(c.coin || '').toUpperCase(), free, locked, total: wallet };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'BYBIT_CLASSIC_SPOT' };
        }
        lastErr = res.data?.retMsg || spotRes.data?.retMsg || lastErr;
      } else if (exchange === 'okx') {
        const path = '/api/v5/account/balance';
        const res = await fetchJsonSafe(`${target.host}${path}`, {
          headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'GET', path, '', isDemoTarget),
        });
        if (res.ok && res.data?.code === '0') {
          const details = res.data?.data?.[0]?.details || [];
          const balances: MultiExchangeBalanceItem[] = details
            .map((d: any) => {
              const free = parseFloat(d.availBal || d.cashBal || '0') || 0;
              const locked = parseFloat(d.frozenBal || '0') || 0;
              const total = Math.max(parseFloat(d.cashBal || d.eq || '0') || 0, free + locked);
              return { asset: String(d.ccy || '').toUpperCase(), free, locked, total };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'OKX_SPOT' };
        }
        lastErr = res.data?.msg || res.data?.error || lastErr;
        if (res.status === 401) break;
      } else if (exchange === 'bitget') {
        const path = '/api/v2/spot/account/assets';
        const res = await fetchJsonSafe(`${target.host}${path}`, {
          headers: buildBitgetHeaders(cleanKey, cleanSecret, cleanPass, 'GET', path, '', isDemoTarget),
        });
        if (res.ok && res.data?.code === '00000') {
          const items = Array.isArray(res.data?.data) ? res.data.data : [];
          const balances: MultiExchangeBalanceItem[] = items
            .map((c: any) => {
              const free = parseFloat(c.available || '0') || 0;
              const locked = (parseFloat(c.locked || '0') || 0) + (parseFloat(c.frozen || '0') || 0);
              return { asset: String(c.coin || '').toUpperCase(), free, locked, total: free + locked };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'BITGET_SPOT' };
        }
        lastErr = res.data?.msg || lastErr;
      } else if (exchange === 'kucoin') {
        const path = '/api/v1/accounts?type=trade';
        const res = await fetchJsonSafe(`${target.host}${path}`, {
          headers: buildKucoinHeaders(cleanKey, cleanSecret, cleanPass, 'GET', path, ''),
        });
        if (res.ok && res.data?.code === '200000') {
          const items = Array.isArray(res.data?.data) ? res.data.data : [];
          const byAsset = new Map<string, MultiExchangeBalanceItem>();
          for (const c of items) {
            const asset = String(c.currency || '').toUpperCase();
            if (!asset) continue;
            const free = parseFloat(c.available || '0') || 0;
            const locked = parseFloat(c.holds || '0') || 0;
            const total = Math.max(parseFloat(c.balance || '0') || 0, free + locked);
            if (total <= 0) continue;
            const prev = byAsset.get(asset);
            if (prev) {
              prev.free += free;
              prev.locked += locked;
              prev.total += total;
            } else {
              byAsset.set(asset, { asset, free, locked, total });
            }
          }
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances: Array.from(byAsset.values()), accountType: 'KUCOIN_SPOT' };
        }
        lastErr = res.data?.msg || lastErr;
      } else if (exchange === 'gate') {
        const fullPath = '/api/v4/spot/accounts';
        const res = await fetchJsonSafe(`${target.host}${fullPath}`, {
          headers: buildGateHeaders(cleanKey, cleanSecret, 'GET', fullPath, '', ''),
        });
        if (res.ok && Array.isArray(res.data)) {
          const balances: MultiExchangeBalanceItem[] = res.data
            .map((c: any) => {
              const free = parseFloat(c.available || '0') || 0;
              const locked = parseFloat(c.locked || '0') || 0;
              return { asset: String(c.currency || '').toUpperCase(), free, locked, total: free + locked };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'GATE_SPOT' };
        }
        lastErr = res.data?.message || res.data?.label || lastErr;
      } else if (exchange === 'mexc') {
        const qs = signMexcQuery(cleanSecret, { recvWindow: 5000, timestamp: Date.now() });
        const res = await fetchJsonSafe(`${target.host}/api/v3/account?${qs}`, {
          headers: { 'X-MEXC-APIKEY': cleanKey },
        });
        if (res.ok && Array.isArray(res.data?.balances)) {
          const balances: MultiExchangeBalanceItem[] = res.data.balances
            .map((c: any) => {
              const free = parseFloat(c.free || '0') || 0;
              const locked = parseFloat(c.locked || '0') || 0;
              return { asset: String(c.asset || '').toUpperCase(), free, locked, total: free + locked };
            })
            .filter((b: MultiExchangeBalanceItem) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'MEXC_SPOT' };
        }
        lastErr = res.data?.msg || lastErr;
      } else if (exchange === 'kraken') {
        // BalanceEx exposes hold_trade accurately; fall back to Balance if unavailable
        const exPath = '/0/private/BalanceEx';
        const nonceEx = nextKrakenNonce();
        const bodyEx = new URLSearchParams({ nonce: nonceEx }).toString();
        const resEx = await fetchJsonSafe(`${target.host}${exPath}`, {
          method: 'POST',
          headers: buildKrakenHeaders(cleanKey, cleanSecret, exPath, nonceEx, bodyEx),
          body: bodyEx,
        });
        if (resEx.ok && (!resEx.data?.error || resEx.data.error.length === 0) && resEx.data?.result) {
          const balances: MultiExchangeBalanceItem[] = Object.entries<any>(resEx.data.result)
            .map(([rawAsset, info]) => {
              const total = parseFloat(info?.balance || '0') || 0;
              const locked = parseFloat(info?.hold_trade || '0') || 0;
              const free = Math.max(0, total - locked);
              return { asset: normalizeAssetTicker(rawAsset), free, locked, total };
            })
            .filter((b) => b.total > 0);
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances, accountType: 'KRAKEN_SPOT' };
        }
        lastErr = resEx.data?.error?.[0] || resEx.data?.error || lastErr;
      } else if (exchange === 'coinbase') {
        const pathNoQuery = '/api/v3/brokerage/accounts';
        const res = await fetchJsonSafe(`${target.host}${pathNoQuery}?limit=250`, {
          headers: buildCoinbaseHeaders(cleanKey, cleanSecret, 'GET', target.host, pathNoQuery),
        });
        if (res.ok && Array.isArray(res.data?.accounts)) {
          const byAsset = new Map<string, MultiExchangeBalanceItem>();
          for (const acc of res.data.accounts) {
            const asset = String(acc.currency || '').toUpperCase();
            if (!asset) continue;
            const free = parseFloat(acc.available_balance?.value || '0') || 0;
            const locked = parseFloat(acc.hold?.value || '0') || 0;
            const total = free + locked;
            if (total <= 0) continue;
            const prev = byAsset.get(asset);
            if (prev) {
              prev.free += free;
              prev.locked += locked;
              prev.total += total;
            } else {
              byAsset.set(asset, { asset, free, locked, total });
            }
          }
          verifiedEndpointCache.set(epKey, { host: target.host, mode: target.mode, updatedAt: Date.now() });
          return { ok: true, mode: target.mode, host: target.host, balances: Array.from(byAsset.values()), accountType: 'COINBASE_SPOT' };
        }
        lastErr = res.data?.message || res.data?.error_details || res.data?.error || lastErr;
      }
    } catch (err: any) {
      lastErr = err?.message || lastErr;
    }
  }

  return { ok: false, mode: creds.isDemo ? 'demo' : 'live', host: '', balances: [], accountType: 'FAILED', error: lastErr };
}

/**
 * Verifies API credentials and auto-detects Demo vs Live mode cleanly (respecting strict mode constraints when provided).
 */
export async function verifyMultiExchangeAccount(creds: ExchangeCredentialInput): Promise<MultiExchangeVerifyResult> {
  const exchange = normalizeSpotExchange(creds.exchange);
  const demoErr = assertDemoSupportedForExchange(exchange as SupportedSpotExchangeId, creds.isDemo);
  if (demoErr) {
    return { valid: false, exchange, detectedMode: 'demo', permissions: [], balancesCount: 0, topAssets: [], error: demoErr };
  }

  const res = await getMultiExchangeAssetBalances(creds);
  if (!res.ok) {
    return {
      valid: false,
      exchange,
      detectedMode: res.mode,
      permissions: [],
      balancesCount: 0,
      topAssets: [],
      error: res.error || `${exchange.toUpperCase()} credential verification failed.`,
    };
  }

  return {
    valid: true,
    exchange,
    detectedMode: res.mode,
    accountType: res.accountType,
    permissions: ['SPOT'],
    balancesCount: res.balances.length,
    topAssets: res.balances.slice(0, 15),
  };
}

/**
 * Resolves verified host + strict mode for an exchange credential without cross-contaminating Demo and Live.
 */
async function resolveTargetHost(creds: ExchangeCredentialInput): Promise<{ host: string; mode: 'live' | 'demo'; error?: string } | null> {
  const exchange = normalizeSpotExchange(creds.exchange);
  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') return null;

  const demoErr = assertDemoSupportedForExchange(exchange, creds.isDemo);
  if (demoErr) return { host: '', mode: 'demo', error: demoErr };

  const modeScope = creds.isDemo === true ? 'demo' : creds.isDemo === false ? 'live' : 'auto';
  const epKey = getEndpointCacheKey(exchange, modeScope, creds.apiKey, creds.secret);
  const cached = verifiedEndpointCache.get(epKey);
  if (cached && Date.now() - cached.updatedAt < ENDPOINT_CACHE_TTL_MS) {
    // Defense-in-depth check: never return a mismatched cached mode
    if (creds.isDemo === true && cached.mode !== 'demo') return null;
    if (creds.isDemo === false && cached.mode !== 'live') return null;
    return { host: cached.host, mode: cached.mode };
  }

  const bal = await getMultiExchangeAssetBalances(creds);
  if (!bal.ok || !bal.host) {
    return { host: '', mode: creds.isDemo ? 'demo' : 'live', error: bal.error };
  }
  return { host: bal.host, mode: bal.mode };
}

/**
 * Fetches all currently open Spot orders (plus algo/TP/SL orders where separate) for any non-Binance exchange.
 */
export async function getMultiExchangeOpenOrders(
  creds: ExchangeCredentialInput,
  filterSymbolPair?: string
): Promise<{ ok: boolean; orders: MultiExchangeOpenOrder[]; error?: string }> {
  const exchange = normalizeSpotExchange(creds.exchange);
  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') {
    return { ok: false, orders: [], error: `Unsupported exchange: ${creds.exchange}` };
  }

  const cleanKey = (creds.apiKey || '').trim();
  const cleanSecret = (creds.secret || '').trim();
  const cleanPass = (creds.passphrase || '').trim();
  const target = await resolveTargetHost(creds);
  if (!target || !target.host) {
    return { ok: false, orders: [], error: target?.error || 'Could not authenticate exchange endpoint.' };
  }

  const isDemo = target.mode === 'demo';
  const orders: MultiExchangeOpenOrder[] = [];

  try {
    if (exchange === 'bybit') {
      const qs = filterSymbolPair ? `category=spot&symbol=${filterSymbolPair}&openOnly=0&limit=50` : 'category=spot&openOnly=0&limit=50';
      const [regRes, tpslRes] = await Promise.all([
        fetchJsonSafe(`${target.host}/v5/order/realtime?${qs}`, {
          headers: buildBybitHeaders(cleanKey, cleanSecret, qs),
        }),
        fetchJsonSafe(`${target.host}/v5/order/realtime?${qs}&orderFilter=tpslOrder`, {
          headers: buildBybitHeaders(cleanKey, cleanSecret, `${qs}&orderFilter=tpslOrder`),
        }),
      ]);
      const seenIds = new Set<string>();
      const allRaw = [...(regRes.data?.result?.list || []), ...(tpslRes.data?.result?.list || [])];
      for (const o of allRaw) {
        const oid = String(o.orderId || '');
        if (!oid || seenIds.has(oid)) continue;
        seenIds.add(oid);
        const { base, quote } = splitPairSymbol(o.symbol);
        orders.push({
          orderId: oid,
          symbol: String(o.symbol),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.orderType || 'LIMIT').toUpperCase(),
          status: String(o.orderStatus || 'NEW').toUpperCase(),
          price: parseFloat(o.price || o.triggerPrice || '0') || 0,
          origQty: parseFloat(o.qty || '0') || 0,
          executedQty: parseFloat(o.cumExecQty || '0') || 0,
          isAlgo: o.orderFilter === 'tpslOrder',
          raw: o,
        });
      }
    } else if (exchange === 'okx') {
      const regPath = filterSymbolPair
        ? `/api/v5/trade/orders-pending?instType=SPOT&instId=${filterSymbolPair}`
        : '/api/v5/trade/orders-pending?instType=SPOT';
      const algoPath = filterSymbolPair
        ? `/api/v5/trade/orders-algo-pending?instType=SPOT&ordType=conditional,oco,trigger&instId=${filterSymbolPair}`
        : '/api/v5/trade/orders-algo-pending?instType=SPOT&ordType=conditional,oco,trigger';

      const [regRes, algoRes] = await Promise.all([
        fetchJsonSafe(`${target.host}${regPath}`, {
          headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'GET', regPath, '', isDemo),
        }),
        fetchJsonSafe(`${target.host}${algoPath}`, {
          headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'GET', algoPath, '', isDemo),
        }),
      ]);

      for (const o of regRes.data?.data || []) {
        const { base, quote } = splitPairSymbol(o.instId);
        orders.push({
          orderId: String(o.ordId),
          symbol: String(o.instId),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.ordType || 'limit').toUpperCase(),
          status: String(o.state || 'live').toUpperCase(),
          price: parseFloat(o.px || '0') || 0,
          origQty: parseFloat(o.sz || '0') || 0,
          executedQty: parseFloat(o.fillSz || o.accFillSz || '0') || 0,
          isAlgo: false,
          raw: o,
        });
      }
      for (const o of algoRes.data?.data || []) {
        const { base, quote } = splitPairSymbol(o.instId);
        orders.push({
          orderId: String(o.algoId),
          symbol: String(o.instId),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.ordType || 'OCO').toUpperCase(),
          status: String(o.state || 'live').toUpperCase(),
          price: parseFloat(o.tpOrdPx || o.tpTriggerPx || o.slTriggerPx || '0') || 0,
          origQty: parseFloat(o.sz || '0') || 0,
          executedQty: 0,
          isAlgo: true,
          raw: o,
        });
      }
    } else if (exchange === 'bitget') {
      const regPath = filterSymbolPair
        ? `/api/v2/spot/trade/unfilled-orders?symbol=${filterSymbolPair}`
        : '/api/v2/spot/trade/unfilled-orders';
      const planPath = filterSymbolPair
        ? `/api/v2/spot/trade/current-plan-order?symbol=${filterSymbolPair}&limit=100`
        : '/api/v2/spot/trade/current-plan-order?limit=100';

      const [regRes, planRes] = await Promise.all([
        fetchJsonSafe(`${target.host}${regPath}`, {
          headers: buildBitgetHeaders(cleanKey, cleanSecret, cleanPass, 'GET', regPath, '', isDemo),
        }),
        fetchJsonSafe(`${target.host}${planPath}`, {
          headers: buildBitgetHeaders(cleanKey, cleanSecret, cleanPass, 'GET', planPath, '', isDemo),
        }),
      ]);

      for (const o of regRes.data?.data || []) {
        const { base, quote } = splitPairSymbol(o.symbol);
        orders.push({
          orderId: String(o.orderId),
          symbol: String(o.symbol),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.orderType || 'LIMIT').toUpperCase(),
          status: String(o.status || 'live').toUpperCase(),
          price: parseFloat(o.price || o.priceAvg || '0') || 0,
          origQty: parseFloat(o.size || '0') || 0,
          executedQty: parseFloat(o.baseVolume || '0') || 0,
          isAlgo: false,
          raw: o,
        });
      }
      const planList = Array.isArray(planRes.data?.data?.orderList)
        ? planRes.data.data.orderList
        : Array.isArray(planRes.data?.data)
        ? planRes.data.data
        : [];
      for (const o of planList) {
        const { base, quote } = splitPairSymbol(o.symbol);
        orders.push({
          orderId: String(o.orderId),
          symbol: String(o.symbol),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.planType || 'PLAN').toUpperCase(),
          status: 'LIVE',
          price: parseFloat(o.triggerPrice || o.executePrice || '0') || 0,
          origQty: parseFloat(o.size || '0') || 0,
          executedQty: 0,
          isAlgo: true,
          raw: o,
        });
      }
    } else if (exchange === 'kucoin') {
      const regPath = filterSymbolPair ? `/api/v1/orders?status=active&symbol=${filterSymbolPair}` : '/api/v1/orders?status=active';
      const stopPath = filterSymbolPair ? `/api/v1/stop-order?status=active&symbol=${filterSymbolPair}` : '/api/v1/stop-order?status=active';
      const [regRes, stopRes] = await Promise.all([
        fetchJsonSafe(`${target.host}${regPath}`, {
          headers: buildKucoinHeaders(cleanKey, cleanSecret, cleanPass, 'GET', regPath, ''),
        }),
        fetchJsonSafe(`${target.host}${stopPath}`, {
          headers: buildKucoinHeaders(cleanKey, cleanSecret, cleanPass, 'GET', stopPath, ''),
        }),
      ]);
      for (const o of regRes.data?.data?.items || []) {
        const { base, quote } = splitPairSymbol(o.symbol);
        orders.push({
          orderId: String(o.id),
          symbol: String(o.symbol),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.type || 'LIMIT').toUpperCase(),
          status: 'ACTIVE',
          price: parseFloat(o.price || '0') || 0,
          origQty: parseFloat(o.size || '0') || 0,
          executedQty: parseFloat(o.dealSize || '0') || 0,
          isAlgo: false,
          raw: o,
        });
      }
      for (const o of stopRes.data?.data?.items || []) {
        const { base, quote } = splitPairSymbol(o.symbol);
        orders.push({
          orderId: String(o.id),
          symbol: String(o.symbol),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.stop || 'STOP').toUpperCase(),
          status: 'ACTIVE',
          price: parseFloat(o.stopPrice || o.price || '0') || 0,
          origQty: parseFloat(o.size || '0') || 0,
          executedQty: 0,
          isAlgo: true,
          raw: o,
        });
      }
    } else if (exchange === 'gate') {
      const regPath = '/api/v4/spot/open_orders';
      const pricePath = '/api/v4/spot/price_orders';
      const [regRes, priceRes] = await Promise.all([
        fetchJsonSafe(`${target.host}${regPath}`, {
          headers: buildGateHeaders(cleanKey, cleanSecret, 'GET', regPath, '', ''),
        }),
        fetchJsonSafe(`${target.host}${pricePath}?status=open`, {
          headers: buildGateHeaders(cleanKey, cleanSecret, 'GET', pricePath, 'status=open', ''),
        }),
      ]);
      for (const group of Array.isArray(regRes.data) ? regRes.data : []) {
        for (const o of group.orders || []) {
          if (filterSymbolPair && o.currency_pair !== filterSymbolPair) continue;
          const { base, quote } = splitPairSymbol(o.currency_pair);
          orders.push({
            orderId: String(o.id),
            symbol: String(o.currency_pair),
            baseAsset: base,
            quoteAsset: quote,
            side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
            type: String(o.type || 'LIMIT').toUpperCase(),
            status: String(o.status || 'OPEN').toUpperCase(),
            price: parseFloat(o.price || '0') || 0,
            origQty: parseFloat(o.amount || '0') || 0,
            executedQty: parseFloat(o.filled_amount || '0') || 0,
            isAlgo: false,
            raw: o,
          });
        }
      }
      for (const o of Array.isArray(priceRes.data) ? priceRes.data : []) {
        if (filterSymbolPair && o.market !== filterSymbolPair) continue;
        const { base, quote } = splitPairSymbol(o.market);
        orders.push({
          orderId: String(o.id),
          symbol: String(o.market),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.put?.side || 'SELL').toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: 'TRIGGER',
          status: 'OPEN',
          price: parseFloat(o.trigger?.price || o.put?.price || '0') || 0,
          origQty: parseFloat(o.put?.amount || '0') || 0,
          executedQty: 0,
          isAlgo: true,
          raw: o,
        });
      }
    } else if (exchange === 'mexc') {
      // MEXC v3 openOrders requires `symbol` when queried cleanly per symbol; probe held assets if filterSymbolPair omitted
      const symbolsToCheck: string[] = [];
      if (filterSymbolPair) {
        symbolsToCheck.push(filterSymbolPair.replace(/[\/\-_]/g, '').toUpperCase());
      } else {
        const balRes = await getMultiExchangeAssetBalances(creds);
        for (const b of balRes.balances.slice(0, 12)) {
          if (!STABLE_QUOTES.has(b.asset) && b.locked > 0) {
            symbolsToCheck.push(`${b.asset}USDT`, `${b.asset}USDC`);
          }
        }
      }
      const chunks = await Promise.all(
        Array.from(new Set(symbolsToCheck)).map(async (sym) => {
          const qs = signMexcQuery(cleanSecret, { symbol: sym, recvWindow: 5000, timestamp: Date.now() });
          return fetchJsonSafe(`${target.host}/api/v3/openOrders?${qs}`, {
            headers: { 'X-MEXC-APIKEY': cleanKey },
          });
        })
      );
      for (const r of chunks) {
        for (const o of Array.isArray(r.data) ? r.data : []) {
          const { base, quote } = splitPairSymbol(o.symbol);
          orders.push({
            orderId: String(o.orderId),
            symbol: String(o.symbol),
            baseAsset: base,
            quoteAsset: quote,
            side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
            type: String(o.type || 'LIMIT').toUpperCase(),
            status: String(o.status || 'NEW').toUpperCase(),
            price: parseFloat(o.price || '0') || 0,
            origQty: parseFloat(o.origQty || '0') || 0,
            executedQty: parseFloat(o.executedQty || '0') || 0,
            isAlgo: false,
            raw: o,
          });
        }
      }
    } else if (exchange === 'kraken') {
      const path = '/0/private/OpenOrders';
      const nonce = nextKrakenNonce();
      const body = new URLSearchParams({ nonce, trades: 'true' }).toString();
      const res = await fetchJsonSafe(`${target.host}${path}`, {
        method: 'POST',
        headers: buildKrakenHeaders(cleanKey, cleanSecret, path, nonce, body),
        body,
      });
      const openDict = res.data?.result?.open || {};
      for (const [txid, o] of Object.entries<any>(openDict)) {
        const rawPair = String(o?.descr?.pair || '');
        const { base, quote } = splitPairSymbol(rawPair);
        if (filterSymbolPair) {
          const f = splitPairSymbol(filterSymbolPair);
          if (f.base !== base) continue;
        }
        orders.push({
          orderId: txid,
          symbol: rawPair || `${base}/${quote}`,
          baseAsset: base,
          quoteAsset: quote,
          side: String(o?.descr?.type || '').toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o?.descr?.ordertype || 'LIMIT').toUpperCase(),
          status: String(o?.status || 'OPEN').toUpperCase(),
          price: parseFloat(o?.descr?.price || '0') || 0,
          origQty: parseFloat(o?.vol || '0') || 0,
          executedQty: parseFloat(o?.vol_exec || '0') || 0,
          isAlgo: false,
          raw: o,
        });
      }
    } else if (exchange === 'coinbase') {
      const pathNoQuery = '/api/v3/brokerage/orders/historical/batch';
      const q = filterSymbolPair ? `?order_status=OPEN&product_id=${encodeURIComponent(filterSymbolPair)}&limit=100` : '?order_status=OPEN&limit=100';
      const res = await fetchJsonSafe(`${target.host}${pathNoQuery}${q}`, {
        headers: buildCoinbaseHeaders(cleanKey, cleanSecret, 'GET', target.host, pathNoQuery),
      });
      for (const o of res.data?.orders || []) {
        const { base, quote } = splitPairSymbol(o.product_id);
        const cfg = o.order_configuration || {};
        const limitCfg = cfg.limit_limit_gtc || cfg.limit_limit_gtd || cfg.stop_limit_stop_limit_gtc || {};
        orders.push({
          orderId: String(o.order_id),
          symbol: String(o.product_id),
          baseAsset: base,
          quoteAsset: quote,
          side: String(o.side).toUpperCase() === 'BUY' ? 'BUY' : 'SELL',
          type: String(o.order_type || 'LIMIT').toUpperCase(),
          status: String(o.status || 'OPEN').toUpperCase(),
          price: parseFloat(limitCfg.limit_price || o.average_filled_price || '0') || 0,
          origQty: parseFloat(limitCfg.base_size || '0') || 0,
          executedQty: parseFloat(o.filled_size || '0') || 0,
          isAlgo: o.order_type === 'STOP_LIMIT' || o.order_type === 'BRACKET',
          raw: o,
        });
      }
    }

    return { ok: true, orders };
  } catch (err: any) {
    return { ok: false, orders: [], error: err?.message || 'Failed to inspect open orders.' };
  }
}

/**
 * Cancels one specific open order on any non-Binance exchange.
 */
export async function cancelMultiExchangeOrder(
  creds: ExchangeCredentialInput,
  pairSymbol: string,
  orderId: string,
  isAlgo = false
): Promise<{ success: boolean; error?: string }> {
  const exchange = normalizeSpotExchange(creds.exchange);
  const cleanKey = (creds.apiKey || '').trim();
  const cleanSecret = (creds.secret || '').trim();
  const cleanPass = (creds.passphrase || '').trim();

  const target = await resolveTargetHost(creds);
  if (!target || !target.host) {
    return { success: false, error: target?.error || 'Could not resolve authenticated endpoint.' };
  }
  const isDemo = target.mode === 'demo';

  if (exchange === 'bybit') {
    const body = JSON.stringify({ category: 'spot', symbol: pairSymbol, orderId });
    const res = await fetchJsonSafe(`${target.host}/v5/order/cancel`, {
      method: 'POST',
      headers: buildBybitHeaders(cleanKey, cleanSecret, body),
      body,
    });
    return { success: res.ok && res.data?.retCode === 0, error: res.data?.retMsg };
  }

  if (exchange === 'okx') {
    if (isAlgo) {
      const path = '/api/v5/trade/cancel-algos';
      const body = JSON.stringify([{ algoId: orderId, instId: pairSymbol }]);
      const res = await fetchJsonSafe(`${target.host}${path}`, {
        method: 'POST',
        headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body, isDemo),
        body,
      });
      return { success: res.ok && res.data?.code === '0', error: res.data?.msg || res.data?.data?.[0]?.sMsg };
    }
    const path = '/api/v5/trade/cancel-order';
    const body = JSON.stringify({ instId: pairSymbol, ordId: orderId });
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body, isDemo),
      body,
    });
    return { success: res.ok && res.data?.code === '0', error: res.data?.msg || res.data?.data?.[0]?.sMsg };
  }

  if (exchange === 'bitget') {
    const path = isAlgo ? '/api/v2/spot/trade/cancel-plan-order' : '/api/v2/spot/trade/cancel-order';
    const body = JSON.stringify(isAlgo ? { orderId } : { symbol: pairSymbol, orderId });
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildBitgetHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body, isDemo),
      body,
    });
    return { success: res.ok && res.data?.code === '00000', error: res.data?.msg };
  }

  if (exchange === 'kucoin') {
    const path = isAlgo ? `/api/v1/stop-order/${encodeURIComponent(orderId)}` : `/api/v1/orders/${encodeURIComponent(orderId)}`;
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'DELETE',
      headers: buildKucoinHeaders(cleanKey, cleanSecret, cleanPass, 'DELETE', path, ''),
    });
    return { success: res.ok && res.data?.code === '200000', error: res.data?.msg };
  }

  if (exchange === 'gate') {
    const fullPath = isAlgo
      ? `/api/v4/spot/price_orders/${encodeURIComponent(orderId)}`
      : `/api/v4/spot/orders/${encodeURIComponent(orderId)}`;
    const queryStr = isAlgo ? '' : `currency_pair=${encodeURIComponent(pairSymbol)}`;
    const url = queryStr ? `${target.host}${fullPath}?${queryStr}` : `${target.host}${fullPath}`;
    const res = await fetchJsonSafe(url, {
      method: 'DELETE',
      headers: buildGateHeaders(cleanKey, cleanSecret, 'DELETE', fullPath, queryStr, ''),
    });
    return { success: res.ok, error: res.data?.message || res.data?.label };
  }

  if (exchange === 'mexc') {
    const cleanPair = pairSymbol.replace(/[\/\-_]/g, '').toUpperCase();
    const qs = signMexcQuery(cleanSecret, { symbol: cleanPair, orderId, recvWindow: 5000, timestamp: Date.now() });
    const res = await fetchJsonSafe(`${target.host}/api/v3/order?${qs}`, {
      method: 'DELETE',
      headers: { 'X-MEXC-APIKEY': cleanKey },
    });
    return { success: res.ok && Boolean(res.data?.orderId), error: res.data?.msg };
  }

  if (exchange === 'kraken') {
    const path = '/0/private/CancelOrder';
    const nonce = nextKrakenNonce();
    const body = new URLSearchParams({ nonce, txid: orderId }).toString();
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildKrakenHeaders(cleanKey, cleanSecret, path, nonce, body),
      body,
    });
    return { success: res.ok && (!res.data?.error || res.data.error.length === 0), error: res.data?.error?.[0] };
  }

  if (exchange === 'coinbase') {
    const pathNoQuery = '/api/v3/brokerage/orders/batch_cancel';
    const body = JSON.stringify({ order_ids: [orderId] });
    const res = await fetchJsonSafe(`${target.host}${pathNoQuery}`, {
      method: 'POST',
      headers: buildCoinbaseHeaders(cleanKey, cleanSecret, 'POST', target.host, pathNoQuery, body),
      body,
    });
    const first = res.data?.results?.[0];
    return { success: res.ok && Boolean(first?.success), error: first?.failure_reason || res.data?.message };
  }

  return { success: false, error: `Unsupported exchange cancel: ${exchange}` };
}

/**
 * Selectively cancels pending SELL (TP / SL / Limit Sell / OCO) orders for a base asset on any non-Binance exchange,
 * while strictly leaving all pending BUY orders untouched.
 */
export async function cancelNonBinanceSellOrdersForBase(
  creds: ExchangeCredentialInput,
  baseAssetRaw: string
): Promise<{ cancelledSellOrders: number; preservedBuyOrders: number }> {
  const base = normalizeAssetTicker(baseAssetRaw);
  const openRes = await getMultiExchangeOpenOrders(creds);
  if (!openRes.ok) {
    return { cancelledSellOrders: 0, preservedBuyOrders: 0 };
  }

  const assetOrders = openRes.orders.filter((o) => normalizeAssetTicker(o.baseAsset) === base);
  const sellOrders = assetOrders.filter((o) => o.side === 'SELL');
  const buyOrders = assetOrders.filter((o) => o.side === 'BUY');

  if (sellOrders.length === 0) {
    return { cancelledSellOrders: 0, preservedBuyOrders: buyOrders.length };
  }

  const results = await Promise.all(
    sellOrders.map((o) => cancelMultiExchangeOrder(creds, o.symbol, o.orderId, Boolean(o.isAlgo)))
  );
  const cancelledSellOrders = results.filter((r) => r.success).length;
  return { cancelledSellOrders, preservedBuyOrders: buyOrders.length };
}

/**
 * Places a genuine Spot order (MARKET or LIMIT) on any of the 8 non-Binance exchanges with exact rules and strict Demo/Live separation.
 */
export async function placeMultiExchangeSpotOrder(params: {
  exchange: string;
  apiKey: string;
  secret: string;
  passphrase?: string;
  isDemo?: boolean;
  symbol: string;       // Base asset or pair
  quoteAsset?: string;  // Preferred quote e.g. USDT, USDC, USD
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  quantity: number;
  price?: number;
}): Promise<MultiExchangeOrderResult> {
  const exchange = normalizeSpotExchange(params.exchange);
  const modeLabel: 'live' | 'demo' = params.isDemo === true ? 'demo' : 'live';

  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') {
    return { success: false, exchange, mode: modeLabel, error: `placeMultiExchangeSpotOrder does not handle ${params.exchange}` };
  }

  const demoErr = assertDemoSupportedForExchange(exchange, params.isDemo);
  if (demoErr) {
    return { success: false, exchange, mode: 'demo', error: demoErr };
  }

  const cleanKey = (params.apiKey || '').trim();
  const cleanSecret = (params.secret || '').trim();
  const cleanPass = (params.passphrase || '').trim();

  const target = await resolveTargetHost({
    exchange,
    apiKey: cleanKey,
    secret: cleanSecret,
    passphrase: cleanPass,
    isDemo: params.isDemo,
  });

  if (!target || !target.host) {
    return {
      success: false,
      exchange,
      mode: modeLabel,
      error: target?.error || `Authentication failed on ${exchange.toUpperCase()} (${modeLabel.toUpperCase()}).`,
    };
  }

  const { base, quote: parsedQuote } = splitPairSymbol(params.symbol);
  const preferredQuote = (params.quoteAsset || parsedQuote || 'USDT').toUpperCase();
  const isDemoTarget = target.mode === 'demo';

  const rules = await getMultiExchangeSymbolRules(exchange, base, preferredQuote, isDemoTarget);
  if (!rules) {
    return {
      success: false,
      exchange,
      mode: target.mode,
      error: `No active Spot trading market found on ${exchange.toUpperCase()} (${target.mode.toUpperCase()}) for ${base}/${preferredQuote}.`,
    };
  }

  const refPrice =
    params.price && params.price > 0
      ? params.price
      : await getMultiExchangeLivePrice(exchange, rules.baseAsset, rules.quoteAsset, isDemoTarget);

  const formattedQty = floorQtyToStep(params.quantity, rules.stepSize);
  const qtyNum = parseFloat(formattedQty);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0 || qtyNum < rules.minQty) {
    return {
      success: false,
      exchange,
      mode: target.mode,
      symbol: rules.pairSymbol,
      error: `Quantity ${params.quantity} is below ${exchange.toUpperCase()} minimum lot size (${rules.minQty} ${rules.baseAsset}).`,
    };
  }

  const formattedPrice = params.type === 'LIMIT' && refPrice > 0 ? roundPriceToTick(refPrice, rules.tickSize) : undefined;
  const estNotional = refPrice > 0 ? qtyNum * refPrice : 0;

  if (estNotional > 0 && estNotional < rules.minNotional * 0.99) {
    return {
      success: false,
      exchange,
      mode: target.mode,
      symbol: rules.pairSymbol,
      error: `Order value ($${estNotional.toFixed(2)}) is below ${exchange.toUpperCase()} minimum order value ($${rules.minNotional}).`,
    };
  }

  const quoteDecimals = Math.max(2, countStepDecimals(rules.tickSize));
  const quoteAmountStr = estNotional > 0 ? estNotional.toFixed(Math.min(6, quoteDecimals)).replace(/\.?0+$/, '') : '0';

  if (exchange === 'bybit') {
    const bodyObj: Record<string, any> = {
      category: 'spot',
      symbol: rules.pairSymbol,
      side: params.side === 'BUY' ? 'Buy' : 'Sell',
      orderType: params.type === 'MARKET' ? 'Market' : 'Limit',
      qty: formattedQty,
    };
    if (params.type === 'MARKET') {
      bodyObj.marketUnit = 'baseCoin';
    } else if (formattedPrice) {
      bodyObj.price = formattedPrice;
      bodyObj.timeInForce = 'GTC';
    }
    const body = JSON.stringify(bodyObj);
    const res = await fetchJsonSafe(`${target.host}/v5/order/create`, {
      method: 'POST',
      headers: buildBybitHeaders(cleanKey, cleanSecret, body),
      body,
    });
    if (res.ok && res.data?.retCode === 0 && res.data?.result?.orderId) {
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.result.orderId),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: qtyNum,
        executedPrice: refPrice,
        status: 'FILLED',
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.retMsg || 'Bybit Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'okx') {
    const path = '/api/v5/trade/order';
    const bodyObj: Record<string, any> = {
      instId: rules.pairSymbol,
      tdMode: 'cash',
      side: params.side.toLowerCase(),
      ordType: params.type.toLowerCase(),
      sz: formattedQty,
    };
    if (params.type === 'MARKET') {
      bodyObj.tgtCcy = 'base_ccy';
    } else if (formattedPrice) {
      bodyObj.px = formattedPrice;
    }
    const body = JSON.stringify(bodyObj);
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildOkxHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body, isDemoTarget),
      body,
    });
    const first = res.data?.data?.[0];
    if (res.ok && res.data?.code === '0' && first?.ordId) {
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(first.ordId),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: qtyNum,
        executedPrice: refPrice,
        status: params.type === 'MARKET' ? 'FILLED' : 'NEW',
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: first?.sMsg || res.data?.msg || 'OKX Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'bitget') {
    const path = '/api/v2/spot/trade/place-order';
    const isMarketBuy = params.type === 'MARKET' && params.side === 'BUY';
    const bodyObj: Record<string, any> = {
      symbol: rules.pairSymbol,
      side: params.side.toLowerCase(),
      orderType: params.type.toLowerCase(),
      force: params.type === 'MARKET' ? 'ioc' : 'gtc',
      size: isMarketBuy ? quoteAmountStr : formattedQty,
    };
    if (params.type === 'LIMIT' && formattedPrice) {
      bodyObj.price = formattedPrice;
    }
    const body = JSON.stringify(bodyObj);
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildBitgetHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body, isDemoTarget),
      body,
    });
    if (res.ok && res.data?.code === '00000' && res.data?.data?.orderId) {
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.data.orderId),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: qtyNum,
        executedPrice: refPrice,
        status: params.type === 'MARKET' ? 'FILLED' : 'NEW',
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.msg || 'Bitget Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'kucoin') {
    const path = '/api/v1/orders';
    const bodyObj: Record<string, any> = {
      clientOid: crypto.randomUUID(),
      side: params.side.toLowerCase(),
      symbol: rules.pairSymbol,
      type: params.type.toLowerCase(),
      size: formattedQty,
    };
    if (params.type === 'LIMIT' && formattedPrice) {
      bodyObj.price = formattedPrice;
      bodyObj.timeInForce = 'GTC';
    }
    const body = JSON.stringify(bodyObj);
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildKucoinHeaders(cleanKey, cleanSecret, cleanPass, 'POST', path, body),
      body,
    });
    if (res.ok && res.data?.code === '200000' && res.data?.data?.orderId) {
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.data.orderId),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: qtyNum,
        executedPrice: refPrice,
        status: params.type === 'MARKET' ? 'FILLED' : 'NEW',
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.msg || 'KuCoin Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'gate') {
    const fullPath = '/api/v4/spot/orders';
    const isMarketBuy = params.type === 'MARKET' && params.side === 'BUY';
    const bodyObj: Record<string, any> = {
      currency_pair: rules.pairSymbol,
      type: params.type.toLowerCase(),
      side: params.side.toLowerCase(),
      amount: isMarketBuy ? quoteAmountStr : formattedQty,
      time_in_force: params.type === 'MARKET' ? 'ioc' : 'gtc',
      account: 'spot',
    };
    if (params.type === 'LIMIT' && formattedPrice) {
      bodyObj.price = formattedPrice;
    }
    const body = JSON.stringify(bodyObj);
    const res = await fetchJsonSafe(`${target.host}${fullPath}`, {
      method: 'POST',
      headers: buildGateHeaders(cleanKey, cleanSecret, 'POST', fullPath, '', body),
      body,
    });
    if (res.ok && res.data?.id) {
      const filledAmt = parseFloat(res.data?.filled_amount || formattedQty) || qtyNum;
      const fillPrice = parseFloat(res.data?.avg_deal_price || res.data?.fill_price || '0') || refPrice;
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.id),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: filledAmt,
        executedPrice: fillPrice,
        status: String(res.data.status || 'CLOSED').toUpperCase(),
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.message || res.data?.label || 'Gate.io Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'mexc') {
    const queryObj: Record<string, string | number> = {
      symbol: rules.pairSymbol,
      side: params.side,
      type: params.type,
      quantity: formattedQty,
      recvWindow: 5000,
      timestamp: Date.now(),
    };
    if (params.type === 'LIMIT' && formattedPrice) {
      queryObj.price = formattedPrice;
      queryObj.timeInForce = 'GTC';
    }
    const qs = signMexcQuery(cleanSecret, queryObj);
    const res = await fetchJsonSafe(`${target.host}/api/v3/order?${qs}`, {
      method: 'POST',
      headers: { 'X-MEXC-APIKEY': cleanKey },
    });
    if (res.ok && res.data?.orderId) {
      const execQty = parseFloat(res.data?.executedQty || formattedQty) || qtyNum;
      const cQuote = parseFloat(res.data?.cummulativeQuoteQty || '0') || 0;
      const execPrice = execQty > 0 && cQuote > 0 ? cQuote / execQty : refPrice;
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.orderId),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: execQty,
        executedPrice: execPrice,
        status: String(res.data.status || 'FILLED').toUpperCase(),
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.msg || 'MEXC Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'kraken') {
    const path = '/0/private/AddOrder';
    const nonce = nextKrakenNonce();
    const formObj: Record<string, string> = {
      nonce,
      pair: rules.exchangeInstId,
      type: params.side.toLowerCase(),
      ordertype: params.type.toLowerCase(),
      volume: formattedQty,
    };
    if (params.type === 'LIMIT' && formattedPrice) {
      formObj.price = formattedPrice;
    }
    const body = new URLSearchParams(formObj).toString();
    const res = await fetchJsonSafe(`${target.host}${path}`, {
      method: 'POST',
      headers: buildKrakenHeaders(cleanKey, cleanSecret, path, nonce, body),
      body,
    });
    if (res.ok && (!res.data?.error || res.data.error.length === 0) && res.data?.result?.txid?.[0]) {
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(res.data.result.txid[0]),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: qtyNum,
        executedPrice: refPrice,
        status: params.type === 'MARKET' ? 'FILLED' : 'NEW',
        rawResponse: res.data,
      };
    }
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: res.data?.error?.[0] || 'Kraken Spot order failed.', rawResponse: res.data };
  }

  if (exchange === 'coinbase') {
    const pathNoQuery = '/api/v3/brokerage/orders';
    const orderConfig =
      params.type === 'MARKET'
        ? params.side === 'BUY'
          ? { market_market_ioc: { quote_size: quoteAmountStr } }
          : { market_market_ioc: { base_size: formattedQty } }
        : { limit_limit_gtc: { base_size: formattedQty, limit_price: formattedPrice || String(refPrice), post_only: false } };

    const body = JSON.stringify({
      client_order_id: crypto.randomUUID(),
      product_id: rules.pairSymbol,
      side: params.side,
      order_configuration: orderConfig,
    });
    const res = await fetchJsonSafe(`${target.host}${pathNoQuery}`, {
      method: 'POST',
      headers: buildCoinbaseHeaders(cleanKey, cleanSecret, 'POST', target.host, pathNoQuery, body),
      body,
    });

    const oid = res.data?.success_response?.order_id || res.data?.order_id;
    if (res.ok && res.data?.success !== false && oid) {
      let execQty = qtyNum;
      let execPrice = refPrice;
      // Quick fill inspect with 1.8s budget
      const fillPath = `/api/v3/brokerage/orders/historical/${encodeURIComponent(oid)}`;
      const fillRes = await fetchJsonSafe(
        `${target.host}${fillPath}`,
        { headers: buildCoinbaseHeaders(cleanKey, cleanSecret, 'GET', target.host, fillPath) },
        1800
      );
      const ord = fillRes.data?.order;
      if (ord) {
        const fq = parseFloat(ord.filled_size || '0');
        const fp = parseFloat(ord.average_filled_price || '0');
        if (fq > 0) execQty = fq;
        if (fp > 0) execPrice = fp;
      }
      return {
        success: true,
        exchange,
        mode: target.mode,
        orderId: String(oid),
        symbol: rules.pairSymbol,
        side: params.side,
        type: params.type,
        executedQty: execQty,
        executedPrice: execPrice,
        status: params.type === 'MARKET' ? 'FILLED' : 'NEW',
        rawResponse: res.data,
      };
    }

    const errMsg =
      res.data?.error_response?.preview_failure_reason ||
      res.data?.error_response?.message ||
      res.data?.message ||
      'Coinbase Spot order failed.';
    return { success: false, exchange, mode: target.mode, symbol: rules.pairSymbol, error: errMsg, rawResponse: res.data };
  }

  return { success: false, exchange, mode: target.mode, error: `Unsupported exchange: ${exchange}` };
}

/**
 * Fetches full Spot account overview (balances + open orders + live prices) for any non-Binance exchange in strict Demo/Live mode.
 */
export async function fetchNonBinanceSpotOverview(
  creds: ExchangeCredentialInput
): Promise<{ overview: MultiExchangeSpotOverview | null; error?: string }> {
  const exchange = normalizeSpotExchange(creds.exchange);
  if (!isSupportedSpotExchange(exchange) || exchange === 'binance') {
    return { overview: null, error: `Unsupported exchange: ${creds.exchange}` };
  }

  const balRes = await getMultiExchangeAssetBalances(creds);
  if (!balRes.ok) {
    return { overview: null, error: balRes.error };
  }

  const ordRes = await getMultiExchangeOpenOrders({ ...creds, isDemo: balRes.mode === 'demo' });
  const livePrices: Record<string, number> = { USDT: 1, USDC: 1, USD: 1, FDUSD: 1, EUR: 1.08 };

  const nonStables = balRes.balances
    .filter((b) => !STABLE_QUOTES.has(b.asset) && b.total > 0)
    .slice(0, 20);

  await Promise.all(
    nonStables.map(async (b) => {
      const prefQuote = exchange === 'coinbase' || exchange === 'kraken' ? 'USD' : 'USDT';
      const p = await getMultiExchangeLivePrice(exchange, b.asset, prefQuote, balRes.mode === 'demo');
      if (p > 0) {
        livePrices[b.asset] = p;
        livePrices[`${b.asset}${prefQuote}`] = p;
        livePrices[`${b.asset}/${prefQuote}`] = p;
      }
    })
  );

  return {
    overview: {
      exchange,
      mode: balRes.mode,
      accountType: balRes.accountType,
      balances: balRes.balances,
      openOrders: ordRes.orders || [],
      livePrices,
    },
  };
}
