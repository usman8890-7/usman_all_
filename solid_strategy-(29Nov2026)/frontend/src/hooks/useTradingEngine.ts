import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getActiveGatewayConnection,
  getInspectingArchivedVault,
} from '@/hooks/useExchangeConnections';

const API_BASE = '/api/exchange';

// ─── Types ───

export interface TradingOrder {
  id: number;
  user_id: string;
  bot_id: string | null;
  strategy_id: string | null;
  mode: 'paper' | 'demo' | 'live';
  exchange: string;
  exchange_order_id: string | null;
  client_order_id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET' | 'STOP_LIMIT' | 'OCO' | 'TRAILING_STOP';
  quantity: number;
  price: number | null;
  stop_price: number | null;
  filled_quantity: number;
  avg_fill_price: number;
  status: 'pending' | 'open' | 'partially_filled' | 'filled' | 'canceled' | 'rejected' | 'expired' | 'canceling';
  time_in_force: 'GTC' | 'IOC' | 'FOK' | 'GTD';
  reduce_only: boolean;
  post_only: boolean;
  leverage: number;
  commission: number;
  error_reason: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  trade_fills?: TradeFill[];
}

export interface TradeFill {
  id: number;
  order_id: number;
  exchange_trade_id: string | null;
  price: number;
  quantity: number;
  commission: number;
  commission_asset: string;
  is_maker: boolean;
  filled_at: string;
}

export interface TradingPosition {
  id: number;
  user_id: string;
  mode: 'paper' | 'demo' | 'live';
  exchange: string;
  symbol: string;
  side: 'LONG' | 'SHORT' | 'SPOT';
  quantity: number;
  entry_price: number;
  mark_price: number;
  liquidation_price: number | null;
  leverage: number;
  margin_type: 'isolated' | 'cross';
  unrealized_pnl: number;
  realized_pnl: number;
  status: 'open' | 'closed' | 'liquidated';
  created_at: string;
  updated_at: string;
}

export interface TradingBot {
  id: string;
  name: string;
  pair: string;
  strategy: string;
  strategyId?: string;
  mode: 'paper' | 'live';
  status: 'running' | 'paused' | 'stopped';
  capital: number;
  profitUsd: number;
  profitPct: number;
  trades: number;
  winRate: number;
  drawdown: string;
  sharpe: string;
  exchange: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformStrategyItem {
  id: string;
  name: string;
  type: string;
  pair: string;
  timeframe: string;
  status: 'live' | 'paused' | 'testing' | 'archived';
  winRate: number;
  returns: string;
  trades: number;
  sharpe: string;
  dd: string;
  bots: number;
  tags: string[];
  createdAt: string;
}

export interface PlatformTransferItem {
  id: string;
  type: 'Deposit' | 'Withdrawal' | 'Internal' | 'Gateway Sync';
  asset: string;
  amount: number;
  amountFormatted: string;
  usdValue: number;
  from: string;
  to: string;
  status: 'Completed' | 'Pending' | 'Failed';
  mode: 'paper' | 'live';
  time: string;
  createdAt: string;
  txHash: string;
}

export interface PlatformStakingItem {
  id: string;
  asset: string;
  amount: number;
  valueUsd: number;
  apy: number;
  earned: number;
  earnedUsd: number;
  platform: string;
  duration: string;
  status: 'Active' | 'Unstaked';
  mode: 'paper' | 'live';
  stakedAt: string;
}

export interface PlatformJournalItem {
  id: number;
  pair: string;
  side: 'LONG' | 'SHORT' | 'BUY' | 'SELL' | 'SPOT';
  entry: string;
  exit: string;
  pnl: string;
  pnlNum: number;
  pnlPct: string;
  duration: string;
  date: string;
  note: string;
  tags: string[];
  positive: boolean;
  rating: number;
  quantity: string;
  leverage: string;
  strategy: string;
  mode: 'paper' | 'live';
  createdAt: string;
}

export interface PlatformActivityItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  createdAt: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  mode: 'paper' | 'live';
}

