import { useState, useEffect, useCallback } from 'react';

export interface PaperTradePosition {
  id: string;
  strategyId: string;
  strategyName: string;
  pair: string;
  side: 'BUY' | 'SELL';
  entryPrice: number;
  currentPrice: number;
  amount: number;
  leverage: number;
  pnl: number;
  pnlPct: number;
  openedAt: string;
  status: 'open' | 'closed';
}

export interface PaperTradeEntry {
  id: string;
  strategyId: string;
  date: string;
  side: 'BUY' | 'SELL';
  pair: string;
  price: number;
  amount: number;
  pnl: number;
  pnlPct: number;
  status: 'win' | 'loss';
  reason: string;
}

export interface PaperTradeNotification {
  id: string;
  date: string;
  type: 'position_closed' | 'simulation_started' | 'simulation_stopped' | 'milestone';
  title: string;
  message: string;
  pnl: number;
  pnlPct: number;
  status: 'win' | 'loss' | 'info';
  read: boolean;
}

export interface PaperTradeAccount {
  balance: number;
  startingBalance: number;
  totalPnl: number;
  totalPnlPct: number;
  totalTrades: number;
  winRate: number;
  activeStrategyId: string | null;
  activeStrategyName: string | null;
}

const STORAGE_KEY = 'tradex_paper_trade';

const DEFAULT_ACCOUNT: PaperTradeAccount = {
  balance: 0,
  startingBalance: 0,
  totalPnl: 0,
  totalPnlPct: 0,
  totalTrades: 0,
  winRate: 0,
  activeStrategyId: null,
  activeStrategyName: null,
};

function loadAccount(): PaperTradeAccount {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY + '_account');
    return raw ? JSON.parse(raw) : { ...DEFAULT_ACCOUNT };
  } catch {
    return { ...DEFAULT_ACCOUNT };
  }
}

function loadPositions(): PaperTradePosition[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY + '_positions');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadTrades(): PaperTradeEntry[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY + '_trades');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadNotifications(): PaperTradeNotification[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY + '_notifications');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

let globalAccount = loadAccount();
let globalPositions: PaperTradePosition[] = loadPositions();
let globalTrades: PaperTradeEntry[] = loadTrades();
let globalNotifications: PaperTradeNotification[] = loadNotifications();
const listeners: Set<() => void> = new Set();
let simulationInterval: ReturnType<typeof setInterval> | null = null;

