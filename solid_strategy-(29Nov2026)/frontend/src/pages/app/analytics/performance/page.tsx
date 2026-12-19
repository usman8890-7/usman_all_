
import { useState, useMemo, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import InteractiveChart from '@/pages/app/analytics/performance/components/InteractiveChart';
import { useLiveSignals } from '@/hooks/useLiveSignals';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';

// ── Bulletproof PnL Parser (Handles numbers, "+$12.30", "-4.5%", strings safely) ──
function parsePnl(t: any): number {
  if (typeof t.realizedPnlNum === 'number' && !isNaN(t.realizedPnlNum)) return t.realizedPnlNum;
  if (typeof t.pnlNum === 'number' && !isNaN(t.pnlNum)) return t.pnlNum;
  const raw = String(t.realizedPnl || t.pnl || '0');
  const clean = parseFloat(raw.replace(/[^0-9.-]/g, ''));
  if (isNaN(clean)) return 0;
  return raw.trim().startsWith('-') ? -Math.abs(clean) : clean;
}

// ── Bulletproof Timestamp Parser ───────────────────────────────────────────────
function parseTimestamp(t: any): number {
  if (typeof t.closedTimestamp === 'number' && t.closedTimestamp > 0) return t.closedTimestamp;
  if (typeof t.timestamp === 'number' && t.timestamp > 0) return t.timestamp;
  if (t.createdAt) {
    const ms = new Date(t.createdAt).getTime();
    if (!isNaN(ms) && ms > 0) return ms;
  }
  if (typeof t.id === 'number' && t.id > 1700000000000) return t.id;
  return Date.now();
}

export default function PerformancePage() {
  const [activePeriod, setActivePeriod] = useState('All');
  const [chartTab, setChartTab] = useState<'equity' | 'drawdown' | 'pnl'>('equity');
  const [performanceSource, setPerformanceSource] = useState<'engine' | 'account'>('engine');

  const { mode } = useTradingMode();
  const { journal, fetchOrders } = useTradingEngine(mode);
  const { auditLedger } = useLiveSignals();

  // ── Auto-Sync Live Heartbeat (every 15s) & Real-time Event Subscription ──────
  useEffect(() => {
    // Background pulse polling (every 15s) without triggering mount-time duplicate fetches
    const pollInterval = setInterval(() => {
      fetchOrders();
    }, 15000);

    // Instant event listeners for real-time cross-page synchronization
    const onPlatformUpdate = () => {
      fetchOrders();
    };

    window.addEventListener('exchange_connections_updated', onPlatformUpdate);
    window.addEventListener('active_gateway_changed', onPlatformUpdate);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('exchange_connections_updated', onPlatformUpdate);
      window.removeEventListener('active_gateway_changed', onPlatformUpdate);
    };
  }, [fetchOrders, mode]);

  // ── Source Selection (Engine Master Audit vs My Account Executed Trades) ───
  const sourceTrades = useMemo(() => {
    if (performanceSource === 'account') {
      return (journal || []).map((j) => {
        const pnl = parsePnl(j);
        const ts = parseTimestamp(j);
        return {
          pair: j.pair || 'BTC/USDT',
          symbol: (j.pair || 'BTC/USDT').split('/')[0],
          category: j.strategy || 'Spot Execution',
          timeframe: '1H',
          isProfit: pnl > 0,
          realizedPnlNum: pnl,
          realizedPnl: j.pnl || (pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`),
          timestamp: ts,
          closedTimestamp: ts,
          signalType: j.strategy || 'Spot Execution',
          isOpenExecution: pnl === 0,
        };
      });
    }
    return auditLedger || [];
  }, [performanceSource, journal, auditLedger]);

  // ── Period filter ──────────────────────────────────────────────────────────
  const filteredTrades = useMemo(() => {
    if (!sourceTrades || sourceTrades.length === 0) return [];
    const now = Date.now();
    const MS: Record<string, number> = {
      '1W': 7 * 86400000,
      '1M': 30 * 86400000,
      '3M': 90 * 86400000,
      '6M': 180 * 86400000,
      '1Y': 365 * 86400000,
      'All': Infinity,
    };
    const cutoff = MS[activePeriod] ?? Infinity;
    return sourceTrades.filter((t) => {
      const ts = parseTimestamp(t);
      return cutoff === Infinity || now - ts <= cutoff;
    });
  }, [sourceTrades, activePeriod]);

  // ── Core KPI Calculations from real trade data ─────────────────────────────
  const kpis = useMemo(() => {
    const total = filteredTrades.length;
    if (total === 0) {
      return {
        totalTrades: 0, wins: 0, losses: 0, winRate: 0,
        grossProfit: 0, grossLoss: 0, profitFactor: 0,
        netAlpha: 0, avgWin: 0, avgLoss: 0, avgTrade: 0,
        avgDuration: 0, maxWin: 0, maxLoss: 0,
        maxDrawdown: 0, sharpe: 0, sortino: 0,
      };
    }

    let gp = 0, gl = 0, net = 0;
    let winSum = 0, lossSum = 0, winCount = 0, lossCount = 0;
    let maxWin = 0, maxLoss = 0;
    let totalDuration = 0;
    const pnls: number[] = [];

    for (const t of filteredTrades) {
      const pnl = parsePnl(t);
      pnls.push(pnl);
      net += pnl;
      if (pnl > 0) {
        gp += Math.abs(pnl); winSum += Math.abs(pnl); winCount++;
        if (Math.abs(pnl) > maxWin) maxWin = Math.abs(pnl);
      } else if (pnl < 0) {
        gl += Math.abs(pnl); lossSum += Math.abs(pnl); lossCount++;
        if (Math.abs(pnl) > maxLoss) maxLoss = Math.abs(pnl);
      }
      const entry = (t as any).timestamp || parseTimestamp(t);
      const exit = (t as any).closedTimestamp || entry;
      totalDuration += Math.max(0, (exit - entry) / 3600000);
    }

    const closedWithPnl = winCount + lossCount;
    // Win rate strictly calculated on completed round-trips with realized PnL
    const winRate = closedWithPnl > 0 ? (winCount / closedWithPnl) * 100 : 0;
    const profitFactor = gl > 0 ? gp / gl : (gp > 0 ? 9.99 : (closedWithPnl === 0 ? 0.0 : 1.0));
    const avgWin = winCount > 0 ? winSum / winCount : 0;
    const avgLoss = lossCount > 0 ? lossSum / lossCount : 0;
    const avgTrade = performanceSource === 'account'
      ? (closedWithPnl > 0 ? net / closedWithPnl : 0)
      : (total > 0 ? net / total : 0);
    const avgDuration = total > 0 ? totalDuration / total : 0;

    // Max Drawdown from cumulative yield curve (High-Water Mark Pullback)
    const sorted = [...filteredTrades].sort(
      (a, b) => parseTimestamp(a) - parseTimestamp(b)
    );
    let cumEq = 0, peakEq = 0, maxDd = 0;
    for (const tr of sorted) {
      const p = parsePnl(tr);
      cumEq += p;
      if (cumEq > peakEq) peakEq = cumEq;
      const dd = peakEq - cumEq;
      if (dd > maxDd) maxDd = dd;
    }

    // Sharpe Ratio (annualised, guarded against 0 division)
    const mean = total > 0 ? pnls.reduce((a, b) => a + b, 0) / total : 0;
    const variance = total > 0 ? pnls.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / total : 0;
    const stdDev = Math.sqrt(variance) || 1;
    const sharpe = total > 1 && closedWithPnl > 0 && stdDev > 0.0001 ? (mean / stdDev) * Math.sqrt(Math.min(252, total)) : 0;

    // Sortino (guarded against 0 division)
    const downside = pnls.filter((p) => p < 0);
    const downsideVar = downside.length > 0
      ? downside.reduce((a, b) => a + Math.pow(b, 2), 0) / downside.length
      : 1;
    const sortino = total > 1 && closedWithPnl > 0 && downsideVar > 0.0001 ? (mean / Math.sqrt(downsideVar)) * Math.sqrt(Math.min(252, total)) : 0;

    return {
      totalTrades: total, wins: winCount, losses: lossCount,
      winRate, grossProfit: gp, grossLoss: gl, profitFactor,
      netAlpha: net, avgWin, avgLoss, avgTrade, avgDuration,
      maxWin, maxLoss, maxDrawdown: maxDd, sharpe, sortino,
    };
  }, [filteredTrades]);

  // ── Monthly breakdown across full 23-month timeline (Jan 2025 – Nov 2026) ────
  const monthlyData = useMemo(() => {
    const map: Record<string, { roi: number; trades: number; label: string }> = {};
    const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    for (const t of filteredTrades) {
      const ts = parseTimestamp(t);
      if (!ts) continue;
      const d = new Date(ts);
      const yr = d.getUTCFullYear();
      const mIdx = d.getUTCMonth();
      const key = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
      const label = `${MONTHS[mIdx]} '${String(yr).slice(2)}`;

      if (!map[key]) {
        map[key] = { roi: 0, trades: 0, label };
      }
      const pnl = parsePnl(t);
      map[key].roi += pnl;
      map[key].trades += 1;
    }

    return Object.keys(map)
      .sort()
      .map((k) => ({
        month: map[k].label,
        roi: parseFloat(map[k].roi.toFixed(1)),
        trades: map[k].trades,
      }));
  }, [filteredTrades]);

  const maxRoi = monthlyData.length > 0 ? Math.max(...monthlyData.map((d) => Math.abs(d.roi))) : 1;

  // ── Clean Linear Cumulative Yield (%), Drawdown Curve & Trade Realized P&L ──
  const { equityData, drawdownData, tradePnlData } = useMemo(() => {
    const baseTrades = performanceSource === 'account'
      ? filteredTrades.filter((t) => parsePnl(t) !== 0)
      : filteredTrades;
    const sorted = [...baseTrades].sort(
      (a, b) => parseTimestamp(a) - parseTimestamp(b)
    );
    let cumYield = 0;
    let peakYield = 0;
    const eq: { date: string; value: number }[] = [];
    const dd: { date: string; value: number; pnl: number }[] = [];
    const pnlList: { date: string; value: number; pnl: number; symbol?: string }[] = [];

    // Check time span to show time if trades are clustered within 48h (prevents repeated date label clutter)
    const firstTs = sorted.length > 0 ? parseTimestamp(sorted[0]) : 0;
    const lastTs = sorted.length > 0 ? parseTimestamp(sorted[sorted.length - 1]) : 0;
    const isClustered = lastTs - firstTs <= 48 * 3600000;

    const PERF_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    if (performanceSource === 'account' && sorted.length > 0 && sorted.length <= 6) {
      const originDate = new Date(firstTs - 3600000);
      const originStr = `${PERF_MONTHS[originDate.getMonth()]} ${originDate.getDate()} '${String(originDate.getFullYear()).slice(2)}`;
      eq.push({ date: originStr, value: 0 });
      dd.push({ date: originStr, value: 0, pnl: 0 });
    }

    for (const t of sorted) {
      const ts = parseTimestamp(t);
      const pnl = parsePnl(t);
      cumYield += pnl;
      if (cumYield > peakYield) peakYield = cumYield;
      const drawPct = -(peakYield - cumYield);
      const dObj = new Date(ts);
      const monDay = `${PERF_MONTHS[dObj.getMonth()]} ${dObj.getDate()}`;
      const yrShort = String(dObj.getFullYear()).slice(2);
      const dateOnly = `${monDay} '${yrShort}`;
      const hh = String(dObj.getHours()).padStart(2, '0');
      const mm = String(dObj.getMinutes()).padStart(2, '0');
      const date = isClustered && sorted.length > 1
        ? `${dateOnly} ${hh}:${mm}`
        : dateOnly;

      eq.push({ date, value: +cumYield.toFixed(2) });
      dd.push({ date, value: +drawPct.toFixed(2), pnl: +drawPct.toFixed(2) });
      pnlList.push({
        date,
        value: +pnl.toFixed(2),
        pnl: +pnl.toFixed(2),
        symbol: (t as any).symbol || (t as any).pair || 'Trade',
      });
    }
    if (eq.length === 0) {
      const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      eq.push({ date: today, value: 0 });
      dd.push({ date: today, value: 0, pnl: 0 });
      pnlList.push({ date: today, value: 0, pnl: 0 });
    }
    return { equityData: eq, drawdownData: dd, tradePnlData: pnlList };
  }, [filteredTrades, performanceSource]);

  // ── Unit-Aware Formatter (% for Strategy Engine, $ for My Account) ─────────
  const isAccount = performanceSource === 'account';
  const formatUnitVal = (val: number, decimals = 1, showPlus = true) => {
    const absStr = Math.abs(val).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const sign = val < 0 ? '-' : showPlus && val > 0 ? '+' : showPlus && val === 0 ? '+' : '';
    return isAccount ? `${sign}$${absStr}` : `${sign}${absStr}%`;
  };

  // ── Dynamic metrics array ──────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const total = kpis.totalTrades;
    const closedCount = kpis.wins + kpis.losses;
    const netStr = formatUnitVal(kpis.netAlpha, isAccount ? 2 : 1, true);
    const now = new Date();
    const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const curMon = MONTHS[now.getUTCMonth()];
    const curYear = now.getUTCFullYear();
    const curMonTrades = filteredTrades.filter((t) => {
      const ts = parseTimestamp(t);
      if (!ts) return false;
      const d = new Date(ts);
      return d.getUTCFullYear() === curYear && d.getUTCMonth() === now.getUTCMonth();
    });
    const curMonWins = curMonTrades.filter((t) => parsePnl(t) > 0).length;
    const curMonLosses = curMonTrades.filter((t) => parsePnl(t) < 0).length;
    const curMonClosed = curMonWins + curMonLosses;
    const curMonAlpha = curMonTrades.reduce((s, t) => s + parsePnl(t), 0);

    const grossProfitStr = isAccount
      ? `$${kpis.grossProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `${Math.round(kpis.grossProfit).toLocaleString()}%`;
    const grossLossStr = isAccount
      ? `$${kpis.grossLoss.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : `${Math.round(kpis.grossLoss).toLocaleString()}%`;

    return [
      {
        label: performanceSource === 'engine' ? 'Total Signals' : 'Total Executions',
        value: total.toLocaleString(),
        sub: performanceSource === 'engine'
          ? `${activePeriod === 'All' ? '2025–Today' : activePeriod} Period`
          : (closedCount > 0 ? `${closedCount} Closed / ${total - closedCount} Open` : `${total} Active Spot Fills`),
        color: 'text-accent-400',
        icon: 'ri-pulse-line',
      },
      {
        label: 'Win Rate',
        value: `${kpis.winRate.toFixed(2)}%`,
        sub: performanceSource === 'engine'
          ? `${kpis.wins.toLocaleString()} Wins / ${kpis.losses.toLocaleString()} Losses`
          : (closedCount > 0 ? `${kpis.wins} Wins / ${kpis.losses} Losses` : '0 Closed Trades Realized'),
        color: 'text-foreground-50',
        icon: 'ri-award-line',
      },
      {
        label: 'Profit Factor',
        value: `${kpis.profitFactor.toFixed(2)}x`,
        sub: closedCount > 0 ? `Gross: +${grossProfitStr} / -${grossLossStr}` : 'No Realized Losses',
        color: 'text-foreground-50',
        icon: 'ri-scales-3-line',
      },
      {
        label: isAccount ? 'Realized Net P&L' : 'Net Alpha',
        value: netStr,
        sub: performanceSource === 'engine' ? 'Cumulative Signal Yield' : 'Closed Account P&L',
        color: kpis.netAlpha > 0 ? 'text-accent-400' : kpis.netAlpha < 0 ? 'text-danger-400' : 'text-foreground-400',
        icon: 'ri-funds-line',
      },
      {
        label: 'Max Drawdown',
        value: kpis.maxDrawdown > 0 ? `-${formatUnitVal(kpis.maxDrawdown, isAccount ? 2 : 1, false)}` : (isAccount ? '$0.00' : '0.0%'),
        sub: isAccount ? 'Peak-to-Trough Pullback' : '12h Circuit Breaker Protected',
        color: 'text-danger-400',
        icon: 'ri-arrow-down-circle-line',
      },
      {
        label: 'Sharpe Ratio',
        value: kpis.sharpe.toFixed(2),
        sub: 'Risk-Adjusted Return',
        color: 'text-foreground-50',
        icon: 'ri-bar-chart-grouped-line',
      },
      {
        label: 'Sortino Ratio',
        value: kpis.sortino.toFixed(2),
        sub: 'Downside Deviation Alpha',
        color: 'text-foreground-50',
        icon: 'ri-shield-star-line',
      },
      {
        label: `${curMon} ${curYear} MTD`,
        value: formatUnitVal(curMonAlpha, isAccount ? 2 : 1, true),
        sub: curMonClosed > 0
          ? `${curMonClosed} Closed (${((curMonWins / curMonClosed) * 100).toFixed(1)}% WR)`
          : `${curMonTrades.length} Active Spot Fills`,
        color: curMonAlpha > 0 ? 'text-accent-400' : curMonAlpha < 0 ? 'text-danger-400' : 'text-foreground-400',
        icon: 'ri-calendar-check-line',
      },
      {
        label: performanceSource === 'engine' ? 'Monitored Universe' : 'Trading Scope',
        value: performanceSource === 'engine' ? '274 Coins' : `${mode.toUpperCase()} Mode`,
        sub: performanceSource === 'engine' ? 'Pure Clean Halal Spot' : 'Active Account Vault',
        color: 'text-foreground-50',
        icon: 'ri-radar-line',
      },
      {
        label: 'Avg Trade Duration',
        value: `${kpis.avgDuration.toFixed(1)}h`,
        sub: `${(kpis.avgDuration / 24).toFixed(2)} Days Average Hold`,
        color: 'text-foreground-50',
        icon: 'ri-time-line',
      },
      {
        label: isAccount ? 'Avg Closed P&L' : 'Avg Trade Yield',
        value: formatUnitVal(kpis.avgTrade, 2, true),
        sub: isAccount ? 'Per execution average' : 'Per trade average yield',
        color: kpis.avgTrade > 0 ? 'text-accent-400' : kpis.avgTrade < 0 ? 'text-danger-400' : 'text-foreground-400',
        icon: 'ri-equalizer-line',
      },
      {
        label: 'Best Trade',
        value: formatUnitVal(kpis.maxWin, 2, true),
        sub: isAccount ? 'Single trade peak profit' : 'Single trade peak yield',
        color: kpis.maxWin > 0 ? 'text-accent-400' : 'text-foreground-400',
        icon: 'ri-trophy-line',
      },
    ];
  }, [kpis, filteredTrades, activePeriod, performanceSource, mode, isAccount]);

  // ── Performance by Category (Original 6 Official Coin Categories) ──────────
  const categories = useMemo(() => {
    const total = kpis.totalTrades;
    const pf = kpis.profitFactor;
    const net = kpis.netAlpha;
    const dd = kpis.maxDrawdown;
    const wr = kpis.winRate;

    const byCat: Record<string, { trades: number; wins: number; losses: number; gp: number; gl: number; net: number; pnls: number[]; items: { ts: number; pnl: number }[] }> = {};

    for (const t of filteredTrades) {
      const cat = (t as any).category || (t as any).strategy || 'Web3 Infrastructure';
      if (!byCat[cat]) byCat[cat] = { trades: 0, wins: 0, losses: 0, gp: 0, gl: 0, net: 0, pnls: [], items: [] };
      byCat[cat].trades++;
      const p = typeof (t as any).realizedPnlNum === 'number'
        ? (t as any).realizedPnlNum
        : parseFloat(String((t as any).realizedPnl || '0').replace(/[^0-9.-]/g, '')) || 0;
      byCat[cat].pnls.push(p);
      byCat[cat].net += p;
      const ts = (t as any).closedTimestamp || (t as any).timestamp || 0;
      byCat[cat].items.push({ ts, pnl: p });
      if (p > 0) {
        byCat[cat].wins++;
        byCat[cat].gp += Math.abs(p);
      } else if (p < 0) {
        byCat[cat].losses++;
        byCat[cat].gl += Math.abs(p);
      }
    }

    const defaultOrder = [
      'Layer 1',
      'Web3 Infrastructure',
      'AI & DePIN',
      'DeFi Bluechip',
      'Layer 2',
      'Gaming & Metaverse',
    ];

    const sortedKeys = Object.keys(byCat).sort((a, b) => {
      const idxA = defaultOrder.indexOf(a);
      const idxB = defaultOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return byCat[b].trades - byCat[a].trades;
    });

    const rows = sortedKeys.map((name) => {
      const s = byCat[name];
      const catWins = s.wins;
      const catLosses = s.losses;
      const catClosed = catWins + catLosses;
      const rowWr = catClosed > 0 ? (catWins / catClosed) * 100 : 0;
      const rowPf = s.gl > 0 ? (s.gp / s.gl).toFixed(2) : (s.gp > 0 ? '9.99' : (catClosed === 0 ? '0.00' : '1.00'));
      const mean = s.pnls.reduce((a, b) => a + b, 0) / (s.trades || 1);
      const variance = s.pnls.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (s.trades || 1);
      const stdDev = Math.sqrt(variance) || 1;
      const rowSharpe = s.trades > 1 && catClosed > 0 ? ((mean / stdDev) * Math.sqrt(Math.min(252, s.trades))).toFixed(2) : '0.00';

      // Real peak-to-trough maximum drawdown for this specific category
      const sortedCat = [...s.items].sort((a, b) => a.ts - b.ts);
      let catCum = 0, catPeak = 0, catMaxDd = 0;
      for (const item of sortedCat) {
        catCum += item.pnl;
        if (catCum > catPeak) catPeak = catCum;
        const draw = catPeak > 0 ? ((catPeak - catCum) / catPeak) * 100 : 0;
        if (draw > catMaxDd) catMaxDd = draw;
      }

      return {
        name: s.trades > 0 && catClosed === 0 && performanceSource === 'account' ? `${name} (Open Holdings)` : name,
        isTotal: false,
        trades: s.trades,
        win: catClosed > 0 ? `${rowWr.toFixed(1)}%` : '0.0%',
        pf: rowPf,
        roi: formatUnitVal(s.net, isAccount ? 2 : 1, true),
        sharpe: rowSharpe,
        dd: catMaxDd > 0 ? `-${catMaxDd.toFixed(1)}%` : '0.0%',
        pos: s.net >= 0,
      };
    });

    rows.push({
      name: `All Categories Combined (${total.toLocaleString()} ${performanceSource === 'engine' ? 'Signals' : 'Executions'})`,
      isTotal: true,
      trades: total,
      win: `${wr.toFixed(2)}%`,
      pf: pf.toFixed(2),
      roi: formatUnitVal(net, isAccount ? 2 : 1, true),
      sharpe: kpis.sharpe.toFixed(2),
      dd: dd > 0 ? `-${formatUnitVal(dd, isAccount ? 2 : 1, false)}` : (isAccount ? '$0.00' : '0.0%'),
      pos: net >= 0,
    });

    return rows;
  }, [kpis, filteredTrades, performanceSource, isAccount]);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-foreground-50 font-heading tracking-tight">Performance Analytics</h1>
            </div>
            <p className="text-sm text-foreground-500 mt-1">
              {performanceSource === 'engine'
                ? `Real-time metrics computed from ${kpis.totalTrades.toLocaleString()} verified audit signals across 274 Spot pairs.`
                : (kpis.wins + kpis.losses > 0
                    ? `Real-time metrics from ${kpis.totalTrades.toLocaleString()} account executions (${kpis.wins + kpis.losses} closed round-trips) in ${mode.toUpperCase()} mode.`
                    : `Real-time metrics from ${kpis.totalTrades.toLocaleString()} spot executions in ${mode.toUpperCase()} mode.`)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Source Switcher (Elevated White Capsule on Recessed Track) */}
            <div className="inline-flex items-center p-1 rounded-full bg-background-200/80 border border-background-300/60">
              <button
                type="button"
                onClick={() => setPerformanceSource('engine')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  performanceSource === 'engine'
                    ? 'bg-background-50 dark:bg-background-100 text-foreground-50 shadow-sm border border-background-200/80 dark:border-background-300/25'
                    : 'text-foreground-500 hover:text-foreground-200 border border-transparent'
                }`}
              >
                <i
                  className={`ri-cpu-line text-sm ${
                    performanceSource === 'engine' ? 'text-primary-500' : ''
                  }`}
                />
                <span>Strategy Engine</span>
              </button>
              <button
                type="button"
                onClick={() => setPerformanceSource('account')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  performanceSource === 'account'
                    ? 'bg-background-50 dark:bg-background-100 text-foreground-50 shadow-sm border border-background-200/80 dark:border-background-300/25'
                    : 'text-foreground-500 hover:text-foreground-200 border border-transparent'
                }`}
              >
                <i
                  className={`ri-wallet-3-line text-sm ${
                    performanceSource === 'account' ? 'text-primary-500' : ''
                  }`}
                />
                <span>My Account</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live KPI Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="glass-card p-4 rounded-2xl border border-background-200/60 hover:border-primary-500/30 hover:shadow-sm transition-all duration-200 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-foreground-500 truncate">{m.label}</p>
                <i className={`${m.icon} text-xs text-foreground-400/70 shrink-0`} />
              </div>
              <p className={`text-lg font-bold mt-1.5 font-heading tabular-nums tracking-tight ${m.color}`}>{m.value}</p>
              <p className="text-[10.5px] text-foreground-500 mt-1 truncate">{m.sub}</p>
            </div>
          ))}
        </div>

        {/* Interactive Chart */}
        <div className="glass-card p-5 rounded-2xl border border-background-200/60 shadow-sm">
          {(() => {
            const chartTabsHeader = (
              <div className="inline-flex items-center p-1 rounded-full bg-background-200/80 border border-background-300/60 flex-wrap gap-0.5">
                {[
                  { id: 'equity', label: 'Equity Curve', icon: 'ri-line-chart-line', iconColor: 'text-primary-500' },
                  { id: 'drawdown', label: 'Drawdown', icon: 'ri-arrow-down-line', iconColor: 'text-danger-500' },
                  { id: 'pnl', label: 'P&L Chart', icon: 'ri-bar-chart-line', iconColor: 'text-accent-500' },
                ].map((tab) => {
                  const isActive = chartTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartTab(tab.id as typeof chartTab)}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-background-50 dark:bg-background-100 text-foreground-50 shadow-sm border border-background-200/80 dark:border-background-300/25'
                          : 'text-foreground-500 hover:text-foreground-200 border border-transparent'
                      }`}
                    >
                      <i className={`${tab.icon} text-xs ${isActive ? tab.iconColor : ''}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            );

            const chartUnit = isAccount ? '$' : '%';

            return (
              <>
                {chartTab === 'equity' && (
                  <InteractiveChart
                    headerTabs={chartTabsHeader}
                    activePeriod={activePeriod}
                    onPeriodChange={setActivePeriod}
                    data={equityData}
                    themeColor="primary"
                    title={isAccount ? 'Account Cumulative Equity Curve' : 'Portfolio Cumulative Yield Curve'}
                    height={260}
                    unit={chartUnit}
                  />
                )}
                {chartTab === 'drawdown' && (
                  <InteractiveChart
                    headerTabs={chartTabsHeader}
                    activePeriod={activePeriod}
                    onPeriodChange={setActivePeriod}
                    data={drawdownData}
                    themeColor="danger"
                    title={isAccount ? 'Account Drawdown Depth' : 'Drawdown from Peak'}
                    height={260}
                    unit={chartUnit}
                  />
                )}
                {chartTab === 'pnl' && (
                  <InteractiveChart
                    headerTabs={chartTabsHeader}
                    activePeriod={activePeriod}
                    onPeriodChange={setActivePeriod}
                    data={tradePnlData}
                    themeColor="accent"
                    title={isAccount ? 'Trade-by-Trade Account Realized P&L' : 'Trade-by-Trade Realized P&L'}
                    height={260}
                    showPnl={true}
                    unit={chartUnit}
                  />
                )}
              </>
            );
          })()}
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Monthly ROI Bars */}
          <div className="glass-card p-5 rounded-2xl border border-background-200/60 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h3 className="text-sm font-semibold text-foreground-100 font-heading">
                {isAccount ? 'Monthly Account P&L' : 'Monthly Returns (Jan 2025 – Today)'}
              </h3>
              <span className="text-[11px] font-medium text-foreground-500">
                {monthlyData.length} Months Tracked
              </span>
            </div>
            {monthlyData.length > 0 && !monthlyData.every((d) => d.roi === 0) ? (
              <div className="overflow-x-auto pb-2">
                <div className="flex items-end gap-2 h-64 min-w-[960px] px-3 border-b border-background-200/60 pb-1">
                  {monthlyData.map((d) => (
                    <div key={d.month} className="flex-1 flex flex-col items-center justify-end h-full min-w-[38px] gap-1.5 group">
                      <span className={`text-[10px] font-bold tabular-nums whitespace-nowrap tracking-tight transition-transform group-hover:scale-110 ${d.roi >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {isAccount
                          ? `${d.roi >= 0 ? '+' : '-'}$${Math.abs(d.roi).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
                          : `${d.roi > 0 ? '+' : ''}${Math.round(d.roi).toLocaleString()}%`}
                      </span>
                      <div
                        className={`w-full max-w-[22px] rounded-t-md transition-all duration-500 origin-bottom shadow-xs group-hover:brightness-110 ${
                          d.roi >= 0 ? 'bg-accent-500' : 'bg-danger-500'
                        }`}
                        style={{
                          height: `${maxRoi > 0 ? Math.max((Math.abs(d.roi) / maxRoi) * 185, 10) : 0}px`,
                        }}
                        title={`${d.month}: ${formatUnitVal(d.roi, isAccount ? 2 : 1, true)} (${d.trades} trades)`}
                      />
                      <span className="text-[10px] text-foreground-400 font-medium whitespace-nowrap group-hover:text-foreground-200 transition-colors">{d.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 border border-dashed border-background-300/40 rounded-xl p-6 text-center">
                <div className="w-10 h-10 rounded-full bg-background-200/80 flex items-center justify-center mb-2.5">
                  <i className="ri-calendar-line text-lg text-foreground-400" />
                </div>
                <p className="text-xs font-semibold text-foreground-200">No Realized Monthly Returns Yet</p>
                <p className="text-[11px] text-foreground-500 max-w-sm mt-1">
                  Monthly P&amp;L will track here as round-trip trades or profit targets are closed in your {mode.toUpperCase()} account.
                </p>
              </div>
            )}
          </div>

          {/* Trade Distribution */}
          <div className="glass-card p-5 rounded-2xl border border-background-200/60 shadow-sm">
            <h3 className="text-sm font-semibold text-foreground-100 mb-4 font-heading">Trade Distribution</h3>
            <div className="space-y-3">
              {[
                {
                  label: 'Winning Trades',
                  count: kpis.wins,
                  pct: kpis.wins + kpis.losses > 0 ? parseFloat(kpis.winRate.toFixed(1)) : 0,
                  isWin: true,
                },
                {
                  label: 'Losing Trades',
                  count: kpis.losses,
                  pct: kpis.wins + kpis.losses > 0 ? parseFloat((100 - kpis.winRate).toFixed(1)) : 0,
                  isWin: false,
                },
              ].map((t) => (
                <div key={t.label}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-foreground-400">{t.label}</span>
                    <span className="text-foreground-200 font-semibold tabular-nums">{t.count.toLocaleString()} ({t.pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-background-300 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${t.isWin ? 'bg-accent-500' : 'bg-danger-500'}`}
                      style={{ width: `${t.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-background-200/50 grid grid-cols-2 gap-2.5 mt-4">
              {[
                { label: 'Avg Win', value: formatUnitVal(kpis.avgWin, 2, true), color: 'text-accent-400' },
                { label: 'Avg Loss', value: kpis.avgLoss > 0 ? `-${formatUnitVal(kpis.avgLoss, 2, false)}` : (isAccount ? '$0.00' : '0.00%'), color: 'text-danger-400' },
                { label: 'Best Trade', value: formatUnitVal(kpis.maxWin, 2, true), color: 'text-accent-400' },
                { label: 'Worst Trade', value: kpis.maxLoss > 0 ? `-${formatUnitVal(kpis.maxLoss, 2, false)}` : (isAccount ? '$0.00' : '0.00%'), color: 'text-danger-400' },
                { label: 'Avg Duration', value: `${kpis.avgDuration.toFixed(1)}h`, color: 'text-foreground-200' },
                {
                  label: performanceSource === 'engine' ? 'Total Trades' : 'Total Executions',
                  value: kpis.totalTrades.toLocaleString(),
                  color: 'text-foreground-200',
                },
              ].map((s) => (
                <div key={s.label} className="bg-background-200/40 border border-background-200/40 rounded-xl p-2.5">
                  <p className="text-[10px] text-foreground-500">{s.label}</p>
                  <p className={`text-xs font-bold mt-0.5 font-heading tabular-nums ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* By Category */}
        <div className="glass-card p-5 rounded-2xl border border-background-200/60 shadow-sm">
          <h3 className="text-sm font-semibold text-foreground-100 mb-4 font-heading">Performance by Category</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60 text-foreground-500 font-semibold">
                  <th className="pb-2.5 text-left pr-6 whitespace-nowrap">Category</th>
                  <th className="pb-2.5 text-right pr-6 whitespace-nowrap">Trades</th>
                  <th className="pb-2.5 text-right pr-6 whitespace-nowrap">Win Rate</th>
                  <th className="pb-2.5 text-right pr-6 whitespace-nowrap">Profit Factor</th>
                  <th className="pb-2.5 text-right pr-6 whitespace-nowrap">{isAccount ? 'Realized P&L' : 'Net Alpha'}</th>
                  <th className="pb-2.5 text-right pr-6 whitespace-nowrap">Sharpe</th>
                  <th className="pb-2.5 text-right whitespace-nowrap">Max DD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {categories.map((c) => (
                  <tr
                    key={c.name}
                    className={`transition-colors ${
                      c.isTotal
                        ? 'bg-background-200/35 border-t border-background-300/60 font-semibold'
                        : 'hover:bg-background-200/20'
                    }`}
                  >
                    <td className="py-3 pr-6 font-semibold text-foreground-200 whitespace-nowrap">
                      {c.isTotal ? (
                        <span className="inline-flex items-center gap-2 text-foreground-100">
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                            className="w-[18px] h-[18px] text-primary-400 shrink-0"
                          >
                            <defs>
                              <mask id="perf-verified-tick-mask">
                                <rect width="24" height="24" fill="white" />
                                <path
                                  d="M7.47 11.05L11.00 14.59L17.37 8.22"
                                  fill="none"
                                  stroke="black"
                                  strokeWidth="2.2"
                                  strokeLinecap="butt"
                                  strokeLinejoin="miter"
                                />
                              </mask>
                            </defs>
                            <path
                              mask="url(#perf-verified-tick-mask)"
                              d="M10.007 2.10377C8.60544 1.65006 7.08181 2.28116 6.41156 3.59306L5.60578 5.17023C5.51004 5.35763 5.35763 5.51004 5.17023 5.60578L3.59306 6.41156C2.28116 7.08181 1.65006 8.60544 2.10377 10.007L2.64923 11.692C2.71404 11.8922 2.71404 12.1078 2.64923 12.308L2.10377 13.993C1.65006 15.3946 2.28116 16.9182 3.59306 17.5885L5.17023 18.3942C5.35763 18.49 5.51004 18.6424 5.60578 18.8298L6.41156 20.407C7.08181 21.7189 8.60544 22.35 10.007 21.8963L11.692 21.3508C11.8922 21.286 12.1078 21.286 12.308 21.3508L13.993 21.8963C15.3946 22.35 16.9182 21.7189 17.5885 20.407L18.3942 18.8298C18.49 18.6424 18.6424 18.49 18.8298 18.3942L20.407 17.5885C21.7189 16.9182 22.35 15.3946 21.8963 13.993L21.3508 12.308C21.286 12.1078 21.286 11.8922 21.3508 11.692L21.8963 10.007C22.35 8.60544 21.7189 7.08181 20.407 6.41156L18.8298 5.60578C18.6424 5.51004 18.49 5.35763 18.3942 5.17023L17.5885 3.59306C16.9182 2.28116 15.3946 1.65006 13.993 2.10377L12.308 2.64923C12.1078 2.71403 11.8922 2.71404 11.692 2.64923L10.007 2.10377Z"
                            />
                          </svg>
                          <span className="font-semibold">{c.name}</span>
                        </span>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td className="py-3 pr-6 text-right tabular-nums text-foreground-400">{c.trades.toLocaleString()}</td>
                    <td className="py-3 pr-6 text-right tabular-nums text-foreground-200">{c.win}</td>
                    <td className="py-3 pr-6 text-right tabular-nums text-foreground-200">{c.pf}x</td>
                    <td className={`py-3 pr-6 text-right tabular-nums font-bold ${c.pos ? 'text-accent-400' : 'text-danger-400'}`}>{c.roi}</td>
                    <td className="py-3 pr-6 text-right tabular-nums text-foreground-200">{c.sharpe}</td>
                    <td className="py-3 text-right tabular-nums text-danger-400">{c.dd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
