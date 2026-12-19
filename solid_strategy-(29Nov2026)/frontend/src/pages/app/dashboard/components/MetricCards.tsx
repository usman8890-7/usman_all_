import { useState } from 'react';
import { metricData } from './dashboardData';
import { useMarketSentiment } from '@/hooks/useMarketSentiment';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { usePortfolioHistory } from '@/hooks/usePortfolioHistory';

export default function MetricCards() {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const liveSentiment = useMarketSentiment();
  const { activeGateway, getActiveGatewayBalances } = useExchangeConnections();
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { positions, bots, journal } = useTradingEngine(mode);
  const { data: historyData } = usePortfolioHistory('1M', mode === 'live');

  const activeBalances = getActiveGatewayBalances();
  const totalLiveUsd = activeBalances.totalUsd || 0;
  const totalOpenOrders = (activeBalances.openOrders || []).length;

  // Active Spot coin holdings (e.g. XRP, ETH, ZKC, TWT) represent live active Spot positions
  const activeSpotHoldings = (activeBalances.assets || []).filter(
    (a) => a.category !== 'stablecoins' && a.symbol !== 'USDT' && a.symbol !== 'USDC' && (a.rawUsdValue || 0) >= 1.0
  );
  const contractPositionsCount = positions.filter((p) => p.status === 'open').length;
  const openPositionsCount =
    tradingType === 'spot'
      ? (activeSpotHoldings.length > 0 ? activeSpotHoldings.length : contractPositionsCount) + totalOpenOrders
      : contractPositionsCount + totalOpenOrders;
  const unrealizedPnl = positions
    .filter((p) => p.status === 'open')
    .reduce((s, p) => s + Number(p.unrealized_pnl || 0), 0);
  const realizedPnl = journal.reduce((s, j) => s + (j.pnlNum || 0), 0);
  const runningBotsCount = bots.filter((b) => b.status === 'running').length;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const realizedPnlToday = journal
    .filter((j) => {
      const d = new Date(j.createdAt || j.date);
      return !isNaN(d.getTime()) && d >= todayStart;
    })
    .reduce((s, j) => s + (j.pnlNum || 0), 0);

  const baseEquity =
    mode === 'paper'
      ? tradingType === 'spot'
        ? paperConfig.currentBalance.spot
        : paperConfig.currentBalance.futures
      : totalLiveUsd;

  // Live 24h market price change across all spot crypto holdings
  const liveHolding24hPnl = (activeBalances.assets || []).reduce((sum, a) => {
    const val = a.rawUsdValue || 0;
    const chg = typeof a.change24h === 'number' ? a.change24h : 0;
    return sum + (val * chg) / 100;
  }, 0);

  // Trading PnL reflects active trade execution + live spot market changes
  const todayPnlUsd = mode === 'live' && Math.abs(liveHolding24hPnl) > 0.01
    ? +(liveHolding24hPnl + realizedPnlToday).toFixed(2)
    : +(realizedPnlToday + unrealizedPnl).toFixed(2);
  const todayPnlPct = baseEquity > 0 ? (todayPnlUsd / baseEquity) * 100 : 0;

  // Monthly Profit tracks true cumulative net growth since account starting base deposit ($10,000)
  const monthStartBase = historyData?.startValue && historyData.startValue > 0 ? historyData.startValue : 10000.00;
  const monthlyPnlUsd = mode === 'live' && totalLiveUsd > 0
    ? +(totalLiveUsd - monthStartBase).toFixed(2)
    : +(realizedPnl + unrealizedPnl).toFixed(2);
  const monthlyPnlPct = monthStartBase > 0 ? (monthlyPnlUsd / monthStartBase) * 100 : 0;

  // Calculate real exposure risk score (0-100) — synchronized across MetricCards and PerformanceMeters
  const lockedOrPositionUsd = positions
    .filter((p) => p.status === 'open')
    .reduce((s, p) => s + Number(p.entry_price || 0) * Number(p.quantity || 0), 0);
  const spotCoinExposure = (activeBalances.assets || [])
    .filter((a) => a.category !== 'stablecoins' && a.symbol !== 'USDT' && a.symbol !== 'USDC')
    .reduce((s, a) => s + (a.rawUsdValue || 0), 0);
  const activeExposureUsd = mode === 'paper' ? lockedOrPositionUsd : (spotCoinExposure > 0 ? spotCoinExposure : lockedOrPositionUsd);
  const exposurePct = baseEquity > 0 ? Math.min(100, Math.round((activeExposureUsd / baseEquity) * 100)) : 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
      {metricData.map((metric, idx) => {
        let value = metric.value;
        let subValue = metric.subValue;
        let trend = metric.trend;
        let cardIcon = metric.icon;

        if (metric.id === 'portfolio') {
          if (mode === 'paper') {
            const paperBal = tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
            value = `$${paperBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            subValue = 'Paper Equity';
            trend = 'neutral';
          } else {
            value = `$${totalLiveUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            subValue = activeGateway
              ? `${activeGateway.exchange.toUpperCase()} (${activeGateway.mode === 'demo' ? 'Demo' : 'Live'})`
              : 'No Gateway Linked';
            trend = totalLiveUsd > 0 ? 'up' : 'neutral';
          }
        } else if (metric.id === 'today') {
          const sign = todayPnlUsd >= 0 ? '+' : '-';
          value = `${sign}$${Math.abs(todayPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          subValue = `${todayPnlPct >= 0 ? '+' : ''}${todayPnlPct.toFixed(2)}% (24h)`;
          trend = todayPnlUsd > 0 ? 'up' : todayPnlUsd < 0 ? 'down' : 'neutral';
        } else if (metric.id === 'monthly') {
          const sign = monthlyPnlUsd >= 0 ? '+' : '-';
          value = `${sign}$${Math.abs(monthlyPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          subValue = `${monthlyPnlPct >= 0 ? '+' : ''}${monthlyPnlPct.toFixed(2)}% MTD`;
          trend = monthlyPnlUsd > 0 ? 'up' : monthlyPnlUsd < 0 ? 'down' : 'neutral';
        } else if (metric.id === 'positions') {
          value = String(openPositionsCount);
          subValue = openPositionsCount > 0 ? `${openPositionsCount} Active` : '0 Open Positions';
          trend = openPositionsCount > 0 ? 'up' : 'neutral';
        } else if (metric.id === 'bots') {
          value = String(runningBotsCount);
          subValue = runningBotsCount > 0 ? `${bots.length} Total Deployed` : 'No Active Bots';
          trend = runningBotsCount > 0 ? 'up' : 'neutral';
        } else if (metric.id === 'risk') {
          value = `${exposurePct}/100`;
          subValue = exposurePct < 35 ? 'Low exposure' : exposurePct < 70 ? 'Moderate risk' : 'High exposure';
          trend = 'neutral';
        } else if (metric.id === 'sentiment') {
          value = liveSentiment.classification;
          subValue = liveSentiment.subValue;
          trend = liveSentiment.trend;
          cardIcon = liveSentiment.icon;
        }

        const isUp = trend === 'up';
        const isNeutral = trend === 'neutral';
        const arrowIcon = isUp ? 'ri-arrow-up-line' : isNeutral ? 'ri-subtract-line' : 'ri-arrow-down-line';
        const trendColor = isUp ? 'text-accent-400' : isNeutral ? 'text-foreground-500' : 'text-danger-400';
        const trendBg = isUp ? 'bg-accent-500/10' : isNeutral ? 'bg-background-200/30' : 'bg-danger-500/10';

        return (
          <div
            key={metric.id}
            onMouseEnter={() => setHoveredId(metric.id)}
            onMouseLeave={() => setHoveredId(null)}
            className="group relative bg-background-100 rounded-2xl p-4 cursor-default transition-all duration-300 border border-background-200/50"
            style={{
              animationDelay: `${idx * 40}ms`,
              animation: 'slideUp 0.45s ease-out both',
              opacity: 0,
              transform: hoveredId === metric.id ? 'translateY(-4px)' : 'translateY(0)',
              boxShadow: hoveredId === metric.id
                ? `0 8px 32px oklch(var(--primary-500) / 0.08)`
                : 'none',
            }}
          >
            {/* Glass highlight on hover */}
            <div
              className="absolute inset-0 rounded-2xl bg-white/[0.02] transition-opacity duration-300 pointer-events-none"
              style={{ opacity: hoveredId === metric.id ? 1 : 0 }}
            />

            <div className="flex items-center justify-between mb-3 relative z-10">
              <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-[0.1em]">{metric.label}</p>
              <div
                className="w-7 h-7 rounded-lg bg-background-200/50 border border-background-300/20 flex items-center justify-center flex-shrink-0 transition-all duration-300"
                style={{ transform: hoveredId === metric.id ? 'scale(1.15)' : 'scale(1)' }}
              >
                <i className={`${cardIcon} text-foreground-400 text-[13px]`} />
              </div>
            </div>

            <p className="text-[1.35rem] font-bold text-foreground-50 tracking-tight leading-none mb-2 tabular-nums relative z-10 truncate">
              {value}
            </p>

            <div className="flex items-center gap-1.5 relative z-10">
              <div className={`w-4 h-4 rounded-full ${trendBg} flex items-center justify-center`}>
                <i className={`${arrowIcon} ${trendColor} text-[9px]`} />
              </div>
              <span className={`text-[11px] font-semibold ${trendColor}`}>{subValue}</span>
            </div>

            {/* Accent dot on hover */}
            <div
              className="absolute top-3 right-3 w-1.5 h-1.5 rounded-full bg-primary-500/40 transition-all duration-300 pointer-events-none"
              style={{ opacity: hoveredId === metric.id ? 1 : 0, transform: hoveredId === metric.id ? 'scale(1)' : 'scale(0)' }}
            />
          </div>
        );
      })}
    </div>
  );
}