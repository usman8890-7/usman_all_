'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { modeLabel } from '@/lib/tradingLabels';
import { settingsApi } from '@/lib/api';

import { useAuthOptional } from '@/context/AuthContext';

export type TradingMode = 'paper' | 'testnet' | 'live';
export type MarketType = 'all' | 'spot' | 'futures';

export interface DisplayBalance {
  total: number;
  free: number;
  modeLabel: string;
  showLive: boolean;
}

interface TradingContextValue {
  mode: TradingMode;
  marketType: MarketType;
  exchange: string;
  connected: boolean;
  hasKeys: boolean;
  paperBalance: number;
  demoBalance: number | { total: number; free: number };
  liveBalance: { total: number; free: number } | null;
  allBalances: Record<string, Record<string, number>>;
  setFromSettings: (settings?: {
    mode?: string;
    market_type?: string;
    exchange?: string;
    connected?: boolean;
    has_keys?: boolean;
    active_account?: string;
    accounts?: string[];
  }) => void;
  setFromBalance: (balance?: {
    total_balance?: number;
    free_balance?: number;
    mode?: string;
    market_type?: string;
    demo_balance?: number;
    all_balances?: Record<string, Record<string, number>>;
    connected?: boolean;
    has_keys?: boolean;
  }) => void;
  setPaperBalance: (amount: number) => void;
  setTradingMode: (mode: TradingMode) => void;
  setMarketType: (mt: MarketType) => void;
  setExchange: (ex: string) => void;
  clearUnsavedUi: () => void;
  resetTradingState: () => void;
  displayBalance: DisplayBalance;
  activeAccount: string;
  accounts: string[];
}

const TradingContext = createContext<TradingContextValue | null>(null);

