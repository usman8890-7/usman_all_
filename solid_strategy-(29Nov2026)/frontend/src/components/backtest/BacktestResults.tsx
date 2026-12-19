'use client';

import React, { useState, useEffect } from 'react';
import { fmt, colors } from '@/lib/utils';
import { useDebounce, usePersistentTableState, highlightSearchMatch } from '@/lib/tableUtils';
import { DailyBreakdownChart } from './DailyBreakdownChart';
import { EquityCurveChart } from './EquityCurveChart';
import { ExportReport } from './ExportReport';
import { computeBacktestProfitableMonths, computeProfitableMonthsCount } from '@/lib/backtestMetrics';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from 'recharts';
import {
  CheckCircle, XCircle, ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown,
  Calendar, Clock, ChevronDown, ChevronUp, Search, Sliders, X,
} from 'lucide-react';
import { useAbsoluteRanks } from '@/hooks/useAbsoluteRanks';

const STRATEGY_LABELS: Record<string, string> = {
  dual_governance_scenario_2: 'Solid Strategy Quantitative Engine',
};

interface BacktestResultsProps {
  results: any;
  longOnly?: boolean;
  headingOverride?: string;
  isTradeHistory?: boolean;
  onCloseReport?: () => void;
  fromHistory?: boolean;
  initialMinWinRate?: number;
  initialMaxDrawdown?: number;
  initialMinStreak?: number;
  initialMinPF?: number;
  initialMinTrades?: number;
  initialMinProfit?: number | '';
  initialSearch?: string;
}

function calcDays(from: string, to: string): number {
  try {
    const a = new Date(from), b = new Date(to);
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
    return Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  } catch { return 0; }
}

function calcTotalMonths(fromStr: string, toStr: string): number {
  try {
    if (!fromStr || !toStr) return 1;
    const a = new Date(fromStr);
    const b = new Date(toStr);
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return 1;
    const yDiff = b.getFullYear() - a.getFullYear();
    const mDiff = b.getMonth() - a.getMonth();
    return Math.max(1, yDiff * 12 + mDiff + 1);
  } catch {
    return 1;
  }
}

function directionLabel(dir: string): string {
  if (!dir) return 'Long + Short';
  if (dir === 'long') return '▲ Long Only';
  if (dir === 'short') return '▼ Short Only';
  return '▲▼ Long + Short';
}

function calcDurationLabel(entryStr: string, exitStr: string, timeframe?: string): string {
  if (!entryStr || !exitStr) return 'N/A';
  try {
    const entry = new Date(entryStr);
    const exit = new Date(exitStr);
    if (isNaN(entry.getTime()) || isNaN(exit.getTime())) return 'N/A';

    let diffMs = exit.getTime() - entry.getTime();
    let isSameCandle = false;
    if (diffMs <= 0) {
      isSameCandle = true;
      // Use timeframe candle size as maximum duration
      if (timeframe) {
        const match = timeframe.match(/^(\d+)([dhm])$/i);
        if (match) {
          const val = parseInt(match[1]);
          const unit = match[2].toLowerCase();
          if (unit === 'd') diffMs = val * 24 * 60 * 60 * 1000;
          else if (unit === 'h') diffMs = val * 60 * 60 * 1000;
          else if (unit === 'm') diffMs = val * 60 * 1000;
        } else {
          diffMs = 4 * 60 * 60 * 1000; // default 4h
        }
      } else {
        diffMs = 4 * 60 * 60 * 1000; // default 4h
      }
    }

    const diffMins = Math.floor(diffMs / (1000 * 60));
    const mins = diffMins % 60;
    const totalHours = Math.floor(diffMins / 60);
    const hours = totalHours % 24;
    const days = Math.floor(totalHours / 24);

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);

    const label = parts.join(' ');
    return isSameCandle ? `< ${label}` : label;
  } catch {
    return 'N/A';
  }
}

function stripDurationLeadingZeros(label: string): string {
  return String(label || '').replace(/\b0+(\d+)([dhm])\b/g, '$1$2');
}

// ── Monthly breakdown builder ──────────────────────────────────────────────────
interface MonthGroup {
  label: string;       // e.g. "Jan 2025"
  dateFrom: string;
  dateTo: string;
  trades: any[];
  wins: number;
  losses: number;
  netPnl: number;
  winRate: number;
  days: number;
  tradesCount: number;
}

function buildMonthlyGroups(trades: any[], dailyBreakdown?: any[]): MonthGroup[] {
  if ((!trades || trades.length === 0) && (!dailyBreakdown || dailyBreakdown.length === 0)) return [];
  const map = new Map<string, MonthGroup>();

  if (trades && trades.length > 0) {
    trades.forEach(t => {
      const d = new Date(t.exit_date || t.exitDate || t.entry_date || t.entryDate || '');
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!map.has(key)) {
        const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        map.set(key, {
          label, dateFrom: key + '-01', dateTo: '',
          trades: [], wins: 0, losses: 0, netPnl: 0, winRate: 0, days: 0, tradesCount: 0,
        });
      }
      const g = map.get(key)!;
      g.trades.push(t);
      const pnl = t.net_pnl_usd ?? t.pnl ?? 0;
      g.netPnl += pnl;
      if (t.status === 'WIN') g.wins++;
      else if (t.status === 'LOSS') g.losses++;
    });
    map.forEach(g => {
      g.tradesCount = g.trades.length;
    });
  } else if (dailyBreakdown && dailyBreakdown.length > 0) {
    dailyBreakdown.forEach(day => {
      const dateStr = day.date || '';
      if (!dateStr || dateStr.length < 7) return;
      const yearMonth = dateStr.substring(0, 7); // "YYYY-MM"
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return;

      if (!map.has(yearMonth)) {
        const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        map.set(yearMonth, {
          label, dateFrom: yearMonth + '-01', dateTo: '',
          trades: [], wins: 0, losses: 0, netPnl: 0, winRate: 0, days: 0, tradesCount: 0,
        });
      }
      const g = map.get(yearMonth)!;
      g.netPnl += (day.pnl_usd ?? day.pnl ?? 0);
      g.wins += (day.wins ?? 0);
      g.losses += (day.losses ?? 0);
      g.tradesCount += (day.trades ?? 0);
    });
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, g]) => {
      const total = g.wins + g.losses;
      g.winRate = total > 0 ? (g.wins / total) * 100 : 0;
      return g;
    });
}

function computeConsecStreak(trades: any[]): number {
  if (!trades || trades.length === 0) return 0;
  const monthlyPnls: Record<string, number> = {};
  trades.forEach(t => {
    const dateStr = t.entry_date || t.entryDate || t.opened_at || '';
    if (!dateStr) return;
    const yearMonth = dateStr.substring(0, 7); // "YYYY-MM"
    const pnl = t.net_pnl_usd ?? t.pnl ?? t.net_pnl ?? 0;
    monthlyPnls[yearMonth] = (monthlyPnls[yearMonth] || 0) + pnl;
  });
  const sortedMonths = Object.keys(monthlyPnls).sort();
  let maxStreak = 0;
  let currentStreak = 0;
  sortedMonths.forEach(m => {
    if (monthlyPnls[m] > 0) {
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
  });
  return maxStreak;
}

// ── Collapsible section wrapper ────────────────────────────────────────────────
function Collapsible({ title, badge, defaultOpen = false, children }: {
  title: string; badge?: string; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', padding: '13px 18px',
          background: 'transparent', border: 'none', cursor: 'pointer',
          borderBottom: open ? '1px solid var(--border-subtle)' : 'none',
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
          {badge && (
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
              background: 'var(--accent-dim)', color: 'var(--accent)',
              border: '1px solid var(--border-accent)',
            }}>{badge}</span>
          )}
        </div>
        <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>
      {open && (
        <div style={{ padding: '16px 18px', background: 'var(--bg-primary)' }}>
          {children}
        </div>
      )}
    </div>
  );
}


const pnlColor = (v: number) => (v >= 0 ? 'var(--profit)' : 'var(--loss)');

interface CoinResultRowProps {
  idx: number; symbol: string; pnl: number; wr: number;
  trades: number; wins: number; losses: number;
  pf: number; roi: string; isPos: boolean;
  timeframe: string; direction: string;
  streak: number;
  profitableMonthsCount: number;
  totalMonths: number;
  onViewDetail: () => void;
}

function CoinResultRow({
  idx, symbol, pnl, wr, trades, wins, losses, pf, roi, isPos,
  timeframe, direction, streak, profitableMonthsCount, totalMonths, onViewDetail,
}: CoinResultRowProps) {
  return (
    <div style={{
      marginBottom: 6,
      borderRadius: 12,
      overflow: 'hidden',
      border: `1px solid ${isPos ? 'rgba(52,211,153,0.25)' : 'rgba(239,68,68,0.25)'}`,
      background: 'transparent',
      boxShadow: 'none',
      animation: 'fadeSlideIn 0.35s ease',
      transition: 'all 0.2s ease',
    }}>
      {/* ── Summary Row ── */}
      <div
        onClick={onViewDetail}
        className="backtest-coin-row"
        style={{
          background: 'var(--bg-card)',
          cursor: 'pointer',
        }}
      >
        <div className="coin-meta-left">
          {/* Index badge */}
          <span style={{
            fontSize: 10,
            fontWeight: 800,
            color: 'var(--text-muted)',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 6,
            padding: '2px 7px',
            minWidth: 28,
            textAlign: 'center',
            flexShrink: 0,
            whiteSpace: 'nowrap',
            transition: 'all 0.2s ease',
          }}>#{idx + 1}</span>

          {/* Symbol */}
          <span style={{ fontSize: 15, fontWeight: 900, color: 'var(--accent)', fontFamily: 'var(--font-mono)', minWidth: 100, flexShrink: 0, whiteSpace: 'nowrap' }}>
            {symbol}
          </span>

          {/* TF + Direction */}
          <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, flexShrink: 0, whiteSpace: 'nowrap' }}>
            {timeframe} · {direction || 'both'}
          </span>
        </div>

        <div className="coin-stats-group">
          {/* Trades */}
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap' }}>
            {trades} trades
          </span>
          <span className="row-spacer">·</span>

          {/* W/L */}
          <span style={{ fontSize: 11, fontWeight: 800, flexShrink: 0, whiteSpace: 'nowrap' }}>
            <span style={{ color: 'var(--profit)' }}>{wins}W</span>
            <span style={{ color: 'var(--text-muted)', margin: '0 3px' }}>/</span>
            <span style={{ color: 'var(--loss)' }}>{losses}L</span>
          </span>
          <span className="row-spacer">·</span>

          {/* Win Rate */}
          <span style={{ fontSize: 13, fontWeight: 900, color: wr >= 50 ? 'var(--profit)' : 'var(--loss)', flexShrink: 0, whiteSpace: 'nowrap' }}>
            {wr.toFixed(1)}%
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, marginLeft: -6, flexShrink: 0, whiteSpace: 'nowrap' }}>WR</span>

          <span className="row-spacer">·</span>

          {/* Profit Factor */}
          <span style={{ fontSize: 11, fontWeight: 800, color: pf >= 1.5 ? 'var(--profit)' : pf >= 1 ? 'var(--warning)' : 'var(--loss)', flexShrink: 0, whiteSpace: 'nowrap' }}>
            PF {pf.toFixed(2)}
          </span>
          <span className="row-spacer">·</span>

          {/* Consecutive Streak */}
          <span style={{ fontSize: 11, fontWeight: 800, color: streak >= Math.ceil(totalMonths * 0.8) ? 'var(--profit)' : 'var(--text-secondary)', flexShrink: 0, whiteSpace: 'nowrap' }} title="Maximum consecutive profitable months">
            {streak >= Math.ceil(totalMonths * 0.8) ? '🔥 ' : ''}{streak}mo streak
          </span>

          <span className="row-spacer">·</span>

          {/* Total Profitable Months */}
          <span style={{ fontSize: 11, fontWeight: 800, color: profitableMonthsCount >= Math.ceil(totalMonths * 0.8) ? 'var(--profit)' : 'var(--text-secondary)', flexShrink: 0, whiteSpace: 'nowrap' }} title="Total profitable months">
            {profitableMonthsCount}/{totalMonths}mo profitable
          </span>

          <span className="row-spacer">·</span>

          {/* ROI */}
          <span style={{ fontSize: 11, fontWeight: 800, color: isPos ? 'var(--profit)' : 'var(--loss)', flexShrink: 0, whiteSpace: 'nowrap' }}>
            ROI {isPos ? '+' : ''}{roi}%
          </span>

          {/* PnL badge */}
          <span className="coin-pnl-badge" style={{
            fontSize: 14, fontWeight: 900, fontFamily: 'var(--font-mono)',
            padding: '4px 12px', borderRadius: 8,
            background: isPos ? 'rgba(52,211,153,0.15)' : 'rgba(239,68,68,0.15)',
            color: pnlColor(pnl),
            border: `1px solid ${isPos ? 'rgba(52,211,153,0.35)' : 'rgba(239,68,68,0.35)'}`,
            marginLeft: 4,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}>
            {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)} USD
          </span>

          {/* Detail Arrow */}
          <span style={{
            marginLeft: 8,
            fontSize: 14,
            fontWeight: 900,
            color: 'var(--accent)',
            transition: 'all 0.2s ease',
          }}>
            ➔
          </span>
        </div>
      </div>
    </div>
  );
}


