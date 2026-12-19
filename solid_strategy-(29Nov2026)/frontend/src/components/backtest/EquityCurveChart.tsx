'use client';

import { useMemo, useState } from 'react';
import {
  ComposedChart, Area, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';
import { fmt, colors } from '@/lib/utils';
import { AreaChart as AreaIcon, ArrowUpRight, ArrowDownRight, Award, Timer, Activity, Settings } from 'lucide-react';

interface DailyPnl {
  date: string;
  pnl_usd: number;
  trades: number;
  wins: number;
  losses: number;
}

interface EquityCurveChartProps {
  dailyData: DailyPnl[];
  accountSize: number;
  isTradeHistory?: boolean;
}

const CustomTooltip = ({ active, payload, isTradeHistory }: any) => {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  const pnl = data.cumulative_pnl;
  return (
    <div style={{
      background: 'rgba(17, 24, 39, 0.95)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: 12,
      padding: '12px 16px',
      fontSize: 11,
      boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
    }}>
      <div style={{ fontWeight: 700, color: 'rgba(255, 255, 255, 0.6)', marginBottom: 6 }}>{data.date}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div>
          <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>Cumulative P&L: </span>
          <span style={{
            color: colors.pnl(pnl),
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
          }}>
            {pnl >= 0 ? '+' : ''}{fmt.usd(pnl)}
          </span>
        </div>
        {!isTradeHistory && (
          <div>
            <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>Account Equity: </span>
            <span style={{
              color: '#ffffff',
              fontWeight: 800,
              fontFamily: 'var(--font-mono)',
            }}>
              {fmt.usd(data.equity)}
            </span>
          </div>
        )}
        <div style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.4)', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: 4, marginTop: 4 }}>
          Daily P&L: <span style={{ color: colors.pnl(data.pnl_usd), fontWeight: 700 }}>{data.pnl_usd >= 0 ? '+' : ''}{fmt.usd(data.pnl_usd)}</span>
        </div>
      </div>
    </div>
  );
};

