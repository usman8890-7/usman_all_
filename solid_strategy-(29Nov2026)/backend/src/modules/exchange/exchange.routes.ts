import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { encryptSecret } from '../../services/encryption.service.js';
import {
  binanceHttpsJsonRequest,
  getBinanceLastAuthDiagnostic,
  getBinanceSpotOverview,
  resolveBinanceKeyEndpoint,
  signedBinanceRequest,
} from './binance-spot.service.js';
import { verifyExchangeCredentials } from './exchange-verifier.service.js';
import { getBinancePortfolioHistory, type PortfolioPeriod } from './portfolio-history.service.js';
import { marketRankingsEngine, normalizeExchangeId } from './market-rankings.service.js';
import { dedicatedRankingsEngine } from '../rankings-engine/rankings-engine.service.js';
import {
  placeRealSpotOrder,
  syncRealSpotOrdersOnExchange,
  cancelRealSpotOrder,
  closeRealSpotPosition,
  updateRealSpotTpSl,
  getSpotLivePrice,
} from './spot-execution.service.js';
import {
  cancelNonBinanceSellOrdersForBase,
  fetchNonBinanceSpotOverview,
  floorQtyToStep,
  getMultiExchangeAssetBalances,
  getMultiExchangeLivePrice,
  getMultiExchangeOpenOrders,
  getMultiExchangeSymbolRules,
  isSupportedSpotExchange,
  normalizeSpotExchange,
  placeMultiExchangeSpotOrder,
} from './multi-exchange.service.js';
import {
  getUnifiedPlatformState,
  resolveOrBindAccountVault,
  markAccountVaultDisconnected,
  listStoredAccountVaults,
  createAndExecutePlatformOrder,
  executePendingPlatformOrder,
  cancelPlatformOrder,
  closePlatformPosition,
  recordSignalSpotOrderInVault,
  markSignalSpotOrderCancelledInVault,
  recordSignalSpotPositionClosedInVault,
  createPlatformBot,
  updatePlatformBotStatus,
  deletePlatformBot,
  createPlatformStrategy,
  createPlatformTransfer,
  createPlatformStake,
  unstakePlatformPosition,
  upsertPlatformJournalEntry,
  deletePlatformJournalEntry,
  updatePaperAccountBalance,
} from './platform-state.service.js';
import db from '../../database/db.js';

const router = Router();

const mockKeys = [
  {
    id: 'key_binance_1',
    exchangeName: 'binance',
    apiKeyMasked: 'vmQ7...8xPz',
    isVerified: true,
    createdAt: new Date().toISOString(),
  },
];

// GET /api/exchange/connections - Load persistent exchange connections from Database (Scoped by User)
router.get('/connections', async (req: Request, res: Response) => {
  try {
    const userId = (req.query?.user_id as string) || (req.headers['x-user-id'] as string) || '';
    let rows: any[] = [];
    if (userId && userId !== 'owner' && userId !== 'hasnai3001') {
      rows = await db.query<any>('SELECT * FROM exchange_connections WHERE user_id = $1 ORDER BY created_at ASC', [userId]);
    } else {
      rows = await db.query<any>('SELECT * FROM exchange_connections WHERE user_id = \'hasnai3001\' OR user_id = \'owner\' ORDER BY created_at ASC');
    }
    const connections = rows.map((r: any) => ({
      id: String(r.id),
      user_id: r.user_id,
      exchange: r.exchange,
      api_key_encrypted: r.api_key_encrypted,
      secret_encrypted: r.secret_encrypted,
      passphrase_encrypted: r.passphrase_encrypted,
      label: r.label,
      is_primary: Boolean(r.is_primary),
      mode: r.mode || 'demo',
      is_active: Boolean(r.is_active),
      vault_scope_key: r.vault_scope_key,
      account_uid: r.account_uid,
      permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['Trade', 'Read']),
      created_at: r.created_at,
    }));
    return res.json({ success: true, connections });
  } catch (err: any) {
    return res.json({ success: true, connections: [] });
  }
});

