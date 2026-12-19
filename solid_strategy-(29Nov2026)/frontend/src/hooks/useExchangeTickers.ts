import { useState, useEffect, useRef } from 'react';

export type ExchangeId =
  | 'binance'
  | 'bybit'
  | 'okx'
  | 'kucoin'
  | 'bitget'
  | 'mexc'
  | 'gateio'
  | 'coinbase'
  | 'kraken';

export interface ExchangeOption {
  id: ExchangeId;
  label: string;
  color: string;
}

export const EXCHANGE_OPTIONS: ExchangeOption[] = [
  { id: 'binance', label: 'Binance', color: 'bg-amber-400' },
  { id: 'bybit', label: 'Bybit', color: 'bg-orange-400' },
  { id: 'okx', label: 'OKX', color: 'bg-emerald-400' },
  { id: 'kucoin', label: 'KuCoin', color: 'bg-teal-400' },
  { id: 'bitget', label: 'Bitget', color: 'bg-cyan-400' },
  { id: 'mexc', label: 'MEXC', color: 'bg-sky-400' },
  { id: 'gateio', label: 'Gate.io', color: 'bg-indigo-400' },
  { id: 'coinbase', label: 'Coinbase', color: 'bg-blue-500' },
  { id: 'kraken', label: 'Kraken', color: 'bg-purple-400' },
];

export interface ExchangeTicker {
  pair: string;
  symbol: string;
  price: number;
  change1h: number;
  change4h: number;
  change24h: number;
  volume: number;
  tradeCount: number;
}

const DELISTED_BLACKLIST = new Set([
  'CREAM', 'PNT', 'WTC', 'VGX', 'MOB', 'BCHSV', 'HSR', 'SUB', 'CHAT', 'ICN',
  'TRIG', 'BCN', 'BQX', 'MOD', 'SALT', 'POE', 'TNT', 'QSP', 'RCN', 'SNGLS',
  'OST', 'CDT', 'DNT', 'MTH', 'DLT', 'EVX', 'REQ', 'VIB', 'OAX', 'MDX', 'KDA', 'CLV',
]);

const STABLECOIN_SYMBOLS = new Set([
  'USDC', 'FDUSD', 'TUSD', 'BUSD', 'USDP', 'DAI', 'USDD', 'USDE', 'USD1',
  'RLUSD', 'EURI', 'AEUR', 'EUR', 'GBP', 'AUD', 'BRL', 'TRY', 'BIDR', 'RUB',
  'UAH', 'NGN', 'PLN', 'RON', 'ZAR', 'ARS', 'COP', 'MXN', 'BFUSD', 'XUSD', 'USDT',
]);

function isValidBinanceSpotSymbol(symbol: string): string | null {
  if (!symbol || !symbol.endsWith('USDT')) return null;
  if (
    symbol.includes('UPUSDT') ||
    symbol.includes('DOWNUSDT') ||
    symbol.includes('BULLUSDT') ||
    symbol.includes('BEARUSDT') ||
    /(2|3|4|5)[LS]USDT$/.test(symbol)
  ) {
    return null;
  }
  const base = symbol.slice(0, -4);
  if (
    !base ||
    !/^[A-Z0-9]{1,14}$/.test(base) ||
    DELISTED_BLACKLIST.has(base) ||
    STABLECOIN_SYMBOLS.has(base)
  ) {
    return null;
  }
  return base;
}

const BINANCE_WS_STREAMS = [
  'wss://stream.binance.com:9443/stream?streams=!miniTicker@arr/!ticker_1h@arr/!ticker_4h@arr',
  'wss://data-stream.binance.vision/stream?streams=!miniTicker@arr/!ticker_1h@arr/!ticker_4h@arr',
];

