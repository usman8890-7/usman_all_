'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, Bot, Briefcase, CircleDollarSign, Gauge, Radio, Scale, Target, Wallet, Wifi, WifiOff } from 'lucide-react';

interface ModeSummary {
  mode: string;
  label: string;
  running_pnl_usd: number;
  running_pnl_rr?: number;
  realized_pnl_usd: number;
  total_account: number;
  open_positions: number;
  long_positions?: number;
  short_positions?: number;
  running_bots: number;
  total_bots: number;
  win_trades?: number;
  loss_trades?: number;
  win_rate?: number;
  avg_risk_reward?: number;
  exposure_usd: number;
  exposure_pct: number;
  last_trade_pnl?: number | null;
  last_trade_symbol?: string | null;
  last_trade_status?: string | null;
  market_types?: string[];
}

interface PnlCounterProps {
  runningUsd: number;
  runningRr: number;
  positions: any[];
  wsConnected: boolean;
  trades?: any[];
  bots?: any[];
  mode?: string;
  marketType?: string;
  balanceTotal?: number;
  spotBalance?: number;
  futuresBalance?: number;
  allBalances?: Record<string, Record<string, number>>;
  modeSummaries?: ModeSummary[];
}

const MODE_LABELS: Record<string, string> = {
  paper: 'Paper Trading',
  testnet: 'Demo Trading',
  live: 'Live Trading',
};

const MODE_TONES: Record<string, string> = {
  paper: 'var(--warning)',
  testnet: 'var(--accent)',
  live: 'var(--profit)',
};

function signedUsd(value: number) {
  const safe = Number(value || 0);
  const formatted = Math.abs(safe).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  });
  return `${safe >= 0 ? '+' : '-'}${formatted}`;
}

function plainUsd(value: number) {
  return Number(value || 0).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  });
}

