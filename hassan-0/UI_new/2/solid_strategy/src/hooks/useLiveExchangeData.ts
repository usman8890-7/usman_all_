import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';

export interface LiveTickerItem {
  symbol: string;
  price: number;
  change: number;
  volume: string;
}

export interface ExchangeBalanceItem {
  asset: string;
  free: string;
  locked: string;
}

const DEFAULT_PAIRS = [
  'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT',
  'DOGE/USDT', 'ADA/USDT', 'AVAX/USDT', 'LINK/USDT', 'DOT/USDT',
];

export const SUPPORTED_EXCHANGES = [
  { id: 'binance', label: 'Binance', icon: 'ri-exchange-line' },
  { id: 'bybit', label: 'Bybit', icon: 'ri-exchange-line' },
  { id: 'okx', label: 'OKX', icon: 'ri-exchange-line' },
  { id: 'bitget', label: 'Bitget', icon: 'ri-exchange-line' },
  { id: 'kucoin', label: 'KuCoin', icon: 'ri-exchange-line' },
  { id: 'kraken', label: 'Kraken', icon: 'ri-exchange-line' },
];

const DEFAULT_EXCHANGE = 'binance';

function formatVol(vol: string): string {
  const n = Number(vol);
  if (!n || isNaN(n)) return '0';
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return `${n.toFixed(0)}`;
}

export function useLiveExchangeData(pairs: string[] = DEFAULT_PAIRS, exchange: string = DEFAULT_EXCHANGE) {
  const [data, setData] = useState<LiveTickerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    try {
      setLoading(true);
      setError(null);

      const results = await Promise.all(
        pairs.map(async (symbol) => {
          try {
            const { data: result, error: fnError } = await supabase.functions.invoke('exchange-connector', {
              body: { action: 'ticker', exchange, symbol },
            });
            if (fnError || !result?.data) return null;
            const t = result.data;
            return {
              symbol,
              price: parseFloat(t.price) || 0,
              change: parseFloat(t.changePct24h) || 0,
              volume: formatVol(t.volume),
            };
          } catch {
            return null;
          }
        })
      );

      const valid = results.filter((r): r is LiveTickerItem => r !== null);
      if (valid.length > 0) {
        setData(valid);
      } else {
        setError('Unable to fetch live market data');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch market data');
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  }, [pairs, exchange]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useExchangeBalances(exchange?: string) {
  const [balances, setBalances] = useState<ExchangeBalanceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBalances = useCallback(async () => {
    if (!exchange) return;
    setLoading(true);
    setError(null);
    try {
      const { data: result, error: fnError } = await supabase.functions.invoke('exchange-connector', {
        body: { action: 'balance', exchange },
      });
      if (fnError) {
        if (fnError.context?.status === 404) {
          setBalances([]);
          return;
        }
        throw new Error(typeof fnError === 'string' ? fnError : fnError.message || 'Failed to fetch balances');
      }
      setBalances((result?.data?.balances || []) as ExchangeBalanceItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch balances');
    } finally {
      setLoading(false);
    }
  }, [exchange]);

  useEffect(() => {
    fetchBalances();
  }, [fetchBalances]);

  return { balances, loading, error, refetch: fetchBalances };
}