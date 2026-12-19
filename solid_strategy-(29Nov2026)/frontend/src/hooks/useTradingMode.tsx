import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  loadUnifiedConnections,
  getInspectingArchivedVault,
  setInspectingArchivedVault,
} from '@/hooks/useExchangeConnections';

// ──────────────────────────────────────────────
// Trading Mode Types
// ──────────────────────────────────────────────
export type TradingMode = 'paper' | 'live';

export type TradingType = 'spot' | 'futures';

export interface PaperBalance {
  spot: number;
  futures: number;
}

export interface PaperConfig {
  initialBalance: PaperBalance;
  currentBalance: PaperBalance;
  totalPnl: number;
  totalPnlPct: number;
  totalTrades: number;
  winRate: number;
}

interface TradingModeContextType {
  mode: TradingMode;
  tradingType: TradingType;
  setMode: (mode: TradingMode) => void;
  setTradingType: (type: TradingType) => void;
  paperConfig: PaperConfig;
  setPaperConfig: (config: Partial<PaperConfig>) => void;
  resetPaperConfig: () => void;
  modeLabel: string;
  modeColor: string;
  modeIcon: string;
  hasExchange: boolean;
  exchangeCount: number;
}

// ──────────────────────────────────────────────
// Storage keys
// ──────────────────────────────────────────────
const MODE_KEY = 'defibotx_trading_mode';
const TYPE_KEY = 'defibotx_trading_type';
const PAPER_KEY = 'defibotx_paper_config';

// ──────────────────────────────────────────────
// Defaults
// ──────────────────────────────────────────────
const DEFAULT_PAPER: PaperConfig = {
  initialBalance: { spot: 50000, futures: 100000 },
  currentBalance: { spot: 50000, futures: 100000 },
  totalPnl: 0,
  totalPnlPct: 0,
  totalTrades: 0,
  winRate: 0,
};

// ──────────────────────────────────────────────
// Context
// ──────────────────────────────────────────────
const TradingModeContext = createContext<TradingModeContextType | null>(null);

function getConnectedExchangeCount(): number {
  try {
    const conns = loadUnifiedConnections();
    if (!Array.isArray(conns)) return 0;
    return conns.filter((c: any) => c.is_active === true).length;
  } catch {
    return 0;
  }
}

export function wipePaperDataToZero() {
  try {
    sessionStorage.removeItem('tradex_paper_trade_account');
    sessionStorage.removeItem('tradex_paper_trade_positions');
    sessionStorage.removeItem('tradex_paper_trade_trades');
    sessionStorage.removeItem('tradex_paper_trade_notifications');
    localStorage.removeItem('tradex_paper_trade_account');
    window.dispatchEvent(new Event('paper_trading_wiped'));
  } catch {}
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function TradingModeProvider({ children }: { children: ReactNode }) {
  // STRICT RULE:
  // If at least 1 exchange account is attached (OR user is inspecting a stored disconnected vault) -> 'live' mode.
  // If 0 exchange accounts are attached and not inspecting an archived vault -> 'paper' mode.
  const [exchangeCount, setExchangeCount] = useState<number>(() => getConnectedExchangeCount());
  const hasExchange = exchangeCount > 0;

  const [mode, setModeState] = useState<TradingMode>(() => {
    const count = getConnectedExchangeCount();
    const isInspectingArchive = getInspectingArchivedVault() !== null;
    const initialMode: TradingMode = count > 0 || isInspectingArchive ? 'live' : 'paper';
    saveToStorage(MODE_KEY, initialMode);
    return initialMode;
  });

  const [tradingType, setTradingTypeState] = useState<TradingType>(() =>
    loadFromStorage<TradingType>(TYPE_KEY, 'spot')
  );
  const [paperConfig, setPaperConfigState] = useState<PaperConfig>(() =>
    loadFromStorage<PaperConfig>(PAPER_KEY, DEFAULT_PAPER)
  );

  // Sync mode whenever exchange accounts are connected, toggled, deleted, or archived vault inspection changes
  const syncExchangeMode = useCallback(() => {
    const count = getConnectedExchangeCount();
    const isInspectingArchive = getInspectingArchivedVault() !== null;
    setExchangeCount(count);
    const targetMode: TradingMode = count > 0 || isInspectingArchive ? 'live' : 'paper';
    setModeState(targetMode);
    saveToStorage(MODE_KEY, targetMode);
    if (count > 0) {
      wipePaperDataToZero();
    }
    // Persist to central Backend SQLite Database
    try {
      fetch('http://localhost:5000/api/profile/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradingMode: targetMode }),
      }).catch(() => {});
    } catch {}
    window.dispatchEvent(new CustomEvent('trading_mode_changed', { detail: targetMode }));
  }, []);

  // Persist mode and dispatch global sync event with strict enforcement
  const setMode = useCallback((newMode: TradingMode) => {
    const count = getConnectedExchangeCount();
    const isInspectingArchive = getInspectingArchivedVault() !== null;
    if (count > 0 && newMode === 'paper') {
      console.warn('[TradingMode] Paper mode is locked/disabled while an exchange is attached.');
      return;
    }
    if (count === 0 && newMode === 'paper' && isInspectingArchive) {
      setInspectingArchivedVault(null);
    }
    if (count === 0 && newMode === 'live' && !isInspectingArchive) {
      console.warn('[TradingMode] Live mode is disabled without a connected exchange or archived vault.');
      return;
    }
    setModeState(newMode);
    saveToStorage(MODE_KEY, newMode);
    window.dispatchEvent(new CustomEvent('trading_mode_changed', { detail: newMode }));
  }, []);

  const setTradingType = useCallback((newType: TradingType) => {
    setTradingTypeState(newType);
    saveToStorage(TYPE_KEY, newType);
  }, []);

  const setPaperConfig = useCallback((updates: Partial<PaperConfig>) => {
    setPaperConfigState((prev) => {
      const next = { ...prev, ...updates };
      saveToStorage(PAPER_KEY, next);
      return next;
    });
  }, []);

  const resetPaperConfig = useCallback(() => {
    setPaperConfigState(DEFAULT_PAPER);
    saveToStorage(PAPER_KEY, DEFAULT_PAPER);
  }, []);

  // Listen to external exchange link/unlink events, archived vault inspection, and storage events
  useEffect(() => {
    syncExchangeMode();

    window.addEventListener('exchange_connections_changed', syncExchangeMode);
    window.addEventListener('archived_vault_changed', syncExchangeMode);
    window.addEventListener('storage', syncExchangeMode);
    return () => {
      window.removeEventListener('exchange_connections_changed', syncExchangeMode);
      window.removeEventListener('archived_vault_changed', syncExchangeMode);
      window.removeEventListener('storage', syncExchangeMode);
    };
  }, [syncExchangeMode]);

  // Mode display info
  const modeInfo = {
    paper: { label: 'Paper Mode', color: '#F59E0B', icon: 'ri-draft-line' },
    live: { label: 'Live Mode', color: '#10B981', icon: 'ri-flashlight-line' },
  }[mode];

  return (
    <TradingModeContext.Provider
      value={{
        mode,
        tradingType,
        setMode,
        setTradingType,
        paperConfig,
        setPaperConfig,
        resetPaperConfig,
        modeLabel: modeInfo.label,
        modeColor: modeInfo.color,
        modeIcon: modeInfo.icon,
        hasExchange,
        exchangeCount,
      }}
    >
      {children}
    </TradingModeContext.Provider>
  );
}

export function useTradingMode() {
  const ctx = useContext(TradingModeContext);
  if (!ctx) throw new Error('useTradingMode must be used within TradingModeProvider');
  return ctx;
}
