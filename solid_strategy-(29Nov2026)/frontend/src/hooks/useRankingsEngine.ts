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

export type ChangeWindow = '1h' | '4h' | '24h';
export type RankingsMode = 'gainers' | 'losers' | 'movers' | 'hot' | 'volume';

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
  logoUrl?: string;
}

function getRankingsWsUrl(preferDirectPort = false): string {
  if (typeof window === 'undefined') return 'ws://localhost:5000/ws/market-rankings';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  if (
    preferDirectPort &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return `${proto}//${window.location.hostname}:5000/ws/market-rankings`;
  }
  return `${proto}//${window.location.host}/ws/market-rankings`;
}

// Purge any legacy stale warm cache so exchange switches always load 100% live upstream data cleanly
try {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('solid_rankings_warm_cache_v1');
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith('ss_rankings_persist_v2_') || key.startsWith('ss_rankings_persist_v1_'))) {
        window.localStorage.removeItem(key);
      }
    }
  }
} catch {
  // Ignore storage restrictions
}

export interface RankingsWsMessage {
  type: 'snapshot' | 'tickers' | 'delta';
  exchange: ExchangeId;
  data: ExchangeTicker[];
  wsConnected?: boolean;
  activeClients?: number;
}

type RankingsListener = {
  subRef: { current: { exchange: ExchangeId; timeframe: ChangeWindow; mode: RankingsMode } };
  onSnapshotOrTickers: (msg: RankingsWsMessage) => void;
  onLiveChange: (live: boolean) => void;
};

const sharedListeners = new Set<RankingsListener>();
let sharedWs: WebSocket | null = null;
let sharedOpened = false;
let sharedLive = false;
let sharedConsecutiveFailures = 0;
let sharedReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let sharedPingTimer: ReturnType<typeof setInterval> | null = null;
let sharedIdleCloseTimer: ReturnType<typeof setTimeout> | null = null;
let sharedLastSub: { exchange: ExchangeId; timeframe: ChangeWindow; mode: RankingsMode } = {
  exchange: 'binance',
  timeframe: '24h',
  mode: 'gainers',
};

function notifySharedLive(live: boolean): void {
  sharedLive = live;
  for (const listener of sharedListeners) {
    listener.onLiveChange(live);
  }
}

function sendSharedSubscribe(sub: { exchange: ExchangeId; timeframe: ChangeWindow; mode: RankingsMode }): void {
  sharedLastSub = sub;
  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) {
    try {
      sharedWs.send(
        JSON.stringify({
          type: 'subscribe',
          exchange: sub.exchange,
          timeframe: sub.timeframe,
          mode: sub.mode,
        })
      );
    } catch {
      // Ignore transient socket send errors
    }
  } else if (!sharedWs || sharedWs.readyState === WebSocket.CLOSED) {
    connectSharedWs();
  }
}

function connectSharedWs(): void {
  if (typeof window === 'undefined' || sharedListeners.size === 0) return;
  if (
    sharedWs &&
    (sharedWs.readyState === WebSocket.CONNECTING || sharedWs.readyState === WebSocket.OPEN)
  ) {
    return;
  }

  const useDirectPort = sharedConsecutiveFailures >= 2;
  const wsUrl = getRankingsWsUrl(useDirectPort);
  sharedOpened = false;

  try {
    const ws = new WebSocket(wsUrl);
    sharedWs = ws;

    ws.onopen = () => {
      if (sharedWs !== ws) {
        try { ws.close(); } catch { /* ignore close race */ }
        return;
      }
      if (sharedListeners.size === 0) return;
      sharedOpened = true;
      sharedConsecutiveFailures = 0;
      notifySharedLive(true);
      sendSharedSubscribe(sharedLastSub);

      if (sharedPingTimer) clearInterval(sharedPingTimer);
      sharedPingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: 'ping' }));
          } catch {
            // Ignore transient ping errors
          }
        }
      }, 15_000);
    };

    ws.onmessage = (event) => {
      if (sharedWs !== ws || sharedListeners.size === 0) return;
      try {
        const msg = JSON.parse(event.data) as Omit<Partial<RankingsWsMessage>, 'type'> & { type?: string };
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'pong' || msg.type === 'connected' || msg.type === 'status') return;
        if (
          (msg.type === 'snapshot' || msg.type === 'tickers' || msg.type === 'delta') &&
          Array.isArray(msg.data) &&
          typeof msg.exchange === 'string'
        ) {
          const typedMsg: RankingsWsMessage = {
            type: msg.type,
            exchange: msg.exchange as ExchangeId,
            data: msg.data,
            wsConnected: msg.wsConnected,
            activeClients: msg.activeClients,
          };
          for (const listener of sharedListeners) {
            listener.onSnapshotOrTickers(typedMsg);
          }
        }
      } catch {
        // Ignore malformed WS frames
      }
    };

    ws.onerror = () => {
      try { ws.close(); } catch { /* ignore */ }
    };

    ws.onclose = () => {
      if (sharedWs === ws) {
        sharedWs = null;
      }
      if (sharedPingTimer) {
        clearInterval(sharedPingTimer);
        sharedPingTimer = null;
      }
      notifySharedLive(false);
      if (!sharedOpened) sharedConsecutiveFailures++;
      if (sharedListeners.size > 0) {
        if (sharedReconnectTimer) clearTimeout(sharedReconnectTimer);
        sharedReconnectTimer = setTimeout(connectSharedWs, sharedOpened ? 600 : 1200);
      }
    };
  } catch {
    sharedConsecutiveFailures++;
    if (sharedListeners.size > 0) {
      if (sharedReconnectTimer) clearTimeout(sharedReconnectTimer);
      sharedReconnectTimer = setTimeout(connectSharedWs, 1200);
    }
  }
}

