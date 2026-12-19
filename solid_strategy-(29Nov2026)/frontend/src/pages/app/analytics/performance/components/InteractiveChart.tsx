import { useState, useRef, useCallback, useEffect, useMemo } from 'react';

interface DataPoint {
  date: string;
  value: number;
  pnl?: number;
  symbol?: string;
}

interface PlottedPoint {
  date: string;
  value: number;
  winSum: number;
  lossSum: number;
  symbol?: string;
  count: number;
  wins: number;
  losses: number;
  isAggregated: boolean;
}

interface InteractiveChartProps {
  data: DataPoint[];
  color?: string;
  themeColor?: 'primary' | 'danger' | 'accent';
  headerTabs?: React.ReactNode;
  activePeriod?: string;
  onPeriodChange?: (period: string) => void;
  title?: string;
  height?: number;
  showPnl?: boolean;
  unit?: string;
}

const DATE_RANGE_OPTIONS = ['1W', '1M', '3M', '6M', '1Y', 'All'];

function computeNiceScale(rawMin: number, rawMax: number, forceMaxZero = false, includeZero = false) {
  let lo = includeZero ? Math.min(0, rawMin) : rawMin;
  let hi = forceMaxZero ? 0 : includeZero ? Math.max(0, rawMax) : rawMax;

  if (!Number.isFinite(lo)) lo = 0;
  if (!Number.isFinite(hi)) hi = 1;
  if (hi - lo < 1e-6) {
    if (forceMaxZero) {
      lo = -10;
      hi = 0;
    } else {
      lo -= 1;
      hi += 1;
    }
  }

  const roughStep = (hi - lo) / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = mult * mag;

  const niceMin = Math.floor(lo / step) * step;
  const niceMax = forceMaxZero ? 0 : Math.ceil(hi / step) * step;

  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
    ticks.push(Math.abs(v) < step * 1e-6 ? 0 : Number(v.toPrecision(10)));
  }
  if (ticks.length < 2) {
    ticks.push(niceMax);
  }

  return {
    minV: niceMin,
    maxV: niceMax,
    range: niceMax - niceMin || 1,
    ticks,
  };
}