export interface PaperAccount {
  user_id: string;
  spot_balance: number;
  futures_balance: number;
  initial_spot?: number;
  initial_futures?: number;
  currency: string;
  is_active: boolean;
}

export interface DemoAccount {
  user_id: string;
  spot_balance: number;
  futures_balance: number;
  currency: string;
  is_active: boolean;
}

export interface NewOrderParams {
  mode: 'paper' | 'demo' | 'live';
  exchange?: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET' | 'STOP_LIMIT' | 'OCO' | 'TRAILING_STOP';
  quantity: number;
  price?: number;
  stop_price?: number;
  time_in_force?: 'GTC' | 'IOC' | 'FOK' | 'GTD';
  reduce_only?: boolean;
  post_only?: boolean;
  leverage?: number;
  bot_id?: string;
  strategy_id?: string;
  metadata?: Record<string, unknown>;
}

interface CachedEngineSnapshot {
  orders: TradingOrder[];
  positions: TradingPosition[];
  bots: TradingBot[];
  strategies: PlatformStrategyItem[];
  transfers: PlatformTransferItem[];
  staking: PlatformStakingItem[];
  journal: PlatformJournalItem[];
  activities: PlatformActivityItem[];
  paperAccount: PaperAccount | null;
  fetchedAt: number;
}

const ENGINE_STORAGE_KEY = 'solid_trading_engine_snapshot_v1';

function loadStoredSnapshots(): Record<string, CachedEngineSnapshot> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ENGINE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function persistStoredSnapshots(snapMap: Record<string, CachedEngineSnapshot>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ENGINE_STORAGE_KEY, JSON.stringify(snapMap));
  } catch {
    // Ignore storage quota limits
  }
}

const snapshotByScope: Record<string, CachedEngineSnapshot> = loadStoredSnapshots();
const inFlightByScope: Record<string, Promise<CachedEngineSnapshot | null> | null> = {};
const lastCloseByScope: Record<string, { at: number; closedIds: Set<number>; closedBases: Map<string, number> }> = {};

function getActiveCredentials(mode: 'paper' | 'live' = 'live'): {
  exchange: string;
  apiKey?: string;
  secret?: string;
  passphrase?: string;
  isDemo?: boolean;
  connectionId?: string;
  vaultScopeKey?: string;
  isArchived?: boolean;
  scopeCacheKey: string;
} {
  if (mode === 'paper') {
    return { exchange: 'paper', isDemo: false, scopeCacheKey: 'paper::default' };
  }
  try {
    const archived = getInspectingArchivedVault();
    if (archived && archived.scopeKey) {
      return {
        exchange: archived.exchange.toLowerCase(),
        isDemo: archived.environment === 'demo',
        vaultScopeKey: archived.scopeKey,
        isArchived: true,
        scopeCacheKey: `archived::${archived.scopeKey}`,
      };
    }

    const active = getActiveGatewayConnection();
    if (active) {
      const rawEx = active.exchange.toLowerCase();
      const ex = rawEx === 'gateio' ? 'gate' : rawEx;
      const isDemo = active.mode === 'demo';
      const keyPreview = active.api_key_encrypted ? active.api_key_encrypted.slice(0, 10) : String(active.id);
      const cacheKey = active.vault_scope_key || `${isDemo ? 'demo' : 'live'}::${ex}::${keyPreview}`;
      return {
        exchange: ex,
        apiKey: active.api_key_encrypted,
        secret: active.secret_encrypted,
        passphrase: active.passphrase_encrypted,
        isDemo,
        connectionId: String(active.id),
        vaultScopeKey: active.vault_scope_key,
        isArchived: false,
        scopeCacheKey: cacheKey,
      };
    }
  } catch {}
  return { exchange: 'binance', isDemo: false, scopeCacheKey: 'live::binance::unlinked' };
}

