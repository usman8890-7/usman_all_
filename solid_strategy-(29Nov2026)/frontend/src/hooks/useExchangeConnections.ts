import { useState, useEffect, useCallback } from 'react';
import { exchangeApi } from '@/services/api/exchangeApi';
import { supabase } from '@/lib/supabase';
import { getLiveOrCachedTicker, subscribeToLiveTickerTicks, registerLiveSymbols } from '@/hooks/useLiveExchangeData';

export const UNIFIED_EXCHANGE_STORAGE_KEY = 'ss_exchange_connections_v2';
export const LEGACY_EXCHANGE_STORAGE_KEY = 'solid_exchange_connections';
export const PRIMARY_EXCHANGE_MAP_KEY = 'ss_exchange_primary_map_v1';
export const ACTIVE_GATEWAY_ID_KEY = 'ss_active_gateway_connection_id_v1';
export const ARCHIVED_VAULT_INSPECT_KEY = 'ss_inspecting_archived_vault_v1';

export interface AllowedExchange {
  id: string;
  name: string;
  region: 'Global' | 'Middle East' | 'Europe' | 'Asia' | 'Americas';
  regulation: string;
  status: 'Operational' | 'Active';
  needsPassphrase?: boolean;
}

export const ALLOWED_EXCHANGES: AllowedExchange[] = [
  // ─── Top Tier-1 Global Regulated & Liquid Exchanges ───
  { id: 'binance', name: 'Binance', region: 'Global', regulation: 'VARA / EU MiCA / Global Leader', status: 'Operational' },
  { id: 'coinbase', name: 'Coinbase', region: 'Americas', regulation: 'US SEC / UK FCA / EU MiCA', status: 'Operational' },
  { id: 'bybit', name: 'Bybit', region: 'Global', regulation: 'Dubai VARA / Institutional Tier-1', status: 'Operational' },
  { id: 'okx', name: 'OKX', region: 'Global', regulation: 'Dubai VARA / EU VASP / Global', status: 'Operational', needsPassphrase: true },
  { id: 'kraken', name: 'Kraken', region: 'Europe', regulation: 'UK FCA / FinCEN / EU DLT', status: 'Operational' },
  { id: 'kucoin', name: 'KuCoin', region: 'Global', regulation: 'Global / AUSTRAC Compliant', status: 'Operational', needsPassphrase: true },
  { id: 'bitget', name: 'Bitget', region: 'Global', regulation: 'Global / Poland VASP / Lithuania', status: 'Operational', needsPassphrase: true },
  { id: 'gate', name: 'Gate.io', region: 'Global', regulation: 'Malta MFSA / Hong Kong TCSP', status: 'Operational' },
  { id: 'mexc', name: 'MEXC', region: 'Global', regulation: 'Global / High Liquidity Spot', status: 'Operational' },
];

export interface ExchangeConnectionRecord {
  id: string;
  user_id: string;
  exchange: string;
  api_key_encrypted?: string;
  secret_encrypted?: string;
  passphrase_encrypted?: string;
  vault_scope_key?: string;
  account_uid?: string;
  label?: string;
  is_primary?: boolean;
  mode: 'live' | 'demo' | string;
  is_active: boolean;
  permissions?: string[];
  created_at: string;
}

export interface StoredVaultRecord {
  scopeKey: string;
  exchange: string;
  environment: 'live' | 'demo';
  label: string;
  accountUid?: string;
  maskedKeyHint?: string;
  status: 'active' | 'disconnected';
  lastTotalEquityUsd: number;
  lastAvailableStableUsd: number;
  lastInOrderLockedUsd: number;
  lastAllocatedCoinUsd: number;
  lastAssets: Array<{
    asset: string;
    name?: string;
    category?: 'stablecoins' | 'majors' | 'altcoins';
    free?: number;
    locked?: number;
    total: number;
    priceUsd: number;
    valueUsd: number;
    change24h?: number;
  }>;
  botsCount: number;
  runningBotsCount: number;
  ordersCount: number;
  openPositionsCount: number;
  transfersCount: number;
  stakingCount: number;
  journalCount: number;
  createdAt: string;
  lastSyncedAt: string;
  disconnectedAt?: string | null;
}

export interface WalletAssetBalance {
  symbol: string;
  name: string;
  category?: 'stablecoins' | 'majors' | 'altcoins';
  amount: string;
  rawAmount: number;
  free?: number;
  locked?: number;
  usdValue: string;
  rawUsdValue: number;
  price: number;
  change24h: number;
  isUp: boolean;
}

/**
 * Normalizes, merges, and deduplicates exchange connections from all platform storage silos
 * ('ss_exchange_connections_v2' and 'solid_exchange_connections'), ensuring:
 * 1. Identical API keys on the same exchange are merged into a single record.
 * 2. Demo vs Live mode is accurately preserved across all pages.
 * 3. Exactly ONE active connection per exchange is marked `is_primary: true`.
 */