function notify() {
  sessionStorage.setItem(STORAGE_KEY + '_account', JSON.stringify(globalAccount));
  sessionStorage.setItem(STORAGE_KEY + '_positions', JSON.stringify(globalPositions));
  sessionStorage.setItem(STORAGE_KEY + '_trades', JSON.stringify(globalTrades));
  sessionStorage.setItem(STORAGE_KEY + '_notifications', JSON.stringify(globalNotifications));
  listeners.forEach((fn) => fn());
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function addNotification(
  type: PaperTradeNotification['type'],
  title: string,
  message: string,
  pnl: number,
  pnlPct: number,
  status: PaperTradeNotification['status']
) {
  const notif: PaperTradeNotification = {
    id: generateId(),
    date: new Date().toISOString(),
    type,
    title,
    message,
    pnl,
    pnlPct,
    status,
    read: false,
  };
  globalNotifications = [notif, ...globalNotifications].slice(0, 50); // Keep last 50
}

const PAIRS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT'];
const REASONS = ['RSI Cross', 'MACD Signal', 'TP Hit', 'Stop Loss', 'EMA Crossover', 'Signal Trigger', 'Manual Close'];

function simulatePriceChange(current: number): number {
  const change = (Math.random() - 0.48) * 0.02;
  return Math.max(current * (1 + change), current * 0.9);
}

function startSimulation() {
  if (simulationInterval) return;
  simulationInterval = setInterval(() => {
    let changed = false;
    globalPositions = globalPositions.map((pos) => {
      if (pos.status !== 'open') return pos;
      const newPrice = simulatePriceChange(pos.currentPrice);
      const entryValue = pos.entryPrice * pos.amount;
      const currentValue = newPrice * pos.amount;
      const rawPnl = pos.side === 'BUY' ? currentValue - entryValue : entryValue - currentValue;
      const pnl = rawPnl * pos.leverage;
      const pnlPct = (pnl / entryValue) * 100;

      // Auto-close on extreme moves
      if (pnlPct >= 15 || pnlPct <= -10) {
        const reason = pnl >= 0 ? 'TP Hit' : 'Stop Loss';
        const trade: PaperTradeEntry = {
          id: generateId(),
          strategyId: pos.strategyId,
          date: new Date().toISOString(),
          side: pos.side,
          pair: pos.pair,
          price: newPrice,
          amount: pos.amount,
          pnl,
          pnlPct,
          status: pnl >= 0 ? 'win' : 'loss',
          reason,
        };
        globalTrades = [trade, ...globalTrades];
        globalAccount.balance += pnl;
        globalAccount.totalTrades += 1;
        globalAccount.totalPnl += pnl;

        // 🔔 Notification on auto-close
        const emoji = pnl >= 0 ? '🎯' : '🛑';
        addNotification(
          'position_closed',
          `${pos.pair} Position Closed`,
          `${pos.side} ${pos.pair} closed via ${reason} with ${pnl >= 0 ? 'profit' : 'loss'}`,
          pnl,
          pnlPct,
          pnl >= 0 ? 'win' : 'loss'
        );

        // Milestone check
        const newBalance = globalAccount.balance;
        if (newBalance >= 10500 && globalAccount.totalPnl > 400) {
          const lastMilestone = globalNotifications.find((n) => n.type === 'milestone');
          if (!lastMilestone || Date.now() - new Date(lastMilestone.date).getTime() > 60000) {
            addNotification(
              'milestone',
              '🏆 +5% Milestone Hit!',
              `Portfolio crossed $${newBalance.toFixed(0)} — ${((newBalance - globalAccount.startingBalance) / globalAccount.startingBalance * 100).toFixed(1)}% total return`,
              globalAccount.totalPnl,
              globalAccount.totalPnlPct,
              'win'
            );
          }
        }

        const allTrades = globalTrades.filter((t) => t.strategyId === pos.strategyId);
        const wins = allTrades.filter((t) => t.status === 'win').length;
        globalAccount.winRate = allTrades.length > 0 ? Math.round((wins / allTrades.length) * 100) : 0;
        changed = true;
        return { ...pos, currentPrice: newPrice, pnl, pnlPct, status: 'closed' };
      }
      changed = true;
      return { ...pos, currentPrice: newPrice, pnl, pnlPct };
    });

    if (changed) {
      globalAccount.totalPnlPct = ((globalAccount.balance - globalAccount.startingBalance) / globalAccount.startingBalance) * 100;
      notify();
    }
  }, 2000);
}

function stopSimulation() {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
}

export function usePaperTradeStore() {
  const [account, setAccount] = useState<PaperTradeAccount>(globalAccount);
  const [positions, setPositions] = useState<PaperTradePosition[]>(globalPositions);
  const [trades, setTrades] = useState<PaperTradeEntry[]>(globalTrades);
  const [notifications, setNotifications] = useState<PaperTradeNotification[]>(globalNotifications);

  useEffect(() => {
    const listener = () => {
      setAccount({ ...globalAccount });
      setPositions([...globalPositions]);
      setTrades([...globalTrades]);
      setNotifications([...globalNotifications]);
    };
    listeners.add(listener);
    const handleWiped = () => {
      globalAccount = { ...DEFAULT_ACCOUNT, balance: 0, startingBalance: 0 };
      globalPositions = [];
      globalTrades = [];
      globalNotifications = [];
      notify();
    };
    window.addEventListener('paper_trading_wiped', handleWiped);

    return () => {
      listeners.delete(listener);
      window.removeEventListener('paper_trading_wiped', handleWiped);
    };
  }, []);

  const startPaperTrading = useCallback((strategyId: string, strategyName: string) => {
    globalAccount = { ...DEFAULT_ACCOUNT, activeStrategyId: strategyId, activeStrategyName: strategyName };
    globalPositions = [];
    globalTrades = [];
    notify();

    addNotification(
      'simulation_started',
      'Paper Trading Started',
      `Simulation started for "${strategyName}" with $10,000 virtual balance`,
      0,
      0,
      'info'
    );

    const initialPositions: PaperTradePosition[] = [
      {
        id: generateId(),
        strategyId,
        strategyName,
        pair: 'BTC/USDT',
        side: 'BUY',
        entryPrice: 84200,
        currentPrice: 84750,
        amount: 0.03,
        leverage: 3,
        pnl: 49.5,
        pnlPct: 1.96,
        openedAt: new Date().toISOString(),
        status: 'open',
      },
      {
        id: generateId(),
        strategyId,
        strategyName,
        pair: 'ETH/USDT',
        side: 'BUY',
        entryPrice: 3200,
        currentPrice: 3140,
        amount: 0.5,
        leverage: 2,
        pnl: -60,
        pnlPct: -3.75,
        openedAt: new Date(Date.now() - 1800000).toISOString(),
        status: 'open',
      },
    ];
    globalPositions = initialPositions;
    notify();
    startSimulation();
  }, []);

  const stopPaperTrading = useCallback(() => {
    stopSimulation();
    let finalPnl = 0;
    let finalTrades = 0;
    globalPositions = globalPositions.map((p) => {
      if (p.status === 'closed') return p;
      const trade: PaperTradeEntry = {
        id: generateId(),
        strategyId: p.strategyId,
        date: new Date().toISOString(),
        side: p.side,
        pair: p.pair,
        price: p.currentPrice,
        amount: p.amount,
        pnl: p.pnl,
        pnlPct: p.pnlPct,
        status: p.pnl >= 0 ? 'win' : 'loss',
        reason: 'Manual Close',
      };
      globalTrades = [trade, ...globalTrades];
      globalAccount.balance += p.pnl;
      globalAccount.totalTrades += 1;
      globalAccount.totalPnl += p.pnl;
      finalPnl += p.pnl;
      finalTrades += 1;
      return { ...p, status: 'closed' };
    });
    const wins = globalTrades.filter((t) => t.status === 'win').length;
    globalAccount.winRate = globalTrades.length > 0 ? Math.round((wins / globalTrades.length) * 100) : 0;
    globalAccount.totalPnlPct = ((globalAccount.balance - globalAccount.startingBalance) / globalAccount.startingBalance) * 100;

    addNotification(
      'simulation_stopped',
      'Paper Trading Stopped',
      `Simulation ended. Final P&L: ${globalAccount.totalPnl >= 0 ? '+' : ''}$${globalAccount.totalPnl.toFixed(2)} | ${globalAccount.totalTrades} total trades`,
      globalAccount.totalPnl,
      globalAccount.totalPnlPct,
      globalAccount.totalPnl >= 0 ? 'win' : 'loss'
    );

    globalAccount.activeStrategyId = null;
    globalAccount.activeStrategyName = null;
    notify();
  }, []);

  const resetPaperTrading = useCallback((initialAmount?: number) => {
    stopSimulation();
    const baseAmount = typeof initialAmount === 'number' ? initialAmount : (globalAccount.startingBalance || 0);
    globalAccount = {
      balance: baseAmount,
      startingBalance: baseAmount,
      totalPnl: 0,
      totalPnlPct: 0,
      totalTrades: 0,
      winRate: 0,
      activeStrategyId: null,
      activeStrategyName: null,
    };
    globalPositions = [];
    globalTrades = [];
    globalNotifications = [];
    notify();
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    globalNotifications = globalNotifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    notify();
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    globalNotifications = globalNotifications.map((n) => ({ ...n, read: true }));
    notify();
  }, []);

  const clearNotifications = useCallback(() => {
    globalNotifications = [];
    notify();
  }, []);

  const isActive = globalAccount.activeStrategyId !== null;
  const unreadCount = globalNotifications.filter((n) => !n.read).length;

  return {
    account,
    positions,
    trades,
    notifications,
    isActive,
    unreadCount,
    startPaperTrading,
    stopPaperTrading,
    resetPaperTrading,
    activatePaperBalance: (amount: number) => {
      globalAccount = {
        ...globalAccount,
        balance: amount,
        startingBalance: amount,
        totalPnl: 0,
        totalPnlPct: 0,
        totalTrades: 0,
        winRate: 0,
      };
      notify();
    },
    refillBalance: (amount: number) => {
      if (amount <= 0) return;
      globalAccount = {
        ...globalAccount,
        balance: Math.round(((globalAccount.balance || 0) + amount) * 100) / 100,
        startingBalance: Math.round(((globalAccount.startingBalance || 0) + amount) * 100) / 100,
      };
      notify();
    },
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  };
}