'use client';

/**
 * BacktestContext — Global streaming backtest state (futures + spot lanes)
 *
 * - Futures (/backtest) and Spot (/backtest-long) run independently
 * - Both keep running when you navigate away
 * - localStorage backup per lane
 */

import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useCallback,
  startTransition,
  ReactNode,
} from 'react';
import { useAuthOptional } from '@/context/AuthContext';
import { settingsApi, getApiBaseUrl } from '@/lib/api';
import { computeBacktestStreak, computeProfitableMonthsCount } from '@/lib/backtestMetrics';

// ── Debounce helper to avoid blocking localStorage on every stream update ──────
function debounce<T extends unknown[]>(fn: (...args: T) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = (...args: T) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { fn(...args); timer = null; }, ms);
  };
  debounced.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  return debounced;
}

export type CoinResult = {
  symbol: string;
  result: Record<string, unknown>;
  completedAt: number;
  index: number;
};

export type CoinError = {
  symbol: string;
  error: string;
};

export type BacktestStatus = 'idle' | 'pending' | 'running' | 'done' | 'aborted';
export type BacktestLane = 'futures' | 'spot';

export type BacktestState = {
  status: BacktestStatus;
  symbols: string[];
  results: CoinResult[];
  errors: CoinError[];
  combined: Record<string, unknown> | null;
  startTime: number | null;
  config: Record<string, unknown> | null;
  completedCount: number;
  totalCount: number;
  jobId: string | null;
};

type BacktestContextType = {
  /** Futures backtest state (default /backtest) */
  state: BacktestState;
  /** Spot backtest state (/backtest-long) */
  spotState: BacktestState;
  startMultiStream: (config: Record<string, unknown>, lane?: BacktestLane, jobId?: string) => Promise<void>;
  startSingle: (config: Record<string, unknown>, lane?: BacktestLane) => Promise<void>;
  abort: (lane?: BacktestLane) => void;
  reset: (lane?: BacktestLane) => void;
  syncActiveJobs: (lane?: BacktestLane) => Promise<void>;
  loadFullResults: (lane?: BacktestLane) => Promise<void>;
};

const INIT: BacktestState = {
  status: 'idle',
  symbols: [],
  results: [],
  errors: [],
  combined: null,
  startTime: null,
  config: null,
  completedCount: 0,
  totalCount: 0,
  jobId: null,
};

const BacktestContext = createContext<BacktestContextType | null>(null);

const API_BASE = getApiBaseUrl();

function saveToLS(lane: BacktestLane, s: BacktestState, userId?: string) {
  try {
    const key = userId ? `u_${userId}_bt_ctx_${lane}` : `bt_ctx_${lane}`;
    
    // Slim down results only for multi-coin backtests to prevent thread blocks and localStorage quota crashes
    const isMultiCoin = s.symbols.length > 1;

    const slimResults = s.results.map(r => {
      if (!isMultiCoin) return r;
      const copyResult = { ...r.result };
      delete copyResult.trades;
      delete copyResult.daily_breakdown;
      return {
        ...r,
        result: copyResult
      };
    });

    const slimCombined = s.combined ? { ...s.combined } : null;
    if (isMultiCoin && slimCombined) {
      delete (slimCombined as any).trades;
      // Do NOT delete daily_breakdown for combined results to keep charts populated
    }

    const slim = {
      status: s.status,
      symbols: s.symbols,
      completedCount: committedCompletedCount(slimResults, s.errors),
      totalCount: s.totalCount,
      startTime: s.startTime,
      config: s.config,
      errors: s.errors,
      combined: slimCombined,
      results: slimResults,
      jobId: s.jobId,
    };
    localStorage.setItem(key, JSON.stringify(slim));
  } catch { /* quota */ }
}

function sanitizeState(s: Partial<BacktestState> | null): Partial<BacktestState> | null {
  if (!s || typeof s !== 'object') return null;
  const results = Array.isArray(s.results) ? s.results.filter((x): x is CoinResult => !!x && typeof x === 'object' && typeof x.symbol === 'string') : [];
  const errors = Array.isArray(s.errors) ? s.errors.filter((x): x is CoinError => !!x && typeof x === 'object' && typeof x.symbol === 'string') : [];
  return {
    ...s,
    symbols: Array.isArray(s.symbols) ? s.symbols.filter((x): x is string => typeof x === 'string') : [],
    results,
    errors,
    completedCount: committedCompletedCount(results, errors),
  };
}

function hasDetailedPayload(s: Partial<BacktestState> | null): boolean {
  if (!s || typeof s !== 'object') return false;
  const results = Array.isArray(s.results) ? s.results : [];
  const hasResultTrades = results.some((item: any) =>
    Array.isArray(item?.result?.trades) && item.result.trades.length > 0
  );
  const hasResultDaily = results.some((item: any) =>
    Array.isArray(item?.result?.daily_breakdown) && item.result.daily_breakdown.length > 0
  );
  const hasCombinedTrades =
    Array.isArray((s.combined as any)?.trades) && ((s.combined as any).trades.length > 0);
  const hasCombinedDaily =
    Array.isArray((s.combined as any)?.daily_breakdown) && ((s.combined as any).daily_breakdown.length > 0);
  return hasResultTrades || hasResultDaily || hasCombinedTrades || hasCombinedDaily;
}

function shouldRestoreFromDB(prev: BacktestState, clean: Partial<BacktestState>): boolean {
  if (prev.status === 'running' || prev.status === 'pending') return false;

  const dbResults = (clean.results as CoinResult[] || []);
  const dbCount = dbResults.length;
  const curCount = prev.results.length;

  if (dbCount > curCount) return true;
  if (prev.status === 'idle' && dbCount > 0) return true;

  // localStorage intentionally strips trades/daily_breakdown for multi-coin runs.
  // If DB has the same coin count but richer detail, refresh the state so detail modals stay complete.
  if (dbCount === curCount && hasDetailedPayload(clean) && !hasDetailedPayload(prev)) {
    return true;
  }

  return false;
}

