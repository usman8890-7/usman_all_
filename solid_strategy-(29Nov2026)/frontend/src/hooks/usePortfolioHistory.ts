import { useCallback, useEffect, useRef, useState } from 'react';
import {
  exchangeApi,
  type PortfolioHistoryPeriod,
  type PortfolioHistoryResponse,
} from '@/services/api/exchangeApi';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

/**
 * Real account equity curve + account performance statistics for the active exchange gateway.
 * Shared module-level cache so the chart and the metrics card never double-fetch, and an
 * automatic refresh whenever a new fill lands on the account.
 */
const HISTORY_STORAGE_KEY = 'solid_portfolio_history_cache_v13';

function loadPersistedHistoryCache(): Record<string, { data: PortfolioHistoryResponse; fetchedAt: number }> {
  if (typeof window === 'undefined') return {};
  try {
    localStorage.removeItem('solid_portfolio_history_cache_v10');
    localStorage.removeItem('solid_portfolio_history_cache_v11');
    localStorage.removeItem('solid_portfolio_history_cache_v12');
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePersistedHistoryCache(cache: Record<string, { data: PortfolioHistoryResponse; fetchedAt: number }>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(cache));
  } catch {}
}

const historyCache: Record<string, { data: PortfolioHistoryResponse; fetchedAt: number }> = loadPersistedHistoryCache();
const inFlight: Record<string, Promise<PortfolioHistoryResponse | null> | undefined> = {};
const CACHE_TTL_MS = 15000;
const AUTO_REFRESH_MS = 15000;

export function clearPortfolioHistoryCache() {
  for (const k of Object.keys(historyCache)) {
    delete historyCache[k];
  }
  if (typeof window !== 'undefined') {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  }
}

export function usePortfolioHistory(period: PortfolioHistoryPeriod, enabled = true) {
  const { activeGateway, getActiveGatewayBalances, inspectingArchivedVault } = useExchangeConnections();
  const conn = !inspectingArchivedVault && enabled ? activeGateway : null;
  const apiKey = conn?.api_key_encrypted;
  const secret = conn?.secret_encrypted;
  const exchange = conn?.exchange?.toLowerCase() || '';
  const scopeKey = conn && apiKey && secret ? `${conn.id}:${period}` : '';

  const balances = getActiveGatewayBalances();
  const latestFillId = String(balances.recentTrades?.[0]?.id ?? '');
  const liveTotalUsd = balances.totalUsd || 0;

  const [data, setData] = useState<PortfolioHistoryResponse | null>(() => {
    if (scopeKey && historyCache[scopeKey]?.data) return historyCache[scopeKey].data;
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => Boolean(scopeKey) && !historyCache[scopeKey]);
  const [error, setError] = useState<string | null>(null);

  // On-demand focused fetching: Only the actively requested period is loaded (no 5-way network bottleneck on mount)

  const load = useCallback(
    async (force = false) => {
      if (!scopeKey || !apiKey || !secret) {
        setData(null);
        setLoading(false);
        return;
      }
      const cached = historyCache[scopeKey];
      if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        setData(cached.data);
        setLoading(false);
        return;
      }
      if (!cached) setLoading(true);

      let promise = inFlight[scopeKey];
      if (!promise) {
        promise = exchangeApi
          .fetchPortfolioHistory(exchange, apiKey, secret, period)
          .then((res) => {
            if (res?.success) {
              historyCache[scopeKey] = { data: res, fetchedAt: Date.now() };
              savePersistedHistoryCache(historyCache);
              return res;
            }
            throw new Error(res?.error || 'Portfolio history unavailable');
          })
          .finally(() => {
            inFlight[scopeKey] = undefined;
          });
        inFlight[scopeKey] = promise;
      }

      try {
        const res = await promise;
        if (res) {
          setData(res);
          setError(null);
        }
      } catch (err: any) {
        setError(err?.message || 'Portfolio history unavailable');
      } finally {
        setLoading(false);
      }
    },
    [scopeKey, apiKey, secret, exchange, period]
  );

  // Initial load + periodic refresh per account / period (Instant 0ms display if strictly matching scopeKey)
  useEffect(() => {
    if (scopeKey && historyCache[scopeKey]) {
      setData(historyCache[scopeKey].data);
      setLoading(false);
      void load(false);
    } else {
      setData(null);
      setError(null);
      void load(true);
    }
    if (!scopeKey) return;
    const timer = setInterval(() => void load(true), AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [scopeKey, load]);

  // Instant reactivity: Refetch when fill ID changes OR when balance changes significantly (> $0.10)
  const prevFillRef = useRef(latestFillId);
  const prevBalanceRef = useRef(liveTotalUsd);
  useEffect(() => {
    const fillChanged = Boolean(prevFillRef.current && latestFillId && prevFillRef.current !== latestFillId);
    const balanceShifted = Math.abs(liveTotalUsd - prevBalanceRef.current) > 0.10;
    if (fillChanged || balanceShifted) {
      void load(true);
    }
    prevFillRef.current = latestFillId;
    prevBalanceRef.current = liveTotalUsd;
  }, [latestFillId, liveTotalUsd, load]);

  // Reactive listener to live balance updates & trade closes across all browser tabs / components
  useEffect(() => {
    const handleBalanceSync = () => {
      void load(false);
    };
    const handleHistoryInvalidate = () => {
      clearPortfolioHistoryCache();
      void load(true);
    };
    window.addEventListener('live_exchange_balances_updated', handleBalanceSync);
    window.addEventListener('portfolio_history_invalidate', handleHistoryInvalidate);
    return () => {
      window.removeEventListener('live_exchange_balances_updated', handleBalanceSync);
      window.removeEventListener('portfolio_history_invalidate', handleHistoryInvalidate);
    };
  }, [load]);

  return {
    data,
    loading,
    error,
    hasAccount: Boolean(scopeKey),
    exchange,
    isDemo: conn?.mode === 'demo' || Boolean(data?.isDemo),
    refresh: () => load(true),
  };
}
