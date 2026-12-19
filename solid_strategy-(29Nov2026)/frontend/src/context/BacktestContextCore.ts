import { createContext, useContext } from 'react';
import type { CoinBacktestResult } from '@/lib/rscEngine';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

export type BacktestLane = 'futures' | 'spot';

export interface CoinResultEntry {
  symbol: string;
  result: CoinBacktestResult;
  completedAt: number;
  index: number;
}

export interface CoinErrorEntry {
  symbol: string;
  error: string;
}

export interface CombinedPortfolio {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  longTrades: number;
  shortTrades: number;
  winRate: number;
  profitFactor: number;
  grossPnlUsd: number;
  totalFeesUsd: number;
  netPnlUsd: number;
  largestWinUsd: number;
  largestLossUsd: number;
  maxDrawdownPct: number;
  accountSize: number;
  roiPct: number;
  streak: number;
  profitableMonths: number;
  totalMonths: number;
  sharpeRatio: number;
  pairsTraded: number;
}

export interface BacktestLaneState {
  running: boolean;
  progress: number; // 0–100
  completedCount: number;
  totalCount: number;
  currentPair: string;
  elapsedMs: number;
  results: CoinResultEntry[];
  combined: CombinedPortfolio | null;
  errors: CoinErrorEntry[];
  jobId: string | null;
}

export interface BacktestFormState {
  exchange: string;
  strategyKey: 'liquidity_sweep_reversal' | 'mean_reversion' | 'combo';
  marketType: 'futures' | 'spot';
  preset: string;
  symbols: string[];
  timeframe: string;
  accountSize: number;
  riskPct: number;
  rewardRatio: number;
  makerFee: number;
  takerFee: number;
  leverage: number;
  compoundingEnabled: boolean;
  compoundingReinvestPct: number;
  direction: 'both' | 'long' | 'short';
  maxTradesPerDay: number;
  maxConcurrent: number;
  startDate: string;
  endDate: string;
}

export interface BacktestContextType {
  // Futures lane
  state: BacktestLaneState;
  // Spot lane
  spotState: BacktestLaneState;
  // Form state (shared)
  formState: BacktestFormState;
  setFormState: (fs: Partial<BacktestFormState>) => void;
  // Actions
  startMultiStream: (symbols: string[], config: BacktestFormState, lane?: BacktestLane) => Promise<void>;
  abort: (lane?: BacktestLane) => void;
  reset: (lane?: BacktestLane) => void;
}

// ─────────────────────────────────────────────────────────────
// CONTEXT & HOOKS
// ─────────────────────────────────────────────────────────────

export const BacktestContext = createContext<BacktestContextType | null>(null);

export function useBacktest(): BacktestContextType {
  const ctx = useContext(BacktestContext);
  if (!ctx) throw new Error('useBacktest must be used inside BacktestProvider');
  return ctx;
}

export function useBacktestOptional(): BacktestContextType | null {
  return useContext(BacktestContext);
}