export function TradingProvider({ children }: { children: ReactNode }) {
  const auth = useAuthOptional();
  const userId = auth?.user?.id ? String(auth.user.id) : '';
  const userPrefix = userId ? `u_${userId}_` : '';

  const balanceStorageMode = useCallback((m: string) => (m === 'testnet' ? 'demo' : m), []);

  const getModeBalanceKey = useCallback((m: string, mt: MarketType) => {
    return `${userPrefix}ss_mode_balance_${balanceStorageMode(m)}_${mt}`;
  }, [userPrefix, balanceStorageMode]);

  const getModeBalanceFreshKey = useCallback((m: string, mt: MarketType) => {
    return `${userPrefix}ss_mode_balance_fresh_${balanceStorageMode(m)}_${mt}`;
  }, [userPrefix, balanceStorageMode]);

  const hasStoredModeBalance = useCallback((m: string, mt: MarketType) => {
    try {
      return localStorage.getItem(getModeBalanceFreshKey(m, mt)) === '1';
    } catch { return false; }
  }, [getModeBalanceFreshKey]);

  const markStoredModeBalance = useCallback((m: string, mt: MarketType) => {
    try {
      localStorage.setItem(getModeBalanceFreshKey(m, mt), '1');
    } catch { /* ignore */ }
  }, [getModeBalanceFreshKey]);

  const loadModeBalance = useCallback((m: string, mt: MarketType, fallback = 10000) => {
    try {
      const raw = localStorage.getItem(getModeBalanceKey(m, mt));
      return raw != null ? Number(raw) : fallback;
    } catch { return fallback; }
  }, [getModeBalanceKey]);

  const saveModeBalance = useCallback((m: string, mt: MarketType, amt: number) => {
    try {
      localStorage.setItem(getModeBalanceKey(m, mt), String(amt));
      markStoredModeBalance(m, mt);
    } catch { /* ignore */ }
  }, [getModeBalanceKey, markStoredModeBalance]);

  const getCachedModeBalance = useCallback((m: string, mt: MarketType, fallback = 0) => {
    return hasStoredModeBalance(m, mt)
      ? loadModeBalance(m, mt, fallback)
      : fallback;
  }, [hasStoredModeBalance, loadModeBalance]);

  const [mode, setMode] = useState<TradingMode>('paper');
  const [marketType, setMarketType] = useState<MarketType>('futures');
  const [exchange, setExchangeState] = useState('binance');
  const [connected, setConnected] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [activeAccount, setActiveAccount] = useState('Default');
  const [accounts, setAccounts] = useState<string[]>(['Default']);
  // Isolated per-mode balances — each mode is completely independent
  const [paperBalance, setPaperBalanceState] = useState(10000);
  const [demoBalance,  setDemoBalance]       = useState(10000);
  const [liveBalance,  setLiveBalance]       = useState<{ total: number; free: number } | null>(null);
  const [allBalances,  setAllBalances]       = useState<Record<string, Record<string, number>>>({
    paper: { spot: 0, futures: 0 },
    testnet: { spot: 0, futures: 0 },
    live: { spot: 0, futures: 0 },
  });
  /** User changed mode/market in UI but has not saved yet — do not overwrite from polling. */
  const unsavedUi = useRef<{ mode?: TradingMode; marketType?: MarketType }>({});

  // Restore per-mode balances from localStorage after hydration
  useEffect(() => {
    const cached = {
      paper: {
        spot: loadModeBalance('paper', 'spot', 10000),
        futures: loadModeBalance('paper', 'futures', 10000),
      },
      testnet: {
        spot: hasStoredModeBalance('testnet', 'spot') ? loadModeBalance('testnet', 'spot', 0) : 0,
        futures: hasStoredModeBalance('testnet', 'futures') ? loadModeBalance('testnet', 'futures', 0) : 0,
      },
      live: {
        spot: hasStoredModeBalance('live', 'spot') ? loadModeBalance('live', 'spot', 0) : 0,
        futures: hasStoredModeBalance('live', 'futures') ? loadModeBalance('live', 'futures', 0) : 0,
      },
    };
    setAllBalances(cached);
    const activeMt = marketType === 'all' ? 'futures' : marketType;
    setPaperBalanceState(cached.paper[activeMt]);
    const cachedDemo = cached.testnet[activeMt];
    setDemoBalance(hasStoredModeBalance('testnet', activeMt) ? cachedDemo : 10000);
    if (hasStoredModeBalance('live', activeMt)) {
      const cachedLive = cached.live[activeMt];
      setLiveBalance({ total: cachedLive, free: cachedLive });
    } else {
      setLiveBalance(null);
    }
  }, [loadModeBalance, hasStoredModeBalance, userId, marketType]);

  // Persist-wrapped setter for paper balance
  const setPaperBalance = useCallback((amount: number) => {
    setPaperBalanceState(amount);
    const activeMt = marketType === 'all' ? 'futures' : marketType;
    saveModeBalance('paper', activeMt, amount);
  }, [saveModeBalance, marketType]);


  const setFromSettings = useCallback(
    (settings?: {
      mode?: string;
      market_type?: string;
      exchange?: string;
      connected?: boolean;
      has_keys?: boolean;
      active_account?: string;
      accounts?: string[];
    }) => {
      if (!settings) return;
      const serverMode = settings.mode as TradingMode | undefined;
      if (serverMode) {
        const pending = unsavedUi.current.mode;
        if (!pending) {
          setMode(serverMode);
        } else if (pending === serverMode) {
          delete unsavedUi.current.mode;
          setMode(serverMode);
        }
      }
      const serverMt = settings.market_type as MarketType | undefined;
      if (serverMt) {
        const pendingMt = unsavedUi.current.marketType;
        if (!pendingMt) {
          setMarketType(serverMt);
        } else if (pendingMt === serverMt) {
          delete unsavedUi.current.marketType;
          setMarketType(serverMt);
        }
      }
      if (settings.exchange) setExchangeState(settings.exchange);
      setConnected(!!settings.connected);
      setHasKeys(!!settings.has_keys);
      if (settings.active_account) setActiveAccount(settings.active_account);
      if (settings.accounts) setAccounts(settings.accounts);
    },
    [],
  );

  const setFromBalance = useCallback(
    (balance?: {
      total_balance?: number;
      free_balance?: number;
      mode?: string;
      market_type?: string;
      demo_balance?: number;
      all_balances?: Record<string, Record<string, number>>;
      connected?: boolean;
      has_keys?: boolean;
    }) => {
      if (!balance) return;
      if (balance.all_balances) {
        setAllBalances(balance.all_balances);
      }
      const m = (balance.mode || mode) as TradingMode;
      const mt = (balance.market_type || marketType) as MarketType;
      const isConnected = balance.connected ?? connected;
      if (typeof balance.connected === 'boolean') setConnected(balance.connected);
      if (typeof balance.has_keys === 'boolean') setHasKeys(balance.has_keys);
      if (balance.total_balance != null) {
        setAllBalances((prev) => ({
          ...prev,
          [m]: {
            ...(prev[m] ?? {}),
            [mt]: balance.total_balance ?? 0,
          },
        }));
        saveModeBalance(m, mt, balance.total_balance);
      }

      if (m === 'paper') {
        const bal = balance.demo_balance ?? balance.total_balance ?? paperBalance;
        setPaperBalanceState(bal);
        saveModeBalance('paper', mt, bal);
        // Do NOT touch demo or live state
      } else if (m === 'testnet') {
        // Demo/testnet mode — isolated from live
        if (isConnected && balance.total_balance != null) {
          const bal = {
            total: balance.total_balance,
            free: balance.free_balance ?? balance.total_balance,
          };
          setDemoBalance(bal as any);
          saveModeBalance('demo', mt, bal.total);
        } else {
          const bal = balance.demo_balance ?? balance.total_balance ?? (typeof demoBalance === 'object' && demoBalance ? (demoBalance as any).total : demoBalance);
          const val = typeof bal === 'number' ? bal : 10000;
          setDemoBalance(val);
          saveModeBalance('demo', mt, val);
        }
        setLiveBalance(null);
      } else if (
        m === 'live' &&
        isConnected &&
        balance.total_balance != null
      ) {
        setLiveBalance({
          total: balance.total_balance ?? 0,
          free: balance.free_balance ?? 0,
        });
        saveModeBalance('live', mt, balance.total_balance ?? 0);
      }
      // Each mode update is isolated — other modes unchanged
    },
    [connected, mode, paperBalance, demoBalance, marketType, saveModeBalance, setPaperBalance],
  );

  const refreshSelectedBalance = useCallback(async (
    nextMode: TradingMode,
    nextMarketType: MarketType,
    nextExchange: string,
  ) => {
    if (nextMode === 'paper') return;
    try {
      const { data } = await settingsApi.deployBalance({
        exchange: nextExchange,
        mode: nextMode,
        market_type: nextMarketType,
      });
      setFromBalance({
        ...data,
        mode: nextMode,
        market_type: nextMarketType,
      });
      window.dispatchEvent(new CustomEvent('dashboard-fast-balance', {
        detail: { ...data, mode: nextMode, market_type: nextMarketType },
      }));
    } catch (err) {
      console.warn('Failed to refresh selected balance:', err);
      const emptyBalance = {
        connected: false,
        has_keys: false,
        mode: nextMode,
        market_type: nextMarketType,
        total_balance: 0,
        free_balance: 0,
      };
      setFromBalance(emptyBalance);
      window.dispatchEvent(new CustomEvent('dashboard-fast-balance', { detail: emptyBalance }));
    }
  }, [setFromBalance]);

  const displayBalance = useMemo((): DisplayBalance => {
    if (marketType === 'all') {
      const paperSpot = getCachedModeBalance('paper', 'spot', allBalances.paper?.spot ?? 5000);
      const paperFut = getCachedModeBalance('paper', 'futures', allBalances.paper?.futures ?? 5000);
      const paperVal = paperSpot + paperFut;
      if (mode === 'paper') {
        return { total: paperVal, free: paperVal, modeLabel: modeLabel('paper'), showLive: false };
      }
      if (mode === 'testnet') {
        const spotStored = hasStoredModeBalance('testnet', 'spot');
        const futStored = hasStoredModeBalance('testnet', 'futures');
        const spotCached = getCachedModeBalance('testnet', 'spot', allBalances.testnet?.spot ?? 0);
        const futCached = getCachedModeBalance('testnet', 'futures', allBalances.testnet?.futures ?? 0);
        const total = spotCached + futCached;
        return { total, free: total, modeLabel: modeLabel('testnet'), showLive: (connected && hasKeys) || spotStored || futStored };
      }
      const spotStored = hasStoredModeBalance('live', 'spot');
      const futStored = hasStoredModeBalance('live', 'futures');
      const spotCached = getCachedModeBalance('live', 'spot', allBalances.live?.spot ?? 0);
      const futCached = getCachedModeBalance('live', 'futures', allBalances.live?.futures ?? 0);
      const total = spotCached + futCached;
      return { total, free: total, modeLabel: modeLabel('live'), showLive: (connected && hasKeys) || spotStored || futStored };
    }

    const paperVal = getCachedModeBalance('paper', marketType, allBalances.paper?.[marketType] ?? paperBalance);
    if (mode === 'paper') {
      return { total: paperVal, free: paperVal, modeLabel: modeLabel('paper'), showLive: false };
    }
    if (mode === 'testnet') {
      const stored = hasStoredModeBalance('testnet', marketType);
      const cached = getCachedModeBalance('testnet', marketType, allBalances.testnet?.[marketType] ?? 0);
      if ((connected && hasKeys) || stored) {
        const total = cached;
        const free = cached;
        return { total, free, modeLabel: modeLabel('testnet'), showLive: true };
      }
      const testnetVal = allBalances.testnet?.[marketType] ?? 0;
      return { total: testnetVal, free: testnetVal, modeLabel: modeLabel('testnet'), showLive: false };
    }
    if (mode === 'live' && ((connected && hasKeys) || hasStoredModeBalance('live', marketType))) {
      const cached = getCachedModeBalance('live', marketType, allBalances.live?.[marketType] ?? 0);
      const total = cached;
      const free = cached;
      return { total, free, modeLabel: modeLabel('live'), showLive: true };
    }
    const liveVal = allBalances.live?.[marketType] ?? 0;
    return { total: liveVal, free: liveVal, modeLabel: modeLabel(mode), showLive: false };
  }, [mode, marketType, paperBalance, connected, hasKeys, allBalances, hasStoredModeBalance, getCachedModeBalance]);

  const setTradingMode = useCallback((m: TradingMode) => {
    unsavedUi.current.mode = m;
    setMode(m);
    const apiMt = marketType === 'all' ? 'futures' : marketType;
    if (m === 'paper') {
      setLiveBalance(null);
    } else if (m === 'testnet') {
      setDemoBalance(hasStoredModeBalance('testnet', apiMt) ? loadModeBalance('testnet', apiMt, 0) : 10000);
      setLiveBalance(null);
    } else if (m === 'live') {
      setLiveBalance(
        hasStoredModeBalance('live', apiMt)
          ? { total: loadModeBalance('live', apiMt, 0), free: loadModeBalance('live', apiMt, 0) }
          : null,
      );
    }
    // Fire trading-view-change FIRST — dashboard page listens and triggers one clean loadDashboard.
    // Do NOT also fire dashboard-force-refresh (that would cause a duplicate loadDashboard).
    window.dispatchEvent(new CustomEvent('dashboard-trading-view-change', {
      detail: { mode: m, marketType },
    }));
    // Persist to backend in background — no extra refresh events needed here.
    settingsApi.update({
      exchange,
      mode: m,
      market_type: apiMt,
    })
    .then(({ data }) => {
      setFromSettings(data);
      // NOTE: No refreshSelectedBalance or dashboard-force-refresh here —
      // dashboard-trading-view-change already caused one full loadDashboard.
    })
    .catch(err => console.warn('Failed to sync mode to backend settings:', err));
  }, [exchange, marketType, setFromSettings, hasStoredModeBalance, loadModeBalance]);

  const setMarketTypeFn = useCallback((mt: MarketType) => {
    unsavedUi.current.marketType = mt;
    setMarketType(mt);
    const apiMt = mt === 'all' ? 'futures' : mt;
    if (mode === 'testnet') {
      setDemoBalance(hasStoredModeBalance('testnet', apiMt) ? loadModeBalance('testnet', apiMt, 0) : 10000);
    } else if (mode === 'live') {
      setLiveBalance(
        hasStoredModeBalance('live', apiMt)
          ? { total: loadModeBalance('live', apiMt, 0), free: loadModeBalance('live', apiMt, 0) }
          : null,
      );
    }
    // Fire trading-view-change — dashboard page handles one clean reload.
    window.dispatchEvent(new CustomEvent('dashboard-trading-view-change', {
      detail: { mode, marketType: mt },
    }));
    // Persist to backend — no extra refresh events needed.
    settingsApi.update({
      exchange,
      mode,
      market_type: apiMt,
    })
    .then(({ data }) => {
      setFromSettings(data);
    })
    .catch(err => console.warn('Failed to sync market type to backend settings:', err));
  }, [exchange, mode, setFromSettings, hasStoredModeBalance, loadModeBalance]);

  const setExchange = useCallback((ex: string) => {
    setExchangeState(ex);
    const apiMt = marketType === 'all' ? 'futures' : marketType;
    // Fire trading-view-change so dashboard reloads once with correct exchange.
    window.dispatchEvent(new CustomEvent('dashboard-trading-view-change', {
      detail: { mode, marketType },
    }));
    settingsApi.update({
      exchange: ex,
      mode,
      market_type: apiMt,
    })
    .then(({ data }) => {
      setFromSettings(data);
    })
    .catch(err => console.warn('Failed to sync exchange to backend settings:', err));
  }, [mode, marketType, setFromSettings]);

  const clearUnsavedUi = useCallback(() => {
    unsavedUi.current = {};
  }, []);

  const resetTradingState = useCallback(() => {
    unsavedUi.current = {};
    setMode('paper');
    setConnected(false);
    setHasKeys(false);
    setLiveBalance(null);
    // Note: does NOT reset paper/demo balances — those require explicit user action
  }, []);

  const value = useMemo(
    () => ({
      mode,
      marketType,
      exchange,
      connected,
      hasKeys,
      paperBalance,
      demoBalance,
      liveBalance,
      allBalances,
      setFromSettings,
      setFromBalance,
      setPaperBalance,
      setTradingMode,
      setMarketType: setMarketTypeFn,
      setExchange,
      clearUnsavedUi,
      resetTradingState,
      displayBalance,
      activeAccount,
      accounts,
    }),
    [
      mode,
      marketType,
      exchange,
      connected,
      hasKeys,
      paperBalance,
      demoBalance,
      liveBalance,
      allBalances,
      setFromSettings,
      setFromBalance,
      setPaperBalance,
      setTradingMode,
      setMarketTypeFn,
      setExchange,
      clearUnsavedUi,
      resetTradingState,
      displayBalance,
      activeAccount,
      accounts,
    ],
  );

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
}

export function useTrading() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error('useTrading must be used within TradingProvider');
  return ctx;
}

export function useTradingOptional() {
  return useContext(TradingContext);
}