function formatChartValue(v: number, unit: string, isDrawdown: boolean, decimals = 1, compactAxis = false): string {
  if (isDrawdown) {
    const abs = Math.abs(v);
    if (abs < (unit === '$' ? 0.01 : 0.05)) return unit === '$' ? '$0.00' : '0.0%';
    if (unit === '$') {
      return `-$${abs.toLocaleString('en-US', {
        minimumFractionDigits: compactAxis ? 0 : decimals,
        maximumFractionDigits: compactAxis ? 0 : decimals,
      })}`;
    }
    return `-${abs.toFixed(compactAxis && Number.isInteger(abs) ? 0 : decimals)}%`;
  }

  const abs = Math.abs(v);
  if (abs < 1e-6) return unit === '$' ? '$0' : '0%';
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';

  if (unit === '$') {
    const dec = compactAxis && Number.isInteger(Number(abs.toFixed(2))) ? 0 : decimals;
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    })}`;
  }

  const dec = compactAxis && Number.isInteger(Number(abs.toFixed(2))) ? 0 : decimals;
  return `${sign}${abs.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}%`;
}

export default function InteractiveChart({
  data,
  color = '#2563EB',
  themeColor,
  headerTabs,
  activePeriod,
  onPeriodChange,
  title = 'Equity Curve',
  height = 270,
  showPnl = false,
  unit = '$',
}: InteractiveChartProps) {
  const [internalRange, setInternalRange] = useState('All');
  const activeRange = activePeriod ?? internalRange;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState({ start: 0, end: 1 });
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrubberTrackRef = useRef<HTMLDivElement>(null);

  // Reset zoom span whenever active period changes externally
  useEffect(() => {
    setZoom({ start: 0, end: 1 });
  }, [activePeriod]);

  const dragStateRef = useRef<{
    isDragging: boolean;
    type: 'left' | 'right' | 'pan';
    startX: number;
    zoomStart: number;
    zoomEnd: number;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || !drag.isDragging || !scrubberTrackRef.current) return;
      const rect = scrubberTrackRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dx = (e.clientX - drag.startX) / rect.width;

      if (drag.type === 'left') {
        const minSpan = 0.04;
        const newStart = Math.max(0, Math.min(drag.zoomEnd - minSpan, drag.zoomStart + dx));
        setZoom({ start: +newStart.toFixed(4), end: drag.zoomEnd });
      } else if (drag.type === 'right') {
        const minSpan = 0.04;
        const newEnd = Math.min(1, Math.max(drag.zoomStart + minSpan, drag.zoomEnd + dx));
        setZoom({ start: drag.zoomStart, end: +newEnd.toFixed(4) });
      } else if (drag.type === 'pan') {
        const span = drag.zoomEnd - drag.zoomStart;
        let newStart = drag.zoomStart + dx;
        let newEnd = drag.zoomEnd + dx;
        if (newStart < 0) {
          newStart = 0;
          newEnd = span;
        } else if (newEnd > 1) {
          newEnd = 1;
          newStart = 1 - span;
        }
        setZoom({ start: +newStart.toFixed(4), end: +newEnd.toFixed(4) });
      }
    };

    const onPointerUp = () => {
      if (dragStateRef.current?.isDragging) {
        dragStateRef.current = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const updateWidth = () => {
      if (containerRef.current) {
        const measured = containerRef.current.clientWidth;
        if (measured > 200) setContainerWidth(measured);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(() => updateWidth());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const w = containerWidth;
  const h = height;
  const padL = 68;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const chartW = Math.max(100, w - padL - padR);
  const chartH = Math.max(50, h - padT - padB);
  const safeId = (title || 'chart').replace(/[^a-zA-Z0-9]/g, '_');

  const isDrawdown = title.toLowerCase().includes('drawdown');
  const isPnl = Boolean(showPnl);

  const visibleData = useMemo(() => {
    const startIdx = Math.floor(zoom.start * data.length);
    const endIdx = Math.ceil(zoom.end * data.length);
    return data.slice(startIdx, endIdx);
  }, [data, zoom]);

  // Real metrics computed strictly from raw visibleData
  const rawStats = useMemo(() => {
    const count = visibleData.length;
    if (count === 0) {
      return { winTrades: 0, lossTrades: 0, winRate: '0.0', avgPnl: 0, minVal: 0, latestVal: 0, pctChange: '0.00' };
    }
    let wins = 0;
    let sum = 0;
    let minV = visibleData[0].value;
    for (const d of visibleData) {
      if (d.value > 0) wins++;
      sum += d.value;
      if (d.value < minV) minV = d.value;
    }
    const latestVal = visibleData[count - 1].value;
    const firstVal = visibleData[0].value;
    const pctChange = count > 1 ? (((latestVal - firstVal) / Math.abs(firstVal || 1)) * 100).toFixed(2) : '0.00';
    return {
      winTrades: wins,
      lossTrades: count - wins,
      winRate: ((wins / count) * 100).toFixed(1),
      avgPnl: sum / count,
      minVal: minV,
      latestVal,
      pctChange,
    };
  }, [visibleData]);

  // Smart visualization bucketing:
  // - P&L Chart: Diverging Gross Win (UP) & Gross Loss (DOWN) bars (~130 crisp bars max) so both green and red stay clear
  // - Drawdown: High-res Min-Max Envelope (~440 pts) preserving every recovery AND deepest trough across the full timeline
  // - Equity: High-res 420 pts preserving full curve fidelity
  const plottedData: PlottedPoint[] = useMemo(() => {
    const n = visibleData.length;
    if (n === 0) return [];

    if (isPnl) {
      const maxBars = Math.max(48, Math.min(136, Math.floor(chartW / 6)));
      if (n <= maxBars) {
        return visibleData.map((d) => ({
          date: d.date,
          value: d.value,
          winSum: d.value > 0 ? d.value : 0,
          lossSum: d.value < 0 ? d.value : 0,
          symbol: d.symbol,
          count: 1,
          wins: d.value > 0 ? 1 : 0,
          losses: d.value < 0 ? 1 : 0,
          isAggregated: false,
        }));
      }
      const bucketCount = maxBars;
      const bucketSize = n / bucketCount;
      const buckets: PlottedPoint[] = [];
      for (let b = 0; b < bucketCount; b++) {
        const s = Math.floor(b * bucketSize);
        const e = Math.min(n, Math.floor((b + 1) * bucketSize));
        if (s >= e) continue;
        let winSum = 0;
        let lossSum = 0;
        let wins = 0;
        let losses = 0;
        for (let idx = s; idx < e; idx++) {
          const val = visibleData[idx].value;
          if (val > 0) {
            winSum += val;
            wins++;
          } else if (val < 0) {
            lossSum += val;
            losses++;
          }
        }
        const firstDate = visibleData[s].date;
        const lastDate = visibleData[e - 1].date;
        buckets.push({
          date: firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`,
          value: +(winSum + lossSum).toFixed(2),
          winSum: +winSum.toFixed(2),
          lossSum: +lossSum.toFixed(2),
          count: e - s,
          wins,
          losses,
          isAggregated: true,
        });
      }
      return buckets;
    }

    if (isDrawdown) {
      const maxWindows = 225;
      if (n <= maxWindows * 2) {
        return visibleData.map((d) => ({
          date: d.date,
          value: d.value,
          winSum: 0,
          lossSum: d.value,
          count: 1,
          wins: 0,
          losses: 0,
          isAggregated: false,
        }));
      }
      // Chronological Min-Max Envelope (~450 pts): keeps BOTH recovery highs (near 0%) AND deepest pullbacks!
      const step = n / maxWindows;
      const pts: PlottedPoint[] = [];
      for (let b = 0; b < maxWindows; b++) {
        const s = Math.floor(b * step);
        const e = Math.min(n, Math.floor((b + 1) * step));
        if (s >= e) continue;
        let minIdx = s;
        let maxIdx = s;
        for (let idx = s + 1; idx < e; idx++) {
          if (visibleData[idx].value < visibleData[minIdx].value) minIdx = idx;
          if (visibleData[idx].value > visibleData[maxIdx].value) maxIdx = idx;
        }
        const order = minIdx === maxIdx ? [minIdx] : minIdx < maxIdx ? [minIdx, maxIdx] : [maxIdx, minIdx];
        for (const chosenIdx of order) {
          const pt = visibleData[chosenIdx];
          pts.push({
            date: pt.date,
            value: pt.value,
            winSum: 0,
            lossSum: pt.value,
            count: e - s,
            wins: 0,
            losses: 0,
            isAggregated: true,
          });
        }
      }
      const last = visibleData[n - 1];
      if (pts.length > 0 && pts[pts.length - 1].date !== last.date) {
        pts.push({
          date: last.date,
          value: last.value,
          winSum: 0,
          lossSum: last.value,
          count: 1,
          wins: 0,
          losses: 0,
          isAggregated: false,
        });
      }
      return pts;
    }

    // Equity Curve: High-res 420-point curve
    const maxCurvePts = 420;
    if (n <= maxCurvePts) {
      return visibleData.map((d) => ({
        date: d.date,
        value: d.value,
        winSum: d.value,
        lossSum: 0,
        count: 1,
        wins: 0,
        losses: 0,
        isAggregated: false,
      }));
    }
    const pts: PlottedPoint[] = [];
    const step = (n - 1) / (maxCurvePts - 1);
    for (let i = 0; i < maxCurvePts; i++) {
      const idx = i === maxCurvePts - 1 ? n - 1 : Math.round(i * step);
      const d = visibleData[idx];
      pts.push({
        date: d.date,
        value: d.value,
        winSum: d.value,
        lossSum: 0,
        count: 1,
        wins: 0,
        losses: 0,
        isAggregated: false,
      });
    }
    return pts;
  }, [visibleData, isPnl, isDrawdown, chartW]);

  const { minV, range, ticks: yGridValues } = useMemo(() => {
    if (plottedData.length === 0) {
      return computeNiceScale(0, 10, isDrawdown, isPnl);
    }
    let lo = isPnl ? Math.min(0, plottedData[0].lossSum) : plottedData[0].value;
    let hi = isPnl ? Math.max(0, plottedData[0].winSum) : plottedData[0].value;
    for (const d of plottedData) {
      if (isPnl) {
        if (d.lossSum < lo) lo = d.lossSum;
        if (d.winSum > hi) hi = d.winSum;
      } else {
        if (d.value < lo) lo = d.value;
        if (d.value > hi) hi = d.value;
      }
    }
    return computeNiceScale(lo, hi, isDrawdown, isPnl);
  }, [plottedData, isDrawdown, isPnl]);

  const barSlotW = isPnl ? chartW / Math.max(1, plottedData.length) : 0;
  const barWidth = isPnl ? Math.max(2.5, Math.min(18, barSlotW * 0.56)) : 0;

  const toX = useCallback(
    (i: number) => {
      if (isPnl) {
        return padL + (i + 0.5) * barSlotW;
      }
      return padL + (i / Math.max(1, plottedData.length - 1)) * chartW;
    },
    [isPnl, padL, barSlotW, plottedData.length, chartW]
  );

  const toY = useCallback(
    (v: number) => padT + chartH - ((v - minV) / range) * chartH,
    [padT, chartH, minV, range]
  );

  const { linePath, areaPath } = useMemo(() => {
    if (isPnl || plottedData.length === 0) return { linePath: '', areaPath: '' };
    const line = plottedData
      .map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(d.value).toFixed(1)}`)
      .join(' ');
    const baselineY = isDrawdown ? toY(0) : padT + chartH;
    const area = `${line} L${toX(plottedData.length - 1).toFixed(1)},${baselineY.toFixed(1)} L${toX(0).toFixed(1)},${baselineY.toFixed(1)} Z`;
    return { linePath: line, areaPath: area };
  }, [isPnl, isDrawdown, plottedData, toX, toY, padT, chartH]);

  const yGrid = useMemo(
    () => yGridValues.map((v) => ({ v, y: toY(v) })),
    [yGridValues, toY]
  );

  const xTicks = useMemo(() => {
    if (plottedData.length === 0) return [];
    const count = Math.min(7, plottedData.length);
    if (count <= 1) return [{ idx: 0, label: plottedData[0].date.split(' – ')[0], anchor: 'middle' as const }];
    const step = (plottedData.length - 1) / (count - 1);
    const ticks: { idx: number; label: string; anchor: 'start' | 'middle' | 'end' }[] = [];
    for (let k = 0; k < count; k++) {
      const idx = Math.min(plottedData.length - 1, Math.round(k * step));
      const rawDate = plottedData[idx].date;
      const shortDate = k === count - 1 && rawDate.includes(' – ')
        ? rawDate.split(' – ')[1]
        : rawDate.split(' – ')[0];
      const anchor: 'start' | 'middle' | 'end' = k === 0 ? 'start' : k === count - 1 ? 'end' : 'middle';
      ticks.push({ idx, label: shortDate, anchor });
    }
    return ticks;
  }, [plottedData]);

  const getHoveredFromX = useCallback(
    (clientX: number) => {
      if (!svgRef.current || plottedData.length === 0) return null;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width <= 0) return null;
      const svgX = ((clientX - rect.left) / rect.width) * w;
      const clampedX = Math.max(padL, Math.min(padL + chartW, svgX));
      if (isPnl) {
        const idx = Math.floor(((clampedX - padL) / chartW) * plottedData.length);
        return Math.max(0, Math.min(plottedData.length - 1, idx));
      }
      const frac = (clampedX - padL) / chartW;
      const idx = Math.round(frac * (plottedData.length - 1));
      return Math.max(0, Math.min(plottedData.length - 1, idx));
    },
    [plottedData.length, chartW, w, padL, isPnl]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement | SVGSVGElement>) => {
      const idx = getHoveredFromX(e.clientX);
      setHoveredIdx(idx);
      if (idx !== null && svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        const svgX = ((e.clientX - rect.left) / rect.width) * w;
        const svgY = ((e.clientY - rect.top) / rect.height) * h;
        setCrosshair({ x: svgX, y: svgY });
      }
    },
    [getHoveredFromX, w, h]
  );

  const handleMouseLeave = () => {
    setHoveredIdx(null);
    setCrosshair(null);
  };

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setHoveredIdx(null);
    setCrosshair(null);
    const delta = e.deltaY > 0 ? 0.06 : -0.06;
    setZoom((z) => {
      const span = z.end - z.start;
      const newSpan = Math.max(0.06, Math.min(1, span + delta));
      const center = (z.start + z.end) / 2;
      let newStart = Math.max(0, center - newSpan / 2);
      let newEnd = Math.min(1, newStart + newSpan);
      if (newEnd === 1) newStart = Math.max(0, 1 - newSpan);
      return { start: newStart, end: newEnd };
    });
  }, []);

  const hoveredPoint = hoveredIdx !== null ? plottedData[hoveredIdx] : null;
  const resolvedTheme: 'primary' | 'danger' | 'accent' =
    themeColor ||
    (isDrawdown
      ? 'danger'
      : isPnl
      ? 'accent'
      : color.toLowerCase().includes('00c076') || color.toLowerCase().includes('10b981') || color.toLowerCase().includes('accent')
      ? 'accent'
      : 'primary');

  const strokeColor = `oklch(var(--${resolvedTheme}-500))`;
  const stopGrad0 = isDrawdown
    ? `oklch(var(--danger-500) / 0.14)`
    : `oklch(var(--${resolvedTheme}-500) / 0.16)`;
  const stopGrad60 = isDrawdown
    ? `oklch(var(--danger-500) / 0.04)`
    : `oklch(var(--${resolvedTheme}-500) / 0.04)`;
  const stopGrad100 = `oklch(var(--${resolvedTheme}-500) / 0)`;
  const sliderActiveSpan = `oklch(var(--${resolvedTheme}-500) / 0.35)`;

  const isPositive = parseFloat(rawStats.pctChange) >= 0;
  const headerPrimaryValue = isDrawdown
    ? `${formatChartValue(rawStats.minVal, unit, true, unit === '$' ? 2 : 1)} Max DD`
    : isPnl
    ? `${formatChartValue(rawStats.avgPnl, unit, false, 2)} Avg Trade`
    : formatChartValue(rawStats.latestVal, unit, false, unit === '$' ? 2 : 1);

  const metaBadgeText = isDrawdown
    ? `Current: ${formatChartValue(rawStats.latestVal, unit, true, unit === '$' ? 2 : 1)} Pullback`
    : isPnl
    ? `${rawStats.winRate}% WR · ${rawStats.winTrades.toLocaleString()}W / ${rawStats.lossTrades.toLocaleString()}L`
    : unit === '%'
    ? `${rawStats.latestVal > 0 ? '+' : ''}${rawStats.latestVal.toLocaleString()}% Yield`
    : `${isPositive ? '+' : ''}${rawStats.pctChange}%`;

  const isZoomed = zoom.start > 0.01 || zoom.end < 0.99;

  return (
    <div ref={containerRef} className="w-full select-none">
      {/* Row 1: Unified Elevated White Capsule Tabs & Period Pills */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        {headerTabs ? <div className="flex items-center">{headerTabs}</div> : <div />}

        <div className="inline-flex items-center p-1 rounded-full bg-background-200/80 border border-background-300/60">
          {DATE_RANGE_OPTIONS.map((r) => {
            const isActive = activeRange === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setInternalRange(r);
                  setZoom({ start: 0, end: 1 });
                  if (onPeriodChange) {
                    onPeriodChange(r);
                  } else {
                    const rangeMap: Record<string, number> = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365, All: 9999 };
                    const days = rangeMap[r] ?? 9999;
                    const fraction = Math.min(1, days / Math.max(1, data.length));
                    setZoom({ start: 1 - fraction, end: 1 });
                  }
                }}
                className={`px-3 py-1 text-[11px] font-semibold rounded-full transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-background-50 [.theme-dark_&]:bg-background-100 [.theme-amoled_&]:bg-background-200 text-primary-600 [.theme-dark_&]:text-primary-400 [.theme-amoled_&]:text-primary-300 shadow-sm border border-primary-500/25 [.theme-amoled_&]:border-primary-400/30'
                    : 'text-foreground-500 hover:text-foreground-200 border border-transparent'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Clean Institutional Header & Live Hover Readout */}
      <div className="flex items-end justify-between mb-3 flex-wrap gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground-500">
            {title}
          </h3>

          {hoveredPoint ? (
            <div className="flex items-center gap-2.5 mt-1 flex-wrap">
              <span className="text-lg font-bold text-foreground-50 font-heading tabular-nums tracking-tight">
                {formatChartValue(hoveredPoint.value, unit, isDrawdown, unit === '$' || isPnl ? 2 : 1)}
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-background-200/70 text-foreground-300 border border-background-300/50">
                {hoveredPoint.date}
                {hoveredPoint.symbol && !hoveredPoint.isAggregated ? ` · ${hoveredPoint.symbol}` : ''}
              </span>
              {isPnl && hoveredPoint.isAggregated && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-background-200/70 border border-background-300/50 inline-flex items-center gap-1.5">
                  <span className="text-accent-500">
                    {formatChartValue(hoveredPoint.winSum, unit, false, 1)} ({hoveredPoint.wins}W)
                  </span>
                  <span className="text-foreground-400">/</span>
                  <span className="text-danger-500">
                    {formatChartValue(hoveredPoint.lossSum, unit, false, 1)} ({hoveredPoint.losses}L)
                  </span>
                </span>
              )}
              {isPnl && !hoveredPoint.isAggregated && (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    hoveredPoint.value >= 0
                      ? 'bg-accent-500/10 text-accent-500 border-accent-500/25'
                      : 'bg-danger-500/10 text-danger-500 border-danger-500/25'
                  }`}
                >
                  {hoveredPoint.value >= 0 ? 'WIN' : 'LOSS'}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 mt-1 flex-wrap">
              <span className="text-lg font-bold text-foreground-50 font-heading tabular-nums tracking-tight">
                {headerPrimaryValue}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-background-200/70 text-foreground-300 border border-background-300/50">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: strokeColor }}
                />
                {metaBadgeText}
              </span>
            </div>
          )}
        </div>

        {/* Subtle Zoom Controls */}
        <div className="flex items-center gap-2">
          {isZoomed ? (
            <button
              type="button"
              onClick={() => setZoom({ start: 0, end: 1 })}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1 rounded-full bg-background-50 dark:bg-background-100 text-foreground-100 border border-background-300/70 shadow-xs hover:border-primary-500/40 transition-all cursor-pointer active:scale-95"
            >
              <i className="ri-refresh-line text-xs text-primary-500" />
              <span>Reset Zoom</span>
            </button>
          ) : (
            <span className="text-[10.5px] text-foreground-400/80 hidden sm:inline-flex items-center gap-1">
              <i className="ri-drag-move-2-line text-xs" />
              Scroll or drag to zoom
            </span>
          )}
        </div>
      </div>

      {/* SVG Plot Area */}
      <div
        className="w-full overflow-hidden rounded-xl bg-background-100/35 border border-background-200/60 relative cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full cursor-crosshair block"
          style={{ height: `${height}px` }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <defs>
            <linearGradient id={`chartGrad_${safeId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stopGrad0} />
              <stop offset="65%" stopColor={stopGrad60} />
              <stop offset="100%" stopColor={stopGrad100} />
            </linearGradient>
            <linearGradient id={`winBarGrad_${safeId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(var(--accent-500))" stopOpacity="0.92" />
              <stop offset="100%" stopColor="oklch(var(--accent-500))" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id={`lossBarGrad_${safeId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(var(--danger-500))" stopOpacity="0.32" />
              <stop offset="100%" stopColor="oklch(var(--danger-500))" stopOpacity="0.92" />
            </linearGradient>
            <clipPath id={`chartClip_${safeId}`}>
              <rect x={padL} y={padT - 6} width={chartW + 4} height={chartH + 12} />
            </clipPath>
          </defs>

          {/* Clean Horizontal Grid Lines & Nice Y-Axis Labels */}
          {yGrid.map((g, i) => (
            <g key={i}>
              <line
                x1={padL}
                y1={g.y}
                x2={padL + chartW}
                y2={g.y}
                stroke="currentColor"
                strokeOpacity={g.v === 0 ? 0.25 : 0.08}
                className="text-foreground-500"
                strokeWidth="1"
                strokeDasharray={g.v === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 10}
                y={g.y + 3.5}
                fontSize="10"
                textAnchor="end"
                fill="currentColor"
                className="text-foreground-500 tabular-nums"
              >
                {formatChartValue(g.v, unit, isDrawdown, unit === '$' ? 0 : 1, true)}
              </text>
            </g>
          ))}

          {/* Main Geometry */}
          {isPnl ? (
            <g clipPath={`url(#chartClip_${safeId})`}>
              {/* Crisp Zero Baseline */}
              <line
                x1={padL}
                y1={toY(0)}
                x2={padL + chartW}
                y2={toY(0)}
                stroke="currentColor"
                strokeWidth="1"
                opacity="0.3"
                className="text-foreground-400"
              />
              {plottedData.map((d, i) => {
                const cx = toX(i);
                const zeroY = toY(0);
                const isHov = hoveredIdx === i;
                const xL = cx - barWidth / 2;
                const xR = cx + barWidth / 2;
                const gap = 1;
                const winBarH = d.winSum > 0 ? Math.max(2, zeroY - gap - toY(d.winSum)) : 0;
                const lossBarH = d.lossSum < 0 ? Math.max(2, toY(d.lossSum) - (zeroY + gap)) : 0;
                const barOpacity = hoveredIdx === null ? 1 : isHov ? 1 : 0.35;

                // Top-rounded path with razor-sharp flat base at zeroY - gap
                const yWinBase = zeroY - gap;
                const yWinTop = yWinBase - winBarH;
                const rWin = Math.min(1.8, barWidth / 2, winBarH / 2);
                const winD = winBarH > 0
                  ? `M${xL.toFixed(2)},${yWinBase.toFixed(2)} L${xL.toFixed(2)},${(yWinTop + rWin).toFixed(2)} Q${xL.toFixed(2)},${yWinTop.toFixed(2)} ${(xL + rWin).toFixed(2)},${yWinTop.toFixed(2)} L${(xR - rWin).toFixed(2)},${yWinTop.toFixed(2)} Q${xR.toFixed(2)},${yWinTop.toFixed(2)} ${xR.toFixed(2)},${(yWinTop + rWin).toFixed(2)} L${xR.toFixed(2)},${yWinBase.toFixed(2)} Z`
                  : '';

                // Bottom-rounded path with razor-sharp flat top at zeroY + gap
                const yLossBase = zeroY + gap;
                const yLossBot = yLossBase + lossBarH;
                const rLoss = Math.min(1.8, barWidth / 2, lossBarH / 2);
                const lossD = lossBarH > 0
                  ? `M${xL.toFixed(2)},${yLossBase.toFixed(2)} L${xR.toFixed(2)},${yLossBase.toFixed(2)} L${xR.toFixed(2)},${(yLossBot - rLoss).toFixed(2)} Q${xR.toFixed(2)},${yLossBot.toFixed(2)} ${(xR - rLoss).toFixed(2)},${yLossBot.toFixed(2)} L${(xL + rLoss).toFixed(2)},${yLossBot.toFixed(2)} Q${xL.toFixed(2)},${yLossBot.toFixed(2)} ${xL.toFixed(2)},${(yLossBot - rLoss).toFixed(2)} Z`
                  : '';

                return (
                  <g key={i}>
                    {isHov && (
                      <rect
                        x={cx - barSlotW / 2}
                        y={padT}
                        width={barSlotW}
                        height={chartH}
                        fill="currentColor"
                        fillOpacity="0.06"
                        className="text-foreground-400"
                      />
                    )}
                    {winD && (
                      <path
                        d={winD}
                        fill={isHov ? 'oklch(var(--accent-500))' : `url(#winBarGrad_${safeId})`}
                        fillOpacity={barOpacity}
                      />
                    )}
                    {lossD && (
                      <path
                        d={lossD}
                        fill={isHov ? 'oklch(var(--danger-500))' : `url(#lossBarGrad_${safeId})`}
                        fillOpacity={barOpacity}
                      />
                    )}
                  </g>
                );
              })}
            </g>
          ) : (
            <g clipPath={`url(#chartClip_${safeId})`}>
              {isDrawdown && (
                <line
                  x1={padL}
                  y1={toY(0)}
                  x2={padL + chartW}
                  y2={toY(0)}
                  stroke="currentColor"
                  strokeWidth="1"
                  opacity="0.25"
                  className="text-foreground-400"
                />
              )}
              <path d={areaPath} fill={`url(#chartGrad_${safeId})`} />
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isDrawdown ? '1.65' : '2'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* Crosshair & Hover Dot */}
          {crosshair && hoveredIdx !== null && hoveredIdx < plottedData.length && !isPnl && (() => {
            const ptVal = plottedData[hoveredIdx].value;
            const hx = toX(hoveredIdx);
            const hy = toY(ptVal);
            return (
              <g className="pointer-events-none" style={{ pointerEvents: 'none' }}>
                <line
                  x1={hx}
                  y1={padT}
                  x2={hx}
                  y2={padT + chartH}
                  stroke="currentColor"
                  className="text-foreground-400"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.45"
                />
                <line
                  x1={padL}
                  y1={hy}
                  x2={padL + chartW}
                  y2={hy}
                  stroke="currentColor"
                  className="text-foreground-400"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.25"
                />
                <circle cx={hx} cy={hy} r="10" fill={strokeColor} fillOpacity="0.16" />
                <circle
                  cx={hx}
                  cy={hy}
                  r="4.5"
                  fill={strokeColor}
                  stroke="var(--bg-card, #ffffff)"
                  strokeWidth="2"
                />
              </g>
            );
          })()}

          {/* X-Axis Ticks with Year */}
          {xTicks.map((t, i) => (
            <text
              key={i}
              x={toX(t.idx)}
              y={padT + chartH + 20}
              fontSize="10"
              textAnchor={t.anchor}
              fill="currentColor"
              className="text-foreground-500 font-medium"
            >
              {t.label}
            </text>
          ))}

          {/* Floating Crosshair Card Tooltip */}
          {hoveredIdx !== null && hoveredIdx < plottedData.length && (() => {
            const pt = plottedData[hoveredIdx];
            const x = toX(hoveredIdx);
            const anchorY = isPnl
              ? toY(pt.winSum > Math.abs(pt.lossSum) ? pt.winSum : pt.lossSum)
              : toY(pt.value);
            const isWin = pt.value >= 0;
            const hasSubRow = isPnl && pt.isAggregated && pt.count > 1;
            const tipW = hasSubRow ? 214 : 168;
            const tipH = hasSubRow ? 66 : 48;

            let tipX = x > padL + chartW * 0.55 ? x - tipW - 14 : x + 14;
            tipX = Math.max(padL + 6, Math.min(w - padR - tipW - 4, tipX));
            let tipY = anchorY < padT + tipH + 10 ? anchorY + 12 : anchorY - tipH - 10;
            tipY = Math.max(padT + 4, Math.min(padT + chartH - tipH - 4, tipY));

            const valColor = isPnl
              ? isWin
                ? 'oklch(var(--accent-500))'
                : 'oklch(var(--danger-500))'
              : isDrawdown
              ? 'oklch(var(--danger-500))'
              : strokeColor;

            return (
              <g className="pointer-events-none" style={{ pointerEvents: 'none' }}>
                <rect
                  x={tipX}
                  y={tipY}
                  width={tipW}
                  height={tipH}
                  rx="10"
                  fill="var(--bg-card, #ffffff)"
                  stroke="currentColor"
                  strokeOpacity="0.16"
                  className="text-foreground-400"
                  strokeWidth="1"
                  filter="drop-shadow(0 6px 14px rgba(0,0,0,0.12))"
                />
                <text x={tipX + 12} y={tipY + 18} fontSize="10.5" fontWeight="600" fill="currentColor" className="text-foreground-400">
                  {pt.date}{pt.symbol && !pt.isAggregated ? ` · ${pt.symbol}` : ''}
                </text>
                <text x={tipX + 12} y={tipY + 36} fontSize="13" fontWeight="700" fill={valColor}>
                  {hasSubRow ? 'Net ' : ''}
                  {formatChartValue(pt.value, unit, isDrawdown, unit === '$' || isPnl ? 2 : 1)}
                  {isPnl && !pt.isAggregated ? (isWin ? ' (Win)' : ' (Loss)') : ''}
                </text>
                {hasSubRow && (
                  <text x={tipX + 12} y={tipY + 54} fontSize="10" fontWeight="600">
                    <tspan fill="oklch(var(--accent-500))">
                      {formatChartValue(pt.winSum, unit, false, 1)} ({pt.wins}W)
                    </tspan>
                    <tspan fill="currentColor" className="text-foreground-400"> / </tspan>
                    <tspan fill="oklch(var(--danger-500))">
                      {formatChartValue(pt.lossSum, unit, false, 1)} ({pt.losses}L)
                    </tspan>
                  </text>
                )}
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Minimalist Sleek Bottom Zoom Scrubber */}
      <div
        ref={scrubberTrackRef}
        className="mt-2.5 relative h-5 flex items-center px-1.5 select-none cursor-pointer"
        title="Click anywhere to jump, or drag circular knobs to zoom/pan"
        onPointerDown={(e) => {
          if (e.target === scrubberTrackRef.current) {
            const rect = scrubberTrackRef.current.getBoundingClientRect();
            if (rect.width <= 0) return;
            const clickFraction = (e.clientX - rect.left) / rect.width;
            const currentSpan = zoom.end - zoom.start;
            let newStart = clickFraction - currentSpan / 2;
            let newEnd = clickFraction + currentSpan / 2;
            if (newStart < 0) {
              newStart = 0;
              newEnd = currentSpan;
            } else if (newEnd > 1) {
              newEnd = 1;
              newStart = 1 - currentSpan;
            }
            setZoom({ start: +newStart.toFixed(4), end: +newEnd.toFixed(4) });
          }
        }}
      >
        {/* Ultra-thin Track Groove (Segmented around transparent knobs so lines never cut inside rings) */}
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1 rounded-l-full bg-background-200/90 pointer-events-none"
          style={{
            left: '0px',
            width: `max(0px, calc(${zoom.start * 100}% - 6px))`,
          }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1 bg-background-200/90 overflow-hidden pointer-events-none"
          style={{
            left: `calc(${zoom.start * 100}% + 6px)`,
            width: `max(0px, calc(${(zoom.end - zoom.start) * 100}% - 12px))`,
          }}
        >
          <div className="w-full h-full" style={{ background: sliderActiveSpan }} />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1 rounded-r-full bg-background-200/90 pointer-events-none"
          style={{
            left: `calc(${zoom.end * 100}% + 6px)`,
            width: `max(0px, calc(${(1 - zoom.end) * 100}% - 6px))`,
          }}
        />

        {/* Center Draggable Active Window */}
        <div
          className="absolute h-3.5 rounded-full cursor-grab active:cursor-grabbing hover:bg-foreground-400/5 transition-colors"
          style={{
            left: `calc(${zoom.start * 100}% + 7px)`,
            width: `max(0px, calc(${(zoom.end - zoom.start) * 100}% - 14px))`,
            zIndex: 1,
          }}
          title="Drag to scroll chart time range"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            dragStateRef.current = {
              isDragging: true,
              type: 'pan',
              startX: e.clientX,
              zoomStart: zoom.start,
              zoomEnd: zoom.end,
            };
          }}
        />

        {/* Sleek Circular Hollow Grip Knobs (100% Transparent Inside) */}
        {(['left', 'right'] as const).map((side) => {
          const pct = side === 'left' ? zoom.start : zoom.end;
          return (
            <div
              key={side}
              className="absolute w-3.5 h-3.5 rounded-full cursor-ew-resize shadow-sm transition-transform hover:scale-125 active:scale-95 bg-transparent"
              style={{
                left: `calc(${pct * 100}% - 7px)`,
                top: '50%',
                transform: 'translateY(-50%)',
                border: `2px solid ${strokeColor}`,
                zIndex: 3,
                touchAction: 'none',
              }}
              title={side === 'left' ? 'Drag to adjust start date' : 'Drag to adjust end date'}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                dragStateRef.current = {
                  isDragging: true,
                  type: side,
                  startX: e.clientX,
                  zoomStart: zoom.start,
                  zoomEnd: zoom.end,
                };
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
