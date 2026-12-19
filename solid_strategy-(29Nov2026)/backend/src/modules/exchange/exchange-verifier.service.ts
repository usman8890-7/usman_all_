import crypto from 'node:crypto';
import { binanceHttpsJsonRequest } from './binance-spot.service.js';
import {
  isSupportedSpotExchange,
  normalizeSpotExchange,
  verifyMultiExchangeAccount,
} from './multi-exchange.service.js';

export interface VerifyKeyParams {
  exchange: string;
  apiKey: string;
  apiSecret: string;
  passphrase?: string;
  mode?: 'live' | 'demo';
  isDemo?: boolean;
}

export interface VerifyKeyResult {
  verified: boolean;
  exchange: string;
  mode: 'live' | 'demo';
  accountType: string;
  accountUid?: string;
  assetsFingerprint?: Array<{ asset: string; total: number }>;
  message: string;
  error?: string;
  rawDetails?: any;
}

/**
 * Dynamic Atomic Server Time Fetcher for Binance endpoints.
 * Eliminates local PC clock drift issues.
 */
async function fetchBinanceServerTime(baseUrl: string): Promise<number> {
  try {
    const res = await binanceHttpsJsonRequest(`${baseUrl}/api/v3/time`, { timeoutMs: 6000 });
    if (res.ok) {
      const data = res.data as { serverTime?: number };
      if (typeof data?.serverTime === 'number' && data.serverTime > 0) {
        return data.serverTime;
      }
    }
  } catch {}
  return Date.now();
}