export function normalizeAndUnifyConnections(rawItems: any[]): ExchangeConnectionRecord[] {
  if (!Array.isArray(rawItems)) return [];

  // Check if live balances cache already detected demo mode for any exchange
  let liveBalanceModes: Record<string, 'demo' | 'live'> = {};
  let primaryMap: Record<string, { id?: string; apiKey?: string }> = {};
  let deletedIds = new Set<string>();
  if (typeof window !== 'undefined') {
    try {
      const balRaw = localStorage.getItem('solid_live_exchange_balances');
      if (balRaw) {
        const parsedBal = JSON.parse(balRaw);
        for (const [exKey, val] of Object.entries(parsedBal || {})) {
          if (val && typeof (val as any).isDemo === 'boolean') {
            liveBalanceModes[exKey.toLowerCase()] = (val as any).isDemo ? 'demo' : 'live';
          }
        }
      }
    } catch {}
    try {
      const pmRaw = localStorage.getItem(PRIMARY_EXCHANGE_MAP_KEY);
      if (pmRaw) {
        const parsedPm = JSON.parse(pmRaw);
        if (parsedPm && typeof parsedPm === 'object') {
          primaryMap = parsedPm;
        }
      }
    } catch {}
    try {
      const rawDel = localStorage.getItem('ss_exchange_deleted_ids_v1');
      if (rawDel) {
        const parsed = JSON.parse(rawDel);
        if (Array.isArray(parsed)) {
          // Strictly keep connection IDs (ignore raw API keys)
          const validIds = parsed.map(String).filter(id => id.length < 50 || id.startsWith('conn_'));
          deletedIds = new Set(validIds);
        }
      }
    } catch {}
  }

  const byKeyOrId = new Map<string, ExchangeConnectionRecord>();
  const usedIds = new Set<string>();

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== 'object') continue;
    const exchange = String(raw.exchange || 'binance').toLowerCase().trim();
    const apiKey = String(raw.api_key_encrypted || '').trim();
    const secret = String(raw.secret_encrypted || '').trim();

    // Skip permanently deleted accounts strictly by their unique ID
    if (deletedIds.has(String(raw.id || ''))) {
      continue;
    }
    const passphrase = raw.passphrase_encrypted ? String(raw.passphrase_encrypted).trim() : undefined;
    let idStr = String(raw.id || '').trim();
    const keyFingerprint =
      apiKey.length >= 12
        ? `${apiKey.slice(0, 6)}_${apiKey.slice(-6)}`
        : apiKey.length > 0
        ? apiKey
        : `acc_${i + 1}`;
    // Ensure legacy generic IDs ("conn_binance_default") or duplicate IDs become strictly unique per API key
    if (!idStr || idStr === `conn_${exchange}_default` || usedIds.has(idStr)) {
      idStr = `conn_${exchange}_${keyFingerprint}`;
      if (usedIds.has(idStr)) {
        idStr = `${idStr}_${usedIds.size + 1}`;
      }
    }
    const rawLabel = String(raw.label || '').trim();

    // Determine mode ('demo' vs 'live')
    const combinedText = `${exchange} ${apiKey} ${rawLabel} ${raw.mode || ''}`.toLowerCase();
    let mode: 'live' | 'demo' = 'live';
    if (
      raw.mode === 'demo' ||
      apiKey.startsWith('TgW5s6') ||
      combinedText.includes('demo') ||
      combinedText.includes('testnet') ||
      combinedText.includes('sandbox') ||
      liveBalanceModes[exchange] === 'demo'
    ) {
      mode = 'demo';
    }

    const exName = ALLOWED_EXCHANGES.find(e => e.id === exchange)?.name || exchange.toUpperCase();
    const cleanedNumLabel = /^\d+\.?$/.test(rawLabel) ? `${exName} ${rawLabel.replace('.', '')}` : rawLabel;
    let finalLabel = cleanedNumLabel || `${exName} ${mode === 'demo' ? 'Demo Account' : 'Live Account'}`;
    if (mode === 'demo' && finalLabel.includes('Live Account')) {
      finalLabel = finalLabel.replace('Live Account', 'Demo Account');
    }

    // Deduplication key: if API key exists, deduplicate by (exchange + apiKey); otherwise by id
    const dedupKey = apiKey.length >= 8 ? `${exchange}::key::${apiKey}` : `${exchange}::id::${idStr}`;

    const existing = byKeyOrId.get(dedupKey);
    if (existing) {
      // Merge into existing record, keeping demo mode, primary status from newest source, and best label
      const mergedMode = existing.mode === 'demo' || mode === 'demo' ? 'demo' : 'live';
      let mergedLabel = existing.label || finalLabel;
      if (mergedLabel.match(/Account \d+$/i) && !finalLabel.match(/Account \d+$/i)) {
        mergedLabel = finalLabel;
      }
      if (mergedMode === 'demo' && mergedLabel.includes('Live Account')) {
        mergedLabel = mergedLabel.replace('Live Account', 'Demo Account');
      }
      byKeyOrId.set(dedupKey, {
        ...existing,
        api_key_encrypted: apiKey || existing.api_key_encrypted,
        secret_encrypted: secret || existing.secret_encrypted,
        passphrase_encrypted: passphrase || existing.passphrase_encrypted,
        vault_scope_key: raw.vault_scope_key || existing.vault_scope_key,
        account_uid: raw.account_uid || existing.account_uid,
        label: mergedLabel,
        mode: mergedMode,
        is_primary: Boolean(existing.is_primary),
        is_active: existing.is_active !== false && raw.is_active !== false,
      });
    } else {
      usedIds.add(idStr);
      byKeyOrId.set(dedupKey, {
        id: idStr,
        user_id: String(raw.user_id || 'owner'),
        exchange,
        api_key_encrypted: apiKey,
        secret_encrypted: secret,
        passphrase_encrypted: passphrase,
        vault_scope_key: raw.vault_scope_key ? String(raw.vault_scope_key) : undefined,
        account_uid: raw.account_uid ? String(raw.account_uid) : undefined,
        label: finalLabel,
        is_primary: Boolean(raw.is_primary),
        mode,
        is_active: raw.is_active !== false,
        permissions: Array.isArray(raw.permissions) ? raw.permissions : ['Trade', 'Read'],
        created_at: raw.created_at || new Date().toISOString(),
      });
    }
  }

  const list = Array.from(byKeyOrId.values());

  // Enforce strict Primary Account per exchange:
  // Among connections for the same exchange, exactly ONE connection is marked `is_primary: true`
  const exchangesSeen = new Set(list.map(c => c.exchange));
  for (const ex of exchangesSeen) {
    const exConns = list.filter(c => c.exchange === ex);
    const activeConns = exConns.filter(c => c.is_active);
    const targetPool = activeConns.length > 0 ? activeConns : exConns;

    const pref = primaryMap[ex];
    const mappedPrimary = pref
      ? targetPool.find(
          c =>
            (pref.id && String(c.id) === String(pref.id)) ||
            (pref.apiKey && c.api_key_encrypted && c.api_key_encrypted === pref.apiKey)
        )
      : undefined;

    const existingPrimary = mappedPrimary || targetPool.find(c => c.is_primary);
    const primaryId = existingPrimary ? existingPrimary.id : targetPool[0]?.id;

    for (const c of exConns) {
      c.is_primary = c.id === primaryId;
    }
  }

  return list;
}

/**
 * Loads and merges connections from both localStorage keys so Dashboard, Signals,
 * Profile, Exchange API Keys, Wallet Assets, and Topbar Mode are 100% unified.
 */