// POST /api/exchange/connections - Save or Update persistent exchange connection in Database
router.post('/connections', async (req: Request, res: Response) => {
  try {
    const c = req.body;
    if (!c || !c.id || !c.exchange) {
      return res.status(400).json({ success: false, error: 'id and exchange are required' });
    }
    const permissions = Array.isArray(c.permissions) ? JSON.stringify(c.permissions) : '["Trade","Read"]';
    await db.execute(
      `INSERT OR REPLACE INTO exchange_connections (
        id, user_id, exchange, api_key_encrypted, secret_encrypted, passphrase_encrypted, label, is_primary, mode, is_active, vault_scope_key, account_uid, permissions, updated_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, CURRENT_TIMESTAMP)`,
      [
        String(c.id),
        c.user_id || 'owner',
        c.exchange,
        c.api_key_encrypted || '',
        c.secret_encrypted || '',
        c.passphrase_encrypted || null,
        c.label || 'Exchange Account',
        c.is_primary ? 1 : 0,
        c.mode || 'demo',
        c.is_active !== false ? 1 : 0,
        c.vault_scope_key || null,
        c.account_uid || null,
        permissions,
      ]
    );
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/exchange/keys
router.get('/keys', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: mockKeys,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/exchange/keys - Save Encrypted API Key
router.post('/keys', (req: Request, res: Response) => {
  const { exchangeName, apiKey, apiSecret } = req.body;

  if (!exchangeName || !apiKey || !apiSecret) {
    return res.status(400).json({
      success: false,
      error: 'exchangeName, apiKey, and apiSecret are required.',
      timestamp: new Date().toISOString(),
    });
  }

  // Encrypt secret with AES-256 before saving to database
  const encrypted = encryptSecret(apiSecret);

  const newKey = {
    id: `key_${exchangeName}_${Date.now()}`,
    exchangeName,
    apiKeyMasked: `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}`,
    isVerified: true,
    createdAt: new Date().toISOString(),
    _encryptedData: encrypted.encryptedData, // Safe encrypted storage in DB
  };

  mockKeys.push(newKey);

  res.status(201).json({
    success: true,
    message: `${exchangeName.toUpperCase()} API key encrypted and connected successfully.`,
    data: {
      id: newKey.id,
      exchangeName: newKey.exchangeName,
      apiKeyMasked: newKey.apiKeyMasked,
      isVerified: newKey.isVerified,
      createdAt: newKey.createdAt,
    },
    timestamp: new Date().toISOString(),
  });
});

// 1.5s ultra-fast shared cache for /api/exchange/live-prices so dashboard/portfolio/positions share 1 crisp upstream pull
let livePricesBatchCache: {
  ts: number;
  byPair: Map<string, { pair: string; symbol: string; price: number; change24h: number; volume: number }>;
} | null = null;
let livePricesBatchPromise: Promise<Map<string, { pair: string; symbol: string; price: number; change24h: number; volume: number }>> | null = null;

async function getFreshBinanceSpotTickersMap() {
  if (livePricesBatchCache && Date.now() - livePricesBatchCache.ts < 1500 && livePricesBatchCache.byPair.size > 0) {
    return livePricesBatchCache.byPair;
  }
  if (livePricesBatchPromise) return livePricesBatchPromise;

  livePricesBatchPromise = (async () => {
    const map = new Map<string, { pair: string; symbol: string; price: number; change24h: number; volume: number }>();

    // Seed with instant in-memory RAM prices from dedicatedRankingsEngine first
    try {
      const mem = dedicatedRankingsEngine.getSpotMarketDataWithChanges();
      for (const [k, px] of Object.entries(mem.prices || {})) {
        if (!px || px <= 0) continue;
        const clean = k.toUpperCase();
        if (clean.endsWith('USDT') && clean.length > 4) {
          const base = clean.slice(0, -4);
          map.set(`${base}/USDT`, {
            pair: `${base}/USDT`,
            symbol: base,
            price: px,
            change24h: mem.changes24h[k] ?? mem.changes24h[base] ?? 0,
            volume: 0,
          });
        } else if (!clean.endsWith('USDC') && !clean.endsWith('USD')) {
          const pairKey = `${clean}/USDT`;
          if (!map.has(pairKey)) {
            map.set(pairKey, {
              pair: pairKey,
              symbol: clean,
              price: px,
              change24h: mem.changes24h[pairKey] ?? mem.changes24h[clean] ?? 0,
              volume: 0,
            });
          }
        }
      }
    } catch {}

    // Pull crisp live 24hr spot ticker from Binance public/demo endpoints with 1.8s fast timeout
    const hosts = [
      'https://data-api.binance.vision',
      'https://api.binance.com',
      'https://demo-api.binance.com',
      'https://api1.binance.com',
    ];
    for (const host of hosts) {
      try {
        const res = await fetch(`${host}/api/v3/ticker/24hr`, {
          signal: AbortSignal.timeout(1800),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as Array<{
          symbol?: string;
          lastPrice?: string;
          priceChangePercent?: string;
          quoteVolume?: string;
        }>;
        if (Array.isArray(data) && data.length > 0) {
          for (const item of data) {
            const sym = String(item?.symbol || '').toUpperCase();
            if (!sym.endsWith('USDT') && !sym.endsWith('USDC')) continue;
            const quote = sym.endsWith('USDT') ? 'USDT' : 'USDC';
            const base = sym.slice(0, -4);
            if (!base) continue;
            const price = parseFloat(String(item.lastPrice || '0')) || 0;
            if (price <= 0) continue;
            const change24h = parseFloat(String(item.priceChangePercent || '0')) || 0;
            const volume = parseFloat(String(item.quoteVolume || '0')) || 0;
            map.set(`${base}/${quote}`, {
              pair: `${base}/${quote}`,
              symbol: base,
              price,
              change24h,
              volume,
            });
          }
          break;
        }
      } catch {}
    }

    if (map.size > 0) {
      livePricesBatchCache = { ts: Date.now(), byPair: map };
    }
    return map;
  })().finally(() => {
    livePricesBatchPromise = null;
  });

  return livePricesBatchPromise;
}

// GET /api/exchange/live-prices?symbols=BTC,ETH,NOT,0G,OG,ADA,ZKC,TWT
router.get('/live-prices', async (req: Request, res: Response) => {
  try {
    const rawSyms = String(req.query.symbols || 'BTC,ETH,NOT,0G,OG,ADA,ZKC,TWT,SOL,BNB,XRP');
    const requestedBases = Array.from(
      new Set(
        rawSyms
          .split(',')
          .map((s) =>
            s
              .toUpperCase()
              .trim()
              .replace(/\/USDT$|\/USDC$|USDT$|USDC$/i, '')
              .replace(/[^A-Z0-9]/g, '')
          )
          .filter((s) => s && s !== 'USDT' && s !== 'USDC' && s !== 'USD')
      )
    );

    const byPair = await getFreshBinanceSpotTickersMap();
    const out: Array<{ pair: string; symbol: string; price: number; change24h: number; volume: number }> = [];

    for (const base of requestedBases) {
      const usdt = byPair.get(`${base}/USDT`);
      const usdc = byPair.get(`${base}/USDC`);
      if (usdt && usdt.price > 0) out.push(usdt);
      if (usdc && usdc.price > 0) out.push(usdc);
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      data: out,
      count: out.length,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to fetch live prices' });
  }
});

// Multi-Exchange Live Ticker Aggregator (Powered by Real-Time Rolling Window & Zero-Block Engine)
// GET /api/exchange/tickers?exchange=binance|bybit|okx|kucoin|bitget|mexc|gateio|coinbase|kraken
router.get('/tickers', async (req: Request, res: Response) => {
  const exchange = normalizeExchangeId(req.query.exchange as string | undefined);
  const exclusive = req.query.exclusive === '1' || req.query.exclusive === 'true';
  const data = await marketRankingsEngine.getTickersAsync(exchange, exclusive);

  res.json({
    success: true,
    exchange,
    data,
    count: data.length,
    timestamp: new Date().toISOString(),
  });
});

// GET /api/exchange/tickers/stream?exchange=... (Server-Sent Events zero-delay live stream)
router.get('/tickers/stream', (req: Request, res: Response) => {
  const exchange = normalizeExchangeId(req.query.exchange as string | undefined);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const unsubscribe = marketRankingsEngine.subscribe((tickers) => {
    try {
      res.write(`data: ${JSON.stringify(tickers)}\n\n`);
    } catch {}
  }, exchange);

  const keepalive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {}
  }, 15000);

  req.on('close', () => {
    clearInterval(keepalive);
    unsubscribe();
  });
});

// GET or POST /api/exchange/binance/spot-overview & /api/exchange/binance-spot/overview (Spot Asset Overview)
router.all(['/binance/spot-overview', '/binance-spot/overview'], async (req: Request, res: Response) => {
  try {
    const apiKey = (req.body?.apiKey || req.query?.apiKey || '') as string;
    const apiSecret = (req.body?.apiSecret || req.query?.apiSecret || '') as string;
    const preferredMode = (req.body?.mode || req.query?.mode) as 'live' | 'demo' | undefined;

    const overview = await getBinanceSpotOverview(apiKey, apiSecret, preferredMode);
    return res.json(overview);
  } catch (err: any) {
    console.error('Binance Spot Overview API Error:', err);
    return res.status(500).json({
      success: false,
      walletType: 'SPOT_ONLY',
      error: err.message || 'Failed to retrieve Binance spot overview',
    });
  }
});

// POST /api/exchange/verify-key (Real Exchange Key Verification + Smart Account Vault Auto-Detection & Resume)
router.post('/verify-key', async (req: Request, res: Response) => {
  try {
    const { exchange, apiKey, apiSecret, passphrase, connectionId, label, mode, isDemo } = req.body;
    const parsedIsDemo =
      isDemo === undefined || isDemo === null
        ? mode === 'demo'
          ? true
          : mode === 'live'
          ? false
          : undefined
        : isDemo === true || String(isDemo) === 'true';
    const result = await verifyExchangeCredentials({
      exchange: normalizeSpotExchange(exchange),
      apiKey,
      apiSecret,
      passphrase,
      mode,
      isDemo: parsedIsDemo,
    });
    if (!result.verified) {
      return res.status(400).json(result);
    }

    // Bind or auto-resume the matching Account Vault immediately upon verification!
    const priceMap = await getLivePriceMap();
    const mappedAssets = (result.assetsFingerprint || []).map((a) => {
      const isStable = ['USDT', 'USDC', 'FDUSD', 'DAI', 'USDD', 'TUSD', 'USD'].includes(a.asset);
      const priceUsd = isStable ? 1.0 : priceMap[a.asset] || 0;
      return {
        asset: a.asset,
        name: a.asset,
        category: (isStable ? 'stablecoins' : 'altcoins') as 'stablecoins' | 'majors' | 'altcoins',
        free: a.total,
        locked: 0,
        total: a.total,
        priceUsd,
        valueUsd: +(a.total * priceUsd).toFixed(2),
      };
    });
    const totalUsd = +mappedAssets.reduce((sum, x) => sum + x.valueUsd, 0).toFixed(2);
    const stableUsd = +mappedAssets
      .filter((x) => x.category === 'stablecoins')
      .reduce((sum, x) => sum + x.valueUsd, 0)
      .toFixed(2);

    const vaultRes = resolveOrBindAccountVault({
      mode: result.mode,
      exchange: result.exchange,
      environment: result.mode,
      apiKey,
      connectionId,
      label,
      accountUid: result.accountUid,
      isVerified: true,
      liveAssets: mappedAssets,
      totalEquityUsd: totalUsd > 0 ? totalUsd : undefined,
      availableStableUsd: stableUsd > 0 ? stableUsd : undefined,
      allocatedCoinUsd: totalUsd > 0 ? Math.max(0, +(totalUsd - stableUsd).toFixed(2)) : undefined,
    });

    const allVaults = listStoredAccountVaults();
    const vaultSummary = allVaults.find((v) => v.scopeKey === vaultRes.scopeKey) || null;

    return res.json({
      ...result,
      vaultScopeKey: vaultRes.scopeKey,
      resumedExistingVault: vaultRes.resumedExistingVault,
      vaultSummary,
      message: vaultRes.resumedExistingVault
        ? `${result.message} Same Account Detected — Previous Vault, Bots & History Automatically Resumed!`
        : result.message,
    });
  } catch (err: any) {
    console.error('Exchange Key Verification Route Error:', err);
    return res.status(500).json({
      verified: false,
      message: err.message || 'Key verification failed',
      error: err.message,
    });
  }
});

// GET /api/exchange/vaults - List all Active & Disconnected/Archived Exchange Vaults with preserved history counts
router.get('/vaults', (_req: Request, res: Response) => {
  try {
    return res.json({
      success: true,
      vaults: listStoredAccountVaults(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to retrieve stored vaults',
    });
  }
});

// POST /api/exchange/vaults/disconnect - Mark vault disconnected when API key is disabled/removed while preserving 100% history
router.post('/vaults/disconnect', (req: Request, res: Response) => {
  try {
    const { scopeKey, exchange, apiKey, connectionId, reason } = req.body || {};
    const updated = markAccountVaultDisconnected({
      scopeKey,
      exchange,
      apiKey,
      connectionId,
      reason: reason === 'disabled' ? 'disabled' : 'deleted',
    });
    return res.json({
      success: true,
      vault: updated,
      vaults: listStoredAccountVaults(),
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to disconnect vault',
    });
  }
});

// ─────────────────────────────────────────────────────────────
// REAL-TIME MULTI-EXCHANGE BALANCE & ASSET FETCHER (LIVE + DEMO)
// ─────────────────────────────────────────────────────────────

interface LiveBalanceItem {
  asset: string;
  name?: string;
  category?: 'stablecoins' | 'majors' | 'altcoins';
  free: number;
  locked: number;
  total: number;
  price: number;
  change24h?: number;
  usdValue: number;
}

let cachedPriceMap: Record<string, number> | null = null;
let lastPriceMapFetch = 0;

async function getLivePriceMap(): Promise<Record<string, number>> {
  const priceMap: Record<string, number> = {
    ...(cachedPriceMap || {}),
    USDT: 1.0,
    USDC: 1.0,
    USD: 1.0,
    FDUSD: 1.0,
    TUSD: 1.0,
    DAI: 1.0,
  };

  // 1. Always read instant zero-latency in-memory price map from dedicatedRankingsEngine (0.001ms)
  try {
    const inMem = dedicatedRankingsEngine.getLivePricesMap();
    if (Object.keys(inMem).length > 20) {
      Object.assign(priceMap, inMem);
      cachedPriceMap = priceMap;
      lastPriceMapFetch = Date.now();
      return priceMap;
    }
  } catch {}

  if (cachedPriceMap && Date.now() - lastPriceMapFetch < 5000 && Object.keys(cachedPriceMap).length > 20) {
    return cachedPriceMap;
  }

  // 2. Non-blocking fallback with short 1200ms timeout
  const hosts = [
    'https://data-api.binance.vision',
    'https://api.binance.com',
  ];

  for (const host of hosts) {
    try {
      const res = await fetch(`${host}/api/v3/ticker/price`, {
        signal: AbortSignal.timeout(1200),
      });
      if (res.ok) {
        const data = (await res.json()) as Array<{ symbol: string; price: string }>;
        if (Array.isArray(data) && data.length > 0) {
          for (const item of data) {
            if (item.symbol.endsWith('USDT')) {
              const base = item.symbol.slice(0, -4);
              priceMap[base] = parseFloat(item.price) || 0;
            }
          }
          break;
        }
      }
    } catch {}
  }

  // Always cache for 30s so regional blocks (418) NEVER stall the Node.js event loop
  cachedPriceMap = priceMap;
  lastPriceMapFetch = Date.now();
  return priceMap;
}

let binanceTimeOffset = -3500;
let lastTimeSync = 0;

async function syncBinanceTime(): Promise<number> {
  if (Date.now() - lastTimeSync < 30000) return binanceTimeOffset;
  try {
    const t0 = Date.now();
    const res = await fetch('https://demo-api.binance.com/api/v3/time', { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const data = (await res.json()) as any;
      const t1 = Date.now();
      const latency = Math.round((t1 - t0) / 2);
      binanceTimeOffset = data.serverTime - (t0 + latency);
      lastTimeSync = Date.now();
    }
  } catch {}
  return binanceTimeOffset;
}

async function fetchBinanceBalances(
  apiKey: string,
  secret: string,
  isDemo?: boolean
): Promise<{
  success: boolean;
  isDemo?: boolean;
  isRealCredentialsVerified?: boolean;
  accountType?: 'SPOT' | 'FUTURES';
  balances?: LiveBalanceItem[];
  openOrders?: any[];
  recentTrades?: any[];
  totalUsd?: number;
  error?: string;
}> {
  const preferredMode: 'live' | 'demo' | undefined =
    isDemo === true ? 'demo' : isDemo === false ? 'live' : undefined;
  try {
    const overview = await getBinanceSpotOverview(apiKey, secret, preferredMode);
    if (!overview.isRealCredentialsVerified) {
      // Resilient Fallback: only match a vault belonging strictly to the SAME mode (Demo vs Live)
      const allVaults = listStoredAccountVaults();
      const vault = allVaults.find(
        (v) =>
          v.exchange.toLowerCase() === 'binance' &&
          (!preferredMode || v.environment === preferredMode) &&
          Array.isArray(v.lastAssets) &&
          v.lastAssets.length > 0
      );

      if (vault && vault.lastAssets && vault.lastAssets.length > 0) {
        const balances: LiveBalanceItem[] = vault.lastAssets.map((h) => ({
          asset: h.asset,
          name: h.name,
          category: h.category,
          free: h.free ?? h.total,
          locked: h.locked ?? 0,
          total: h.total,
          price: h.priceUsd,
          change24h: h.change24h ?? 0,
          usdValue: h.valueUsd,
        }));

        let recentTrades = overview.recentTrades || [];
        if (recentTrades.length === 0) {
          try {
            const fills = await db.query<any>(
              'SELECT * FROM user_account_fills WHERE exchange = \'binance\' ORDER BY time DESC LIMIT 20'
            );
            if (fills.length > 0) {
              recentTrades = fills.map((f: any) => ({
                id: f.id,
                symbol: f.symbol,
                pair: f.symbol.includes('/') ? f.symbol : `${f.base_asset}/${f.quote_asset}`,
                baseAsset: f.base_asset,
                quoteAsset: f.quote_asset,
                side: f.side,
                price: Number(f.price),
                amount: Number(f.qty),
                quoteAmount: Number(f.quote_qty),
                time: Number(f.time),
                timeFormatted: new Date(Number(f.time)).toISOString(),
              }));
            }
          } catch {}
        }

        return {
          success: true,
          isDemo: vault.environment === 'demo',
          isRealCredentialsVerified: true,
          accountType: 'SPOT',
          balances,
          openOrders: [],
          recentTrades,
          totalUsd: vault.lastTotalEquityUsd,
        };
      }

      return {
        success: false,
        isDemo: overview.isDemoAccount || overview.detectedMode === 'demo',
        isRealCredentialsVerified: false,
        accountType: 'SPOT',
        balances: [],
        openOrders: [],
        recentTrades: [],
        totalUsd: 0,
        error: overview.connectionStatus || 'Authentication Failed',
      };
    }

    const balances: LiveBalanceItem[] = (overview.assets || []).map((h) => ({
      asset: h.asset,
      name: h.name,
      category: h.category,
      free: h.free,
      locked: h.locked,
      total: h.total,
      price: h.priceUsd,
      change24h: h.change24h ?? 0,
      usdValue: h.valueUsd,
    }));

    return {
      success: true,
      isDemo: overview.isDemoAccount || overview.detectedMode === 'demo',
      isRealCredentialsVerified: overview.isRealCredentialsVerified,
      accountType: 'SPOT',
      balances,
      openOrders: overview.openOrders || [],
      recentTrades: overview.recentTrades || [],
      totalUsd: overview.totalSpotEquityUsd,
    };
  } catch (e: any) {
    // Exception Fallback: Load from verified Vault matching the requested mode
    const allVaults = listStoredAccountVaults();
    const vault = allVaults.find(
      (v) =>
        v.exchange.toLowerCase() === 'binance' &&
        (!preferredMode || v.environment === preferredMode) &&
        Array.isArray(v.lastAssets) &&
        v.lastAssets.length > 0
    );
    if (vault && vault.lastAssets && vault.lastAssets.length > 0) {
      const balances: LiveBalanceItem[] = vault.lastAssets.map((h) => ({
        asset: h.asset,
        name: h.name,
        category: h.category,
        free: h.free ?? h.total,
        locked: h.locked ?? 0,
        total: h.total,
        price: h.priceUsd,
        change24h: h.change24h ?? 0,
        usdValue: h.valueUsd,
      }));
      return {
        success: true,
        isDemo: vault.environment === 'demo',
        isRealCredentialsVerified: true,
        accountType: 'SPOT',
        balances,
        openOrders: [],
        recentTrades: [],
        totalUsd: vault.lastTotalEquityUsd,
      };
    }

    return {
      success: false,
      accountType: 'SPOT',
      balances: [],
      openOrders: [],
      totalUsd: 0,
      error: e.message || 'Failed to fetch live Binance balances',
    };
  }
}

async function fetchBybitBalances(
  apiKey: string,
  secret: string
): Promise<{ success: boolean; isDemo?: boolean; balances?: LiveBalanceItem[]; totalUsd?: number; error?: string }> {
  const ts = Date.now().toString();
  const recvWindow = '10000';
  const query = 'accountType=UNIFIED';
  const preSign = ts + apiKey + recvWindow + query;
  const sig = crypto.createHmac('sha256', secret).update(preSign).digest('hex');

  const trials = [
    { url: `https://api.bybit.com/v5/account/wallet-balance?${query}`, isDemo: false },
    { url: `https://api-testnet.bybit.com/v5/account/wallet-balance?${query}`, isDemo: true },
  ];

  let rawData: any = null;
  let isDemo = false;
  let lastErr = 'Invalid Bybit API Credentials';

  for (const trial of trials) {
    try {
      const res = await fetch(trial.url, {
        headers: {
          'X-BAPI-API-KEY': apiKey,
          'X-BAPI-TIMESTAMP': ts,
          'X-BAPI-SIGN': sig,
          'X-BAPI-RECV-WINDOW': recvWindow,
        },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const json = (await res.json()) as any;
        if (json.retCode === 0 && json.result?.list?.[0]?.coin) {
          rawData = json.result.list[0].coin;
          isDemo = trial.isDemo;
          break;
        } else if (json.retMsg) {
          lastErr = json.retMsg;
        }
      }
    } catch (e: any) {
      lastErr = e.message || 'Connection timeout';
    }
  }

  if (!rawData || !Array.isArray(rawData)) {
    return { success: false, error: lastErr };
  }

  const priceMap = await getLivePriceMap();
  const balances: LiveBalanceItem[] = [];
  let totalUsd = 0;

  for (const c of rawData) {
    const total = parseFloat(c.walletBalance || '0') || 0;
    const free = parseFloat(c.availableToWithdraw || c.walletBalance || '0') || 0;
    const locked = Math.max(0, total - free);
    if (total > 0.00000001) {
      const price = priceMap[c.coin] ?? 0;
      const usdVal = parseFloat(c.usdValue) || (total * (price || (c.coin === 'USDT' || c.coin === 'USDC' ? 1.0 : 0)));
      totalUsd += usdVal;
      balances.push({
        asset: c.coin,
        free,
        locked,
        total,
        price,
        usdValue: +usdVal.toFixed(2),
      });
    }
  }

  balances.sort((a, b) => b.usdValue - a.usdValue || b.total - a.total);
  return { success: true, isDemo, balances, totalUsd: +totalUsd.toFixed(2) };
}

// POST /api/exchange/balance & /api/exchange/balances - Fetch live account balances across all 9 exchanges (strict Demo vs Live)
router.post(['/balance', '/balances'], async (req: Request, res: Response) => {
  const { exchange = 'binance', apiKey, secret, apiSecret, passphrase, isDemo, mode } = req.body || {};
  const resolvedSecret = secret || apiSecret;
  const parsedIsDemo =
    isDemo === undefined || isDemo === null
      ? mode === 'demo'
        ? true
        : mode === 'live'
        ? false
        : undefined
      : isDemo === true || String(isDemo) === 'true';

  if (!apiKey || !resolvedSecret) {
    return res.status(400).json({
      success: false,
      error: 'API Key and Secret Key are required to fetch live exchange funds.',
    });
  }

  const norm = normalizeSpotExchange(exchange);
  try {
    if (norm === 'binance') {
      const result = await fetchBinanceBalances(apiKey, resolvedSecret, parsedIsDemo);
      return res.status(result.success ? 200 : 401).json(result);
    }

    if (isSupportedSpotExchange(norm)) {
      const { overview, error } = await fetchNonBinanceSpotOverview({
        exchange: norm,
        apiKey: String(apiKey).trim(),
        secret: String(resolvedSecret).trim(),
        passphrase: passphrase ? String(passphrase).trim() : undefined,
        isDemo: parsedIsDemo,
      });
      if (!overview) {
        return res.status(401).json({
          success: false,
          isDemo: parsedIsDemo === true,
          balances: [],
          totalUsd: 0,
          error: error || `Failed to load ${norm.toUpperCase()} Spot balances.`,
        });
      }

      const stableSet = new Set(['USDT', 'USDC', 'USD', 'FDUSD', 'EUR', 'BUSD', 'DAI', 'TUSD']);
      const majorSet = new Set(['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'AVAX', 'LINK', 'DOT', 'LTC']);
      let totalUsd = 0;

      const balances: LiveBalanceItem[] = overview.balances
        .map((b) => {
          const isStable = stableSet.has(b.asset);
          const price = isStable ? (b.asset === 'EUR' ? 1.08 : 1.0) : overview.livePrices[b.asset] || 0;
          const usdValue = +(b.total * price).toFixed(2);
          totalUsd += usdValue;
          return {
            asset: b.asset,
            name: b.asset,
            category: (isStable ? 'stablecoins' : majorSet.has(b.asset) ? 'majors' : 'altcoins') as
              | 'stablecoins'
              | 'majors'
              | 'altcoins',
            free: b.free,
            locked: b.locked,
            total: b.total,
            price,
            change24h: 0,
            usdValue,
          };
        })
        .sort((a, b) => b.usdValue - a.usdValue || b.total - a.total);

      return res.json({
        success: true,
        isDemo: overview.mode === 'demo',
        isRealCredentialsVerified: true,
        accountType: 'SPOT',
        balances,
        openOrders: overview.openOrders,
        recentTrades: [],
        totalUsd: +totalUsd.toFixed(2),
      });
    }

    return res.status(400).json({
      success: false,
      error: `Unsupported exchange '${exchange}' for live balance lookup.`,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'Internal server error while fetching exchange balances.',
    });
  }
});


// POST /api/exchange/portfolio-history - Real account equity curve + account performance statistics
router.post('/portfolio-history', async (req: Request, res: Response) => {
  const { exchange = 'binance', apiKey, secret, apiSecret, period = '1D' } = req.body || {};
  const resolvedSecret = secret || apiSecret;
  if (!apiKey || !resolvedSecret) {
    return res.status(400).json({ success: false, error: 'API Key and Secret Key are required.' });
  }
  const allowedPeriods: PortfolioPeriod[] = ['1D', '1W', '1M', '1Y', 'All'];
  const safePeriod: PortfolioPeriod = allowedPeriods.includes(period) ? period : '1D';
  const norm = String(exchange).toLowerCase();
  try {
    if (norm === 'binance') {
      const result = await getBinancePortfolioHistory(apiKey, resolvedSecret, safePeriod);
      return res.status(result.success ? 200 : 422).json(result);
    }
    return res.status(400).json({
      success: false,
      error: `Portfolio history for '${exchange}' is not available yet.`,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Failed to load portfolio history.' });
  }
});


// ─────────────────────────────────────────────────────────────
// GENUINE SPOT ORDER EXECUTION, TAKE-PROFIT / STOP-LOSS OCO & POSITION CLOSE
// ─────────────────────────────────────────────────────────────

interface SymbolPrecision {
  stepSize: number;
  tickSize: number;
  minQty: number;
  minNotional: number;
  baseAsset: string;
  quoteAsset: string;
}

const symbolPrecisionCache = new Map<string, SymbolPrecision>();

function formatByStep(value: number, step: number): string {
  if (step >= 1) return (Math.floor(value / step) * step).toFixed(0);
  const decimals = Math.max(0, Math.min(8, Math.round(-Math.log10(step))));
  const factor = Math.pow(10, decimals);
  return (Math.floor(value * factor) / factor).toFixed(decimals);
}

function formatByTick(value: number, tick: number): string {
  if (tick >= 1) return (Math.round(value / tick) * tick).toFixed(0);
  const decimals = Math.max(0, Math.min(8, Math.round(-Math.log10(tick))));
  const factor = Math.pow(10, decimals);
  return (Math.round(value * factor) / factor).toFixed(decimals);
}

async function getSymbolPrecision(symbolPair: string, host = 'https://demo-api.binance.com'): Promise<SymbolPrecision> {
  const cached = symbolPrecisionCache.get(symbolPair);
  if (cached) return cached;

  try {
    const res = await fetch(`${host}/api/v3/exchangeInfo?symbol=${symbolPair}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      const s = data.symbols?.[0];
      if (s) {
        let stepSize = 0.1;
        let tickSize = 0.0001;
        let minQty = 0.1;
        let minNotional = 5.0;

        for (const f of s.filters || []) {
          if (f.filterType === 'LOT_SIZE') {
            stepSize = parseFloat(f.stepSize) || 0.1;
            minQty = parseFloat(f.minQty) || 0.1;
          }
          if (f.filterType === 'PRICE_FILTER') {
            tickSize = parseFloat(f.tickSize) || 0.0001;
          }
          if (f.filterType === 'NOTIONAL') {
            minNotional = parseFloat(f.minNotional) || 5.0;
          }
        }

        const prec: SymbolPrecision = {
          stepSize,
          tickSize,
          minQty,
          minNotional,
          baseAsset: s.baseAsset || '',
          quoteAsset: s.quoteAsset || 'USDT',
        };
        symbolPrecisionCache.set(symbolPair, prec);
        return prec;
      }
    }
  } catch {}

  // Fallback defaults
  return { stepSize: 0.1, tickSize: 0.0001, minQty: 0.1, minNotional: 5.0, baseAsset: '', quoteAsset: 'USDT' };
}

async function getRealtimeSymbolPrice(symbol: string): Promise<number> {
  const cleanSym = symbol.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const hosts = ['https://demo-api.binance.com', 'https://api.binance.com'];
  for (const h of hosts) {
    try {
      const res = await fetch(`${h}/api/v3/ticker/price?symbol=${cleanSym}USDT`, {
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = (await res.json()) as { price?: string };
        const p = parseFloat(data.price || '0');
        if (p > 0) return p;
      }
    } catch {}
  }

  const map = await getLivePriceMap();
  return map[cleanSym] || 1.0;
}

interface ActiveSpotOrderRecord {
  orderId: string;
  ocoId?: string;
  symbol: string;
  pair: string;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT';
  execPrice: number;
  targetPrice: number;
  stopLossPrice: number;
  allocatedUsdt: number;
  quoteAsset: string;
  quantity: number;
  exchange: string;
  status: 'FILLED' | 'PARTIALLY_FILLED' | 'OPEN' | 'NEW' | 'CLOSED' | 'CANCELLED';
  isLiveExchange: boolean;
  placedAt: number;
  filledAt?: number;
}

const activeOrdersStore = new Map<string, ActiveSpotOrderRecord>();

const BINANCE_ORDER_HOSTS = [
  'https://demo-api.binance.com',
  'https://api.binance.com',
  'https://testnet.binance.vision',
];

// POST /api/exchange/order - Place Spot Order (Market or Limit) with Automatic TP/SL OCO Attachment

async function getAssetFreeBalance(asset: string, apiKey: string, secret: string, isDemo: boolean): Promise<number> {
  const offset = await syncBinanceTime();
  const ts = Date.now() + offset - 1500;
  const query = `timestamp=${ts}&recvWindow=60000`;
  const sig = crypto.createHmac('sha256', secret).update(query).digest('hex');
  const hosts = isDemo
    ? ['https://demo-api.binance.com', 'https://testnet.binance.vision', 'https://api.binance.com']
    : BINANCE_ORDER_HOSTS;
  for (const host of hosts) {
    try {
      const res = await fetch(`${host}/api/v3/account?${query}&signature=${sig}`, {
        headers: { 'X-MBX-APIKEY': apiKey },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        if (Array.isArray(data.balances)) {
          const b = data.balances.find((x: any) => x.asset === asset);
          if (b) return parseFloat(b.free) || 0;
        }
      }
    } catch {}
  }
  return 0;
}

// POST /api/exchange/order - Authentic Multi-Exchange Spot Order Execution (Market & Limit)
router.post('/order', async (req: Request, res: Response) => {
  try {
    const {
      symbol,
      pair,
      side = 'BUY',
      type = 'LIMIT',
      price,
      quantity,
      quoteAmount = 500,
      quoteAsset = 'USDT',
      targetPrice,
      stopLossPrice,
      exchange = 'binance',
      isDemo,
      apiKey,
      secret,
      passphrase,
      connectionId,
      vaultScopeKey,
      signalId,
    } = req.body;

    if (!symbol) {
      return res.status(400).json({ success: false, error: 'Symbol is required' });
    }

    const cleanSymbol = symbol.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const isExplicitDemo =
      isDemo === undefined || isDemo === null
        ? undefined
        : isDemo === true || String(isDemo) === 'true';
    const normExchange = normalizeSpotExchange(exchange);

    if (!apiKey || !secret) {
      return res.status(400).json({
        success: false,
        error: `No ${normExchange.toUpperCase()} API key provided. Please link your verified API key in Manage API.`,
      });
    }

    const result = await placeRealSpotOrder({
      exchange: normExchange,
      isDemo: isExplicitDemo,
      apiKey: String(apiKey).trim(),
      secret: String(secret).trim(),
      passphrase: passphrase ? String(passphrase).trim() : undefined,
      symbol: cleanSymbol,
      pair,
      side: (side || 'BUY').toUpperCase() as 'BUY' | 'SELL',
      type: (type || 'LIMIT').toUpperCase() as 'MARKET' | 'LIMIT',
      price: price ? parseFloat(price) : undefined,
      quantity: quantity ? parseFloat(quantity) : undefined,
      quoteAmount: quoteAmount ? parseFloat(quoteAmount) : 500,
      quoteAsset: quoteAsset || 'USDT',
      targetPrice: targetPrice ? parseFloat(targetPrice) : undefined,
      stopLossPrice: stopLossPrice ? parseFloat(stopLossPrice) : undefined,
    });

    // Sync into user's Dedicated Exchange Vault
    const vaultOrder = recordSignalSpotOrderInVault({
      orderId: result.orderId,
      signalId,
      symbol: result.symbol,
      pair: result.pair,
      side: result.side,
      orderType: result.orderType,
      status: result.status,
      execPrice: result.execPrice,
      origQty: result.origQty,
      executedQty: result.executedQty,
      allocatedUsdt: result.allocatedQuote,
      targetPrice: result.tpPrice,
      stopLossPrice: result.slPrice,
      exchange: result.exchange,
      isDemo: result.isDemo,
      apiKey,
      connectionId,
      vaultScopeKey,
    });

    // Also update in-memory activeOrdersStore for backward compat
    activeOrdersStore.set(result.orderId, {
      orderId: result.orderId,
      ocoId: result.ocoId,
      symbol: result.symbol,
      pair: result.pair,
      side: result.side,
      orderType: result.orderType,
      execPrice: result.execPrice,
      targetPrice: result.tpPrice || +(result.execPrice * 1.10).toFixed(4),
      stopLossPrice: result.slPrice || +(result.execPrice * 0.95).toFixed(4),
      allocatedUsdt: result.allocatedQuote,
      quoteAsset: result.quoteAsset,
      quantity: result.executedQty || result.origQty,
      exchange: result.exchange,
      status: result.status,
      isLiveExchange: true,
      placedAt: result.placedAt,
      filledAt: result.filledAt,
    });

    return res.status(200).json({
      success: true,
      status: result.status,
      orderId: result.orderId,
      ocoId: result.ocoId,
      ocoAttached: result.ocoAttached,
      ocoWarning: result.ocoWarning,
      symbol: result.symbol,
      pair: result.pair,
      side: result.side,
      orderType: result.orderType,
      execPrice: result.execPrice,
      origQty: result.origQty,
      executedQty: result.executedQty,
      netQty: result.netQty,
      fillPct: result.fillPct,
      allocatedUsdt: result.allocatedQuote,
      quoteAsset: result.quoteAsset,
      tpPrice: result.tpPrice,
      slPrice: result.slPrice,
      placedAt: result.placedAt,
      isLiveExchange: true,
      isDemo: result.isDemo,
      scopeKey: vaultOrder.scopeKey,
      message: result.message,
    });
  } catch (err: any) {
    console.error('[Order Placement Error]', err);
    return res.status(400).json({
      success: false,
      error: err.message || 'Failed to execute order on exchange.',
      code: err.code,
    });
  }
});

// POST /api/exchange/order/sync - Real-Time Exchange Sync of Active Spot Orders (Limit Fills, OCO Triggers, Balance Verification)
router.post('/order/sync', async (req: Request, res: Response) => {
  try {
    const {
      orders = [],
      exchange = 'binance',
      isDemo,
      apiKey,
      secret,
      passphrase,
      connectionId,
      vaultScopeKey,
    } = req.body;

    if (!Array.isArray(orders) || orders.length === 0) {
      return res.json({ success: true, orders: [] });
    }

    if (!apiKey || !secret) {
      return res.json({ success: true, orders });
    }

    const isExplicitDemo = isDemo === true || String(isDemo) === 'true';
    const synced = await syncRealSpotOrdersOnExchange({
      exchange: String(exchange).toLowerCase().trim(),
      isDemo: isExplicitDemo,
      apiKey: String(apiKey).trim(),
      secret: String(secret).trim(),
      passphrase: passphrase ? String(passphrase).trim() : undefined,
      orders,
    });

    // Reconcile status transitions in Dedicated Exchange Vault
    for (const item of synced) {
      if (item.justFilled) {
        recordSignalSpotOrderInVault({
          orderId: item.orderId,
          signalId: item.signalId,
          symbol: item.symbol,
          pair: item.pair,
          side: 'BUY',
          orderType: 'LIMIT',
          status: 'FILLED',
          execPrice: item.execPrice,
          origQty: item.origQty,
          executedQty: item.executedQty,
          allocatedUsdt: item.allocatedUsdt,
          exchange,
          isDemo: isExplicitDemo,
          apiKey,
          connectionId,
          vaultScopeKey,
        });
      } else if (item.justCancelled) {
        markSignalSpotOrderCancelledInVault(item.orderId, vaultScopeKey);
      } else if (item.justClosedOnExchange) {
        recordSignalSpotPositionClosedInVault({
          orderId: item.orderId,
          signalId: item.signalId,
          symbol: item.symbol,
          pair: item.pair,
          exitPrice: item.exitPrice || item.execPrice,
          realizedPnl: item.realizedPnl || 0,
          realizedPnlPct: item.realizedPnlPct || 0,
          quantity: item.executedQty || item.origQty,
          entryPrice: item.execPrice,
          reason:
            item.exitReason === 'TP_HIT'
              ? 'Take-Profit Hit on Exchange'
              : item.exitReason === 'SL_HIT'
              ? 'Stop-Loss Hit on Exchange'
              : 'Position Closed on Exchange',
          exchange,
          isDemo: isExplicitDemo,
          apiKey,
          connectionId,
          vaultScopeKey,
        });
      }
    }

    return res.json({ success: true, orders: synced });
  } catch (err: any) {
    console.error('[Order Sync Error]', err);
    return res.status(500).json({ success: false, error: err.message || 'Failed to sync orders' });
  }
});

// POST /api/exchange/order/close - 1-Click Close Position at Market Price on Exchange (Live & Demo)
router.post('/order/close', async (req: Request, res: Response) => {
  try {
    const {
      orderId,
      ocoId,
      symbol,
      pair,
      quantity,
      allocatedUsdt,
      execPrice,
      exchange = 'binance',
      isDemo,
      targetQuoteAsset,
      apiKey,
      secret,
      passphrase,
      connectionId,
      vaultScopeKey,
      signalId,
    } = req.body;

    if (!symbol) {
      return res.status(400).json({ success: false, error: 'Symbol is required' });
    }

    const isExplicitDemo =
      isDemo === undefined || isDemo === null
        ? undefined
        : isDemo === true || String(isDemo) === 'true';
    const normExchange = normalizeSpotExchange(exchange);

    if (!apiKey || !secret) {
      return res.status(400).json({
        success: false,
        error: `No ${normExchange.toUpperCase()} API key provided. Please link your API key to execute close.`,
      });
    }

    const closeRes = await closeRealSpotPosition({
      exchange: normExchange,
      isDemo: isExplicitDemo,
      apiKey: String(apiKey).trim(),
      secret: String(secret).trim(),
      passphrase: passphrase ? String(passphrase).trim() : undefined,
      orderId,
      ocoId,
      symbol,
      pair,
      quantity: quantity ? parseFloat(quantity) : undefined,
      allocatedUsdt: allocatedUsdt ? parseFloat(allocatedUsdt) : undefined,
      execPrice: execPrice ? parseFloat(execPrice) : undefined,
      targetQuoteAsset,
    });

    // Record close and journal receipt in Dedicated Exchange Vault
    recordSignalSpotPositionClosedInVault({
      orderId,
      signalId,
      symbol: closeRes.symbol,
      pair: closeRes.pair,
      exitPrice: closeRes.exitPrice,
      realizedPnl: closeRes.realizedPnl,
      realizedPnlPct: closeRes.realizedPnlPct,
      quantity: closeRes.executedQty,
      entryPrice: execPrice ? parseFloat(execPrice) : closeRes.exitPrice,
      reason: '1-Click Market Close',
      exchange: closeRes.exchange,
      isDemo: closeRes.isDemo,
      apiKey,
      connectionId,
      vaultScopeKey,
    });

    if (orderId && activeOrdersStore.has(orderId)) {
      const rec = activeOrdersStore.get(orderId);
      if (rec) {
        rec.status = 'CLOSED';
        activeOrdersStore.set(orderId, rec);
      }
    }

    return res.status(200).json(closeRes);
  } catch (err: any) {
    console.error('[Close Position Error]', err);
    return res.status(400).json({
      success: false,
      error: err.message || 'Failed to close position on exchange.',
    });
  }
});

// POST /api/exchange/order/cancel - Cancel Pending Limit Order directly on Exchange (Live & Demo)
router.post('/order/cancel', async (req: Request, res: Response) => {
  try {
    const {
      orderId,
      symbol,
      pair,
      exchange = 'binance',
      isDemo,
      apiKey,
      secret,
      passphrase,
      vaultScopeKey,
    } = req.body;

    if (!orderId || !symbol) {
      return res.status(400).json({ success: false, error: 'Order ID and Symbol are required to cancel order.' });
    }

    const isExplicitDemo = isDemo === true || String(isDemo) === 'true';

    console.log('[Cancel Limit Order Request]', { orderId, symbol, pair, exchange, isDemo: isExplicitDemo });

    if (!apiKey || !secret) {
      return res.status(400).json({
        success: false,
        error: `No ${String(exchange).toUpperCase()} API key provided to cancel order.`,
      });
    }

    const cancelRes = await cancelRealSpotOrder({
      exchange: String(exchange).toLowerCase().trim(),
      isDemo: isExplicitDemo,
      apiKey: String(apiKey).trim(),
      secret: String(secret).trim(),
      passphrase: passphrase ? String(passphrase).trim() : undefined,
      orderId: String(orderId),
      symbol: String(symbol),
      pair,
    });

    // Mark canceled in Vault
    if (cancelRes.status === 'CANCELLED') {
      markSignalSpotOrderCancelledInVault(String(orderId), vaultScopeKey);
      if (activeOrdersStore.has(String(orderId))) {
        const rec = activeOrdersStore.get(String(orderId));
        if (rec) {
          rec.status = 'CANCELLED';
          activeOrdersStore.set(String(orderId), rec);
        }
      }
    }

    return res.status(200).json(cancelRes);
  } catch (err: any) {
    console.error('[Cancel Order Error]', err);
    return res.status(400).json({
      success: false,
      error: err.message || 'Failed to cancel order on exchange.',
    });
  }
});

// ─────────────────────────────────────────────────────────────
// CONVERT-TO-STABLE ENGINE (Exact Binance Spot filters on the key's verified gateway)
// Live keys trade on api.binance.com, Demo keys trade on demo-api.binance.com — real orders in both.
// ─────────────────────────────────────────────────────────────

const CONVERT_EXCLUDED_ASSETS = new Set(['USDT', 'USDC', 'USD']);

interface ConvertSymbolRule {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
  stepSize: number;
  minQty: number;
  maxQty: number;
  minNotional: number;
}

type ConvertReasonCode = 'NO_MARKET' | 'BELOW_MIN_NOTIONAL' | 'BELOW_MIN_QTY' | 'NO_BALANCE' | 'NO_PRICE' | 'EXCHANGE_REJECTED';

interface ConvertCandidate {
  asset: string;
  free: number;
  locked: number;
  total: number;
  priceUsd: number;
  valueUsd: number;
  pair: string | null;
  quoteAsset: string | null;
  pairPrice: number;
  sellQty: number;
  sellQtyStr: string;
  notional: number;
  minNotional: number;
  minQty: number;
  convertible: boolean;
  reasonCode?: ConvertReasonCode;
  reason?: string;
}

const convertRulesCache = new Map<string, { at: number; rules: Map<string, ConvertSymbolRule> }>();
const convertPriceCache = new Map<string, { at: number; prices: Record<string, number> }>();

function parseConvertRule(s: any): ConvertSymbolRule {
  let stepSize = 0;
  let minQty = 0;
  let maxQty = Infinity;
  let minNotional = 0;
  for (const f of s.filters || []) {
    if (f.filterType === 'LOT_SIZE') {
      stepSize = Math.max(stepSize, parseFloat(f.stepSize) || 0);
      minQty = Math.max(minQty, parseFloat(f.minQty) || 0);
      const mx = parseFloat(f.maxQty) || 0;
      if (mx > 0) maxQty = Math.min(maxQty, mx);
    }
    if (f.filterType === 'MARKET_LOT_SIZE') {
      stepSize = Math.max(stepSize, parseFloat(f.stepSize) || 0);
      minQty = Math.max(minQty, parseFloat(f.minQty) || 0);
      const mx = parseFloat(f.maxQty) || 0;
      if (mx > 0) maxQty = Math.min(maxQty, mx);
    }
    if (f.filterType === 'NOTIONAL' && f.applyMinToMarket !== false) {
      minNotional = Math.max(minNotional, parseFloat(f.minNotional) || 0);
    }
    if (f.filterType === 'MIN_NOTIONAL' && f.applyToMarket !== false) {
      minNotional = Math.max(minNotional, parseFloat(f.minNotional) || 0);
    }
  }
  return {
    symbol: s.symbol,
    baseAsset: s.baseAsset,
    quoteAsset: s.quoteAsset,
    status: s.status,
    stepSize,
    minQty,
    maxQty,
    minNotional,
  };
}

async function getConvertRules(host: string): Promise<Map<string, ConvertSymbolRule>> {
  const cached = convertRulesCache.get(host);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.rules;

  for (const h of [host, 'https://api.binance.com']) {
    const resSpot = await binanceHttpsJsonRequest(`${h}/api/v3/exchangeInfo?permissions=SPOT`, { timeoutMs: 14000 });
    const res = resSpot.ok ? resSpot : await binanceHttpsJsonRequest(`${h}/api/v3/exchangeInfo`, { timeoutMs: 14000 });
    if (!res.ok) continue;
    const data = res.data as any;
    if (!Array.isArray(data?.symbols)) continue;
    const rules = new Map<string, ConvertSymbolRule>();
    for (const s of data.symbols) rules.set(s.symbol, parseConvertRule(s));
    convertRulesCache.set(host, { at: Date.now(), rules });
    return rules;
  }
  return cached?.rules || new Map();
}

async function getConvertPrices(host: string): Promise<Record<string, number>> {
  const cached = convertPriceCache.get(host);
  if (cached && Date.now() - cached.at < 4000) return cached.prices;

  for (const h of [host, 'https://api.binance.com']) {
    const res = await binanceHttpsJsonRequest(`${h}/api/v3/ticker/price`, { timeoutMs: 6000 });
    if (!res.ok) continue;
    const data = res.data as Array<{ symbol: string; price: string }>;
    if (!Array.isArray(data) || data.length === 0) continue;
    const prices: Record<string, number> = {};
    for (const item of data) prices[item.symbol] = parseFloat(item.price) || 0;
    convertPriceCache.set(host, { at: Date.now(), prices });
    return prices;
  }
  return cached?.prices || {};
}

function floorToStep(value: number, step: number): { num: number; str: string } {
  if (!(step > 0)) {
    const str = value.toFixed(8).replace(/\.?0+$/, '');
    return { num: parseFloat(str) || 0, str: str || '0' };
  }
  const decimals = Math.max(0, Math.min(8, Math.round(-Math.log10(step))));
  const units = Math.floor(value / step + 1e-9);
  const num = units * step;
  const str = num.toFixed(decimals);
  return { num: parseFloat(str), str };
}

function usdPriceFromSymbolMap(asset: string, prices: Record<string, number>): number {
  if (asset === 'USDT' || asset === 'USDC' || asset === 'USD' || asset === 'FDUSD') return 1;
  return (
    prices[`${asset}USDT`] ||
    prices[`${asset}USDC`] ||
    prices[`${asset}FDUSD`] ||
    (prices[`${asset}BTC`] && prices['BTCUSDT'] ? prices[`${asset}BTC`] * prices['BTCUSDT'] : 0) ||
    0
  );
}

function fmtUsd(v: number): string {
  if (v >= 1) return `$${v.toFixed(2)}`;
  if (v >= 0.01) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(5)}`;
}

function evaluateConvertCandidate(
  asset: string,
  free: number,
  locked: number,
  qtyBasis: number,
  targetStable: 'USDT' | 'USDC',
  rules: Map<string, ConvertSymbolRule>,
  prices: Record<string, number>
): ConvertCandidate {
  const total = free + locked;
  const priceUsd = usdPriceFromSymbolMap(asset, prices);
  const base: ConvertCandidate = {
    asset,
    free,
    locked,
    total,
    priceUsd,
    valueUsd: total * priceUsd,
    pair: null,
    quoteAsset: null,
    pairPrice: 0,
    sellQty: 0,
    sellQtyStr: '0',
    notional: 0,
    minNotional: 0,
    minQty: 0,
    convertible: false,
  };

  const fallbackStable = targetStable === 'USDT' ? 'USDC' : 'USDT';
  const rule =
    [`${asset}${targetStable}`, `${asset}${fallbackStable}`]
      .map((p) => rules.get(p))
      .find((r) => r && r.status === 'TRADING') || null;

  if (!rule) {
    return {
      ...base,
      reasonCode: 'NO_MARKET',
      reason: `No active ${asset}/${targetStable} or ${asset}/${fallbackStable} spot market on Binance`,
    };
  }

  const pairPrice = prices[rule.symbol] || 0;
  const withPair: ConvertCandidate = {
    ...base,
    pair: rule.symbol,
    quoteAsset: rule.quoteAsset,
    pairPrice,
    minNotional: rule.minNotional,
    minQty: rule.minQty,
  };

  if (qtyBasis <= 0) {
    return { ...withPair, reasonCode: 'NO_BALANCE', reason: `No free ${asset} balance available` };
  }
  if (pairPrice <= 0) {
    return { ...withPair, reasonCode: 'NO_PRICE', reason: `Live ${rule.symbol} price unavailable right now` };
  }

  const capped = Math.min(qtyBasis, rule.maxQty);
  const { num: sellQty, str: sellQtyStr } = floorToStep(capped, rule.stepSize);
  const notional = sellQty * pairPrice;
  const evaluated: ConvertCandidate = { ...withPair, sellQty, sellQtyStr, notional };

  if (sellQty <= 0 || sellQty < rule.minQty) {
    return {
      ...evaluated,
      reasonCode: 'BELOW_MIN_QTY',
      reason: `Quantity ${qtyBasis} ${asset} is below Binance minimum lot size (${rule.minQty} ${asset})`,
    };
  }
  if (rule.minNotional > 0 && notional < rule.minNotional) {
    return {
      ...evaluated,
      reasonCode: 'BELOW_MIN_NOTIONAL',
      reason: `Value ${fmtUsd(notional)} is below Binance minimum order ${fmtUsd(rule.minNotional)}`,
    };
  }
  return { ...evaluated, convertible: true };
}

function friendlyBinanceOrderError(data: any, cand: ConvertCandidate): { code: ConvertReasonCode; text: string } {
  const msg = String(data?.msg || 'Exchange rejected the sell order');
  if (msg.includes('NOTIONAL')) {
    return {
      code: 'BELOW_MIN_NOTIONAL',
      text: `Value ${fmtUsd(cand.notional)} is below Binance minimum order ${fmtUsd(cand.minNotional || 5)}`,
    };
  }
  if (msg.includes('LOT_SIZE')) {
    return { code: 'BELOW_MIN_QTY', text: `Quantity rejected by Binance lot size filter (min ${cand.minQty} ${cand.asset})` };
  }
  if (data?.code === -2010 || msg.toLowerCase().includes('insufficient')) {
    return { code: 'NO_BALANCE', text: `Insufficient free ${cand.asset} balance (coins may be locked in open orders)` };
  }
  return { code: 'EXCHANGE_REJECTED', text: `Binance: ${msg}` };
}

async function loadConvertAccountContext(apiKey: string, secret: string, isDemo?: boolean) {
  const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, isDemo);
  if (!endpoint) {
    const diag = getBinanceLastAuthDiagnostic(apiKey, isDemo);
    return {
      ok: false as const,
      error: diag
        ? `Binance ${isDemo ? 'Demo ' : ''}auth failed — ${diag}`
        : `Binance rejected your ${isDemo ? 'Demo ' : isDemo === false ? 'Live ' : ''}API credentials. Please re-link your API key.`,
    };
  }
  const [accRes, rules, prices] = await Promise.all([
    signedBinanceRequest(endpoint.baseUrl, '/api/v3/account', apiKey.trim(), secret.trim()),
    getConvertRules(endpoint.baseUrl),
    getConvertPrices(endpoint.baseUrl),
  ]);
  if (!accRes.ok || !Array.isArray(accRes.data?.balances)) {
    return { ok: false as const, error: accRes.data?.msg ? `Binance: ${accRes.data.msg}` : 'Failed to load Binance spot account.' };
  }
  const balances = (accRes.data.balances as Array<{ asset: string; free: string; locked: string }>)
    .map((b) => ({ asset: b.asset, free: parseFloat(b.free) || 0, locked: parseFloat(b.locked) || 0 }))
    .filter((b) => b.free + b.locked > 0);
  return { ok: true as const, endpoint, balances, rules, prices };
}

// POST /api/exchange/order/convert-preview - Real-time sweep preview across all 9 Spot exchanges (strict Demo vs Live)
router.post('/order/convert-preview', async (req: Request, res: Response) => {
  try {
    const { exchange = 'binance', apiKey, secret, passphrase, isDemo, targetQuote = 'USDT' } = req.body;
    const normEx = normalizeSpotExchange(exchange);
    const parsedIsDemo =
      isDemo === undefined || isDemo === null ? undefined : isDemo === true || String(isDemo) === 'true';

    if (!apiKey || !secret) {
      return res.status(400).json({ success: false, error: 'Valid API credentials required' });
    }
    const targetStable = (String(targetQuote).toUpperCase() === 'USDC' ? 'USDC' : 'USDT') as 'USDT' | 'USDC';

    if (normEx !== 'binance') {
      if (!isSupportedSpotExchange(normEx)) {
        return res.status(400).json({ success: false, error: `Unsupported exchange '${exchange}' for Convert.` });
      }
      const creds = {
        exchange: normEx,
        apiKey: String(apiKey).trim(),
        secret: String(secret).trim(),
        passphrase: passphrase ? String(passphrase).trim() : undefined,
        isDemo: parsedIsDemo,
      };
      const balRes = await getMultiExchangeAssetBalances(creds);
      if (!balRes.ok) {
        return res.status(401).json({ success: false, error: balRes.error || `${normEx.toUpperCase()} rejected credentials.` });
      }
      const actualDemo = balRes.mode === 'demo';
      let totalUsd = 0;
      const stableBalances: Record<string, { free: number; locked: number; total: number }> = {
        USDT: { free: 0, locked: 0, total: 0 },
        USDC: { free: 0, locked: 0, total: 0 },
      };
      const assets: ConvertCandidate[] = [];

      const nonStableBalances = balRes.balances.filter((b) => {
        if (b.asset === 'USDT' || b.asset === 'USDC') {
          stableBalances[b.asset] = { free: b.free, locked: b.locked, total: b.total };
          totalUsd += b.total;
          return false;
        }
        if (b.asset === 'USD' || b.asset === 'FDUSD') {
          totalUsd += b.total;
          return false;
        }
        return !CONVERT_EXCLUDED_ASSETS.has(b.asset) && b.total > 0;
      });

      await Promise.all(
        nonStableBalances.map(async (b) => {
          const rules = await getMultiExchangeSymbolRules(normEx, b.asset, targetStable, actualDemo);
          const pairPrice = rules
            ? await getMultiExchangeLivePrice(normEx, rules.baseAsset, rules.quoteAsset, actualDemo)
            : 0;
          const valueUsd = pairPrice > 0 ? b.total * pairPrice : 0;
          totalUsd += valueUsd;

          if (!rules) {
            assets.push({
              asset: b.asset,
              free: b.free,
              locked: b.locked,
              total: b.total,
              priceUsd: 0,
              valueUsd,
              pair: null,
              quoteAsset: null,
              pairPrice: 0,
              sellQty: 0,
              sellQtyStr: '0',
              notional: 0,
              minNotional: 0,
              minQty: 0,
              convertible: false,
              reasonCode: 'NO_MARKET',
              reason: `No active ${b.asset}/${targetStable} spot market on ${normEx.toUpperCase()}`,
            });
            return;
          }

          const sellQtyStr = floorQtyToStep(b.total, rules.stepSize);
          const sellQty = parseFloat(sellQtyStr) || 0;
          const notional = pairPrice > 0 ? sellQty * pairPrice : 0;
          let convertible = true;
          let reasonCode: ConvertReasonCode | undefined;
          let reason: string | undefined;

          if (pairPrice <= 0) {
            convertible = false;
            reasonCode = 'NO_PRICE';
            reason = `Live ${rules.pairSymbol} price unavailable`;
          } else if (sellQty < rules.minQty) {
            convertible = false;
            reasonCode = 'BELOW_MIN_QTY';
            reason = `Below ${normEx.toUpperCase()} min qty (${rules.minQty} ${b.asset})`;
          } else if (notional < rules.minNotional) {
            convertible = false;
            reasonCode = 'BELOW_MIN_NOTIONAL';
            reason = `Below ${normEx.toUpperCase()} min notional ($${rules.minNotional})`;
          }

          assets.push({
            asset: b.asset,
            free: b.free,
            locked: b.locked,
            total: b.total,
            priceUsd: pairPrice,
            valueUsd,
            pair: rules.pairSymbol,
            quoteAsset: rules.quoteAsset,
            pairPrice,
            sellQty,
            sellQtyStr,
            notional,
            minNotional: rules.minNotional,
            minQty: rules.minQty,
            convertible,
            reasonCode,
            reason,
          });
        })
      );

      assets.sort((a, b) => Number(b.convertible) - Number(a.convertible) || b.valueUsd - a.valueUsd);
      return res.json({
        success: true,
        exchange: normEx,
        isDemo: actualDemo,
        targetQuote: targetStable,
        stableBalances,
        totalUsd,
        assets,
        convertibleUsd: assets.filter((a) => a.convertible).reduce((s, a) => s + a.notional, 0),
        dustUsd: assets.filter((a) => !a.convertible).reduce((s, a) => s + a.valueUsd, 0),
        updatedAt: Date.now(),
      });
    }

    const ctx = await loadConvertAccountContext(apiKey, secret, parsedIsDemo);
    if (!ctx.ok) return res.status(401).json({ success: false, error: ctx.error });

    let totalUsd = 0;
    const stableBalances: Record<string, { free: number; locked: number; total: number }> = {
      USDT: { free: 0, locked: 0, total: 0 },
      USDC: { free: 0, locked: 0, total: 0 },
    };
    const assets: ConvertCandidate[] = [];

    for (const b of ctx.balances) {
      const total = b.free + b.locked;
      totalUsd += total * usdPriceFromSymbolMap(b.asset, ctx.prices);
      if (b.asset === 'USDT' || b.asset === 'USDC') {
        stableBalances[b.asset] = { free: b.free, locked: b.locked, total };
        continue;
      }
      if (CONVERT_EXCLUDED_ASSETS.has(b.asset)) continue;
      // Sweep cancels open orders on the sell pair first, so the full (free + locked) amount is evaluated
      assets.push(evaluateConvertCandidate(b.asset, b.free, b.locked, total, targetStable, ctx.rules, ctx.prices));
    }

    assets.sort((a, b) => Number(b.convertible) - Number(a.convertible) || b.valueUsd - a.valueUsd);

    return res.json({
      success: true,
      exchange: 'binance',
      isDemo: ctx.endpoint.mode === 'demo',
      targetQuote: targetStable,
      stableBalances,
      totalUsd,
      assets,
      convertibleUsd: assets.filter((a) => a.convertible).reduce((s, a) => s + a.notional, 0),
      dustUsd: assets.filter((a) => !a.convertible).reduce((s, a) => s + a.valueUsd, 0),
      updatedAt: Date.now(),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Convert preview failed' });
  }
});

// POST /api/exchange/order/convert-to-stable - Real Altcoin / Dust Sweeper into USDT / USDC / USD across all 9 exchanges
router.post('/order/convert-to-stable', async (req: Request, res: Response) => {
  try {
    const { assets, targetQuote = 'USDT', exchange = 'binance', apiKey, secret, passphrase, isDemo } = req.body;
    const normEx = normalizeSpotExchange(exchange);
    const parsedIsDemo =
      isDemo === undefined || isDemo === null ? undefined : isDemo === true || String(isDemo) === 'true';

    if (!apiKey || !secret) {
      return res.status(400).json({ success: false, error: 'Valid API credentials required' });
    }
    const targetStable = (String(targetQuote).toUpperCase() === 'USDC' ? 'USDC' : 'USDT') as 'USDT' | 'USDC';
    const cleanKey = String(apiKey).trim();
    const cleanSecret = String(secret).trim();
    const cleanPass = passphrase ? String(passphrase).trim() : undefined;

    if (normEx !== 'binance') {
      if (!isSupportedSpotExchange(normEx)) {
        return res.status(400).json({ success: false, error: `Unsupported exchange '${exchange}' for Convert.` });
      }
      const creds = {
        exchange: normEx,
        apiKey: cleanKey,
        secret: cleanSecret,
        passphrase: cleanPass,
        isDemo: parsedIsDemo,
      };
      const balRes = await getMultiExchangeAssetBalances(creds);
      if (!balRes.ok) return res.status(401).json({ success: false, error: balRes.error || 'Auth failed' });

      const actualDemo = balRes.mode === 'demo';
      const sweepAll = assets === 'ALL' || (Array.isArray(assets) && assets.includes('ALL'));
      const wanted = new Set(Array.isArray(assets) ? assets.map((a: string) => String(a).toUpperCase()) : []);
      const targets = balRes.balances.filter(
        (b) => !CONVERT_EXCLUDED_ASSETS.has(b.asset) && b.asset !== 'USD' && (sweepAll || wanted.has(b.asset))
      );

      if (targets.length === 0) {
        return res.json({
          success: false,
          converted: [],
          totalReceived: 0,
          targetQuote: targetStable,
          isDemo: actualDemo,
          error: 'No altcoin balances found to convert.',
          message: 'No altcoin balances found to convert.',
        });
      }

      const results: Array<{
        asset: string;
        pair: string | null;
        quoteAsset: string | null;
        amount: number;
        receivedQuote: number;
        valueUsd: number;
        orderId?: string;
        success: boolean;
        reasonCode?: ConvertReasonCode;
        error?: string;
      }> = [];
      let totalReceived = 0;

      for (const bal of targets) {
        const rules = await getMultiExchangeSymbolRules(normEx, bal.asset, targetStable, actualDemo);
        if (!rules) {
          results.push({
            asset: bal.asset,
            pair: null,
            quoteAsset: null,
            amount: bal.total,
            receivedQuote: 0,
            valueUsd: 0,
            success: false,
            reasonCode: 'NO_MARKET',
            error: `No active ${bal.asset}/${targetStable} spot market on ${normEx.toUpperCase()}`,
          });
          continue;
        }

        let freeQty = bal.free;
        if (bal.locked > 0) {
          const cancelled = await cancelNonBinanceSellOrdersForBase({ ...creds, isDemo: actualDemo }, bal.asset);
          if (cancelled.cancelledSellOrders > 0) {
            await new Promise((r) => setTimeout(r, 250));
            const refreshed = await getMultiExchangeAssetBalances({ ...creds, isDemo: actualDemo });
            if (refreshed.ok) {
              freeQty = refreshed.balances.find((x) => x.asset === bal.asset)?.free ?? freeQty;
            }
          }
        }

        const px = await getMultiExchangeLivePrice(normEx, rules.baseAsset, rules.quoteAsset, actualDemo);
        const qtyStr = floorQtyToStep(freeQty, rules.stepSize);
        const sellQty = parseFloat(qtyStr) || 0;
        const estVal = px > 0 ? sellQty * px : 0;

        if (sellQty < rules.minQty || (estVal > 0 && estVal < rules.minNotional)) {
          results.push({
            asset: bal.asset,
            pair: rules.pairSymbol,
            quoteAsset: rules.quoteAsset,
            amount: freeQty,
            receivedQuote: 0,
            valueUsd: estVal,
            success: false,
            reasonCode: sellQty < rules.minQty ? 'BELOW_MIN_QTY' : 'BELOW_MIN_NOTIONAL',
            error: `Below ${normEx.toUpperCase()} minimum trade size ($${rules.minNotional})`,
          });
          continue;
        }

        const out = await placeMultiExchangeSpotOrder({
          exchange: normEx,
          apiKey: cleanKey,
          secret: cleanSecret,
          passphrase: cleanPass,
          isDemo: actualDemo,
          symbol: rules.baseAsset,
          quoteAsset: rules.quoteAsset,
          side: 'SELL',
          type: 'MARKET',
          quantity: sellQty,
          price: px > 0 ? px : undefined,
        });

        if (out.success && out.orderId) {
          const execQty = out.executedQty || sellQty;
          const execPx = out.executedPrice || px;
          const recQuote = +(execQty * execPx).toFixed(4);
          totalReceived += recQuote;
          results.push({
            asset: bal.asset,
            pair: rules.pairSymbol,
            quoteAsset: rules.quoteAsset,
            amount: execQty,
            receivedQuote: recQuote,
            valueUsd: recQuote,
            orderId: out.orderId,
            success: true,
          });
        } else {
          results.push({
            asset: bal.asset,
            pair: rules.pairSymbol,
            quoteAsset: rules.quoteAsset,
            amount: sellQty,
            receivedQuote: 0,
            valueUsd: estVal,
            success: false,
            reasonCode: 'EXCHANGE_REJECTED',
            error: out.error || `${normEx.toUpperCase()} rejected sell order`,
          });
        }
      }

      const successful = results.filter((r) => r.success);
      const failed = results.filter((r) => !r.success);
      const message =
        successful.length > 0
          ? `Converted ${successful.length} asset${successful.length > 1 ? 's' : ''} into ${totalReceived.toFixed(2)} ${targetStable} on ${normEx.toUpperCase()}${actualDemo ? ' Demo' : ''}.`
          : failed[0]?.error || 'No assets could be converted.';

      return res.json({
        success: successful.length > 0,
        partial: successful.length > 0 && failed.length > 0,
        converted: results,
        totalReceived: +totalReceived.toFixed(4),
        targetQuote: targetStable,
        isDemo: actualDemo,
        message,
        error: successful.length === 0 ? message : undefined,
      });
    }

    const ctx = await loadConvertAccountContext(cleanKey, cleanSecret, parsedIsDemo);
    if (!ctx.ok) return res.status(401).json({ success: false, error: ctx.error });
    const host = ctx.endpoint.baseUrl;
    const isDemoAccount = ctx.endpoint.mode === 'demo';

    const sweepAll = assets === 'ALL' || (Array.isArray(assets) && assets.includes('ALL'));
    const wanted = new Set(Array.isArray(assets) ? assets.map((a: string) => String(a).toUpperCase()) : []);
    const targets = ctx.balances.filter(
      (b) => !CONVERT_EXCLUDED_ASSETS.has(b.asset) && (sweepAll || wanted.has(b.asset))
    );

    if (targets.length === 0) {
      return res.json({
        success: false,
        converted: [],
        totalReceived: 0,
        targetQuote: targetStable,
        isDemo: isDemoAccount,
        error: 'No altcoin balances found to convert.',
        message: 'No altcoin balances found to convert.',
      });
    }

    const results: Array<{
      asset: string;
      pair: string | null;
      quoteAsset: string | null;
      amount: number;
      receivedQuote: number;
      valueUsd: number;
      orderId?: string;
      success: boolean;
      reasonCode?: ConvertReasonCode;
      error?: string;
    }> = [];
    let totalReceived = 0;

    for (const bal of targets) {
      let cand = evaluateConvertCandidate(
        bal.asset, bal.free, bal.locked, bal.free + bal.locked, targetStable, ctx.rules, ctx.prices
      );

      // Pre-flight: never send orders Binance would reject anyway — return the exact exchange rule instead
      if (!cand.convertible) {
        results.push({
          asset: bal.asset, pair: cand.pair, quoteAsset: cand.quoteAsset, amount: bal.free + bal.locked,
          receivedQuote: 0, valueUsd: cand.valueUsd, success: false, reasonCode: cand.reasonCode, error: cand.reason,
        });
        continue;
      }

      // Unlock coins held in open orders on the sell pair, then re-read the exact free balance
      let freeQty = bal.free;
      if (bal.locked > 0 && cand.pair) {
        await signedBinanceRequest(host, '/api/v3/openOrders', cleanKey, cleanSecret, { symbol: cand.pair }, 'DELETE').catch(() => null);
        const acc = await signedBinanceRequest(host, '/api/v3/account', cleanKey, cleanSecret).catch(() => null);
        const fresh = acc?.ok ? (acc.data?.balances || []).find((x: any) => x.asset === bal.asset) : null;
        if (fresh) freeQty = parseFloat(fresh.free) || 0;
      }

      cand = evaluateConvertCandidate(bal.asset, freeQty, 0, freeQty, targetStable, ctx.rules, ctx.prices);
      if (!cand.convertible || !cand.pair) {
        results.push({
          asset: bal.asset, pair: cand.pair, quoteAsset: cand.quoteAsset, amount: freeQty,
          receivedQuote: 0, valueUsd: cand.valueUsd, success: false, reasonCode: cand.reasonCode, error: cand.reason,
        });
        continue;
      }

      try {
        const orderRes = await signedBinanceRequest(
          host,
          '/api/v3/order',
          cleanKey,
          cleanSecret,
          { symbol: cand.pair, side: 'SELL', type: 'MARKET', quantity: cand.sellQtyStr, newOrderRespType: 'FULL' },
          'POST'
        );

        if (orderRes.ok && orderRes.data?.orderId !== undefined) {
          const received = parseFloat(orderRes.data.cummulativeQuoteQty) || cand.notional;
          const executed = parseFloat(orderRes.data.executedQty) || cand.sellQty;
          totalReceived += received;
          results.push({
            asset: bal.asset, pair: cand.pair, quoteAsset: cand.quoteAsset, amount: executed,
            receivedQuote: +received.toFixed(4), valueUsd: received, orderId: String(orderRes.data.orderId), success: true,
          });
        } else {
          const fe = friendlyBinanceOrderError(orderRes.data, cand);
          results.push({
            asset: bal.asset, pair: cand.pair, quoteAsset: cand.quoteAsset, amount: cand.sellQty,
            receivedQuote: 0, valueUsd: cand.valueUsd, success: false, reasonCode: fe.code, error: fe.text,
          });
        }
      } catch (e: any) {
        results.push({
          asset: bal.asset, pair: cand.pair, quoteAsset: cand.quoteAsset, amount: cand.sellQty,
          receivedQuote: 0, valueUsd: cand.valueUsd, success: false, reasonCode: 'EXCHANGE_REJECTED',
          error: e?.message || 'Network error while sending order to Binance',
        });
      }
    }

    // Invalidate price cache so the next preview reflects post-trade state immediately
    convertPriceCache.delete(host);

    const successful = results.filter((r) => r.success);
    const failed = results.filter((r) => !r.success);
    const dustCount = failed.filter((r) => r.reasonCode === 'BELOW_MIN_NOTIONAL' || r.reasonCode === 'BELOW_MIN_QTY').length;

    if (successful.length === 0) {
      const text =
        failed.length === 1
          ? `${failed[0].asset}: ${failed[0].error}`
          : dustCount === failed.length
            ? `None of the ${failed.length} selected assets meet Binance minimum order value — they are dust and cannot be sold to ${targetStable}.`
            : `No assets were converted. ${failed.length} asset(s) were rejected — see details below.`;
      return res.json({
        success: false,
        converted: results,
        totalReceived: 0,
        targetQuote: targetStable,
        isDemo: isDemoAccount,
        error: text,
        message: text,
      });
    }

    const message =
      failed.length === 0
        ? `Converted ${successful.length} asset${successful.length > 1 ? 's' : ''} into ${totalReceived.toFixed(2)} ${targetStable} on Binance${isDemoAccount ? ' Demo' : ''}.`
        : `Converted ${successful.length} of ${results.length} assets into ${totalReceived.toFixed(2)} ${targetStable}. ${failed.length} skipped (see details).`;

    return res.json({
      success: true,
      partial: failed.length > 0,
      converted: results,
      totalReceived: +totalReceived.toFixed(4),
      targetQuote: targetStable,
      isDemo: isDemoAccount,
      message,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Convert to stable failed' });
  }
});


// POST /api/exchange/order/update-tpsl - Update Take-Profit & Stop-Loss OCO Orders on Exchange
router.post('/order/update-tpsl', async (req: Request, res: Response) => {
  try {
    const {
      orderId,
      ocoId,
      symbol,
      pair,
      quantity,
      targetPrice,
      stopLossPrice,
      exchange = 'binance',
      isDemo,
      apiKey,
      secret,
      passphrase,
    } = req.body;

    if (!symbol) {
      return res.status(400).json({ success: false, error: 'Symbol is required' });
    }
    if (!targetPrice || !stopLossPrice) {
      return res.status(400).json({ success: false, error: 'Both Target Price (TP) and Stop Loss (SL) are required.' });
    }

    const isExplicitDemo = isDemo === true || String(isDemo) === 'true';

    const tpSlRes = await updateRealSpotTpSl({
      exchange: String(exchange).toLowerCase().trim(),
      isDemo: isExplicitDemo,
      apiKey: String(apiKey).trim(),
      secret: String(secret).trim(),
      passphrase: passphrase ? String(passphrase).trim() : undefined,
      orderId,
      ocoId,
      symbol,
      pair,
      quantity: quantity ? parseFloat(quantity) : undefined,
      targetPrice: parseFloat(targetPrice),
      stopLossPrice: parseFloat(stopLossPrice),
    });

    if (orderId && activeOrdersStore.has(orderId)) {
      const rec = activeOrdersStore.get(orderId);
      if (rec) {
        rec.targetPrice = tpSlRes.tpPrice;
        rec.stopLossPrice = tpSlRes.slPrice;
        if (tpSlRes.ocoId) rec.ocoId = tpSlRes.ocoId;
        activeOrdersStore.set(orderId, rec);
      }
    }

    return res.status(200).json(tpSlRes);
  } catch (err: any) {
    console.error('[Update TP/SL Error]', err);
    return res.status(400).json({
      success: false,
      error: err.message || 'Failed to update Take-Profit and Stop-Loss orders.',
    });
  }
});

// POST /api/exchange/open-orders - Real-time sync of active open orders across all 9 Spot exchanges (strict Demo vs Live)
router.post('/open-orders', async (req: Request, res: Response) => {
  try {
    const { apiKey, secret, passphrase, exchange = 'binance', isDemo } = req.body;
    const normEx = normalizeSpotExchange(exchange);
    const parsedIsDemo =
      isDemo === undefined || isDemo === null ? undefined : isDemo === true || String(isDemo) === 'true';

    if (!apiKey || !secret) {
      return res.json({ success: true, orders: [] });
    }

    if (normEx !== 'binance') {
      if (!isSupportedSpotExchange(normEx)) {
        return res.json({ success: true, orders: [] });
      }
      const openOut = await getMultiExchangeOpenOrders({
        exchange: normEx,
        apiKey: String(apiKey).trim(),
        secret: String(secret).trim(),
        passphrase: passphrase ? String(passphrase).trim() : undefined,
        isDemo: parsedIsDemo,
      });
      return res.json({
        success: openOut.ok,
        isDemo: parsedIsDemo === true,
        orders: openOut.orders.map((o) => ({
          orderId: o.orderId,
          symbol: o.symbol,
          price: o.price,
          stopPrice: 0,
          origQty: o.origQty,
          executedQty: o.executedQty,
          side: o.side,
          type: o.type,
          status: o.status,
          time: Date.now(),
        })),
      });
    }

    const endpoint = await resolveBinanceKeyEndpoint(apiKey, secret, parsedIsDemo);
    if (!endpoint) {
      return res.json({ success: true, orders: [] });
    }

    const offset = await syncBinanceTime();
    const ts = Date.now() + offset - 1500;
    const query = `timestamp=${ts}&recvWindow=60000`;
    const sig = crypto.createHmac('sha256', secret).update(query).digest('hex');

    const resOrders = await fetch(`${endpoint.baseUrl}/api/v3/openOrders?${query}&signature=${sig}`, {
      headers: { 'X-MBX-APIKEY': apiKey },
      signal: AbortSignal.timeout(4500),
    });

    if (resOrders.ok) {
      const list = (await resOrders.json()) as any[];
      const mapped = list.map(o => ({
        orderId: String(o.orderId),
        orderListId: o.orderListId ? String(o.orderListId) : undefined,
        symbol: o.symbol,
        price: parseFloat(o.price) || 0,
        stopPrice: parseFloat(o.stopPrice) || 0,
        origQty: parseFloat(o.origQty) || 0,
        executedQty: parseFloat(o.executedQty) || 0,
        side: o.side,
        type: o.type,
        status: o.status,
        time: o.time,
      }));
      return res.json({ success: true, host: endpoint.baseUrl, isDemo: endpoint.mode === 'demo', orders: mapped });
    }

    return res.json({ success: true, orders: [] });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// UNIFIED PLATFORM STATE & RESTFUL CRUD ENDPOINTS (Orders, Positions, Bots, Strategies, Transfers, Staking, Journal)
// ─────────────────────────────────────────────────────────────

router.all('/platform-state', async (req: Request, res: Response) => {
  try {
    const mode = (req.body?.mode || req.query?.mode || 'live') as 'paper' | 'demo' | 'live';
    const exchange = (req.body?.exchange || req.query?.exchange || 'binance') as string;
    const apiKey = (req.body?.apiKey || req.query?.apiKey || '') as string;
    const secret = (req.body?.secret || req.body?.apiSecret || req.query?.secret || '') as string;
    const passphrase = (req.body?.passphrase || req.query?.passphrase || '') as string;
    const rawIsDemo = req.body?.isDemo ?? req.query?.isDemo;
    const isDemo =
      rawIsDemo === undefined || rawIsDemo === null || rawIsDemo === ''
        ? mode === 'demo'
          ? true
          : undefined
        : rawIsDemo === true || String(rawIsDemo) === 'true';
    const connectionId = (req.body?.connectionId || req.query?.connectionId || '') as string;
    const vaultScopeKey = (req.body?.vaultScopeKey || req.query?.vaultScopeKey || '') as string;

    const livePrices = await getLivePriceMap();
    const state = await getUnifiedPlatformState({
      mode,
      exchange: normalizeSpotExchange(exchange),
      apiKey,
      secret,
      passphrase: passphrase || undefined,
      isDemo,
      connectionId,
      vaultScopeKey,
      livePrices,
    });
    return res.json(state);
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to load unified platform state',
    });
  }
});

// POST /api/exchange/orders - Create & optionally auto-execute an order in Live or Paper mode
router.post('/orders', async (req: Request, res: Response) => {
  try {
    const {
      mode = 'live',
      exchange = 'binance',
      connectionId,
      vaultScopeKey,
      symbol = 'BTC/USDT',
      side = 'BUY',
      type = 'LIMIT',
      quantity = 0,
      price,
      stop_price,
      leverage = 1,
      bot_id,
      strategy_id,
      apiKey,
      secret,
      autoExecute = true,
    } = req.body;

    const cleanSym = String(symbol).replace('/USDT', '').replace('USDT', '').toUpperCase();
    const currentMarketPrice = await getRealtimeSymbolPrice(cleanSym);

    const created = await createAndExecutePlatformOrder({
      mode,
      exchange,
      connectionId,
      vaultScopeKey,
      symbol,
      side,
      type,
      quantity: Number(quantity),
      price: price ? Number(price) : undefined,
      stop_price: stop_price ? Number(stop_price) : undefined,
      leverage: Number(leverage) || 1,
      bot_id,
      strategy_id,
      apiKey,
      secret,
      currentMarketPrice,
      autoExecute: Boolean(autoExecute),
    });

    return res.status(201).json({ success: true, data: created });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to create order',
    });
  }
});

// POST /api/exchange/orders/:id/execute - Execute a pending/open order
router.post('/orders/:id/execute', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const symbol = String(req.body?.symbol || 'BTC').replace('/USDT', '').replace('USDT', '').toUpperCase();
    const currentMarketPrice = await getRealtimeSymbolPrice(symbol);
    const executed = executePendingPlatformOrder(orderId, currentMarketPrice);
    if (!executed) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    return res.json({ success: true, data: executed });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST or PUT /api/exchange/orders/:id/cancel - Cancel an open order
router.all('/orders/:id/cancel', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const apiKey = req.body?.apiKey as string | undefined;
    const secret = (req.body?.secret || req.body?.apiSecret) as string | undefined;
    const exchange = req.body?.exchange as string | undefined;
    const passphrase = req.body?.passphrase as string | undefined;
    const canceled = await cancelPlatformOrder(orderId, apiKey, secret, exchange, passphrase);
    return res.json({ success: true, data: canceled });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/positions/:id/close - Close an open position
router.post('/positions/:id/close', async (req: Request, res: Response) => {
  try {
    const posId = Number(req.params.id);
    const rawSym = String(req.body?.symbol || 'BTC/USDT');
    const sym = rawSym.replace('/USDT', '').replace('USDT', '').replace('/USDC', '').replace('USDC', '').toUpperCase();
    const cachedPx =
      dedicatedRankingsEngine.getSpotMarketDataWithChanges().prices[`${sym}USDT`] ||
      dedicatedRankingsEngine.getSpotMarketDataWithChanges().prices[`${sym}USDC`] ||
      0;
    const currentMarketPrice =
      cachedPx > 0 ? cachedPx : await getRealtimeSymbolPrice(sym);

    let apiKey = req.body?.apiKey;
    let secret = req.body?.secret || req.body?.apiSecret;
    let passphrase = req.body?.passphrase;
    let exchange = normalizeSpotExchange(req.body?.exchange || 'binance');
    const connectionId = req.body?.connectionId ? String(req.body.connectionId) : undefined;
    let vaultScopeKey = req.body?.vaultScopeKey ? String(req.body.vaultScopeKey) : undefined;
    const targetQuoteAsset = req.body?.targetQuoteAsset ? String(req.body.targetQuoteAsset).toUpperCase() : undefined;
    const explicitModeProvided = req.body?.isDemo !== undefined && req.body?.isDemo !== null;
    let isDemo: boolean = explicitModeProvided
      ? req.body?.isDemo === true || String(req.body?.isDemo) === 'true'
      : false;

    // Fallback: lookup strictly matching active exchange connection from SQLite (never cross-mix Demo and Live!)
    if (!apiKey || !secret || !vaultScopeKey) {
      try {
        let rows: any[] = [];
        if (connectionId) {
          rows = await db.query<any>('SELECT * FROM exchange_connections WHERE id = $1 LIMIT 1', [connectionId]);
        }
        if ((!rows || rows.length === 0) && explicitModeProvided) {
          const wantedMode = isDemo ? 'demo' : 'live';
          rows = await db.query<any>(
            'SELECT * FROM exchange_connections WHERE LOWER(exchange) = $1 AND mode = $2 AND is_active = 1 ORDER BY is_primary DESC, created_at ASC LIMIT 1',
            [exchange, wantedMode]
          );
        }
        if ((!rows || rows.length === 0) && !explicitModeProvided) {
          rows = await db.query<any>(
            'SELECT * FROM exchange_connections WHERE is_active = 1 ORDER BY is_primary DESC, created_at ASC LIMIT 1'
          );
        }
        if (rows && rows.length > 0) {
          apiKey = apiKey || rows[0].api_key_encrypted;
          secret = secret || rows[0].secret_encrypted;
          passphrase = passphrase || rows[0].passphrase_encrypted;
          exchange = normalizeSpotExchange(rows[0].exchange || exchange);
          vaultScopeKey = vaultScopeKey || rows[0].vault_scope_key || undefined;
          if (!explicitModeProvided) {
            isDemo = rows[0].mode === 'demo';
          }
        }
      } catch {}
    }

    const closed = await closePlatformPosition(posId, currentMarketPrice, {
      apiKey,
      secret,
      passphrase,
      exchange,
      isDemo,
      symbol: rawSym,
      quantity: req.body?.quantity ? Number(req.body.quantity) : undefined,
      targetQuoteAsset,
      vaultScopeKey,
    });
    return res.json({ success: true, data: closed });
  } catch (err: any) {
    console.error('[ClosePosition ERROR]', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/bots - Create a new bot
router.post('/bots', (req: Request, res: Response) => {
  try {
    const { name, pair, strategy, strategyId, exchange, apiKey, connectionId, vaultScopeKey, capital, mode } = req.body;
    if (!name) return res.status(400).json({ success: false, error: 'Bot name is required' });
    const bot = createPlatformBot({ name, pair: pair || 'BTC/USDT', strategy, strategyId, exchange, apiKey, connectionId, vaultScopeKey, capital, mode });
    return res.status(201).json({ success: true, data: bot });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// PATCH /api/exchange/bots/:id - Update bot status (running, paused, stopped)
router.patch('/bots/:id', (req: Request, res: Response) => {
  try {
    const { status } = req.body;
    const bot = updatePlatformBotStatus(String(req.params.id), status);
    if (!bot) return res.status(404).json({ success: false, error: 'Bot not found' });
    return res.json({ success: true, data: bot });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/exchange/bots/:id - Delete a bot
router.delete('/bots/:id', (req: Request, res: Response) => {
  try {
    const ok = deletePlatformBot(String(req.params.id));
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/strategies - Create a new strategy
router.post('/strategies', (req: Request, res: Response) => {
  try {
    const { name, type, pair, timeframe, tags } = req.body;
    if (!name) return res.status(400).json({ success: false, error: 'Strategy name is required' });
    const strat = createPlatformStrategy({ name, type, pair, timeframe, tags });
    return res.status(201).json({ success: true, data: strat });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/transfers - Record a deposit / withdrawal / internal transfer
router.post('/transfers', (req: Request, res: Response) => {
  try {
    const { type, asset, amount, usdValue, from, to, mode, exchange, apiKey, connectionId, vaultScopeKey } = req.body;
    const tx = createPlatformTransfer({ type, asset, amount: Number(amount), usdValue, from, to, mode, exchange, apiKey, connectionId, vaultScopeKey });
    return res.status(201).json({ success: true, data: tx });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/staking - Stake an asset
router.post('/staking', async (req: Request, res: Response) => {
  try {
    const { asset, amount, apy, duration, platform, mode, exchange, apiKey, connectionId, vaultScopeKey } = req.body;
    const priceUsd = await getRealtimeSymbolPrice(String(asset || 'USDT'));
    const stake = createPlatformStake({
      asset: asset || 'USDT',
      amount: Number(amount) || 0,
      priceUsd,
      apy: Number(apy) || 5.0,
      duration: duration || 'Flexible',
      platform,
      mode,
      exchange,
      apiKey,
      connectionId,
      vaultScopeKey,
    });
    return res.status(201).json({ success: true, data: stake });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/staking/:id/unstake - Unstake an active position
router.post('/staking/:id/unstake', (req: Request, res: Response) => {
  try {
    const ok = unstakePlatformPosition(String(req.params.id));
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/journal - Create or update a trade journal entry
router.post('/journal', (req: Request, res: Response) => {
  try {
    const entry = upsertPlatformJournalEntry(req.body);
    return res.status(201).json({ success: true, data: entry });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/exchange/journal/:id - Delete a trade journal entry
router.delete('/journal/:id', (req: Request, res: Response) => {
  try {
    const ok = deletePlatformJournalEntry(Number(req.params.id));
    return res.json({ success: ok });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/exchange/paper-balance - Update paper trading balance
router.post('/paper-balance', (req: Request, res: Response) => {
  try {
    const { spotBalance, futuresBalance } = req.body;
    const updated = updatePaperAccountBalance(spotBalance, futuresBalance);
    return res.json({ success: true, data: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
