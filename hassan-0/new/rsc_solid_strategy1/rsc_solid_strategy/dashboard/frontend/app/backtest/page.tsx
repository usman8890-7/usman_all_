'use client';

/**
 * Backtest Page — Uses global BacktestContext
 *
 * Hydration fix: All localStorage-dependent UI only renders AFTER
 * the component has mounted on the client (via `mounted` state).
 * This ensures server HTML === initial client HTML → no React crash.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { useBacktest } from '@/context/BacktestContext';
import { useAuthOptional } from '@/context/AuthContext';
import { buildFilteredCombinedBacktest } from '@/lib/backtestAggregate';
import { computeBacktestStreak, computeProfitableMonthsCount, computeTotalMonths } from '@/lib/backtestMetrics';
import {
  BarChart3, Trash2, RefreshCw, CheckCircle2, XCircle, AlertTriangle, Info,
  Clock, TrendingUp, TrendingDown, Briefcase, Sparkles,
  ChevronDown, ChevronUp, Sliders, ShieldCheck, Search, X,
} from 'lucide-react';
import { useAbsoluteRanks } from '@/hooks/useAbsoluteRanks';

// ── dynamic imports to prevent SSR/hydration mismatch on localStorage-dependent components ──
const BacktestConfig = dynamic(
  () => import('@/components/backtest/BacktestConfig').then(m => ({ default: m.BacktestConfig })),
  { ssr: false, loading: () => <div style={{ height: 120, background: 'var(--bg-card)', borderRadius: 12 }} /> }
);
const BacktestHistory = dynamic(
  () => import('@/components/backtest/BacktestHistory'),
  { ssr: false, loading: () => <div style={{ height: 120, background: 'var(--bg-card)', borderRadius: 12 }} /> }
);
import { BacktestResults } from '@/components/backtest/BacktestResults';
import { BotDeploymentFactory } from '@/components/dashboard/BotDeploymentFactory';

// ── Helpers ────────────────────────────────────────────────────────────────────

function calcTotalMonths(fromStr?: string, toStr?: string): number {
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

function elapsed(startTime: number | null): string {
  if (!startTime) return '0s';
  const s = Math.floor((Date.now() - startTime) / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

function pnlColor(v: number) {
  return v >= 0 ? 'var(--profit)' : 'var(--loss)';
}

const STRATEGY_LABELS: Record<string, string> = {
  smc_holy_combo: 'Strategy 1 - SMC Holy Combo',
  liquidity_sweep_reversal: 'Strategy 2 - Liquidity Sweep Reversal',
  mean_reversion: 'Strategy 3 - Mean Reversion',
  smc_multi_confirmation: 'Strategy 4 - SMC Multi-Confirmation',
};

function moneyLabel(value: unknown, fallback = 1000): string {
  const n = Number(value);
  const amount = Number.isFinite(n) ? n : fallback;
  return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function compactConfigSummary(config: Record<string, unknown> | null) {
  if (!config) return [];

  const strategyId = String(config.strategy_id || 'liquidity_sweep_reversal');
  
  // 1. Exchange
  const exchangeVal = String(config.exchange || 'binance').toUpperCase();

  // 2. Coins Count
  let coinsVal = '';
  if (config.symbols) {
    const syms = Array.isArray(config.symbols)
      ? config.symbols
      : String(config.symbols).split(',').map(s => s.trim()).filter(Boolean);
    if (syms.length > 0) {
      coinsVal = String(syms.length);
    }
  } else if (config.symbol) {
    coinsVal = '1';
  }

  // 3. Fund (Capital / Allocated)
  const accountSizeVal = config.account_size !== undefined && config.account_size !== null ? Number(config.account_size) : 1000;
  const allocationMode = String(config.allocation_mode || 'per_coin');
  const hasAllocated = config.allocated_size !== undefined && config.allocated_size !== null && config.allocated_size !== '';
  const accountSize = moneyLabel(config.account_size);
  const allocated = hasAllocated ? moneyLabel(config.allocated_size) : accountSize;
  const fundVal = allocationMode === 'per_coin' ? `${allocated}/coin` : `${allocated} shared`;

  // 4. Risk Pct
  const riskPct = config.risk_pct !== undefined && config.risk_pct !== null && config.risk_pct !== '' ? Number(config.risk_pct) : 1;

  // 5. Reward Ratio (RR)
  const defaultRR = strategyId === 'smc_holy_combo' ? 5.3 : (strategyId === 'liquidity_sweep_reversal' ? 4.3 : 3.3);
  const rrVal = config.reward_ratio !== undefined && config.reward_ratio !== null && config.reward_ratio !== '' ? Number(config.reward_ratio) : defaultRR;

  // 6. Timeframe
  const timeframe = String(config.timeframe || '1h');

  // Push baseline parameters (Always visible)
  const items: Array<{ label: string; value: string; accent?: boolean }> = [
    { label: 'Strategy', value: STRATEGY_LABELS[strategyId] || strategyId.replace(/_/g, ' ') },
    { label: 'Exchange', value: exchangeVal },
  ];

  if (coinsVal) {
    items.push({ label: 'Coins', value: coinsVal });
  }

  items.push(
    { label: 'TF', value: timeframe },
    { label: 'Fund', value: fundVal },
    { label: 'Risk', value: `${riskPct}%` },
    { label: 'RR', value: String(rrVal) }
  );

  // 7. Dates (Optional - only if configured)
  if (config.date_from || config.date_to) {
    const dateFrom = String(config.date_from || 'Auto start');
    const dateTo = String(config.date_to || 'Auto end');
    items.unshift({ label: 'Dates', value: `${dateFrom} - ${dateTo}`, accent: true });
  }

  // 8. Direction (Optional - only if custom)
  if (config.direction && config.market_type === 'futures' && String(config.direction).toLowerCase() !== 'both') {
    items.push({ label: 'Direction', value: String(config.direction).toUpperCase() });
  }

  // 9. Loss Limit (Optional - only if custom)
  if (config.loss_limit_pct && config.loss_limit_pct !== '') {
    const limitType = String(config.loss_limit_type || 'combined').toUpperCase();
    items.push({ label: 'Loss Limit', value: `${config.loss_limit_pct}% (${limitType})` });
  }

  // 10. Compounding (Optional - only if custom)
  if (config.compounding_enabled) {
    const freq = String(config.compounding_frequency || 'monthly').replace(/_/g, ' ');
    items.push({ label: 'Compounding', value: `${config.compounding_reinvest_pct ?? 50}% (${freq})` });
  }

  // 11. Max Trades (Optional - only if custom)
  if (config.max_trades_per_day && config.max_trades_per_day !== '0' && config.max_trades_per_day !== 0 && config.max_trades_per_day !== '') {
    items.push({ label: 'Max Trades', value: `${config.max_trades_per_day}/day` });
  }

  // 12. Max Concurrent (Optional - only if custom)
  if (config.max_concurrent && config.max_concurrent !== '999' && config.max_concurrent !== 999 && config.max_concurrent !== '') {
    items.push({ label: 'Max Concurrent', value: String(config.max_concurrent) });
  }

  // 13. Fees (Optional - only if custom)
  const makerFee = Number(config.maker_fee);
  const takerFee = Number(config.taker_fee);
  if ((Number.isFinite(makerFee) && makerFee !== 0.001) || (Number.isFinite(takerFee) && takerFee !== 0.001)) {
    const mPct = (makerFee * 100).toFixed(2) + '%';
    const tPct = (takerFee * 100).toFixed(2) + '%';
    items.push({ label: 'Fees (M/T)', value: `${mPct}/${tPct}` });
  }

  // 14. Strategy 4 exclusive params (Optional - only if custom)
  if (strategyId === 'smc_multi_confirmation') {
    if (config.htf_bias_enabled) {
      items.push({ label: 'HTF Bias', value: String(config.htf_bias_timeframe || 'Active') });
    }
    if (config.sequential_trades_only) {
      items.push({ label: 'Seq Trades', value: 'Yes' });
    }
    if (config.direction_lock) {
      items.push({ label: 'Dir Lock', value: 'Yes' });
    }
    if (config.allow_pyramiding) {
      items.push({ label: 'Pyramiding', value: 'Yes' });
    }
    if (config.min_conditions !== undefined && config.min_conditions !== null && config.min_conditions !== '') {
      const minCond = Number(config.min_conditions);
      if (minCond !== 3) {
        items.push({ label: 'Min Cond', value: `${minCond}/6` });
      }
    }
  }

  return items;
}

function SummaryChip({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <span className={`backtest-config-chip${accent ? ' accent' : ''}`}>
      <span className="backtest-config-chip-label">{label}</span>
      <span className="backtest-config-chip-value">{value}</span>
    </span>
  );
}

// ── Stat Pill ─────────────────────────────────────────────────────────────────

function StatPill({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '8px 14px', borderRadius: 10,
      background: 'var(--bg-secondary)',
      border: '1px solid var(--border-color)',
      minWidth: 80,
    }}>
      <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <span style={{ fontSize: 15, fontWeight: 800, color: color ?? 'var(--text-primary)', marginTop: 2 }}>{value}</span>
    </div>
  );
}

// ── Collapsible per-coin result row ───────────────────────────────────────────

interface CoinResultRowProps {
  idx: number; symbol: string; pnl: number; wr: number;
  trades: number; wins: number; losses: number;
  pf: number; roi: string; isPos: boolean;
  timeframe: string; direction: string;
  streak: number;
  profitableMonthsCount: number;
  totalMonths: number;
  onViewDetail: () => void;
  isSelected: boolean;
  onToggleSelect: () => void;
}

function CoinResultRow({
  idx, symbol, pnl, wr, trades, wins, losses, pf, roi, isPos,
  timeframe, direction, streak, profitableMonthsCount, totalMonths, onViewDetail,
  isSelected, onToggleSelect,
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
            color: isSelected ? 'var(--bg-primary)' : 'var(--text-muted)',
            background: isSelected ? 'var(--accent)' : 'var(--bg-secondary)',
            border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border-color)',
            borderRadius: 6,
            padding: '2px 7px',
            minWidth: 28,
            textAlign: 'center',
            flexShrink: 0,
            whiteSpace: 'nowrap',
            boxShadow: isSelected ? '0 0 8px var(--accent-glow)' : 'none',
            transition: 'all 0.2s ease',
            cursor: 'pointer',
          }} onClick={(e) => { e.stopPropagation(); onToggleSelect(); }}>#{idx + 1}</span>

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

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function BacktestPage() {
  const auth = useAuthOptional();
  const { state, startMultiStream, startSingle, abort, reset, loadFullResults } = useBacktest();
  const { cmcRanks } = useAbsoluteRanks(state.config?.exchange as string | undefined, 'futures');

  // Client-only flag for buttons that touch localStorage (not for hiding live backtest state)
  const [mounted, setMounted] = useState(false);
  const [activeDetailResult, setActiveDetailResult] = useState<any | null>(null);
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'backtest' | 'history'>('backtest');
  const [configKey, setConfigKey] = useState(0);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (activeDetailResult) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [activeDetailResult]);

  // Load full details for single / combined results if needed on-demand
  useEffect(() => {
    if (
      activeDetailResult &&
      activeDetailResult.run_id &&
      (!activeDetailResult.trades || activeDetailResult.trades.length === 0)
    ) {
      const fetchFullRun = async () => {
        try {
          const apiBase = process.env.NEXT_PUBLIC_API_URL || '';
          const res = await fetch(`${apiBase}/api/v1/backtest/${activeDetailResult.run_id}`, {
            headers: {
              ...(auth?.accessToken ? { 'Authorization': `Bearer ${auth.accessToken}` } : {}),
              ...(auth?.impersonatedUser ? { 'X-Impersonate-User-Id': String(auth.impersonatedUser.id) } : {})
            }
          });
          if (res.ok) {
            const data = await res.json();
            setActiveDetailResult({
              ...data,
              symbol: activeDetailResult.symbol,
              direction: activeDetailResult.direction,
            });
          }
        } catch (err) {
          console.warn("Failed to load full coin run details:", err);
        }
      };
      fetchFullRun();
    }
  }, [activeDetailResult, auth?.accessToken, auth?.impersonatedUser]);

  // Sync the context's loaded combined results into activeDetailResult when it finishes loading
  useEffect(() => {
    if (activeDetailResult && activeDetailResult.isPortfolioCombined && state.combined) {
      const ctxCombined = state.combined as any;
      if (ctxCombined.trades && ctxCombined.trades.length > 0 && (!activeDetailResult.trades || activeDetailResult.trades.length === 0)) {
        setActiveDetailResult((prev: any) => {
          if (!prev || !prev.isPortfolioCombined) return prev;
          return {
            ...prev,
            ...ctxCombined,
            trades: ctxCombined.trades,
            daily_breakdown: ctxCombined.daily_breakdown,
          };
        });
      }
    }
  }, [state.combined, activeDetailResult]);


  // Always read global context — backtest keeps running when you navigate away
  const { status, symbols, results, errors, combined, totalCount, startTime } = state;

  const symbolsList = useMemo(() => Array.isArray(symbols) ? symbols.filter((s): s is string => typeof s === 'string') : [], [symbols]);
  const resultsList = useMemo(() => Array.isArray(results) ? results.filter((r: any) => r && typeof r === 'object' && typeof r.symbol === 'string' && r.result) : [], [results]);
  const errorsList  = useMemo(() => Array.isArray(errors) ? errors.filter((e: any) => e && typeof e === 'object' && typeof e.symbol === 'string') : [], [errors]);
  const shortHistoryCount = useMemo(() => {
    const fromResults = resultsList.filter(r => r.result && (r.result as any).is_short_history).length;
    const fromErrors = errorsList.filter(e => e.symbol !== 'STREAM' && e.symbol !== 'STREAM_ERROR' && e.symbol !== 'JOB' && e.symbol !== 'COMBINED').length;
    return fromResults + fromErrors;
  }, [resultsList, errorsList]);

  const realErrorsList = useMemo(() => errorsList.filter((e: any) => e.symbol !== 'STREAM' && e.symbol !== 'STREAM_ERROR' && e.symbol !== 'JOB' && e.symbol !== 'COMBINED'), [errorsList]);

  const isRunning  = status === 'running';
  const isQueued   = status === 'pending';
  const isDone     = status === 'done';
  const isIdle     = status === 'idle';
  const hasResults = resultsList.length > 0 || (isDone && (combined || errorsList.length > 0));
  const displayCompleted = Math.min(resultsList.length, totalCount || Infinity);
  const progress   = totalCount > 0 ? Math.min(displayCompleted / totalCount, 1) : 0;
  const isMulti    = symbolsList.length > 1;

  const [configCollapsed, setConfigCollapsed] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'gainer' | 'loser'>('default');
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Build per-coin short history details for the modal
  const shortHistoryCoins = useMemo(() => {
    const requestedFrom = (state.config as any)?.date_from || '';
    const requestedTo   = (state.config as any)?.date_to   || '';
    const coins: { symbol: string; actualFrom: string; actualTo: string; requestedFrom: string; requestedTo: string; reason: string }[] = [];
    // Coins with partial history
    resultsList.forEach((item: any) => {
      const r = item.result;
      if (r && r.is_short_history) {
        coins.push({
          symbol: item.symbol,
          actualFrom: r.date_from || '—',
          actualTo:   r.date_to   || '—',
          requestedFrom,
          requestedTo,
          reason: 'Limited/listed-after-start candle history',
        });
      }
    });
    // Coins that errored out completely
    realErrorsList.forEach((e: any) => {
      coins.push({
        symbol: e.symbol,
        actualFrom: '—',
        actualTo:   '—',
        requestedFrom,
        requestedTo,
        reason: e.error || 'No data available',
      });
    });
    return coins;
  }, [resultsList, realErrorsList, state.config]);

  const [filterMinWinRate, setFilterMinWinRate] = useState<number>(0);
  const [filterMaxDrawdown, setFilterMaxDrawdown] = useState<number>(100);
  const [filterMinStreak, setFilterMinStreak] = useState<number>(0);
  const [filterMinProfitFactor, setFilterMinProfitFactor] = useState<number>(0);
  const [filterMinTrades, setFilterMinTrades] = useState<number>(0);
  const [filterMinProfit, setFilterMinProfit] = useState<number | ''>('');
  const [filterSearch, setFilterSearch] = useState<string>('');

  const filteredResultsList = useMemo(() => resultsList.filter((item: any, idx: number) => {
    const res = item.result || {};
    const wr = Number(res.win_rate ?? 0);
    const pf = Number(res.profit_factor ?? 0);
    const dd = Number(res.max_drawdown_pct ?? res.maxDrawdownPct ?? 0);
    const streak = Number(computeBacktestStreak(res) ?? 0);
    const profitableMonths = Number(computeProfitableMonthsCount(res) ?? 0);
    const pnl = Number(res.net_pnl_usd ?? res.pnl ?? res.net_pnl ?? 0);

    if (wr < filterMinWinRate) return false;
    if (filterMaxDrawdown < 100 && dd > filterMaxDrawdown) return false;
    if (streak < filterMinStreak) return false;
    if (pf < filterMinProfitFactor) return false;
    if (profitableMonths < filterMinTrades) return false;
    if (filterMinProfit !== '' && filterMinProfit !== undefined && filterMinProfit !== null && !isNaN(Number(filterMinProfit)) && pnl < Number(filterMinProfit)) return false;
    if (filterSearch) {
      const query = filterSearch.trim().toLowerCase();
      const matchesSymbol = item.symbol.toLowerCase().includes(query);
      const cleanQuery = query.replace('#', '');
      
      const coinRank = (cmcRanks[item.symbol] !== undefined && cmcRanks[item.symbol] !== 9999)
        ? cmcRanks[item.symbol]
        : (symbolsList.indexOf(item.symbol) !== -1 ? symbolsList.indexOf(item.symbol) + 1 : idx + 1);
        
      const matchesRank = coinRank !== null && String(coinRank).includes(cleanQuery);
      if (!matchesSymbol && !matchesRank) return false;
    }
    return true;
  }), [filterMaxDrawdown, filterMinProfitFactor, filterMinStreak, filterMinTrades, filterMinWinRate, filterMinProfit, filterSearch, resultsList, cmcRanks, symbolsList]);

  const sortedResultsList = useMemo(() => {
    const list = [...filteredResultsList];
    if (sortBy === 'default') {
      return list.sort((a, b) => {
        const rankA = cmcRanks[a.symbol] ?? 9999;
        const rankB = cmcRanks[b.symbol] ?? 9999;
        if (rankA !== rankB) return rankA - rankB;
        const indexA = symbolsList.indexOf(a.symbol);
        const indexB = symbolsList.indexOf(b.symbol);
        const localA = indexA !== -1 ? indexA : 9999;
        const localB = indexB !== -1 ? indexB : 9999;
        return localA - localB;
      });
    }
    return list.sort((a, b) => {
      const pnlA = (a.result?.net_pnl_usd as number) ?? 0;
      const pnlB = (b.result?.net_pnl_usd as number) ?? 0;
      return sortBy === 'gainer' ? pnlB - pnlA : pnlA - pnlB;
    });
  }, [filteredResultsList, sortBy, symbolsList, cmcRanks]);

  const visibleSymbols = useMemo(() => sortedResultsList.map(p => p.symbol), [sortedResultsList]);
  const selectedVisibleSymbols = useMemo(() => selectedSymbols.filter(sym => visibleSymbols.includes(sym)), [selectedSymbols, visibleSymbols]);
  const allSelected = useMemo(() => visibleSymbols.length > 0 && visibleSymbols.every(sym => selectedSymbols.includes(sym)), [visibleSymbols, selectedSymbols]);
  
  const handleToggleSelect = useCallback((symbol: string) => {
    setSelectedSymbols(prev => 
      prev.includes(symbol) 
        ? prev.filter(s => s !== symbol) 
        : [...prev, symbol]
    );
  }, []);

  const handleSelectAllToggle = useCallback(() => {
    if (allSelected) {
      setSelectedSymbols(prev => prev.filter(sym => !visibleSymbols.includes(sym)));
    } else {
      setSelectedSymbols(prev => {
        const next = [...prev];
        visibleSymbols.forEach(sym => {
          if (!next.includes(sym)) next.push(sym);
        });
        return next;
      });
    }
  }, [allSelected, visibleSymbols]);

  // Dynamically compute complete combined statistics for filtered results
  const activeCombined = (() => {
    const hasActiveFilters = filterMinWinRate > 0 || filterMaxDrawdown < 100 || filterMinStreak > 0 || filterMinProfitFactor > 0 || filterMinTrades > 0 || filterMinProfit !== '' || filterSearch !== '';
    if (!hasActiveFilters) return combined;
    return buildFilteredCombinedBacktest(filteredResultsList, state.config, combined);
  })();

  // Auto collapse when first result arrives
  useEffect(() => {
    if (hasResults) {
      setConfigCollapsed(true);
    } else {
      setConfigCollapsed(false);
    }
  }, [hasResults]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleRun = useCallback(async (cfg: Record<string, unknown>) => {
    await startSingle(cfg);
  }, [startSingle]);

  const handleRunMulti = useCallback(async (cfg: Record<string, unknown>) => {
    await startMultiStream(cfg);
  }, [startMultiStream]);

  const handleReRunBacktestOnSelected = useCallback(() => {
    const lane = 'futures';
    const rawForm = localStorage.getItem(`ss_bt_form_${lane}`);
    let formConfig: Record<string, any> = {};
    if (rawForm) {
      try {
        formConfig = JSON.parse(rawForm);
      } catch (e) {
        console.error('Failed to parse form settings:', e);
      }
    }
    
    const updatedForm: Record<string, any> = {
      ...formConfig,
      universe_preset: 'custom',
      market_type: 'futures',
    };

    localStorage.setItem(`ss_bt_form_${lane}`, JSON.stringify(updatedForm));
    localStorage.setItem(`ss_bt_symbols_${lane}`, JSON.stringify(selectedVisibleSymbols));
    localStorage.setItem(`ss_bt_multimode_${lane}`, 'true');

    // Re-render BacktestConfig to pull new custom symbols list and select custom preset
    setConfigKey(prev => prev + 1);
    // Expand the config card
    setConfigCollapsed(false);
    // Clear selection checkboxes
    setSelectedSymbols([]);
  }, [selectedVisibleSymbols]);

  // ── Live combined stats ────────────────────────────────────────────────────
  const comb = activeCombined as Record<string, number> | null;
  const rawComb = activeCombined as Record<string, any> | null;
  const netPnl      = comb?.net_pnl_usd ?? 0;
  const winRate     = comb?.win_rate ?? 0;
  const totalTrades = comb?.total_trades ?? 0;
  const pFactor     = comb?.profit_factor ?? 0;
  const configSummary = compactConfigSummary(state.config);

  return (
    <div className="page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Header ── */}
      <div style={{
        padding: '14px 20px', background: 'var(--bg-card)',
        borderRadius: 12, border: '1px solid var(--border-color)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: 'var(--accent-dim)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <BarChart3 size={18} color="var(--accent)" />
          </div>
          <div>
            <h1 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
              Strategy Backtesting Engine
            </h1>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              CSV cache → selected strategy · Results stream coin by coin
            </p>
          </div>
        </div>

        {/* Buttons — only after mount to avoid hydration issues */}
        {mounted && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isQueued && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 8,
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                fontSize: 11, fontWeight: 700, color: '#f59e0b',
                boxShadow: '0 0 10px rgba(245, 158, 11, 0.08)',
              }}>
                <Clock size={12} style={{ animation: 'pulse 1.5s infinite' }} />
                Queued · waiting for slot
              </div>
            )}

            {isRunning && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 8,
                background: 'rgba(99,102,241,0.12)',
                border: '1px solid rgba(99,102,241,0.4)',
                fontSize: 11, fontWeight: 700, color: 'var(--accent)',
              }}>
                <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
                Running {displayCompleted}/{totalCount} coins…
              </div>
            )}

            {isDone && hasResults && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 12px', borderRadius: 8,
                background: 'rgba(52,211,153,0.1)',
                border: '1px solid rgba(52,211,153,0.3)',
                fontSize: 11, fontWeight: 700, color: 'var(--profit)',
              }}>
                <CheckCircle2 size={12} />
                {isMulti ? `${displayCompleted} coins done` : 'Done'}
                {startTime && ` · ${elapsed(startTime)}`}
              </div>
            )}

            {(isRunning || isQueued) && (
              <button type="button" onClick={() => abort('futures')} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 8,
                background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
                color: 'var(--loss)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
              }}>
                <XCircle size={13} /> Stop
              </button>
            )}

            {hasResults && !isRunning && (
              <button type="button" onClick={() => reset('futures')} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 8,
                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
                color: 'var(--loss)', fontSize: 11, fontWeight: 700, cursor: 'pointer',
              }}>
                <Trash2 size={13} /> Reset Results
              </button>
            )}
          </div>
        )}

        {/* Placeholder while not mounted — same space but invisible */}
        {!mounted && <div style={{ height: 32 }} />}
      </div>

      {/* ── Tabs / Switcher ── */}
      {mounted && (
        <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--border-color)', paddingBottom: 10 }}>
          <button
            onClick={() => setActiveTab('backtest')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid ' + (activeTab === 'backtest' ? 'var(--border-accent)' : 'var(--border-color)'),
              background: activeTab === 'backtest' ? 'var(--accent-dim)' : 'var(--bg-card)',
              color: activeTab === 'backtest' ? 'var(--accent)' : 'var(--text-secondary)',
              fontWeight: 800,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            🎮 Backtest Workspace
          </button>
          <button
            onClick={() => setActiveTab('history')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: '1px solid ' + (activeTab === 'history' ? 'var(--border-accent)' : 'var(--border-color)'),
              background: activeTab === 'history' ? 'var(--accent-dim)' : 'var(--bg-card)',
              color: activeTab === 'history' ? 'var(--accent)' : 'var(--text-secondary)',
              fontWeight: 800,
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            📜 Past Runs History
          </button>
        </div>
      )}

      {/* ── Backtest Workspace Tab Content ── */}
      {activeTab === 'backtest' && (
        <>
          {/* ── Progress bar + live stats ── */}
          {(isRunning || isQueued || (isMulti && hasResults)) && (
        <div style={{
          padding: '14px 20px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
              {isQueued
                ? `Queued for execution · waiting for an available backtest slot`
                : isRunning
                  ? `⚡ Running multi-coin backtest — ${displayCompleted} / ${totalCount} complete`
                  : `✅ ${displayCompleted} / ${totalCount} coins completed`}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
              <Clock size={11} />
              {isQueued ? 'Max 10 global slots' : isRunning ? `${elapsed(startTime)} elapsed` : `Finished in ${elapsed(startTime)}`}
            </div>
          </div>

          <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-input)', overflow: 'hidden', marginBottom: 14 }}>
            <div style={{
              height: '100%',
              width: `${isQueued ? 0 : Math.round(progress * 100)}%`,
              borderRadius: 3,
              background: isDone ? 'var(--profit)' : isQueued ? '#f59e0b' : 'var(--accent)',
              transition: 'width 0.4s ease',
            }} />
          </div>

          {combined && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <StatPill label="Net PnL" value={`${(combined as any).net_pnl_usd >= 0 ? '+' : ''}$${Number((combined as any).net_pnl_usd).toFixed(2)}`} color={pnlColor(Number((combined as any).net_pnl_usd))} />
              <StatPill label="Win Rate" value={`${Number((combined as any).win_rate).toFixed(1)}%`} color={Number((combined as any).win_rate) >= 50 ? 'var(--profit)' : 'var(--loss)'} />
              <StatPill label="Trades" value={String((combined as any).total_trades)} />
              <StatPill label="Profit Factor" value={Number((combined as any).profit_factor).toFixed(2)} color={Number((combined as any).profit_factor) >= 1 ? 'var(--profit)' : 'var(--loss)'} />
              <StatPill label="Short History" value={String(shortHistoryCount)} color={shortHistoryCount > 0 ? 'var(--warning)' : 'var(--text-muted)'} />
              <StatPill label="Coins Done" value={`${displayCompleted}/${totalCount}`} />
            </div>
          )}

          {resultsList.length > 0 && (
            <div className="backtest-badges-container" style={{
              marginTop: 10,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              maxHeight: 140,
              overflowY: 'auto',
              padding: '8px',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 10,
            }}>
              {resultsList.map((r) => {
                const res = r.result as Record<string, number>;
                const pnl = res.net_pnl_usd ?? 0;
                return (
                  <div key={r.symbol} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                    background: pnl >= 0 ? 'rgba(52,211,153,0.12)' : 'rgba(239,68,68,0.12)',
                    border: `1px solid ${pnl >= 0 ? 'rgba(52,211,153,0.3)' : 'rgba(239,68,68,0.3)'}`,
                    color: pnlColor(pnl),
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}>
                    {pnl >= 0 ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                    {r.symbol}
                    <span style={{ opacity: 0.75 }}>{pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}</span>
                  </div>
                );
              })}
              {isRunning && symbolsList
                .filter(s => !resultsList.find(r => r.symbol === s) && !errorsList.find(e => e.symbol === s))
                .slice(0, 20)
                .map(s => (
                  <div key={s} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                    background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}>
                    <RefreshCw size={8} style={{ animation: 'spin 1.5s linear infinite' }} />
                    {s}
                  </div>
                ))}
            </div>
          )}

          {shortHistoryCount > 0 && (
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              style={{
                marginTop: 14,
                padding: '12px 16px',
                background: 'rgba(59, 130, 246, 0.04)',
                border: '1px dashed rgba(59, 130, 246, 0.3)',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                cursor: 'pointer',
                width: '100%',
                textAlign: 'left',
                transition: 'all 0.18s ease',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(59,130,246,0.09)';
                e.currentTarget.style.borderColor = 'rgba(59,130,246,0.5)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'rgba(59,130,246,0.04)';
                e.currentTarget.style.borderColor = 'rgba(59,130,246,0.3)';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Info size={13} color="var(--accent)" />
                  <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Incomplete History Notice
                  </span>
                </div>
                <span style={{ fontSize: 10.5, color: 'rgba(59,130,246,0.7)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  View {shortHistoryCount} coin{shortHistoryCount > 1 ? 's' : ''} →
                </span>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
                Note: {shortHistoryCount} coin{shortHistoryCount > 1 ? 's' : ''} had limited history or were listed after the selected start date. Click to see details per coin.
              </p>
            </button>
          )}
        </div>
      )}

      {/* ── Short History Detail Modal ── */}
      {showHistoryModal && mounted && createPortal(
        <div
          onClick={() => setShowHistoryModal(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(0,0,0,0.72)',
            backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 20,
            animation: 'fadeInBg 0.2s ease',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 760,
              maxHeight: '82vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 32px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)',
              animation: 'slideUpModal 0.22s cubic-bezier(0.34,1.56,0.64,1)',
            }}
          >
            {/* Header */}
            <div style={{
              padding: '20px 24px 16px',
              borderBottom: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
              flexShrink: 0,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 12,
                  background: 'rgba(59,130,246,0.12)',
                  border: '1px solid rgba(59,130,246,0.25)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <Info size={18} color="#60a5fa" />
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                    Incomplete History Report
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                    {shortHistoryCoins.length} coin{shortHistoryCoins.length !== 1 ? 's' : ''} with limited/listed-late data in selected range
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: 'var(--bg-card-hover)',
                  border: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--text-muted)',
                  flexShrink: 0,
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Requested range row */}
            {shortHistoryCoins[0]?.requestedFrom && (
              <div style={{
                padding: '10px 24px',
                background: 'rgba(16,185,129,0.04)',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexShrink: 0,
              }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: '#10b981', flexShrink: 0,
                }} />
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                  Requested range:
                </span>
                <span style={{
                  fontSize: 12, fontWeight: 700,
                  color: '#10b981',
                  fontFamily: 'monospace',
                  letterSpacing: '0.03em',
                }}>
                  {shortHistoryCoins[0].requestedFrom} → {shortHistoryCoins[0].requestedTo || 'Today'}
                </span>
              </div>
            )}

            {/* Table header */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '160px 1fr 1fr 1fr',
              gap: 0,
              padding: '8px 24px',
              background: 'rgba(255,255,255,0.02)',
              borderBottom: '1px solid var(--border-color)',
              flexShrink: 0,
            }}>
              {['Symbol', 'Data Available From', 'Data Available To', 'Status / Reason'].map(h => (
                <span key={h} style={{
                  fontSize: 10, fontWeight: 700,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}>{h}</span>
              ))}
            </div>

            {/* Scrollable rows */}
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {shortHistoryCoins.map((coin, i) => {
                const isFullyMissing = coin.actualFrom === '—';
                return (
                  <div
                    key={coin.symbol}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '160px 1fr 1fr 1fr',
                      gap: 0,
                      padding: '10px 24px',
                      borderBottom: i < shortHistoryCoins.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                      background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)',
                      alignItems: 'center',
                    }}
                  >
                    {/* Symbol */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{
                        width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                        background: isFullyMissing ? '#ef4444' : '#f59e0b',
                      }} />
                      <span style={{
                        fontSize: 12.5, fontWeight: 700,
                        color: 'var(--text-primary)',
                        fontFamily: 'monospace',
                      }}>
                        {coin.symbol}
                      </span>
                    </div>
                    {/* Actual from */}
                    <span style={{
                      fontSize: 12, fontWeight: coin.actualFrom === '—' ? 400 : 600,
                      color: coin.actualFrom === '—' ? 'var(--text-muted)' : '#60a5fa',
                      fontFamily: 'monospace',
                    }}>
                      {coin.actualFrom}
                    </span>
                    {/* Actual to */}
                    <span style={{
                      fontSize: 12, fontWeight: coin.actualTo === '—' ? 400 : 600,
                      color: coin.actualTo === '—' ? 'var(--text-muted)' : '#60a5fa',
                      fontFamily: 'monospace',
                    }}>
                      {coin.actualTo}
                    </span>
                    {/* Reason */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '2px 8px',
                        borderRadius: 5,
                        fontSize: 10.5,
                        fontWeight: 600,
                        background: isFullyMissing ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                        color: isFullyMissing ? '#ef4444' : '#f59e0b',
                        border: `1px solid ${isFullyMissing ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)'}`,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}>
                        {isFullyMissing ? '✗ No Data' : '⚠ Partial'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div style={{
              padding: '14px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'rgba(255,255,255,0.01)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
              gap: 12,
            }}>
              <p style={{
                fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.5,
                maxWidth: 520,
              }}>
                <span style={{ color: '#f59e0b', fontWeight: 700 }}>⚠ Partial</span> — coin was backtested on available data only. &nbsp;
                <span style={{ color: '#ef4444', fontWeight: 700 }}>✗ No Data</span> — coin was skipped entirely (delisted or fetch failed).
              </p>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                style={{
                  padding: '8px 18px',
                  borderRadius: 8,
                  background: 'rgba(59,130,246,0.12)',
                  border: '1px solid rgba(59,130,246,0.3)',
                  color: '#60a5fa',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  flexShrink: 0,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(59,130,246,0.22)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(59,130,246,0.12)'; }}
              >
                Close
              </button>
            </div>
          </div>
          <style>{`
            @keyframes fadeInBg { from { opacity: 0 } to { opacity: 1 } }
            @keyframes slideUpModal { from { opacity: 0; transform: translateY(24px) scale(0.97) } to { opacity: 1; transform: translateY(0) scale(1) } }
          `}</style>
        </div>,
        document.body
      )}



      {/* ── Config Header Toggle ── */}
      {mounted && (
        <button
          type="button"
          onClick={() => setConfigCollapsed(!configCollapsed)}
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: configCollapsed ? 'minmax(280px, auto) minmax(0, 1fr) auto' : 'minmax(0, 1fr) auto',
            alignItems: 'center',
            columnGap: 12,
            padding: '12px 20px',
            borderRadius: 10,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            cursor: 'pointer',
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
            marginBottom: 10,
            textAlign: 'left',
            boxShadow: 'var(--shadow)',
          }}
          className="backtest-config-collapse-row"
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--bg-card-hover)';
            e.currentTarget.style.borderColor = 'var(--border-accent)';
            e.currentTarget.style.boxShadow = '0 4px 16px var(--accent-glow)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--bg-card)';
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.boxShadow = 'var(--shadow)';
          }}
        >
          <div className="backtest-config-collapse-title">
            <div style={{
              width: 24, height: 24, borderRadius: 6,
              background: configCollapsed ? 'var(--accent-dim)' : 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.2s ease',
            }}>
              <Sliders size={12} color={configCollapsed ? 'var(--accent)' : 'var(--bg-primary)'} />
            </div>
            <div>
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>
                Backtest Configuration Parameters
              </span>
              {configCollapsed && (
                <span className="backtest-config-collapse-hint" style={{ fontSize: 9.5, marginLeft: 8, color: 'var(--text-muted)' }}>
                  (Click to expand)
                </span>
              )}
            </div>
          </div>

          {configCollapsed && (
            <div className="backtest-config-summary-strip">
              {configSummary.map((item) => (
                <SummaryChip key={item.label} label={item.label} value={item.value} accent={item.accent} />
              ))}
            </div>
          )}

          <div className="backtest-config-collapse-action">
            <span style={{
              fontSize: 9,
              fontWeight: 800,
              padding: '3px 8px',
              borderRadius: 5,
              background: configCollapsed ? 'var(--bg-secondary)' : 'rgba(16,185,129,0.08)',
              color: configCollapsed ? 'var(--text-secondary)' : 'var(--profit)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              border: `1px solid ${configCollapsed ? 'var(--border-color)' : 'rgba(16,185,129,0.2)'}`,
            }}>
              {configCollapsed ? 'Collapsed' : 'Active / Edit'}
            </span>
            {configCollapsed ? (
              <ChevronDown size={14} color="var(--text-muted)" />
            ) : (
              <ChevronUp size={14} color="var(--accent)" />
            )}
          </div>
        </button>
      )}

      {/* ── Collapsible Config Panel ── */}
      <div style={{
        maxHeight: configCollapsed ? '0px' : '3000px',
        opacity: configCollapsed ? 0 : 1,
        transform: configCollapsed ? 'translateY(-10px)' : 'translateY(0)',
        overflow: 'hidden',
        transition: 'max-height 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.35s ease, transform 0.4s ease, margin 0.4s ease',
        marginBottom: configCollapsed ? 0 : 20,
        pointerEvents: configCollapsed ? 'none' : 'auto',
      }}>
        <BacktestConfig
          key={configKey}
          lane="futures"
          direction="both"
          onRun={handleRun}
          onRunMulti={handleRunMulti}
          loading={isRunning}
          onResetAll={() => reset('futures')}
        />
      </div>

      {/* ── Combined Portfolio Summary (Top Positioned) ── */}
      {isMulti && combined && resultsList.length > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, var(--bg-card), rgba(99,102,241,0.08))',
          border: '2px dashed var(--accent)',
          borderRadius: 16,
          padding: '16px 22px',
          boxShadow: '0 8px 30px rgba(99,102,241,0.12)',
          cursor: 'pointer',
          transition: 'all 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
          animation: 'fadeSlideIn 0.4s ease',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          position: 'relative',
          overflow: 'hidden',
          marginBottom: 16,
        }}
        onClick={() => {
          loadFullResults('futures');
          const configAccountSize = state.config?.account_size !== undefined && Number(state.config.account_size) > 0
            ? Number(state.config.account_size) 
            : 1000;
          const configAllocatedSize = state.config?.allocated_size !== undefined && state.config?.allocated_size !== null && state.config?.allocated_size !== ''
            ? Number(state.config.allocated_size)
            : configAccountSize;
          const configRiskPct = state.config?.risk_pct !== undefined
            ? Number(state.config.risk_pct)
            : 1.0;
          const configAllocationMode = (state.config?.allocation_mode as string) || 'per_coin';

          const initialTotalCap = configAllocationMode === 'per_coin' 
            ? configAccountSize * filteredResultsList.length 
            : configAccountSize;
          const initialAllowedCap = configAllocationMode === 'per_coin'
            ? configAllocatedSize * filteredResultsList.length
            : configAllocatedSize;

          setActiveDetailResult({
            ...activeCombined,
            symbol: 'Combined Portfolio Summary',
            isPortfolioCombined: true,
            totalCompletedCoins: filteredResultsList.length,
            totalCoinsCount: totalCount,
            coins: filteredResultsList.map(item => ({ symbol: item.symbol, ...(item.result || {}) })),
            trades: (activeCombined as any)?.trades || filteredResultsList.flatMap(item => item.result?.trades || []),
            daily_breakdown: (activeCombined as any)?.daily_breakdown || [],
            allocation_mode: configAllocationMode,
            account_size: (activeCombined as any)?.account_size ?? initialTotalCap,
            allocated_size: configAllocatedSize,
            risk_pct: configRiskPct,
            total_account_capital: (activeCombined as any)?.total_account_capital ?? initialTotalCap,
            allowed_trading_capital: (activeCombined as any)?.allowed_trading_capital ?? initialAllowedCap,
            reserve_capital: (activeCombined as any)?.reserve_capital ?? (initialTotalCap - initialAllowedCap),
            risk_amount_per_trade: (activeCombined as any)?.risk_amount_per_trade ?? (configAllocatedSize * (configRiskPct / 100)),
            roi_on_allowed_capital: (activeCombined as any)?.roi_on_allowed_capital ?? (initialAllowedCap > 0 ? (netPnl / initialAllowedCap) * 100 : 0),
            roi_on_total_capital: (activeCombined as any)?.roi_on_total_capital ?? (initialTotalCap > 0 ? (netPnl / initialTotalCap) * 100 : 0),
            config: state.config,
          });
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.borderColor = 'var(--border-accent)';
          e.currentTarget.style.boxShadow = '0 12px 35px rgba(99,102,241,0.18)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'none';
          e.currentTarget.style.borderColor = 'var(--accent)';
          e.currentTarget.style.boxShadow = '0 8px 30px rgba(99,102,241,0.12)';
        }}
        >
          {/* Glowing radial gradient decoration */}
          <div style={{
            position: 'absolute', top: '-50%', right: '-10%', width: '150px', height: '150px',
            background: 'radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)',
            pointerEvents: 'none', zIndex: 0
          }} />

          {/* Top Info Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8,
                background: 'var(--accent-dim)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Briefcase size={14} color="var(--accent)" />
              </div>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 900, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  💼 COMBINED PORTFOLIO SUMMARY
                  {isRunning && <span style={{ fontSize: 9, color: 'var(--accent)', fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'rgba(99,102,241,0.12)', animation: 'pulse 1.5s infinite' }}>LIVE</span>}
                </h4>
                <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                  Aggregated statistics for {filteredResultsList.length} of {totalCount} coins in this backtest run
                </p>
              </div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{
                fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 4,
                background: 'var(--accent-dim)', color: 'var(--accent)',
                border: '1.5px solid var(--border-accent)',
                textTransform: 'uppercase', letterSpacing: '0.04em',
              }}>
                Portfolio Mode
              </span>
              <span style={{ color: 'var(--accent)', fontSize: 11, fontWeight: 'bold' }}>
                ➔ Click to View Details
              </span>
            </div>
          </div>

          {/* Mini Stats Row */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
            gap: 10,
            zIndex: 1,
          }}>
            <div style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Net P&L (Combined)</span>
              <div style={{ fontSize: 16, fontWeight: 900, color: pnlColor(netPnl), fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                {netPnl >= 0 ? '+' : ''}{netPnl.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
              </div>
            </div>
            <div style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Avg Win Rate</span>
              <div style={{ fontSize: 16, fontWeight: 900, color: winRate >= 50 ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                {winRate.toFixed(1)}%
              </div>
            </div>
            <div style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Trades</span>
              <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                {totalTrades}
              </div>
            </div>
            <div style={{ padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Profit Factor</span>
              <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--accent)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
                {pFactor.toFixed(2)}x
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Advanced Portfolio Filters Panel ── */}
      {isMulti && resultsList.length > 0 && showFilters && (
        <div style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 14,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          marginBottom: 16,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={14} color="var(--accent)" /> Advanced Portfolio Optimizer & Filters
            </span>
            {(filterMinWinRate > 0 || filterMaxDrawdown < 100 || filterMinStreak > 0 || filterMinProfitFactor > 0 || filterMinTrades > 0 || filterMinProfit !== '' || filterSearch !== '') && (
              <button
                type="button"
                onClick={() => {
                  setFilterMinWinRate(0);
                  setFilterMaxDrawdown(100);
                  setFilterMinStreak(0);
                  setFilterMinProfitFactor(0);
                  setFilterMinTrades(0);
                  setFilterMinProfit('');
                  setFilterSearch('');
                }}
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: 'var(--loss)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  borderRadius: 6,
                  padding: '4px 10px',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
              >
                Reset Filters
              </button>
            )}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 16,
          }}>
            {/* Slider 1: Min Win Rate */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700 }}>
                <span style={{ color: 'var(--text-muted)' }}>MIN WIN RATE</span>
                <span style={{ color: 'var(--profit)' }}>{filterMinWinRate}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={filterMinWinRate}
                onChange={(e) => setFilterMinWinRate(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
            </div>

            {/* Slider 2: Max Drawdown */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 700 }}>
                <span style={{ color: 'var(--text-muted)' }}>MAX DRAWDOWN</span>
                <span style={{ color: 'var(--loss)' }}>{filterMaxDrawdown}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={filterMaxDrawdown}
                onChange={(e) => setFilterMaxDrawdown(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
            </div>

            {/* Input 1: Min Consecutive Streak */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>MIN CONSECUTIVE PROFITABLE MONTHS</span>
              <input
                type="number"
                min="0"
                placeholder="e.g. 10"
                value={filterMinStreak || ''}
                onChange={(e) => setFilterMinStreak(Math.max(0, Number(e.target.value)))}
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
                value={filterMinProfitFactor || ''}
                onChange={(e) => setFilterMinProfitFactor(Math.max(0, Number(e.target.value)))}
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
                value={filterMinTrades || ''}
                onChange={(e) => setFilterMinTrades(Math.max(0, Number(e.target.value)))}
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
                value={filterMinProfit}
                onChange={(e) => {
                  const val = e.target.value;
                  setFilterMinProfit(val === '' ? '' : Number(val));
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

      {/* ── Per-coin results ── */}
      {isMulti && resultsList.length > 0 && (
        <>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: 8,
            marginBottom: 10,
            flexWrap: 'wrap',
            gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {/* Select All Checkbox */}
              <button
                type="button"
                onClick={handleSelectAllToggle}
                style={{
                  background: allSelected ? 'var(--accent-dim)' : 'var(--bg-input)',
                  border: '1px solid ' + (allSelected ? 'var(--border-accent)' : 'var(--border-color)'),
                  color: allSelected ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 10,
                  fontWeight: 800,
                  padding: '5px 12px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  transition: 'all 0.2s ease',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {allSelected ? '✓ Deselect All' : 'Select All'}
              </button>
              <span style={{ color: 'var(--border-color)' }}>|</span>
              <div style={{
                fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
                textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                Per-Coin Results ({filteredResultsList.length} shown / {displayCompleted} completed / {totalCount} total)
              </div>
            </div>

            {/* Center Search Input */}
            <div style={{ position: 'relative', width: 480, maxWidth: '100%', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search symbol or rank..."
                className="input"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                style={{
                  padding: '8px 32px 8px 36px',
                  fontSize: 12,
                }}
              />
              {filterSearch && (
                <button
                  type="button"
                  onClick={() => setFilterSearch('')}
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

          {sortedResultsList.map((p, idx) => {
            const r = p.result as Record<string, unknown>;
            const pnl      = (r.net_pnl_usd as number) ?? 0;
            const wr       = (r.win_rate as number) ?? 0;
            const trades   = (r.total_trades as number) ?? 0;
            const wins     = (r.winning_trades as number) ?? 0;
            const losses   = (r.losing_trades as number) ?? 0;
            const pf       = (r.profit_factor as number) ?? 0;
            const roi      = (r.account_size as number) > 0
              ? ((pnl / (r.account_size as number)) * 100).toFixed(1)
              : '0.0';
            const isPos = pnl >= 0;
            const streak = computeBacktestStreak(r);
            const profitableMonthsCount = computeProfitableMonthsCount(r);
            const totalMonths = computeTotalMonths(r);
            return (
              <CoinResultRow
                key={p.symbol}
                idx={(cmcRanks[p.symbol] !== undefined && cmcRanks[p.symbol] !== 9999) ? cmcRanks[p.symbol] - 1 : (symbolsList.indexOf(p.symbol) !== -1 ? symbolsList.indexOf(p.symbol) : idx)}
                symbol={p.symbol}
                pnl={pnl}
                wr={wr}
                trades={trades}
                wins={wins}
                losses={losses}
                pf={pf}
                roi={roi}
                isPos={isPos}
                timeframe={r.timeframe as string}
                direction={r.direction as string}
                streak={streak}
                profitableMonthsCount={profitableMonthsCount}
                totalMonths={totalMonths}
                onViewDetail={() => setActiveDetailResult({ ...r, symbol: p.symbol, direction: r.direction as string })}
                isSelected={selectedSymbols.includes(p.symbol)}
                onToggleSelect={() => handleToggleSelect(p.symbol)}
              />
            );
          })}
        </>
      )}

      {/* ── Single coin result ── */}
      {!isMulti && resultsList.length > 0 && !isRunning && (
        <BacktestResults key={resultsList[0].symbol} results={resultsList[0].result} />
      )}

      {/* ── Footer note (only after mount) ── */}
      {mounted && hasResults && !isRunning && (
        <div style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', paddingBottom: 8 }}>
          ✓ Backtest keeps running when you switch to Spot or Dashboard — click &quot;Reset Results&quot; to clear.
        </div>
      )}
        </>
      )}

      {/* ── Backtest History Tab Content ── */}
      {activeTab === 'history' && (
        <BacktestHistory
          marketType="futures"
          onLoadSettings={(config, symbols) => {
            setSelectedSymbols(symbols);
            setActiveTab('backtest');
            setConfigKey(prev => prev + 1);
          }}
          onViewReport={(run) => {
            setActiveDetailResult(run);
          }}
        />
      )}
      {/* ── Detail Modal Overlay ── */}
      {activeDetailResult && mounted && createPortal(
        <div 
          onClick={() => setActiveDetailResult(null)}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(7, 11, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            animation: 'fade-in 0.2s ease',
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 16,
              width: '100%',
              maxWidth: 1350,
              height: 'calc(100% - 32px)',
              maxHeight: 'calc(100% - 32px)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.65)',
              overflow: 'hidden',
              animation: 'scale-up 0.22s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: activeDetailResult.isPortfolioCombined 
                ? 'linear-gradient(95deg, rgba(99,102,241,0.08) 0%, rgba(245,158,11,0.04) 100%), var(--bg-secondary)' 
                : 'var(--bg-secondary)',
            }}>
              {activeDetailResult.isPortfolioCombined ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 9, fontWeight: 900, padding: '3px 8px', borderRadius: 6,
                    background: 'linear-gradient(90deg, #6366F1 0%, #F59E0B 100%)',
                    color: '#fff',
                    boxShadow: '0 0 12px rgba(99,102,241,0.3)',
                    textTransform: 'uppercase', letterSpacing: '0.06em',
                    display: 'inline-flex', alignItems: 'center', gap: 4
                  }}>
                    <Sparkles size={9} /> Combined Portfolio
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 900, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    💼 Multi-Coin {(activeDetailResult?.config?.exchange || 'BINANCE').toUpperCase()} Aggregate Performance Report
                  </span>
                  <span style={{
                    fontSize: 10, padding: '2px 7px', borderRadius: 4, fontWeight: 700,
                    background: 'var(--accent-dim)', color: 'var(--accent)',
                    border: '1.5px solid var(--border-accent)',
                  }}>
                    {activeDetailResult.totalCompletedCoins} Coins Aggregated
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{
                    fontSize: 10, fontWeight: 800, color: 'var(--text-muted)',
                    background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
                    borderRadius: 6, padding: '2px 7px'
                  }}>Detail Results</span>
                  <span style={{ fontSize: 16, fontWeight: 900, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                    {activeDetailResult.symbol}
                  </span>
                  <span style={{
                    fontSize: 10, padding: '2px 6px', borderRadius: 4, fontWeight: 700,
                    background: 'var(--bg-primary)', color: 'var(--text-muted)',
                    border: '1px solid var(--border-color)',
                  }}>
                    {activeDetailResult.timeframe}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveDetailResult(null)}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  borderRadius: '50%',
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 12,
                  transition: 'all 0.2s',
                }}
              >
                ✕
              </button>
            </div>
            {/* Modal Body */}
            <div style={{
              padding: '24px',
              overflowY: 'auto',
              flex: 1,
              background: 'var(--bg-primary)',
            }}>
              <BacktestResults
                results={activeDetailResult}
                longOnly={activeDetailResult.direction === 'long' || activeDetailResult.direction === 'Spot Long'}
                fromHistory={true}
                onCloseReport={() => setActiveDetailResult(null)}
                initialMinWinRate={filterMinWinRate}
                initialMaxDrawdown={filterMaxDrawdown}
                initialMinStreak={filterMinStreak}
                initialMinPF={filterMinProfitFactor}
                initialMinTrades={filterMinTrades}
                initialMinProfit={filterMinProfit}
                initialSearch={filterSearch}
              />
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
      {/* ── Floating Action Bar for Bulk Deployment ── */}
      {mounted && selectedVisibleSymbols.length > 0 && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'var(--glass)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1.5px solid var(--border-accent)',
          borderRadius: 16,
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px var(--accent-glow)',
          zIndex: 10000,
        }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-bright)' }}>
            Selected <strong style={{ color: 'var(--accent)' }}>{selectedVisibleSymbols.length}</strong> coin(s)
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowDeployModal(true)}
            style={{ fontWeight: 800 }}
          >
            🚀 Deploy Bot for Selected Coins
          </button>
          <button
            type="button"
            onClick={handleReRunBacktestOnSelected}
            style={{
              fontWeight: 800,
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              color: '#ffffff',
              border: '1.5px solid rgba(99, 102, 241, 0.5)',
              padding: '8px 16px',
              borderRadius: 8,
              cursor: 'pointer',
              boxShadow: '0 0 15px rgba(99, 102, 241, 0.45)',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 0 25px rgba(99, 102, 241, 0.7)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 0 15px rgba(99, 102, 241, 0.45)';
              e.currentTarget.style.transform = 'none';
            }}
          >
            <Sliders size={13} /> Customize Selected
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelectedSymbols([])}
          >
            Clear Selection
          </button>
        </div>
      )}

      {/* ── Bot Deployment Wizard Embed ── */}
      <BotDeploymentFactory
        onlyForm={true}
        initialCoins={selectedVisibleSymbols}
        initialMarketType="futures"
        visibleForm={showDeployModal}
        onCloseForm={() => setShowDeployModal(false)}
        onRefresh={() => {}}
        onDeploySuccess={() => {
          setSelectedSymbols([]);
          setShowDeployModal(false);
        }}
        initialConfig={state.config}
      />
    </div>
  );
}