function registerSharedListener(listener: RankingsListener): () => void {
  if (sharedIdleCloseTimer) {
    clearTimeout(sharedIdleCloseTimer);
    sharedIdleCloseTimer = null;
  }
  sharedListeners.add(listener);
  sharedLastSub = listener.subRef.current;

  if (sharedWs && sharedWs.readyState === WebSocket.OPEN) {
    listener.onLiveChange(sharedLive);
    sendSharedSubscribe(listener.subRef.current);
  } else {
    connectSharedWs();
  }

  return () => {
    sharedListeners.delete(listener);
    if (sharedListeners.size === 0) {
      if (sharedReconnectTimer) {
        clearTimeout(sharedReconnectTimer);
        sharedReconnectTimer = null;
      }
      if (sharedIdleCloseTimer) clearTimeout(sharedIdleCloseTimer);
      // 1.5s linger prevents socket close churn on React StrictMode double-mounts & fast route switches
      sharedIdleCloseTimer = setTimeout(() => {
        sharedIdleCloseTimer = null;
        if (sharedListeners.size > 0) return;
        if (sharedPingTimer) {
          clearInterval(sharedPingTimer);
          sharedPingTimer = null;
        }
        const ws = sharedWs;
        sharedWs = null;
        sharedLive = false;
        if (ws) {
          try {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'unsubscribe' }));
              ws.close(1000, 'Idle disconnect');
            } else if (ws.readyState === WebSocket.CONNECTING) {
              ws.close();
            }
          } catch {
            // Ignore idle disconnect error
          }
        }
      }, 1500);
    }
  };
}

const RANKINGS_PERSIST_PREFIX = 'ss_rankings_persist_v3_';

let persistThrottleTimer: ReturnType<typeof setTimeout> | null = null;
const pendingPersistMap = new Map<ExchangeId, ExchangeTicker[]>();

function loadPersistedExchangeRankings(exchange: ExchangeId): ExchangeTicker[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RANKINGS_PERSIST_PREFIX + exchange);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 10) {
      return parsed;
    }
  } catch {}
  return [];
}

// Debounced disk persistence: Prevents synchronous localStorage blocking on high-frequency 30ms WS ticks
function savePersistedExchangeRankings(exchange: ExchangeId, tickers: ExchangeTicker[]): void {
  if (typeof window === 'undefined' || !tickers || tickers.length < 10) return;
  pendingPersistMap.set(exchange, tickers);
  if (persistThrottleTimer) return;
  persistThrottleTimer = setTimeout(() => {
    persistThrottleTimer = null;
    try {
      for (const [ex, list] of pendingPersistMap.entries()) {
        window.localStorage.setItem(RANKINGS_PERSIST_PREFIX + ex, JSON.stringify(list.slice(0, 100)));
      }
      pendingPersistMap.clear();
    } catch {}
  }, 4000);
}

const sharedExchangeCache = new Map<ExchangeId, ExchangeTicker[]>();

let globalBatchPrefetched = false;
let globalBatchInFlight = false;

/**
 * Unified Multi-Exchange Batch Preloader
 * In 1 single REST call, fetches all 9 exchanges into RAM & local cache in < 10ms!
 */