async function probeBinanceEndpoint(
  baseUrl: string,
  apiKey: string,
  apiSecret: string
): Promise<{ ok: boolean; status: number; data: any; workingSecret?: string }> {
  const cleanSec = (apiSecret || '').trim().replace(/['"]/g, '');
  const candidates = cleanSec.length === 65 ? [cleanSec.slice(1), cleanSec.slice(0, 64), cleanSec] : [cleanSec];

  for (const sec of candidates) {
    const serverTime = (await fetchBinanceServerTime(baseUrl)) - 1500;
    const query = `timestamp=${serverTime}&recvWindow=60000`;
    const signature = crypto.createHmac('sha256', sec).update(query).digest('hex');
    const url = `${baseUrl}/api/v3/account?${query}&signature=${signature}`;

    let res = await binanceHttpsJsonRequest(url, {
      headers: { 'X-MBX-APIKEY': apiKey },
      timeoutMs: 12000,
    });
    if (res.status === 0) {
      await new Promise((r) => setTimeout(r, 250));
      res = await binanceHttpsJsonRequest(url, {
        headers: { 'X-MBX-APIKEY': apiKey },
        timeoutMs: 12000,
      });
    }
    if (res.ok && Array.isArray(res.data?.balances)) {
      return { ok: true, status: res.status, data: res.data, workingSecret: sec };
    }
    if (sec === candidates[candidates.length - 1]) {
      return {
        ok: res.ok,
        status: res.status,
        data: res.data || (res.errorMessage ? { msg: res.errorMessage } : null),
      };
    }
  }

  return { ok: false, status: 0, data: null };
}

/**
 * Real Exchange Handshake & Authentication Verifier across all 9 Spot exchanges.
 * Respects strict Demo vs Live isolation when mode/isDemo is explicitly specified.
 */
export async function verifyExchangeCredentials(params: VerifyKeyParams): Promise<VerifyKeyResult> {
  const { exchange, apiKey, apiSecret, passphrase } = params;
  const normEx = normalizeSpotExchange(exchange);
  const cleanKey = (apiKey || '').trim();
  const cleanSecret = (apiSecret || '').trim();
  const cleanPass = (passphrase || '').trim();
  const preferredIsDemo =
    params.isDemo !== undefined
      ? Boolean(params.isDemo)
      : params.mode === 'demo'
      ? true
      : params.mode === 'live'
      ? false
      : undefined;

  if (!cleanKey || !cleanSecret) {
    return {
      verified: false,
      exchange: normEx,
      mode: preferredIsDemo ? 'demo' : 'live',
      accountType: 'unverified',
      message: 'API Key and API Secret are required.',
      error: 'API Key and API Secret cannot be empty.',
    };
  }

  if (cleanKey.length < 8 || cleanSecret.length < 8) {
    return {
      verified: false,
      exchange: normEx,
      mode: preferredIsDemo ? 'demo' : 'live',
      accountType: 'unverified',
      message: `${normEx.toUpperCase()} rejected credentials: Key or secret length is too short to be authentic.`,
      error: 'Invalid API key format: Key and Secret must be authentic exchange strings.',
    };
  }

  try {
    // 1. BINANCE (Strict Demo/Testnet vs Live Spot separation)
    if (normEx === 'binance') {
      const extractBinanceFingerprint = (balances: any[]): Array<{ asset: string; total: number }> => {
        if (!Array.isArray(balances)) return [];
        return balances
          .map((b) => ({
            asset: String(b.asset || '').toUpperCase(),
            total: (parseFloat(b.free || '0') || 0) + (parseFloat(b.locked || '0') || 0),
          }))
          .filter((b) => b.asset && b.total > 0.00000001);
      };

      const targets: Array<{ url: string; mode: 'live' | 'demo'; label: string; accountType: string }> =
        preferredIsDemo === true
          ? [
              { url: 'https://testnet.binance.vision', mode: 'demo', label: 'Binance Testnet Spot', accountType: 'SPOT_TESTNET' },
              { url: 'https://demo-api.binance.com', mode: 'demo', label: 'Binance Demo Spot', accountType: 'SPOT_DEMO' },
            ]
          : preferredIsDemo === false
          ? [{ url: 'https://api.binance.com', mode: 'live', label: 'Binance Live Spot', accountType: 'SPOT' }]
          : [
              { url: 'https://testnet.binance.vision', mode: 'demo', label: 'Binance Testnet Spot', accountType: 'SPOT_TESTNET' },
              { url: 'https://demo-api.binance.com', mode: 'demo', label: 'Binance Demo Spot', accountType: 'SPOT_DEMO' },
              { url: 'https://api.binance.com', mode: 'live', label: 'Binance Live Spot', accountType: 'SPOT' },
            ];

      const results = await Promise.all(
        targets.map(async (t) => {
          const res = await probeBinanceEndpoint(t.url, cleanKey, cleanSecret).catch((e) => ({
            ok: false,
            status: 0,
            data: { msg: e?.message || 'Network error' },
          }));
          return { target: t, res };
        })
      );

      for (const item of results) {
        if (item.res.ok && Array.isArray(item.res.data?.balances)) {
          const uid =
            item.res.data?.uid !== undefined && item.res.data?.uid !== null
              ? String(item.res.data.uid)
              : undefined;
          return {
            verified: true,
            exchange: 'binance',
            mode: item.target.mode,
            accountType:
              item.target.mode === 'live'
                ? item.res.data.accountType || item.target.accountType
                : item.target.accountType,
            accountUid: uid,
            assetsFingerprint: extractBinanceFingerprint(item.res.data.balances),
            message: `${item.target.label} Account authenticated successfully.`,
            rawDetails: {
              uid,
              balancesCount: item.res.data.balances.length,
              permissions: item.res.data.permissions,
              canTrade: item.res.data.canTrade,
            },
          };
        }
      }

      const sigErr = results.find((r) => r.res.data?.code === -1022);
      const picked = sigErr || results.find((r) => r.res.data?.msg) || results[0];
      const firstErr = picked?.res.data?.msg
        ? `${picked.target.label}: ${picked.res.data.msg}`
        : `Binance returned status ${results.find((r) => r.res.status > 0)?.res.status || 401}`;
      const modeHint = preferredIsDemo === true ? 'Demo ' : preferredIsDemo === false ? 'Live ' : '';
      return {
        verified: false,
        exchange: 'binance',
        mode: preferredIsDemo ? 'demo' : 'live',
        accountType: 'unverified',
        message: `Binance ${modeHint}rejected credentials: ${firstErr}`,
        error: firstErr,
      };
    }

    // 2-9. ALL OTHER 8 EXCHANGES (Coinbase, Bybit, OKX, Kraken, KuCoin, Bitget, Gate, MEXC)
    if (isSupportedSpotExchange(normEx)) {
      const verifyOut = await verifyMultiExchangeAccount({
        exchange: normEx,
        apiKey: cleanKey,
        secret: cleanSecret,
        passphrase: cleanPass,
        isDemo: preferredIsDemo,
      });

      if (verifyOut.valid) {
        const detectedMode = verifyOut.detectedMode || (preferredIsDemo ? 'demo' : 'live');
        return {
          verified: true,
          exchange: normEx,
          mode: detectedMode,
          accountType: verifyOut.accountType || 'SPOT',
          assetsFingerprint: verifyOut.topAssets.map((a) => ({ asset: a.asset, total: a.total })),
          message: `${normEx.toUpperCase()} ${detectedMode === 'demo' ? 'Demo' : 'Live'} Spot Account authenticated successfully.`,
          rawDetails: {
            balancesCount: verifyOut.balancesCount,
            permissions: verifyOut.permissions,
          },
        };
      }

      return {
        verified: false,
        exchange: normEx,
        mode: verifyOut.detectedMode || (preferredIsDemo ? 'demo' : 'live'),
        accountType: 'unverified',
        message: `${normEx.toUpperCase()} rejected credentials: ${verifyOut.error || 'Authentication failed'}`,
        error: verifyOut.error || 'Authentication failed',
      };
    }

    return {
      verified: false,
      exchange: normEx,
      mode: 'live',
      accountType: 'unverified',
      message: `Unsupported exchange: ${normEx}`,
      error: `Unsupported exchange: ${normEx}`,
    };
  } catch (err: any) {
    return {
      verified: false,
      exchange: normEx,
      mode: preferredIsDemo ? 'demo' : 'live',
      accountType: 'unverified',
      message: `Failed to connect to ${normEx.toUpperCase()} API: ${err?.message || 'Network error'}`,
      error: err?.message || 'Network error during handshake',
    };
  }
}