export function useExchangeTickers(exchange: ExchangeId = 'binance') {
  const [tickers, setTickers] = useState<ExchangeTicker[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isLiveWs, setIsLiveWs] = useState<boolean>(false);

  const tickerMapRef = useRef<Map<string, ExchangeTicker>>(new Map());
  const wsUpdatedAtRef = useRef<Map<string, number>>(new Map());
  const wsHas1hRef = useRef<Set<string>>(new Set());
  const wsHas4hRef = useRef<Set<string>>(new Set());
  const dirtyRef = useRef<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const abortCtrl = new AbortController();
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let wsUrlIndex = 0;
    let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let directWsOpen = false;
    let sseOpen = false;
    let backendHydrated = false;
    const startedAt = Date.now();

    const updateLiveState = () => {
      if (!isMounted) return;
      setIsLiveWs(directWsOpen || sseOpen);
    };

    // Cleanly clear previous exchange state so user sees fresh 1-3s switch load exclusively for new exchange
    tickerMapRef.current.clear();
    wsUpdatedAtRef.current.clear();
    wsHas1hRef.current.clear();
    wsHas4hRef.current.clear();
    dirtyRef.current = false;
    setTickers([]);
    setLoading(true);
    updateLiveState();

    const flushToReact = () => {
      if (!isMounted || !dirtyRef.current) return;
      const fresh = Array.from(tickerMapRef.current.values());
      if (fresh.length === 0) return;

      if (exchange === 'binance') {
        const windowsReady =
          backendHydrated ||
          (wsHas1hRef.current.size >= 30 && wsHas4hRef.current.size >= 30) ||
          Date.now() - startedAt >= 1800;
        if (!windowsReady) return;
      }

      dirtyRef.current = false;
      setTickers(fresh);
      setLoading(false);
    };

    // Millisecond batch flusher (120ms) for smooth real-time prices & live row shifts
    const flushInterval = setInterval(flushToReact, 120);

    const mergeBackendBatch = (list: ExchangeTicker[]) => {
      if (list.length > 0) backendHydrated = true;
      const now = Date.now();
      if (exchange === 'binance' && list.length >= 350) {
        const active = new Set(list.map((x) => x.symbol));
        for (const sym of Array.from(tickerMapRef.current.keys())) {
          if (!active.has(sym)) {
            tickerMapRef.current.delete(sym);
          }
        }
      }
      for (const t of list) {
        if (!t.symbol || t.price <= 0) continue;
        const lastDirectWs = wsUpdatedAtRef.current.get(t.symbol) || 0;
        const existing = tickerMapRef.current.get(t.symbol);
        if (!existing || now - lastDirectWs > 4000) {
          const merged = { ...t };
          if (existing) {
            if (wsHas1hRef.current.has(t.symbol) && merged.change1h === 0 && existing.change1h !== 0) {
              merged.change1h = existing.change1h;
            }
            if (wsHas4hRef.current.has(t.symbol) && merged.change4h === 0 && existing.change4h !== 0) {
              merged.change4h = existing.change4h;
            }
          }
          tickerMapRef.current.set(t.symbol, merged);
        } else {
          if (t.tradeCount > 0) existing.tradeCount = t.tradeCount;
          if (t.volume > 0 && existing.volume <= 0) existing.volume = t.volume;
          if (!wsHas1hRef.current.has(t.symbol)) existing.change1h = t.change1h;
          if (!wsHas4hRef.current.has(t.symbol)) existing.change4h = t.change4h;
        }
      }
      dirtyRef.current = true;
      flushToReact();
    };

    // 1. Exclusive initial REST hydration (activates ONLY this exchange on backend)
    async function hydrateExclusiveSnapshot() {
      try {
        const res = await fetch(
          `/api/exchange/tickers?exchange=${encodeURIComponent(exchange)}&exclusive=1`,
          { signal: abortCtrl.signal }
        );
        if (!res.ok || !isMounted) return;
        const payload = await res.json();
        const list: ExchangeTicker[] = Array.isArray(payload?.data) ? payload.data : [];
        if (list.length === 0 || !isMounted) return;
        mergeBackendBatch(list);
      } catch {}
    }

    // 2. Exclusive Real-Time Millisecond SSE Stream (120ms backend WS-driven push)
    function connectSseStream() {
      if (!isMounted || sse) return;
      try {
        sse = new EventSource(`/api/exchange/tickers/stream?exchange=${encodeURIComponent(exchange)}`);

        sse.onopen = () => {
          if (!isMounted) return;
          sseOpen = true;
          updateLiveState();
        };

        sse.onmessage = (event) => {
          if (!isMounted) return;
          sseOpen = true;
          updateLiveState();
          try {
            const list: ExchangeTicker[] = JSON.parse(event.data);
            if (!Array.isArray(list) || list.length === 0) return;
            mergeBackendBatch(list);
          } catch {}
        };

        sse.onerror = () => {
          sseOpen = false;
          updateLiveState();
          if (sse) {
            try {
              sse.close();
            } catch {}
            sse = null;
          }
          if (isMounted && !sseReconnectTimer) {
            sseReconnectTimer = setTimeout(() => {
              sseReconnectTimer = null;
              connectSseStream();
            }, 1500);
          }
        };
      } catch {}
    }

    // 3. Direct Browser Binance WS (fast path ONLY while Binance is selected)
    function connectDirectBinanceWs() {
      if (!isMounted || exchange !== 'binance') return;
      const url = BINANCE_WS_STREAMS[wsUrlIndex % BINANCE_WS_STREAMS.length];
      const early1hMap = new Map<string, number>();
      const early4hMap = new Map<string, number>();

      try {
        ws = new WebSocket(url);

        ws.onopen = () => {
          if (!isMounted) return;
          directWsOpen = true;
          updateLiveState();
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const msg = JSON.parse(event.data);
            const stream = msg?.stream as string | undefined;
            const rawList = Array.isArray(msg?.data) ? msg.data : Array.isArray(msg) ? msg : null;
            if (!rawList) return;

            const now = Date.now();
            for (const t of rawList) {
              const base = isValidBinanceSpotSymbol(t.s);
              if (!base) continue;

              const last = parseFloat(t.c || '0');
              if (last <= 0) continue;

              const is1h = stream === '!ticker_1h@arr' || t.e === '1hTicker';
              const is4h = stream === '!ticker_4h@arr' || t.e === '4hTicker';
              const isMini24 = stream === '!miniTicker@arr' || t.e === '24hrMiniTicker';

              if (is1h || is4h) {
                const pct = parseFloat(parseFloat(t.P || '0').toFixed(2));
                if (isNaN(pct)) continue;
                const existing = tickerMapRef.current.get(base);
                if (!existing) {
                  if (is1h) {
                    early1hMap.set(base, pct);
                    wsHas1hRef.current.add(base);
                  } else {
                    early4hMap.set(base, pct);
                    wsHas4hRef.current.add(base);
                  }
                  continue;
                }
                existing.price = last;
                wsUpdatedAtRef.current.set(base, now);
                if (is1h) {
                  existing.change1h = pct;
                  wsHas1hRef.current.add(base);
                } else {
                  existing.change4h = pct;
                  wsHas4hRef.current.add(base);
                }
                continue;
              }

              let pct24 = NaN;
              const qVol = parseFloat(t.q || '0') || 0;
              if (isMini24) {
                const open24 = parseFloat(t.o || '0');
                if (open24 <= 0 || qVol < 20000) continue;
                pct24 = parseFloat((((last - open24) / open24) * 100).toFixed(2));
              } else {
                pct24 = parseFloat(parseFloat(t.P || '0').toFixed(2));
              }
              if (isNaN(pct24)) continue;

              wsUpdatedAtRef.current.set(base, now);
              const existing = tickerMapRef.current.get(base);
              if (!existing) {
                if (qVol < 25000) continue;
                const init1h = early1hMap.get(base) ?? 0;
                const init4h = early4hMap.get(base) ?? 0;
                early1hMap.delete(base);
                early4hMap.delete(base);
                tickerMapRef.current.set(base, {
                  pair: `${base}/USDT`,
                  symbol: base,
                  price: last,
                  change1h: init1h,
                  change4h: init4h,
                  change24h: pct24,
                  volume: qVol,
                  tradeCount: Number(t.n || 0),
                });
              } else {
                existing.price = last;
                existing.change24h = pct24;
                if (early1hMap.has(base)) {
                  existing.change1h = early1hMap.get(base)!;
                  early1hMap.delete(base);
                }
                if (early4hMap.has(base)) {
                  existing.change4h = early4hMap.get(base)!;
                  early4hMap.delete(base);
                }
                if (qVol > 0) existing.volume = qVol;
                if (t.n) existing.tradeCount = Number(t.n);
              }
            }
            dirtyRef.current = true;
          } catch {}
        };

        ws.onerror = () => {
          directWsOpen = false;
          updateLiveState();
          try {
            ws?.close();
          } catch {}
        };

        ws.onclose = () => {
          ws = null;
          directWsOpen = false;
          updateLiveState();
          if (!isMounted) return;
          wsUrlIndex++;
          wsReconnectTimer = setTimeout(connectDirectBinanceWs, 3500);
        };
      } catch {
        directWsOpen = false;
        updateLiveState();
        wsUrlIndex++;
        wsReconnectTimer = setTimeout(connectDirectBinanceWs, 4000);
      }
    }

    connectSseStream();
    hydrateExclusiveSnapshot();
    if (exchange === 'binance') {
      connectDirectBinanceWs();
    }

    return () => {
      isMounted = false;
      abortCtrl.abort();
      clearInterval(flushInterval);
      if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
      if (sseReconnectTimer) clearTimeout(sseReconnectTimer);
      if (sse) {
        try {
          sse.close();
        } catch {}
        sse = null;
      }
      if (ws) {
        try {
          ws.close();
        } catch {}
        ws = null;
      }
    };
  }, [exchange]);

  return { tickers, loading, isLiveWs };
}