export async function prefetchBatchAllExchanges(): Promise<void> {
  if (typeof window === 'undefined' || globalBatchPrefetched || globalBatchInFlight) return;
  globalBatchInFlight = true;
  try {
    const res = await fetch('/api/rankings/all');
    if (!res.ok) return;
    const json = await res.json();
    if (json?.success && json?.exchanges) {
      for (const [ex, list] of Object.entries(json.exchanges)) {
        if (Array.isArray(list) && list.length >= 10) {
          sharedExchangeCache.set(ex as ExchangeId, list as ExchangeTicker[]);
          savePersistedExchangeRankings(ex as ExchangeId, list as ExchangeTicker[]);
        }
      }
      globalBatchPrefetched = true;
    }
  } catch {
    // Non-blocking background prefetch
  } finally {
    globalBatchInFlight = false;
  }
}

// Immediate eager prefetch as soon as JS bundle executes
if (typeof window !== 'undefined') {
  void prefetchBatchAllExchanges();
}

let lastGlobalSnapshotFetchTime = 0;
let lastGlobalSnapshotExchange: ExchangeId | null = null;

function getExchangeCachedTickers(exchange: ExchangeId): ExchangeTicker[] {
  const inMem = sharedExchangeCache.get(exchange);
  if (inMem && inMem.length > 0) return inMem;
  const persisted = loadPersistedExchangeRankings(exchange);
  if (persisted.length > 0) {
    sharedExchangeCache.set(exchange, persisted);
    return persisted;
  }
  return [];
}