function loadFromLS(lane: BacktestLane, userId?: string): Partial<BacktestState> | null {
  try {
    const key = userId ? `u_${userId}_bt_ctx_${lane}` : `bt_ctx_${lane}`;
    let raw = localStorage.getItem(key);
    if (!raw && lane === 'futures' && !userId) {
      raw = localStorage.getItem('bt_ctx_state');
      if (raw) {
        try { localStorage.setItem(key, raw); localStorage.removeItem('bt_ctx_state'); } catch { /* ok */ }
      }
    }
    if (!raw) return null;
    const s = JSON.parse(raw) as BacktestState;
    if (s.status === 'running') s.status = 'done';
    return sanitizeState(s);
  } catch {
    return null;
  }
}

function calcLiveCombined(results: CoinResult[], config?: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!results.length) return null;
  const all = results.map((r) => r.result as Record<string, any>);

  const totalTrades = all.reduce((s, r) => s + (r.total_trades || 0), 0);
  const winTrades   = all.reduce((s, r) => s + (r.winning_trades || 0), 0);
  const lossTrades  = all.reduce((s, r) => s + (r.losing_trades || 0), 0);
  const netPnl      = all.reduce((s, r) => s + (r.net_pnl_usd || 0), 0);
  const grossPnl    = all.reduce((s, r) => s + (r.gross_pnl_usd || 0), 0);
  const fees        = all.reduce((s, r) => s + (r.total_fees_usd || 0), 0);
  const winRate     = totalTrades > 0 ? (winTrades / totalTrades) * 100 : 0;

  const grossProfit = all.reduce((s, r) => s + (r.gross_profit_usd ?? (r.gross_pnl_usd > 0 ? r.gross_pnl_usd : 0)), 0);
  const grossLoss   = all.reduce((s, r) => s + (r.gross_loss_usd ?? (r.gross_pnl_usd < 0 ? Math.abs(r.gross_pnl_usd) : 0)), 0);
  const pFactor     = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 999 : 0;
  const maxDD       = Math.max(...all.map(r => r.max_drawdown_usd || 0));

  const longTrades  = all.reduce((s, r) => s + (r.long_trades || 0), 0);
  const shortTrades = all.reduce((s, r) => s + (r.short_trades || 0), 0);
  const totalRrWin  = all.reduce((s, r) => s + (r.total_rr_win || 0), 0);
  const totalRrLoss = all.reduce((s, r) => s + (r.total_rr_loss || 0), 0);
  const netPnlRr    = all.reduce((s, r) => s + (r.net_pnl_rr || 0), 0);
  const largestWinUsd = all.length > 0 ? Math.max(...all.map(r => r.largest_win_usd || 0)) : 0;
  const largestLossUsd = all.length > 0 ? Math.min(...all.map(r => r.largest_loss_usd || 0)) : 0;

  const mode = config?.allocation_mode as string || 'per_coin';
  const isShared = mode === 'shared' || mode === 'combined';

  const accountSizeVal = (() => {
    if (!config) return 1000;
    const baseSize = parseFloat(config.account_size as string) || 0;
    if (isShared) {
      return baseSize;
    }
    return baseSize * results.length;
  })();

  const allocatedSizeVal = (() => {
    if (!config) return 1000;
    const baseAllocated = parseFloat(config.allocated_size as string);
    if (!Number.isNaN(baseAllocated) && baseAllocated > 0) {
      return baseAllocated;
    }
    return parseFloat(config.account_size as string) || 0;
  })();

  const totalAccountCapital = accountSizeVal;
  const allowedTradingCapital = isShared ? allocatedSizeVal : allocatedSizeVal * results.length;
  const reserveCapital = Math.max(0, totalAccountCapital - allowedTradingCapital);
  
  const riskPct = config?.risk_pct ? parseFloat(config.risk_pct as string) || 1.0 : 1.0;
  const riskAmountPerTrade = allocatedSizeVal * (riskPct / 100);

  const roiOnAllowedCapital = allowedTradingCapital > 0 ? (netPnl / allowedTradingCapital) * 100 : 0;
  const roiOnTotalCapital = totalAccountCapital > 0 ? (netPnl / totalAccountCapital) * 100 : 0;

  // Aggregate all trades from individual coins
  const trades = results.flatMap(item => {
    const r = item.result as Record<string, any>;
    const coinTrades = r.trades || [];
    return coinTrades.map((t: any) => ({ ...t, symbol: t.symbol || item.symbol || r.symbol }));
  });

  // Aggregate daily breakdown
  const dailyMap: Record<string, { pnl_usd: number; trades: number; wins: number; losses: number }> = {};
  const hasTrades = results.some(item => {
    const r = item.result as Record<string, any>;
    return r.trades && r.trades.length > 0;
  });

  if (hasTrades) {
    trades.forEach((t: any) => {
      const dateStr = t.exit_date || t.exitDate || t.closed_at || t.entry_date || t.entryDate || t.opened_at || '';
      if (!dateStr) return;
      const dateOnly = dateStr.substring(0, 10);
      if (!dailyMap[dateOnly]) {
        dailyMap[dateOnly] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
      }
      const pnl = t.net_pnl_usd ?? t.pnl ?? t.net_pnl ?? 0;
      dailyMap[dateOnly].pnl_usd += pnl;
      dailyMap[dateOnly].trades += 1;
      if (t.status === 'WIN') {
        dailyMap[dateOnly].wins += 1;
      } else if (t.status === 'LOSS') {
        dailyMap[dateOnly].losses += 1;
      }
    });
  } else {
    results.forEach(item => {
      const r = item.result as Record<string, any>;
      const db = r.daily_breakdown || [];
      db.forEach((day: any) => {
        if (day && day.date) {
          const dateOnly = day.date.substring(0, 10);
          if (!dailyMap[dateOnly]) {
            dailyMap[dateOnly] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
          }
          dailyMap[dateOnly].pnl_usd += (day.pnl_usd ?? day.pnl ?? 0);
          dailyMap[dateOnly].trades += (day.trades ?? 0);
          dailyMap[dateOnly].wins += (day.wins ?? 0);
          dailyMap[dateOnly].losses += (day.losses ?? 0);
        }
      });
    });
  }

  const daily_breakdown = Object.keys(dailyMap).sort().map(date => ({
    date,
    ...dailyMap[date],
    pnl_usd: Math.round(dailyMap[date].pnl_usd * 100) / 100
  }));

  // Sharpe and Sortino Ratios
  const dailyPnls = daily_breakdown.map(d => d.pnl_usd);
  const dailyReturns = totalAccountCapital > 0 ? dailyPnls.map(pnl => pnl / totalAccountCapital) : [];
  let sharpeRatio = 0;
  let sortinoRatio = 0;
  
  if (dailyReturns.length >= 2) {
    const avgRet = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
    const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgRet, 2), 0) / (dailyReturns.length - 1);
    const stdRet = Math.sqrt(variance);
    
    if (stdRet > 0) {
      sharpeRatio = (avgRet / stdRet) * Math.sqrt(365);
    }
    
    const negReturns = dailyReturns.filter(r => r < 0);
    if (negReturns.length >= 1) {
      const downsideVariance = negReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negReturns.length;
      const downsideStd = Math.sqrt(downsideVariance);
      if (downsideStd > 0) {
        sortinoRatio = (avgRet / downsideStd) * Math.sqrt(365);
      }
    }
  }

  // Calculate max drawdown percentage of the combined balance series
  let maxDDPct = 0;
  let peakBal = accountSizeVal;
  let runningBal = accountSizeVal;
  Object.keys(dailyMap).sort().forEach(date => {
    const dayData = dailyMap[date];
    runningBal += dayData.pnl_usd;
    if (runningBal > peakBal) {
      peakBal = runningBal;
    }
    const ddPct = peakBal > 0 ? ((peakBal - runningBal) / peakBal) * 100 : 0;
    if (ddPct > maxDDPct) {
      maxDDPct = ddPct;
    }
  });

  const maxDDPctFallback = Math.max(0, ...all.map(r => r.max_drawdown_pct ?? r.maxDrawdownPct ?? 0));
  const finalMaxDDPct = maxDDPct > 0 ? maxDDPct : maxDDPctFallback;

  return {
    symbol: `COMBINED (${results.length} coins)`,
    total_trades: totalTrades,
    winning_trades: winTrades,
    losing_trades: lossTrades,
    long_trades: longTrades,
    short_trades: shortTrades,
    net_pnl_usd: Math.round(netPnl * 100) / 100,
    gross_pnl_usd: Math.round(grossPnl * 100) / 100,
    total_fees_usd: Math.round(fees * 10000) / 10000,
    win_rate: Math.round(winRate * 100) / 100,
    profit_factor: Math.round(pFactor * 1000) / 1000,
    max_drawdown_usd: Math.round(maxDD * 100) / 100,
    max_drawdown_pct: Math.round(finalMaxDDPct * 100) / 100,
    coins: results.length,
    timeframe: all[0]?.timeframe,
    direction: all[0]?.direction,
    date_from: all[0]?.date_from,
    date_to: all[all.length - 1]?.date_to ?? all[0]?.date_to,
    account_size: accountSizeVal,
    trades,
    daily_breakdown,

    total_account_capital: totalAccountCapital,
    allowed_trading_capital: allowedTradingCapital,
    reserve_capital: reserveCapital,
    risk_amount_per_trade: Math.round(riskAmountPerTrade * 100) / 100,
    roi_on_allowed_capital: Math.round(roiOnAllowedCapital * 100) / 100,
    roi_on_total_capital: Math.round(roiOnTotalCapital * 100) / 100,
    total_rr_win: Math.round(totalRrWin * 100) / 100,
    total_rr_loss: Math.round(totalRrLoss * 100) / 100,
    net_pnl_rr: Math.round(netPnlRr * 100) / 100,
    largest_win_usd: Math.round(largestWinUsd * 100) / 100,
    largest_loss_usd: Math.round(largestLossUsd * 100) / 100,
    avg_win_usd: Math.round((winTrades > 0 ? grossProfit / winTrades : 0) * 100) / 100,
    avg_loss_usd: Math.round((lossTrades > 0 ? -grossLoss / lossTrades : 0) * 100) / 100,
    sharpe_ratio: Math.round(sharpeRatio * 10000) / 10000,
    sortino_ratio: Math.round(sortinoRatio * 10000) / 10000,
  };
}

