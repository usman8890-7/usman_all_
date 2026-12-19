import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingMode } from '@/hooks/useTradingMode';
import { usePortfolioHistory } from '@/hooks/usePortfolioHistory';
import { subscribeToLiveTickerTicks } from '@/hooks/useLiveExchangeData';
import type { ChartPeriod } from './dashboardData';

export type ChartType = 'line' | 'bar';

const CHART_BARS_SNAPSHOT_KEY = 'ss_chart_bars_snapshot_v9';
const CHART_POINTS_SNAPSHOT_KEY = 'ss_chart_points_snapshot_v9';

function loadCachedBarsSnapshot(): Record<string, any[]> {
  if (typeof window === 'undefined') return {};
  try {
    localStorage.removeItem('ss_chart_bars_snapshot_v7');
    localStorage.removeItem('ss_chart_bars_snapshot_v8');
    localStorage.removeItem('ss_chart_points_snapshot_v7');
    localStorage.removeItem('ss_chart_points_snapshot_v8');
    const raw = localStorage.getItem(CHART_BARS_SNAPSHOT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      // Check if wrapped with savedAt timestamp
      if ('data' in parsed && 'savedAt' in parsed) {
        // Discard snapshots older than 15 minutes (e.g. after sleep or overnight reboot)
        if (Date.now() - Number(parsed.savedAt) > 15 * 60 * 1000) return {};
        return parsed.data || {};
      }
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

function loadCachedPointsSnapshot(): Record<string, any[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CHART_POINTS_SNAPSHOT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if ('data' in parsed && 'savedAt' in parsed) {
        if (Date.now() - Number(parsed.savedAt) > 15 * 60 * 1000) return {};
        return parsed.data || {};
      }
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

export default function MainChart() {
  const [activePeriod, setActivePeriod] = useState<ChartPeriod>('1D');
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  // Track period transitions — when switching tabs, suppress stale cache bars from prior period
  const prevPeriodRef = useRef<ChartPeriod>('1D');

  const { getActiveGatewayBalances } = useExchangeConnections();
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { data: historyData } = usePortfolioHistory(activePeriod, mode === 'live');

  // Instant Frame-1 Cache References to prevent any blank or fallback flicker on reload
  const cachedPointsByPeriodRef = useRef<Record<string, any[]>>(loadCachedPointsSnapshot());
  const cachedBarsByPeriodRef = useRef<Record<string, any[]>>(loadCachedBarsSnapshot());

  // Sub-second millisecond reactive tick when Binance WebSocket pushes price updates
  const [, setLiveTick] = useState(0);
  useEffect(() => {
    return subscribeToLiveTickerTicks(() => {
      setLiveTick((t) => (t + 1) % 1000000);
    });
  }, []);

  const liveTotalUsd = getActiveGatewayBalances().totalUsd || 0;

  const currentAccountValue = useMemo(() => {
    if (mode === 'paper') {
      return tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
    }
    return liveTotalUsd;
  }, [mode, tradingType, paperConfig, liveTotalUsd]);

  // Format time labels based on active period with professional financial terminology
  const formatPointLabel = useCallback((time: number, period: ChartPeriod, isLast: boolean) => {
    const d = new Date(time);
    if (period === '1D') {
      if (isLast) return 'Now';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    if (period === '1W') {
      if (isLast) return 'Today';
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
    if (period === '1M') {
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
    if (period === '1Y') {
      if (isLast) return d.toLocaleDateString([], { month: 'short', year: '2-digit' });
      return d.toLocaleDateString([], { month: 'short' });
    }
    return String(d.getFullYear());
  }, []);

  // Full, high-fidelity Date + Time formatter for hover tooltips (Line Chart)
  const formatTooltipTimestamp = useCallback((time: number, period: ChartPeriod, isLast: boolean) => {
    const d = new Date(time);
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });

    if (period === '1D') {
      if (isLast) return `Today, ${timeStr} (Live)`;
      return `${dateStr}, ${timeStr}`;
    }
    if (period === '1W' || period === '1M') {
      if (isLast) return `Today, ${timeStr} (Live)`;
      return `${dateStr}, ${timeStr}`;
    }
    if (period === '1Y') {
      if (isLast) return `${dateStr}, ${d.getFullYear()} (Live)`;
      return `${dateStr}, ${d.getFullYear()}`;
    }
    return `${dateStr}, ${d.getFullYear()}`;
  }, []);

  // Full, high-fidelity Date + Time formatter for hover tooltips (Bar Chart)
  const formatBarTooltipLabel = useCallback(
    (b: any, isLast: boolean) => {
      const d = new Date(b.time);
      const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' });

      if (activePeriod === '1D') {
        if (isLast) return `Today, ${timeStr} (Live)`;
        return `${dateStr}, ${timeStr}`;
      }
      if (isLast) {
        return `Today, ${timeStr} (Live Session)`;
      }
      return `${dateStr} (Day Close)`;
    },
    [activePeriod]
  );

  // 1. Process Genuine Equity Points (ZERO hardcoded / dummy template data)
  const equityPoints = useMemo(() => {
    if (mode === 'live' && historyData?.success && historyData.points.length > 0) {
      const pts = historyData.points;
      const res = pts.map((pt, i) => {
        const isLast = i === pts.length - 1;
        const val = isLast && currentAccountValue > 0 ? currentAccountValue : pt.value;
        return {
          label: formatPointLabel(pt.time, activePeriod, isLast),
          time: isLast ? Date.now() : pt.time,
          value: +val.toFixed(2),
          pnlUsd: pt.pnlUsd ?? +(val - pts[0].value).toFixed(2),
          pnlPct: pt.pnlPct ?? (pts[0].value > 0 ? +(((val - pts[0].value) / pts[0].value) * 100).toFixed(2) : 0),
          btcPct: pt.btcPct ?? 0,
        };
      });
      cachedPointsByPeriodRef.current[activePeriod] = res;
      try {
        localStorage.setItem(CHART_POINTS_SNAPSHOT_KEY, JSON.stringify(cachedPointsByPeriodRef.current));
      } catch {}
      return res;
    }

    // Frame-1 Instant Cache Hydration on reload/refresh before fresh network fetch returns
    if (cachedPointsByPeriodRef.current[activePeriod]?.length) {
      const pts = cachedPointsByPeriodRef.current[activePeriod];
      return pts.map((pt: any, i: number) => {
        const isLast = i === pts.length - 1;
        const val = isLast && currentAccountValue > 0 ? currentAccountValue : pt.value;
        return {
          ...pt,
          value: +val.toFixed(2),
        };
      });
    }

    // Paper Mode or Freshly Connected Sandbox: Anchor to starting balance
    const startVal =
      mode === 'paper'
        ? tradingType === 'spot'
          ? paperConfig.initialBalance.spot
          : paperConfig.initialBalance.futures
        : 10000;
    const endVal = currentAccountValue > 0 ? currentAccountValue : startVal;
    const now = Date.now();
    return [
      { label: 'Start', time: now - 3600000, value: startVal, pnlUsd: 0, pnlPct: 0, btcPct: 0 },
      {
        label: activePeriod === '1D' ? 'Now' : 'Today',
        time: now,
        value: endVal,
        pnlUsd: +(endVal - startVal).toFixed(2),
        pnlPct: startVal > 0 ? +(((endVal - startVal) / startVal) * 100).toFixed(2) : 0,
        btcPct: 0,
      },
    ];
  }, [mode, historyData, activePeriod, formatPointLabel, currentAccountValue, tradingType, paperConfig]);

  // 2. Process Genuine Daily PnL Bars (Rising from bottom floor per active period with sub-second WebSocket reactivity)
  const pnlBars = useMemo(() => {
    // Detect period switch — if historyData is from a different period, skip cache to prevent stale bar flash
    const historyMatchesPeriod = historyData?.success && historyData.period === activePeriod;
    const periodChanged = prevPeriodRef.current !== activePeriod;
    if (periodChanged) {
      prevPeriodRef.current = activePeriod;
    }

    if (
      mode === 'live' &&
      historyMatchesPeriod &&
      historyData.dailyBars &&
      historyData.dailyBars.length > 0
    ) {
      const bars = historyData.dailyBars;
      const res = bars.map((b, i) => {
        const isLast = i === bars.length - 1;
        const liveVal = isLast && currentAccountValue > 0 ? currentAccountValue : b.value;
        // Apply live micro-tick to last bar strictly relative to backend endValue, NEVER raw cached snapshot jump
        const liveDelta = isLast && currentAccountValue > 0 && historyData.endValue > 0
          ? +(currentAccountValue - historyData.endValue).toFixed(2)
          : 0;
        // Only apply if within sane intra-session tick threshold (< 2.5% of equity) to prevent fake spikes
        const isSaneLiveTick = Math.abs(liveDelta) < (liveVal * 0.025);
        const livePnl = isSaneLiveTick ? +(b.pnlUsd + liveDelta).toFixed(2) : b.pnlUsd;
        const pnl = typeof livePnl === 'number' && !isNaN(livePnl) ? livePnl : b.pnlUsd;
        const barStartVal = b.value - (typeof b.pnlUsd === 'number' ? b.pnlUsd : 0);
        const pnlPct = barStartVal > 0 ? +((pnl / barStartVal) * 100).toFixed(2) : b.pnlPct || 0;
        return {
          label: b.label,
          time: b.time,
          pnlUsd: pnl,
          pnlPct,
          value: liveVal,
          isProfit: pnl >= 0,
        };
      });
      cachedBarsByPeriodRef.current[activePeriod] = res;
      try {
        localStorage.setItem(CHART_BARS_SNAPSHOT_KEY, JSON.stringify({
          data: cachedBarsByPeriodRef.current,
          savedAt: Date.now(),
        }));
      } catch {}
      return res;
    }

    // Frame-1 Instant Cache Hydration: Always show cached bars for this activePeriod if valid
    if (cachedBarsByPeriodRef.current[activePeriod]?.length > 1) {
      return cachedBarsByPeriodRef.current[activePeriod];
    }

    // Default bar derived from real points
    const startVal = equityPoints[0]?.value || 10000;
    const endVal = equityPoints[equityPoints.length - 1]?.value || startVal;
    const netPnl = +(endVal - startVal).toFixed(2);
    const netPct = startVal > 0 ? +((netPnl / startVal) * 100).toFixed(2) : 0;
    return [
      {
        label: activePeriod === '1D' ? 'Live Session' : 'Today',
        time: Date.now(),
        pnlUsd: netPnl,
        pnlPct: netPct,
        value: endVal,
        isProfit: netPnl >= 0,
      },
    ];
  }, [mode, historyData, equityPoints, activePeriod, currentAccountValue]);

  // Summary Calculations - Unified single-source equity directly from active exchange connection
  const activeBalances = getActiveGatewayBalances();
  const currentEquity = currentAccountValue > 0 ? currentAccountValue : equityPoints[equityPoints.length - 1]?.value || 10000;
  const startEquity = historyData?.startValue || equityPoints[0]?.value || 10000;
  const cumulativePnlUsd = +(currentEquity - startEquity).toFixed(2);
  const cumulativePnlPct = startEquity > 0 ? +((cumulativePnlUsd / startEquity) * 100).toFixed(2) : 0;
  const isCumulativeGain = cumulativePnlUsd >= 0;

  // Genuine Spot 24h P&L from active holdings
  const liveHolding24hPnl = (activeBalances.assets || []).reduce((sum, a) => {
    const val = a.rawUsdValue || 0;
    const chg = typeof a.change24h === 'number' ? a.change24h : 0;
    return sum + (val * chg) / 100;
  }, 0);
  const todayPnlUsd = +liveHolding24hPnl.toFixed(2);
  const todayPnlPct = currentEquity > 0 ? +((todayPnlUsd / currentEquity) * 100).toFixed(2) : 0;

  // Dynamic timeframe P&L matching active tab with live millisecond equity tracking
  // In Bar mode, header PnL strictly matches the sum of visible bars for 100% mathematical unity!
  const activePnlUsd = useMemo(() => {
    if (activePeriod === '1D') return todayPnlUsd;
    if (chartType === 'bar' && pnlBars && pnlBars.length > 0) {
      const sumBars = pnlBars.reduce((s, b) => s + (b.pnlUsd || 0), 0);
      return +sumBars.toFixed(2);
    }
    if (mode === 'live' && historyData?.success && historyData.period === activePeriod) {
      // Backend returns correct period-specific startValue — use it directly
      const periodBase = historyData.startValue || 10000;
      const rawChange = +(currentEquity - periodBase).toFixed(2);
      if (typeof historyData.changeUsd === 'number' && historyData.endValue > 0) {
        const liveTick = +(currentEquity - historyData.endValue).toFixed(2);
        const isSaneTick = Math.abs(liveTick) < currentEquity * 0.025;
        return isSaneTick ? +(historyData.changeUsd + liveTick).toFixed(2) : historyData.changeUsd;
      }
      return rawChange;
    }
    return cumulativePnlUsd;
  }, [activePeriod, chartType, pnlBars, todayPnlUsd, historyData, mode, currentEquity, cumulativePnlUsd]);

  const activePnlPct = useMemo(() => {
    if (activePeriod === '1D') return todayPnlPct;
    const base = (historyData?.period === activePeriod && historyData?.startValue) || (currentEquity - activePnlUsd) || 10000;
    return base > 0 ? +((activePnlUsd / base) * 100).toFixed(2) : 0;
  }, [activePeriod, todayPnlPct, historyData, activePnlUsd, currentEquity]);

  const isPeriodGain = activePnlUsd >= 0;

  // Chart dimensions & scaling
  const width = 800;
  const height = 265;
  const pad = { top: 24, bottom: 16, left: 58, right: 20 };
  const cw = width - pad.left - pad.right;
  const ch = height - pad.top - pad.bottom;
  const baselineY = height - pad.bottom;

  // Mode-specific coordinates & scaling
  const colStep = cw / (pnlBars.length || 1);
  const barWidth = Math.min(colStep * 0.72, 68);

  // BAR MODE: Bottom-anchored floor layout (All bars rise UP from bottom baseline)
  const maxAbsPnl = Math.max(10, ...pnlBars.map((b) => Math.abs(b.pnlUsd || 0)).filter((v) => !isNaN(v) && isFinite(v)));
  const barScaleMax = maxAbsPnl * 1.25;

  // LINE MODE: Equity values
  const equityVals = equityPoints.map((p) => p.value);
  const eqMin = Math.min(...equityVals);
  const eqMax = Math.max(...equityVals);
  const eqRange = eqMax - eqMin || 10;
  const lineMinVal = Math.max(0, eqMin - eqRange * 0.2);
  const lineMaxVal = eqMax + eqRange * 0.2;
  const lineRange = lineMaxVal - lineMinVal || 1;

  // Generate SVG Points for Line Chart
  const lineSvgPoints = equityPoints.map((d, i) => {
    const x = pad.left + (i / (equityPoints.length - 1 || 1)) * cw;
    const y = pad.top + ch - ((d.value - lineMinVal) / lineRange) * ch;
    return { x, y, ...d };
  });

  const linePath =
    lineSvgPoints.length > 0
      ? `M ${lineSvgPoints[0].x} ${lineSvgPoints[0].y} ` +
        lineSvgPoints.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
      : '';

  const areaPath =
    lineSvgPoints.length > 0
      ? `M ${lineSvgPoints[0].x} ${baselineY} L ${lineSvgPoints[0].x} ${lineSvgPoints[0].y} ` +
        lineSvgPoints.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ') +
        ` L ${lineSvgPoints[lineSvgPoints.length - 1].x} ${baselineY} Z`
      : '';

  // Y-axis tick values
  const yTicks = 5;
  const yTickValuesBar = Array.from({ length: yTicks }, (_, i) => (barScaleMax / (yTicks - 1)) * i);
  const yTickValuesLine = Array.from({ length: yTicks }, (_, i) => lineMinVal + (lineRange / (yTicks - 1)) * i);

  // Professional evenly-spaced X-axis timeline ticks for Line chart (5 clean labels with ZERO overlap)
  const timelineTicks = useMemo(() => {
    if (chartType !== 'line' || equityPoints.length === 0) return [];
    const count = equityPoints.length;
    if (count <= 6) {
      return equityPoints.map((p, i) => ({
        label: p.label,
        leftPct: ((lineSvgPoints[i]?.x ?? pad.left) / width) * 100,
        index: i,
      }));
    }
    const indices = [
      0,
      Math.round((count - 1) * 0.25),
      Math.round((count - 1) * 0.50),
      Math.round((count - 1) * 0.75),
      count - 1,
    ];
    const uniqueIndices = Array.from(new Set(indices));
    return uniqueIndices.map((idx) => ({
      label: equityPoints[idx].label,
      leftPct: ((lineSvgPoints[idx]?.x ?? pad.left) / width) * 100,
      index: idx,
    }));
  }, [chartType, equityPoints, lineSvgPoints, pad.left, width]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * width;
      if (chartType === 'bar') {
        const relX = svgX - pad.left;
        const idx = Math.floor(relX / colStep);
        setHoverIndex(Math.max(0, Math.min(pnlBars.length - 1, idx)));
      } else {
        let closestIdx = 0;
        let minDiff = Infinity;
        lineSvgPoints.forEach((p, i) => {
          const diff = Math.abs(p.x - svgX);
          if (diff < minDiff) {
            minDiff = diff;
            closestIdx = i;
          }
        });
        setHoverIndex(closestIdx);
      }
    },
    [chartType, pad.left, colStep, pnlBars.length, lineSvgPoints, width]
  );

  const periodTabs: Array<{ id: ChartPeriod; label: string }> = [
    { id: '1D', label: 'Daily' },
    { id: '1W', label: 'Weekly' },
    { id: '1M', label: 'Monthly' },
    { id: '1Y', label: 'Yearly' },
    { id: 'All', label: 'All Time' },
  ];

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl pt-3.5 px-4 pb-3 sm:pt-4 sm:px-4.5 sm:pb-3 border border-background-200/60 shadow-sm flex flex-col justify-between h-full">
      {/* ── Header Controls ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-1 shrink-0">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-foreground-100 tracking-tight">Portfolio Performance</h3>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                isPeriodGain ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'
              }`}
            >
              <i className={`${isPeriodGain ? 'ri-arrow-up-line' : 'ri-arrow-down-line'} text-xs mr-0.5`} />
              {isPeriodGain ? '+' : '-'}${Math.abs(activePnlUsd).toFixed(2)} ({isPeriodGain ? '+' : ''}
              {activePnlPct.toFixed(2)}%)
            </span>
          </div>
          <p className="text-xl font-bold text-foreground-50 tracking-tight mt-0.5 tabular-nums">
            ${currentEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 self-start sm:self-auto flex-nowrap max-w-full overflow-x-auto no-scrollbar shrink-0">
          {/* Line / Bar Toggle */}
          <div className="flex items-center gap-1 bg-background-200/50 p-1 rounded-xl shrink-0">
            <button
              onClick={() => {
                setChartType('line');
                setHoverIndex(null);
              }}
              title="Smooth Equity Trend Line"
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                chartType === 'line'
                  ? 'bg-primary-500 text-white shadow-sm shadow-primary-500/20'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/60 font-medium'
              }`}
            >
              <i className="ri-line-chart-line text-xs" />
              <span>Line</span>
            </button>

            <button
              onClick={() => {
                setChartType('bar');
                setHoverIndex(null);
              }}
              title="Daily Profit & Loss Bars"
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center gap-1 ${
                chartType === 'bar'
                  ? 'bg-primary-500 text-white shadow-sm shadow-primary-500/20'
                  : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/60 font-medium'
              }`}
            >
              <i className="ri-bar-chart-fill text-xs" />
              <span>Bar</span>
            </button>
          </div>

          {/* Timeframe Tabs: Daily, Weekly, Monthly, Yearly, All Time */}
          <div className="flex items-center gap-0.5 sm:gap-1 bg-background-200/50 p-1 rounded-xl shrink-0">
            {periodTabs.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setActivePeriod(p.id);
                  setHoverIndex(null);
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  activePeriod === p.id
                    ? 'bg-primary-500 text-white shadow-sm shadow-primary-500/20'
                    : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/60 font-medium'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Visual Chart Rendering ─────────────────────────────────── */}
      <div
        className="w-full flex-1 min-h-[220px] relative"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="chartGradDefi" x1="0%" y1="0%" x2="0%" y2="1">
              <stop offset="0%" stopColor="oklch(var(--accent-500) / 0.25)" />
              <stop offset="60%" stopColor="oklch(var(--accent-500) / 0.05)" />
              <stop offset="100%" stopColor="oklch(var(--accent-500) / 0)" />
            </linearGradient>

            <linearGradient id="barGradGreen" x1="0%" y1="0%" x2="0%" y2="1">
              <stop offset="0%" stopColor="oklch(var(--accent-400))" />
              <stop offset="100%" stopColor="oklch(var(--accent-600))" />
            </linearGradient>

            <linearGradient id="barGradRed" x1="0%" y1="0%" x2="0%" y2="1">
              <stop offset="0%" stopColor="oklch(var(--danger-400))" />
              <stop offset="100%" stopColor="oklch(var(--danger-600))" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {(chartType === 'bar' ? yTickValuesBar : yTickValuesLine).map((val) => {
            const y =
              chartType === 'bar'
                ? baselineY - (val / (barScaleMax || 1)) * ch
                : pad.top + ch - ((val - lineMinVal) / lineRange) * ch;
            const isZeroLine = chartType === 'bar' && val === 0;
            return (
              <line
                key={val}
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={isZeroLine ? 'oklch(var(--foreground-500) / 0.18)' : 'oklch(var(--foreground-500) / 0.06)'}
                strokeWidth={isZeroLine ? 1.5 : 1}
                strokeDasharray={isZeroLine ? undefined : '4 4'}
              />
            );
          })}

          {/* Solid Baseline Axis Line */}
          <line
            x1={pad.left}
            y1={baselineY}
            x2={width - pad.right}
            y2={baselineY}
            stroke="oklch(var(--foreground-500) / 0.18)"
            strokeWidth="1.5"
          />

          {/* 1. LINE VIEW: Area & Line Curve */}
          {chartType === 'line' && (
            <>
              <path d={areaPath} fill="url(#chartGradDefi)" />
              <path
                d={linePath}
                fill="none"
                stroke="oklch(var(--accent-500))"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {lineSvgPoints.map((p, i) => {
                const isHovered = i === hoverIndex;
                return (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? 4.5 : 2}
                    fill={isHovered ? 'oklch(var(--accent-500))' : 'oklch(var(--accent-400))'}
                    stroke="oklch(var(--background-100))"
                    strokeWidth={2}
                  />
                );
              })}
            </>
          )}

          {/* 2. BAR VIEW: Bottom-anchored bars rising UP from baseline floor */}
          {chartType === 'bar' &&
            pnlBars.map((b, i) => {
              const cx = pad.left + (i + 0.5) * colStep;
              const bx = cx - barWidth / 2;
              const pnl = b.pnlUsd || 0;
              const isProf = pnl >= 0;
              const absPnl = Math.abs(pnl);
              const norm = Math.min(1, absPnl / (barScaleMax || 1));
              const barHeight = Math.max(4, Math.min(ch - 10, 6 + Math.pow(norm, 0.7) * (ch - 24)));
              const by = baselineY - barHeight;
              const isHovered = i === hoverIndex;
              const r = Math.min(4, barWidth / 2, barHeight / 2);

              const barPath = `M ${bx},${baselineY} L ${bx},${by + r} Q ${bx},${by} ${bx + r},${by} L ${bx + barWidth - r},${by} Q ${bx + barWidth},${by} ${bx + barWidth},${by + r} L ${bx + barWidth},${baselineY} Z`;

              return (
                <g key={i} className="cursor-pointer" onMouseEnter={() => setHoverIndex(i)}>
                  <path
                    d={barPath}
                    fill={isProf ? 'url(#barGradGreen)' : 'url(#barGradRed)'}
                    stroke={
                      isHovered
                        ? isProf
                          ? 'oklch(var(--accent-300))'
                          : 'oklch(var(--danger-300))'
                        : 'none'
                    }
                    strokeWidth={1.5}
                    opacity={hoverIndex === null || isHovered ? 1 : 0.45}
                    className="transition-all duration-150"
                  />
                </g>
              );
            })}

          {/* Crosshairs line on hover */}
          {hoverIndex !== null && (
            <line
              x1={
                chartType === 'bar'
                  ? pad.left + (hoverIndex + 0.5) * colStep
                  : lineSvgPoints[hoverIndex]?.x ?? pad.left
              }
              y1={pad.top}
              x2={
                chartType === 'bar'
                  ? pad.left + (hoverIndex + 0.5) * colStep
                  : lineSvgPoints[hoverIndex]?.x ?? pad.left
              }
              y2={baselineY}
              stroke="oklch(var(--foreground-500) / 0.2)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}
        </svg>

        {/* Y-Axis Value Labels */}
        {(chartType === 'bar' ? yTickValuesBar : yTickValuesLine).map((val) => {
          const topPercent =
            chartType === 'bar'
              ? ((baselineY - (val / (barScaleMax || 1)) * ch) / height) * 100
              : ((pad.top + ch - ((val - lineMinVal) / lineRange) * ch) / height) * 100;

          let displayLabel = '';
          if (chartType === 'bar') {
            if (val < 0.5) {
              displayLabel = '$0';
            } else if (val >= 1000) {
              displayLabel = `$${(val / 1000).toFixed(1)}k`;
            } else {
              displayLabel = `$${Math.round(val)}`;
            }
          } else {
            displayLabel = val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${Math.round(val)}`;
          }

          return (
            <div
              key={val}
              className="absolute text-[11px] font-medium text-foreground-500 tabular-nums pointer-events-none -translate-y-1/2"
              style={{
                top: `${topPercent}%`,
                left: `${((pad.left - 8) / width) * 100}%`,
                transform: 'translate(-100%, -50%)',
              }}
            >
              {displayLabel}
            </div>
          );
        })}

        {/* Bar Value Labels (Resting cleanly on top of each bar with full fidelity) */}
        {chartType === 'bar' &&
          pnlBars.map((b, i) => {
            const cx = pad.left + (i + 0.5) * colStep;
            const pnl = b.pnlUsd || 0;
            const isProf = pnl >= 0;
            const absPnl = Math.abs(pnl);
            const norm = Math.min(1, absPnl / (barScaleMax || 1));
            const barHeight = Math.max(4, Math.min(ch - 10, 6 + Math.pow(norm, 0.7) * (ch - 24)));
            const by = baselineY - barHeight;
            const topPercent = ((by - 8) / height) * 100;
            const leftPercent = (cx / width) * 100;
            const isHovered = hoverIndex === null || hoverIndex === i;
            const isLabelVisible = pnlBars.length <= 10 ? true : hoverIndex === i || i === pnlBars.length - 1;
            if (!isLabelVisible) return null;

            let formattedLabel = '';
            if (absPnl < 0.01) {
              formattedLabel = '$0';
            } else if (absPnl >= 1000) {
              formattedLabel = `${isProf ? '+' : '-'}$${(absPnl / 1000).toFixed(1)}k`;
            } else {
              formattedLabel = `${isProf ? '+' : '-'}$${absPnl.toFixed(2)}`;
            }

            return (
              <div
                key={i}
                className={`absolute text-[11px] font-bold tabular-nums pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150 ${
                  isProf ? 'text-accent-400' : 'text-danger-400'
                }`}
                style={{
                  top: `${topPercent}%`,
                  left: `${leftPercent}%`,
                  opacity: isHovered ? 1 : 0.45,
                }}
              >
                {formattedLabel}
              </div>
            );
          })}

        {/* Hover Tooltip */}
        {hoverIndex !== null && (() => {
          const rawLeftPct =
            ((chartType === 'bar'
              ? pad.left + (hoverIndex + 0.5) * colStep
              : lineSvgPoints[hoverIndex]?.x ?? width / 2) /
              width) *
            100;

          // Adaptive anchor logic:
          // Near right edge (> 70%): flip anchor to translateX(-100%) so tooltip expands to the left
          // Near left edge (< 30%): anchor to translateX(0%) so tooltip expands to the right
          // Center (30% - 70%): anchor to translateX(-50%)
          const tooltipTransform =
            rawLeftPct > 70
              ? 'translateX(-100%)'
              : rawLeftPct < 30
              ? 'translateX(0%)'
              : 'translateX(-50%)';

          // Clamp left position so it never hugs the exact pixel border
          const clampedLeftPct = Math.min(98.5, Math.max(1.5, rawLeftPct));

          return (
            <div
              className="absolute top-2 pointer-events-none bg-background-200/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-background-300/40 shadow-xl text-[11px] font-semibold text-foreground-100 z-20 flex items-center gap-2 whitespace-nowrap"
              style={{
                left: `${clampedLeftPct}%`,
                transform: tooltipTransform,
              }}
            >
              {chartType === 'line' && lineSvgPoints[hoverIndex] && (
                <>
                  <span className="text-foreground-400">
                    {formatTooltipTimestamp(
                      lineSvgPoints[hoverIndex].time,
                      activePeriod,
                      hoverIndex === lineSvgPoints.length - 1
                    )}:
                  </span>
                  <span className="font-bold">
                    ${(lineSvgPoints[hoverIndex].value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span
                    className={`font-bold ${
                      (lineSvgPoints[hoverIndex].pnlUsd ?? 0) >= 0 ? 'text-accent-400' : 'text-danger-400'
                    }`}
                  >
                    ({(lineSvgPoints[hoverIndex].pnlUsd ?? 0) >= 0 ? '+' : ''}$
                    {(lineSvgPoints[hoverIndex].pnlUsd ?? 0).toFixed(2)})
                  </span>
                </>
              )}

              {chartType === 'bar' && pnlBars[hoverIndex] && (
                <>
                  <span className="text-foreground-400">
                    {formatBarTooltipLabel(pnlBars[hoverIndex], hoverIndex === pnlBars.length - 1)}:
                  </span>
                  <span
                    className={`font-bold ${
                      pnlBars[hoverIndex].isProfit ? 'text-accent-400' : 'text-danger-400'
                    }`}
                  >
                    {pnlBars[hoverIndex].isProfit ? '+' : '-'}$
                    {Math.abs(pnlBars[hoverIndex].pnlUsd || 0).toFixed(2)} (
                    {(pnlBars[hoverIndex].pnlPct ?? 0) >= 0 ? '+' : ''}
                    {(pnlBars[hoverIndex].pnlPct ?? 0).toFixed(2)}%)
                  </span>
                  <span className="text-foreground-400">
                    Equity: ${(pnlBars[hoverIndex].value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </>
              )}
            </div>
          );
        })()}
      </div>

      {/* ── X-Axis Time Labels ─────────────────────────────────────── */}
      <div className="relative w-full h-4 mt-1 pt-0.5 border-t border-background-200/30 shrink-0">
        {chartType === 'line' &&
          timelineTicks.map((tick) => {
            const isActive = hoverIndex === tick.index || (hoverIndex === null && tick.index === equityPoints.length - 1);
            const tickTransform =
              tick.leftPct > 85
                ? 'translateX(-100%)'
                : tick.leftPct < 15
                ? 'translateX(0%)'
                : 'translateX(-50%)';
            return (
              <button
                key={tick.index}
                onMouseEnter={() => setHoverIndex(tick.index)}
                className={`absolute text-[10px] sm:text-[11px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-accent-400 font-bold' : 'text-foreground-500 hover:text-foreground-300'
                }`}
                style={{
                  left: `${tick.leftPct}%`,
                  transform: tickTransform,
                }}
              >
                {tick.label}
              </button>
            );
          })}

        {chartType === 'bar' &&
          pnlBars.map((b, i) => {
            const leftPct = ((pad.left + (i + 0.5) * colStep) / width) * 100;
            const isActive = hoverIndex === i || (hoverIndex === null && i === pnlBars.length - 1);
            // In 24-bar / 30-bar mode, show ticks every 4 bars, the last bar, or currently hovered bar
            const shouldShowTick = pnlBars.length <= 10 || i % 4 === 0 || i === pnlBars.length - 1 || hoverIndex === i;
            if (!shouldShowTick) return null;

            const tickTransform =
              leftPct > 85
                ? 'translateX(-100%)'
                : leftPct < 15
                ? 'translateX(0%)'
                : 'translateX(-50%)';

            return (
              <button
                key={i}
                onMouseEnter={() => setHoverIndex(i)}
                className={`absolute text-[10px] sm:text-[11px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-accent-400 font-bold' : 'text-foreground-500 hover:text-foreground-300'
                }`}
                style={{
                  left: `${leftPct}%`,
                  transform: tickTransform,
                }}
              >
                {b.label}
              </button>
            );
          })}
      </div>
    </div>
  );
}