export function EquityCurveChart({ dailyData, accountSize, isTradeHistory = false }: EquityCurveChartProps) {
  // Chart appearance state controls
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [showGrid, setShowGrid] = useState<boolean>(true);

  const chartData = useMemo(() => {
    let cumulative = 0;
    return dailyData.map((d) => {
      cumulative += d.pnl_usd;
      return {
        date: d.date,
        pnl_usd: d.pnl_usd,
        cumulative_pnl: Math.round(cumulative * 100) / 100,
        equity: Math.round((accountSize + cumulative) * 100) / 100,
      };
    });
  }, [dailyData, accountSize]);

  const metrics = useMemo(() => {
    if (!chartData.length) {
      return {
        peakProfit: 0,
        lowestDip: 0,
        highsHit: 0,
        longestRecovery: 0,
        posDays: 0,
        negDays: 0,
        flatDays: 0,
        posPct: 0,
        negPct: 0,
        flatPct: 0,
      };
    }

    const pnlValues = chartData.map(d => d.cumulative_pnl);
    const peakProfit = Math.max(...pnlValues, 0);
    const lowestDip = Math.min(...pnlValues, 0);

    // Calculate Highs hit
    let runningMax = 0;
    let highsHit = 0;
    chartData.forEach(d => {
      if (d.cumulative_pnl > runningMax) {
        runningMax = d.cumulative_pnl;
        highsHit++;
      }
    });

    // Calculate longest recovery time in days
    let lastPeakIndex = 0;
    let lastPeakValue = 0;
    const recoveryDurations: number[] = [];

    for (let i = 0; i < chartData.length; i++) {
      const val = chartData[i].cumulative_pnl;
      if (val >= lastPeakValue) {
        if (i > lastPeakIndex) {
          const start = new Date(chartData[lastPeakIndex].date);
          const end = new Date(chartData[i].date);
          const diffDays = Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
          recoveryDurations.push(diffDays);
        }
        lastPeakValue = val;
        lastPeakIndex = i;
      }
    }

    const longestRecovery = recoveryDurations.length ? Math.max(...recoveryDurations) : 0;

    // Calculate positive / negative days
    const posDays = dailyData.filter(d => d.pnl_usd > 0).length;
    const negDays = dailyData.filter(d => d.pnl_usd < 0).length;
    const flatDays = dailyData.filter(d => d.pnl_usd === 0).length;
    const total = dailyData.length;

    const posPct = total > 0 ? (posDays / total) * 100 : 0;
    const negPct = total > 0 ? (negDays / total) * 100 : 0;
    const flatPct = total > 0 ? (flatDays / total) * 100 : 0;

    return {
      peakProfit,
      lowestDip,
      highsHit,
      longestRecovery,
      posDays,
      negDays,
      flatDays,
      posPct,
      negPct,
      flatPct,
    };
  }, [chartData, dailyData]);

  // Calculate dynamic baseline split offset for green/red gradient
  // Declared before early return to satisfy React Hooks rules (hooks must not be conditional).
  const off = useMemo(() => {
    if (!chartData.length) return 1;
    const pnlValues = chartData.map(d => d.cumulative_pnl);
    const dataMax = Math.max(...pnlValues, 0);
    const dataMin = Math.min(...pnlValues, 0);

    if (dataMax > 0 && dataMin < 0) {
      return dataMax / (dataMax - dataMin);
    }
    return dataMax > 0 ? 1 : 0;
  }, [chartData]);

  if (!dailyData.length) {
    return (
      <div className="card" style={{ padding: 30, textAlign: 'center', color: 'var(--text-muted)' }}>
        No historical breakdown data available to calculate cumulative equity curve.
      </div>
    );
  }

  // Active theme configuration (Standard Brand Emerald Green)
  const activeColor = '#22c55e';
  const activeShadow = 'rgba(34, 197, 94, 0.2)';

  const formatXAxis = (tickItem: string) => {
    try {
      const date = new Date(tickItem);
      if (isNaN(date.getTime())) return tickItem;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[date.getMonth()]} '${String(date.getFullYear()).substring(2)}`;
    } catch {
      return tickItem;
    }
  };

  const formatYAxis = (value: number) => {
    const absVal = Math.abs(value);
    let formatted = '';
    if (absVal >= 1000000) {
      formatted = `${(value / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    } else if (absVal >= 1000) {
      formatted = `${(value / 1000).toFixed(0)}K`;
    } else {
      formatted = `${value.toFixed(0)}`;
    }
    return `${value >= 0 ? '' : '-'}$${formatted}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <style>{`
        .premium-hover-card {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
        }
        .premium-hover-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35) !important;
          border-color: rgba(255, 255, 255, 0.12) !important;
        }
      `}</style>

      {/* ── METRICS GRID ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        
        {/* Peak Profit Card */}
        <div
          style={{
            padding: '18px 22px',
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.02) 0%, rgba(255, 255, 255, 0.01) 100%)',
            border: '1px solid rgba(34, 197, 94, 0.12)',
            borderRadius: 14,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
          }}
          className="premium-hover-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Peak Profit</span>
            <div style={{ padding: 5, borderRadius: 8, background: 'rgba(34, 197, 94, 0.08)', color: 'var(--profit)' }}>
              <ArrowUpRight size={14} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--profit)', marginTop: 8 }}>
            +${metrics.peakProfit.toFixed(2)}
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Highest account peak reached
          </div>
        </div>

        {/* Lowest Trough Card */}
        <div
          style={{
            padding: '18px 22px',
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.02) 0%, rgba(255, 255, 255, 0.01) 100%)',
            border: '1px solid rgba(239, 68, 68, 0.12)',
            borderRadius: 14,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
          }}
          className="premium-hover-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Lowest Trough</span>
            <div style={{ padding: 5, borderRadius: 8, background: 'rgba(239, 68, 68, 0.08)', color: 'var(--loss)' }}>
              <ArrowDownRight size={14} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'var(--font-mono)', color: metrics.lowestDip < 0 ? 'var(--loss)' : 'var(--text-primary)', marginTop: 8 }}>
            {metrics.lowestDip < 0 ? '' : '+'}${metrics.lowestDip.toFixed(2)}
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Maximum drawdown trough
          </div>
        </div>

        {/* Highs Hit Card */}
        <div
          style={{
            padding: '18px 22px',
            position: 'relative',
            overflow: 'hidden',
            background: `linear-gradient(135deg, ${activeColor}03 0%, rgba(255, 255, 255, 0.01) 100%)`,
            border: `1px solid ${activeColor}20`,
            borderRadius: 14,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
          }}
          className="premium-hover-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Highs Hit</span>
            <div style={{ padding: 5, borderRadius: 8, background: `${activeColor}10`, color: activeColor, transition: 'all 0.3s ease' }}>
              <Award size={14} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'var(--font-mono)', color: activeColor, transition: 'color 0.3s ease', marginTop: 8 }}>
            {metrics.highsHit} <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>times</span>
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4 }}>
            All-time high equity breaks
          </div>
        </div>

        {/* Max Drawdown Recovery Card */}
        <div
          style={{
            padding: '18px 22px',
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.02) 0%, rgba(255, 255, 255, 0.01) 100%)',
            border: '1px solid rgba(245, 158, 11, 0.12)',
            borderRadius: 14,
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
          }}
          className="premium-hover-card"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Drawdown Recovery</span>
            <div style={{ padding: 5, borderRadius: 8, background: 'rgba(245, 158, 11, 0.08)', color: '#f59e0b' }}>
              <Timer size={14} />
            </div>
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#f59e0b', marginTop: 8 }}>
            {metrics.longestRecovery} <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>days</span>
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4 }}>
            Longest time to recover peak
          </div>
        </div>

      </div>

      {/* ── CUMULATIVE PNL CHART CARD ── */}
      <div className="card" style={{ padding: '20px 24px', borderRadius: 16 }}>
        
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
          paddingBottom: 14,
          marginBottom: 16
        }}>
          {/* Left: Title & Subtitle */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 24,
                height: 24,
                borderRadius: 6,
                background: 'rgba(34, 197, 94, 0.08)',
                color: '#22c55e',
              }}>
                <AreaIcon size={13} />
              </div>
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                Cumulative Equity & Growth Curve
              </span>
            </div>
            <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
              Historical equity performance and drawdown progression
            </span>
          </div>

          {/* Right: Controls & Final Size */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            {/* Style Selector */}
            <div style={{
              display: 'flex',
              background: 'rgba(0, 0, 0, 0.3)',
              padding: 2,
              borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.03)'
            }}>
              {[
                { id: 'area', label: 'Gradient Area' },
                { id: 'bar', label: 'Growth Bar' }
              ].map(type => {
                const isActive = chartType === type.id;
                return (
                  <button
                    key={type.id}
                    onClick={() => setChartType(type.id as any)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 4,
                      fontSize: 9.5,
                      fontWeight: isActive ? 800 : 600,
                      border: 'none',
                      background: isActive ? 'rgba(34, 197, 94, 0.08)' : 'transparent',
                      color: isActive ? '#22c55e' : 'var(--text-muted)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {type.label}
                  </button>
                );
              })}
            </div>

            {/* Grid Toggle Button */}
            <button
              type="button"
              onClick={() => setShowGrid(!showGrid)}
              title="Toggle Grid Lines"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                borderRadius: 6,
                border: `1px solid ${showGrid ? 'rgba(34, 197, 94, 0.2)' : 'rgba(255,255,255,0.04)'}`,
                background: showGrid ? 'rgba(34, 197, 94, 0.06)' : 'rgba(0, 0, 0, 0.2)',
                color: showGrid ? '#22c55e' : 'var(--text-muted)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
              </svg>
            </button>

            {/* Metric Badge */}
            <div style={{
              background: 'rgba(34, 197, 94, 0.04)',
              border: '1px solid rgba(34, 197, 94, 0.12)',
              borderRadius: 6,
              padding: '4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              height: 28,
            }}>
              <span style={{ fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {isTradeHistory ? 'Net P&L' : 'Final Equity'}
              </span>
              <span style={{
                color: '#22c55e',
                fontFamily: 'var(--font-mono)',
                fontWeight: 900,
                fontSize: 11.5,
                textShadow: '0 0 8px rgba(34, 197, 94, 0.2)'
              }}>
                {fmt.usd(isTradeHistory ? (chartData[chartData.length - 1]?.cumulative_pnl || 0) : accountSize + (chartData[chartData.length - 1]?.cumulative_pnl || 0))}
              </span>
            </div>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
            <defs>
              <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
                {/* Positive (Green) area */}
                <stop offset="0%" stopColor="#22c55e" stopOpacity={0.15} />
                <stop offset={off} stopColor="#22c55e" stopOpacity={0.01} />
                {/* Negative (Red) area */}
                <stop offset={off} stopColor="#ef4444" stopOpacity={0.01} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity={0.15} />
              </linearGradient>
              <linearGradient id="splitStroke" x1="0" y1="0" x2="0" y2="1">
                <stop offset={off} stopColor="#22c55e" stopOpacity={1} />
                <stop offset={off} stopColor="#ef4444" stopOpacity={1} />
              </linearGradient>
            </defs>

            {showGrid && <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />}
            
            <XAxis
              dataKey="date"
              tick={{ fontSize: 9, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatXAxis}
              minTickGap={60}
            />
            <YAxis
              tick={{ fontSize: 9, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
              tickFormatter={formatYAxis}
              axisLine={false}
              tickLine={false}
              width={54}
            />
            
            <Tooltip content={<CustomTooltip isTradeHistory={isTradeHistory} />} />

            {/* ── ZERO BASELINE REFERENCE LINE ── */}
            <ReferenceLine
              y={0}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth={1}
              strokeDasharray="3 3"
            />

            {chartType === 'area' && (
              <Area
                type="monotone"
                dataKey="cumulative_pnl"
                stroke="url(#splitStroke)"
                strokeWidth={1.5}
                fillOpacity={1}
                fill="url(#splitColor)"
              />
            )}

            {chartType === 'bar' && (
              <Bar
                dataKey="cumulative_pnl"
                radius={[3, 3, 0, 0]}
              >
                {chartData.map((entry, index) => {
                  const color = entry.cumulative_pnl >= 0 ? '#22c55e' : '#ef4444';
                  return <Cell key={`cell-${index}`} fill={color} />;
                })}
              </Bar>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── WIN/LOSS DAYS PERCENTAGE BAR ── */}
      <div className="card" style={{ padding: '20px 24px', borderRadius: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={14} color={activeColor} style={{ transition: 'color 0.3s ease' }} />
            <span style={{ fontSize: 13, fontWeight: 800 }}>Daily Performance Ratio (Profit vs Loss Days)</span>
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>
            Total Days analyzed: {dailyData.length}
          </div>
        </div>

        {/* Ratio bar */}
        <div style={{
          height: 12,
          width: '100%',
          background: 'rgba(255, 255, 255, 0.04)',
          borderRadius: 6,
          overflow: 'hidden',
          display: 'flex',
          marginBottom: 14,
          boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.4)'
        }}>
          {metrics.posPct > 0 && (
            <div style={{
              width: `${metrics.posPct}%`,
              background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
              height: '100%',
              transition: 'width 0.3s ease',
            }} title={`Profit Days: ${metrics.posDays} (${metrics.posPct.toFixed(1)}%)`} />
          )}
          {metrics.flatPct > 0 && (
            <div style={{
              width: `${metrics.flatPct}%`,
              background: '#4b5563',
              height: '100%',
              transition: 'width 0.3s ease',
            }} title={`Flat Days: ${metrics.flatDays} (${metrics.flatPct.toFixed(1)}%)`} />
          )}
          {metrics.negPct > 0 && (
            <div style={{
              width: `${metrics.negPct}%`,
              background: 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)',
              height: '100%',
              transition: 'width 0.3s ease',
            }} title={`Loss Days: ${metrics.negDays} (${metrics.negPct.toFixed(1)}%)`} />
          )}
        </div>

        {/* Legend pills */}
        <div style={{ display: 'flex', gap: 12, fontSize: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(16, 185, 129, 0.08)', padding: '5px 12px', borderRadius: 20, border: '1px solid rgba(16, 185, 129, 0.15)' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
            <span style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 800 }}>Profit Days</span>
            <span style={{ color: '#10b981', fontFamily: 'var(--font-mono)', fontWeight: 900 }}>{metrics.posDays} ({metrics.posPct.toFixed(1)}%)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(75, 85, 99, 0.08)', padding: '5px 12px', borderRadius: 20, border: '1px solid rgba(75, 85, 99, 0.15)' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4b5563' }} />
            <span style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 800 }}>Flat Days</span>
            <span style={{ color: '#9ca3af', fontFamily: 'var(--font-mono)', fontWeight: 900 }}>{metrics.flatDays} ({metrics.flatPct.toFixed(1)}%)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(239, 68, 68, 0.08)', padding: '5px 12px', borderRadius: 20, border: '1px solid rgba(239, 68, 68, 0.15)' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444' }} />
            <span style={{ color: 'rgba(255,255,255,0.7)', fontWeight: 800 }}>Loss Days</span>
            <span style={{ color: '#ef4444', fontFamily: 'var(--font-mono)', fontWeight: 900 }}>{metrics.negDays} ({metrics.negPct.toFixed(1)}%)</span>
          </div>
        </div>
      </div>

    </div>
  );
}