function compactNumber(value: number) {
  return Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function PnlCounter({
  runningUsd,
  runningRr,
  positions,
  wsConnected,
  trades = [],
  bots = [],
  mode = 'paper',
  marketType = 'futures',
  balanceTotal = 0,
  spotBalance,
  futuresBalance,
  allBalances,
  modeSummaries = [],
}: PnlCounterProps) {
  const [displayUsd, setDisplayUsd] = useState(0);
  const [flash, setFlash] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const prevRef = useRef(runningUsd);

  const fallbackSummary = useMemo<ModeSummary>(() => {
    const closedTrades = trades.filter((t) => t.status === 'WIN' || t.status === 'LOSS');
    const realizedPnl = closedTrades.reduce((sum, t) => sum + Number(t.net_pnl ?? t.pnl ?? 0), 0);
    const activeBots = bots.filter((b) => b.is_running).length;
    const exposure = positions.reduce(
      (sum, p) => sum + Math.abs(Number(p.size || p.quantity || 0) * Number(p.mark_price || p.entry_price || 0)),
      0
    );
    const lastTrade = closedTrades[0];
    const wins = closedTrades.filter((t) => t.status === 'WIN').length;
    const losses = closedTrades.filter((t) => t.status === 'LOSS').length;
    const rrValues = positions
      .map((p) => Number(p.risk_reward || 0))
      .filter((value) => value > 0);

    return {
      mode,
      label: MODE_LABELS[mode] || mode,
      running_pnl_usd: runningUsd,
      running_pnl_rr: runningRr,
      realized_pnl_usd: realizedPnl,
      total_account: balanceTotal,
      open_positions: positions.length,
      long_positions: positions.filter((p) => p.side === 'LONG').length,
      short_positions: positions.filter((p) => p.side === 'SHORT').length,
      running_bots: activeBots,
      total_bots: bots.length,
      win_trades: wins,
      loss_trades: losses,
      win_rate: closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : 0,
      avg_risk_reward: rrValues.length > 0 ? rrValues.reduce((sum, value) => sum + value, 0) / rrValues.length : 0,
      exposure_usd: exposure,
      exposure_pct: balanceTotal > 0 ? (exposure / balanceTotal) * 100 : 0,
      last_trade_pnl: lastTrade ? Number(lastTrade.net_pnl ?? lastTrade.pnl ?? 0) : null,
      last_trade_symbol: lastTrade?.symbol || null,
      last_trade_status: lastTrade?.status || null,
      market_types: [marketType],
    };
  }, [balanceTotal, bots, marketType, mode, positions, runningRr, runningUsd, trades]);

  const summaries = useMemo(() => {
    const clean = modeSummaries.length > 0 ? modeSummaries : [fallbackSummary];
    const active = clean.filter((item) => (
      item.running_bots > 0
      || item.total_bots > 0
      || item.open_positions > 0
      || Number(item.win_trades || 0) + Number(item.loss_trades || 0) > 0
      || Math.abs(Number(item.running_pnl_usd || 0)) > 0.001
      || Math.abs(Number(item.realized_pnl_usd || 0)) > 0.001
    ));
    return active.length > 0 ? active : clean.filter((item) => item.mode === mode).slice(0, 1);
  }, [fallbackSummary, mode, modeSummaries]);

  // Synchronize activeIndex with selected mode
  useEffect(() => {
    const matchedIndex = summaries.findIndex((s) => s.mode === mode);
    if (matchedIndex !== -1) {
      setActiveIndex(matchedIndex);
    } else {
      setActiveIndex(0);
    }
  }, [summaries, mode]);

  // Automatic rotation to showcase stats of all active modes (restored as requested)
  useEffect(() => {
    if (summaries.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((current) => (current + 1) % summaries.length);
    }, 30000);
    return () => clearInterval(interval);
  }, [summaries.length]);

  const activeSummaryRaw = summaries[activeIndex] || fallbackSummary;
  
  // Override backend values with real-time frontend props if viewing the active mode
  const activeSummary = useMemo(() => {
    if (activeSummaryRaw.mode === mode) {
      const liveRrValues = positions
        .map((p: any) => Number(p.risk_reward || 0))
        .filter((value: number) => value > 0);
      const liveAvgRr = liveRrValues.length > 0 
        ? liveRrValues.reduce((sum: number, value: number) => sum + value, 0) / liveRrValues.length 
        : 0;
      
      const exposure = positions.reduce(
        (sum: number, p: any) => sum + Math.abs(Number(p.size || p.quantity || 0) * Number(p.mark_price || p.entry_price || 0)),
        0
      );

      return {
        ...activeSummaryRaw,
        running_pnl_usd: runningUsd,
        running_pnl_rr: runningRr,
        open_positions: positions.length,
        long_positions: positions.filter((p: any) => p.side === 'LONG' || p.direction === 'LONG').length,
        short_positions: positions.filter((p: any) => p.side === 'SHORT' || p.direction === 'SHORT').length,
        avg_risk_reward: liveAvgRr,
        exposure_usd: exposure,
        exposure_pct: balanceTotal > 0 ? (exposure / balanceTotal) * 100 : 0,
      };
    }
    return activeSummaryRaw;
  }, [activeSummaryRaw, mode, positions, runningUsd, runningRr, balanceTotal]);

  const activePnl = Number(activeSummary.running_pnl_usd || 0);
  const realizedPnl = Number(activeSummary.realized_pnl_usd || 0);
  const totalPnl = activePnl + realizedPnl;
  const color = activePnl >= 0 ? 'var(--profit)' : 'var(--loss)';
  const totalColor = totalPnl >= 0 ? 'var(--profit)' : 'var(--loss)';
  const modeTone = MODE_TONES[activeSummary.mode] || 'var(--accent)';
  const markets = (activeSummary.market_types || []).length > 0
    ? (activeSummary.market_types || []).join(' + ').toUpperCase()
    : marketType.toUpperCase();
  const wins = Number(activeSummary.win_trades || 0);
  const losses = Number(activeSummary.loss_trades || 0);
  const winRate = Number(activeSummary.win_rate || 0);
  const longPositions = Number(activeSummary.long_positions || 0);
  const shortPositions = Number(activeSummary.short_positions || 0);
  const avgRiskReward = Number(activeSummary.avg_risk_reward || 0);

  // Dynamic balance resolution based on the active rotated summary mode
  const currentMode = activeSummary.mode || mode;
  const resolvedSpot = allBalances 
    ? (allBalances[currentMode]?.spot ?? 0)
    : (spotBalance ?? 0);
  const resolvedFutures = allBalances 
    ? (allBalances[currentMode]?.futures ?? 0)
    : (futuresBalance ?? 0);

  useEffect(() => {
    if (Math.abs(activePnl - prevRef.current) < 0.001) {
      setDisplayUsd(activePnl);
      return;
    }
    setFlash(true);
    const steps = 20;
    const diff = activePnl - prevRef.current;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      setDisplayUsd(prevRef.current + (diff * step) / steps);
      if (step >= steps) {
        clearInterval(interval);
        prevRef.current = activePnl;
        setFlash(false);
      }
    }, 16);
    return () => clearInterval(interval);
  }, [activePnl]);

  const metricItems = [
    {
      label: 'Account',
      value: (() => {
        const hasSpot = resolvedSpot > 0;
        const hasFutures = resolvedFutures > 0;
        if (hasSpot && hasFutures) return plainUsd(resolvedSpot + resolvedFutures);
        return plainUsd(activeSummary.total_account);
      })(),
      sub: (() => {
        const hasSpot = resolvedSpot > 0;
        const hasFutures = resolvedFutures > 0;
        if (hasSpot && hasFutures) {
          return `S:${plainUsd(resolvedSpot)}  F:${plainUsd(resolvedFutures)}`;
        } else if (hasSpot) {
          return `Spot: ${plainUsd(resolvedSpot)}`;
        } else if (hasFutures) {
          return `Futures: ${plainUsd(resolvedFutures)}`;
        }
        return `${markets} balance`;
      })(),
      icon: Wallet,
      tone: 'var(--text-bright)',
    },
    {
      label: 'Realized P&L',
      value: signedUsd(realizedPnl),
      sub: 'closed trades total',
      icon: CircleDollarSign,
      tone: realizedPnl >= 0 ? 'var(--profit)' : 'var(--loss)',
    },
    {
      label: 'Total P&L',
      value: signedUsd(totalPnl),
      sub: 'open + closed',
      icon: Gauge,
      tone: totalColor,
    },
    {
      label: 'Trades',
      value: `${wins}W / ${losses}L`,
      sub: `${winRate.toFixed(1)}% win rate`,
      icon: BarChart3,
      tone: wins + losses > 0 ? 'var(--warning)' : 'var(--text-muted)',
    },
    {
      label: 'Open Positions',
      value: compactNumber(activeSummary.open_positions),
      sub: `${plainUsd(activeSummary.exposure_usd)} exposure`,
      icon: Briefcase,
      tone: activeSummary.open_positions > 0 ? modeTone : 'var(--text-muted)',
    },
    {
      label: 'Avg R:R',
      value: avgRiskReward > 0 ? `1:${avgRiskReward.toFixed(2)}` : 'No setup',
      sub: 'open trade profile',
      icon: Scale,
      tone: avgRiskReward > 0 ? 'var(--profit)' : 'var(--text-muted)',
    },
    {
      label: 'Bots',
      value: `${activeSummary.running_bots}/${activeSummary.total_bots}`,
      sub: 'running in this mode',
      icon: Bot,
      tone: activeSummary.running_bots > 0 ? 'var(--profit)' : 'var(--text-muted)',
    },
    {
      label: 'Side Mix',
      value: `${longPositions}L / ${shortPositions}S`,
      sub: 'long and short exposure',
      icon: Target,
      tone: longPositions + shortPositions > 0 ? modeTone : 'var(--text-muted)',
    },
  ];

  return (
    <div
      className="pnl-counter-widget"
      style={{
        padding: '14px 18px',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '3px',
          height: '100%',
          background: color,
          opacity: 0.9,
        }}
      />

      {/* ── LEFT: Running P&L Panel ── */}
      <div
        key={`pnl-${activeSummary.mode}`}
        className="pnl-counter-left"
        style={{
          transition: 'opacity 220ms ease, transform 220ms ease',
          opacity: flash ? 0.78 : 1,
          transform: flash ? 'translateY(-1px)' : 'translateY(0)',
          animation: 'pnl-panel-slide 360ms ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: modeTone, boxShadow: `0 0 10px ${modeTone}`, flexShrink: 0 }} />
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
            {activeSummary.label || MODE_LABELS[activeSummary.mode] || activeSummary.mode}
          </div>
          {summaries.length > 1 && (
            <div style={{ display: 'flex', gap: 3, marginLeft: 2, flexShrink: 0 }}>
              {summaries.map((item, index) => (
                <span
                  key={item.mode}
                  style={{
                    width: index === activeIndex ? 14 : 5,
                    height: 5,
                    borderRadius: 5,
                    background: index === activeIndex ? modeTone : 'var(--border-color)',
                    transition: 'width 240ms ease, background 240ms ease',
                  }}
                />
              ))}
            </div>
          )}
        </div>
        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>
          Running P&L (Open)
        </div>
        <div
          style={{
            fontSize: 24,
            fontWeight: 900,
            color,
            fontFamily: 'var(--font-mono)',
            whiteSpace: 'nowrap',
            animation: flash ? 'pnl-animate 0.3s ease' : 'none',
            lineHeight: 1.15,
          }}
        >
          {signedUsd(displayUsd)}
        </div>
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            R: <strong style={{ color }}>{Number(activeSummary.running_pnl_rr || 0) >= 0 ? '+' : ''}{Number(activeSummary.running_pnl_rr || 0).toFixed(2)}R</strong>
          </span>
          <span style={{ width: 1, height: 10, background: 'var(--border-color)', flexShrink: 0 }} />
          <span style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
            Exp: <strong style={{ color: 'var(--text-bright)' }}>{Number(activeSummary.exposure_pct || 0).toFixed(1)}%</strong>
          </span>
        </div>
      </div>

      {/* ── CENTER: All 8 metric boxes in one row ── */}
      <div
        key={`metrics-${activeSummary.mode}`}
        className="pnl-session-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: '1.3fr repeat(7, 1fr)',
          gap: 8,
          flex: 1,
          minWidth: 0,
          alignItems: 'stretch',
          animation: 'pnl-panel-slide 360ms ease',
        }}
      >
        {metricItems.map((item, idx) => {
          const Icon = item.icon;
          const isAccount = idx === 0;
          return (
            <div
              key={item.label}
              style={{
                border: '1px solid var(--border-color)',
                background: isAccount
                  ? 'linear-gradient(160deg, rgba(99,102,241,0.09) 0%, rgba(99,102,241,0.03) 100%)'
                  : 'linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 100%)',
                borderRadius: 9,
                padding: '10px 12px',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 5 }}>
                <div style={{ fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.label}
                </div>
                <Icon size={12} color={item.tone} style={{ flexShrink: 0 }} />
              </div>
              <div style={{ fontSize: 15, color: item.tone, fontWeight: 900, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.15 }}>
                {item.value}
              </div>
              <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.3 }}>
                {item.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── RIGHT: Last Result + Live Status ── */}
      <div
        key={`status-${activeSummary.mode}`}
        className="pnl-counter-right"
        style={{
          animation: 'pnl-panel-slide 360ms ease',
        }}
      >
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Last Result
          </div>
          <div style={{ fontSize: 14, color: Number(activeSummary.last_trade_pnl || 0) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 900, fontFamily: 'var(--font-mono)', marginTop: 3, whiteSpace: 'nowrap' }}>
            {activeSummary.last_trade_pnl == null ? 'No close' : signedUsd(Number(activeSummary.last_trade_pnl))}
          </div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 110, textAlign: 'right' }}>
            {activeSummary.last_trade_symbol || activeSummary.last_trade_status || 'waiting'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 9px',
            borderRadius: 7,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            whiteSpace: 'nowrap',
          }}
        >
          {wsConnected ? <Wifi size={11} color="var(--profit)" /> : <WifiOff size={11} color="var(--loss)" />}
          <span style={{ fontSize: 10, fontWeight: 800, color: wsConnected ? 'var(--text-bright)' : 'var(--loss)' }}>
            {wsConnected ? 'LIVE' : 'OFFLINE'}
          </span>
          {wsConnected ? <Radio size={9} color="var(--profit)" /> : <Activity size={9} color="var(--loss)" />}
        </div>
      </div>
      <style jsx>{`
        @keyframes pnl-panel-slide {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
