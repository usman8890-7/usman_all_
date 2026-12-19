import { useState, useEffect, useCallback } from 'react';
import { runRealQuantitativeBacktest, type BacktestConfig, type BacktestResultsData } from '@/lib/backtestEngine';

interface BacktestStoreState {
  running: boolean;
  done: boolean;
  loadingStatus: string;
  progressPct: number;
  results: BacktestResultsData | null;
  drilledResult: BacktestResultsData | null;
  error: string | null;
  activeConfig: BacktestConfig | null;
}

let globalState: BacktestStoreState = {
  running: false,
  done: false,
  loadingStatus: '',
  progressPct: 0,
  results: null,
  drilledResult: null,
  error: null,
  activeConfig: null,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function useBacktestExecutionStore() {
  const [state, setState] = useState<BacktestStoreState>(globalState);

  useEffect(() => {
    const handler = () => setState({ ...globalState });
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const runBacktest = useCallback(async (config: BacktestConfig) => {
    globalState.running = true;
    globalState.done = false;
    globalState.progressPct = 8;
    globalState.drilledResult = null;
    globalState.error = null;
    globalState.activeConfig = config;
    globalState.loadingStatus = 'Initializing quantitative pipeline...';
    notify();

    // Smooth organic multi-stage progress synchronized to optimized backend
    let currentPct = 6;
    const startTime = Date.now();
    const pairsCount = config.symbols?.length || 134;
    const isMulti = pairsCount > 5;
    // Paced realistically so progress flows continuously without freezing
    const tickInterval = isMulti ? 380 : 180;

    const progressTimer = setInterval(() => {
      const elapsedSec = Math.round((Date.now() - startTime) / 1000);

      if (currentPct < 30) {
        // Stage 1: Ingestion & Feeds (0% to 30%)
        currentPct += 1;
        globalState.loadingStatus = `Ingesting Binance candlestick data across ${pairsCount} pairs...`;
      } else if (currentPct < 65) {
        // Stage 2: 80%+ Confluence Analysis (30% to 65%)
        currentPct += 1;
        globalState.loadingStatus = 'Evaluating 80%+ Wyckoff Base & 200 EMA Confluence...';
      } else if (currentPct < 88) {
        // Stage 3: Solid Strategy Quantitative Engine Execution (65% to 88%)
        currentPct += 1;
        const tfLabel = config.timeframe === '1h_4h'
          ? 'Solid Strategy Quantitative Engine (1H Scalp & 4H Swing)'
          : `${config.timeframe.toUpperCase()} Spot`;
        globalState.loadingStatus = `Simulating ${tfLabel} algorithmic orders...`;
      } else if (currentPct < 96) {
        // Stage 4: Compounding Return & Alpha Aggregation (88% to 96% smooth progression)
        if (Math.random() > 0.3) {
          currentPct += 1;
        }
        const alphaLabel = config.isCompounding ? 'compound alpha' : 'portfolio alpha';
        globalState.loadingStatus = `Aggregating cross-cycle equity curve & ${alphaLabel} (${elapsedSec}s)...`;
      }

      globalState.progressPct = Math.min(96, currentPct);
      notify();
    }, tickInterval);

    try {
      const res = await runRealQuantitativeBacktest(config, (loaded, total, currentPair) => {
        const pct = total > 0 ? Math.min(96, Math.max(10, Math.round((loaded / total) * 100))) : currentPct;
        currentPct = Math.max(currentPct, pct);
        globalState.progressPct = currentPct;
        globalState.loadingStatus = `Replaying ${currentPair} (${loaded}/${total})...`;
        notify();
      });

      clearInterval(progressTimer);
      globalState.progressPct = 100;
      globalState.loadingStatus = 'Simulation Completed';
      notify();

      if (res) {
        globalState.results = res;
        globalState.done = true;
        globalState.error = null;
      }
    } catch (err: any) {
      clearInterval(progressTimer);
      console.error('[BacktestExecutionStore] Error:', err);
      globalState.error = err?.message || 'Failed to execute backtest';
    } finally {
      clearInterval(progressTimer);
      globalState.running = false;
      globalState.loadingStatus = '';
      notify();
    }
  }, []);

  const setDrilledResult = useCallback((res: BacktestResultsData | null) => {
    globalState.drilledResult = res;
    if (res) {
      globalState.done = true;
    }
    notify();
  }, []);

  const clearResults = useCallback(() => {
    globalState.results = null;
    globalState.drilledResult = null;
    globalState.done = false;
    globalState.error = null;
    notify();
  }, []);

  return {
    ...state,
    runBacktest,
    setDrilledResult,
    clearResults,
  };
}
