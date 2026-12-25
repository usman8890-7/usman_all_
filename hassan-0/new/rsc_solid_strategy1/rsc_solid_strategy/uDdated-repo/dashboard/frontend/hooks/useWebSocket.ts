'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuthOptional } from '@/context/AuthContext';

type WsMessage =
  | { type: 'connected'; message: string }
  | { type: 'prices'; data: Record<string, number>; timestamp: string }
  | { type: 'ticker_update'; symbol: string; price: number; timestamp?: string | number }
  | { type: 'pong' }
  | { type: 'subscribed'; symbols: string[] };

interface UseWebSocketReturn {
  prices: Record<string, number>;
  connected: boolean;
  lastUpdate: string;
  subscribe: (symbols: string[]) => void;
  ping: () => void;
}

export function useWebSocket(customUrl?: string): UseWebSocketReturn {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState('');
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const auth = useAuthOptional();
  const token = auth?.accessToken;

  // Compute WebSocket URL dynamically based on the current window location
  const getWsUrl = useCallback(() => {
    let finalUrl = '';
    if (customUrl) {
      finalUrl = customUrl;
    } else {
      const envApiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (envApiUrl) {
        const cleanHost = envApiUrl.replace(/^https?:\/\//, '');
        const isInternalHost = cleanHost.includes('backend') || cleanHost.includes('worker') || cleanHost.includes('postgres') || cleanHost.includes('redis');
        if (!isInternalHost) {
          const wsProtocol = envApiUrl.startsWith('https:') ? 'wss:' : 'ws:';
          finalUrl = `${wsProtocol}//${cleanHost}/ws/live`;
        }
      }
      if (!finalUrl) {
        if (typeof window === 'undefined') {
          finalUrl = 'ws://localhost:8080/ws/live';
        } else {
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          if (window.location.port === '3005') {
            finalUrl = `${protocol}//${window.location.hostname}:8080/ws/live`;
          } else {
            finalUrl = `${protocol}//${window.location.host}/ws/live`;
          }
        }
      }
    }
    if (token) {
      finalUrl += `?token=${encodeURIComponent(token)}`;
    }
    return finalUrl;
  }, [customUrl, token]);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      const wsUrl = getWsUrl();
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnected(true);
        // Subscribe to default symbols on connect
        const symbols = process.env.NEXT_PUBLIC_LIGHT_MODE === '1'
          ? ['BTCUSDT', 'ETHUSDT']
          : ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT'];
        ws.send(JSON.stringify({ type: 'subscribe', symbols }));
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const msg: WsMessage = JSON.parse(event.data);
          if (msg.type === 'prices') {
            setPrices((prev) => ({ ...prev, ...msg.data }));
            setLastUpdate(msg.timestamp);
          } else if (msg.type === 'ticker_update' && msg.symbol && Number.isFinite(Number(msg.price))) {
            setPrices((prev) => ({ ...prev, [msg.symbol.toUpperCase()]: Number(msg.price) }));
            setLastUpdate(String(msg.timestamp || new Date().toISOString()));
          }
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnected(false);
        wsRef.current = null;
        // Auto-reconnect after 3 seconds
        const delay = process.env.NEXT_PUBLIC_LIGHT_MODE === '1' ? 5000 : 1000;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // WebSocket creation failed (e.g. SSR), retry
      reconnectTimerRef.current = setTimeout(connect, 5000);
    }
  }, [getWsUrl]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  const subscribe = useCallback((symbols: string[]) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', symbols }));
    }
  }, []);

  const ping = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'ping' }));
    }
  }, []);

  return { prices, connected, lastUpdate, subscribe, ping };
}