function committedCompletedCount(results: CoinResult[], errors: CoinError[]): number {
  const resultSymbols = new Set(results.map((r) => r.symbol));
  const errorSymbols = new Set(errors.map((e) => e.symbol).filter((symbol) => symbol && symbol !== 'STREAM' && symbol !== 'STREAM_ERROR' && symbol !== 'COMBINED'));
  errorSymbols.forEach((symbol) => resultSymbols.add(symbol));
  return resultSymbols.size;
}

function validateAggregateSnapshot(results: CoinResult[], aggregate: Record<string, unknown> | null): boolean {
  if (!aggregate) return true;
  const expectedTrades = results.reduce((sum, item) => sum + Number((item.result as any)?.total_trades || 0), 0);
  const expectedWins = results.reduce((sum, item) => sum + Number((item.result as any)?.winning_trades || 0), 0);
  const expectedLosses = results.reduce((sum, item) => sum + Number((item.result as any)?.losing_trades || 0), 0);
  
  const compoundingEnabled = !!(aggregate.config as any)?.compounding_enabled;
  const isCombinedLossLimit = (aggregate.config as any)?.loss_limit_type === 'combined' && (aggregate.config as any)?.loss_limit_pct !== undefined;

  if (compoundingEnabled || isCombinedLossLimit) {
    return (
      Number(aggregate.total_trades || 0) === expectedTrades &&
      Number(aggregate.winning_trades || 0) === expectedWins &&
      Number(aggregate.losing_trades || 0) === expectedLosses
    );
  }

  const expectedPnl = results.reduce((sum, item) => sum + Number((item.result as any)?.net_pnl_usd || 0), 0);
  return (
    Number(aggregate.total_trades || 0) === expectedTrades &&
    Number(aggregate.winning_trades || 0) === expectedWins &&
    Number(aggregate.losing_trades || 0) === expectedLosses &&
    Math.abs(Number(aggregate.net_pnl_usd || 0) - expectedPnl) <= 0.01
  );
}