function notifyPlatformStateListeners() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('platform_state_updated'));
  }
}

export function useTradingEngine(mode?: 'paper' | 'demo' | 'live') {
  const effectiveMode: 'paper' | 'live' = mode === 'paper' ? 'paper' : 'live';
  const [scopeVersion, setScopeVersion] = useState(0);
  const currentCreds = getActiveCredentials(effectiveMode);
  const scopeKey = currentCreds.scopeCacheKey;
  const existing = snapshotByScope[scopeKey];

  const [orders, setOrders] = useState<TradingOrder[]>(() => existing?.orders || []);
  const [positions, setPositions] = useState<TradingPosition[]>(() => existing?.positions || []);
  const [bots, setBots] = useState<TradingBot[]>(() => existing?.bots || []);
  const [strategies, setStrategies] = useState<PlatformStrategyItem[]>(() => existing?.strategies || []);
  const [transfers, setTransfers] = useState<PlatformTransferItem[]>(() => existing?.transfers || []);
  const [staking, setStaking] = useState<PlatformStakingItem[]>(() => existing?.staking || []);
  const [journal, setJournal] = useState<PlatformJournalItem[]>(() => existing?.journal || []);
  const [activities, setActivities] = useState<PlatformActivityItem[]>(() => existing?.activities || []);
  const [paperAccount, setPaperAccount] = useState<PaperAccount | null>(() => existing?.paperAccount || null);
  const [demoAccount] = useState<DemoAccount | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !existing);
  const [error, setError] = useState<string | null>(null);
  const executeLockRef = useRef(false);

  const applySnapshot = useCallback((snap: CachedEngineSnapshot) => {
    setOrders(snap.orders);
    setPositions(snap.positions);
    setBots(snap.bots);
    setStrategies(snap.strategies);
    setTransfers(snap.transfers);
    setStaking(snap.staking);
    setJournal(snap.journal);
    setActivities(snap.activities);
    setPaperAccount(snap.paperAccount);
    setLoading(false);
  }, []);

  const refreshAll = useCallback(async (force = false) => {
    const creds = getActiveCredentials(effectiveMode);
    const key = creds.scopeCacheKey;
    const cached = snapshotByScope[key];
    if (!force && cached && Date.now() - cached.fetchedAt < 3500) {
      applySnapshot(cached);
      return;
    }

    if (cached) {
      // Instant 0ms restore of this exchange vault's cached state while syncing in background
      applySnapshot(cached);
    } else {
      // Switching to a brand-new exchange/API vault: clear stale view immediately so zero data leaks across exchanges
      setOrders([]);
      setPositions([]);
      setBots([]);
      setTransfers([]);
      setStaking([]);
      setJournal([]);
      setActivities([]);
      setLoading(true);
    }
    setError(null);

    if (inFlightByScope[key] && !force) {
      const shared = await inFlightByScope[key];
      if (shared) applySnapshot(shared);
      return;
    }

    const promise = (async (): Promise<CachedEngineSnapshot | null> => {
      const reqStartedAt = Date.now();
      try {
        const res = await fetch(`${API_BASE}/platform-state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: effectiveMode,
            exchange: creds.exchange,
            apiKey: creds.apiKey,
            secret: creds.secret,
            passphrase: creds.passphrase,
            isDemo: creds.isDemo,
            connectionId: creds.connectionId,
            vaultScopeKey: creds.vaultScopeKey,
          }),
        });
        if (!res.ok) throw new Error('Failed to sync with backend REST engine');
        const data = await res.json();
        const recentClose = lastCloseByScope[key];
        const rawPositions: TradingPosition[] = Array.isArray(data.positions) ? data.positions : [];
        const filteredPositions = recentClose
          ? rawPositions.filter((p) => {
              if (p.status !== 'open') return true; // Keep all closed positions for accurate Realized P&L!
              if (recentClose.closedIds.has(p.id) && reqStartedAt <= recentClose.at + 4000) return false;
              const pBase = String(p.symbol || '').split('/')[0].replace(/(USDT|USDC|USD|FDUSD|EUR)$/i, '').toUpperCase();
              const closedAt = recentClose.closedBases.get(pBase);
              if (closedAt && (reqStartedAt <= closedAt + 2000 || Date.now() - closedAt < 8000)) return false;
              return true;
            })
          : rawPositions;

        const snap: CachedEngineSnapshot = {
          orders: Array.isArray(data.orders) ? data.orders : [],
          positions: filteredPositions,
          bots: Array.isArray(data.bots) ? data.bots : [],
          strategies: Array.isArray(data.strategies) ? data.strategies : [],
          transfers: Array.isArray(data.transfers) ? data.transfers : [],
          staking: Array.isArray(data.staking) ? data.staking : [],
          journal: Array.isArray(data.journal) ? data.journal : [],
          activities: Array.isArray(data.activities) ? data.activities : [],
          paperAccount: data.paperAccount || null,
          fetchedAt: Date.now(),
        };
        snapshotByScope[key] = snap;
        persistStoredSnapshots(snapshotByScope);
        return snap;
      } catch (err: any) {
        setError(err?.message || 'Failed to load trading data');
        return null;
      } finally {
        inFlightByScope[key] = null;
      }
    })();

    inFlightByScope[key] = promise;
    const snap = await promise;
    if (snap) {
      applySnapshot(snap);
    } else {
      setLoading(false);
    }
  }, [effectiveMode, applySnapshot]);

  useEffect(() => {
    refreshAll(false);
    const onSync = () => {
      const creds = getActiveCredentials(effectiveMode);
      const latest = snapshotByScope[creds.scopeCacheKey];
      if (latest) applySnapshot(latest);
    };
    const onGatewaySwitch = () => {
      setScopeVersion((v) => v + 1);
      refreshAll(true);
    };
    window.addEventListener('platform_state_updated', onSync);
    window.addEventListener('active_gateway_changed', onGatewaySwitch);
    window.addEventListener('archived_vault_changed', onGatewaySwitch);
    window.addEventListener('exchange_connections_changed', onGatewaySwitch);
    window.addEventListener('exchange_connections_updated', onGatewaySwitch);
    return () => {
      window.removeEventListener('platform_state_updated', onSync);
      window.removeEventListener('active_gateway_changed', onGatewaySwitch);
      window.removeEventListener('archived_vault_changed', onGatewaySwitch);
      window.removeEventListener('exchange_connections_changed', onGatewaySwitch);
      window.removeEventListener('exchange_connections_updated', onGatewaySwitch);
    };
  }, [effectiveMode, scopeVersion, refreshAll, applySnapshot]);

  // ─── Create Order ───
  const createOrder = useCallback(async (params: NewOrderParams, autoExecute = false): Promise<TradingOrder | null> => {
    setError(null);
    const creds = getActiveCredentials(effectiveMode);
    if (creds.isArchived) {
      setError('Stored history is read-only. Reconnect an active API key to place new live orders.');
      return null;
    }
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        mode: effectiveMode,
        exchange: creds.exchange,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
        apiKey: creds.apiKey,
        secret: creds.secret,
        autoExecute,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || 'Failed to create order');
      return null;
    }
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as TradingOrder;
  }, [effectiveMode, refreshAll]);

  // ─── Execute Order ───
  const executeOrder = useCallback(async (orderId: number, symbol?: string) => {
    setError(null);
    const res = await fetch(`${API_BASE}/orders/${orderId}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || 'Order execution failed');
      return null;
    }
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data;
  }, [refreshAll]);

  // ─── Submit & Execute ───
  const submitAndExecute = useCallback(async (params: NewOrderParams) => {
    return await createOrder(params, params.type === 'MARKET');
  }, [createOrder]);

  // ─── Cancel Order ───
  const cancelOrder = useCallback(async (orderId: number) => {
    setError(null);
    const creds = getActiveCredentials(effectiveMode);
    const res = await fetch(`${API_BASE}/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exchange: creds.exchange,
        apiKey: creds.apiKey,
        secret: creds.secret,
        passphrase: creds.passphrase,
        isDemo: creds.isDemo,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || 'Cancel failed');
      return null;
    }
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data;
  }, [effectiveMode, refreshAll]);

  // ─── Close Position ───
  const closePosition = useCallback(async (
    positionId: number,
    symbol?: string,
    quantity?: number,
    targetQuoteAsset?: string
  ) => {
    setError(null);
    const creds = getActiveCredentials(effectiveMode);
    const activeConn = effectiveMode !== 'paper' ? getActiveGatewayConnection() : null;
    const resolvedIsDemo = activeConn ? activeConn.mode === 'demo' : Boolean(creds.isDemo);
    const res = await fetch(`${API_BASE}/positions/${positionId}/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol,
        quantity,
        targetQuoteAsset,
        apiKey: creds.apiKey,
        secret: creds.secret,
        passphrase: activeConn?.passphrase_encrypted || creds.passphrase,
        exchange: creds.exchange,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
        isDemo: resolvedIsDemo,
      }),
    });
    const json = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
    if (!res.ok || !json.success) {
      const msg = json.error || 'Failed to close spot position on exchange';
      setError(msg);
      throw new Error(msg);
    }

    // 0ms Instant UI Update: mark sold position as closed (removes from Open Holdings immediately, updates Realized P&L)
    const closedData = json.data || {};
    const soldBase = String(closedData.symbol || symbol || '')
      .split('/')[0]
      .replace(/(USDT|USDC|USD|FDUSD|EUR)$/i, '')
      .toUpperCase();
    const realizedPnl = Number(closedData.realizedPnl ?? closedData.realized_pnl ?? 0);
    const realizedPnlPct = Number(closedData.realizedPnlPct ?? 0);
    const exitPrice = Number(closedData.exitPrice ?? closedData.mark_price ?? 0);
    const nowIso = new Date().toISOString();
    const scope = creds.scopeCacheKey;
    const nowTs = Date.now();
    if (!lastCloseByScope[scope]) {
      lastCloseByScope[scope] = { at: nowTs, closedIds: new Set(), closedBases: new Map() };
    }
    lastCloseByScope[scope].at = nowTs;
    lastCloseByScope[scope].closedIds.add(positionId);
    if (soldBase) lastCloseByScope[scope].closedBases.set(soldBase, nowTs);

    const prevSnap = snapshotByScope[scope];
    let updatedExisting = false;
    const nextPositions = (prevSnap?.positions || []).map((p) => {
      const pBase = String(p.symbol || '').split('/')[0].replace(/(USDT|USDC|USD|FDUSD|EUR)$/i, '').toUpperCase();
      if (p.status === 'open' && (p.id === positionId || (soldBase && pBase === soldBase))) {
        updatedExisting = true;
        return {
          ...p,
          status: 'closed' as const,
          realized_pnl: realizedPnl,
          mark_price: exitPrice > 0 ? exitPrice : p.mark_price,
          symbol: closedData.pair || p.symbol,
          quantity: Number(closedData.executedQty || p.quantity),
          updated_at: nowIso,
        };
      }
      return p;
    });
    if (!updatedExisting && closedData.id) {
      nextPositions.unshift({
        ...closedData,
        status: 'closed',
        realized_pnl: realizedPnl,
      });
    }

    const nextOrders = (prevSnap?.orders || []).map((o) => {
      const oBase = String(o.symbol || '').split('/')[0].replace(/(USDT|USDC|USD|FDUSD|EUR)$/i, '').toUpperCase();
      if (soldBase && oBase === soldBase && o.side === 'SELL' && (o.status === 'open' || o.status === 'pending' || o.status === 'partially_filled')) {
        return { ...o, status: 'canceled' as const };
      }
      return o;
    });

    const newJournalItem: PlatformJournalItem = closedData.journalEntry || {
      id: nowTs,
      pair: closedData.pair || symbol || `${soldBase}/USDT`,
      side: 'SELL',
      entry: String(closedData.entry_price || '0'),
      exit: String(exitPrice || '0'),
      pnl: `${realizedPnl >= 0 ? '+' : '-'}$${Math.abs(realizedPnl).toFixed(2)}`,
      pnlNum: realizedPnl,
      pnlPct: `${realizedPnlPct >= 0 ? '+' : ''}${realizedPnlPct.toFixed(2)}%`,
      duration: 'Closed Fill',
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      note: closedData.message || `Sold ${soldBase} @ market price.`,
      tags: ['Position Closed', 'Spot Execution'],
      positive: realizedPnl >= 0,
      rating: realizedPnl >= 0 ? 5 : 3,
      quantity: `${closedData.executedQty || quantity || 0} ${soldBase}`,
      leverage: '1x',
      strategy: 'Spot Profit Take',
      mode: effectiveMode,
      createdAt: nowIso,
    };

    const prevJournal = prevSnap?.journal || [];
    const nextJournal = [
      newJournalItem,
      ...prevJournal.filter((j) => j.id !== newJournalItem.id),
    ];

    const optimisticSnap: CachedEngineSnapshot = {
      orders: nextOrders,
      positions: nextPositions,
      bots: prevSnap?.bots || [],
      strategies: prevSnap?.strategies || [],
      transfers: prevSnap?.transfers || [],
      staking: prevSnap?.staking || [],
      journal: nextJournal,
      activities: prevSnap?.activities || [],
      paperAccount: prevSnap?.paperAccount || null,
      fetchedAt: nowTs,
    };
    snapshotByScope[scope] = optimisticSnap;
    persistStoredSnapshots(snapshotByScope);
    applySnapshot(optimisticSnap);
    notifyPlatformStateListeners();

    // Non-blocking background sync to update cash stablecoin balance & portfolio history
    void refreshAll(true);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('force_refresh_live_balances'));
      window.dispatchEvent(new Event('portfolio_history_invalidate'));
    }
    return closedData;
  }, [effectiveMode, refreshAll, applySnapshot]);

  // ─── Bots CRUD ───
  const createBot = useCallback(async (params: {
    name: string;
    pair: string;
    strategy?: string;
    strategyId?: string;
    exchange?: string;
    capital?: number;
    mode?: 'paper' | 'demo' | 'live';
  }): Promise<TradingBot | null> => {
    const creds = getActiveCredentials(effectiveMode);
    const res = await fetch(`${API_BASE}/bots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        exchange: effectiveMode === 'paper' ? 'Paper' : creds.exchange,
        apiKey: creds.apiKey,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
        mode: effectiveMode,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || 'Failed to create bot');
      return null;
    }
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as TradingBot;
  }, [effectiveMode, refreshAll]);

  const updateBotStatus = useCallback(async (botId: string, status: 'running' | 'paused' | 'stopped') => {
    const res = await fetch(`${API_BASE}/bots/${botId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || 'Failed to update bot status');
      return null;
    }
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as TradingBot;
  }, [refreshAll]);

  const deleteBot = useCallback(async (botId: string) => {
    await fetch(`${API_BASE}/bots/${botId}`, { method: 'DELETE' });
    await refreshAll(true);
    notifyPlatformStateListeners();
    return true;
  }, [refreshAll]);

  // ─── Strategies CRUD ───
  const createStrategy = useCallback(async (params: {
    name: string;
    type: string;
    pair: string;
    timeframe: string;
    tags?: string[];
  }) => {
    const res = await fetch(`${API_BASE}/strategies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await res.json();
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as PlatformStrategyItem;
  }, [refreshAll]);

  // ─── Transfers CRUD ───
  const createTransfer = useCallback(async (params: {
    type: 'Deposit' | 'Withdrawal' | 'Internal';
    asset: string;
    amount: number;
    usdValue?: number;
    from: string;
    to: string;
  }) => {
    const creds = getActiveCredentials(effectiveMode);
    const res = await fetch(`${API_BASE}/transfers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        mode: effectiveMode,
        exchange: creds.exchange,
        apiKey: creds.apiKey,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
      }),
    });
    const json = await res.json();
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as PlatformTransferItem;
  }, [effectiveMode, refreshAll]);

  // ─── Staking CRUD ───
  const stakeAsset = useCallback(async (params: {
    asset: string;
    amount: number;
    apy: number;
    duration: string;
    platform?: string;
  }) => {
    const creds = getActiveCredentials(effectiveMode);
    const res = await fetch(`${API_BASE}/staking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        mode: effectiveMode,
        exchange: creds.exchange,
        apiKey: creds.apiKey,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
      }),
    });
    const json = await res.json();
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as PlatformStakingItem;
  }, [effectiveMode, refreshAll]);

  const unstakePosition = useCallback(async (stakeId: string) => {
    await fetch(`${API_BASE}/staking/${stakeId}/unstake`, { method: 'POST' });
    await refreshAll(true);
    notifyPlatformStateListeners();
    return true;
  }, [refreshAll]);

  // ─── Journal CRUD ───
  const saveJournalEntry = useCallback(async (entry: Partial<PlatformJournalItem> & { pair: string }) => {
    const creds = getActiveCredentials(effectiveMode);
    const res = await fetch(`${API_BASE}/journal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...entry,
        mode: effectiveMode,
        exchange: creds.exchange,
        apiKey: creds.apiKey,
        connectionId: creds.connectionId,
        vaultScopeKey: creds.vaultScopeKey,
      }),
    });
    const json = await res.json();
    await refreshAll(true);
    notifyPlatformStateListeners();
    return json.data as PlatformJournalItem;
  }, [effectiveMode, refreshAll]);

  const deleteJournalEntry = useCallback(async (id: number) => {
    await fetch(`${API_BASE}/journal/${id}`, { method: 'DELETE' });
    await refreshAll(true);
    notifyPlatformStateListeners();
    return true;
  }, [refreshAll]);

  // ─── Update Paper Account Balance ───
  const updatePaperBalance = useCallback(async (spotBalance?: number, futuresBalance?: number) => {
    await fetch(`${API_BASE}/paper-balance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spotBalance, futuresBalance }),
    });
    await refreshAll(true);
    notifyPlatformStateListeners();
  }, [refreshAll]);

  const batchExecute = useCallback(async () => {
    if (executeLockRef.current) return null;
    executeLockRef.current = true;
    try {
      await refreshAll(true);
      return true;
    } finally {
      executeLockRef.current = false;
    }
  }, [refreshAll]);

  const forceRefreshAll = useCallback(
    (force?: boolean | unknown) => refreshAll(typeof force === 'boolean' ? force : true),
    [refreshAll]
  );

  return {
    orders,
    positions,
    bots,
    strategies,
    transfers,
    staking,
    journal,
    activities,
    paperAccount,
    demoAccount,
    isArchivedVault: Boolean(currentCreds.isArchived),
    archivedVault: getInspectingArchivedVault(),
    loading,
    error,
    refreshAll: forceRefreshAll,
    createOrder,
    executeOrder,
    batchExecute,
    cancelOrder,
    closePosition,
    createBot,
    updateBotStatus,
    deleteBot,
    createStrategy,
    createTransfer,
    stakeAsset,
    unstakePosition,
    saveJournalEntry,
    deleteJournalEntry,
    updatePaperBalance,
    submitAndExecute,
    fetchOrders: forceRefreshAll,
    fetchPositions: forceRefreshAll,
    fetchBots: forceRefreshAll,
  };
}

export default useTradingEngine;