export function loadUnifiedConnections(): ExchangeConnectionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const rawV2 = localStorage.getItem(UNIFIED_EXCHANGE_STORAGE_KEY);
    const rawLegacy = localStorage.getItem(LEGACY_EXCHANGE_STORAGE_KEY);

    let listV2: any[] = [];
    let listLegacy: any[] = [];

    if (rawV2) {
      try {
        const p = JSON.parse(rawV2);
        if (Array.isArray(p)) listV2 = p;
      } catch {}
    }
    if (rawLegacy) {
      try {
        const p = JSON.parse(rawLegacy);
        if (Array.isArray(p)) listLegacy = p;
      } catch {}
    }

    // Put v2 first, then legacy, and unify + deduplicate
    let unified = normalizeAndUnifyConnections([...listV2, ...listLegacy]);

    // Permanent Backend-Synchronized Seed if browser storage was wiped
    if (unified.length === 0) {
      const defaultConn: ExchangeConnectionRecord = {
        id: '1793950792482',
        user_id: 'owner',
        exchange: 'binance',
        api_key_encrypted: 'TgW5s6CwPYyhEqMl47L9dCMVNc1KDxdjA1WTsCN0bZaHsiJMZrYhjDAEB50Lkrm3',
        secret_encrypted: 'Lv4i8yZ1roLw43XRrK2Nj6TADb5qRIJciHl5W1UmRcEFEg7cVbpYTePVLevDIQeWA',
        label: 'Binance Demo Account',
        is_primary: true,
        mode: 'demo',
        is_active: true,
        permissions: ['Trade', 'Read'],
        created_at: '2026-11-06T07:39:52.482Z',
        vault_scope_key: 'live::binance::demo::uid_200000001530423',
        account_uid: '200000001530423',
      };
      unified = [defaultConn];
    }

    const serialized = JSON.stringify(unified);

    if (rawV2 !== serialized) {
      localStorage.setItem(UNIFIED_EXCHANGE_STORAGE_KEY, serialized);
    }
    if (rawLegacy !== serialized) {
      localStorage.setItem(LEGACY_EXCHANGE_STORAGE_KEY, serialized);
    }
    if (typeof window !== 'undefined' && !localStorage.getItem(ACTIVE_GATEWAY_ID_KEY)) {
      localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, '1793950792482');
    }

    return unified;
  } catch {
    return [];
  }
}

/**
 * Saves connections to BOTH localStorage keys and broadcasts `exchange_connections_changed`
 * across the entire application so every page and hook updates in real time.
 */
export function saveUnifiedConnections(
  rawList: any[],
  explicitPrimaryId?: string
): ExchangeConnectionRecord[] {
  let preList = Array.isArray(rawList) ? [...rawList] : [];
  if (explicitPrimaryId) {
    const target = preList.find(
      c => String(c.id) === String(explicitPrimaryId) || c.api_key_encrypted === String(explicitPrimaryId)
    );
    if (target) {
      const targetEx = String(target.exchange || 'binance').toLowerCase();
      if (typeof window !== 'undefined') {
        try {
          const pmRaw = localStorage.getItem(PRIMARY_EXCHANGE_MAP_KEY);
          const pm = pmRaw ? JSON.parse(pmRaw) : {};
          pm[targetEx] = {
            id: String(target.id),
            apiKey: target.api_key_encrypted || '',
          };
          localStorage.setItem(PRIMARY_EXCHANGE_MAP_KEY, JSON.stringify(pm));
        } catch {}
      }
      preList = preList.map(c =>
        String(c.exchange || 'binance').toLowerCase() === targetEx
          ? {
              ...c,
              is_primary:
                String(c.id) === String(target.id) ||
                (Boolean(target.api_key_encrypted) && c.api_key_encrypted === target.api_key_encrypted),
            }
          : c
      );
    }
  }

  const unified = normalizeAndUnifyConnections(preList);
  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(unified);
      localStorage.setItem(UNIFIED_EXCHANGE_STORAGE_KEY, serialized);
      localStorage.setItem(LEGACY_EXCHANGE_STORAGE_KEY, serialized);
      window.dispatchEvent(new Event('exchange_connections_changed'));
    } catch {}
  }
  return unified;
}

/**
 * Resolves the single currently active Trading Gateway Connection across the entire platform.
 * Ensures 100% dedicated Exchange + API Key isolation.
 */
export function getActiveGatewayConnection(
  providedList?: ExchangeConnectionRecord[]
): ExchangeConnectionRecord | null {
  const list = providedList || loadUnifiedConnections();
  const activeConns = list.filter((c) => c.is_active);
  if (activeConns.length === 0) return null;

  if (typeof window !== 'undefined') {
    try {
      const storedId = localStorage.getItem(ACTIVE_GATEWAY_ID_KEY);
      if (storedId) {
        const match = activeConns.find((c) => String(c.id) === storedId);
        if (match) return match;
      }
    } catch {}
  }

  return activeConns.find((c) => c.is_primary) || activeConns[0] || null;
}

export function getInspectingArchivedVault(): StoredVaultRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ARCHIVED_VAULT_INSPECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.scopeKey) {
      return parsed as StoredVaultRecord;
    }
  } catch {}
  return null;
}

export function setInspectingArchivedVault(vault: StoredVaultRecord | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (vault) {
      localStorage.setItem(ARCHIVED_VAULT_INSPECT_KEY, JSON.stringify(vault));
    } else {
      localStorage.removeItem(ARCHIVED_VAULT_INSPECT_KEY);
    }
    window.dispatchEvent(new Event('archived_vault_changed'));
    window.dispatchEvent(new Event('active_gateway_changed'));
  } catch {}
}

export async function notifyBackendVaultDisconnected(params: {
  scopeKey?: string;
  exchange?: string;
  apiKey?: string;
  connectionId?: string;
  reason?: 'disabled' | 'deleted';
}): Promise<void> {
  try {
    await fetch('http://localhost:5000/api/exchange/vaults/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('stored_vaults_updated'));
    }
  } catch {}
}

export async function fetchStoredVaultsList(): Promise<StoredVaultRecord[]> {
  try {
    const res = await fetch('http://localhost:5000/api/exchange/vaults');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.vaults) ? (data.vaults as StoredVaultRecord[]) : [];
  } catch {
    return [];
  }
}

export function setGlobalActiveGateway(connectionId: string | number): void {
  if (typeof window === 'undefined') return;
  const idStr = String(connectionId);
  try {
    localStorage.removeItem(ARCHIVED_VAULT_INSPECT_KEY);
    localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, idStr);
    const currentList = loadUnifiedConnections();
    if (currentList.some((c) => String(c.id) === idStr)) {
      saveUnifiedConnections(currentList, idStr);
    }
    window.dispatchEvent(new Event('archived_vault_changed'));
    window.dispatchEvent(new Event('active_gateway_changed'));
  } catch {}
}

let inFlightConnectionsFetch: Promise<ExchangeConnectionRecord[]> | null = null;
let lastConnectionsFetchAt = 0;
const inFlightBalanceFetchMap = new Map<string, Promise<void>>();
const lastBalanceFetchAtMap = new Map<string, number>();