export function BacktestResults({
  results: rawResults,
  longOnly = false,
  headingOverride,
  isTradeHistory = false,
  onCloseReport,
  fromHistory = false,
  initialMinWinRate,
  initialMaxDrawdown,
  initialMinStreak,
  initialMinPF,
  initialMinTrades,
  initialMinProfit,
  initialSearch,
}: BacktestResultsProps) {
  // Check if this results object contains multiple coins
  const uniqueCoins = React.useMemo(() => {
    if (Array.isArray(rawResults?.trades) && rawResults.trades.length > 0) {
      return new Set(rawResults.trades.map((t: any) => t.symbol)).size;
    }
    if (Array.isArray(rawResults?.coins)) {
      return rawResults.coins.length;
    }
    return 1;
  }, [rawResults?.trades, rawResults?.coins]);

  const isCombined = React.useMemo(() => {
    return rawResults?.symbol?.startsWith("MULTI") || rawResults?.isPortfolioCombined || rawResults?.isPortfolio || uniqueCoins > 1;
  }, [rawResults, uniqueCoins]);

  // Optimizer & Filter States for Per-Coin Summary
  const [coinMinWinRate, setCoinMinWinRate] = useState<number>(initialMinWinRate ?? 0);
  const [coinMaxDrawdown, setCoinMaxDrawdown] = useState<number>(initialMaxDrawdown ?? 100);
  const [coinMinStreak, setCoinMinStreak] = useState<number>(initialMinStreak ?? 0);
  const [coinMinPF, setCoinMinPF] = useState<number>(initialMinPF ?? 0);
  const [coinMinTrades, setCoinMinTrades] = useState<number>(initialMinTrades ?? 0);
  const [coinMinProfit, setCoinMinProfit] = useState<number | ''>(initialMinProfit ?? '');
  const [coinSearch, setCoinSearch] = useState<string>(initialSearch ?? '');

  useEffect(() => {
    setCoinMinWinRate(initialMinWinRate ?? 0);
    setCoinMaxDrawdown(initialMaxDrawdown ?? 100);
    setCoinMinStreak(initialMinStreak ?? 0);
    setCoinMinPF(initialMinPF ?? 0);
    setCoinMinTrades(initialMinTrades ?? 0);
    setCoinMinProfit(initialMinProfit ?? '');
    setCoinSearch(initialSearch ?? '');
  }, [initialMinWinRate, initialMaxDrawdown, initialMinStreak, initialMinPF, initialMinTrades, initialMinProfit, initialSearch]);

  // Sorting States for Coins
  const [coinSortColumn, setCoinSortColumn] = useState<string>('symbol');
  const [coinSortDirection, setCoinSortDirection] = useState<'asc' | 'desc'>('asc');

  // Custom states for Backtest History
  const [drilledResult, setDrilledResult] = useState<any | null>(null);
  const [sortBy, setSortBy] = useState<'default' | 'gainer' | 'loser'>('default');
  const [showFilters, setShowFilters] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'overview' | 'chart' | 'equity' | 'analytics' | 'trades' | 'coins'>('overview');

  const prevIdRef = React.useRef<string | number | undefined>(undefined);

  useEffect(() => {
    const currentId = rawResults?.id || rawResults?.run_id || rawResults?.jobId || rawResults?.symbol;
    if (prevIdRef.current !== currentId) {
      setDrilledResult(null);
      setActiveTab('overview');
      prevIdRef.current = currentId;
    }
  }, [rawResults]);
  const { cmcRanks } = useAbsoluteRanks(rawResults?.config?.exchange, rawResults?.config?.market_type);

  // Group trades by coin and calculate individual stats
  const coinGroupedList = React.useMemo<any[]>(() => {
    if (!isCombined) {
      if (!rawResults) return [];
      const coinSymbol = rawResults.symbol || 'UNKNOWN';
      const pnl = rawResults.net_pnl_usd ?? rawResults.pnl ?? 0;
      const wins = rawResults.winning_trades ?? rawResults.wins ?? 0;
      const losses = rawResults.losing_trades ?? rawResults.losses ?? 0;
      const totalTrades = rawResults.total_trades ?? 0;
      const winRate = rawResults.win_rate ?? (totalTrades > 0 ? (wins / totalTrades) * 100 : 0);
      const profitFactor = rawResults.profit_factor ?? 0;
      const maxDrawdown = rawResults.max_drawdown_pct ?? rawResults.maxDrawdownPct ?? 0;

      return [{
        symbol: coinSymbol,
        net_pnl_usd: pnl,
        win_rate: winRate,
        total_trades: totalTrades,
        winning_trades: wins,
        losing_trades: losses,
        profit_factor: profitFactor,
        max_drawdown_pct: maxDrawdown,
        streak: computeBacktestProfitableMonths(rawResults),
        profitableMonthsCount: computeProfitableMonthsCount(rawResults),
        totalMonths: calcTotalMonths(rawResults.date_from, rawResults.date_to),
        trades: rawResults.trades || [],
      }];
    }

    if (Array.isArray(rawResults?.coins) && rawResults.coins.length > 0) {
      const tradesBySymbol: Record<string, any[]> = {};
      if (Array.isArray(rawResults.trades)) {
        rawResults.trades.forEach((t: any) => {
          const sym = t.symbol || 'UNKNOWN';
          if (!tradesBySymbol[sym]) {
            tradesBySymbol[sym] = [];
          }
          tradesBySymbol[sym].push(t);
        });
      }

      return rawResults.coins.map((coin: any) => {
        const coinTrades = tradesBySymbol[coin.symbol] || [];
        return {
          symbol: coin.symbol || 'UNKNOWN',
          net_pnl_usd: coin.net_pnl_usd ?? coin.pnl ?? 0,
          win_rate: coin.win_rate ?? 0,
          total_trades: coin.total_trades ?? 0,
          winning_trades: coin.winning_trades ?? 0,
          losing_trades: coin.losing_trades ?? 0,
          profit_factor: coin.profit_factor ?? 0,
          max_drawdown_pct: coin.max_drawdown_pct ?? coin.maxDrawdownPct ?? 0,
          streak: computeBacktestProfitableMonths(coin),
          profitableMonthsCount: computeProfitableMonthsCount(coin),
          totalMonths: calcTotalMonths(rawResults.date_from, rawResults.date_to),
          trades: coinTrades,
        };
      });
    }

    if ((!rawResults?.trades || rawResults.trades.length === 0) && Array.isArray(rawResults?.coins)) {
      return rawResults.coins.map((coin: any) => ({
        symbol: coin.symbol || 'UNKNOWN',
        net_pnl_usd: coin.net_pnl_usd ?? coin.pnl ?? 0,
        win_rate: coin.win_rate ?? 0,
        total_trades: coin.total_trades ?? 0,
        winning_trades: coin.winning_trades ?? 0,
        losing_trades: coin.losing_trades ?? 0,
        profit_factor: coin.profit_factor ?? 0,
        max_drawdown_pct: coin.max_drawdown_pct ?? 0,
        streak: computeBacktestProfitableMonths(coin),
        profitableMonthsCount: computeProfitableMonthsCount(coin),
        totalMonths: calcTotalMonths(rawResults.date_from, rawResults.date_to),
        trades: [],
      }));
    }

    if (!rawResults?.trades || rawResults.trades.length === 0) return [];

    const groups: Record<string, any[]> = {};
    rawResults.trades.forEach((t: any) => {
      const sym = t.symbol || 'UNKNOWN';
      if (!groups[sym]) {
        groups[sym] = [];
      }
      groups[sym].push(t);
    });

    return Object.entries(groups).map(([symbol, trades]) => {
      const pnl = trades.reduce((acc, t) => acc + (t.net_pnl_usd ?? t.pnl ?? 0), 0);
      const wins = trades.filter(t => t.status === 'WIN').length;
      const losses = trades.filter(t => t.status === 'LOSS').length;
      const totalTrades = trades.length;
      const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;

      let grossProfit = 0;
      let grossLoss = 0;
      trades.forEach(t => {
        const val = t.net_pnl_usd ?? t.pnl ?? 0;
        if (val > 0) grossProfit += val;
        else grossLoss += Math.abs(val);
      });
      const pf = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.0 : 0.0;

      // Drawdown calculation: peak-to-trough cumulative PnL
      const sortedTrades = [...trades].sort((a, b) => {
        const da = new Date(a.exit_date || a.exitDate || a.entry_date || a.entryDate || 0).getTime();
        const db = new Date(b.exit_date || b.exitDate || b.entry_date || b.entryDate || 0).getTime();
        return da - db;
      });
      const isSharedMode = rawResults.allocation_mode === 'shared' || rawResults.allocation_mode === 'combined';
      const coinStartingCapital = isSharedMode
        ? (rawResults.allowed_trading_capital ?? rawResults.account_size ?? 10000)
        : ((rawResults.allowed_trading_capital ?? rawResults.account_size ?? 10000) / uniqueCoins);

      let peak = 0;
      let maxDdUsd = 0;
      let maxDdPct = 0;
      let currentPnL = 0;
      sortedTrades.forEach(t => {
        const val = t.net_pnl_usd ?? t.pnl ?? 0;
        currentPnL += val;
        if (currentPnL > peak) peak = currentPnL;
        const dd = peak - currentPnL;
        if (dd > maxDdUsd) maxDdUsd = dd;

        const peakEquity = coinStartingCapital + peak;
        const ddPct = peakEquity > 0 ? (dd / peakEquity) * 100 : 0;
        if (ddPct > maxDdPct) maxDdPct = ddPct;
      });
      maxDdPct = Math.min(100, maxDdPct);

      // Profitable months calculation
      const profitableMonths = computeBacktestProfitableMonths({ trades });
      const profitableMonthsCount = computeProfitableMonthsCount({ trades });

      const totalMonths = calcTotalMonths(rawResults.date_from, rawResults.date_to);

      return {
        symbol,
        net_pnl_usd: pnl,
        win_rate: winRate,
        total_trades: totalTrades,
        winning_trades: wins,
        losing_trades: losses,
        profit_factor: pf,
        max_drawdown_pct: maxDdPct,
        streak: profitableMonths,
        profitableMonthsCount,
        totalMonths,
        trades,
      };
    });
  }, [isCombined, rawResults, rawResults?.trades, rawResults?.coins, rawResults?.account_size, rawResults?.allowed_trading_capital, uniqueCoins]);


  // Filter grouped coins list
  const filteredCoins = React.useMemo(() => {
    const symbolsConfigList = rawResults?.config?.symbols || [];
    return coinGroupedList.filter((c, originalIdx) => {
      if (c.win_rate < coinMinWinRate) return false;
      if (c.max_drawdown_pct > coinMaxDrawdown) return false;
      if (c.streak < coinMinStreak) return false;
      if (c.profit_factor < coinMinPF) return false;
      if (c.profitableMonthsCount < coinMinTrades) return false;
      if (coinMinProfit !== '' && coinMinProfit !== undefined && coinMinProfit !== null && c.net_pnl_usd < coinMinProfit) return false;
      if (coinSearch) {
        const query = coinSearch.trim().toLowerCase();
        const matchesSymbol = c.symbol.toLowerCase().includes(query);
        const cleanQuery = query.replace('#', '');
        
        const coinRank = (cmcRanks[c.symbol] !== undefined && cmcRanks[c.symbol] !== 9999)
          ? cmcRanks[c.symbol]
          : (symbolsConfigList.indexOf(c.symbol) !== -1 ? symbolsConfigList.indexOf(c.symbol) + 1 : originalIdx + 1);
          
        const matchesRank = coinRank !== null && String(coinRank).includes(cleanQuery);
        if (!matchesSymbol && !matchesRank) return false;
      }
      return true;
    });
  }, [coinGroupedList, coinMinWinRate, coinMaxDrawdown, coinMinStreak, coinMinPF, coinMinTrades, coinMinProfit, coinSearch, cmcRanks, rawResults?.config?.symbols]);

  // Compute scale factor based on filtered coins count
  const scaleFactor = 1.0;

  // Apply scaling to the filtered coins list for display in the table
  const scaledCoins = filteredCoins;

  // Sort scaled coins list
  const sortedCoins = React.useMemo(() => {
    const symbolsConfigList = rawResults?.config?.symbols || [];
    return [...scaledCoins].sort((a, b) => {
      if (sortBy === 'gainer') {
        return b.net_pnl_usd - a.net_pnl_usd;
      }
      if (sortBy === 'loser') {
        return a.net_pnl_usd - b.net_pnl_usd;
      }
      // default: rank-based
      const rankA = (cmcRanks[a.symbol] !== undefined && cmcRanks[a.symbol] !== 9999) ? cmcRanks[a.symbol] : (symbolsConfigList.indexOf(a.symbol) !== -1 ? symbolsConfigList.indexOf(a.symbol) + 1 : 9999);
      const rankB = (cmcRanks[b.symbol] !== undefined && cmcRanks[b.symbol] !== 9999) ? cmcRanks[b.symbol] : (symbolsConfigList.indexOf(b.symbol) !== -1 ? symbolsConfigList.indexOf(b.symbol) + 1 : 9999);
      return rankA - rankB;
    });
  }, [scaledCoins, sortBy, rawResults?.config?.symbols, cmcRanks]);



  // Dynamic Recalculation for active results
  const rFiltered = React.useMemo(() => {
    if (!isCombined) return rawResults;

    const hasActiveCoinFilters =
      coinMinWinRate > 0 ||
      coinMaxDrawdown < 100 ||
      coinMinStreak > 0 ||
      coinMinPF > 0 ||
      coinMinTrades > 0 ||
      coinMinProfit !== '' ||
      coinSearch.trim() !== '';

    if (rawResults?.isFilteredCombined && !hasActiveCoinFilters) {
      return rawResults;
    }

    if (!hasActiveCoinFilters && (!rawResults?.trades || rawResults.trades.length === 0)) {
      return rawResults;
    }

    const activeSymbols = new Set(filteredCoins.map(c => c.symbol));
    const filteredTrades = (rawResults?.trades || []).filter((t: any) => activeSymbols.has(t.symbol));

    if (filteredTrades.length === 0) {
      if (filteredCoins.length > 0 && (!rawResults?.trades || rawResults.trades.length === 0)) {
        const total_trades = filteredCoins.reduce((sum, c) => sum + (c.total_trades || 0), 0);
        const winning_trades = filteredCoins.reduce((sum, c) => sum + (c.winning_trades || 0), 0);
        const losing_trades = filteredCoins.reduce((sum, c) => sum + (c.losing_trades || 0), 0);
        const net_pnl_usd = filteredCoins.reduce((sum, c) => sum + (c.net_pnl_usd || 0), 0);
        const win_rate = total_trades > 0 ? (winning_trades / total_trades) * 100 : 0;
        
        let gross_profit = 0;
        let gross_loss = 0;
        filteredCoins.forEach(c => {
          if (c.gross_profit_usd !== undefined && c.gross_loss_usd !== undefined) {
            gross_profit += c.gross_profit_usd;
            gross_loss += c.gross_loss_usd;
          } else {
            const p = c.net_pnl_usd || 0;
            if (p > 0) gross_profit += p;
            else gross_loss += Math.abs(p);
          }
        });
        const profit_factor = gross_loss > 0 ? gross_profit / gross_loss : gross_profit > 0 ? 99.0 : 0.0;
        
        const max_drawdown_pct = filteredCoins.length > 0 ? Math.max(...filteredCoins.map(c => c.max_drawdown_pct || 0)) : 0;
        const max_drawdown_usd = filteredCoins.length > 0 ? Math.max(...filteredCoins.map(c => c.max_drawdown_usd || 0)) : 0;
        
        const allocationMode = rawResults.allocation_mode || 'per_coin';
        const rawAccountSize = rawResults.account_size ?? 1000;
        const rawAllocatedSize = rawResults.allocated_size ?? rawResults.account_size ?? 1000;
        const isShared = allocationMode === 'shared' || allocationMode === 'combined';
        const activeCoinsCount = filteredCoins.length;
        
        const singleCoinAccountSize = rawResults.config?.account_size 
          ? parseFloat(rawResults.config.account_size) 
          : (rawAccountSize / uniqueCoins);
        const singleCoinAllocatedSize = rawResults.config?.allocated_size 
          ? parseFloat(rawResults.config.allocated_size) 
          : (rawResults.allocated_size ? rawResults.allocated_size : (rawResults.allowed_trading_capital ? (rawResults.allowed_trading_capital / uniqueCoins) : singleCoinAccountSize));
          
        const computedTotalAccountCapital = isShared ? singleCoinAccountSize : singleCoinAccountSize * activeCoinsCount;
        const computedAllowedTradingCapital = isShared ? singleCoinAllocatedSize : singleCoinAllocatedSize * activeCoinsCount;
        
        return {
          ...rawResults,
          trades: [],
          total_trades,
          winning_trades,
          losing_trades,
          long_trades: 0,
          short_trades: 0,
          win_rate,
          net_pnl_usd,
          gross_pnl_usd: gross_profit,
          total_fees_usd: filteredCoins.reduce((sum, c) => sum + (c.total_fees_usd || 0), 0),
          profit_factor,
          avg_win_usd: winning_trades > 0 ? gross_profit / winning_trades : 0,
          avg_loss_usd: losing_trades > 0 ? gross_loss / losing_trades : 0,
          total_rr_win: 0,
          total_rr_loss: 0,
          net_pnl_rr: 0,
          sharpe_ratio: 0,
          sortino_ratio: 0,
          largest_win_usd: filteredCoins.length > 0 ? Math.max(...filteredCoins.map(c => c.largest_win_usd ?? (c.net_pnl_usd > 0 ? c.net_pnl_usd : 0))) : 0,
          largest_loss_usd: filteredCoins.length > 0 ? Math.min(...filteredCoins.map(c => c.largest_loss_usd ?? (c.net_pnl_usd < 0 ? c.net_pnl_usd : 0))) : 0,
          max_drawdown_usd,
          max_drawdown_pct,
          daily_breakdown: [],
          account_size: computedTotalAccountCapital,
          total_account_capital: computedTotalAccountCapital,
          allowed_trading_capital: computedAllowedTradingCapital,
          reserve_capital: Math.max(0, computedTotalAccountCapital - computedAllowedTradingCapital),
        };
      }

      return {
        ...rawResults,
        trades: [],
        total_trades: 0,
        winning_trades: 0,
        losing_trades: 0,
        long_trades: 0,
        short_trades: 0,
        win_rate: 0,
        net_pnl_usd: 0,
        gross_pnl_usd: 0,
        total_fees_usd: 0,
        profit_factor: 0,
        avg_win_usd: 0,
        avg_loss_usd: 0,
        total_rr_win: 0,
        total_rr_loss: 0,
        net_pnl_rr: 0,
        sharpe_ratio: 0,
        sortino_ratio: 0,
        largest_win_usd: 0,
        largest_loss_usd: 0,
        max_drawdown_usd: 0,
        max_drawdown_pct: 0,
        daily_breakdown: [],
      };
    }

    const scaledTrades = filteredTrades;

    let winning_trades = 0;
    let losing_trades = 0;
    let long_trades = 0;
    let short_trades = 0;
    let net_pnl_usd = 0;
    let gross_profit = 0;
    let gross_loss = 0;
    let total_fees = 0;
    let total_rr_win = 0;
    let total_rr_loss = 0;
    let largest_win_usd = 0;
    let largest_loss_usd = 0;

    scaledTrades.forEach((t: any) => {
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      net_pnl_usd += p;
      total_fees += (t.fee_paid ?? 0);

      const side = (t.side || '').toUpperCase();
      if (side === 'BUY' || side === 'LONG') {
        long_trades++;
      } else {
        short_trades++;
      }

      if (t.status === 'WIN') {
        winning_trades++;
        gross_profit += p;
        total_rr_win += (t.actual_rr ?? 0);
      } else if (t.status === 'LOSS') {
        losing_trades++;
        gross_loss += Math.abs(p);
        total_rr_loss += (t.actual_rr ?? 0);
      }

      if (p > largest_win_usd) {
        largest_win_usd = p;
      }
      if (p < largest_loss_usd) {
        largest_loss_usd = p;
      }
    });

    const total_trades = scaledTrades.length;
    const win_rate = total_trades > 0 ? (winning_trades / total_trades) * 100 : 0;
    const profit_factor = gross_loss > 0 ? gross_profit / gross_loss : gross_profit > 0 ? 99.0 : 0.0;

    // Recalculate daily breakdown for the selected coins
    const dailyPnls: Record<string, { date: string, pnl_usd: number, trades: number, wins: number, losses: number }> = {};
    scaledTrades.forEach((t: any) => {
      const dateStr = (t.entry_date || t.entryDate || t.opened_at || '').substring(0, 10);
      if (!dateStr) return;
      if (!dailyPnls[dateStr]) {
        dailyPnls[dateStr] = { date: dateStr, pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
      }
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      dailyPnls[dateStr].pnl_usd += p;
      dailyPnls[dateStr].trades++;
      if (t.status === 'WIN') dailyPnls[dateStr].wins++;
      else if (t.status === 'LOSS') dailyPnls[dateStr].losses++;
    });
    const daily_breakdown = Object.values(dailyPnls).sort((a, b) => a.date.localeCompare(b.date));

    const allocationMode = rawResults.allocation_mode || 'per_coin';
    const rawAccountSize = rawResults.account_size ?? 1000;
    const rawAllocatedSize = rawResults.allocated_size ?? rawResults.account_size ?? 1000;
    const riskPct = rawResults.risk_pct ?? 1.0;

    const isShared = allocationMode === 'shared' || allocationMode === 'combined';
    const activeCoinsCount = activeSymbols.size;

    const singleCoinAccountSize = isCombined
      ? (rawResults.config?.account_size ? parseFloat(rawResults.config.account_size) : (rawAccountSize / uniqueCoins))
      : rawAccountSize;

    const singleCoinAllocatedSize = isCombined
      ? (rawResults.config?.allocated_size ? parseFloat(rawResults.config.allocated_size) : (rawResults.allocated_size ? rawResults.allocated_size : (rawResults.allowed_trading_capital ? (rawResults.allowed_trading_capital / uniqueCoins) : singleCoinAccountSize)))
      : rawAllocatedSize;

    let computedTotalAccountCapital = 0;
    let computedAllowedTradingCapital = 0;

    if (isShared) {
      computedTotalAccountCapital = singleCoinAccountSize;
      computedAllowedTradingCapital = singleCoinAllocatedSize;
    } else {
      // per_coin mode: scales with active coins count
      computedTotalAccountCapital = singleCoinAccountSize * activeCoinsCount;
      computedAllowedTradingCapital = singleCoinAllocatedSize * activeCoinsCount;
    }

    // Sharpe and Sortino Ratios
    const dailyPnlList = daily_breakdown.map(d => d.pnl_usd);
    const dailyReturns = computedTotalAccountCapital > 0 ? dailyPnlList.map(pnl => pnl / computedTotalAccountCapital) : [];
    let sharpe_ratio = 0;
    let sortino_ratio = 0;

    if (dailyReturns.length >= 2) {
      const avgRet = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
      const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgRet, 2), 0) / (dailyReturns.length - 1);
      const stdRet = Math.sqrt(variance);

      if (stdRet > 0) {
        sharpe_ratio = (avgRet / stdRet) * Math.sqrt(365);
      }

      const negReturns = dailyReturns.filter(r => r < 0);
      if (negReturns.length >= 1) {
        const downsideVariance = negReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negReturns.length;
        const downsideStd = Math.sqrt(downsideVariance);
        if (downsideStd > 0) {
          sortino_ratio = (avgRet / downsideStd) * Math.sqrt(365);
        }
      }
    }

    // Drawdown calculation
    let peak = 0;
    let max_dd_usd = 0;
    let max_dd_pct = 0;
    let currentPnL = 0;
    const sortedTrades = [...scaledTrades].sort((a, b) => {
      const da = new Date(a.exit_date || a.exitDate || a.entry_date || a.entryDate || 0).getTime();
      const db = new Date(b.exit_date || b.exitDate || b.entry_date || b.entryDate || 0).getTime();
      return da - db;
    });
    sortedTrades.forEach(t => {
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      currentPnL += p;
      if (currentPnL > peak) peak = currentPnL;
      const dd = peak - currentPnL;
      if (dd > max_dd_usd) max_dd_usd = dd;

      const peakEquity = computedTotalAccountCapital + peak;
      const ddPct = peakEquity > 0 ? (dd / peakEquity) * 100 : 0;
      if (ddPct > max_dd_pct) max_dd_pct = ddPct;
    });

    const computedReserveCapital = Math.max(0, computedTotalAccountCapital - computedAllowedTradingCapital);
    const computedRiskAmountPerTrade = singleCoinAllocatedSize * (riskPct / 100);

    const computedRoiOnAllowedCapital = computedAllowedTradingCapital > 0
      ? (net_pnl_usd / computedAllowedTradingCapital) * 100
      : 0;

    const computedRoiOnTotalCapital = computedTotalAccountCapital > 0
      ? (net_pnl_usd / computedTotalAccountCapital) * 100
      : 0;

    return {
      ...rawResults,
      trades: scaledTrades,
      total_trades,
      winning_trades,
      losing_trades,
      long_trades,
      short_trades,
      win_rate,
      net_pnl_usd,
      gross_pnl_usd: net_pnl_usd + total_fees,
      total_fees_usd: total_fees,
      profit_factor,
      total_rr_win,
      total_rr_loss,
      net_pnl_rr: total_rr_win + total_rr_loss,
      avg_win_usd: winning_trades > 0 ? gross_profit / winning_trades : 0,
      avg_loss_usd: losing_trades > 0 ? gross_loss / losing_trades : 0,
      largest_win_usd,
      largest_loss_usd,
      sharpe_ratio,
      sortino_ratio,
      max_drawdown_usd: max_dd_usd,
      max_drawdown_pct: max_dd_pct,
      daily_breakdown,

      // Capital & Risk recalculated fields
      total_account_capital: computedTotalAccountCapital,
      allowed_trading_capital: computedAllowedTradingCapital,
      reserve_capital: computedReserveCapital,
      risk_amount_per_trade: computedRiskAmountPerTrade,
      roi_on_allowed_capital: computedRoiOnAllowedCapital,
      roi_on_total_capital: computedRoiOnTotalCapital,
      risk_pct: riskPct,
      account_size: computedTotalAccountCapital,
    };
  }, [
    isCombined,
    rawResults,
    filteredCoins,
    scaleFactor,
    coinMinWinRate,
    coinMaxDrawdown,
    coinMinStreak,
    coinMinPF,
    coinMinTrades,
    coinSearch,
    coinGroupedList,
  ]);

  // Helper to dynamically calculate single-coin results when drilling down
  const getDrilledCoinResult = (symbol: string) => {
    const coinTrades = (rawResults?.trades || []).filter((t: any) => t.symbol === symbol);

    // Calculate winning/losing trades
    let winning_trades = 0;
    let losing_trades = 0;
    let long_trades = 0;
    let short_trades = 0;
    let net_pnl_usd = 0;
    let gross_profit = 0;
    let gross_loss = 0;
    let total_fees = 0;
    let total_rr_win = 0;
    let total_rr_loss = 0;
    let largest_win_usd = 0;
    let largest_loss_usd = 0;

    coinTrades.forEach((t: any) => {
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      net_pnl_usd += p;
      total_fees += (t.fee_paid ?? 0);

      const side = (t.side || '').toUpperCase();
      if (side === 'BUY' || side === 'LONG') {
        long_trades++;
      } else {
        short_trades++;
      }

      if (t.status === 'WIN') {
        winning_trades++;
        gross_profit += p;
        total_rr_win += (t.actual_rr ?? 0);
      } else if (t.status === 'LOSS') {
        losing_trades++;
        gross_loss += Math.abs(p);
        total_rr_loss += (t.actual_rr ?? 0);
      }

      if (p > largest_win_usd) {
        largest_win_usd = p;
      }
      if (p < largest_loss_usd) {
        largest_loss_usd = p;
      }
    });

    const total_trades = coinTrades.length;
    const win_rate = total_trades > 0 ? (winning_trades / total_trades) * 100 : 0;
    const profit_factor = gross_loss > 0 ? gross_profit / gross_loss : gross_profit > 0 ? 99.0 : 0.0;

    // Daily breakdown
    const dailyPnls: Record<string, { date: string, pnl_usd: number, trades: number, wins: number, losses: number }> = {};
    coinTrades.forEach((t: any) => {
      const dateStr = (t.entry_date || t.entryDate || t.opened_at || '').substring(0, 10);
      if (!dateStr) return;
      if (!dailyPnls[dateStr]) {
        dailyPnls[dateStr] = { date: dateStr, pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
      }
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      dailyPnls[dateStr].pnl_usd += p;
      dailyPnls[dateStr].trades++;
      if (t.status === 'WIN') dailyPnls[dateStr].wins++;
      else if (t.status === 'LOSS') dailyPnls[dateStr].losses++;
    });
    const daily_breakdown = Object.values(dailyPnls).sort((a, b) => a.date.localeCompare(b.date));

    const isSharedMode = rawResults.allocation_mode === 'shared' || rawResults.allocation_mode === 'combined';
    const coinAccountCapital = isSharedMode
      ? (rawResults.total_account_capital ?? rawResults.account_size ?? 10000)
      : ((rawResults.total_account_capital ?? rawResults.account_size ?? 10000) / uniqueCoins);

    const coinAllowedCapital = isSharedMode
      ? (rawResults.allowed_trading_capital ?? rawResults.allocated_size ?? rawResults.account_size ?? 10000)
      : ((rawResults.allowed_trading_capital ?? rawResults.allocated_size ?? rawResults.account_size ?? 10000) / uniqueCoins);

    const coinReserveCapital = Math.max(0, coinAccountCapital - coinAllowedCapital);
    let peak = 0;
    let max_dd_usd = 0;
    let max_dd_pct = 0;
    let currentPnL = 0;
    const sortedTrades = [...coinTrades].sort((a, b) => {
      const da = new Date(a.exit_date || a.exitDate || a.entry_date || a.entryDate || 0).getTime();
      const db = new Date(b.exit_date || b.exitDate || b.entry_date || b.entryDate || 0).getTime();
      return da - db;
    });
    sortedTrades.forEach(t => {
      const p = t.net_pnl_usd ?? t.pnl ?? 0;
      currentPnL += p;
      if (currentPnL > peak) peak = currentPnL;
      const dd = peak - currentPnL;
      if (dd > max_dd_usd) max_dd_usd = dd;

      const peakEquity = coinAllowedCapital + peak;
      const ddPct = peakEquity > 0 ? (dd / peakEquity) * 100 : 0;
      if (ddPct > max_dd_pct) max_dd_pct = ddPct;
    });

    // Sharpe and Sortino Ratios for single coin
    const dailyPnlList = daily_breakdown.map(d => d.pnl_usd);
    const dailyReturns = coinAccountCapital > 0 ? dailyPnlList.map(pnl => pnl / coinAccountCapital) : [];
    let sharpe_ratio = 0;
    let sortino_ratio = 0;

    if (dailyReturns.length >= 2) {
      const avgRet = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
      const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgRet, 2), 0) / (dailyReturns.length - 1);
      const stdRet = Math.sqrt(variance);

      if (stdRet > 0) {
        sharpe_ratio = (avgRet / stdRet) * Math.sqrt(365);
      }

      const negReturns = dailyReturns.filter(r => r < 0);
      if (negReturns.length >= 1) {
        const downsideVariance = negReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negReturns.length;
        const downsideStd = Math.sqrt(downsideVariance);
        if (downsideStd > 0) {
          sortino_ratio = (avgRet / downsideStd) * Math.sqrt(365);
        }
      }
    }

    return {
      ...rawResults,
      symbol,
      isPortfolioCombined: false,
      isPortfolio: false,
      trades: coinTrades,
      total_trades,
      winning_trades,
      losing_trades,
      long_trades,
      short_trades,
      win_rate,
      net_pnl_usd,
      gross_pnl_usd: net_pnl_usd + total_fees,
      total_fees_usd: total_fees,
      profit_factor,
      total_rr_win,
      total_rr_loss,
      net_pnl_rr: total_rr_win + total_rr_loss,
      avg_win_usd: winning_trades > 0 ? gross_profit / winning_trades : 0,
      avg_loss_usd: losing_trades > 0 ? gross_loss / losing_trades : 0,
      largest_win_usd,
      largest_loss_usd,
      sharpe_ratio,
      sortino_ratio,
      max_drawdown_usd: max_dd_usd,
      max_drawdown_pct: max_dd_pct,
      daily_breakdown,

      // Capital metrics for the single coin
      account_size: coinAccountCapital,
      allowed_trading_capital: coinAllowedCapital,
      total_account_capital: coinAccountCapital,
      reserve_capital: coinReserveCapital,
      risk_amount_per_trade: coinAllowedCapital * ((rawResults.risk_pct ?? 1.0) / 100),
      roi_on_allowed_capital: coinAllowedCapital > 0 ? (net_pnl_usd / coinAllowedCapital) * 100 : 0,
      roi_on_total_capital: coinAccountCapital > 0 ? (net_pnl_usd / coinAccountCapital) * 100 : 0,
    };
  };

  // Shadow r with drilledResult or rFiltered or rawResults
  const r = drilledResult ? drilledResult : (isCombined ? rFiltered : rawResults);

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const [tableState, setTableState] = usePersistentTableState('ss_backtest_table_state', {
    sortColumn: null as string | null,
    sortDirection: 'asc' as 'asc' | 'desc',
    pageSize: 20,
    currentPage: 1,
  });

  const sortColumn = tableState.sortColumn;
  const sortDirection = tableState.sortDirection;
  const pageSize = tableState.pageSize;
  const currentPage = tableState.currentPage;

  const setCurrentPage = (page: number | ((prev: number) => number)) => {
    setTableState(prev => {
      const nextVal = typeof page === 'function' ? page(prev.currentPage) : page;
      return { ...prev, currentPage: nextVal };
    });
  };

  const setPageSize = (size: number) => {
    setTableState(prev => ({ ...prev, pageSize: size, currentPage: 1 }));
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [r.trades]);

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      if (sortDirection === 'asc') {
        setTableState(prev => ({ ...prev, sortDirection: 'desc', currentPage: 1 }));
      } else {
        setTableState(prev => ({ ...prev, sortColumn: null, sortDirection: 'asc', currentPage: 1 }));
      }
    } else {
      setTableState(prev => ({ ...prev, sortColumn: columnKey, sortDirection: 'asc', currentPage: 1 }));
    }
  };
  const isProfit = (r.net_pnl_usd ?? 0) >= 0;
  const totalDays = calcDays(r.date_from, r.date_to);
  const dirLabel = longOnly ? '▲ Long Only' : directionLabel(r.direction);
  const monthlyGroups = buildMonthlyGroups(r.trades || [], r.daily_breakdown || []);
  const isMultiMonth = monthlyGroups.length >= 1; // Always show even if only 1 month exists

  const getFrequencyData = () => {
    const trades = r.trades || [];
    const wins = trades.filter((t: any) => t.status === 'WIN').map((t: any) => t.net_pnl_usd ?? t.pnl_usd ?? 0);
    const losses = trades.filter((t: any) => t.status === 'LOSS').map((t: any) => Math.abs(t.net_pnl_usd ?? t.pnl_usd ?? 0));

    const maxW = wins.length > 0 ? Math.max(...wins) : 10;
    const maxL = losses.length > 0 ? Math.max(...losses) : 10;

    const pBin1 = maxW * 0.25;
    const pBin2 = maxW * 0.6;
    const lBin1 = maxL * 0.25;
    const lBin2 = maxL * 0.6;

    const profitData = [
      { range: `$0.00 - $${pBin1.toFixed(2)}`, count: wins.filter((w: number) => w <= pBin1).length },
      { range: `$${pBin1.toFixed(2)} - $${pBin2.toFixed(2)}`, count: wins.filter((w: number) => w > pBin1 && w <= pBin2).length },
      { range: `$${pBin2.toFixed(2)} - $${maxW.toFixed(2)}`, count: wins.filter((w: number) => w > pBin2).length },
    ];

    const lossData = [
      { range: `$0.00 - $${lBin1.toFixed(2)}`, count: losses.filter((l: number) => l <= lBin1).length },
      { range: `$${lBin1.toFixed(2)} - $${lBin2.toFixed(2)}`, count: losses.filter((l: number) => l > lBin1 && l <= lBin2).length },
      { range: `$${lBin2.toFixed(2)} - $${maxL.toFixed(2)}`, count: losses.filter((l: number) => l > lBin2).length },
    ];

    return { profitData, lossData };
  };

  const [useSingleTable, setUseSingleTable] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('backtest_single_table_layout');
    if (saved === 'true') {
      setUseSingleTable(true);
    }
  }, []);

  const toggleLayout = (val: boolean) => {
    setUseSingleTable(val);
    localStorage.setItem('backtest_single_table_layout', String(val));
  };

  const roi = r.account_size > 0
    ? ((r.net_pnl_usd / r.account_size) * 100).toFixed(2)
    : '0.00';

  const statGroups = [
    {
      title: 'Trade Statistics',
      stats: [
        { label: 'Total Trades', value: r.total_trades, color: 'var(--text-primary)' },
        { label: 'Winning Trades', value: r.winning_trades, color: 'var(--profit)', icon: <CheckCircle size={11} /> },
        { label: 'Losing Trades', value: r.losing_trades, color: 'var(--loss)', icon: <XCircle size={11} /> },
        { label: 'Long Trades', value: r.long_trades, color: 'var(--profit)', icon: <ArrowUpRight size={11} /> },
        { label: 'Short Trades', value: r.short_trades, color: 'var(--loss)', icon: <ArrowDownRight size={11} /> },
        { label: 'Win Rate', value: `${r.win_rate?.toFixed(2)}%`, color: r.win_rate >= 50 ? 'var(--profit)' : 'var(--loss)' },
      ],
    },
    {
      title: 'R:R Metrics',
      stats: [
        { label: 'Total Winning R', value: `+${r.total_rr_win?.toFixed(3)}R`, color: 'var(--profit)' },
        { label: 'Total Losing R', value: `${r.total_rr_loss?.toFixed(3)}R`, color: 'var(--loss)' },
        { label: 'Net PnL R:R', value: fmt.rr(r.net_pnl_rr || 0), color: colors.pnl(r.net_pnl_rr) },
        { label: 'Profit Factor', value: r.profit_factor?.toFixed(4) || '0', color: r.profit_factor >= 1.5 ? 'var(--profit)' : r.profit_factor >= 1 ? 'var(--warning)' : 'var(--loss)' },
        { label: 'Avg Win (USD)', value: fmt.usdPlain(r.avg_win_usd || 0), color: 'var(--profit)' },
        { label: 'Avg Loss (USD)', value: fmt.usd(r.avg_loss_usd || 0), color: 'var(--loss)' },
        { label: 'Sharpe Ratio', value: r.sharpe_ratio?.toFixed(2) || '0.00', color: r.sharpe_ratio >= 1.0 ? 'var(--profit)' : 'var(--text-secondary)' },
        { label: 'Sortino Ratio', value: r.sortino_ratio?.toFixed(2) || '0.00', color: r.sortino_ratio >= 1.0 ? 'var(--profit)' : 'var(--text-secondary)' },
      ],
    },
    {
      title: 'PnL Breakdown',
      stats: [
        ...(!isTradeHistory ? [
          { label: 'Start Balance', value: fmt.usdPlain(r.account_size || 0), color: 'var(--text-secondary)' },
          { label: 'End Balance', value: fmt.usdPlain((r.account_size || 0) + (r.net_pnl_usd || 0)), color: isProfit ? 'var(--profit)' : 'var(--loss)' },
          { label: 'ROI', value: `${roi}%`, color: isProfit ? 'var(--profit)' : 'var(--loss)' },
        ] : []),
        { label: 'Gross P&L', value: fmt.usd(r.gross_pnl_usd || 0), color: colors.pnl(r.gross_pnl_usd) },
        { label: 'Total Fees Paid', value: `-$${r.total_fees_usd?.toFixed(4) || '0'}`, color: 'var(--loss)' },
        { label: 'Net P&L (after fees)', value: fmt.usd(r.net_pnl_usd || 0), color: colors.pnl(r.net_pnl_usd), highlight: true },
        { label: 'Largest Win', value: fmt.usdPlain(r.largest_win_usd || 0), color: 'var(--profit)' },
        { label: 'Largest Loss', value: fmt.usd(r.largest_loss_usd || 0), color: 'var(--loss)' },
        {
          label: 'Max Drawdown',
          value: isTradeHistory
            ? fmt.usd(r.max_drawdown_usd || 0)
            : `$${r.max_drawdown_usd?.toFixed(2) || '0'} (${r.max_drawdown_pct?.toFixed(2) || '0'}%)`,
          color: 'var(--warning)'
        },
      ],
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {drilledResult && (
        <div style={{
          background: 'var(--accent-dim)',
          border: '1.5px solid var(--border-accent)',
          borderRadius: 12,
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          animation: 'fadeSlideIn 0.25s ease',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Viewing Single Coin: <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>{drilledResult.symbol}</strong>
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              (Drilled down from combined portfolio)
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDrilledResult(null);
              setActiveTab('overview');
            }}
            style={{
              padding: '6px 14px',
              fontSize: 11,
              fontWeight: 800,
              borderRadius: 6,
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            ← Back to Combined Portfolio
          </button>
        </div>
      )}

      {/* ── Summary Banner Redesigned ── */}
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: 16,
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        {/* Top Info Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{
              color: 'var(--accent)',
              fontSize: 14,
              fontWeight: 900,
              fontFamily: 'var(--font-display), sans-serif',
              letterSpacing: '0.02em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6
            }}>
              {r.symbol && (r.symbol.startsWith("MULTI") || r.symbol.includes("(")) ? (
                <>💼 Combined Portfolio Summary</>
              ) : (
                <span style={{ fontFamily: 'var(--font-mono)' }}>{r.symbol}</span>
              )}
            </span>
            <span style={{ color: 'var(--border-color)', fontSize: 12 }}>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
              <Clock size={11} color="var(--text-muted)" /> {r.timeframe || 'Multiple'} TF
            </span>
            <span style={{ color: 'var(--border-color)', fontSize: 12 }}>•</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
              <Calendar size={11} color="var(--text-muted)" />
              {totalDays > 0 ? `${totalDays} Days` : ''} ({r.date_from} → {r.date_to})
            </span>
          </div>
          <span style={{
            fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 20,
            background: 'var(--accent-dim)', color: 'var(--accent)',
            border: '1px solid var(--border-accent)',
            textTransform: 'uppercase', letterSpacing: '0.05em',
          }}>
            {dirLabel}
          </span>
        </div>

        {/* 4-Column Stat Cards Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: 12,
        }}>
          {/* Card 1: Net PnL */}
          <div style={{
            padding: '14px 16px',
            background: isProfit ? 'rgba(34,197,94,0.04)' : 'rgba(239,68,68,0.04)',
            border: `1px solid ${isProfit ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
            borderRadius: 12,
            boxShadow: isProfit ? '0 0 15px rgba(34,197,94,0.03)' : '0 0 15px rgba(239,68,68,0.03)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Net P&L (USD)</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
              <span style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: colors.pnl(r.net_pnl_usd) }}>
                {r.net_pnl_usd >= 0 ? '+' : ''}{fmt.usdPlain(r.net_pnl_usd)}
              </span>
              {!isTradeHistory && (
                <span style={{
                  fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 4,
                  background: isProfit ? 'var(--profit)' : 'var(--loss)',
                  color: 'var(--bg-primary)',
                }}>
                  {isProfit ? '+' : ''}{roi}%
                </span>
              )}
            </div>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>After ${r.total_fees_usd?.toFixed(2)} fees</span>
          </div>

          {/* Card 2: Win Rate */}
          <div style={{
            padding: '14px 16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Win Rate</span>
            <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: r.win_rate >= 50 ? 'var(--profit)' : 'var(--loss)', marginTop: 4 }}>
              {r.win_rate?.toFixed(1)}%
            </div>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>
              <strong style={{ color: 'var(--profit)' }}>{r.winning_trades}W</strong> / <strong style={{ color: 'var(--loss)' }}>{r.losing_trades}L</strong>
            </span>
          </div>

          {/* Card 3: Profit Factor */}
          <div style={{
            padding: '14px 16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Profit Factor</span>
            <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--accent)', marginTop: 4 }}>
              {r.profit_factor?.toFixed(2)}x
            </div>
            <span style={{ fontSize: 9, color: r.profit_factor >= 1.5 ? 'var(--profit)' : r.profit_factor >= 1.0 ? 'var(--warning)' : 'var(--loss)', fontWeight: 700, marginTop: 4 }}>
              {r.profit_factor >= 1.5 ? '✓ Strong Edge' : r.profit_factor >= 1.0 ? '⚠ Moderate Edge' : '✗ Neg Edge'}
            </span>
          </div>

          {/* Card 4: Total Trades */}
          <div style={{
            padding: '14px 16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Trades</span>
            <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginTop: 4 }}>
              {r.total_trades}
            </div>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>
              Avg P&L: {r.total_trades > 0 ? fmt.usd(r.net_pnl_usd / r.total_trades) : '$0.00'} / trade
            </span>
          </div>
        </div>
      </div>

      {/* ── Tab Navigation ── */}
      <div style={{
        display: 'flex',
        gap: 4,
        borderBottom: '1px solid var(--border-color)',
        paddingBottom: 0,
        marginBottom: 6,
        marginTop: 4,
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
      }}>
        {(() => {
          const tabItems = [
            { id: 'overview', label: '📊 Overview' }
          ];
          if ((fromHistory || isTradeHistory) && isCombined && !drilledResult) {
            tabItems.push({ id: 'coins', label: '📋 Per-Coin Results' });
          }
          tabItems.push(
            { id: 'chart', label: '📈 Daily Chart' },
            { id: 'equity', label: '📉 Equity Curve & Peaks' },
            { id: 'analytics', label: '📊 Analytics & Frequencies' },
            { id: 'trades', label: `💼 Trade History (${r.trades?.length || 0})` },
          );
          return tabItems;
        })().map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                padding: '10px 18px',
                borderRadius: '8px 8px 0 0',
                border: 'none',
                background: isActive ? 'var(--bg-secondary)' : 'transparent',
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: 11,
                cursor: 'pointer',
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--text-primary)'; }}
              onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = 'var(--text-muted)'; }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── Tab Content ── */}


      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'fade-in 0.2s ease' }}>
          {/* Combined Capital Sizing Safety Panel */}
          {(() => {
            const uniqueCoins = Array.isArray(r.trades) ? new Set(r.trades.map((t: any) => t.symbol)).size : 1;
            const isCombined = r.symbol?.startsWith("MULTI") || uniqueCoins > 1;
            const showCapitalAllocation = true;

            if (!showCapitalAllocation) return null;

            return (
              <div className="card" style={{ padding: '20px 24px', borderRadius: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <TrendingUp size={14} color="var(--accent)" />
                  <span style={{ fontSize: 13, fontWeight: 800 }}>
                    {isCombined ? 'Combined Session Capital & Risk Allocation' : 'Capital Sizing & Safety Allocation'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
                  <div style={{ padding: '12px 14px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 10 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Account Capital</span>
                    <div style={{ fontSize: 18, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginTop: 4 }}>
                      {fmt.usdPlain(r.total_account_capital ?? r.account_size ?? 0)}
                    </div>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, display: 'block' }}>
                      {isCombined ? `Starting capital pool for ${uniqueCoins} coins` : 'Starting account capital'}
                    </span>
                  </div>

                  <div style={{ padding: '12px 14px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 10 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Allowed Trading Capital</span>
                    <div style={{ fontSize: 18, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--accent)', marginTop: 4 }}>
                      {fmt.usdPlain(r.allowed_trading_capital ?? r.allocated_size ?? r.account_size ?? 0)}
                    </div>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, display: 'block' }}>
                      Capital allowed for sizing trade positions
                    </span>
                  </div>

                  <div style={{ padding: '12px 14px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 10 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reserve / Security Capital</span>
                    <div style={{ fontSize: 18, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--profit)', marginTop: 4 }}>
                      {fmt.usdPlain(r.reserve_capital ?? 0)}
                    </div>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, display: 'block' }}>
                      Security buffer untouched by trade risk
                    </span>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
                  <div style={{ padding: '10px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Risk Per Trade</span>
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                      {r.risk_pct}% <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 600 }}>≈ {fmt.usdPlain(r.risk_amount_per_trade ?? 0)}/trade</span>
                    </div>
                  </div>

                  <div style={{ padding: '10px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Final Balance</span>
                    <div style={{ fontSize: 15, fontWeight: 800, color: isProfit ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                      {fmt.usdPlain((r.total_account_capital ?? r.account_size ?? 0) + (r.net_pnl_usd ?? 0))}
                    </div>
                  </div>

                  <div style={{ padding: '10px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>ROI (Allowed Capital)</span>
                    <div style={{ fontSize: 15, fontWeight: 800, color: isProfit ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                      {isProfit ? '+' : ''}{(r.roi_on_allowed_capital ?? 0).toFixed(2)}%
                    </div>
                  </div>

                  <div style={{ padding: '10px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>ROI (Total Capital)</span>
                    <div style={{ fontSize: 15, fontWeight: 800, color: isProfit ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                      {isProfit ? '+' : ''}{(r.roi_on_total_capital ?? 0).toFixed(2)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ── Redesigned Configuration parameters summary (Premium 2-Row Layout) ── */}
          {(() => {
            const config = r.config || {
              strategy_id: r.strategy_id || (r.trades && r.trades[0]?.strategy_id) || 'smc_holy_combo',
              exchange: r.exchange || 'BINANCE',
              market_type: r.market_type || 'FUTURES',
              timeframe: r.timeframe || 'N/A',
              date_from: r.date_from,
              date_to: r.date_to,
              account_size: r.account_size,
              allocated_size: r.allocated_size || r.allowed_trading_capital || r.account_size,
              allocation_mode: r.allocation_mode || 'per_coin',
              risk_pct: r.risk_pct || 1.0,
              compounding_enabled: false,
              loss_limit_pct: undefined,
            };
            return (
              <div className="card" style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: 'linear-gradient(135deg, var(--bg-card), rgba(99, 102, 241, 0.03))',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                marginBottom: 12,
              }}>
                {/* Row 1: Strategy & Environment Config */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px 12px',
                  fontSize: 11,
                  lineHeight: '1.2',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--accent-dim)', padding: '2px 6px', borderRadius: 4, border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                    <Sliders size={11} color="var(--accent)" />
                    <span style={{ color: 'var(--accent)', fontWeight: 800 }}>{STRATEGY_LABELS[config.strategy_id] || config.strategy_id || 'N/A'}</span>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>|</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Exchange:</span>
                    <strong style={{ color: 'var(--text-primary)', textTransform: 'uppercase' }}>{config.exchange || 'BINANCE'}</strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Market:</span>
                    <strong style={{ color: 'var(--text-primary)', textTransform: 'uppercase' }}>{config.market_type || 'FUTURES'}</strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Timeframe:</span>
                    <strong style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{config.timeframe || 'N/A'}</strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Period:</span>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      {config.date_from && config.date_to
                        ? `${config.date_from} to ${config.date_to}`
                        : `${config.days || 45} days`
                      }
                    </strong>
                  </div>

                  {config.strategy_id === 'smc_multi_confirmation' && (
                    <>
                      <span style={{ color: 'var(--text-muted)' }}>|</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ color: 'var(--text-muted)' }}>HTF Bias:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{config.htf_bias_enabled ? `Enabled (${config.htf_bias_timeframe || '1h'})` : 'Disabled'}</strong>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>·</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ color: 'var(--text-muted)' }}>Sequential:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{config.sequential_trades_only ? 'Enabled' : 'Disabled'}</strong>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>·</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ color: 'var(--text-muted)' }}>Pyramiding:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{config.allow_pyramiding ? 'Enabled' : 'Disabled'}</strong>
                      </div>
                    </>
                  )}
                </div>

                {/* Separator line */}
                <div style={{ height: 1, background: 'var(--border-color)', margin: '1px 0' }} />

                {/* Row 2: Money Management & Capital */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px 12px',
                  fontSize: 11,
                  lineHeight: '1.2',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Total Capital:</span>
                    <strong style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                      ${Number(config.account_size || r.account_size || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Allowed Capital:</span>
                    <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                      ${Number(config.allocated_size || r.allocated_size || config.account_size || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Sizing Mode:</span>
                    <strong style={{ color: 'var(--text-primary)', textTransform: 'capitalize' }}>
                      {config.allocation_mode || r.allocation_mode || 'per_coin'}
                    </strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Risk/Trade:</span>
                    <strong style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                      {config.risk_pct || r.risk_pct || 1.0}% (${((Number(config.allocated_size || r.allocated_size || config.account_size || 0) * (config.risk_pct || r.risk_pct || 1.0)) / 100).toFixed(2)})
                    </strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Compounding:</span>
                    <strong style={{ color: config.compounding_enabled ? 'var(--profit)' : 'var(--text-primary)' }}>
                      {config.compounding_enabled
                        ? `${config.compounding_reinvest_pct}% (${config.compounding_frequency === 'custom_days' ? `${config.compounding_custom_days}d` : config.compounding_frequency}${config.compounding_cap ? `, Cap: $${config.compounding_cap}` : ''})`
                        : 'Disabled'
                      }
                    </strong>
                  </div>

                  <span style={{ color: 'var(--text-muted)' }}>·</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Loss Limit:</span>
                    <strong style={{ color: (config.loss_limit_pct || config.account_loss_limit_usd) ? 'var(--loss)' : 'var(--text-primary)' }}>
                      {(() => {
                        if (config.loss_limit_pct) {
                          const modeName = config.loss_limit_type === 'combined' ? 'Combined Lock' : 'Individual Reset';
                          const refBase = config.loss_limit_relative_to_allocated ? 'Allowed' : 'Total';
                          return `${config.loss_limit_pct}% (${modeName} on ${refBase})`;
                        }
                        if (config.account_loss_limit_usd) {
                          return `$${config.account_loss_limit_usd} Limit`;
                        }
                        return 'Disabled';
                      })()}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })()}


          {/* ── Layout View Toggle Switcher ── */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            fontSize: 12,
          }}>
            <span style={{ fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={14} color="var(--accent)" /> Detailed Layout Style
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => toggleLayout(false)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 6,
                  border: '1px solid ' + (!useSingleTable ? 'var(--accent)' : 'var(--border-color)'),
                  background: !useSingleTable ? 'var(--accent-dim)' : 'transparent',
                  color: !useSingleTable ? 'var(--accent)' : 'var(--text-muted)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 11,
                  transition: 'all 0.2s ease',
                }}
              >
                Split Cards
              </button>
              <button
                type="button"
                onClick={() => toggleLayout(true)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 6,
                  border: '1px solid ' + (useSingleTable ? 'var(--accent)' : 'var(--border-color)'),
                  background: useSingleTable ? 'var(--accent-dim)' : 'transparent',
                  color: useSingleTable ? 'var(--accent)' : 'var(--text-muted)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 11,
                  transition: 'all 0.2s ease',
                }}
              >
                Unified Table
              </button>
            </div>
          </div>

          {/* Stats Display */}
          {useSingleTable ? (
            <div className="card" style={{ padding: '16px 20px', overflow: 'hidden' }}>
              <div className="section-title" style={{ marginBottom: 14 }}>
                <TrendingUp size={12} /> Detailed Backtest Metrics (Unified View)
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                      <th style={{ textAlign: 'left', padding: '10px 12px', color: 'var(--text-muted)', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Metric</th>
                      <th style={{ textAlign: 'right', padding: '10px 12px', color: 'var(--text-muted)', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statGroups.map((group, gIdx) => (
                      <React.Fragment key={`group-${gIdx}`}>
                        <tr style={{ background: 'var(--bg-secondary)' }}>
                          <td colSpan={2} style={{ padding: '8px 12px', fontWeight: 800, color: 'var(--accent)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border-color)' }}>
                            {group.title}
                          </td>
                        </tr>
                        {group.stats.map((s, sIdx) => {
                          const isHighlight = (s as any).highlight;
                          return (
                            <tr
                              key={`stat-${gIdx}-${sIdx}`}
                              style={{
                                borderBottom: '1px solid var(--border-color)',
                                background: isHighlight ? `${s.color}08` : 'transparent',
                              }}
                            >
                              <td style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8, border: 'none' }}>
                                {(s as any).icon && <span style={{ color: s.color, display: 'flex', alignItems: 'center' }}>{(s as any).icon}</span>}
                                <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{s.label}</span>
                              </td>
                              <td style={{
                                padding: '10px 12px',
                                textAlign: 'right',
                                fontFamily: 'var(--font-mono)',
                                fontWeight: isHighlight ? 800 : 700,
                                color: s.color,
                                border: 'none',
                              }}>
                                {s.value}
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            statGroups.map(group => (
              <div key={group.title} className="card" style={{ padding: 20 }}>
                <div className="section-title"><TrendingUp size={12} />{group.title}</div>
                <div className="grid-3">
                  {group.stats.map(s => (
                    <div key={s.label} style={{
                      padding: '12px 14px',
                      background: (s as any).highlight ? `${s.color}15` : 'var(--bg-secondary)',
                      border: `1px solid ${(s as any).highlight ? s.color + '40' : 'var(--border-color)'}`,
                      borderRadius: 8,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        {(s as any).icon && <span style={{ color: s.color }}>{(s as any).icon}</span>}
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</span>
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: s.color, fontFamily: 'var(--font-mono)' }}>{s.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {/* Monthly Breakdown */}
          {isMultiMonth && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 18px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-secondary)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Monthly Performance Breakdown</span>
                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--border-accent)' }}>{monthlyGroups.length} months</span>
              </div>
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {monthlyGroups.map(m => (
                  <div key={m.label} className={`month-card ${m.netPnl >= 0 ? 'positive' : 'negative'}`}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>{m.label}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 8 }}>
                          {m.tradesCount} trades · {m.wins}W / {m.losses}L · {m.winRate.toFixed(1)}% WR
                        </span>
                      </div>
                      <span style={{
                        fontSize: 14, fontWeight: 900, fontFamily: 'var(--font-mono)',
                        color: m.netPnl >= 0 ? 'var(--profit)' : 'var(--loss)',
                      }}>
                        {m.netPnl >= 0 ? '+' : ''}{fmt.usdPlain(m.netPnl)}
                      </span>
                    </div>
                    <div style={{ height: 5, background: 'var(--bg-input)', borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
                      <div style={{
                        height: '100%', borderRadius: 3,
                        width: `${m.winRate}%`,
                        background: m.netPnl >= 0 ? 'var(--profit)' : 'var(--loss)',
                        transition: 'width 0.4s ease',
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'chart' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'fade-in 0.2s ease' }}>
          <DailyBreakdownChart dailyData={r.daily_breakdown || []} />
          {r.daily_breakdown && r.daily_breakdown.length > 0 && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '12px 18px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>📅 Daily P&L & Trade Breakdown</span>
              </div>
              <div className="table-responsive" style={{ maxHeight: 'calc(100vh - 350px)' }}>
                <table className="data-table" style={{ fontSize: 11 }}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Net P&L (USD)</th>
                      <th>Total Trades</th>
                      <th>Wins</th>
                      <th>Losses</th>
                      <th>Daily Win Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.daily_breakdown.map((day: any, i: number) => {
                      const wr = day.trades > 0 ? (day.wins / day.trades) * 100 : 0;
                      const isDayProfit = day.pnl_usd >= 0;
                      return (
                        <tr key={i}>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{day.date}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: isDayProfit ? 'var(--profit)' : 'var(--loss)' }}>
                            {isDayProfit ? '+' : ''}{fmt.usdPlain(day.pnl_usd)}
                          </td>
                          <td style={{ fontFamily: 'var(--font-mono)' }}>{day.trades}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)' }}>{day.wins}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)' }}>{day.losses}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: wr >= 50 ? 'var(--profit)' : 'var(--loss)' }}>
                            {day.trades > 0 ? `${wr.toFixed(1)}%` : 'N/A'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'equity' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'fade-in 0.2s ease' }}>
          <EquityCurveChart dailyData={r.daily_breakdown || []} accountSize={r.account_size || 0} isTradeHistory={isTradeHistory} />
        </div>
      )}

      {activeTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'fade-in 0.2s ease' }}>

          {/* Win/Loss Donut and Statistics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            {/* Donut Chart */}
            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div className="section-title" style={{ width: '100%', marginBottom: 12 }}>
                Win vs Loss Distribution
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Wins', value: r.winning_trades },
                      { name: 'Losses', value: r.losing_trades },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="var(--profit)" />
                    <Cell fill="var(--loss)" />
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} trades`, 'Count']} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', gap: 20, fontSize: 11, marginTop: 8 }}>
                <span style={{ color: 'var(--profit)', fontWeight: 800 }}>● Wins: {r.winning_trades} ({r.win_rate?.toFixed(1)}%)</span>
                <span style={{ color: 'var(--loss)', fontWeight: 800 }}>● Losses: {r.losing_trades} ({(100 - r.win_rate)?.toFixed(1)}%)</span>
              </div>
            </div>

            {/* Frequency Analysis Table */}
            <div className="card" style={{ padding: 20 }}>
              <div className="section-title">
                Profit/Loss Frequency Analysis
              </div>
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 12 }}>
                Frequency of trade results categorized into low, medium, and high performance ranges.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <h4 style={{ fontSize: 11, fontWeight: 800, color: 'var(--profit)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 8px 0', borderBottom: '1px solid var(--border-color)', paddingBottom: 4 }}>
                    Profit Range
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(() => {
                      const { profitData } = getFrequencyData();
                      return profitData.map(bin => (
                        <div key={bin.range} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, background: 'rgba(52, 211, 153, 0.04)', padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(52, 211, 153, 0.1)' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{bin.range}</span>
                          <span style={{ fontWeight: 800, color: 'var(--profit)', fontFamily: 'var(--font-mono)' }}>{bin.count} times</span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div>
                  <h4 style={{ fontSize: 11, fontWeight: 800, color: 'var(--loss)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 8px 0', borderBottom: '1px solid var(--border-color)', paddingBottom: 4 }}>
                    Loss Range
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(() => {
                      const { lossData } = getFrequencyData();
                      return lossData.map(bin => (
                        <div key={bin.range} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, background: 'rgba(239, 68, 68, 0.04)', padding: '6px 10px', borderRadius: 6, border: '1px solid rgba(239, 68, 68, 0.1)' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{bin.range}</span>
                          <span style={{ fontWeight: 800, color: 'var(--loss)', fontFamily: 'var(--font-mono)' }}>{bin.count} times</span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bar Charts for Frequencies */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            {/* Profit Bar Chart */}
            <div className="card" style={{ padding: 20 }}>
              <div className="section-title">
                🏆 Profit Range Frequency Chart
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={getFrequencyData().profitData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="range" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--profit)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Loss Bar Chart */}
            <div className="card" style={{ padding: 20 }}>
              <div className="section-title">
                🚨 Loss Range Frequency Chart
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={getFrequencyData().lossData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="range" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--loss)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>
      )}

      {activeTab === 'coins' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, animation: 'fade-in 0.2s ease' }}>
          {/* Header Controls */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: 8,
            marginBottom: 4,
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                Per-Coin Results ({sortedCoins.length} of {coinGroupedList.length})
              </div>
            </div>

            {/* Center Search Input */}
            <div style={{ position: 'relative', width: 480, maxWidth: '100%', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search symbol or rank..."
                className="input"
                value={coinSearch}
                onChange={(e) => setCoinSearch(e.target.value)}
                style={{
                  padding: '8px 32px 8px 36px',
                  fontSize: 12,
                }}
              />
              {coinSearch && (
                <button
                  type="button"
                  onClick={() => setCoinSearch('')}
                  style={{
                    position: 'absolute',
                    right: 12,
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: 11,
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0,
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Sorting Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginRight: 4 }}>
                Sort By:
              </span>
              <button
                type="button"
                onClick={() => setSortBy('default')}
                style={{
                  padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                  background: sortBy === 'default' ? 'var(--accent-dim)' : 'var(--bg-input)',
                  color: sortBy === 'default' ? 'var(--accent)' : 'var(--text-secondary)',
                  border: `1px solid ${sortBy === 'default' ? 'var(--accent)' : 'var(--border-color)'}`,
                  cursor: 'pointer', transition: 'all 0.2s ease',
                  textTransform: 'uppercase', letterSpacing: '0.03em'
                }}
              >
                # Default
              </button>
              <button
                type="button"
                onClick={() => setSortBy('gainer')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                  background: sortBy === 'gainer' ? 'rgba(52, 211, 153, 0.15)' : 'var(--bg-input)',
                  color: sortBy === 'gainer' ? 'var(--profit)' : 'var(--text-secondary)',
                  border: `1px solid ${sortBy === 'gainer' ? 'var(--profit)' : 'var(--border-color)'}`,
                  cursor: 'pointer', transition: 'all 0.2s ease',
                  textTransform: 'uppercase', letterSpacing: '0.03em'
                }}
              >
                <TrendingUp size={10} /> Top Gainers
              </button>
              <button
                type="button"
                onClick={() => setSortBy('loser')}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                  background: sortBy === 'loser' ? 'rgba(239, 68, 68, 0.15)' : 'var(--bg-input)',
                  color: sortBy === 'loser' ? 'var(--loss)' : 'var(--text-secondary)',
                  border: `1px solid ${sortBy === 'loser' ? 'var(--loss)' : 'var(--border-color)'}`,
                  cursor: 'pointer', transition: 'all 0.2s ease',
                  textTransform: 'uppercase', letterSpacing: '0.03em'
                }}
              >
                <TrendingDown size={10} /> Top Losers
              </button>
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  padding: '4px 10px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                  background: showFilters ? 'var(--accent-dim)' : 'var(--bg-input)',
                  color: showFilters ? 'var(--accent)' : 'var(--text-secondary)',
                  border: `1px solid ${showFilters ? 'var(--accent)' : 'var(--border-color)'}`,
                  cursor: 'pointer', transition: 'all 0.2s ease',
                  textTransform: 'uppercase', letterSpacing: '0.03em',
                  marginLeft: 8,
                }}
              >
                <Sliders size={10} /> Filters
              </button>
            </div>
          </div>

          {/* Filters Card */}
          {showFilters && (
            <div className="card" style={{
              padding: '16px 20px',
              borderRadius: 12,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              marginBottom: 8,
              animation: 'fadeSlideIn 0.2s ease',
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
                {/* Search Symbol */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>SEARCH COIN</span>
                  <div style={{ position: 'relative' }}>
                    <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      placeholder="e.g. BTCUSDT"
                      value={coinSearch}
                      onChange={(e) => setCoinSearch(e.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 6,
                        color: 'var(--text-primary)',
                        padding: '6px 10px 6px 28px',
                        fontSize: 11,
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>

                {/* Slider 1: Min Win Rate */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', fontSize: 10, fontWeight: 700 }}>
                    <span style={{ color: 'var(--text-muted)' }}>MIN WIN RATE</span>
                    <span style={{ color: 'var(--profit)' }}>{coinMinWinRate}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={coinMinWinRate}
                    onChange={(e) => setCoinMinWinRate(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
                  />
                </div>

                {/* Slider 2: Max Drawdown */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', fontSize: 10, fontWeight: 700 }}>
                    <span style={{ color: 'var(--text-muted)' }}>MAX DRAWDOWN</span>
                    <span style={{ color: 'var(--loss)' }}>{coinMaxDrawdown}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={coinMaxDrawdown}
                    onChange={(e) => setCoinMaxDrawdown(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
                  />
                </div>

                {/* Input 1: Min Consecutive Streak */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>MIN STREAK (MONTHS)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 3"
                    value={coinMinStreak || ''}
                    onChange={(e) => setCoinMinStreak(Math.max(0, Number(e.target.value)))}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                      padding: '6px 10px',
                      fontSize: 11,
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Input 2: Min Profit Factor */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>MIN PROFIT FACTOR</span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder="e.g. 1.5"
                    value={coinMinPF || ''}
                    onChange={(e) => setCoinMinPF(Math.max(0, Number(e.target.value)))}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                      padding: '6px 10px',
                      fontSize: 11,
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Input 3: Min Profitable Months */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>MIN PROFITABLE MONTHS</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 10"
                    value={coinMinTrades || ''}
                    onChange={(e) => setCoinMinTrades(Math.max(0, Number(e.target.value)))}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                      padding: '6px 10px',
                      fontSize: 11,
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Input 4: Min Profit (USD) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>MIN PROFIT (USD)</span>
                  <input
                    type="number"
                    placeholder="e.g. 30"
                    value={coinMinProfit}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCoinMinProfit(val === '' ? '' : Number(val));
                    }}
                    style={{
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-color)',
                      borderRadius: 6,
                      color: 'var(--text-primary)',
                      padding: '6px 10px',
                      fontSize: 11,
                      outline: 'none',
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Coins List */}
          <div style={{ maxHeight: 'calc(100vh - 240px)', overflowY: 'auto', paddingRight: 4 }}>
            {sortedCoins.map((coin, idx) => {
              const isSharedMode = rawResults.allocation_mode === 'shared' || rawResults.allocation_mode === 'combined';
              const coinCapitalBase = isSharedMode
                ? (rawResults.account_size ?? 1000)
                : ((rawResults.account_size ?? 1000) / uniqueCoins);
              const roi = (coinCapitalBase > 0)
                ? ((coin.net_pnl_usd / coinCapitalBase) * 100).toFixed(1)
                : '0.0';
              const isPos = coin.net_pnl_usd >= 0;
              const symbolsConfigList = rawResults?.config?.symbols || [];

              return (
                <CoinResultRow
                  key={coin.symbol}
                  idx={(cmcRanks[coin.symbol] !== undefined && cmcRanks[coin.symbol] !== 9999) ? cmcRanks[coin.symbol] - 1 : (symbolsConfigList.indexOf(coin.symbol) !== -1 ? symbolsConfigList.indexOf(coin.symbol) : idx)}
                  symbol={coin.symbol}
                  pnl={coin.net_pnl_usd}
                  wr={coin.win_rate}
                  trades={coin.total_trades}
                  wins={coin.winning_trades}
                  losses={coin.losing_trades}
                  pf={coin.profit_factor}
                  roi={roi}
                  isPos={isPos}
                  timeframe={rawResults.timeframe || 'Multiple'}
                  direction={rawResults.direction || 'both'}
                  streak={coin.streak}
                  profitableMonthsCount={coin.profitableMonthsCount}
                  totalMonths={coin.totalMonths}
                  onViewDetail={() => {
                    setDrilledResult(getDrilledCoinResult(coin.symbol));
                    setActiveTab('overview');
                  }}
                />
              );
            })}
            {sortedCoins.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 12 }}>
                No coin matches the current filter settings.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'trades' && (() => {
        const isSharedMode = rawResults?.allocation_mode === 'shared' || rawResults?.allocation_mode === 'combined';
        const coinStartingCapital = drilledResult
          ? (drilledResult.allowed_trading_capital ?? drilledResult.account_size ?? 1000)
          : (isSharedMode
            ? (rawResults?.allowed_trading_capital ?? rawResults?.account_size ?? 1000)
            : ((rawResults?.allowed_trading_capital ?? rawResults?.account_size ?? 1000) / uniqueCoins));

        const filteredTrades = (r.trades || []).filter((t: any) => {
          if (!debouncedSearchTerm) return true;
          const term = debouncedSearchTerm.toLowerCase();
          return (
            (t.symbol || '').toLowerCase().includes(term) ||
            (t.side || '').toLowerCase().includes(term) ||
            (t.status || '').toLowerCase().includes(term) ||
            (t.exit_reason || '').toLowerCase().includes(term) ||
            (t.entry_date || '').toLowerCase().includes(term) ||
            (t.exit_date || '').toLowerCase().includes(term)
          );
        });

        const sortedTrades = [...filteredTrades].sort((a, b) => {
          if (!sortColumn) {
            const timeA = (a as any).rawClosedTs || (a as any).rawTs || (a.exit_date ? new Date(a.exit_date).getTime() : 0) || (a.entry_date ? new Date(a.entry_date).getTime() : 0);
            const timeB = (b as any).rawClosedTs || (b as any).rawTs || (b.exit_date ? new Date(b.exit_date).getTime() : 0) || (b.entry_date ? new Date(b.entry_date).getTime() : 0);
            return timeB - timeA;
          }
          let valA: any = a[sortColumn];
          let valB: any = b[sortColumn];
          if (sortColumn === 'side') {
            valA = a.side === 'BUY' ? 'long' : 'short';
            valB = b.side === 'BUY' ? 'long' : 'short';
          } else if (sortColumn === 'net_pnl_usd') {
            valA = a.net_pnl_usd ?? a.pnl ?? 0;
            valB = b.net_pnl_usd ?? b.pnl ?? 0;
          } else if (sortColumn === 'fee_paid') {
            valA = a.fee_paid ?? 0;
            valB = b.fee_paid ?? 0;
          } else if (sortColumn === 'actual_rr') {
            valA = a.actual_rr ?? 0;
            valB = b.actual_rr ?? 0;
          } else if (sortColumn === 'quantity') {
            valA = a.quantity ?? 0;
            valB = b.quantity ?? 0;
          } else if (sortColumn === 'entry_price') {
            valA = a.entry_price ?? 0;
            valB = b.entry_price ?? 0;
          } else if (sortColumn === 'exit_price') {
            valA = a.exit_price ?? 0;
            valB = b.exit_price ?? 0;
          } else if (sortColumn === 'stop_loss') {
            valA = a.stop_loss ?? 0;
            valB = b.stop_loss ?? 0;
          } else if (sortColumn === 'take_profit') {
            valA = a.take_profit ?? 0;
            valB = b.take_profit ?? 0;
          }
          if (valA === undefined || valA === null) valA = '';
          if (valB === undefined || valB === null) valB = '';
          if (typeof valA === 'number' && typeof valB === 'number') {
            return sortDirection === 'asc' ? valA - valB : valB - valA;
          }
          return sortDirection === 'asc'
            ? String(valA).toLowerCase().localeCompare(String(valB).toLowerCase())
            : String(valB).toLowerCase().localeCompare(String(valA).toLowerCase());
        });

        const totalItems = sortedTrades.length;
        const totalPages = Math.ceil(totalItems / pageSize) || 1;
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalItems);
        const paginatedTrades = sortedTrades.slice(startIndex, endIndex);

        const renderSortIndicator = (col: string) => {
          if (sortColumn !== col) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>;
          return sortDirection === 'asc'
            ? <ChevronUp size={11} style={{ marginLeft: 4, display: 'inline', color: 'var(--accent)' }} />
            : <ChevronDown size={11} style={{ marginLeft: 4, display: 'inline', color: 'var(--accent)' }} />;
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, animation: 'fade-in 0.2s ease' }}>
            {r.trades && r.trades.length > 0 ? (
              <div className="card" style={{ overflow: 'hidden' }}>
                <div style={{
                  padding: '12px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--bg-secondary)',
                  borderBottom: '1px solid var(--border-color)',
                  flexWrap: 'wrap',
                  gap: 12
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Trade-by-Trade Log</span>
                    <span style={{ fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-muted)', border: '1px solid var(--border-color)' }}>
                      {totalItems} entries {searchTerm && '(filtered)'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="Search trades..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        style={{
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 6,
                          color: 'var(--text-primary)',
                          padding: '4px 10px 4px 28px',
                          fontSize: 11,
                          outline: 'none',
                          width: 180,
                          transition: 'border-color 0.2s',
                        }}
                      />
                      <Search size={11} style={{ position: 'absolute', left: 9, color: 'var(--text-muted)' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                      <span>Show:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                        style={{
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 4,
                          color: 'var(--text-primary)',
                          padding: '2px 4px',
                          fontSize: 11,
                          outline: 'none'
                        }}
                      >
                        {[10, 20, 50, 100].map(sz => (
                          <option key={sz} value={sz}>{sz}</option>
                        ))}
                      </select>
                    </div>
                    <ExportReport results={r} />
                  </div>
                </div>

                <div className="table-responsive" style={{ maxHeight: 'calc(100vh - 280px)' }}>
                  <table className="data-table" style={{ fontSize: 11 }}>
                    <thead>
                      <tr>
                        <th style={{ width: 40 }}>#</th>
                        <th onClick={() => handleSort('symbol')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Coin {renderSortIndicator('symbol')}
                        </th>
                        <th onClick={() => handleSort('entry_date')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Entry Time {renderSortIndicator('entry_date')}
                        </th>
                        <th onClick={() => handleSort('exit_date')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Exit Time {renderSortIndicator('exit_date')}
                        </th>
                        <th>Duration</th>
                        <th onClick={() => handleSort('side')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Side {renderSortIndicator('side')}
                        </th>
                        <th onClick={() => handleSort('entry_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Entry {renderSortIndicator('entry_price')}
                        </th>
                        <th onClick={() => handleSort('exit_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Exit {renderSortIndicator('exit_price')}
                        </th>
                        <th onClick={() => handleSort('stop_loss')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          SL {renderSortIndicator('stop_loss')}
                        </th>
                        <th onClick={() => handleSort('take_profit')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          TP {renderSortIndicator('take_profit')}
                        </th>
                        <th onClick={() => handleSort('quantity')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Qty {renderSortIndicator('quantity')}
                        </th>
                        <th onClick={() => handleSort('actual_rr')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Actual R:R {renderSortIndicator('actual_rr')}
                        </th>
                        <th onClick={() => handleSort('fee_paid')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Fee {renderSortIndicator('fee_paid')}
                        </th>
                        <th onClick={() => handleSort('net_pnl_usd')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Net P&L {renderSortIndicator('net_pnl_usd')}
                        </th>
                        <th onClick={() => handleSort('status')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Status {renderSortIndicator('status')}
                        </th>
                        <th onClick={() => handleSort('exit_reason')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                          Exit Reason {renderSortIndicator('exit_reason')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedTrades.map((t: any, i: number) => {
                        const pnlColor = colors.pnl(t.net_pnl_usd);
                        const displayIndex = startIndex + i + 1;
                        return (
                          <tr key={i} style={{ transition: 'background-color 0.15s ease' }}>
                            <td style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{displayIndex}</td>
                            <td style={{ fontWeight: 800, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>{highlightSearchMatch(t.symbol || 'N/A', debouncedSearchTerm)}</td>
                            <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>{fmt.ts(t.entry_date)}</td>
                            <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>{fmt.ts(t.exit_date)}</td>
                            <td style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                              <span title={`${t.duration_minutes ?? '?'} minutes`}>
                                {stripDurationLeadingZeros(t.duration || calcDurationLabel(t.entry_date || t.entryDate, t.exit_date || t.exitDate, r.timeframe))}
                              </span>
                            </td>
                            <td>
                              <span className={`badge ${t.side === 'BUY' ? 'badge-win' : 'badge-loss'}`}>
                                {t.side === 'BUY' ? '▲ ' : '▼ '}{highlightSearchMatch(t.side === 'BUY' ? 'Long' : 'Short', debouncedSearchTerm)}
                              </span>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)' }}>{fmt.price(t.entry_price)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)' }}>{fmt.price(t.exit_price)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)', fontSize: 10 }}>
                              <div>{fmt.price(t.stop_loss)}</div>
                              <div style={{ fontSize: 9, opacity: 0.8, marginTop: 2, color: 'var(--text-muted)' }}>
                                ({(t.stop_loss_pct ?? (Math.abs(t.entry_price - t.stop_loss) / (t.entry_price || 0.0001) * 100)).toFixed(2)}%)
                              </div>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)', fontSize: 10 }}>
                              <div>{fmt.price(t.take_profit)}</div>
                              <div style={{ fontSize: 9, opacity: 0.8, marginTop: 2, color: 'var(--text-muted)' }}>
                                ({(t.take_profit_pct ?? (Math.abs(t.take_profit - t.entry_price) / (t.entry_price || 0.0001) * 100)).toFixed(2)}%)
                              </div>
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>{fmt.qty(t.quantity)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', color: colors.pnl(t.actual_rr) }}>
                              {t.actual_rr >= 0 ? '+' : ''}{t.actual_rr?.toFixed(3)}R
                            </td>
                            <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)', fontSize: 10 }}>-${t.fee_paid?.toFixed(4)}</td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: pnlColor }}>
                              <div>{fmt.usd(t.net_pnl_usd)}</div>
                              {coinStartingCapital > 0 && (
                                <div style={{
                                  fontSize: 9,
                                  fontWeight: 800,
                                  marginTop: 2,
                                  color: t.net_pnl_usd >= 0 ? 'var(--profit)' : 'var(--loss)',
                                }}>
                                  ({t.net_pnl_usd >= 0 ? '+' : ''}{((t.net_pnl_usd / coinStartingCapital) * 100).toFixed(2)}%)
                                </div>
                              )}
                            </td>
                            <td>
                              <span className={`badge ${t.status === 'WIN' ? 'badge-win' : t.status === 'LOSS' ? 'badge-loss' : 'badge-open'}`}>
                                {highlightSearchMatch(t.status, debouncedSearchTerm)}
                              </span>
                            </td>
                            <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>{t.exit_reason ? highlightSearchMatch(t.exit_reason, debouncedSearchTerm) : ''}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div style={{
                    padding: '12px 18px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--bg-secondary)',
                    borderTop: '1px solid var(--border-color)',
                    flexWrap: 'wrap',
                    gap: 12
                  }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Showing <strong style={{ color: 'var(--text-primary)' }}>{startIndex + 1}</strong> to <strong style={{ color: 'var(--text-primary)' }}>{endIndex}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{totalItems}</strong> trades
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(1)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', fontSize: 10, minWidth: 32 }}
                      >
                        First
                      </button>
                      <button
                        type="button"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', fontSize: 10, minWidth: 32 }}
                      >
                        Prev
                      </button>

                      {(() => {
                        const pages = [];
                        const maxVisible = 5;
                        let start = Math.max(1, currentPage - 2);
                        let end = Math.min(totalPages, start + maxVisible - 1);
                        if (end - start < maxVisible - 1) {
                          start = Math.max(1, end - maxVisible + 1);
                        }
                        for (let p = start; p <= end; p++) {
                          pages.push(
                            <button
                              key={p}
                              type="button"
                              onClick={() => setCurrentPage(p)}
                              style={{
                                padding: '4px 8px',
                                fontSize: 10,
                                minWidth: 26,
                                background: currentPage === p ? 'var(--accent)' : 'transparent',
                                color: currentPage === p ? 'var(--bg-primary)' : 'var(--text-primary)',
                                border: currentPage === p ? '1px solid var(--accent)' : '1px solid var(--border-color)',
                              }}
                              className="btn btn-sm"
                            >
                              {p}
                            </button>
                          );
                        }
                        return pages;
                      })()}

                      <button
                        type="button"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', fontSize: 10, minWidth: 32 }}
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage(totalPages)}
                        className="btn btn-ghost btn-sm"
                        style={{ padding: '4px 8px', fontSize: 10, minWidth: 32 }}
                      >
                        Last
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="card" style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>
                No trades completed in this backtest run.
              </div>
            )}
          </div>
        );
      })()}




    </div>
  );
}
