import { useState, useMemo, useCallback } from 'react';
import { portfolioChartData, chartPeriods, type ChartPeriod } from './dashboardData';

export default function MainChart() {
  const [activePeriod, setActivePeriod] = useState<ChartPeriod>('1M');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const data = useMemo(() => portfolioChartData[activePeriod], [activePeriod]);
  const totalValue = data[data.length - 1]?.value ?? 0;
  const firstValue = data[0]?.value ?? 0;
  const growthPct = (((totalValue - firstValue) / firstValue) * 100).toFixed(2);
  const isGrowth = parseFloat(growthPct) >= 0;

  const width = 900;
  const height = 280;
  const pad = { top: 15, bottom: 35, left: 50, right: 15 };
  const cw = width - pad.left - pad.right;
  const ch = height - pad.top - pad.bottom;

  const maxVal = Math.max(...data.map((d) => d.value));
  const minVal = Math.min(...data.map((d) => d.value));
  const range = maxVal - minVal || 1;

  const points = data.map((d, i) => ({
    x: pad.left + (i / (data.length - 1)) * cw,
    y: pad.top + ch - ((d.value - minVal) / range) * ch,
    ...d,
  }));

  const areaPath = points.length > 0
    ? `M ${points[0].x} ${height} L ${points[0].x} ${points[0].y} ` +
      points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ') +
      ` L ${points[points.length - 1].x} ${height} Z`
    : '';

  const linePath = points.length > 0
    ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
    : '';

  const yTicks = 4;
  const yTickValues = Array.from({ length: yTicks }, (_, i) => Math.round(minVal + (range / (yTicks - 1)) * i));

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = x / rect.width;
    const idx = Math.round(ratio * (data.length - 1));
    setHoverIndex(Math.max(0, Math.min(data.length - 1, idx)));
  }, [data.length]);

  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
        <div>
          <p className="text-[11px] font-medium text-foreground-500 uppercase tracking-wider mb-1.5">Portfolio Performance</p>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-[1.65rem] font-bold text-foreground-50 tracking-tight leading-none tabular-nums">
              ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg ${isGrowth ? 'bg-accent-500/12 text-accent-400' : 'bg-danger-500/12 text-danger-400'}`}>
              <i className={`${isGrowth ? 'ri-arrow-up-line' : 'ri-arrow-down-line'} text-xs mr-0.5`} />
              {isGrowth ? '+' : ''}{growthPct}%
            </span>
            {hoverIndex !== null && (
              <span className="text-xs text-foreground-400 bg-background-200/40 px-2.5 py-0.5 rounded-lg">
                {points[hoverIndex].label}: ${points[hoverIndex].value.toLocaleString()}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 bg-background-200/30 rounded-xl p-1">
          {chartPeriods.map((p) => (
            <button
              key={p}
              onClick={() => { setActivePeriod(p); setHoverIndex(null); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                activePeriod === p
                  ? 'bg-primary-500 text-background-950'
                  : 'text-foreground-500 hover:text-foreground-300 hover:bg-background-200/40'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[180px] relative" onMouseMove={handleMouseMove} onMouseLeave={() => setHoverIndex(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(var(--accent-500) / 0.16)" />
              <stop offset="55%" stopColor="oklch(var(--accent-500) / 0.04)" />
              <stop offset="100%" stopColor="oklch(var(--accent-500) / 0)" />
            </linearGradient>
          </defs>

          {yTickValues.map((val) => {
            const y = pad.top + ch - ((val - minVal) / range) * ch;
            return (
              <g key={val}>
                <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="oklch(var(--foreground-500) / 0.05)" strokeWidth="1" strokeDasharray="4 4" />
                <text x={pad.left - 8} y={y + 3} fill="oklch(var(--foreground-500))" fontSize="10" fontFamily="Inter, sans-serif" textAnchor="end">
                  ${(val / 1000).toFixed(0)}k
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#chartGrad)" />
          <path d={linePath} fill="none" stroke="oklch(var(--accent-500))" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          {points.map((p, i) => {
            const isLast = i === points.length - 1;
            const isHovered = i === hoverIndex;
            return (
              <circle
                key={i}
                cx={p.x} cy={p.y}
                r={isLast ? 4.5 : isHovered ? 4 : 0}
                fill={isLast || isHovered ? 'oklch(var(--accent-500))' : 'none'}
                stroke={isLast || isHovered ? 'oklch(var(--background-100))' : 'none'}
                strokeWidth={2}
                className={isLast || isHovered ? '' : ''}
              />
            );
          })}

          {hoverIndex !== null && (
            <line x1={points[hoverIndex].x} y1={pad.top} x2={points[hoverIndex].x} y2={pad.top + ch} stroke="oklch(var(--foreground-500) / 0.12)" strokeWidth="1" strokeDasharray="3 3" />
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between mt-2 pt-3">
        {data.map((d, i) => {
          const isActive = hoverIndex === i || (hoverIndex === null && i === data.length - 1);
          return (
            <button
              key={d.label}
              onMouseEnter={() => setHoverIndex(i)}
              className={`text-[10px] sm:text-[11px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                isActive ? 'text-foreground-200 font-semibold' : 'text-foreground-500 hover:text-foreground-400'
              }`}
            >
              {d.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}