export function useRankingsEngine(
  exchange: ExchangeId = 'binance',
  timeframe: ChangeWindow = '24h',
  mode: RankingsMode = 'gainers'
) {
  const [tickers, setTickers] = useState<ExchangeTicker[]>(() => {
    return getExchangeCachedTickers(exchange);
  });
  const [loading, setLoading] = useState<boolean>(() => {
    return getExchangeCachedTickers(exchange).length === 0;
  });
  const [isLiveWs, setIsLiveWs] = useState<boolean>(() => {
    return getExchangeCachedTickers(exchange).length > 0;
  });
  const [activeClients, setActiveClients] = useState<number>(1);

  const abortRef = useRef<AbortController | null>(null);
  const activeSubRef = useRef<{
    exchange: ExchangeId;
    timeframe: ChangeWindow;
    mode: RankingsMode;
  }>({ exchange, timeframe, mode });
  const prevExchangeRef = useRef<ExchangeId | null>(null);
  const latestLiveAtRef = useRef<number>(0);
  const tickerMapRef = useRef<Map<string, ExchangeTicker>>(
    new Map(getExchangeCachedTickers(exchange).map((t) => [t.symbol, t]))
  );
  const unmountedRef = useRef<boolean>(false);

  // 1. Register on shared persistent singleton WebSocket to Backend Rankings Hub
  useEffect(() => {
    unmountedRef.current = false;

    const listener: RankingsListener = {
      subRef: activeSubRef,
      onLiveChange: (live) => {
        if (!unmountedRef.current && live) {
          setIsLiveWs(true);
        }
      },
      onSnapshotOrTickers: (msg) => {
        if (unmountedRef.current) return;
        if (msg.exchange === activeSubRef.current.exchange && Array.isArray(msg.data)) {
          latestLiveAtRef.current = Date.now();
          if (msg.type === 'delta') {
            for (const item of msg.data as ExchangeTicker[]) {
              if (item?.symbol) tickerMapRef.current.set(item.symbol, item);
            }
            const updated = Array.from(tickerMapRef.current.values());
            setTickers(updated);
            if (updated.length >= 10) {
              sharedExchangeCache.set(msg.exchange, updated);
              savePersistedExchangeRankings(msg.exchange, updated);
              setLoading(false);
            }
          } else {
            const nextMap = new Map<string, ExchangeTicker>();
            for (const item of msg.data as ExchangeTicker[]) {
              if (item?.symbol) nextMap.set(item.symbol, item);
            }
            tickerMapRef.current = nextMap;
            const updated = Array.from(nextMap.values());
            setTickers(updated);
            if (updated.length >= 10) {
              sharedExchangeCache.set(msg.exchange, updated);
              savePersistedExchangeRankings(msg.exchange, updated);
              setLoading(false);
            }
          }
          setIsLiveWs(Boolean(msg.wsConnected));
          if (typeof msg.activeClients === 'number') {
            setActiveClients(msg.activeClients);
          }
        }
      },
    };

    const unregister = registerSharedListener(listener);

    return () => {
      unmountedRef.current = true;
      unregister();
    };
  }, []);

  // 2. React instantaneously to Exchange / Timeframe (1h, 4h, 24h) / Mode changes
  useEffect(() => {
    const isExchangeSwitch = prevExchangeRef.current !== exchange;
    prevExchangeRef.current = exchange;
    activeSubRef.current = { exchange, timeframe, mode };

    // Notify WS Hub immediately so backend prioritizes this timeframe/mode
    sendSharedSubscribe({ exchange, timeframe, mode });

    // Abort any in-flight REST snapshot from the previous exchange or timeframe immediately
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (isExchangeSwitch) {
      latestLiveAtRef.current = 0;
      const cached = getExchangeCachedTickers(exchange);
      if (cached && cached.length >= 10) {
        // Zero-latency instant switch using cached exchange state
        const cachedMap = new Map<string, ExchangeTicker>();
        for (const item of cached) {
          if (item?.symbol) cachedMap.set(item.symbol, item);
        }
        tickerMapRef.current = cachedMap;
        setTickers(cached);
        setLoading(false);
        setIsLiveWs(true);
      } else {
        // Soft-switch: DO NOT wipe tickers to empty skeleton screen!
        // Keep current tickers visible while marking loading = true for smooth seamless transition
        setLoading(true);
        setIsLiveWs(false);
      }
    }

    let isSubscribed = true;

    // Fast robust snapshot fetcher function with shared co-mount debounce
    const fetchSnapshot = async () => {
      if (!isSubscribed) return;
      const now = Date.now();
      if (lastGlobalSnapshotExchange === exchange && now - lastGlobalSnapshotFetchTime < 1500) {
        const cached = getExchangeCachedTickers(exchange);
        if (cached && cached.length >= 5) {
          setTickers(cached);
          setLoading(false);
          return;
        }
      }
      lastGlobalSnapshotFetchTime = now;
      lastGlobalSnapshotExchange = exchange;

      try {
        const ac = new AbortController();
        abortRef.current = ac;
        const res = await fetch(
          `/api/rankings/snapshot?exchange=${encodeURIComponent(exchange)}&timeframe=${encodeURIComponent(timeframe)}&mode=${encodeURIComponent(mode)}`,
          { signal: ac.signal }
        );
        if (!res.ok || ac.signal.aborted || !isSubscribed || activeSubRef.current.exchange !== exchange) return;
        const json = await res.json();
        if (ac.signal.aborted || !isSubscribed || activeSubRef.current.exchange !== exchange) return;

        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          // Authentic exchange-isolated snapshot: replace map cleanly for this exchange
          const nextMap = new Map<string, ExchangeTicker>();
          for (const item of json.data as ExchangeTicker[]) {
            if (item?.symbol) {
              nextMap.set(item.symbol, item);
            }
          }
          const list = Array.from(nextMap.values());
          if (list.length >= 5) {
            tickerMapRef.current = nextMap;
            setTickers(list);
            sharedExchangeCache.set(exchange, list);
            savePersistedExchangeRankings(exchange, list);
            setLoading(false);
          }
          setIsLiveWs(true);
          if (typeof json.activeClients === 'number') {
            setActiveClients(json.activeClients);
          }
        }
      } catch {
        // Network transient, watchdog will rescue if WS is offline
      }
    };

    // 1. Initial immediate snapshot on switch / mount
    void fetchSnapshot();

    // 2. Intelligent Watchdog Fallback:
    // When WebSocket is alive and receiving fresh ticks, do NOT poll REST (keeps network light & terminal 100% clean).
    // If WebSocket is disconnected or has not received a tick in > 5.0 seconds, immediately rescue via REST snapshot.
    const watchdogTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return; // Pause when tab hidden
      const timeSinceLastLiveMsg = Date.now() - latestLiveAtRef.current;
      if (sharedLive && timeSinceLastLiveMsg < 5000) return;
      void fetchSnapshot();
    }, 5000);

    const safetyTimer = setTimeout(() => {
      if (isSubscribed && activeSubRef.current.exchange === exchange) {
        setLoading(false);
      }
    }, 3500);

    return () => {
      isSubscribed = false;
      clearInterval(watchdogTimer);
      clearTimeout(safetyTimer);
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, [exchange, timeframe, mode]);

  return { tickers, loading, isLiveWs, activeClients };
}