function stripHeavyBacktestPayload(result: Record<string, unknown>): Record<string, unknown> {
  if (!result || typeof result !== 'object') return result;
  const slim = { ...result };
  delete (slim as any).trades;
  return slim;
}

export function BacktestProvider({ children }: { children: ReactNode }) {
  const [futuresState, setFuturesState] = useState<BacktestState>(INIT);
  const [spotState, setSpotState] = useState<BacktestState>(INIT);

  const futuresStateRef = useRef(futuresState);
  const spotStateRef = useRef(spotState);
  useEffect(() => {
    futuresStateRef.current = futuresState;
  }, [futuresState]);
  useEffect(() => {
    spotStateRef.current = spotState;
  }, [spotState]);

  const abortRefs = useRef<Record<BacktestLane, AbortController | null>>({
    futures: null,
    spot: null,
  });

  const initialSyncedRef = useRef<Record<BacktestLane, boolean>>({ futures: false, spot: false });
  const loadFullResultsRef = useRef<(lane?: BacktestLane) => Promise<void>>(async () => {});

  const auth = useAuthOptional();
  const userId = auth?.impersonatedUser?.id
    ? String(auth.impersonatedUser.id)
    : (auth?.user?.id ? String(auth.user.id) : '');

  const debouncedSaveFutures = useRef(debounce((s: BacktestState, uid?: string) => saveToLS('futures', s, uid), 1500));
  const debouncedSaveSpot    = useRef(debounce((s: BacktestState, uid?: string) => saveToLS('spot', s, uid), 1500));

  const slimForPersistence = (s: BacktestState): BacktestState => {
    const isMultiCoin = s.symbols.length > 1;
    if (!isMultiCoin) return s;
    return {
      ...s,
      combined: s.combined ? stripHeavyBacktestPayload(s.combined) : null,
      results: s.results.map((r) => ({
        ...r,
        result: stripHeavyBacktestPayload(r.result),
      })),
    };
  };

  const saveToDB = async (lane: BacktestLane, s: BacktestState) => {
    try {
      const persistedState = slimForPersistence(s);
      const fullPayload = {
        status: persistedState.status,
        symbols: persistedState.symbols,
        completedCount: committedCompletedCount(persistedState.results, persistedState.errors),
        totalCount: persistedState.totalCount,
        startTime: persistedState.startTime,
        config: persistedState.config,
        errors: persistedState.errors,
        combined: persistedState.combined,
        results: persistedState.results,
        jobId: persistedState.jobId,
      };
      await settingsApi.saveBacktest(lane, { results: fullPayload });
    } catch (err) {
      console.warn(`Failed to save backtest results to DB for ${lane}:`, err);
    }
  };

  const debouncedSaveDBFutures = useRef(debounce((s: BacktestState) => saveToDB('futures', s), 8000));
  const debouncedSaveDBSpot    = useRef(debounce((s: BacktestState) => saveToDB('spot', s), 8000));

  const setLaneState = useCallback((lane: BacktestLane) => {
    return (updater: BacktestState | ((s: BacktestState) => BacktestState)) => {
      const setter = lane === 'futures' ? setFuturesState : setSpotState;
      const debouncedSave = lane === 'futures' ? debouncedSaveFutures.current : debouncedSaveSpot.current;
      const debouncedSaveDB = lane === 'futures' ? debouncedSaveDBFutures.current : debouncedSaveDBSpot.current;
      setter((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const sanitized = (sanitizeState(next) ?? INIT) as BacktestState;
        // Debounced — won't block the UI thread on every streaming coin result
        debouncedSave(sanitized, userId);
        if (sanitized.status === 'done' || sanitized.status === 'aborted' || sanitized.status === 'idle') {
          debouncedSaveDB(sanitized);
        }
        return sanitized;
      });
    };
  }, [userId]);

  const abort = useCallback((lane: BacktestLane = 'futures') => {
    abortRefs.current[lane]?.abort();
    // Ping backend to reset the backtest semaphore/state
    fetch(`${API_BASE}/api/v1/backtest/reset?lane=${encodeURIComponent(lane)}`, {
      method: 'POST',
      headers: {
        'X-Profile-Id': userId ? `u_${userId}` : 'default',
        ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
        ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
      }
    }).catch(() => {});
    
    // Cancel debounced saves
    if (lane === 'futures') {
      debouncedSaveDBFutures.current.cancel();
      debouncedSaveFutures.current.cancel();
    } else {
      debouncedSaveDBSpot.current.cancel();
      debouncedSaveSpot.current.cancel();
    }

    const setP = setLaneState(lane);
    let abortedState: BacktestState | null = null;
    setP((s) => {
      abortedState = { ...s, status: 'aborted' };
      return abortedState;
    });

    if (abortedState) {
      saveToDB(lane, abortedState);
    }
  }, [setLaneState, auth?.accessToken, auth?.impersonatedUser]);

  const reset = useCallback((lane: BacktestLane = 'futures') => {
    abortRefs.current[lane]?.abort();
    abortRefs.current[lane] = null;
    // Ping backend to reset the backtest semaphore/state
    fetch(`${API_BASE}/api/v1/backtest/reset?lane=${encodeURIComponent(lane)}`, {
      method: 'POST',
      headers: {
        'X-Profile-Id': userId ? `u_${userId}` : 'default',
        ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
        ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
      }
    }).catch(() => {});
    try {
      const key = userId ? `u_${userId}_bt_ctx_${lane}` : `bt_ctx_${lane}`;
      localStorage.removeItem(key);
    } catch { /* ok */ }
    
    // Cancel debounced saves
    if (lane === 'futures') {
      debouncedSaveDBFutures.current.cancel();
      debouncedSaveFutures.current.cancel();
    } else {
      debouncedSaveDBSpot.current.cancel();
      debouncedSaveSpot.current.cancel();
    }

    const setP = setLaneState(lane);
    setP(INIT);

    // Save INIT state immediately to DB
    saveToDB(lane, INIT);
  }, [setLaneState, userId, auth?.accessToken, auth?.impersonatedUser]);

  const startSingle = useCallback(async (
    config: Record<string, unknown>,
    lane: BacktestLane = 'futures',
  ) => {
    abortRefs.current[lane]?.abort();
    const controller = new AbortController();
    abortRefs.current[lane] = controller;
    const setP = setLaneState(lane);

    const symbol = (config.symbol as string) || 'UNKNOWN';
    setP({
      ...INIT,
      status: 'running',
      symbols: [symbol],
      totalCount: 1,
      startTime: Date.now(),
      config,
    });

    try {
      const res = await fetch(`${API_BASE}/api/v1/backtest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Profile-Id': userId ? `u_${userId}` : 'default',
          ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
          ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
        },
        body: JSON.stringify(config),
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as Record<string, string>;
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const resultCopy = { ...data };
      resultCopy.streak = computeBacktestStreak(resultCopy);
      resultCopy.profitableMonthsCount = computeProfitableMonthsCount(resultCopy);
      const coinResult: CoinResult = { symbol, result: resultCopy, completedAt: Date.now(), index: 0 };
      setP((s) => ({
        ...s,
        status: 'done',
        results: [coinResult],
        completedCount: 1,
        combined: resultCopy,
      }));
    } catch (e: unknown) {
      if ((e as Error).name === 'AbortError') return;
      setP((s) => ({
        ...s,
        status: 'done',
        errors: [{ symbol, error: (e as Error).message }],
        completedCount: 1,
      }));
    } finally {
      if (abortRefs.current[lane] === controller) abortRefs.current[lane] = null;
    }
  }, [setLaneState, userId, auth?.accessToken, auth?.impersonatedUser]);

  const startMultiStream = useCallback(async (
    config: Record<string, unknown>,
    lane: BacktestLane = 'futures',
    jobId?: string,
    isResume = false,
  ) => {
    abortRefs.current[lane]?.abort();
    const controller = new AbortController();
    abortRefs.current[lane] = controller;
    const setP = setLaneState(lane);

    const symbols = (config.symbols as string[]) || [];

    if (jobId) {
      // Re-attaching to existing job: keep current results visible, just update status/meta
      setP((s) => ({
        ...s,
        status: 'pending',
        symbols: symbols.length > 0 ? symbols : s.symbols,
        totalCount: symbols.length > 0 ? symbols.length : s.totalCount,
        config,
        jobId,
      }));
    } else if (isResume) {
      // Resuming partial run: preserve current state results, just update config and status
      setP((s) => ({
        ...s,
        status: 'pending',
        config: {
          ...s.config,
          ...config,
          symbols: (s.config?.symbols as string[]) || symbols, // keep original symbols list
        },
        jobId: null,
      }));
    } else {
      // Fresh new run: full reset
      setP({
        ...INIT,
        status: 'pending',
        symbols,
        totalCount: symbols.length,
        startTime: Date.now(),
        config,
        jobId: null,
      });
    }

    try {
      let url = `${API_BASE}/api/v1/backtest/multi/stream`;
      if (jobId) {
        url += `?job_id=${encodeURIComponent(jobId)}`;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Profile-Id': userId ? `u_${userId}` : 'default',
          ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
          ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
        },
        body: JSON.stringify(config),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({})) as Record<string, string>;
        throw new Error(err.detail || `HTTP ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completedIndex = 0;

      // Real-time batch buffering to prevent saturating React render queues & freezing UI threads
      const resultsBuffer = new Map<string, CoinResult>();
      const errorsBuffer: CoinError[] = [];
      let aggregateBuffer: Record<string, unknown> | null = null;
      let flushTimer: ReturnType<typeof setTimeout> | null = null;

      const flush = (isDone = false) => {
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        if (resultsBuffer.size === 0 && errorsBuffer.length === 0 && !isDone) {
          return;
        }

        const resArray = Array.from(resultsBuffer.values());
        const errsArray = [...errorsBuffer];
        const committedAggregate = aggregateBuffer ? { ...aggregateBuffer } : null;
        resultsBuffer.clear();
        errorsBuffer.splice(0);
        aggregateBuffer = null;

        startTransition(() => setP((s) => {
          const newResults = [...s.results];
          resArray.forEach((coinResult) => {
            const idx = newResults.findIndex((r) => r.symbol === coinResult.symbol);
            if (idx >= 0) {
              newResults[idx] = { ...coinResult, index: newResults[idx].index };
            } else {
              newResults.push(coinResult);
            }
          });

          // Deduplicate errors by symbol (replay protection)
          const existingErrorSymbols = new Set(s.errors.map((e) => e.symbol));
          const newErrEntries = errsArray.filter((e) => !existingErrorSymbols.has(e.symbol));
          const newErrors = [...s.errors, ...newErrEntries];
          const completed = committedCompletedCount(newResults, newErrors);
          const nextCombined = committedAggregate || calcLiveCombined(newResults, s.config);

          if (!validateAggregateSnapshot(newResults, nextCombined)) {
            console.error('[BacktestContext] Rejected invalid live aggregate snapshot', {
              completed,
              aggregate: nextCombined,
              results: newResults.map((r) => r.symbol),
            });
            return {
              ...s,
              errors: [
                ...s.errors,
                { symbol: 'STREAM_ERROR', error: 'Invalid aggregate totals rejected; result snapshot was not committed.' },
              ],
            };
          }
          
          return {
            ...s,
            results: newResults,
            errors: newErrors,
            completedCount: completed,
            combined: isDone ? (s.combined || nextCombined) : nextCombined,
            status: isDone ? 'done' : (s.status === 'pending' || s.status === 'idle' ? 'running' : s.status),
          };
        }));
      };

      const scheduleFlush = (force = false) => {
        if (force || resultsBuffer.size >= 20 || errorsBuffer.length >= 20) {
          flush();
          return;
        }
        if (!flushTimer) {
          flushTimer = setTimeout(() => flush(), 50);
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';

          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith('data: ')) continue;
            try {
              const payload = JSON.parse(line.slice(6));

              if (payload.type === 'pair') {
                const resultCopy = { ...payload.result };
                resultCopy.streak = computeBacktestStreak(resultCopy);
                resultCopy.profitableMonthsCount = computeProfitableMonthsCount(resultCopy);
                
                const coinResult: CoinResult = {
                  symbol: payload.symbol,
                  result: resultCopy,
                  completedAt: Date.now(),
                  index: completedIndex++,
                };
                resultsBuffer.set(payload.symbol, coinResult);
                aggregateBuffer = payload.aggregate || aggregateBuffer;
                scheduleFlush();
              } else if (payload.type === 'error') {
                errorsBuffer.push({ symbol: payload.symbol, error: payload.error });
                scheduleFlush();
              } else if (payload.type === 'status_change') {
                flush();
                setP((s) => ({
                  ...s,
                  status: payload.status.toLowerCase() as BacktestStatus,
                  jobId: payload.job_id || s.jobId,
                }));
              } else if (payload.type === 'combined') {
                flush();
                setP((s) => {
                  const combinedPayload = payload.combined || null;
                  if (!validateAggregateSnapshot(s.results, combinedPayload)) {
                    console.error('[BacktestContext] Rejected invalid final aggregate snapshot', {
                      aggregate: combinedPayload,
                      results: s.results.map((r) => r.symbol),
                    });
                    return {
                      ...s,
                      errors: [
                        ...s.errors,
                        { symbol: 'COMBINED', error: 'Invalid final aggregate totals rejected.' },
                      ],
                    };
                  }
                  return { ...s, combined: combinedPayload };
                });
              } else if (payload.type === 'done') {
                flush(true);
                setP((s) => ({ ...s, status: 'done' }));
                // Automatically fetch and recalculate compounded results in the background
                setTimeout(() => {
                  loadFullResultsRef.current(lane);
                }, 500);
              }
            } catch { /* skip malformed */ }
          }
        }
      } finally {
        flush(true);
      }

      setP((s) => (s.status === 'running' || s.status === 'pending' ? { ...s, status: 'done' } : s));
    } catch (e: unknown) {
      if ((e as Error).name === 'AbortError') return;
      setP((s) => ({
        ...s,
        status: 'done',
        errors: [...s.errors, { symbol: 'STREAM', error: (e as Error).message }],
      }));
    } finally {
      if (abortRefs.current[lane] === controller) abortRefs.current[lane] = null;
    }
  }, [setLaneState, userId, auth?.accessToken, auth?.impersonatedUser]);

  const resumeLocalRun = useCallback(async (lane: BacktestLane = 'futures') => {
    const state = lane === 'spot' ? spotStateRef.current : futuresStateRef.current;
    if (!state.config) return;

    const completed = new Set([
      ...state.results.map((r) => r.symbol),
      ...state.errors.map((e) => e.symbol),
    ]);
    const originalSymbols = (state.config.symbols as string[]) || [];
    const remainingSymbols = originalSymbols.filter((s) => !completed.has(s));

    if (remainingSymbols.length === 0) return;

    const resumeConfig = {
      ...state.config,
      symbols: remainingSymbols,
    };

    console.log(`[BacktestContext] Starting resume for lane ${lane} with ${remainingSymbols.length} remaining symbols`);
    await startMultiStream(resumeConfig, lane, undefined, true);
  }, [startMultiStream]);

  // ── Deep Auto-Resume of active background backtest jobs from backend ──
  const syncActiveJobs = useCallback(async (lane?: BacktestLane) => {
    try {
      let url = `${API_BASE}/api/v1/backtest/active`;
      if (lane) {
        url += `?lane=${lane}`;
      }
      const res = await fetch(url, {
        headers: {
          'X-Profile-Id': userId ? `u_${userId}` : 'default',
          ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
          ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        const activeLane = lane || 'futures';
        const state = activeLane === 'spot' ? spotStateRef.current : futuresStateRef.current;

        if (data.active && data.job) {
          const jobLane = data.job.lane as BacktestLane;
          console.log(`[BacktestContext] Detected active running job on backend: ${data.job.id}`);
          startMultiStream(data.job.config, jobLane, data.job.id);
        } else if (state.results.length > 0 && state.results.length < state.totalCount && state.config) {
          console.log(`[BacktestContext] Resuming local partial run for ${activeLane}`);
          await resumeLocalRun(activeLane);
        } else if (data.aborted && data.job) {
          // ── Deploy/restart ne running backtest abort kar diya ──
          // Frontend ko clear message do taake user fresh start kare
          const jobLane = (data.job.lane as BacktestLane) || lane || 'futures';
          const abortMsg =
            data.job.error_message ||
            'Backtest was interrupted by a server restart or deploy. Please start a fresh run.';
          console.log(`[BacktestContext] Detected ABORTED job on backend (deploy/restart): ${data.job.id}`);
          const setP = setLaneState(jobLane);
          setP((s) => {
            // Sirf tab update karo jab UI running/pending tha (fresh run overwrite na ho)
            if (s.status !== 'running' && s.status !== 'pending') return s;
            return {
              ...s,
              status: 'aborted',
              errors: [
                ...s.errors,
                { symbol: 'DEPLOY_RESTART', error: abortMsg },
              ],
            };
          });
        }
      }
    } catch (err) {
      console.warn('[BacktestContext] Failed to sync active background jobs:', err);
    }
  }, [userId, auth?.accessToken, auth?.impersonatedUser, startMultiStream, resumeLocalRun]);

  useEffect(() => {
    // localStorage restore (works even without auth)
    const savedFutures = loadFromLS('futures', userId);
    if (savedFutures && savedFutures.status !== 'idle') {
      setFuturesState(prev => {
        const next = { ...prev, ...savedFutures };
        return (sanitizeState(next) ?? INIT) as BacktestState;
      });
    } else {
      setFuturesState(INIT);
    }
    const savedSpot = loadFromLS('spot', userId);
    if (savedSpot && savedSpot.status !== 'idle') {
      setSpotState(prev => {
        const next = { ...prev, ...savedSpot };
        return (sanitizeState(next) ?? INIT) as BacktestState;
      });
    } else {
      setSpotState(INIT);
    }

    // DB restore: only when auth is fully settled (authenticated + not loading)
    // Note: DO NOT skip if userId is present but isLoading=true — wait for isLoading=false
    if (!userId || !auth?.isAuthenticated || auth?.isLoading) {
      return;
    }

    // Secondary deep background restore from DB (re-populates if localStorage was cleared)
    const loadFromDB = async () => {
      try {
        const resFutures = await settingsApi.getBacktest('futures');
        if (resFutures.data && resFutures.data.results) {
          const sanitized = sanitizeState(resFutures.data.results);
          if (sanitized && (sanitized.results as CoinResult[] || []).length > 0) {
            const clean = { ...sanitized };
            if (clean.status === 'running') clean.status = 'done';
            setFuturesState(prev => {
              // Don't overwrite if a fresh run is actively streaming
              if (!shouldRestoreFromDB(prev, clean)) return prev;
              const next = { ...prev, ...clean };
              return (sanitizeState(next) ?? INIT) as BacktestState;
            });
          }
        }
        const resSpot = await settingsApi.getBacktest('spot');
        if (resSpot.data && resSpot.data.results) {
          const sanitized = sanitizeState(resSpot.data.results);
          if (sanitized && (sanitized.results as CoinResult[] || []).length > 0) {
            const clean = { ...sanitized };
            if (clean.status === 'running') clean.status = 'done';
            setSpotState(prev => {
              if (!shouldRestoreFromDB(prev, clean)) return prev;
              const next = { ...prev, ...clean };
              return (sanitizeState(next) ?? INIT) as BacktestState;
            });
          }
        }
      } catch (err) {
        console.warn('Failed to load backtest results from DB:', err);
      }
    };
    loadFromDB();
  }, [userId, auth?.isAuthenticated, auth?.isLoading]);

  // Reset initial sync state when user id changes (e.g. login / logout / impersonate change)
  useEffect(() => {
    initialSyncedRef.current = { futures: false, spot: false };
  }, [userId]);

  // Automatically reconnect & resume any running backtests on page load/refresh
  useEffect(() => {
    if (userId && auth?.isAuthenticated && !auth?.isLoading) {
      if (!initialSyncedRef.current.futures) {
        initialSyncedRef.current.futures = true;
        syncActiveJobs('futures');
      }
      if (!initialSyncedRef.current.spot) {
        initialSyncedRef.current.spot = true;
        syncActiveJobs('spot');
      }
    }
  }, [userId, auth?.isAuthenticated, auth?.isLoading, syncActiveJobs]);

  const loadFullResults = useCallback(async (lane: BacktestLane = 'futures') => {
    const s = lane === 'futures' ? futuresState : spotState;
    if (!s.jobId || (s.combined && s.combined.trades && (s.combined.trades as any).length > 0)) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/backtest/job/${s.jobId}`, {
        headers: {
          ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
          ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.results) {
          const setP = setLaneState(lane);
          setP(prev => {
            const fullCombined = data.results;
            const combinedTrades = Array.isArray(fullCombined.trades) ? fullCombined.trades : [];
            const tradesBySymbol = new Map<string, any[]>();
            combinedTrades.forEach((t: any) => {
              const sym = (t.symbol || '').toUpperCase().replace('-', '').replace('/', '');
              if (!sym) return;
              const bucket = tradesBySymbol.get(sym);
              if (bucket) {
                bucket.push(t);
              } else {
                tradesBySymbol.set(sym, [t]);
              }
            });
            
            let currentResults = prev.results;
            if (data.pairs && Array.isArray(data.pairs) && data.pairs.length > 0) {
              let completedIndex = 0;
              currentResults = data.pairs.map((p: any) => {
                const resultCopy = { ...p.result };
                resultCopy.streak = computeBacktestStreak(resultCopy);
                resultCopy.profitableMonthsCount = computeProfitableMonthsCount(resultCopy);
                return {
                  symbol: p.symbol,
                  result: resultCopy,
                  completedAt: Date.now(),
                  index: completedIndex++,
                };
              });
            }

            const updatedResults = currentResults.map(r => {
              // Filter trades belonging to this coin
              const symB = (r.symbol || '').toUpperCase().replace('-', '').replace('/', '');
              const coinTrades = tradesBySymbol.get(symB) || [];

              // Recompute daily breakdown for the coin from its trades
              const dailyMap: Record<string, { pnl_usd: number; trades: number; wins: number; losses: number }> = {};
              let grossProfit = 0;
              let grossLoss = 0;
              let winCount = 0;
              let lossCount = 0;
              let netPnl = 0;
              let totalFees = 0;
              let largestWin = 0;
              let largestLoss = 0;

              coinTrades.forEach((t: any) => {
                const dateStr = t.exit_date || t.exitDate || t.closed_at || t.entry_date || t.entryDate || t.opened_at || '';
                if (!dateStr) return;
                const dateOnly = dateStr.substring(0, 10);
                if (!dailyMap[dateOnly]) {
                  dailyMap[dateOnly] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
                }
                const pnl = t.net_pnl_usd ?? t.pnl ?? t.net_pnl ?? 0;
                dailyMap[dateOnly].pnl_usd += pnl;
                dailyMap[dateOnly].trades += 1;
                
                netPnl += pnl;
                totalFees += (t.fee_paid || 0);
                const grossVal = t.pnl_usd ?? t.pnl ?? 0;
                if (t.status === 'WIN') {
                  dailyMap[dateOnly].wins += 1;
                  winCount++;
                  if (grossVal > largestWin) largestWin = grossVal;
                } else if (t.status === 'LOSS') {
                  dailyMap[dateOnly].losses += 1;
                  lossCount++;
                  if (grossVal < largestLoss) largestLoss = grossVal;
                }
                if (grossVal > 0) {
                  grossProfit += grossVal;
                } else if (grossVal < 0) {
                  grossLoss += Math.abs(grossVal);
                }
              });
              const daily_breakdown = Object.keys(dailyMap).sort().map(date => ({
                date,
                ...dailyMap[date],
                pnl_usd: Math.round(dailyMap[date].pnl_usd * 100) / 100
              }));

              const totalTrades = coinTrades.length;
              const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
              const profitFactor = grossLoss > 0 ? (grossProfit / grossLoss) : (grossProfit > 0 ? 999 : 0);

              const allowedCap = Number(r.result.allowed_trading_capital || r.result.allocated_size || r.result.account_size || 1000);
              const accountSize = Number(r.result.total_account_capital || r.result.account_size || 1000);
              
              const roiAllowed = allowedCap > 0 ? (netPnl / allowedCap) * 100 : 0;
              const roiTotal = accountSize > 0 ? (netPnl / accountSize) * 100 : 0;

              return {
                ...r,
                result: {
                  ...r.result,
                  trades: coinTrades,
                  daily_breakdown: daily_breakdown,
                  net_pnl_usd: Math.round(netPnl * 100) / 100,
                  gross_pnl_usd: Math.round((grossProfit - grossLoss) * 100) / 100,
                  total_fees_usd: Math.round(totalFees * 1000000) / 1000000,
                  winning_trades: winCount,
                  losing_trades: lossCount,
                  total_trades: totalTrades,
                  win_rate: Math.round(winRate * 100) / 100,
                  profit_factor: Math.round(profitFactor * 10000) / 10000,
                  largest_win_usd: Math.round(largestWin * 100) / 100,
                  largest_loss_usd: Math.round(largestLoss * 100) / 100,
                  roi_on_allowed_capital: Math.round(roiAllowed * 10000) / 10000,
                  roi_on_total_capital: Math.round(roiTotal * 10000) / 10000,
                }
              };
            });

            if (!validateAggregateSnapshot(updatedResults, fullCombined)) {
              console.error('[BacktestContext] Rejected invalid loaded aggregate snapshot', {
                aggregate: fullCombined,
                results: updatedResults.map((r) => r.symbol),
              });
              return {
                ...prev,
                errors: [
                  ...prev.errors,
                  { symbol: 'COMBINED', error: 'Invalid loaded aggregate totals rejected.' },
                ],
                completedCount: committedCompletedCount(updatedResults, prev.errors),
              };
            }

            return {
              ...prev,
              combined: fullCombined,
              results: updatedResults,
              completedCount: committedCompletedCount(updatedResults, prev.errors),
            };
          });
        }
      }
    } catch (err) {
      console.warn(`Failed to load full backtest results from job for ${lane}:`, err);
    }
  }, [futuresState, spotState, setLaneState, auth?.accessToken, auth?.impersonatedUser]);

  useEffect(() => {
    loadFullResultsRef.current = loadFullResults;
  }, [loadFullResults]);

  return (
    <BacktestContext.Provider value={{
      state: futuresState,
      spotState,
      startMultiStream,
      startSingle,
      abort,
      reset,
      syncActiveJobs,
      loadFullResults,
    }}>
      {children}
    </BacktestContext.Provider>
  );
}

export function useBacktest(): BacktestContextType {
  const ctx = useContext(BacktestContext);
  if (!ctx) throw new Error('useBacktest must be used inside BacktestProvider');
  return ctx;
}

export function useBacktestOptional(): BacktestContextType | null {
  return useContext(BacktestContext);
}
