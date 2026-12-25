'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { tradesApi } from '@/lib/api';
import { triggerToast } from '@/context/ToastContext';
import { triggerConfirm } from '@/context/ConfirmContext';
import { useUserProfile } from '@/context/UserProfileContext';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import { fmt, colors } from '@/lib/utils';
import { BacktestResults } from '@/components/backtest/BacktestResults';
import { useDebounce, exportTableToCSV, highlightSearchMatch } from '@/lib/tableUtils';
import { BookOpen, ChevronDown, ChevronRight, TrendingUp, TrendingDown, Minus, Sparkles, X, Trash2, Search, ShieldCheck } from 'lucide-react';

const STRATEGY_LABELS: Record<string, string> = {
  liquidity_sweep_reversal: 'Strategy 1',
  mean_reversion: 'Strategy 2',
};

function tradeSource(t: any) {
  return t.trade_source || {};
}

function strategyLabel(id?: string) {
  if (!id) return 'Strategy N/A';
  return STRATEGY_LABELS[id] || id;
}

function compactSourceLine(t: any) {
  const source = tradeSource(t);
  const tf = source.timeframe || t.timeframe || 'N/A';
  const strat = strategyLabel(source.strategy_id || t.strategy_id);
  const botId = source.bot_id || t.bot_id;
  const market = (t.market_type || source.market_type || '').toUpperCase();
  return `${market ? `${market} · ` : ''}${strat} · ${tf}${botId ? ` · #${botId}` : ''}`;
}