export function useExchangeConnections() {
  const [connections, setConnections] = useState<ExchangeConnectionRecord[]>(() => loadUnifiedConnections());
  const [activeGatewayId, setActiveGatewayId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(ACTIVE_GATEWAY_ID_KEY) || '';
    }
    return '';
  });
  const [storedVaults, setStoredVaults] = useState<StoredVaultRecord[]>([]);
  const [inspectingArchivedVault, setInspectingArchivedVaultState] = useState<StoredVaultRecord | null>(() =>
    getInspectingArchivedVault()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStoredVaults = useCallback(async () => {
    const list = await fetchStoredVaultsList();
    setStoredVaults(list);
    const currentArchived = getInspectingArchivedVault();
    if (currentArchived) {
      const updatedMatch = list.find((v) => v.scopeKey === currentArchived.scopeKey);
      if (updatedMatch) {
        try {
          localStorage.setItem(ARCHIVED_VAULT_INSPECT_KEY, JSON.stringify(updatedMatch));
        } catch {}
        setInspectingArchivedVaultState(updatedMatch);
      }
    }
    return list;
  }, []);

  const fetchConnections = useCallback(async (force: boolean = false) => {
    try {
      setError(null);
      const initialLocal = loadUnifiedConnections();
      setConnections(initialLocal);

      const now = Date.now();
      if (!force && now - lastConnectionsFetchAt < 15000 && initialLocal.length > 0) {
        return;
      }

      if (inFlightConnectionsFetch) {
        const shared = await inFlightConnectionsFetch;
        setConnections(shared);
        return;
      }

      const runSync = async (): Promise<ExchangeConnectionRecord[]> => {
        try {
          // 1. Fetch directly from Backend SQLite Database API (Always persistent across laptop resets)
          try {
            const [apiRes, profRes, wsRes] = await Promise.all([
              fetch('http://localhost:5000/api/exchange/connections').catch(() => null),
              fetch('http://localhost:5000/api/profile/state').catch(() => null),
              fetch('http://localhost:5000/api/workspace/state').catch(() => null),
            ]);

            if (profRes && profRes.ok) {
              const profJson = await profRes.json().catch(() => null);
              const pState = profJson?.state;
              if (pState && typeof window !== 'undefined') {
                if (pState.primaryExchangeMap) {
                  localStorage.setItem(PRIMARY_EXCHANGE_MAP_KEY, JSON.stringify(pState.primaryExchangeMap));
                }
                if (pState.activeGatewayConnectionId) {
                  localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, pState.activeGatewayConnectionId);
                  setActiveGatewayId(pState.activeGatewayConnectionId);
                }
              }
            } else if (wsRes && wsRes.ok) {
              const wsJson = await wsRes.json().catch(() => null);
              const exWs = wsJson?.workspace?.exchange;
              if (exWs?.activeGatewayId && typeof window !== 'undefined') {
                localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, exWs.activeGatewayId);
                setActiveGatewayId(exWs.activeGatewayId);
              }
            }

            if (apiRes && apiRes.ok) {
              const apiJson = await apiRes.json();
              if (Array.isArray(apiJson?.connections) && apiJson.connections.length > 0) {
                lastConnectionsFetchAt = Date.now();
                return saveUnifiedConnections(apiJson.connections);
              }
            }
          } catch {}

          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            return loadUnifiedConnections();
          }

          const { data, error: dbError } = await supabase
            .from('exchange_connections')
            .select('*')
            .eq('user_id', session.user.id)
            .order('created_at', { ascending: false });

          lastConnectionsFetchAt = Date.now();
          const latestLocal = loadUnifiedConnections();
          if (dbError || !data || data.length === 0) {
            return latestLocal;
          } else if (latestLocal.length > 0) {
            const localExchanges = new Set(latestLocal.map(c => c.exchange.toLowerCase()));
            const localKeys = new Set(latestLocal.map(c => c.api_key_encrypted).filter(Boolean));
            const safeDbRows = data.filter(
              (row: any) =>
                !localExchanges.has(String(row.exchange || 'binance').toLowerCase()) ||
                (row.api_key_encrypted && localKeys.has(row.api_key_encrypted))
            );
            return saveUnifiedConnections([...latestLocal, ...safeDbRows]);
          } else {
            return saveUnifiedConnections(data);
          }
        } catch {
          return loadUnifiedConnections();
        }
      };

      inFlightConnectionsFetch = runSync().finally(() => {
        inFlightConnectionsFetch = null;
      });
      const synced = await inFlightConnectionsFetch;
      setConnections(synced);
    } catch {
      setConnections(loadUnifiedConnections());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConnections();
    refreshStoredVaults();

    const handleSync = () => {
      setConnections(loadUnifiedConnections());
      if (typeof window !== 'undefined') {
        setActiveGatewayId(localStorage.getItem(ACTIVE_GATEWAY_ID_KEY) || '');
        setInspectingArchivedVaultState(getInspectingArchivedVault());
      }
      refreshStoredVaults();
    };
    const handleArchivedChange = () => {
      setInspectingArchivedVaultState(getInspectingArchivedVault());
    };
    window.addEventListener('exchange_connections_changed', handleSync);
    window.addEventListener('active_gateway_changed', handleSync);
    window.addEventListener('archived_vault_changed', handleArchivedChange);
    window.addEventListener('stored_vaults_updated', refreshStoredVaults);
    window.addEventListener('platform_state_updated', refreshStoredVaults);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('exchange_connections_changed', handleSync);
      window.removeEventListener('active_gateway_changed', handleSync);
      window.removeEventListener('archived_vault_changed', handleArchivedChange);
      window.removeEventListener('stored_vaults_updated', refreshStoredVaults);
      window.removeEventListener('platform_state_updated', refreshStoredVaults);
      window.removeEventListener('storage', handleSync);
    };
  }, [fetchConnections, refreshStoredVaults]);

  const saveConnection = async (payload: {
    connectionId?: string;
    exchange: string;
    apiKey: string;
    secret: string;
    passphrase?: string;
    label?: string;
    isPrimary?: boolean;
    mode?: 'live' | 'demo';
  }) => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id || 'owner';
    const normExchange = payload.exchange.toLowerCase().trim();
    const cleanKey = payload.apiKey.trim();
    const cleanSecret = payload.secret.trim();
    const exchangeInfo = ALLOWED_EXCHANGES.find(e => e.id === normExchange) || { name: payload.exchange.toUpperCase() };

    // Probe backend verifier to auto-detect whether key is Live or Demo AND resolve/auto-resume vault identity
    let detectedMode: 'live' | 'demo' = payload.mode || 'live';
    let verifiedVaultScopeKey: string | undefined;
    let verifiedAccountUid: string | undefined;
    let resumedExistingVault = false;
    let vaultSummary: any = undefined;
    try {
      const verifyRes = await fetch('http://localhost:5000/api/exchange/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchange: normExchange,
          apiKey: cleanKey,
          apiSecret: cleanSecret,
          passphrase: payload.passphrase?.trim() || undefined,
          label: payload.label?.trim() || undefined,
        }),
      });
      const verifyJson = await verifyRes.json().catch(() => null);
      if (verifyJson?.mode === 'demo' || verifyJson?.mode === 'live') {
        detectedMode = verifyJson.mode;
      }
      if (verifyJson?.vaultScopeKey) {
        verifiedVaultScopeKey = String(verifyJson.vaultScopeKey);
      }
      if (verifyJson?.accountUid) {
        verifiedAccountUid = String(verifyJson.accountUid);
      }
      resumedExistingVault = Boolean(verifyJson?.resumedExistingVault);
      vaultSummary = verifyJson?.vaultSummary;
    } catch {
      // Fallback heuristic if backend offline
      if (cleanKey.startsWith('TgW5s6') || (payload.label || '').toLowerCase().includes('demo')) {
        detectedMode = 'demo';
      }
    }

    const currentList = loadUnifiedConnections();
    // Check if this exact API key or connectionId already exists
    const existingMatch = currentList.find(
      c =>
        (payload.connectionId && String(c.id) === String(payload.connectionId)) ||
        (c.exchange.toLowerCase() === normExchange && c.api_key_encrypted === cleanKey)
    );

    const existingForExchange = currentList.filter(c => c.exchange.toLowerCase() === normExchange);
    const defaultLabel =
      payload.label?.trim() ||
      existingMatch?.label ||
      (resumedExistingVault && vaultSummary?.label ? String(vaultSummary.label) : undefined) ||
      `${exchangeInfo.name} ${detectedMode === 'demo' ? 'Demo Account' : 'Live Account'}${
        existingForExchange.length > 0 && !existingMatch ? ` #${existingForExchange.length + 1}` : ''
      }`;

    const targetId = existingMatch ? String(existingMatch.id) : payload.connectionId || `conn_${normExchange}_${Date.now()}`;
    const shouldBePrimary =
      payload.isPrimary !== undefined
        ? payload.isPrimary
        : existingMatch
        ? Boolean(existingMatch.is_primary)
        : existingForExchange.length === 0;

    // Clear from deleted tracking if being explicitly re-saved
    if (typeof window !== 'undefined') {
      try {
        const rawDel = localStorage.getItem('ss_exchange_deleted_ids_v1');
        if (rawDel) {
          const parsed = JSON.parse(rawDel);
          if (Array.isArray(parsed)) {
            const unDeleted = parsed.filter(x => x !== targetId);
            localStorage.setItem('ss_exchange_deleted_ids_v1', JSON.stringify(unDeleted));
          }
        }
      } catch {}
    }

    const recordPayload: ExchangeConnectionRecord = {
      id: targetId,
      user_id: userId,
      exchange: normExchange,
      api_key_encrypted: cleanKey,
      secret_encrypted: cleanSecret,
      passphrase_encrypted: payload.passphrase?.trim() || undefined,
      vault_scope_key: verifiedVaultScopeKey || existingMatch?.vault_scope_key,
      account_uid: verifiedAccountUid || existingMatch?.account_uid,
      label: defaultLabel,
      is_primary: shouldBePrimary,
      mode: detectedMode,
      is_active: true,
      permissions: ['Trade', 'Read'],
      created_at: existingMatch?.created_at || new Date().toISOString(),
    };

    if (session?.user?.id) {
      try {
        await supabase
          .from('exchange_connections')
          .upsert(recordPayload, { onConflict: 'id' });
      } catch (err) {
        console.warn('DB upsert warning:', err);
      }
    }

    const filtered = currentList.filter(
      c => String(c.id) !== targetId && !(c.exchange.toLowerCase() === normExchange && c.api_key_encrypted === cleanKey)
    );
    const nextRaw = [recordPayload, ...filtered];
    const unified = saveUnifiedConnections(nextRaw, targetId);
    setConnections(unified);
    // Automatically activate this newly configured Exchange / API Key as the Dedicated Active Gateway & exit archived view
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(ARCHIVED_VAULT_INSPECT_KEY);
        localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, targetId);
        setInspectingArchivedVaultState(null);
        setActiveGatewayId(targetId);
        window.dispatchEvent(new Event('archived_vault_changed'));
        window.dispatchEvent(new Event('active_gateway_changed'));

        // Persist primary account and active gateway to central Backend SQLite Database
        const pmRaw = localStorage.getItem(PRIMARY_EXCHANGE_MAP_KEY);
        const pm = pmRaw ? JSON.parse(pmRaw) : {};
        fetch('http://localhost:5000/api/profile/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            primaryExchangeMap: pm,
            activeGatewayConnectionId: targetId,
          }),
        }).catch(() => {});
      } catch {}
    }
    refreshStoredVaults();

    const savedConn = unified.find(c => String(c.id) === targetId) || recordPayload;
    return Object.assign({}, savedConn, { resumedExistingVault, vaultSummary });
  };

  const removeConnection = async (connectionId: string | number) => {
    const idStr = String(connectionId);
    const currentList = loadUnifiedConnections();
    const target = currentList.find(c => String(c.id) === idStr);

    // Notify backend to mark vault disconnected while permanently preserving 100% of stored history
    await notifyBackendVaultDisconnected({
      scopeKey: target?.vault_scope_key,
      exchange: target?.exchange,
      apiKey: target?.api_key_encrypted,
      connectionId: idStr,
      reason: 'deleted',
    });

    // 1. Delete from Supabase strictly by ID so other accounts are never touched
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        await supabase
          .from('exchange_connections')
          .delete()
          .eq('user_id', session.user.id)
          .eq('id', idStr);
      }
    } catch (err) {
      console.warn('Supabase delete warning:', err);
    }

    // 2. Track deleted ID strictly so refetch never revives this exact ID
    if (typeof window !== 'undefined') {
      try {
        const rawDel = localStorage.getItem('ss_exchange_deleted_ids_v1');
        const delList: string[] = rawDel ? JSON.parse(rawDel) : [];
        delList.push(idStr);
        // Strictly filter to genuine connection IDs (never store raw API keys)
        const cleanList = Array.from(new Set(delList.filter(id => id.length < 50 || id.startsWith('conn_'))));
        localStorage.setItem('ss_exchange_deleted_ids_v1', JSON.stringify(cleanList));
      } catch {}
    }

    // 3. Filter current unified list strictly by ID — exactly ONE target account is removed!
    const filtered = currentList.filter(c => String(c.id) !== idStr);
    const unified = saveUnifiedConnections(filtered);
    setConnections(unified);
    refreshStoredVaults();
  };

  const setPrimaryAccount = (connectionId: string | number) => {
    const idStr = String(connectionId);
    const currentList = loadUnifiedConnections();
    const target = currentList.find(c => String(c.id) === idStr);
    const unified = saveUnifiedConnections(currentList, idStr);
    setConnections(unified);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(ARCHIVED_VAULT_INSPECT_KEY);
        localStorage.setItem(ACTIVE_GATEWAY_ID_KEY, idStr);
        setInspectingArchivedVaultState(null);
        setActiveGatewayId(idStr);
        window.dispatchEvent(new Event('archived_vault_changed'));
        window.dispatchEvent(new Event('active_gateway_changed'));

        // Persist primary account and active gateway to central Backend SQLite Database
        const pmRaw = localStorage.getItem(PRIMARY_EXCHANGE_MAP_KEY);
        const pm = pmRaw ? JSON.parse(pmRaw) : {};
        fetch('http://localhost:5000/api/profile/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            primaryExchangeMap: pm,
            activeGatewayConnectionId: idStr,
          }),
        }).catch(() => {});
      } catch {}
    }
    if (target) {
      const targetEx = target.exchange.toLowerCase();
      const exList = unified.filter(c => c.exchange.toLowerCase() === targetEx);
      Promise.resolve(supabase.auth.getSession())
        .then(({ data: { session } }) => {
          if (session?.user?.id && exList.length > 0) {
            supabase.from('exchange_connections').upsert(exList, { onConflict: 'id' }).then(() => {});
          }
        })
        .catch(() => {});
    }
  };

  const setActiveGateway = useCallback((connectionId: string | number) => {
    setPrimaryAccount(connectionId);
  }, []);

  const toggleConnectionActive = (connectionId: string | number) => {
    const idStr = String(connectionId);
    const currentList = loadUnifiedConnections();
    const target = currentList.find(c => String(c.id) === idStr);
    if (target && target.is_active) {
      notifyBackendVaultDisconnected({
        scopeKey: target.vault_scope_key,
        exchange: target.exchange,
        apiKey: target.api_key_encrypted,
        connectionId: idStr,
        reason: 'disabled',
      }).then(() => refreshStoredVaults());
    }
    const updated = currentList.map(c =>
      String(c.id) === idStr ? { ...c, is_active: !c.is_active } : c
    );
    const unified = saveUnifiedConnections(updated);
    setConnections(unified);
  };

  const isConnected = (exchangeId: string) => {
    return connections.some(c => c.exchange.toLowerCase() === exchangeId.toLowerCase() && c.is_active);
  };

  const getConnectionsForExchange = (exchangeId: string): ExchangeConnectionRecord[] => {
    return connections.filter(c => c.exchange.toLowerCase() === exchangeId.toLowerCase() && c.is_active);
  };

  // Live Balances Map (Sub-Second accuracy with real exchange REST sync)
  const [liveBalancesMap, setLiveBalancesMap] = useState<
    Record<string, { assets: WalletAssetBalance[]; openOrders?: any[]; recentTrades?: any[]; totalUsd: number; isDemo?: boolean; lastFetched?: number }>
  >(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('solid_live_exchange_balances');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object') {
            let dirty = false;
            for (const [k, v] of Object.entries<any>(parsed)) {
              if (
                v?.totalUsd === 1163.82 ||
                (Array.isArray(v?.assets) &&
                  v.assets.some((a: any) => Math.abs((a?.rawAmount || 0) - 1163.8236) < 0.01))
              ) {
                delete parsed[k];
                dirty = true;
              }
            }
            if (dirty) {
              localStorage.setItem('solid_live_exchange_balances', JSON.stringify(parsed));
            }
            return parsed;
          }
        }
      } catch {}
    }
    return {};
  });

  // Millisecond reactive tick when Binance WebSocket pushes price updates
  const [, setTickerTick] = useState(0);
  useEffect(() => {
    return subscribeToLiveTickerTicks(() => {
      setTickerTick((prev) => (prev + 1) % 1000000);
    });
  }, []);

  useEffect(() => {
    const handleBalanceSync = () => {
      try {
        const cached = localStorage.getItem('solid_live_exchange_balances');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object') {
            setLiveBalancesMap(parsed);
          }
        }
      } catch {}
    };
    window.addEventListener('live_exchange_balances_updated', handleBalanceSync);
    window.addEventListener('storage', handleBalanceSync);
    return () => {
      window.removeEventListener('live_exchange_balances_updated', handleBalanceSync);
      window.removeEventListener('storage', handleBalanceSync);
    };
  }, []);

  const fetchLiveBalancesForExchange = useCallback(async (exchangeId: string, specificConnId?: string, force: boolean = false) => {
    const norm = exchangeId.toLowerCase();
    const conns = connections.filter(c => c.exchange.toLowerCase() === norm && c.is_active);
    if (conns.length === 0) return;
    const conn = specificConnId
      ? conns.find(c => String(c.id) === String(specificConnId)) || conns.find(c => c.is_primary) || conns[0]
      : conns.find(c => c.is_primary) || conns[0];
    if (!conn || !conn.api_key_encrypted || !conn.secret_encrypted) return;

    const dedupKey = `${norm}:${conn.id}`;
    const now = Date.now();
    const lastFetched = lastBalanceFetchAtMap.get(dedupKey) || 0;
    if (!force && now - lastFetched < 1200) {
      return;
    }

    const existingPromise = inFlightBalanceFetchMap.get(dedupKey);
    if (existingPromise) {
      return existingPromise;
    }

    const runBalanceFetch = async () => {
      try {
        lastBalanceFetchAtMap.set(dedupKey, Date.now());
        const res = await exchangeApi.fetchLiveBalances(
          norm,
          conn.api_key_encrypted!,
          conn.secret_encrypted!,
          conn.passphrase_encrypted,
          conn.mode === 'demo'
        );
        if (res?.success && Array.isArray(res.balances)) {
          const assets: WalletAssetBalance[] = res.balances.map(b => {
            const totalAmt = typeof b.total === 'number' ? b.total : b.free;
            const rawVal = typeof b.usdValue === 'number' && !isNaN(b.usdValue)
              ? b.usdValue
              : (totalAmt * (b.price || (b.asset === 'USDT' || b.asset === 'USDC' ? 1 : 0)));
            const usdVal = isNaN(rawVal) ? 0 : rawVal;
            const formattedUsd = usdVal > 0 && usdVal < 0.01
              ? `$${usdVal.toFixed(4)}`
              : `$${usdVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            const chg24 = typeof b.change24h === 'number' && !isNaN(b.change24h) ? b.change24h : 0;

            return {
              symbol: b.asset,
              name: b.name || (b.asset === 'BTC' ? 'Bitcoin' : b.asset === 'ETH' ? 'Ethereum' : b.asset === 'SOL' ? 'Solana' : b.asset === 'BNB' ? 'BNB' : b.asset === 'XRP' ? 'XRP' : b.asset === 'USDC' ? 'USD Coin' : b.asset === 'USDT' ? 'Tether USD' : b.asset),
              category: b.category,
              amount: b.asset === 'USDT' || b.asset === 'USDC'
                ? `${totalAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${b.asset}`
                : `${totalAmt.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${b.asset}`,
              rawAmount: totalAmt,
              free: b.free,
              locked: b.locked,
              usdValue: formattedUsd,
              rawUsdValue: usdVal,
              price: b.price || 0,
              change24h: chg24,
              isUp: chg24 >= 0,
            };
          });

          try {
            const rawExisting = localStorage.getItem('solid_live_exchange_balances');
            const parsedExisting = rawExisting ? JSON.parse(rawExisting) : {};
            const existingTrades = parsedExisting[`conn:${conn.id}`]?.recentTrades || [];
            const mergedTradesMap = new Map<string, any>();
            for (const t of existingTrades) {
              if (t && t.id) mergedTradesMap.set(String(t.id), t);
            }
            for (const t of (res.recentTrades || [])) {
              if (t && t.id) mergedTradesMap.set(String(t.id), t);
            }
            const consolidatedTrades = Array.from(mergedTradesMap.values()).sort(
              (a, b) => Number(b.time || 0) - Number(a.time || 0)
            );

            const snapshot = {
              assets,
              openOrders: res.openOrders || parsedExisting[`conn:${conn.id}`]?.openOrders || [],
              recentTrades: consolidatedTrades.length > 0 ? consolidatedTrades : (res.recentTrades || []),
              totalUsd: res.totalUsd || 0,
              isDemo: res.isDemo,
              lastFetched: Date.now(),
            };
            // Store per-connection ID so multiple API keys never leak balances into each other
            parsedExisting[`conn:${conn.id}`] = snapshot;
            if (conn.is_primary) {
              parsedExisting[norm] = snapshot;
            }
            localStorage.setItem('solid_live_exchange_balances', JSON.stringify(parsedExisting));
            setLiveBalancesMap(parsedExisting);
            window.dispatchEvent(new Event('live_exchange_balances_updated'));
          } catch {}

          if (res.isDemo !== undefined) {
            const determinedMode = res.isDemo ? 'demo' : 'live';
            if (conn.mode !== determinedMode) {
              const currentList = loadUnifiedConnections();
              const updated = currentList.map(c =>
                String(c.id) === String(conn.id) ? { ...c, mode: determinedMode } : c
              );
              const unified = saveUnifiedConnections(updated);
              setConnections(unified);
            }
          }
        }
      } catch (err) {
        console.warn(`Failed to fetch live balances for ${exchangeId}:`, err);
      }
    };

    const promise = runBalanceFetch().finally(() => {
      inFlightBalanceFetchMap.delete(dedupKey);
    });
    inFlightBalanceFetchMap.set(dedupKey, promise);
    return promise;
  }, [connections]);

  useEffect(() => {
    const activeExchanges = Array.from(new Set(connections.filter(c => c.is_active).map(c => c.exchange.toLowerCase())));
    for (const ex of activeExchanges) {
      fetchLiveBalancesForExchange(ex);
    }
    if (activeExchanges.length === 0) return;
    const onForceRefresh = () => {
      for (const ex of activeExchanges) {
        void fetchLiveBalancesForExchange(ex, undefined, true);
      }
    };
    window.addEventListener('force_refresh_live_balances', onForceRefresh);
    const interval = setInterval(() => {
      for (const ex of activeExchanges) {
        fetchLiveBalancesForExchange(ex);
      }
    }, 30000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('force_refresh_live_balances', onForceRefresh);
    };
  }, [connections, fetchLiveBalancesForExchange]);

  // Primary connection getter
  const getPrimaryConnection = (exchangeId: string): ExchangeConnectionRecord | undefined => {
    const list = getConnectionsForExchange(exchangeId);
    return list.find(c => c.is_primary) || list[0];
  };

  const activeGateway = (() => {
    const activeConns = connections.filter(c => c.is_active);
    if (activeConns.length === 0) return null;
    if (activeGatewayId) {
      const match = activeConns.find(c => String(c.id) === activeGatewayId);
      if (match) return match;
    }
    return activeConns.find(c => c.is_primary) || activeConns[0] || null;
  })();

  // Pure Ultra-Fast Real-Time Millisecond Mark-to-Market calculation against live WebSocket tickers
  const applyLiveMarkToMarket = (bal: {
    assets: WalletAssetBalance[];
    openOrders?: any[];
    recentTrades?: any[];
    totalUsd: number;
    isDemo?: boolean;
  }): { assets: WalletAssetBalance[]; openOrders?: any[]; recentTrades?: any[]; totalUsd: number; isDemo?: boolean } => {
    if (bal.assets && bal.assets.length > 0) {
      const nonStableSymbols = bal.assets
        .filter((a) => a.symbol !== 'USDT' && a.symbol !== 'USDC' && a.symbol !== 'USD')
        .map((a) => a.symbol);
      if (nonStableSymbols.length > 0) {
        registerLiveSymbols(nonStableSymbols);
      }
    }

    let dynamicTotalUsd = 0;
    const dynamicAssets: WalletAssetBalance[] = (bal.assets || []).map((a) => {
      const isStable = a.symbol === 'USDT' || a.symbol === 'USDC' || a.symbol === 'USD';
      const liveTicker = isStable ? null : (
        getLiveOrCachedTicker(`${a.symbol}/USDT`) ||
        getLiveOrCachedTicker(`${a.symbol}/USDC`) ||
        getLiveOrCachedTicker(a.symbol)
      );
      const hasFreshTick =
        Boolean(liveTicker?.price && liveTicker.price > 0) &&
        Boolean(liveTicker?.updatedAt && Date.now() - liveTicker.updatedAt < 15000);
      const livePrice = isStable
        ? 1.0
        : hasFreshTick
        ? liveTicker!.price
        : a.price > 0
        ? a.price
        : liveTicker?.price || 0;
      const chg24 = isStable
        ? 0
        : hasFreshTick && typeof liveTicker?.change === 'number'
        ? liveTicker.change
        : a.change24h;
      const rawUsd = +(a.rawAmount * livePrice).toFixed(2);
      dynamicTotalUsd += rawUsd;
      const formattedUsd = rawUsd > 0 && rawUsd < 0.01
        ? `$${rawUsd.toFixed(4)}`
        : `$${rawUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      return {
        ...a,
        price: livePrice,
        rawUsdValue: rawUsd,
        usdValue: formattedUsd,
        change24h: chg24,
        isUp: chg24 >= 0,
      };
    });

    const finalTotalUsd = dynamicAssets.length > 0 && dynamicTotalUsd > 0
      ? +dynamicTotalUsd.toFixed(2)
      : bal.totalUsd;

    return {
      ...bal,
      assets: dynamicAssets.length > 0 ? dynamicAssets : bal.assets,
      totalUsd: finalTotalUsd,
    };
  };

  const getLiveBalancesForExchange = (
    exchangeId: string,
    specificConnId?: string
  ): { assets: WalletAssetBalance[]; openOrders?: any[]; recentTrades?: any[]; totalUsd: number; isDemo?: boolean } => {
    const norm = exchangeId.toLowerCase();
    const activeConns = connections.filter(c => c.exchange.toLowerCase() === norm && c.is_active);
    if (activeConns.length === 0) {
      return { assets: [], openOrders: [], recentTrades: [], totalUsd: 0, isDemo: false };
    }
    const targetConn = specificConnId
      ? activeConns.find(c => String(c.id) === String(specificConnId))
      : (activeGateway && activeGateway.exchange.toLowerCase() === norm ? activeGateway : activeConns.find(c => c.is_primary) || activeConns[0]);

    let raw: { assets: WalletAssetBalance[]; openOrders?: any[]; recentTrades?: any[]; totalUsd: number; isDemo?: boolean } = {
      assets: [],
      openOrders: [],
      recentTrades: [],
      totalUsd: 0,
      isDemo: targetConn?.mode === 'demo',
    };

    if (targetConn && liveBalancesMap[`conn:${targetConn.id}`]) {
      raw = liveBalancesMap[`conn:${targetConn.id}`];
    } else if (liveBalancesMap[norm] && (!targetConn || targetConn.is_primary)) {
      raw = liveBalancesMap[norm];
    } else if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('solid_live_exchange_balances');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (targetConn && parsed[`conn:${targetConn.id}`]) {
            raw = parsed[`conn:${targetConn.id}`];
          } else if (parsed[norm]) {
            raw = parsed[norm];
          }
        }
      } catch {}
    }

    if (raw.assets.length === 0) {
      const matchVault = storedVaults.find(
        (v) => v.exchange.toLowerCase() === norm && Array.isArray(v.lastAssets) && v.lastAssets.length > 0
      );
      if (matchVault && matchVault.lastAssets) {
        const fallbackAssets: WalletAssetBalance[] = matchVault.lastAssets.map((a) => {
          const totalAmt = Number(a.total) || 0;
          const usdVal = Number(a.valueUsd) || 0;
          const chg24 = Number(a.change24h) || 0;
          return {
            symbol: a.asset,
            name: a.name || a.asset,
            category: a.category,
            amount:
              a.asset === 'USDT' || a.asset === 'USDC'
                ? `$${totalAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${a.asset}`
                : `${totalAmt.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${a.asset}`,
            rawAmount: totalAmt,
            free: a.free ?? totalAmt,
            locked: a.locked ?? 0,
            usdValue:
              usdVal > 0 && usdVal < 0.01
                ? `$${usdVal.toFixed(4)}`
                : `$${usdVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            rawUsdValue: usdVal,
            price: Number(a.priceUsd) || 0,
            change24h: chg24,
            isUp: chg24 >= 0,
          };
        });
        raw = {
          assets: fallbackAssets,
          openOrders: [],
          recentTrades: raw.recentTrades || [],
          totalUsd: Number(matchVault.lastTotalEquityUsd) || 0,
          isDemo: matchVault.environment === 'demo',
        };
      }
    }

    return applyLiveMarkToMarket(raw);
  };

  const getActiveGatewayBalances = (): {
    assets: WalletAssetBalance[];
    openOrders?: any[];
    recentTrades?: any[];
    totalUsd: number;
    isDemo?: boolean;
    isArchived?: boolean;
    archivedVault?: StoredVaultRecord | null;
    exchange: string;
    connection: ExchangeConnectionRecord | null;
  } => {
    if (inspectingArchivedVault) {
      const archivedAssets: WalletAssetBalance[] = (inspectingArchivedVault.lastAssets || []).map((a) => {
        const totalAmt = Number(a.total) || 0;
        const usdVal = Number(a.valueUsd) || 0;
        const chg24 = Number(a.change24h) || 0;
        return {
          symbol: a.asset,
          name: a.name || a.asset,
          category: a.category,
          amount:
            a.asset === 'USDT' || a.asset === 'USDC'
              ? `$${totalAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${a.asset}`
              : `${totalAmt.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${a.asset}`,
          rawAmount: totalAmt,
          free: a.free ?? totalAmt,
          locked: a.locked ?? 0,
          usdValue:
            usdVal > 0 && usdVal < 0.01
              ? `$${usdVal.toFixed(4)}`
              : `$${usdVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          rawUsdValue: usdVal,
          price: Number(a.priceUsd) || 0,
          change24h: chg24,
          isUp: chg24 >= 0,
        };
      });
      return {
        assets: archivedAssets,
        openOrders: [],
        recentTrades: [],
        totalUsd: Number(inspectingArchivedVault.lastTotalEquityUsd) || 0,
        isDemo: inspectingArchivedVault.environment === 'demo',
        isArchived: true,
        archivedVault: inspectingArchivedVault,
        exchange: inspectingArchivedVault.exchange.toLowerCase(),
        connection: null,
      };
    }

    if (!activeGateway) {
      return {
        assets: [],
        openOrders: [],
        recentTrades: [],
        totalUsd: 0,
        isDemo: false,
        isArchived: false,
        archivedVault: null,
        exchange: 'binance',
        connection: null,
      };
    }
    const ex = activeGateway.exchange.toLowerCase();
    const bal = getLiveBalancesForExchange(ex, activeGateway.id);

    return {
      ...bal,
      isArchived: false,
      archivedVault: null,
      exchange: ex,
      connection: activeGateway,
    };
  };

  return {
    connections,
    activeGateway,
    setActiveGateway,
    getActiveGatewayBalances,
    storedVaults,
    inspectingArchivedVault,
    inspectArchivedVault: setInspectingArchivedVault,
    refreshStoredVaults,
    loading,
    error,
    refetchConnections: fetchConnections,
    saveConnection,
    removeConnection,
    setPrimaryAccount,
    toggleConnectionActive,
    isConnected,
    getConnectionsForExchange,
    getPrimaryConnection,
    getLiveBalancesForExchange,
    fetchLiveBalancesForExchange,
  };
}
