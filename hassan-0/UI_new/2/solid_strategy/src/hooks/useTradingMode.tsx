import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

// ──────────────────────────────────────────────
// Trading Mode Types
// ──────────────────────────────────────────────
export type TradingMode = 'paper' | 'demo' | 'live';

export type TradingType = 'spot' | 'futures';

export interface PaperBalance {
  spot: number;
  futures: number;
}

export interface DemoBalance {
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

export interface DemoConfig {
  initialBalance: DemoBalance;
  currentBalance: DemoBalance;
  totalPnl: number;
  totalPnlPct: number;
  totalTrades: number;
  winRate: number;
  isActive: boolean;
}

interface TradingModeContextType {
  mode: TradingMode;
  tradingType: TradingType;
  setMode: (mode: TradingMode) => void;
  setTradingType: (type: TradingType) => void;
  paperConfig: PaperConfig;
  setPaperConfig: (config: Partial<PaperConfig>) => void;
  resetPaperConfig: () => void;
  demoConfig: DemoConfig;
  setDemoConfig: (config: Partial<DemoConfig>) => void;
  resetDemoConfig: () => void;
  modeLabel: string;
  modeColor: string;
  modeIcon: string;
}

// ──────────────────────────────────────────────
// Storage keys
// ──────────────────────────────────────────────
const MODE_KEY = 'defibotx_trading_mode';
const TYPE_KEY = 'defibotx_trading_type';
const PAPER_KEY = 'defibotx_paper_config';
const DEMO_KEY = 'defibotx_demo_config';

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

const DEFAULT_DEMO: DemoConfig = {
  initialBalance: { spot: 100000, futures: 200000 },
  currentBalance: { spot: 100000, futures: 200000 },
  totalPnl: 0,
  totalPnlPct: 0,
  totalTrades: 0,
  winRate: 0,
  isActive: false,
};

// ──────────────────────────────────────────────
// Context
// ──────────────────────────────────────────────
const TradingModeContext = createContext<TradingModeContextType | null>(null);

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
  const [mode, setModeState] = useState<TradingMode>(() =>
    loadFromStorage<TradingMode>(MODE_KEY, 'live')
  );
  const [tradingType, setTradingTypeState] = useState<TradingType>(() =>
    loadFromStorage<TradingType>(TYPE_KEY, 'spot')
  );
  const [paperConfig, setPaperConfigState] = useState<PaperConfig>(() =>
    loadFromStorage<PaperConfig>(PAPER_KEY, DEFAULT_PAPER)
  );
  const [demoConfig, setDemoConfigState] = useState<DemoConfig>(() =>
    loadFromStorage<DemoConfig>(DEMO_KEY, DEFAULT_DEMO)
  );

  // Persist mode
  const setMode = useCallback((newMode: TradingMode) => {
    setModeState(newMode);
    saveToStorage(MODE_KEY, newMode);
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

  const setDemoConfig = useCallback((updates: Partial<DemoConfig>) => {
    setDemoConfigState((prev) => {
      const next = { ...prev, ...updates };
      saveToStorage(DEMO_KEY, next);
      return next;
    });
  }, []);

  const resetDemoConfig = useCallback(() => {
    setDemoConfigState(DEFAULT_DEMO);
    saveToStorage(DEMO_KEY, DEFAULT_DEMO);
  }, []);

  // Mode display info
  const modeInfo = {
    paper: { label: 'Paper Trading', color: '#FFC107', icon: 'ri-test-tube-line' },
    demo: { label: 'Demo Trading', color: '#6366F1', icon: 'ri-computer-line' },
    live: { label: 'Live Trading', color: '#00E676', icon: 'ri-rocket-2-line' },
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
        demoConfig,
        setDemoConfig,
        resetDemoConfig,
        modeLabel: modeInfo.label,
        modeColor: modeInfo.color,
        modeIcon: modeInfo.icon,
      }}
    >
      {children}
    </TradingModeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTradingMode() {
  const ctx = useContext(TradingModeContext);
  if (!ctx) throw new Error('useTradingMode must be used within TradingModeProvider');
  return ctx;
}