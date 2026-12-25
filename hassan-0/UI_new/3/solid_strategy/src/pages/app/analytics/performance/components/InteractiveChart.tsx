import { useState, useRef, useCallback, useEffect } from 'react';

interface DataPoint {
  date: string;
  value: number;
  pnl?: number;
}

interface InteractiveChartProps {
  data: DataPoint[];
  color?: string;
  title?: string;
  height?: number;
  showPnl?: boolean;
}

const DATE_RANGE_OPTIONS = ['1W', '1M', '3M', '6M', '1Y', 'All'];

export default function InteractiveChart({
  data,
  color = '#4F7CFF',
  title = 'Equity Curve',
  height = 260,
  showPnl = false,
}: InteractiveChartProps) {
  const [activeRange, setActiveRange] = useState('1Y');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState({ start: 0, end: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragType, setDragType] = useState<'left' | 'right' | 'pan' | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartZoom, setDragStartZoom] = useState({ start: 0, end: 1 });
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const w = 800;
  const h = height;
  const padL = 56;
  const padR = 20;
  const padT = 16;
  const padB = 36;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  const filteredData = useCallback(() => {
    const startIdx = Math.floor(zoom.start * data.length);
    const endIdx = Math.ceil(zoom.end * data.length);
    return data.slice(startIdx, endIdx);
  }, [data, zoom]);

  const visibleData = filteredData();

  const maxV = Math.max(...visibleData.map((d) => d.value));
  const minV = Math.min(...visibleData.map((d) => d.value));
  const range = maxV - minV || 1;

  const toX = (i: number) => padL + (i / (visibleData.length - 1)) * chartW;
  const toY = (v: number) => padT + chartH - ((v - minV) / range) * chartH;

  const linePath = visibleData
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(d.value).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L${toX(visibleData.length - 1)},${padT + chartH} L${toX(0)},${padT + chartH} Z`;

  // Y-axis grid lines
  const ySteps = 5;
  const yGrid = Array.from({ length: ySteps }, (_, i) => {
    const v = minV + (range / (ySteps - 1)) * i;
    const y = toY(v);
    return { y, v };
  });

  // X-axis labels
  const xLabels = visibleData
    .filter((_, i) => i % Math.max(1, Math.floor(visibleData.length / 6)) === 0)
    .map((d, _, arr) => ({ date: d.date }));

  const getHoveredFromX = useCallback(
    (clientX: number) => {
      if (!svgRef.current) return null;
      const rect = svgRef.current.getBoundingClientRect();
      const svgX = ((clientX - rect.left) / rect.width) * w;
      if (svgX < padL || svgX > padL + chartW) return null;
      const frac = (svgX - padL) / chartW;
      const idx = Math.round(frac * (visibleData.length - 1));
      return Math.max(0, Math.min(visibleData.length - 1, idx));
    },
    [visibleData.length, chartW, w]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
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

  // Zoom scroll
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.05 : -0.05;
      setZoom((z) => {
        const span = z.end - z.start;
        const newSpan = Math.max(0.1, Math.min(1, span + delta));
        const center = (z.start + z.end) / 2;
        const newStart = Math.max(0, center - newSpan / 2);
        const newEnd = Math.min(1, newStart + newSpan);
        return { start: newStart, end: newEnd };
      });
    },
    []
  );

  const hoveredPoint = hoveredIdx !== null ? visibleData[hoveredIdx] : null;
  const pctChange =
    visibleData.length > 1
      ? (((visibleData[visibleData.length - 1].value - visibleData[0].value) / visibleData[0].value) * 100).toFixed(2)
      : '0.00';
  const isPositive = parseFloat(pctChange) >= 0;

  return (
    <div ref={containerRef} className="w-full select-none">
      {/* Chart header */}
      <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h3>
          {hoveredPoint ? (
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                ${hoveredPoint.value.toLocaleString()}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-md font-medium" style={{ background: 'var(--bg-page)', color: 'var(--text-muted)' }}>
                {hoveredPoint.date}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                ${visibleData[visibleData.length - 1]?.value.toLocaleString() ?? '—'}
              </span>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                style={{
                  background: isPositive ? 'rgba(0,230,118,0.1)' : 'rgba(255,77,109,0.1)',
                  color: isPositive ? '#00E676' : '#FF4D6D',
                }}
              >
                {isPositive ? '+' : ''}{pctChange}%
              </span>
            </div>
          )}
        </div>

        {/* Date range buttons */}
        <div className="flex items-center gap-1 rounded-xl p-1" style={{ background: 'var(--bg-page)', border: '1px solid var(--bg-border)' }}>
          {DATE_RANGE_OPTIONS.map((r) => (
            <button
              key={r}
              onClick={() => {
                setActiveRange(r);
                const rangeMap: Record<string, number> = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365, All: 9999 };
                const days = rangeMap[r] ?? 9999;
                const fraction = Math.min(1, days / data.length);
                setZoom({ start: 1 - fraction, end: 1 });
              }}
              className="px-3 py-1 text-[11px] font-semibold rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap"
              style={{
                background: activeRange === r ? '#4F7CFF' : 'transparent',
                color: activeRange === r ? 'white' : 'var(--text-muted)',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Zoom hint */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
          <i className="ri-zoom-in-line mr-1" />
          Scroll to zoom · Drag handles to resize · Hover for crosshair
        </span>
        {zoom.start > 0.01 || zoom.end < 0.99 ? (
          <button
            onClick={() => setZoom({ start: 0, end: 1 })}
            className="text-[10px] px-2 py-0.5 rounded-md transition-colors cursor-pointer"
            style={{ background: 'rgba(79,124,255,0.12)', color: '#8CA8FF' }}
          >
            Reset zoom
          </button>
        ) : null}
      </div>

      {/* SVG Chart */}
      <div
        className="w-full overflow-hidden rounded-xl"
        style={{ background: 'var(--bg-page)', border: '1px solid var(--bg-border)' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full"
          style={{ height: `${height}px`, cursor: 'crosshair' }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onWheel={handleWheel}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`chartGrad-${title}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.2" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
            <clipPath id={`chartClip-${title}`}>
              <rect x={padL} y={padT} width={chartW} height={chartH + 1} />
            </clipPath>
          </defs>

          {/* Grid lines */}
          {yGrid.map((g, i) => (
            <g key={i}>
              <line
                x1={padL}
                y1={g.y}
                x2={padL + chartW}
                y2={g.y}
                stroke="var(--bg-border)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={g.y + 4}
                fontSize="10"
                textAnchor="end"
                fill="var(--text-muted)"
              >
                ${g.v.toLocaleString()}
              </text>
            </g>
          ))}

          {/* Area + line */}
          <g clipPath={`url(#chartClip-${title})`}>
            <path d={areaPath} fill={`url(#chartGrad-${title})`} />
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Hovered point */}
            {hoveredIdx !== null && hoveredIdx < visibleData.length && (
              <g>
                <circle
                  cx={toX(hoveredIdx)}
                  cy={toY(visibleData[hoveredIdx].value)}
                  r="5"
                  fill={color}
                  stroke="var(--bg-card)"
                  strokeWidth="2"
                />
                <circle
                  cx={toX(hoveredIdx)}
                  cy={toY(visibleData[hoveredIdx].value)}
                  r="10"
                  fill={color}
                  fillOpacity="0.15"
                />
              </g>
            )}
          </g>

          {/* X-axis labels */}
          {visibleData
            .filter((_, i) => i % Math.max(1, Math.floor(visibleData.length / 7)) === 0)
            .map((d, i) => {
              const fullIdx = visibleData.indexOf(d);
              return (
                <text
                  key={i}
                  x={toX(fullIdx)}
                  y={padT + chartH + 22}
                  fontSize="10"
                  textAnchor="middle"
                  fill="var(--text-muted)"
                >
                  {d.date.slice(0, 6)}
                </text>
              );
            })}

          {/* Crosshair */}
          {crosshair && hoveredIdx !== null && (
            <g>
              <line
                x1={toX(hoveredIdx)}
                y1={padT}
                x2={toX(hoveredIdx)}
                y2={padT + chartH}
                stroke={color}
                strokeWidth="1"
                strokeDasharray="4,4"
                opacity="0.5"
              />
              <line
                x1={padL}
                y1={toY(visibleData[hoveredIdx]?.value ?? 0)}
                x2={padL + chartW}
                y2={toY(visibleData[hoveredIdx]?.value ?? 0)}
                stroke={color}
                strokeWidth="1"
                strokeDasharray="4,4"
                opacity="0.3"
              />
            </g>
          )}

          {/* Tooltip */}
          {hoveredIdx !== null && hoveredIdx < visibleData.length && (() => {
            const pt = visibleData[hoveredIdx];
            const x = toX(hoveredIdx);
            const y = toY(pt.value);
            const tipW = 130;
            const tipH = 48;
            const tipX = x + padL > w - tipW - 10 ? x - tipW - 8 : x + 8;
            const tipY = Math.max(padT, y - tipH / 2);
            return (
              <g>
                <rect
                  x={tipX}
                  y={tipY}
                  width={tipW}
                  height={tipH}
                  rx="8"
                  fill="var(--bg-card)"
                  stroke="var(--bg-border-medium)"
                  strokeWidth="1"
                />
                <text x={tipX + 10} y={tipY + 16} fontSize="11" fontWeight="600" fill="var(--text-primary)">
                  {pt.date}
                </text>
                <text x={tipX + 10} y={tipY + 34} fontSize="12" fontWeight="700" fill={color}>
                  ${pt.value.toLocaleString()}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Zoom scrubber */}
      <div className="mt-2 relative h-8 flex items-center">
        <div
          className="w-full h-1.5 rounded-full relative overflow-hidden"
          style={{ background: 'var(--bg-border-medium)' }}
        >
          <div
            className="absolute h-full rounded-full"
            style={{
              left: `${zoom.start * 100}%`,
              width: `${(zoom.end - zoom.start) * 100}%`,
              background: color,
              opacity: 0.4,
            }}
          />
        </div>
        {/* Drag handles */}
        {['left', 'right'].map((side) => {
          const pct = side === 'left' ? zoom.start : zoom.end;
          return (
            <div
              key={side}
              className="absolute w-3 h-4 rounded cursor-ew-resize flex items-center justify-center"
              style={{
                left: `calc(${pct * 100}% - 6px)`,
                top: '50%',
                transform: 'translateY(-50%)',
                background: color,
                border: '2px solid var(--bg-card)',
                zIndex: 2,
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                setIsDragging(true);
                setDragType(side as 'left' | 'right');
                setDragStartX(e.clientX);
                setDragStartZoom({ ...zoom });
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

// Global mouse drag handling for zoom handles
// eslint-disable-next-line react-refresh/only-export-components
export function useChartDragHandler(
  isDragging: boolean,
  setIsDragging: (v: boolean) => void,
  dragType: string | null,
  dragStartX: number,
  dragStartZoom: { start: number; end: number },
  setZoom: (v: { start: number; end: number }) => void,
  containerRef: React.RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragStartX) / rect.width;
      if (dragType === 'left') {
        const newStart = Math.max(0, Math.min(dragStartZoom.end - 0.1, dragStartZoom.start + dx));
        setZoom({ start: newStart, end: dragStartZoom.end });
      } else if (dragType === 'right') {
        const newEnd = Math.min(1, Math.max(dragStartZoom.start + 0.1, dragStartZoom.end + dx));
        setZoom({ start: dragStartZoom.start, end: newEnd });
      }
    };
    const handleUp = () => setIsDragging(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [isDragging, dragType, dragStartX, dragStartZoom, setZoom, setIsDragging, containerRef]);
}