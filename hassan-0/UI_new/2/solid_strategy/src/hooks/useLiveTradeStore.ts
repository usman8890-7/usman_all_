import { useState, useEffect, useCallback } from 'react';

export interface LiveDeployment {
  id: string;
  botName: string;
  strategyName: string;
  exchange: string;
  pair: string;
  capital: string;
  deployedAt: string;
  status: 'running' | 'paused' | 'stopped';
  livePnl: number;
  livePnlPct: number;
  trades: number;
  winRate: number;
  deployedFrom: 'paper' | 'direct';
}

const STORAGE_KEY = 'tradex_live_deployments';

function loadDeployments(): LiveDeployment[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveDeployments(deployments: LiveDeployment[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(deployments));
  } catch {
    // ignore
  }
}

let globalDeployments = loadDeployments();
const listeners: Set<() => void> = new Set();

function notify() {
  saveDeployments(globalDeployments);
  listeners.forEach((fn) => fn());
}

export function useLiveTradeStore() {
  const [deployments, setDeployments] = useState<LiveDeployment[]>(globalDeployments);

  useEffect(() => {
    const listener = () => setDeployments([...globalDeployments]);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  const addDeployment = useCallback((deployment: Omit<LiveDeployment, 'id' | 'deployedAt'>) => {
    const newDeployment: LiveDeployment = {
      ...deployment,
      id: Math.random().toString(36).substring(2, 9),
      deployedAt: new Date().toISOString(),
    };
    globalDeployments = [newDeployment, ...globalDeployments];
    notify();
    return newDeployment;
  }, []);

  const updateDeployment = useCallback((id: string, updates: Partial<LiveDeployment>) => {
    globalDeployments = globalDeployments.map((d) => (d.id === id ? { ...d, ...updates } : d));
    notify();
  }, []);

  const clearDeployments = useCallback(() => {
    globalDeployments = [];
    notify();
  }, []);

  return {
    deployments,
    addDeployment,
    updateDeployment,
    clearDeployments,
  };
}