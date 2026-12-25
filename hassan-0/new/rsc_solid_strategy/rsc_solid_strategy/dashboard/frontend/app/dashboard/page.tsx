'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { dashboardApi, settingsApi, botsApi } from '@/lib/api';
import { triggerToast } from '@/context/ToastContext';
import { triggerConfirm } from '@/context/ConfirmContext';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useTrading } from '@/context/TradingContext';
import { useUserProfile } from '@/context/UserProfileContext';
import { useBacktestOptional } from '@/context/BacktestContext';
import { PnlCounter } from '@/components/dashboard/PnlCounter';
import dynamic from 'next/dynamic';
import { fmt } from '@/lib/utils';
import type { MatrixDeployConfig } from '@/lib/pairBotConfig';
import { Activity, DollarSign, Target, TrendingUp, Settings, Layout, Eye, EyeOff, RotateCcw, ChevronUp, ChevronDown, Move, X, Percent } from 'lucide-react';
import { ApiRiskPanel } from '@/components/dashboard/ApiRiskPanel';
import { OpenPositionsTracker } from '@/components/dashboard/OpenPositionsTracker';
import { TradeHistoryLedger } from '@/components/dashboard/TradeHistoryLedger';

const CoinTimeframeMatrix = dynamic(
  () => import('@/components/dashboard/CoinTimeframeMatrix').then(m => ({ default: m.CoinTimeframeMatrix })),
  { ssr: false, loading: () => <div style={{ height: 240, background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border-color)' }} /> }
);

const BotDeploymentFactory = dynamic(
  () => import('@/components/dashboard/BotDeploymentFactory').then(m => ({ default: m.BotDeploymentFactory })),
  { ssr: false, loading: () => <div style={{ height: 240, background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border-color)' }} /> }
);


interface WidgetItem {
  id: string;
  title: string;
  width: 'full' | 'half' | 'third' | 'two-thirds' | 'custom';
  visible: boolean;
  width_pct?: number;
  height_px?: number;
  accent_color?: string;
}

const DEFAULT_LAYOUT: WidgetItem[] = [
  { id: 'pnl_hud', title: 'Real-Time P&L HUD', width: 'full', visible: true, accent_color: '#6366f1' },
  { id: 'stats_grid', title: 'Stat Cards Grid', width: 'full', visible: true, accent_color: '#10b981' },
  { id: 'api_risk', title: 'API & Risk Manager', width: 'half', visible: true, accent_color: '#0ea5e9' },
  { id: 'bot_factory', title: 'Bot Deployment Factory', width: 'half', visible: true, accent_color: '#8b5cf6' },
  { id: 'positions', title: 'Open Positions Tracker', width: 'full', visible: true, accent_color: '#f59e0b' },
  { id: 'ledger', title: 'Trade History Ledger', width: 'full', visible: true, accent_color: '#ec4899' },
];

function priceDistancePct(entry: any, target: any): number {
  const entryNum = Number(entry);
  const targetNum = Number(target);
  if (!entryNum || !Number.isFinite(entryNum) || !Number.isFinite(targetNum)) return 0;
  return Math.abs(targetNum - entryNum) / Math.abs(entryNum) * 100;
}

function openDuration(openedAt?: string): string {
  if (!openedAt) return '—';
  const openedMs = new Date(openedAt).getTime();
  if (!Number.isFinite(openedMs)) return '—';
  const totalMinutes = Math.floor(Math.max(0, Date.now() - openedMs) / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = totalMinutes % 60;
  const label = days > 0 ? `${days}d ${hours}h ${mins}m` : hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  return label.replace(/\b0+(\d+)([dhm])\b/g, '$1$2');
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { prices, connected: wsConnected, subscribe } = useWebSocket();
  const { displayBalance, mode, marketType, setFromSettings, setFromBalance, allBalances } = useTrading();
  const { activeProfile } = useUserProfile();
  const backtest = useBacktestOptional();
  const [matrixConfig, setMatrixConfig] = useState<MatrixDeployConfig | null>(null);
  const dashboardRequestSeq = useRef(0);
  const balanceRefreshInFlight = useRef(false);
  const activeBalanceKeyRef = useRef(`${mode}:${marketType}`);
  const [balanceRefreshing, setBalanceRefreshing] = useState(false);
  const wsSubscribeKeyRef = useRef('');
  // ── Mode-switch performance: pause polling for 800ms after a mode change ─────
  // Prevents the in-flight 2-second poll from overwriting freshly-switched data.
  const pollPausedUntilRef = useRef<number>(0);
  // Debounce guard: prevent rapid event bursts from firing multiple loadDashboard calls.
  const loadDashboardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modal states for interactive stats cards
  const [activeModal, setActiveModal] = useState<'balance' | 'winrate' | 'positions' | 'pnl' | 'bots' | null>(null);
  const [customBalanceInput, setCustomBalanceInput] = useState('');
  const [updatingBalance, setUpdatingBalance] = useState(false);
  const [togglingBotId, setTogglingBotId] = useState<number | null>(null);
  const [closingPositionId, setClosingPositionId] = useState<number | null>(null);

  // Layout customizer state
  const [layout, setLayout] = useState<WidgetItem[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const reqSeq = ++dashboardRequestSeq.current;
    try {
      const { data } = await dashboardApi.getDashboard();
      if (reqSeq !== dashboardRequestSeq.current) return;
      setDashboard(data);
      setFromSettings(data.settings);
      setFromBalance(data.balance);
      const selectedMode = data.settings?.mode || mode;
      const selectedMarket = data.settings?.market_type || marketType;
      const selectedExchange = data.settings?.exchange || 'binance';
      const hasSelectedKeys = selectedMode === 'paper'
        || !!data.settings?.has_keys
        || !!data.settings?.saved_keys_status?.[selectedExchange]?.[selectedMode];
      const needsDirectBalance = selectedMode !== 'paper'
        && hasSelectedKeys
        && !balanceRefreshInFlight.current
        && (!data.balance?.connected || data.balance?.mode !== selectedMode || data.balance?.market_type !== selectedMarket);
      if (needsDirectBalance) {
        balanceRefreshInFlight.current = true;
        setBalanceRefreshing(true);
        settingsApi.deployBalance({
          exchange: selectedExchange,
          mode: selectedMode,
          market_type: selectedMarket,
        })
          .then(({ data: balanceData }) => {
            const merged = { ...balanceData, mode: selectedMode, market_type: selectedMarket };
            if (activeBalanceKeyRef.current !== `${selectedMode}:${selectedMarket}`) return;
            setFromBalance(merged);
            window.dispatchEvent(new CustomEvent('dashboard-fast-balance', { detail: merged }));
          })
          .catch((err) => {
            console.warn(err.message || 'Failed to fetch selected balance');
            const emptyBalance = {
              connected: false,
              has_keys: false,
              mode: selectedMode,
              market_type: selectedMarket,
              total_balance: 0,
              free_balance: 0,
              used_balance: 0,
            };
            if (activeBalanceKeyRef.current === `${selectedMode}:${selectedMarket}`) {
              setFromBalance(emptyBalance);
              window.dispatchEvent(new CustomEvent('dashboard-fast-balance', { detail: emptyBalance }));
            }
            setBalanceRefreshing(false);
          })
          .finally(() => {
            balanceRefreshInFlight.current = false;
          });
      } else if (data.balance?.connected && data.balance?.total_balance != null) {
        setBalanceRefreshing(false);
      }
    } catch (e: any) {
      console.warn(e.message || 'Failed to load dashboard');
    } finally {
      if (reqSeq === dashboardRequestSeq.current) setLoading(false);
    }
  }, [mode, marketType, setFromSettings, setFromBalance]);

  useEffect(() => {
    activeBalanceKeyRef.current = `${mode}:${marketType}`;
  }, [mode, marketType]);

  useEffect(() => {
    loadDashboard();
    const backtestRunning = backtest?.state.status === 'running'
      || backtest?.state.status === 'pending'
      || backtest?.spotState.status === 'running'
      || backtest?.spotState.status === 'pending';
    const pollMs = process.env.NEXT_PUBLIC_LIGHT_MODE === '1' || backtestRunning ? 10000 : 2000;
    const interval = setInterval(() => {
      // Skip poll if we're in the mode-switch pause window (prevents stale data overwrite).
      if (Date.now() < pollPausedUntilRef.current) return;
      loadDashboard();
    }, pollMs);
    return () => clearInterval(interval);
  }, [loadDashboard, activeProfile.id, backtest?.state.status, backtest?.spotState.status]);

  // Listen to window-level custom events to toggle/reset layout from top bar
  useEffect(() => {
    const handleToggle = () => setIsEditing(prev => !prev);
    const handleReset = async () => {
      const confirmed = await triggerConfirm({
        title: 'Reset Layout',
        message: 'Reset dashboard layout to default configuration?',
        confirmText: 'Reset Layout',
        cancelText: 'Cancel',
        type: 'warning',
      });
      if (confirmed) {
        saveLayout(DEFAULT_LAYOUT);
        setIsEditing(false);
      }
    };
    const handleForce = () => {
      loadDashboard();
    };
    const handleTradingViewChange = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      const nextMode = detail.mode || mode;
      const nextMarketType = detail.marketType || marketType;

      // ── Immediately update tracking state ─────────────────────────────────
      activeBalanceKeyRef.current = `${nextMode}:${nextMarketType}`;
      balanceRefreshInFlight.current = false;
      setBalanceRefreshing(nextMode !== 'paper');

      // ── Pause the polling interval for 800ms ──────────────────────────────
      // This prevents the background 2s poll from firing and overwriting the
      // fresh mode-switch response while it's still loading.
      pollPausedUntilRef.current = Date.now() + 800;

      // ── Clear stale data immediately so old mode data doesn't flash ───────
      // Keep loading=true so UI shows skeleton instead of wrong numbers.
      setDashboard(null);
      setLoading(true);

      // ── Debounce: cancel any pending load and fire a fresh one ─────────────
      if (loadDashboardTimerRef.current) clearTimeout(loadDashboardTimerRef.current);
      loadDashboardTimerRef.current = setTimeout(() => {
        loadDashboard();
      }, 50);
    };
    const handleFastBalance = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.mode && detail.market_type && activeBalanceKeyRef.current !== `${detail.mode}:${detail.market_type}`) {
        return;
      }
      balanceRefreshInFlight.current = false;
      setBalanceRefreshing(false);
      setDashboard((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          balance: {
            ...(prev.balance || {}),
            ...detail,
          },
        };
      });
    };
    window.addEventListener('toggle-dashboard-edit-layout', handleToggle);
    window.addEventListener('reset-dashboard-layout', handleReset);
    window.addEventListener('dashboard-force-refresh', handleForce);
    window.addEventListener('dashboard-trading-view-change', handleTradingViewChange);
    window.addEventListener('dashboard-fast-balance', handleFastBalance);
    return () => {
      window.removeEventListener('toggle-dashboard-edit-layout', handleToggle);
      window.removeEventListener('reset-dashboard-layout', handleReset);
      window.removeEventListener('dashboard-force-refresh', handleForce);
      window.removeEventListener('dashboard-trading-view-change', handleTradingViewChange);
      window.removeEventListener('dashboard-fast-balance', handleFastBalance);
      if (loadDashboardTimerRef.current) clearTimeout(loadDashboardTimerRef.current);
    };
  }, [loadDashboard, mode, marketType]);


  useEffect(() => {
    const symbols: string[] = Array.from(new Set<string>((dashboard?.positions || [])
      .map((p: any) => String(p.pair || p.symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, ''))
      .filter((symbol: string) => Boolean(symbol))));
    if (!symbols.length) return;
    const nextKey = symbols.sort().join(',');
    if (nextKey === wsSubscribeKeyRef.current) return;
    wsSubscribeKeyRef.current = nextKey;
    subscribe(symbols);
  }, [dashboard?.positions, subscribe]);

  // Broadcast layout edit state changes to sync layout controls in top bar
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('dashboard-edit-state-changed', { detail: { isEditing } }));
  }, [isEditing]);

  // Load layout from backend SQLite DB (with fallback to DEFAULT_LAYOUT)
  useEffect(() => {
    const fetchLayout = async () => {
      try {
        const { data } = await settingsApi.getLayout();
        const parsed = data.layout as WidgetItem[] | null;
        if (parsed && Array.isArray(parsed)) {
          const merged = DEFAULT_LAYOUT.map(def => {
            const match = parsed.find(p => p.id === def.id);
            if (match) {
              if (def.id === 'positions') {
                return { ...def, ...match, width: 'full' as const, width_pct: undefined };
              }
              return { ...def, ...match };
            }
            return def;
          }).filter(w => w.id !== 'matrix');
          setLayout(merged);
        } else {
          setLayout(DEFAULT_LAYOUT.filter(w => w.id !== 'matrix'));
        }
      } catch (err) {
        console.warn('Failed to load layout from backend, falling back to local defaults', err);
        setLayout(DEFAULT_LAYOUT.filter(w => w.id !== 'matrix'));
      }
    };
    fetchLayout();
  }, [activeProfile.id]);

  const saveLayout = async (newLayout: WidgetItem[]) => {
    setLayout(newLayout);
    try {
      await settingsApi.saveLayout(newLayout);
    } catch (err) {
      console.warn('Failed to save layout to backend', err);
    }
  };

  const positions = (dashboard?.positions || []).map((p: any) => {
    const pair = String(p.pair || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const mt = String(p.market_type || 'futures').toLowerCase();
    const scopedLivePrice = Number(prices[`${mt.toUpperCase()}:${pair}`] || 0);
    const mark = Number(scopedLivePrice || p.mark_price || p.entry_price || 0);
    const entry = Number(p.entry_price || 0);
    const qty = Number(p.size || 0);
    const sl = Number(p.stop_loss || 0);
    const isLong = String(p.side || p.direction || '').toUpperCase() !== 'SHORT';
    const unrealized = scopedLivePrice > 0 && entry > 0 && qty > 0 && mark > 0
      ? (isLong ? (mark - entry) * qty : (entry - mark) * qty)
      : Number(p.unrealized_pnl || 0);
    const notional = entry * qty;
    const riskAmount = sl > 0 && qty > 0 ? Math.abs(entry - sl) * qty : 0;
    return {
      ...p,
      mark_price: mark || p.mark_price,
      unrealized_pnl: Math.round(unrealized * 100) / 100,
      unrealized_pnl_pct: notional > 0 ? Math.round((unrealized / notional) * 10000) / 100 : (p.unrealized_pnl_pct || 0),
      unrealized_rr: riskAmount > 0 ? Math.round((unrealized / riskAmount) * 10000) / 10000 : (p.unrealized_rr || 0),
    };
  });

  const runningPnlUsd = Math.round(positions.reduce((sum: number, p: any) => sum + Number(p.unrealized_pnl || 0), 0) * 100) / 100;
  const runningPnlRr = Math.round(positions.reduce((sum: number, p: any) => sum + Number(p.unrealized_rr || 0), 0) * 10000) / 10000;

  const currentHasKeys = mode === 'paper'
    || !!dashboard?.settings?.has_keys
    || !!dashboard?.settings?.saved_keys_status?.[dashboard?.settings?.exchange || 'binance']?.[mode];
  const showBalanceLoading = balanceRefreshing && mode !== 'paper' && currentHasKeys && !displayBalance.showLive;
  const showBalanceStats = mode === 'paper' || displayBalance.showLive;

  const closedTrades = (dashboard?.trades || []).filter((t: any) => t.status === 'WIN' || t.status === 'LOSS');
  const winTrades = closedTrades.filter((t: any) => t.status === 'WIN');
  const winRatePct = closedTrades.length > 0 ? (winTrades.length / closedTrades.length) * 100 : 0.0;

  const activeSummary = dashboard?.mode_summaries?.find((s: any) => s.mode === mode);
  const displayWins = activeSummary ? Number(activeSummary.win_trades || 0) : winTrades.length;
  const displayLosses = activeSummary ? Number(activeSummary.loss_trades || 0) : (closedTrades.length - winTrades.length);
  const displayWinRate = activeSummary ? Number(activeSummary.win_rate || 0) : winRatePct;

  const stats = [
    {
      label: 'Account Balance',
      value: showBalanceLoading ? 'Loading' : showBalanceStats ? fmt.usdPlain(displayBalance.total) : '$0.00',
      sub: showBalanceLoading
        ? 'Fetching live balance...'
        : showBalanceStats
        ? `Available: ${fmt.usdPlain(displayBalance.free)}`
        : 'API Credentials Needed',
      icon: DollarSign,
      color: showBalanceLoading ? 'var(--warning)' : showBalanceStats ? 'var(--accent)' : 'var(--text-muted)',
      accent: showBalanceLoading ? 'rgba(245,158,11,0.15)' : showBalanceStats ? 'rgba(96,165,250,0.15)' : 'rgba(123,147,184,0.1)',
      actionType: undefined,
      warning: !showBalanceStats && !showBalanceLoading,
      loading: showBalanceLoading,
    },
    {
      label: 'Win Rate',
      value: showBalanceLoading ? 'Loading' : showBalanceStats && (displayWins + displayLosses) > 0 ? `${displayWinRate.toFixed(1)}%` : '0.0%',
      sub: showBalanceLoading
        ? 'Waiting for account sync...'
        : showBalanceStats && (displayWins + displayLosses) > 0
        ? `${displayWins} Won / ${displayLosses} Lost`
        : showBalanceStats ? 'No Trades Recorded' : 'Credentials Needed',
      icon: Percent,
      color: showBalanceLoading ? 'var(--warning)' : '#f59e0b',
      accent: 'rgba(245,158,11,0.15)',
      actionType: 'winrate',
      warning: !showBalanceStats && !showBalanceLoading,
      loading: showBalanceLoading,
    },
    {
      label: 'Open Positions',
      value: String(positions.length || dashboard?.total_open || 0),
      sub: `${fmt.usd(runningPnlUsd)} open P&L`,
      icon: Activity,
      color: 'var(--warning)',
      accent: 'rgba(245,158,11,0.15)',
      actionType: 'positions',
    },
    {
      label: 'Running P&L',
      value: fmt.usd(runningPnlUsd),
      sub: `${positions.length || dashboard?.total_open || 0} open trades tracked`,
      icon: TrendingUp,
      color: runningPnlUsd >= 0 ? 'var(--profit)' : 'var(--loss)',
      accent: runningPnlUsd >= 0 ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)',
      actionType: 'pnl',
    },
    {
      label: 'Active Bots',
      value: (() => {
        const activeSummary = (dashboard?.mode_summaries || []).find((s: any) => s.mode === mode);
        if (activeSummary) {
          return String(activeSummary.running_bots);
        }
        return String((dashboard?.bots || []).filter((b: any) => b.is_running).length);
      })(),
      sub: (() => {
        const activeSummary = (dashboard?.mode_summaries || []).find((s: any) => s.mode === mode);
        if (activeSummary) {
          return `of ${activeSummary.total_bots} deployed`;
        }
        return `of ${(dashboard?.bots || []).length} deployed`;
      })(),
      icon: Target,
      color: 'var(--profit)',
      accent: 'rgba(34,197,94,0.15)',
      actionType: 'bots',
    },
  ];

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    setDraggedId(id);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;

    const draggedIdx = layout.findIndex(w => w.id === draggedId);
    const targetIdx = layout.findIndex(w => w.id === targetId);

    const newLayout = [...layout];
    const [removed] = newLayout.splice(draggedIdx, 1);
    newLayout.splice(targetIdx, 0, removed);
    setLayout(newLayout); // live swap visual
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    saveLayout(layout);
    setDraggedId(null);
  };

  // Direct quick-move buttons for robust pointer ordering
  const moveWidget = (id: string, direction: 'up' | 'down') => {
    const idx = layout.findIndex(w => w.id === id);
    if (idx === -1) return;
    const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= layout.length) return;

    const newLayout = [...layout];
    const [removed] = newLayout.splice(idx, 1);
    newLayout.splice(nextIdx, 0, removed);
    saveLayout(newLayout);
  };

  const changeWidgetWidth = (id: string, width: WidgetItem['width']) => {
    const next = layout.map(w => w.id === id ? { ...w, width, width_pct: undefined } : w);
    saveLayout(next);
  };

  const toggleVisibility = (id: string, visible: boolean) => {
    const next = layout.map(w => w.id === id ? { ...w, visible } : w);
    saveLayout(next);
  };

  const changeWidgetAccent = (id: string, accentColor: string) => {
    const next = layout.map(w => w.id === id ? { ...w, accent_color: accentColor } : w);
    saveLayout(next);
  };

  const changeWidgetDimensions = (id: string, widthPct?: number, heightPx?: number) => {
    const next = layout.map(w => {
      if (w.id === id) {
        return {
          ...w,
          width_pct: widthPct != null ? Math.min(100, Math.max(20, widthPct)) : w.width_pct,
          height_px: heightPx != null ? Math.max(150, heightPx) : w.height_px,
          width: 'custom' as any,
        };
      }
      return w;
    });
    saveLayout(next);
  };

  const handleResizeMouseDown = (
    e: React.MouseEvent,
    id: string,
    element: HTMLDivElement,
    direction: 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = element.offsetWidth;
    const startHeight = element.offsetHeight;
    const parentWidth = element.parentElement?.offsetWidth || 1;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;

      let newWidthPx = startWidth;
      let newHeightPx = startHeight;

      if (direction.includes('e')) {
        newWidthPx = Math.max(250, startWidth + deltaX);
      } else if (direction.includes('w')) {
        newWidthPx = Math.max(250, startWidth - deltaX);
      }

      if (direction.includes('s')) {
        newHeightPx = Math.max(150, startHeight + deltaY);
      } else if (direction.includes('n')) {
        newHeightPx = Math.max(150, startHeight - deltaY);
      }

      // Convert width to percentage
      const newWidthPct = Math.min(100, Math.max(20, (newWidthPx / parentWidth) * 100));

      // Update layout in state dynamically (live visual updates)
      setLayout(prev =>
        prev.map(w =>
          w.id === id
            ? { ...w, width_pct: newWidthPct, height_px: newHeightPx, width: 'custom' as any }
            : w
        )
      );
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);

      // Persist the finalized dimensions to backend
      setLayout(current => {
        saveLayout(current);
        return current;
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const resetLayout = async () => {
    const confirmed = await triggerConfirm({
      title: 'Reset Layout',
      message: 'Reset dashboard layout to default configuration?',
      confirmText: 'Reset Layout',
      cancelText: 'Cancel',
      type: 'warning',
    });
    if (confirmed) {
      saveLayout(DEFAULT_LAYOUT);
      setIsEditing(false);
    }
  };

  const getWidgetClass = (w: WidgetItem): string => {
    let span = 12;
    if (w.width_pct != null) {
      span = Math.min(12, Math.max(2, Math.round(w.width_pct / 8.33)));
    } else {
      const width = w.width;
      if (width === 'full') span = 12;
      else if (width === 'half') span = 6;
      else if (width === 'third') span = 4;
      else span = 8;
    }
    return `dashboard-widget-item widget-span-${span}`;
  };

  const getWidthStyle = (w: WidgetItem): React.CSSProperties => {
    return {
      height: w.height_px != null ? `${w.height_px}px` : undefined,
    };
  };

  // Render original components based on ID
  const renderWidgetContent = (id: string) => {
    switch (id) {
      case 'pnl_hud':
        return (
          <PnlCounter
            runningUsd={runningPnlUsd}
            runningRr={runningPnlRr}
            positions={positions}
            wsConnected={wsConnected}
            trades={dashboard?.trades || []}
            bots={dashboard?.bots || []}
            mode={mode}
            marketType={marketType}
            balanceTotal={displayBalance.total}
            spotBalance={allBalances?.[mode]?.spot || 0}
            futuresBalance={allBalances?.[mode]?.futures || 0}
            allBalances={allBalances}
            modeSummaries={dashboard?.mode_summaries || []}
          />
        );
      case 'stats_grid':
        return (
          <div className="stats-grid-container">
            {stats.map((s) => {
              const Icon = s.icon;
              const isWarn = 'warning' in s && s.warning;
              const isBalanceLoading = 'loading' in s && s.loading;
              const isInteractive = s.actionType === 'balance';
              return (
                <div
                  key={s.label}
                  onClick={() => !isEditing && isInteractive && setActiveModal(s.actionType as any)}
                  className={isInteractive ? "stats-card-interactive" : ""}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderTop: `2px solid ${isWarn ? 'var(--warning)' : s.color}`,
                    borderRadius: 12,
                    padding: '20px 22px',
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: isEditing ? 'move' : (isInteractive ? 'pointer' : 'default'),
                  }}
                >
                  <div style={{
                    position: 'absolute', top: 0, right: 0,
                    width: 80, height: 80,
                    background: `radial-gradient(circle at top right, ${isWarn ? 'rgba(245,158,11,0.1)' : s.accent}, transparent 70%)`,
                    pointerEvents: 'none',
                  }} />

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 10, fontWeight: 800, color: 'var(--text-muted)',
                        textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>
                        {s.label}
                      </div>
                      <div style={{
                        fontSize: 24, fontWeight: 800, color: isWarn ? 'var(--warning)' : s.color,
                        fontFamily: 'var(--font-mono)', lineHeight: 1, marginBottom: 4,
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>
                        {loading
                          ? <span className="skeleton" style={{ width: 80, height: 20, display: 'block' }} />
                          : isBalanceLoading
                            ? <span className="skeleton" style={{ width: 92, height: 20, display: 'block', borderRadius: 4 }} />
                            : s.value}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {isBalanceLoading && (
                          <span style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: 'var(--warning)',
                            boxShadow: '0 0 10px rgba(245,158,11,0.65)',
                            flexShrink: 0,
                          }} />
                        )}
                        {isWarn && (
                          <span style={{
                            fontSize: 7,
                            fontWeight: 900,
                            background: 'rgba(245,158,11,0.12)',
                            color: 'var(--warning)',
                            border: '1px solid rgba(245,158,11,0.25)',
                            padding: '1px 4px',
                            borderRadius: '3px',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                          }}>
                            Warning
                          </span>
                        )}
                        <span style={{ fontSize: 11, color: isBalanceLoading ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {s.sub}
                        </span>
                      </div>
                    </div>
                    <div style={{
                      width: 40, height: 40, borderRadius: 9, flexShrink: 0,
                      background: isWarn ? 'rgba(245,158,11,0.1)' : s.accent,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Icon size={18} color={isWarn ? 'var(--warning)' : s.color} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      case 'api_risk':
        return <ApiRiskPanel settings={dashboard?.settings} balance={dashboard?.balance} onRefresh={loadDashboard} />;
      case 'positions':
        return <OpenPositionsTracker positions={positions} prices={prices} onRefresh={loadDashboard} />;
      case 'matrix':
        return (
          <CoinTimeframeMatrix
            prices={prices}
            settings={dashboard?.settings}
            onMatrixChange={setMatrixConfig}
            bots={dashboard?.bots || []}
            onRefresh={loadDashboard}
          />
        );
      case 'bot_factory':
        return (
          <BotDeploymentFactory
            bots={dashboard?.bots || []}
            settings={dashboard?.settings}
            matrixConfig={matrixConfig}
            onRefresh={loadDashboard}
          />
        );
      case 'ledger':
        return <TradeHistoryLedger />;
      default:
        return null;
    }
  };

  const hiddenCount = layout.filter(w => !w.visible).length;

  return (
    <div className="page-enter dashboard-mobile-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* ── Hidden Components Restore Bar (Only visible when layout is editing and components are hidden) ── */}
      {isEditing && hiddenCount > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 16px',
          background: 'rgba(245, 158, 11, 0.05)',
          border: '1px solid rgba(245, 158, 11, 0.2)',
          borderRadius: 12,
        }}>
          <span style={{ fontSize: 10, color: 'var(--warning)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Hidden Components:
          </span>
          {layout.map(w => !w.visible && (
            <button
              key={w.id}
              type="button"
              onClick={() => toggleVisibility(w.id, true)}
              style={{
                fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6,
                background: 'var(--bg-card)', border: '1px solid var(--border-color)',
                color: 'var(--text-primary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
                transition: 'all 0.2s',
              }}
            >
              <Eye size={11} color="var(--profit)" /> {w.title}
            </button>
          ))}
        </div>
      )}

      {/* ── Main Layout Container (Elite 12-Column Responsive Grid) ── */}
      <div className="dashboard-layout-container" style={{
        width: '100%',
      }}>
        {layout
          .filter(w => w.visible)
          .map((w, idx) => {
            const widthStyle = getWidthStyle(w);
            return (
              <div
                key={w.id}
                draggable={isEditing}
                onDragStart={(e) => handleDragStart(e, w.id)}
                onDragOver={(e) => handleDragOver(e, w.id)}
                onDrop={handleDrop}
                className={getWidgetClass(w)}
                style={{
                  ...widthStyle,
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  border: isEditing
                    ? `2px dashed ${w.accent_color || 'var(--accent)'}`
                    : 'none',
                  boxShadow: undefined,
                  borderRadius: 14,
                  padding: isEditing ? 8 : 0,
                  background: isEditing ? `${w.accent_color || 'var(--accent)'}05` : 'transparent',
                  transition: isEditing ? 'none' : 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxSizing: 'border-box',
                }}
              >
                {/* ── Customizer Panel overlays when in Edit Mode ── */}
                {isEditing && (
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    background: 'var(--bg-secondary)',
                    border: `1px solid ${w.accent_color || 'var(--border-color)'}`,
                    boxShadow: w.accent_color ? `0 0 10px ${w.accent_color}18` : 'none',
                    borderRadius: 8,
                    marginBottom: 8,
                    cursor: 'move',
                    gap: 8,
                    zIndex: 10,
                  }}>
                    {/* Title + Move Icon */}
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 800, color: w.accent_color || 'var(--accent)' }}>
                      <Move size={11} /> {w.title}
                    </span>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      {/* Compact Dimensions Input Box */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, borderRight: '1px solid var(--border-color)', paddingRight: 8 }}>
                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700 }}>W:</span>
                        <input
                          type="number"
                          min="20"
                          max="100"
                          value={Math.round(w.width_pct || (w.width === 'full' ? 100 : w.width === 'half' ? 50 : w.width === 'third' ? 33 : 66))}
                          onChange={(e) => changeWidgetDimensions(w.id, parseInt(e.target.value, 10), undefined)}
                          style={{
                            width: 44,
                            padding: '3px 5px',
                            fontSize: 9,
                            fontWeight: 700,
                            borderRadius: 4,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                            color: 'var(--text-primary)',
                            textAlign: 'center',
                          }}
                          title="Custom Width %"
                        />
                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700 }}>%</span>

                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, marginLeft: 4 }}>H:</span>
                        <input
                          type="number"
                          min="150"
                          max="1200"
                          value={w.height_px || 400}
                          onChange={(e) => changeWidgetDimensions(w.id, undefined, parseInt(e.target.value, 10))}
                          style={{
                            width: 50,
                            padding: '3px 5px',
                            fontSize: 9,
                            fontWeight: 700,
                            borderRadius: 4,
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-input)',
                            color: 'var(--text-primary)',
                            textAlign: 'center',
                          }}
                          title="Custom Height (px)"
                        />
                        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700 }}>px</span>
                      </div>

                      {/* Accent Palette Picker */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 3, borderRight: '1px solid var(--border-color)', paddingRight: 8 }}>
                        {[
                          { name: 'Indigo', hex: '#6366f1' },
                          { name: 'Emerald', hex: '#10b981' },
                          { name: 'Amber', hex: '#f59e0b' },
                          { name: 'Rose', hex: '#ef4444' },
                          { name: 'Sky', hex: '#0ea5e9' },
                          { name: 'Purple', hex: '#8b5cf6' },
                          { name: 'Pink', hex: '#ec4899' },
                        ].map((color) => {
                          const isActive = w.accent_color === color.hex;
                          return (
                            <button
                              key={color.name}
                              type="button"
                              onClick={() => changeWidgetAccent(w.id, color.hex)}
                              title={color.name}
                              style={{
                                width: 12,
                                height: 12,
                                borderRadius: '50%',
                                background: color.hex,
                                border: isActive ? '1.5px solid #fff' : '1px solid rgba(255,255,255,0.15)',
                                boxShadow: isActive ? `0 0 6px ${color.hex}` : 'none',
                                cursor: 'pointer',
                                padding: 0,
                                transform: isActive ? 'scale(1.2)' : 'none',
                                transition: 'all 0.15s ease',
                              }}
                            />
                          );
                        })}
                      </div>

                      {/* Robust Ordering Chevrons */}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(w.id, 'up')}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          padding: 3, borderRadius: 4, background: 'var(--bg-input)',
                          border: '1px solid var(--border-color)', color: idx === 0 ? 'var(--text-muted)' : 'var(--text-primary)',
                          cursor: idx === 0 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronUp size={11} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === layout.filter(x => x.visible).length - 1}
                        onClick={() => moveWidget(w.id, 'down')}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          padding: 3, borderRadius: 4, background: 'var(--bg-input)',
                          border: '1px solid var(--border-color)', color: idx === layout.filter(x => x.visible).length - 1 ? 'var(--text-muted)' : 'var(--text-primary)',
                          cursor: idx === layout.filter(x => x.visible).length - 1 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronDown size={11} />
                      </button>

                      {/* Width Preset Buttons */}
                      <div style={{ display: 'flex', gap: 3, borderLeft: '1px solid var(--border-color)', paddingLeft: 6 }}>
                        {['third', 'half', 'two-thirds', 'full'].map((wd) => (
                          <button
                            key={wd}
                            type="button"
                            onClick={() => changeWidgetWidth(w.id, wd as WidgetItem['width'])}
                            style={{
                              fontSize: 8, fontWeight: 800, padding: '3px 6px', borderRadius: 4,
                              background: w.width === wd && w.width_pct === undefined ? (w.accent_color || 'var(--accent)') : 'var(--bg-input)',
                              color: w.width === wd && w.width_pct === undefined ? '#fff' : 'var(--text-muted)',
                              border: '1px solid var(--border-color)', cursor: 'pointer',
                              textTransform: 'uppercase',
                              transition: 'all 0.15s',
                            }}
                          >
                            {wd === 'third' ? '33%' : wd === 'half' ? '50%' : wd === 'two-thirds' ? '66%' : '100%'}
                          </button>
                        ))}
                      </div>

                      {/* Hide button */}
                      <button
                        type="button"
                        onClick={() => toggleVisibility(w.id, false)}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          padding: 4, borderRadius: 4, background: 'rgba(239, 68, 68, 0.08)',
                          border: '1px solid rgba(239, 68, 68, 0.15)', color: 'var(--loss)', cursor: 'pointer',
                        }}
                        title="Hide widget"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Render the actual workspace component */}
                <div style={{ flex: 1, width: '100%', height: w.height_px != null ? 'calc(100% - 40px)' : '100%', display: 'flex', flexDirection: 'column' }}>
                  {renderWidgetContent(w.id)}
                </div>

                {/* ── 8-Directional Drag Resize Handles ── */}
                {isEditing && (
                  <>
                    {/* Top Edge (N) */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'n');
                      }}
                      style={{
                        position: 'absolute', top: -3, left: 12, right: 12, height: 6,
                        cursor: 'ns-resize', zIndex: 30, borderRadius: 3,
                        transition: 'background 0.2s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = w.accent_color || 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    />
                    {/* Bottom Edge (S) */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 's');
                      }}
                      style={{
                        position: 'absolute', bottom: -3, left: 12, right: 12, height: 6,
                        cursor: 'ns-resize', zIndex: 30, borderRadius: 3,
                        transition: 'background 0.2s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = w.accent_color || 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    />
                    {/* Left Edge (W) */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'w');
                      }}
                      style={{
                        position: 'absolute', left: -3, top: 12, bottom: 12, width: 6,
                        cursor: 'ew-resize', zIndex: 30, borderRadius: 3,
                        transition: 'background 0.2s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = w.accent_color || 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    />
                    {/* Right Edge (E) */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'e');
                      }}
                      style={{
                        position: 'absolute', right: -3, top: 12, bottom: 12, width: 6,
                        cursor: 'ew-resize', zIndex: 30, borderRadius: 3,
                        transition: 'background 0.2s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = w.accent_color || 'var(--accent)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    />

                    {/* Corner NW */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'nw');
                      }}
                      style={{
                        position: 'absolute', top: -5, left: -5, width: 10, height: 10,
                        cursor: 'nwse-resize', zIndex: 31, borderRadius: '50%',
                        border: `1.5px solid ${w.accent_color || 'var(--accent)'}`,
                        background: 'var(--bg-card)',
                        boxShadow: `0 0 6px ${w.accent_color || 'var(--accent)'}`,
                        transition: 'transform 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.3)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                    />
                    {/* Corner NE */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'ne');
                      }}
                      style={{
                        position: 'absolute', top: -5, right: -5, width: 10, height: 10,
                        cursor: 'nesw-resize', zIndex: 31, borderRadius: '50%',
                        border: `1.5px solid ${w.accent_color || 'var(--accent)'}`,
                        background: 'var(--bg-card)',
                        boxShadow: `0 0 6px ${w.accent_color || 'var(--accent)'}`,
                        transition: 'transform 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.3)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                    />
                    {/* Corner SW */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'sw');
                      }}
                      style={{
                        position: 'absolute', bottom: -5, left: -5, width: 10, height: 10,
                        cursor: 'nesw-resize', zIndex: 31, borderRadius: '50%',
                        border: `1.5px solid ${w.accent_color || 'var(--accent)'}`,
                        background: 'var(--bg-card)',
                        boxShadow: `0 0 6px ${w.accent_color || 'var(--accent)'}`,
                        transition: 'transform 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.3)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                    />
                    {/* Corner SE */}
                    <div
                      onMouseDown={(e) => {
                        const element = e.currentTarget.parentElement;
                        if (element instanceof HTMLDivElement) handleResizeMouseDown(e, w.id, element, 'se');
                      }}
                      style={{
                        position: 'absolute', bottom: -5, right: -5, width: 10, height: 10,
                        cursor: 'nwse-resize', zIndex: 31, borderRadius: '50%',
                        border: `1.5px solid ${w.accent_color || 'var(--accent)'}`,
                        background: 'var(--bg-card)',
                        boxShadow: `0 0 6px ${w.accent_color || 'var(--accent)'}`,
                        transition: 'transform 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.3)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                    />
                  </>
                )}
              </div>
            );
          })}
      </div>

      {/* ── Premium Details Modals Overlay ── */}
      {(() => {
        if (!activeModal) return null;

        let title = '';
        let content = null;

        const modalBackdropStyle: React.CSSProperties = {
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(5, 8, 16, 0.20)',
          backdropFilter: 'blur(22px) saturate(120%)',
          WebkitBackdropFilter: 'blur(22px) saturate(120%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '20px',
          overflow: 'hidden',
        };

        const modalBodyStyle: React.CSSProperties = {
          background: 'linear-gradient(180deg, var(--bg-card), var(--bg-secondary))',
          border: '1px solid var(--border-color)',
          borderTop: '3px solid var(--accent)',
          borderRadius: '14px',
          boxShadow: '0 28px 80px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.03)',
          width: '100%',
          maxWidth: activeModal === 'balance' ? '780px' : '720px',
          maxHeight: 'min(86vh, 760px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'modal-fade-in 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        };

        const closeBtnStyle: React.CSSProperties = {
          background: 'transparent',
          border: 'none',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          padding: '4px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s',
        };

        // Actions
        const handleUpdatePaperBalance = async (e: React.FormEvent) => {
          e.preventDefault();
          const parsed = parseFloat(customBalanceInput);
          if (isNaN(parsed) || parsed < 0) {
            triggerToast('Please enter a valid positive number', 'warning');
            return;
          }
          setUpdatingBalance(true);
          try {
            await settingsApi.setDemoBalance(parsed);
            await loadDashboard();
            setActiveModal(null);
            setCustomBalanceInput('');
          } catch (err: any) {
            triggerToast(err.message || 'Failed to update balance', 'error');
          } finally {
            setUpdatingBalance(false);
          }
        };

        const handleResetPaperBalance = async () => {
          const confirmed = await triggerConfirm({
            title: 'Reset Virtual Balance',
            message: 'Are you sure you want to reset paper balance to $10,000?',
            confirmText: 'Reset Balance',
            cancelText: 'Cancel',
            type: 'warning',
          });
          if (!confirmed) return;
          setUpdatingBalance(true);
          try {
            await settingsApi.resetPaperToAmount(10000);
            await loadDashboard();
            setActiveModal(null);
          } catch (err: any) {
            triggerToast(err.message || 'Failed to reset balance', 'error');
          } finally {
            setUpdatingBalance(false);
          }
        };

        const handleClosePositionFromModal = async (tradeId: number) => {
          setClosingPositionId(tradeId);
          try {
            await dashboardApi.closePosition(tradeId);
            await loadDashboard();
          } catch (err: any) {
            triggerToast(err.message || 'Failed to close position', 'error');
          } finally {
            setClosingPositionId(null);
          }
        };

        const handleToggleBot = async (botId: number, isRunning: boolean) => {
          setTogglingBotId(botId);
          try {
            if (isRunning) {
              await botsApi.stop(botId);
            } else {
              await botsApi.start(botId);
            }
            await loadDashboard();
          } catch (err: any) {
            triggerToast(err.message || 'Failed to toggle bot', 'error');
          } finally {
            setTogglingBotId(null);
          }
        };

        // Render modal contents
        if (false && activeModal === 'balance') {
          title = 'Account Balance Details';
          const balData = dashboard?.balance || {};
          const allBals = balData.all_balances || {};

          content = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 24px', overflowY: 'auto' }}>
              {/* Current Env Card */}
              <div style={{
                background: 'var(--bg-secondary)',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                padding: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Active Environment</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
                    {mode.toUpperCase()} - {marketType.toUpperCase()}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Current Value</div>
                  <div style={{ fontSize: '20px', fontWeight: 900, color: 'var(--text-bright)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {fmt.usdPlain(displayBalance.total)}
                  </div>
                </div>
              </div>

              {/* Environment breakdown table */}
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Balance Breakdown across all environments
                </div>
                <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>Environment</th>
                        <th>Spot Balance</th>
                        <th>Futures Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { key: 'paper', label: 'Paper Trading' },
                        { key: 'testnet', label: 'Demo / Testnet' },
                        { key: 'live', label: 'Live (Real)' },
                      ].map((env) => {
                        const spotVal = allBals[env.key]?.spot ?? 0.0;
                        const futuresVal = allBals[env.key]?.futures ?? 0.0;
                        const isActiveSpot = mode === env.key && marketType === 'spot';
                        const isActiveFutures = mode === env.key && marketType === 'futures';

                        return (
                          <tr key={env.key} style={{
                            background: mode === env.key ? 'rgba(99, 102, 241, 0.05)' : undefined,
                          }}>
                            <td style={{ fontWeight: 700, color: mode === env.key ? 'var(--accent)' : 'var(--text-primary)' }}>
                              {env.label}
                              {mode === env.key && <span style={{ marginLeft: 6, fontSize: '8px', padding: '2px 6px', background: 'rgba(99,102,241,0.2)', border: '1px solid var(--accent)', color: 'var(--accent)', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 800 }}>Active</span>}
                            </td>
                            <td style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: isActiveSpot ? 800 : 500,
                              color: isActiveSpot ? 'var(--profit)' : 'var(--text-secondary)',
                            }}>
                              {fmt.usdPlain(spotVal)}
                            </td>
                            <td style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: isActiveFutures ? 800 : 500,
                              color: isActiveFutures ? 'var(--profit)' : 'var(--text-secondary)',
                            }}>
                              {fmt.usdPlain(futuresVal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quick Actions (only for Paper trading) */}
              {mode === 'paper' && (
                <div style={{
                  background: 'rgba(96,165,250,0.04)',
                  border: '1px solid rgba(96,165,250,0.15)',
                  borderRadius: '12px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Paper Balance Quick Controls
                  </div>
                  <form onSubmit={handleUpdatePaperBalance} style={{ display: 'flex', gap: 10 }}>
                    <input
                      type="number"
                      step="any"
                      placeholder="Enter custom balance amount"
                      className="input"
                      value={customBalanceInput}
                      onChange={(e) => setCustomBalanceInput(e.target.value)}
                      style={{ flex: 1, height: '36px', background: 'var(--bg-input)', border: '1px solid var(--border-color)' }}
                      required
                    />
                    <button
                      type="submit"
                      disabled={updatingBalance}
                      className="btn btn-primary"
                      style={{ height: '36px', padding: '0 16px', fontSize: '11px', fontWeight: 700 }}
                    >
                      {updatingBalance ? 'Updating...' : 'Set Balance'}
                    </button>
                  </form>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={handleResetPaperBalance}
                      disabled={updatingBalance}
                      className="btn btn-ghost"
                      style={{ color: 'var(--loss)', border: '1px solid rgba(239,68,68,0.2)', height: '32px', fontSize: '10px', padding: '0 12px', display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <RotateCcw size={12} /> Reset to $10,000
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        }

        // 2. Win Rate Modal content
        else if (activeModal === 'winrate') {
          title = 'Win Rate Analysis';
          const closed = (dashboard?.trades || []).filter((t: any) => t.status === 'WIN' || t.status === 'LOSS');
          const wins = closed.filter((t: any) => t.status === 'WIN');
          const losses = closed.filter((t: any) => t.status === 'LOSS');

          const wr = closed.length > 0 ? (wins.length / closed.length) * 100 : 0.0;

          // Calculate profit factor & stats
          const totalPnl = closed.reduce((acc: number, t: any) => acc + (t.pnl || 0), 0);
          const grossProfit = closed.reduce((acc: number, t: any) => acc + ((t.pnl || 0) > 0 ? t.pnl : 0), 0);
          const grossLoss = closed.reduce((acc: number, t: any) => acc + ((t.pnl || 0) < 0 ? Math.abs(t.pnl) : 0), 0);
          const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? Infinity : 1.0);

          content = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 24px', overflowY: 'auto' }}>
              {/* Main stats cards */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 800 }}>WIN RATE</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--warning)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {wr.toFixed(1)}%
                  </div>
                </div>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 800 }}>PROFIT FACTOR</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--profit)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {profitFactor === Infinity ? '∞' : profitFactor.toFixed(2)}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 800 }}>CLOSED TRADES P&L</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: totalPnl >= 0 ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {fmt.usd(totalPnl)}
                  </div>
                </div>
              </div>

              {/* Visual Progress Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, marginBottom: 6 }}>
                  <span style={{ color: 'var(--profit)' }}>Wins: {wins.length} ({closed.length > 0 ? ((wins.length / closed.length) * 100).toFixed(0) : 0}%)</span>
                  <span style={{ color: 'var(--loss)' }}>Losses: {losses.length} ({closed.length > 0 ? ((losses.length / closed.length) * 100).toFixed(0) : 0}%)</span>
                </div>
                <div style={{ height: '10px', width: '100%', background: 'var(--bg-secondary)', borderRadius: '5px', overflow: 'hidden', display: 'flex' }}>
                  <div style={{ width: `${closed.length > 0 ? (wins.length / closed.length) * 100 : 50}%`, background: 'linear-gradient(to right, #22c55e, #10b981)', height: '100%' }} />
                  <div style={{ width: `${closed.length > 0 ? (losses.length / closed.length) * 100 : 50}%`, background: 'linear-gradient(to right, #ef4444, #dc2626)', height: '100%' }} />
                </div>
              </div>

              {/* Recent Closed Trades */}
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Recent Closed Trades
                </div>
                <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>Symbol</th>
                        <th>Side</th>
                        <th>Entry</th>
                        <th>Exit</th>
                        <th>P&L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {closed.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                            No closed trades record found in this mode.
                          </td>
                        </tr>
                      ) : (
                        closed.slice(-5).reverse().map((t: any) => (
                          <tr key={t.id}>
                            <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{t.symbol}</td>
                            <td>
                              <span style={{
                                color: t.side === 'LONG' ? 'var(--profit)' : 'var(--loss)',
                                fontWeight: 800,
                                fontSize: '9px',
                                background: t.side === 'LONG' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                border: `1px solid ${t.side === 'LONG' ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
                              }}>
                                {t.side}
                              </span>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.price(t.entry_price)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.price(t.exit_price)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: t.pnl >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                              {fmt.usd(t.pnl)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        }

        // 3. Open Positions Modal content
        else if (activeModal === 'positions') {
          title = `Open Positions (${positions.length})`;
          content = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 24px', overflowY: 'auto' }}>
              <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Side</th>
                      <th>Size</th>
                      <th>Entry</th>
                      <th>Mark</th>
                      <th>Unrl. P&L</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '30px' }}>
                          No active open positions.
                        </td>
                      </tr>
                    ) : (
                      positions.map((pos: any) => (
                        <tr key={pos.id}>
                          <td>
                            <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{pos.pair}</div>
                            <div style={{ fontSize: '8px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{pos.market_type}</div>
                          </td>
                          <td>
                            <span style={{
                              color: pos.side === 'LONG' ? 'var(--profit)' : 'var(--loss)',
                              fontWeight: 800,
                              fontSize: '9px',
                            }}>
                              {pos.side}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.qty(pos.size)}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.price(pos.entry_price)}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.price(pos.mark_price)}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: pos.unrealized_pnl >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                            {fmt.usd(pos.unrealized_pnl)}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              disabled={closingPositionId === pos.id}
                              onClick={() => handleClosePositionFromModal(pos.id)}
                              className="btn btn-ghost"
                              style={{
                                background: 'rgba(239, 68, 68, 0.08)',
                                border: '1px solid rgba(239, 68, 68, 0.2)',
                                color: 'var(--loss)',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontSize: '10px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {closingPositionId === pos.id ? 'Closing...' : 'Close'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // 4. Running P&L Modal content
        else if (activeModal === 'pnl') {
          title = 'Running P&L Breakdown';
          const runningUsd = dashboard?.running_pnl_usd || 0.0;
          const runningRr = dashboard?.running_pnl_rr || 0.0;

          content = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '20px 24px', overflowY: 'auto' }}>
              {/* PNL HUD */}
              <div style={{
                background: 'var(--bg-secondary)',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                padding: '16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Net Running P&L</div>
                  <div style={{ fontSize: '24px', fontWeight: 900, color: runningUsd >= 0 ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {fmt.usd(runningUsd)}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>Total Risk Reward</div>
                  <div style={{ fontSize: '20px', fontWeight: 900, color: runningRr >= 0 ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                    {fmt.rr(runningRr)} R
                  </div>
                </div>
              </div>

              {/* Positions detail breakdown */}
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                  Position Level Risk Analysis
                </div>
                <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>Symbol</th>
                        <th>Entry Price</th>
                        <th>Stop Loss</th>
                        <th>Take Profit</th>
                        <th>Opened</th>
                        <th>Duration</th>
                        <th>Risk Reward</th>
                        <th>Unrl. P&L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {positions.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                            No open positions with running risk trackers.
                          </td>
                        </tr>
                      ) : (
                        positions.map((pos: any) => {
                          const slPct = priceDistancePct(pos.entry_price, pos.stop_loss);
                          const tpPct = priceDistancePct(pos.entry_price, pos.take_profit);
                          return (
                            <tr key={pos.id}>
                              <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{pos.pair}</td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{fmt.price(pos.entry_price)}</td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--loss)' }}>
                                <div>{fmt.price(pos.stop_loss)}</div>
                                <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>{slPct.toFixed(2)}%</div>
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--profit)' }}>
                                <div>{fmt.price(pos.take_profit)}</div>
                                <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>{tpPct.toFixed(2)}%</div>
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', whiteSpace: 'nowrap' }}>
                                {pos.opened_at ? fmt.ts(pos.opened_at) : '—'}
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', whiteSpace: 'nowrap' }}>
                                {openDuration(pos.opened_at)}
                              </td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>1:{pos.risk_reward}</td>
                              <td style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: pos.unrealized_pnl >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                                {fmt.usd(pos.unrealized_pnl)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        }

        // 5. Active Bots Modal content
        else if (activeModal === 'bots') {
          const bots = dashboard?.bots || [];
          const runningBots = bots.filter((b: any) => b.is_running);
          title = `Active Deployed Bots (${runningBots.length} / ${bots.length})`;

          content = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 24px', overflowY: 'auto' }}>
              <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>Bot Name</th>
                      <th>Symbol</th>
                      <th>Timeframe</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Toggle Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bots.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                          No bots deployed in this environment yet.
                        </td>
                      </tr>
                    ) : (
                      bots.map((bot: any) => (
                        <tr key={bot.id}>
                          <td style={{ fontWeight: 700, color: 'var(--text-bright)' }}>{bot.name}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontWeight: 700 }}>{bot.symbol}</td>
                          <td>
                            <span style={{ fontSize: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                              {bot.timeframe}
                            </span>
                          </td>
                          <td>
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              fontSize: '9px', fontWeight: 800,
                              color: bot.is_running ? 'var(--profit)' : 'var(--text-muted)',
                            }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: bot.is_running ? 'var(--profit)' : 'var(--text-muted)', display: 'inline-block' }} />
                              {bot.is_running ? 'RUNNING' : 'STOPPED'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              disabled={togglingBotId === bot.id}
                              onClick={() => handleToggleBot(bot.id, bot.is_running)}
                              className="btn btn-ghost"
                              style={{
                                background: bot.is_running ? 'rgba(239, 68, 68, 0.08)' : 'rgba(34, 197, 94, 0.08)',
                                border: `1px solid ${bot.is_running ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)'}`,
                                color: bot.is_running ? 'var(--loss)' : 'var(--profit)',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                fontSize: '10px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                minWidth: '60px',
                              }}
                            >
                              {togglingBotId === bot.id ? '...' : (bot.is_running ? 'Stop' : 'Start')}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (typeof document !== 'undefined') {
          return createPortal(
            <div
              id="stats-details-backdrop"
              style={modalBackdropStyle}
              onClick={(e) => {
                if ((e.target as HTMLElement).id === 'stats-details-backdrop') {
                  setActiveModal(null);
                }
              }}
            >
              <div className="stats-details-modal" style={modalBodyStyle}>
                {/* Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 24px',
                  borderBottom: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-bright)', fontFamily: 'var(--font-display)' }}>
                      {title}
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveModal(null)}
                    style={closeBtnStyle}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--bg-input)';
                      e.currentTarget.style.color = 'var(--text-bright)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  {content}
                </div>
              </div>
            </div>,
            document.body
          );
        }
        return null;
      })()}

      <style jsx global>{`
        .spin {
          animation: spin-anim 1.5s linear infinite;
        }
        @keyframes spin-anim {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes modal-fade-in {
          from {
            opacity: 0;
            transform: scale(0.96) translateY(10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        .stats-card-interactive {
          transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        .stats-card-interactive:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3) !important;
          border-color: rgba(99, 102, 241, 0.45) !important;
          background: var(--bg-card-hover) !important;
        }
        .stats-card-interactive:active {
          transform: translateY(0);
        }
      `}</style>
    </div>
  );
}