// ── Stats Aggregation for Live Trade History ──────────────────────────────────
function aggregateTradesStats(rawTrades: any[], options: {
  startingBalance: number;
  dateFrom?: string;
  dateTo?: string;
  marketType: string;
}) {
  const { startingBalance, dateFrom, dateTo, marketType } = options;

  // Filter closed trades
  const filtered = rawTrades.filter((t) => {
    if (t.status !== 'WIN' && t.status !== 'LOSS') return false;
    if (marketType !== 'combined' && t.market_type !== marketType) return false;
    const openDateStr = t.opened_at ? t.opened_at.substring(0, 10) : '';
    if (dateFrom && openDateStr < dateFrom) return false;
    if (dateTo && openDateStr > dateTo) return false;
    return true;
  });

  // Sort chronologically (oldest to newest) for balance curve/drawdown/daily pnl
  filtered.sort((a, b) => {
    const da = new Date(a.opened_at || 0).getTime();
    const db = new Date(b.opened_at || 0).getTime();
    return da - db;
  });

  // Map to BacktestResults format
  const mappedTrades = filtered.map((t) => {
    const isLong = t.direction === 'LONG' || t.side === 'LONG';
    return {
      entry_date: t.opened_at || '',
      exit_date: t.closed_at || '',
      symbol: t.symbol,
      side: isLong ? 'BUY' : 'SELL',
      entry_price: t.entry_price || 0,
      exit_price: t.exit_price || 0,
      stop_loss: t.stop_loss || 0,
      take_profit: t.take_profit || 0,
      quantity: t.quantity || 0,
      fee_paid: t.fee_paid || 0,
      net_pnl_usd: t.net_pnl || 0,
      pnl_usd: (t.net_pnl || 0) + (t.fee_paid || 0),
      actual_rr: t.actual_rr || 0,
      status: t.status,
      exit_reason: t.exit_reason || '',
      timeframe: t.timeframe || '',
    };
  });

  const totalTrades = mappedTrades.length;
  const wins = mappedTrades.filter((t) => t.status === 'WIN');
  const losses = mappedTrades.filter((t) => t.status === 'LOSS');
  const longs = mappedTrades.filter((t) => t.side === 'BUY');
  const shorts = mappedTrades.filter((t) => t.side === 'SELL');

  const winCount = wins.length;
  const lossCount = losses.length;
  const winRate = (winCount + lossCount) > 0 ? (winCount / (winCount + lossCount)) * 100 : 0;

  const totalFees = mappedTrades.reduce((acc, t) => acc + t.fee_paid, 0);
  const netPnl = mappedTrades.reduce((acc, t) => acc + t.net_pnl_usd, 0);
  const grossPnl = netPnl + totalFees;

  const grossProfit = wins.reduce((acc, t) => acc + (t.net_pnl_usd + t.fee_paid), 0);
  const grossLoss = Math.abs(losses.reduce((acc, t) => acc + (t.net_pnl_usd + t.fee_paid), 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 999.0 : 0.0;

  const totalRrWin = wins.reduce((acc, t) => acc + t.actual_rr, 0);
  const totalRrLoss = losses.reduce((acc, t) => acc + t.actual_rr, 0);
  const netPnlRr = mappedTrades.reduce((acc, t) => acc + t.actual_rr, 0);

  const largestWin = wins.length > 0 ? Math.max(...wins.map((t) => t.pnl_usd)) : 0;
  const largestLoss = losses.length > 0 ? Math.min(...losses.map((t) => t.pnl_usd)) : 0;
  const avgWin = wins.length > 0 ? wins.reduce((acc, t) => acc + t.pnl_usd, 0) / wins.length : 0;
  const avgLoss = losses.length > 0 ? losses.reduce((acc, t) => acc + t.pnl_usd, 0) / losses.length : 0;

  // Drawdown
  let runningMax = startingBalance;
  let balance = startingBalance;
  let maxDdUsd = 0;
  let maxDdPct = 0;

  mappedTrades.forEach((t) => {
    balance += t.net_pnl_usd;
    if (balance > runningMax) {
      runningMax = balance;
    }
    const ddUsd = runningMax - balance;
    const ddPct = runningMax > 0 ? (ddUsd / runningMax) * 100 : 0;
    if (ddUsd > maxDdUsd) maxDdUsd = ddUsd;
    if (ddPct > maxDdPct) maxDdPct = ddPct;
  });

  // Daily Breakdown
  const dailyMap: { [date: string]: { pnl_usd: number; trades: number; wins: number; losses: number } } = {};
  mappedTrades.forEach((t) => {
    const dateStr = t.entry_date ? t.entry_date.substring(0, 10) : '';
    if (!dateStr) return;
    if (!dailyMap[dateStr]) {
      dailyMap[dateStr] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
    }
    dailyMap[dateStr].pnl_usd += t.net_pnl_usd;
    dailyMap[dateStr].trades += 1;
    if (t.status === 'WIN') {
      dailyMap[dateStr].wins += 1;
    } else if (t.status === 'LOSS') {
      dailyMap[dateStr].losses += 1;
    }
  });

  const dailyBreakdown = Object.keys(dailyMap)
    .sort()
    .map((date) => ({
      date,
      pnl_usd: dailyMap[date].pnl_usd,
      trades: dailyMap[date].trades,
      wins: dailyMap[date].wins,
      losses: dailyMap[date].losses,
    }));

  // Sharpe and Sortino ratios
  const dailyPnls = Object.values(dailyMap).map((v) => v.pnl_usd);
  const dailyReturns = dailyPnls.map((pnl) => pnl / startingBalance);
  let sharpeRatio = 0;
  let sortinoRatio = 0;

  if (dailyReturns.length >= 2) {
    const mean = dailyReturns.reduce((acc, val) => acc + val, 0) / dailyReturns.length;
    const variance = dailyReturns.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (dailyReturns.length - 1);
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      sharpeRatio = (mean / stdDev) * Math.sqrt(365);
    }

    const negReturns = dailyReturns.filter((r) => r < 0);
    if (negReturns.length >= 1) {
      const downsideVariance = negReturns.reduce((acc, val) => acc + Math.pow(val, 2), 0) / negReturns.length;
      const downsideStdDev = Math.sqrt(downsideVariance);
      if (downsideStdDev > 0) {
        sortinoRatio = (mean / downsideStdDev) * Math.sqrt(365);
      }
    }
  }

  let dateFromFinal = dateFrom;
  let dateToFinal = dateTo;
  if (!dateFromFinal && mappedTrades.length > 0) {
    dateFromFinal = mappedTrades[0].entry_date.substring(0, 10);
  }
  if (!dateToFinal && mappedTrades.length > 0) {
    dateToFinal = mappedTrades[mappedTrades.length - 1].entry_date.substring(0, 10);
  }

  const timeframes = Array.from(new Set(mappedTrades.map((t) => t.timeframe).filter(Boolean)));
  const timeframeLabel = timeframes.length === 1 ? timeframes[0] : 'Multiple';

  const directions = Array.from(new Set(mappedTrades.map((t) => t.side).filter(Boolean)));
  const directionLabel = directions.length === 1 ? (directions[0] === 'BUY' ? 'long' : 'short') : 'both';

  return {
    symbol: 'Combined Portfolio Summary',
    timeframe: timeframeLabel,
    direction: directionLabel,
    date_from: dateFromFinal || '',
    date_to: dateToFinal || '',
    account_size: startingBalance,
    risk_pct: 0,
    reward_ratio: 0,
    max_trades_per_day: 0,
    sharpe_ratio: sharpeRatio,
    sortino_ratio: sortinoRatio,
    total_trades: totalTrades,
    winning_trades: winCount,
    losing_trades: lossCount,
    long_trades: longs.length,
    short_trades: shorts.length,
    win_rate: winRate,
    profit_factor: profitFactor,
    total_rr_win: totalRrWin,
    total_rr_loss: totalRrLoss,
    net_pnl_rr: netPnlRr,
    gross_pnl_usd: grossPnl,
    total_fees_usd: totalFees,
    net_pnl_usd: netPnl,
    largest_win_usd: largestWin,
    largest_loss_usd: largestLoss,
    avg_win_usd: avgWin,
    avg_loss_usd: avgLoss,
    max_drawdown_usd: maxDdUsd,
    max_drawdown_pct: maxDdPct,
    daily_breakdown: dailyBreakdown,
    trades: mappedTrades,
  };
}

function toPositiveNumber(value: unknown): number | null {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function firstPositive(...values: unknown[]): number | null {
  for (const value of values) {
    const num = toPositiveNumber(value);
    if (num !== null) return num;
  }
  return null;
}

function defaultTotalCapital(mode: string, marketType: string) {
  const m = (mode || '').toLowerCase();
  const market = (marketType || '').toLowerCase();
  if (m === 'demo' && market === 'spot') return 5000;
  return 10000;
}

function configFromTradeSettings(rawTrades: any[], deployConfig: any, mode: string, marketType: string) {
  const settingsRows = rawTrades
    .map(t => t.bot_strategy_settings)
    .filter(Boolean);
  const primary = settingsRows[0] || {};
  const market = marketType !== 'combined'
    ? marketType
    : (rawTrades.find(t => t.market_type)?.market_type || deployConfig?.market_type || primary.market_type || 'futures');

  const allocated = firstPositive(
    primary.fund_allocation,
    primary.max_fund_allocation,
    primary.allowed_trading_capital,
    primary.allocated_size,
    primary.account_size,
    deployConfig?.fund_allocation,
    deployConfig?.allowed_trading_capital,
    deployConfig?.allocated_size,
    deployConfig?.account_size,
  ) || 0;

  const total = firstPositive(
    primary.total_account_capital,
    primary.wallet_balance,
    primary.total_balance,
    primary.exchange_balance,
    deployConfig?.total_account_capital,
    deployConfig?.wallet_balance,
  ) || defaultTotalCapital(mode, market);

  return {
    ...deployConfig,
    ...primary,
    market_type: market,
    account_size: total,
    total_account_capital: total,
    allocated_size: allocated,
    allowed_trading_capital: allocated,
    risk_pct: firstPositive(primary.risk_pct, deployConfig?.risk_pct) || 1.0,
    allocation_mode: primary.allocation_mode || deployConfig?.allocation_mode || primary.allocation_distribution || 'shared',
  };
}

export function TradeHistoryLedger() {
  const { mode, marketType } = useTrading();
  const { user } = useAuth();
  const { getStorageKey } = useUserProfile();
  const canClearHistory = user?.role === 'FOUNDER';
  const [deployConfig, setDeployConfig] = useState<any>(null);
  
  // Fetch deploy config from localStorage on mount/change of active profile/exchange key
  useEffect(() => {
    try {
      const saved = localStorage.getItem(getStorageKey('ss_deploy_form'));
      if (saved) {
        setDeployConfig(JSON.parse(saved));
      } else {
        setDeployConfig(null);
      }
    } catch (err) {
      console.error('Failed to load live deploy config:', err);
    }
  }, [getStorageKey]);

  const [historyFilter, setHistoryFilter] = useState<'combined' | 'futures' | 'spot'>('combined');
  const [monthly, setMonthly] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [containerHeight, setContainerHeight] = useState(550);
  const [ledgerSearch, setLedgerSearch] = useState<Record<string, string>>({});
  const debouncedLedgerSearch = useDebounce(ledgerSearch, 300);
  const [ledgerSortCol, setLedgerSortCol] = useState<Record<string, string>>({});
  const [ledgerSortDir, setLedgerSortDir] = useState<Record<string, 'asc' | 'desc'>>({});

  const handleLedgerSort = (monthStr: string, column: string) => {
    setLedgerSortCol(prev => {
      const currentCol = prev[monthStr];
      const nextDir = ledgerSortDir[monthStr] === 'asc' && currentCol === column ? 'desc' : 'asc';
      setLedgerSortDir(d => ({ ...d, [monthStr]: nextDir }));
      return { ...prev, [monthStr]: column };
    });
  };

  // Performance report modal states
  const [mounted, setMounted] = useState(false);
  const [showDetailedReport, setShowDetailedReport] = useState(false);
  const [rawHistoryTrades, setRawHistoryTrades] = useState<any[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock background scroll when detailed performance report modal is open
  useEffect(() => {
    if (!showDetailedReport || typeof window === 'undefined' || typeof document === 'undefined') return;

    const scrollY = window.scrollY;
    const previousBodyPosition = document.body.style.position;
    const previousBodyTop = document.body.style.top;
    const previousBodyWidth = document.body.style.width;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;
    const previousHtmlOverscroll = document.documentElement.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.documentElement.style.overscrollBehavior = previousHtmlOverscroll;
      document.body.style.position = previousBodyPosition;
      document.body.style.top = previousBodyTop;
      document.body.style.width = previousBodyWidth;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
      window.scrollTo(0, scrollY);
    };
  }, [showDetailedReport]);

  const handleOpenDetailedReport = async () => {
    setShowDetailedReport(true);
    setModalLoading(true);
    try {
      let all: any[] = [];
      let page = 1;
      const pageSize = 200;
      let hasMore = true;

      while (hasMore) {
        const params: any = { mode, page, page_size: pageSize };
        if (historyFilter !== 'combined') {
          params.market_type = historyFilter;
        }
        const res = await tradesApi.getAll(params);
        const data = res.data;
        const trades = data.trades || [];
        all = [...all, ...trades];
        
        if (trades.length < pageSize || all.length >= data.total) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setRawHistoryTrades(all);

      // Auto-populate default date limits from the closed trades list
      const activeTrades = all.filter(t => t.status === 'WIN' || t.status === 'LOSS');
      if (activeTrades.length > 0) {
        const dates = activeTrades
          .map(t => t.opened_at ? t.opened_at.substring(0, 10) : '')
          .filter(Boolean)
          .sort();
        if (dates.length > 0) {
          setFilterDateFrom(dates[0]);
          setFilterDateTo(dates[dates.length - 1]);
        }
      }
    } catch (err) {
      console.error('Failed to load full trade history:', err);
    } finally {
      setModalLoading(false);
    }
  };

  const balanceNum = 10000;
  const aggregatedResults = aggregateTradesStats(rawHistoryTrades, {
    startingBalance: balanceNum,
    dateFrom: filterDateFrom,
    dateTo: filterDateTo,
    marketType: historyFilter,
  });

  const finalResults = useMemo(() => {
    if (!aggregatedResults) return null;

    const effectiveConfig = configFromTradeSettings(rawHistoryTrades, deployConfig, mode, historyFilter);
    const totalCapital = Number(effectiveConfig.total_account_capital || effectiveConfig.account_size || balanceNum);
    const allocatedCapital = Number(effectiveConfig.allowed_trading_capital || effectiveConfig.allocated_size || totalCapital);
    const riskPct = Number(effectiveConfig.risk_pct || 1.0);

    const baseConfig = {
      strategy_id: rawHistoryTrades.find(t => t.strategy_name || t.strategy_id)?.strategy_name || effectiveConfig.strategy_id || deployConfig?.strategy_id || 'smc_holy_combo',
      exchange: rawHistoryTrades.find(t => t.exchange)?.exchange || effectiveConfig.exchange || deployConfig?.exchange || 'BINANCE',
      market_type: effectiveConfig.market_type || (historyFilter !== 'combined' ? historyFilter : 'FUTURES'),
      timeframe: rawHistoryTrades.find(t => t.timeframe)?.timeframe || effectiveConfig.timeframe || deployConfig?.timeframe || 'N/A',
      date_from: filterDateFrom || aggregatedResults.date_from,
      date_to: filterDateTo || aggregatedResults.date_to,
      account_size: totalCapital,
      total_account_capital: totalCapital,
      allocated_size: allocatedCapital,
      allowed_trading_capital: allocatedCapital,
      allocation_mode: effectiveConfig.allocation_mode || 'shared',
      risk_pct: riskPct,
      compounding_enabled: !!effectiveConfig.compounding_enabled,
      compounding_frequency: effectiveConfig.compounding_frequency || 'monthly',
      compounding_reinvest_pct: effectiveConfig.compounding_reinvest_pct || '50.0',
      compounding_custom_days: effectiveConfig.compounding_custom_days || 15,
      compounding_cap: effectiveConfig.compounding_cap,
      loss_limit_pct: effectiveConfig.loss_limit_pct ? Number(effectiveConfig.loss_limit_pct) : undefined,
      loss_limit_type: effectiveConfig.loss_limit_type || 'combined',
      loss_limit_relative_to_allocated: !!effectiveConfig.loss_limit_relative_to_allocated,
      account_loss_limit_usd: effectiveConfig.account_loss_limit_usd ? Number(effectiveConfig.account_loss_limit_usd) : undefined,
    };

    const resultsCopy: any = {
      ...aggregatedResults,
      config: baseConfig
    };

    if (rawHistoryTrades.length > 0 || deployConfig) {
      resultsCopy.account_size = totalCapital;
      resultsCopy.allocated_size = allocatedCapital;
      resultsCopy.allocation_mode = effectiveConfig.allocation_mode || 'shared';
      resultsCopy.total_account_capital = totalCapital;
      resultsCopy.allowed_trading_capital = allocatedCapital;
      resultsCopy.reserve_capital = Math.max(0, resultsCopy.total_account_capital - resultsCopy.allowed_trading_capital);
      resultsCopy.risk_pct = riskPct;
      resultsCopy.risk_amount_per_trade = resultsCopy.allowed_trading_capital * (resultsCopy.risk_pct / 100);
      resultsCopy.roi_on_allowed_capital = resultsCopy.allowed_trading_capital > 0 ? (resultsCopy.net_pnl_usd / resultsCopy.allowed_trading_capital) * 100 : 0;
      resultsCopy.roi_on_total_capital = resultsCopy.total_account_capital > 0 ? (resultsCopy.net_pnl_usd / resultsCopy.total_account_capital) * 100 : 0;
    } else {
      resultsCopy.total_account_capital = balanceNum;
      resultsCopy.allowed_trading_capital = balanceNum;
      resultsCopy.reserve_capital = 0;
      resultsCopy.risk_pct = 1.0;
      resultsCopy.risk_amount_per_trade = balanceNum * 0.01;
      resultsCopy.roi_on_allowed_capital = (resultsCopy.net_pnl_usd / balanceNum) * 100;
      resultsCopy.roi_on_total_capital = (resultsCopy.net_pnl_usd / balanceNum) * 100;
    }

    return resultsCopy;
  }, [aggregatedResults, deployConfig, rawHistoryTrades, filterDateFrom, filterDateTo, historyFilter, mode]);

  // Restore height from localStorage on mount
  useEffect(() => {
    try {
      const savedHeight = localStorage.getItem('ss_trade_history_container_height');
      if (savedHeight) {
        setContainerHeight(Math.max(550, parseInt(savedHeight, 10)));
      }
    } catch {}
  }, []);

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = containerHeight;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const newHeight = Math.max(120, startHeight + deltaY); // minimum 120px
      setContainerHeight(newHeight);
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      try {
        const finalHeight = Math.max(120, startHeight + (upEvent.clientY - startY));
        localStorage.setItem('ss_trade_history_container_height', String(finalHeight));
      } catch {}
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const [clearing, setClearing] = useState(false);
  const [deletingTradeId, setDeletingTradeId] = useState<number | null>(null);

  const hasInitialExpanded = React.useRef(false);

  const loadHistory = async (isSilent = false) => {
    if (!isSilent && monthly.length === 0) {
      setLoading(true);
    }
    try {
      const params: any = { mode };
      if (historyFilter !== 'combined') {
        params.market_type = historyFilter;
      }
      const [mRes, sRes] = await Promise.all([tradesApi.getMonthly(params), tradesApi.getStats(params)]);
      setMonthly(mRes.data.months || []);
      setStats(sRes.data);
      
      // Auto-expand the first month ONLY on initial load, without overriding user's collapse actions on updates
      if (mRes.data.months?.length > 0 && !hasInitialExpanded.current) {
        setExpanded([mRes.data.months[0].month]);
        hasInitialExpanded.current = true;
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    hasInitialExpanded.current = false;
    loadHistory(false);
    const interval = setInterval(() => {
      loadHistory(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [mode, marketType, historyFilter]);

  const handleClearHistory = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetMT = historyFilter === 'combined' ? 'ALL' : historyFilter.toUpperCase();
    const confirmClear = await triggerConfirm({
      title: 'Clear Trade History',
      message: `Are you sure you want to clear your trade history for ${mode.toUpperCase()} ${targetMT}? This will remove closed/cancelled trade entries.`,
      confirmText: 'Clear History',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmClear) return;

    setClearing(true);
    try {
      await tradesApi.clear({ mode, market_type: historyFilter === 'combined' ? undefined : historyFilter });
      await loadHistory();
    } catch (err: any) {
      triggerToast(err.message || 'Failed to clear trade history', 'error');
    } finally {
      setClearing(false);
    }
  };

  const handleDeleteTrade = async (trade: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!trade?.id) return;
    const label = `${trade.symbol || 'trade'} #${trade.id}`;
    const confirmDelete = await triggerConfirm({
      title: 'Delete Trade Record',
      message: `Delete ${label} from history? This only removes this single closed/cancelled row.`,
      confirmText: 'Delete Trade',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmDelete) return;

    setDeletingTradeId(trade.id);
    try {
      await tradesApi.delete(trade.id);
      await loadHistory(true);
    } catch (err: any) {
      triggerToast(err.message || 'Failed to delete trade', 'error');
    } finally {
      setDeletingTradeId(null);
    }
  };

  const toggleMonth = (month: string) => {
    setExpanded((prev) => prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]);
  };

  const handleExportMonthCSV = (month: any) => {
    const headers = [
      'Date Opened',
      'Date Closed',
      'Symbol',
      'Strategy',
      'Timeframe',
      'Bot',
      'Bot ID',
      'Side',
      'Entry Price',
      'Exit Price',
      'Stop Loss',
      'Take Profit',
      'Exit Reason',
      'Actual RR',
      'Fee Paid',
      'Net PNL',
      'Status'
    ];
    const rows = (month.trades || []).map((t: any) => {
      const source = tradeSource(t);
      return [
        t.opened_at || '',
        t.closed_at || '',
        t.symbol || '',
        strategyLabel(source.strategy_id || t.strategy_id),
        source.timeframe || t.timeframe || '',
        source.bot_name || '',
        source.bot_id || t.bot_id || '',
        t.direction || t.side || '',
        t.entry_price || '',
        t.exit_price || '',
        t.stop_loss || '',
        t.take_profit || '',
        t.exit_reason || '',
        t.actual_rr || '',
        t.fee_paid || '',
        t.net_pnl || '',
        t.status || ''
      ];
    });
    exportTableToCSV(
      headers,
      rows,
      `trade_history_${month.month}_${new Date().toISOString().substring(0, 10)}.csv`
    );
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {/* ── Header ── */}
      <div 
        onClick={handleOpenDetailedReport}
        title="Click to view detailed performance report"
        style={{
          padding: '13px 18px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'var(--bg-secondary)',
          cursor: 'pointer',
          transition: 'background 0.2s ease, opacity 0.2s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--bg-card)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--bg-secondary)';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'rgba(96,165,250,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <BookOpen size={14} color="var(--accent)" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
                Trade History
              </div>
              <select
                value={historyFilter}
                onClick={(e) => e.stopPropagation()} // Prevent opening report modal when clicking the dropdown
                onChange={(e) => setHistoryFilter(e.target.value as any)}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  color: 'var(--text-primary)',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 8px',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="combined">Combined View</option>
                <option value="futures">Futures Only</option>
                <option value="spot">Spot Only</option>
              </select>
              <span style={{
                fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4,
                background: 'rgba(99,102,241,0.15)', color: 'var(--accent)',
                border: '1px solid rgba(99,102,241,0.3)',
                display: 'inline-flex', alignItems: 'center', gap: 3
              }}>
                <Sparkles size={8} /> Detailed Report
              </span>
              {canClearHistory && (
                <button
                  onClick={handleClearHistory}
                  disabled={clearing || !stats || stats.total === 0}
                  style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    color: 'rgb(248, 113, 113)',
                    border: '1px solid rgba(239, 68, 68, 0.2)',
                    borderRadius: 4,
                    padding: '2px 6px',
                    fontSize: 9,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    cursor: (clearing || !stats || stats.total === 0) ? 'not-allowed' : 'pointer',
                    opacity: (clearing || !stats || stats.total === 0) ? 0.4 : 1,
                    transition: 'all 0.2s',
                    marginLeft: 4,
                  }}
                  onMouseEnter={(e) => {
                    if (!clearing && stats && stats.total > 0) {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
                      e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!clearing && stats && stats.total > 0) {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                      e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.2)';
                    }
                  }}
                  title={`Clear history for ${mode.toUpperCase()} ${marketType.toUpperCase()}`}
                >
                  <Trash2 size={8} /> {clearing ? 'Clearing...' : 'Clear'}
                </button>
              )}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
              Full ledger — all closed trades
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        {stats && (
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            {[
              { label: 'Total Trades', value: stats.total, color: 'var(--text-primary)' },
              { label: 'Win Rate', value: `${stats.win_rate}%`, color: 'var(--profit)' },
              { label: 'Net P&L', value: fmt.usd(stats.net_pnl), color: colors.pnl(stats.net_pnl) },
            ].map((s) => (
              <div key={s.label} style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: s.color, fontFamily: 'var(--font-mono)', lineHeight: 1 }}>
                  {s.value}
                </div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 600, marginTop: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Monthly Groups ── */}
      <div style={{
        position: 'relative',
        paddingBottom: '12px',
        background: 'transparent',
      }}>
        <div style={{
          height: `${containerHeight}px`,
          overflowY: 'auto',
          scrollBehavior: 'smooth',
        }}>
          {loading && (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Loading trade history...
            </div>
          )}
          {!loading && monthly.length === 0 && (
            <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              <BookOpen size={24} color="var(--border-color)" style={{ marginBottom: 10 }} />
              <div>No trade history yet</div>
              <div style={{ fontSize: 10, marginTop: 4 }}>Trades appear here once bots execute</div>
            </div>
          )}
          {monthly.map((month) => {
            const isExpanded = expanded.includes(month.month);
            const monthPnlColor = colors.pnl(month.net_pnl);
            const isPositive = month.net_pnl >= 0;
            return (
              <div key={month.month}>
                {/* Month header */}
                <button
                  id={`month-${month.month}`}
                  onClick={() => toggleMonth(month.month)}
                  style={{
                    width: '100%', padding: '11px 18px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'var(--bg-secondary)', border: 'none',
                    borderBottom: '1px solid var(--border-color)',
                    borderLeft: `3px solid ${monthPnlColor}`,
                    cursor: 'pointer', textAlign: 'left',
                    transition: 'background 0.15s',
                  }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {isExpanded
                      ? <ChevronDown size={13} color="var(--text-muted)" />
                      : <ChevronRight size={13} color="var(--text-muted)" />}
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {new Date(month.month + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </span>
                    <span style={{
                      fontSize: 10, padding: '2px 8px', borderRadius: 20, fontWeight: 700,
                      background: 'var(--bg-input)', color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                    }}>
                      {month.count} trades
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isPositive
                      ? <TrendingUp size={12} color="var(--profit)" />
                      : <TrendingDown size={12} color="var(--loss)" />}
                    <span style={{ fontSize: 14, fontWeight: 800, fontFamily: 'var(--font-mono)', color: monthPnlColor }}>
                      {fmt.usd(month.net_pnl)}
                    </span>
                  </div>
                </button>

                {/* Trades table */}
                {isExpanded && (() => {
                  const searchVal = debouncedLedgerSearch[month.month] || '';
                  const sortCol = ledgerSortCol[month.month] || '';
                  const sortDir = ledgerSortDir[month.month] || 'asc';

                  const filteredTrades = (month.trades || []).filter((t: any) => {
                    if (!searchVal) return true;
                    const term = searchVal.toLowerCase();
                    return (
                      (t.symbol || '').toLowerCase().includes(term) ||
                      (t.direction || t.side || '').toLowerCase().includes(term) ||
                      (t.status || '').toLowerCase().includes(term) ||
                      (t.exit_reason || '').toLowerCase().includes(term) ||
                      (t.timeframe || t.trade_source?.timeframe || '').toLowerCase().includes(term) ||
                      (t.strategy_id || t.trade_source?.strategy_id || '').toLowerCase().includes(term) ||
                      (t.trade_source?.bot_name || '').toLowerCase().includes(term)
                    );
                  });

                  const sortedTrades = [...filteredTrades].sort((a, b) => {
                    if (!sortCol) return 0;
                    let valA: any = a[sortCol];
                    let valB: any = b[sortCol];
                    if (sortCol === 'direction' || sortCol === 'side') {
                      valA = (a.direction || a.side) === 'LONG' ? 'long' : 'short';
                      valB = (b.direction || b.side) === 'LONG' ? 'long' : 'short';
                    } else if (sortCol === 'net_pnl') {
                      valA = a.net_pnl ?? 0;
                      valB = b.net_pnl ?? 0;
                    } else if (sortCol === 'fee_paid') {
                      valA = a.fee_paid ?? 0;
                      valB = b.fee_paid ?? 0;
                    } else if (sortCol === 'actual_rr') {
                      valA = a.actual_rr ?? 0;
                      valB = b.actual_rr ?? 0;
                    } else if (sortCol === 'entry_price') {
                      valA = a.entry_price ?? 0;
                      valB = b.entry_price ?? 0;
                    } else if (sortCol === 'exit_price') {
                      valA = a.exit_price ?? 0;
                      valB = b.exit_price ?? 0;
                    } else if (sortCol === 'stop_loss') {
                      valA = a.stop_loss ?? 0;
                      valB = b.stop_loss ?? 0;
                    } else if (sortCol === 'take_profit') {
                      valA = a.take_profit ?? 0;
                      valB = b.take_profit ?? 0;
                    } else if (sortCol === 'duration') {
                      valA = a.opened_at && a.closed_at ? new Date(a.closed_at).getTime() - new Date(a.opened_at).getTime() : 0;
                      valB = b.opened_at && b.closed_at ? new Date(b.closed_at).getTime() - new Date(b.opened_at).getTime() : 0;
                    }

                    if (valA === undefined || valA === null) valA = '';
                    if (valB === undefined || valB === null) valB = '';

                    if (typeof valA === 'number' && typeof valB === 'number') {
                      return sortDir === 'asc' ? valA - valB : valB - valA;
                    }
                    return sortDir === 'asc'
                      ? String(valA).toLowerCase().localeCompare(String(valB).toLowerCase())
                      : String(valB).toLowerCase().localeCompare(String(valA).toLowerCase());
                  });

                  const renderSortIndicator = (col: string) => {
                    if (sortCol !== col) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>;
                    return sortDir === 'asc' 
                      ? <span style={{ color: 'var(--accent)', marginLeft: 4 }}>▲</span>
                      : <span style={{ color: 'var(--accent)', marginLeft: 4 }}>▼</span>;
                  };

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px 18px', background: 'var(--bg-primary)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>
                          Showing {sortedTrades.length} of {month.trades.length} trades
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            onClick={() => handleExportMonthCSV(month)}
                            style={{
                              background: 'rgba(59, 130, 246, 0.1)',
                              color: 'var(--accent)',
                              border: '1px solid rgba(59, 130, 246, 0.2)',
                              borderRadius: 6,
                              padding: '4px 10px',
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(59, 130, 246, 0.18)';
                              e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.35)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
                              e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.2)';
                            }}
                          >
                            Export CSV
                          </button>
                          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                            <input
                              type="text"
                              placeholder="Search month trades..."
                              value={ledgerSearch[month.month] || ''}
                              onChange={(e) => setLedgerSearch(prev => ({ ...prev, [month.month]: e.target.value }))}
                              style={{
                                background: 'var(--bg-input)',
                                border: '1px solid var(--border-color)',
                                borderRadius: 6,
                                color: 'var(--text-primary)',
                                padding: '4px 10px 4px 28px',
                                fontSize: 10,
                                outline: 'none',
                                width: 180,
                              }}
                            />
                            <Search size={11} style={{ position: 'absolute', left: 9, color: 'var(--text-muted)' }} />
                          </div>
                        </div>
                      </div>

                      <div className="desktop-only-table" style={{ overflowX: 'auto', width: '100%' }}>
                        <table className="data-table" style={{ fontSize: 11 }}>
                          <thead>
                            <tr>
                              <th style={{ width: 40 }}>#</th>
                              <th onClick={() => handleLedgerSort(month.month, 'symbol')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Symbol {renderSortIndicator('symbol')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'direction')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Side {renderSortIndicator('direction')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'entry_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Entry {renderSortIndicator('entry_price')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'exit_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Exit {renderSortIndicator('exit_price')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'stop_loss')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                SL {renderSortIndicator('stop_loss')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'take_profit')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                TP {renderSortIndicator('take_profit')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'exit_reason')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Exit Reason {renderSortIndicator('exit_reason')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'actual_rr')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Actual RR {renderSortIndicator('actual_rr')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'fee_paid')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Fee {renderSortIndicator('fee_paid')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'net_pnl')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Net P&L {renderSortIndicator('net_pnl')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'status')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Status {renderSortIndicator('status')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'opened_at')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Opened {renderSortIndicator('opened_at')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'closed_at')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Closed {renderSortIndicator('closed_at')}
                              </th>
                              <th onClick={() => handleLedgerSort(month.month, 'duration')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                                Duration {renderSortIndicator('duration')}
                              </th>
                              {canClearHistory && (
                                <th style={{ textAlign: 'right', paddingRight: 18 }}>Actions</th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {sortedTrades.map((t: any, i: number) => {
                              const pnlColor = colors.pnl(t.net_pnl);
                              const isLong = t.direction === 'LONG' || t.side === 'LONG';
                              const sourceLine = compactSourceLine(t);
                              return (
                                <tr key={t.id} style={{ transition: 'background-color 0.15s ease' }}>
                                  <td style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{i + 1}</td>
                                  <td style={{ fontWeight: 700, color: 'var(--accent)' }}>
                                    <div>{highlightSearchMatch(t.symbol, searchVal)}</div>
                                    <div
                                      title={sourceLine}
                                      style={{
                                        marginTop: 3,
                                        fontSize: 8,
                                        lineHeight: 1.2,
                                        fontWeight: 700,
                                        color: 'var(--text-muted)',
                                        letterSpacing: '0',
                                        whiteSpace: 'nowrap',
                                        maxWidth: 150,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                      }}
                                    >
                                      {sourceLine}
                                    </div>
                                  </td>
                                  <td>
                                    <span style={{
                                      display: 'inline-flex', alignItems: 'center', gap: 3,
                                      padding: '2px 7px', borderRadius: 5, fontSize: 9, fontWeight: 800,
                                      background: isLong ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                                      color: isLong ? 'var(--profit)' : 'var(--loss)',
                                      border: `1px solid ${isLong ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
                                    }}>
                                      {isLong ? '▲' : '▼'} {highlightSearchMatch(t.direction || t.side, searchVal)}
                                    </span>
                                  </td>
                                  <td style={{ fontFamily: 'var(--font-mono)' }}>{t.entry_price ? fmt.price(t.entry_price) : '—'}</td>
                                  <td style={{ fontFamily: 'var(--font-mono)' }}>{t.exit_price ? fmt.price(t.exit_price) : '—'}</td>
                                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)', fontSize: 10 }}>{fmt.price(t.stop_loss)}</td>
                                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)', fontSize: 10 }}>{fmt.price(t.take_profit)}</td>
                                  <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>{t.exit_reason ? highlightSearchMatch(t.exit_reason, searchVal) : '—'}</td>
                                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                                    {t.actual_rr != null ? `${t.actual_rr >= 0 ? '+' : ''}${t.actual_rr.toFixed(2)}R` : '—'}
                                  </td>
                                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)', fontSize: 10 }}>
                                    -{t.fee_paid?.toFixed(4) || '0'}
                                  </td>
                                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: pnlColor }}>
                                    {fmt.usd(t.net_pnl || 0)}
                                  </td>
                                  <td>
                                    <span style={{
                                      display: 'inline-block', padding: '2px 7px', borderRadius: 5,
                                      fontSize: 9, fontWeight: 800, letterSpacing: '0.04em',
                                      background: t.status === 'WIN'
                                        ? 'rgba(34,197,94,0.12)'
                                        : t.status === 'LOSS'
                                          ? 'rgba(239,68,68,0.12)'
                                          : 'rgba(245,158,11,0.12)',
                                      color: t.status === 'WIN'
                                        ? 'var(--profit)'
                                        : t.status === 'LOSS'
                                          ? 'var(--loss)'
                                          : 'var(--warning)',
                                      border: `1px solid ${t.status === 'WIN'
                                        ? 'rgba(34,197,94,0.25)'
                                        : t.status === 'LOSS'
                                          ? 'rgba(239,68,68,0.25)'
                                          : 'rgba(245,158,11,0.25)'}`,
                                    }}>
                                      {highlightSearchMatch(t.status, searchVal)}
                                    </span>
                                  </td>
                                  <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                    {t.opened_at ? fmt.ts(t.opened_at) : '—'}
                                  </td>
                                  <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                    {t.closed_at ? fmt.ts(t.closed_at) : '—'}
                                  </td>
                                  <td style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                    {t.opened_at && t.closed_at ? fmt.duration(t.opened_at, t.closed_at) : '—'}
                                  </td>
                                  {canClearHistory && (
                                    <td style={{ textAlign: 'right', paddingRight: 18 }}>
                                      <button
                                        onClick={(e) => handleDeleteTrade(t, e)}
                                        disabled={deletingTradeId === t.id}
                                        title="Delete this history row"
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          width: 26,
                                          height: 24,
                                          borderRadius: 6,
                                          background: 'rgba(239,68,68,0.1)',
                                          border: '1px solid rgba(239,68,68,0.22)',
                                          color: 'var(--loss)',
                                          cursor: deletingTradeId === t.id ? 'not-allowed' : 'pointer',
                                          opacity: deletingTradeId === t.id ? 0.5 : 1,
                                        }}
                                      >
                                        {deletingTradeId === t.id ? <Minus size={10} /> : <Trash2 size={11} />}
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="mobile-only-cards" style={{ padding: '4px 0' }}>
                        {sortedTrades.map((t: any, idx: number) => {
                          const pnlColor = colors.pnl(t.net_pnl);
                          const isLong = t.direction === 'LONG' || t.side === 'LONG';
                          const sourceLine = compactSourceLine(t);
                          return (
                            <div key={t.id} className="mobile-bot-card glass" style={{
                              padding: 14,
                              borderRadius: 12,
                              border: '1px solid var(--border-color)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                              background: 'var(--bg-card)',
                              marginBottom: 8,
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginRight: 6 }}>#{idx + 1}</span>
                                  <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--accent)' }}>
                                    {highlightSearchMatch(t.symbol, searchVal)}
                                  </span>
                                </div>
                                <div style={{
                                  marginTop: 5,
                                  fontSize: 9,
                                  lineHeight: 1.2,
                                  fontWeight: 700,
                                  color: 'var(--text-muted)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}>
                                  {sourceLine}
                                </div>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <span style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 3,
                                    padding: '2px 7px', borderRadius: 5, fontSize: 9, fontWeight: 800,
                                    background: isLong ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                                    color: isLong ? 'var(--profit)' : 'var(--loss)',
                                    border: `1px solid ${isLong ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
                                  }}>
                                    {isLong ? '▲' : '▼'} {highlightSearchMatch(t.direction || t.side, searchVal)}
                                  </span>
                                  <span style={{
                                    display: 'inline-block', padding: '2px 7px', borderRadius: 5,
                                    fontSize: 9, fontWeight: 800, letterSpacing: '0.04em',
                                    background: t.status === 'WIN' ? 'rgba(34,197,94,0.12)' : t.status === 'LOSS' ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)',
                                    color: t.status === 'WIN' ? 'var(--profit)' : t.status === 'LOSS' ? 'var(--loss)' : 'var(--warning)',
                                    border: `1px solid ${t.status === 'WIN' ? 'rgba(34,197,94,0.25)' : t.status === 'LOSS' ? 'rgba(239,68,68,0.25)' : 'rgba(245,158,11,0.25)'}`,
                                  }}>
                                    {highlightSearchMatch(t.status, searchVal)}
                                  </span>
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, fontSize: 11, borderBottom: '1px dashed var(--border-color)', paddingBottom: 8 }}>
                                <div>
                                  <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>ENTRY PRICE</div>
                                  <div style={{ fontFamily: 'var(--font-mono)' }}>{t.entry_price ? fmt.price(t.entry_price) : '—'}</div>
                                </div>
                                <div>
                                  <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>EXIT PRICE</div>
                                  <div style={{ fontFamily: 'var(--font-mono)' }}>{t.exit_price ? fmt.price(t.exit_price) : '—'}</div>
                                </div>
                                <div>
                                  <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>NET P&L</div>
                                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: pnlColor }}>
                                    {fmt.usd(t.net_pnl || 0)}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, fontSize: 11 }}>
                                <div>
                                  <div style={{ color: 'var(--loss)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>STOP LOSS</div>
                                  <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)', fontSize: 10 }}>{fmt.price(t.stop_loss)}</div>
                                </div>
                                <div>
                                  <div style={{ color: 'var(--profit)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>TAKE PROFIT</div>
                                  <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)', fontSize: 10 }}>{fmt.price(t.take_profit)}</div>
                                </div>
                                <div>
                                  <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>REASON / R:R</div>
                                  <div style={{ fontWeight: 600 }}>{t.exit_reason ? highlightSearchMatch(t.exit_reason, searchVal) : '—'}</div>
                                  <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                                    Actual RR: <strong style={{ color: 'var(--text-secondary)' }}>{t.actual_rr != null ? `${t.actual_rr.toFixed(2)}R` : '—'}</strong>
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: 6, fontSize: 10, color: 'var(--text-muted)' }}>
                                <span>Fee: <strong style={{ color: 'var(--loss)' }}>-${t.fee_paid?.toFixed(4) || '0'}</strong></span>
                                <span>{t.opened_at ? fmt.ts(t.opened_at) : '—'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>

        {/* Resize Handle at the bottom of the container */}
        <div
          onMouseDown={handleResizeMouseDown}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '10px',
            cursor: 'ns-resize',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-color)',
            userSelect: 'none',
            transition: 'background 0.2s',
            zIndex: 10,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(99, 102, 241, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--bg-secondary)';
          }}
        >
          <div style={{
            width: '32px',
            height: '4px',
            borderRadius: '2px',
            background: 'var(--text-muted)',
            opacity: 0.5,
          }} />
        </div>
      </div>

      {showDetailedReport && mounted && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(7, 11, 20, 0.85)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '16px',
          overflowY: 'auto',
          animation: 'fade-in 0.2s ease',
        }}>
          <div style={{
            width: '100%',
            maxWidth: 1450,
            height: 'calc(100% - 32px)',
            maxHeight: 'calc(100% - 32px)',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            borderRadius: 16,
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
            overflow: 'hidden',
            margin: 'auto',
            animation: 'scale-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-secondary)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                  color: '#ffffff',
                  fontSize: 10,
                  fontWeight: 900,
                  padding: '4px 10px',
                  borderRadius: 6,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  boxShadow: '0 2px 10px rgba(99, 102, 241, 0.25)',
                }}>
                  ⚡ COMBINED PORTFOLIO
                </span>
                
                <span style={{ 
                  fontSize: 15, 
                  fontWeight: 800, 
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em',
                }}>
                  {marketType === 'spot' ? 'Multi-Coin Spot' : 'Multi-Coin Futures'} {(rawHistoryTrades.find(t => t.exchange)?.exchange || 'BINANCE').toUpperCase()} Aggregate Performance Report
                </span>

                <span style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border-color)',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 6,
                }}>
                  {Array.from(new Set(rawHistoryTrades.map(t => t.symbol))).length} Coins Aggregated
                </span>
              </div>
              
              <button
                onClick={() => setShowDetailedReport(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 6,
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  e.currentTarget.style.color = 'var(--loss)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Controls (Filters) */}
            <div style={{
              padding: '14px 24px',
              background: 'var(--bg-card)',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 20,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Start Date:</span>
                <input
                  type="date"
                  value={filterDateFrom}
                  onChange={(e) => setFilterDateFrom(e.target.value)}
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    color: 'var(--text-primary)',
                    padding: '5px 10px',
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>End Date:</span>
                <input
                  type="date"
                  value={filterDateTo}
                  onChange={(e) => setFilterDateTo(e.target.value)}
                  style={{
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    color: 'var(--text-primary)',
                    padding: '5px 10px',
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    outline: 'none',
                  }}
                />
              </div>



              <button
                onClick={() => {
                  const activeTrades = rawHistoryTrades.filter(t => t.status === 'WIN' || t.status === 'LOSS');
                  if (activeTrades.length > 0) {
                    const dates = activeTrades
                      .map(t => t.opened_at ? t.opened_at.substring(0, 10) : '')
                      .filter(Boolean)
                      .sort();
                    if (dates.length > 0) {
                      setFilterDateFrom(dates[0]);
                      setFilterDateTo(dates[dates.length - 1]);
                    } else {
                      setFilterDateFrom('');
                      setFilterDateTo('');
                    }
                  } else {
                    setFilterDateFrom('');
                    setFilterDateTo('');
                  }
                }}
                style={{
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: '1px solid var(--border-color)',
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  marginLeft: 'auto',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--text-muted)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }}
              >
                Reset Filters
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '24px',
              background: 'var(--bg-primary)',
            }}>
              {modalLoading ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  gap: 12,
                  color: 'var(--text-muted)',
                }}>
                  <div className="spinner" style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: '2px solid rgba(99,102,241,0.1)',
                    borderTopColor: 'var(--accent)',
                    animation: 'spin 1s linear infinite',
                  }} />
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Analyzing historical trade ledger...</div>
                </div>
              ) : (!finalResults || finalResults.total_trades === 0) ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  color: 'var(--text-muted)',
                  textAlign: 'center',
                  padding: 48,
                }}>
                  <BookOpen size={48} color="var(--border-color)" style={{ marginBottom: 16 }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>No Trades Found</div>
                  <div style={{ fontSize: 12, marginTop: 6, maxWidth: 360 }}>
                    No completed trades match the current filters or market type in this trading mode.
                  </div>
                </div>
              ) : (
                <BacktestResults results={finalResults} headingOverride="Detailed Performance Statistics" isTradeHistory={true} />
              )}
            </div>
            {/* Modal Footer */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'linear-gradient(90deg, var(--bg-secondary) 0%, rgba(96, 165, 250, 0.03) 50%, var(--bg-secondary) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 10,
              color: 'var(--text-muted)',
              fontWeight: 600,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: 'var(--text-muted)' }}>RSC Solid Strategy Engine</span>
                <span style={{ color: 'var(--border-color)' }}>•</span>
                <span style={{ color: 'var(--accent)', fontWeight: 700 }}>System Execution Report</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={13} color="var(--profit)" />
                <span style={{ color: 'var(--text-primary)', fontWeight: 700, letterSpacing: '0.03em' }}>
                  Ready & Validated
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <style jsx global>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes modal-fade-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @media (min-width: 768px) {
          .desktop-only-table {
            display: block !important;
          }
          .mobile-only-cards {
            display: none !important;
          }
        }
        @media (max-width: 767px) {
          .desktop-only-table {
            display: none !important;
          }
          .mobile-only-cards {
            display: flex !important;
            flex-direction: column;
            gap: 12px;
            padding: 12px 16px;
          }
        }
      `}</style>
    </div>
  );
}
