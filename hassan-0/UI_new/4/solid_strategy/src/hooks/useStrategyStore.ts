import { useState, useEffect, useCallback } from 'react';

export interface StrategyReview {
  id: string;
  strategyId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface SavedStrategy {
  id: string;
  name: string;
  createdAt: string;
  nodes: { id: string; type: string; name: string; icon: string; params: Record<string, any> }[];
  connections: { id: string; fromNodeId: string; toNodeId: string }[];
  backtestResults?: {
    totalReturn: string;
    winRate: string;
    sharpeRatio: string;
    maxDrawdown: string;
    totalTrades: number;
    profitFactor: string;
    equityCurve: { month: string; value: number }[];
    monthlyReturns?: { month: string; return: number }[];
    trades: {
      no: number;
      date: string;
      side: string;
      entry: string;
      exit: string;
      pnl: string;
      pnlPct: string;
      duration: string;
      reason: string;
      positive: boolean;
    }[];
  };
  published?: boolean;
  marketplacePrice?: string;
  reviews?: StrategyReview[];
}

const STORAGE_KEY = 'tradex_saved_strategies';

function loadFromStorage(): SavedStrategy[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage(strategies: SavedStrategy[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(strategies));
  } catch {
    // ignore quota errors
  }
}

let globalStrategies: SavedStrategy[] = loadFromStorage();
const listeners: Set<() => void> = new Set();

function notifyListeners() {
  saveToStorage(globalStrategies);
  listeners.forEach((fn) => fn());
}

export function useStrategyStore() {
  const [strategies, setStrategies] = useState<SavedStrategy[]>(globalStrategies);

  useEffect(() => {
    const listener = () => setStrategies([...globalStrategies]);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const addStrategy = useCallback((strategy: Omit<SavedStrategy, 'id' | 'createdAt'>) => {
    const newStrategy: SavedStrategy = {
      ...strategy,
      id: Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
    };
    globalStrategies = [...globalStrategies, newStrategy];
    notifyListeners();
    return newStrategy;
  }, []);

  const updateStrategy = useCallback((id: string, updates: Partial<SavedStrategy>) => {
    globalStrategies = globalStrategies.map((s) => (s.id === id ? { ...s, ...updates } : s));
    notifyListeners();
  }, []);

  const deleteStrategy = useCallback((id: string) => {
    globalStrategies = globalStrategies.filter((s) => s.id !== id);
    notifyListeners();
  }, []);

  const publishStrategy = useCallback((id: string, price: string) => {
    globalStrategies = globalStrategies.map((s) =>
      s.id === id ? { ...s, published: true, marketplacePrice: price } : s
    );
    notifyListeners();
  }, []);

  const unpublishStrategy = useCallback((id: string) => {
    globalStrategies = globalStrategies.map((s) =>
      s.id === id ? { ...s, published: false } : s
    );
    notifyListeners();
  }, []);

  const addReview = useCallback((strategyId: string, review: Omit<StrategyReview, 'id' | 'createdAt' | 'strategyId'>) => {
    const newReview: StrategyReview = {
      ...review,
      id: Math.random().toString(36).substring(2, 9),
      strategyId,
      createdAt: new Date().toISOString(),
    };
    globalStrategies = globalStrategies.map((s) =>
      s.id === strategyId ? { ...s, reviews: [...(s.reviews || []), newReview] } : s
    );
    notifyListeners();
    return newReview;
  }, []);

  const getAverageRating = useCallback((strategyId: string): number => {
    const s = globalStrategies.find((st) => st.id === strategyId);
    if (!s?.reviews || s.reviews.length === 0) return 0;
    const sum = s.reviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((sum / s.reviews.length) * 10) / 10;
  }, []);

  return {
    strategies,
    addStrategy,
    updateStrategy,
    deleteStrategy,
    publishStrategy,
    unpublishStrategy,
    addReview,
    getAverageRating,
  };
}

// For accessing the current backtest strategy from URL or sessionStorage
let pendingBacktestId: string | null = null;

export function setPendingBacktest(id: string | null) {
  pendingBacktestId = id;
  if (id !== null) {
    sessionStorage.setItem('tradex_pending_backtest', id);
  } else {
    sessionStorage.removeItem('tradex_pending_backtest');
  }
}

export function getPendingBacktest(): string | null {
  if (pendingBacktestId) return pendingBacktestId;
  return sessionStorage.getItem('tradex_pending_backtest') || null;
}

// Pending bot creation from Visual Builder
let pendingBotCreateId: string | null = null;

export function setPendingBotCreate(id: string | null) {
  pendingBotCreateId = id;
  if (id !== null) {
    sessionStorage.setItem('tradex_pending_bot_create', id);
  } else {
    sessionStorage.removeItem('tradex_pending_bot_create');
  }
}

export function getPendingBotCreate(): string | null {
  if (pendingBotCreateId) return pendingBotCreateId;
  return sessionStorage.getItem('tradex_pending_bot_create') || null;
}

// ─────────────────────────────────────────────────────────────
// Rich pending-bot config — robust bot deployment that does NOT
// depend on the strategy existing in the store. Works for Visual
// Builder deploys, Paper→Live promotions, and Marketplace copies.
// ─────────────────────────────────────────────────────────────
export interface PendingBotConfig {
  strategyName: string;
  botName: string;
  pair: string;
  exchange: string;
  capital: string;
  source: 'visual-builder' | 'paper' | 'marketplace';
  strategyId?: string;
}

const PENDING_BOT_CONFIG_KEY = 'tradex_pending_bot_config';
let pendingBotConfig: PendingBotConfig | null = null;

export function setPendingBotConfig(config: PendingBotConfig | null) {
  pendingBotConfig = config;
  try {
    if (config !== null) {
      sessionStorage.setItem(PENDING_BOT_CONFIG_KEY, JSON.stringify(config));
    } else {
      sessionStorage.removeItem(PENDING_BOT_CONFIG_KEY);
    }
  } catch {
    // ignore
  }
}

export function getPendingBotConfig(): PendingBotConfig | null {
  if (pendingBotConfig) return pendingBotConfig;
  try {
    const raw = sessionStorage.getItem(PENDING_BOT_CONFIG_KEY);
    return raw ? (JSON.parse(raw) as PendingBotConfig) : null;
  } catch {
    return null;
  }
}