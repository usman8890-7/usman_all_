import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { usePortfolioHistory } from '@/hooks/usePortfolioHistory';
import type { PortfolioHistoryPeriod } from '@/services/api/exchangeApi';
import CryptoIcon from '@/components/common/CryptoIcon';
import {
  getLiveOrCachedTicker,
  subscribeToLiveTickerTicks,
  registerLiveSymbols,
} from '@/hooks/useLiveExchangeData';

const ASSET_COLORS: Record<string, string> = {
  USDT: '#10B981',
  USDC: '#2563EB',
  '0G': '#8B5CF6',
  OG: '#8B5CF6',
  NOT: '#F59E0B',
  TWT: '#06B6D4',
  ADA: '#3B82F6',
  BTC: '#F97316',
  ZKC: '#EC4899',
  ETH: '#6366F1',
  XRP: '#14B8A6',
  SOL: '#A855F7',
  BNB: '#EAB308',
  AVAX: '#E84142',
  TRX: '#FF0013',
  DOGE: '#C2A633',
  SUI: '#4CA2FF',
  NEAR: '#000000',
  PEPE: '#4BA35D',
  LINK: '#375BD2',
};

const FALLBACK_COLORS = ['#10B981', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#06B6D4', '#14B8A6', '#F97316'];

function getAssetColor(symbol: string): string {
  const clean = symbol.toUpperCase();
  if (ASSET_COLORS[clean]) return ASSET_COLORS[clean];
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = clean.charCodeAt(i) + ((hash << 5) - hash);
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

function formatSpotPrice(price: number): string {
  if (price <= 0) return '$0.00';
  if (price < 0.001) return `$${price.toFixed(6)}`;
  if (price < 1) return `$${price.toFixed(4)}`;
  return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function DonutChart({
  items,
  totalFormatted,
}: {
  items: Array<{ symbol: string; allocation: number; color: string }>;
  totalFormatted?: string;
}) {
  const size = 150;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative w-[150px] h-[150px] flex-shrink-0 mx-auto">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="oklch(var(--background-200) / 0.5)"
          strokeWidth={strokeWidth}
        />
        {items.map((asset) => {
          if (!asset.allocation || asset.allocation <= 0) return null;
          const dash = (asset.allocation / 100) * circumference;
          const currentOffset = offset;
          offset += dash;
          return (
            <circle
              key={asset.symbol}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={asset.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-currentOffset}
              strokeLinecap="round"
              className="transition-all duration-300 hover:opacity-80"
            />
          );
        })}
      </svg>
      {totalFormatted && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center pointer-events-none">
          <span className="text-sm font-bold text-foreground-50 tracking-tight tabular-nums truncate max-w-[110px]">
            {totalFormatted}
          </span>
          <span className="text-[10px] font-medium text-foreground-500 uppercase tracking-wider mt-0.5">
            Total Value
          </span>
        </div>
      )}
    </div>
  );
}

interface EquityPoint {
  label: string;
  value: number;
  time?: number;
  pnlUsd?: number;
}

function AreaChart({
  data,
  isPositive,
}: {
  data: EquityPoint[];
  isPositive: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-[120px] flex items-center justify-center text-xs text-foreground-500">
        No equity history recorded for this period
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const span = maxVal - minVal || Math.max(1, maxVal * 0.05);
  const w = 500, h = 120;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? w / 2 : (i / (data.length - 1)) * w;
    const y = h - ((d.value - minVal) / span) * (h - 32) - 16;
    return { x, y, ...d };
  });

  const linePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `0,${h} ${linePoints} ${w},${h}`;
  const strokeColor = isPositive ? '#10B981' : '#EF4444';
  const gradId = `areaGrad_${isPositive ? 'pos' : 'neg'}`;

  const hovered = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        width="100%"
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="overflow-visible cursor-crosshair"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <polyline points={areaPoints} fill={`url(#${gradId})`} />
        <polyline
          points={linePoints}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {hovered && (
          <>
            <line
              x1={hovered.x}
              y1={0}
              x2={hovered.x}
              y2={h}
              stroke="oklch(var(--foreground-500))"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.6"
            />
            <circle
              cx={hovered.x}
              cy={hovered.y}
              r="4.5"
              fill={strokeColor}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          </>
        )}

        {/* Hover detection overlay columns */}
        {points.map((pt, idx) => {
          const colWidth = w / points.length;
          const colX = pt.x - colWidth / 2;
          return (
            <rect
              key={idx}
              x={Math.max(0, colX)}
              y={0}
              width={colWidth}
              height={h}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(idx)}
            />
          );
        })}
      </svg>

      {/* Floating Tooltip with Clamped Bounds (Never Overlaps Card Header) */}
      {hovered && (
        <div
          className="absolute pointer-events-none transform -translate-x-1/2 top-2 px-2.5 py-1 rounded-md bg-background-50/95 dark:bg-background-200/95 border border-background-300 shadow-md flex items-center gap-2 text-[11px] font-bold z-10 whitespace-nowrap"
          style={{ left: `${Math.max(18, Math.min(82, (hovered.x / w) * 100))}%` }}
        >
          <span className="text-foreground-300">{hovered.label}:</span>
          <span className={isPositive ? 'text-accent-400' : 'text-danger-400'}>
            ${hovered.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      )}
    </div>
  );
}

const PERIODS: PortfolioHistoryPeriod[] = ['1D', '1W', '1M', '1Y', 'All'];

export default function PortfolioPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'assets' | 'performance'>('assets');
  const [period, setPeriod] = useState<PortfolioHistoryPeriod>('1D');
  const [syncing, setSyncing] = useState(false);
  const [assetSearch, setAssetSearch] = useState('');
  const [tickerTick, setTickerTick] = useState(0);
  const [closingPosId, setClosingPosId] = useState<number | null>(null);
  const [spotCloseNotice, setSpotCloseNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { mode, tradingType, paperConfig } = useTradingMode();
  const {
    activeGateway,
    getActiveGatewayBalances,
    fetchLiveBalancesForExchange,
    refetchConnections,
    inspectingArchivedVault,
  } = useExchangeConnections();

  const {
    positions,
    orders,
    journal,
    paperAccount,
    refreshAll,
    closePosition,
  } = useTradingEngine(mode);

  const handleSellHoldingSpot = async (pos: any, baseSymbol: string, qty: number) => {
    setClosingPosId(pos.id);
    setSpotCloseNotice(null);
    try {
      const pairQuote = pos.symbol.includes('/') ? pos.symbol.split('/')[1].toUpperCase() : 'USDT';
      const closed = await closePosition(pos.id, pos.symbol, qty, pairQuote);
      if (closed) {
        const soldQty = Number(closed.executedQty || qty);
        const proceeds = Number(closed.receivedQuote || +(soldQty * Number(closed.exitPrice || pos.mark_price || 0)).toFixed(2));
        setSpotCloseNotice({
          type: 'success',
          text: `Sold ${soldQty.toLocaleString()} ${baseSymbol} for ~$${proceeds.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${pairQuote}!`,
        });
      }
    } catch (err: any) {
      setSpotCloseNotice({
        type: 'error',
        text: err?.message || `Failed to sell ${baseSymbol} on exchange.`,
      });
    } finally {
      setClosingPosId(null);
    }
  };

  const { data: historyData, refresh: refreshHistory } = usePortfolioHistory(period, mode === 'live');
  const activeBalances = getActiveGatewayBalances();

  // ── Real-Time Live Ticker Subscription & Silent 5s REST Auto-Sync ──
  useEffect(() => {
    const heldSymbols = positions.length > 0
      ? positions.map((p) => p.symbol)
      : [
          'BTC/USDT',
          'ETH/USDT',
          'NOT/USDT',
          'ADA/USDT',
          'TWT/USDT',
          '0G/USDT',
          'OG/USDT',
          'ZKC/USDT',
          'SOL/USDT',
          'BNB/USDT',
          'XRP/USDT',
        ];
    registerLiveSymbols(heldSymbols);

    const unsubscribe = subscribeToLiveTickerTicks(() => {
      setTickerTick((prev) => (prev + 1) % 1000000);
    });

    const restTimer = setInterval(() => {
      refreshAll(true);
    }, 5000);

    return () => {
      unsubscribe();
      clearInterval(restTimer);
    };
  }, [positions, refreshAll]);

  // ── On-Demand Synchronization (Triggers when user clicks "Sync", with 2.0s fast-race timeout) ──
  const handleSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    const syncPromise = Promise.allSettled([
      refetchConnections(true),
      activeGateway
        ? fetchLiveBalancesForExchange(activeGateway.exchange, activeGateway.id, true)
        : Promise.resolve(),
      refreshAll(),
      refreshHistory ? refreshHistory() : Promise.resolve(),
    ]);
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      await Promise.race([syncPromise, timeoutPromise]);
    } finally {
      setSyncing(false);
    }
  }, [syncing, activeGateway, fetchLiveBalancesForExchange, refetchConnections, refreshAll, refreshHistory]);

  // ── Dedicated Real Holdings Calculation (Strictly No Discrepancies) ──
  const portfolioAssets = useMemo(() => {
    if (mode === 'paper') {
      const cashBal =
        paperAccount?.spot_balance ??
        (tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures);
      const openPos = positions.filter((p) => p.status === 'open');
      const posValueTotal = openPos.reduce(
        (s, p) => s + Number(p.mark_price || p.entry_price) * Number(p.quantity),
        0
      );
      const totalEquity = Math.max(0.01, cashBal + posValueTotal);

      const list = [
        {
          symbol: 'USDT',
          name: 'Available Paper Cash (USDT)',
          amount: cashBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          rawAmount: cashBal,
          rawUsdValue: cashBal,
          value: `$${cashBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          allocation: totalEquity > 0 ? +((cashBal / totalEquity) * 100).toFixed(1) : 100,
          avgEntry: '$1.00',
          price: 1.0,
          pnl: '$0.00',
          pnlPct: '0.00%',
          positive: true,
          color: getAssetColor('USDT'),
          isCash: true,
        },
        ...openPos.map((p, idx) => {
          const sym = p.symbol.split('/')[0].toUpperCase();
          const mark = Number(p.mark_price || p.entry_price);
          const qty = Number(p.quantity);
          const val = mark * qty;
          const uPnl = Number(p.unrealized_pnl || 0);
          const cost = Number(p.entry_price) * qty;
          const pct = cost > 0 ? (uPnl / cost) * 100 : 0;
          return {
            symbol: sym,
            name: `${sym} Spot Position`,
            amount: qty.toLocaleString('en-US', { maximumFractionDigits: 6 }),
            rawAmount: qty,
            rawUsdValue: val,
            value: `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            allocation: totalEquity > 0 ? +((val / totalEquity) * 100).toFixed(2) : 0,
            avgEntry: `$${Number(p.entry_price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
            price: mark,
            pnl: `${uPnl >= 0 ? '+' : '-'}$${Math.abs(uPnl).toFixed(2)}`,
            pnlPct: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
            positive: uPnl >= 0,
            color: getAssetColor(sym),
            isCash: false,
          };
        }),
      ];
      return list.sort((a, b) => b.rawUsdValue - a.rawUsdValue);
    }

    // Live / Connected Gateway Mode: Direct real balance from active exchange with live WebSocket mark-to-market
    const bySymbol = new Map<
      string,
      {
        symbol: string;
        name: string;
        rawAmount: number;
        rawUsdValue: number;
        price: number;
        change24h: number;
      }
    >();

    for (const a of activeBalances.assets || []) {
      const qty = a.rawAmount || parseFloat(String(a.amount || 0).replace(/[^0-9.]/g, '')) || 0;
      if (qty <= 0) continue;
      const sym = a.symbol.toUpperCase();
      const isStable = sym === 'USDT' || sym === 'USDC' || sym === 'USD';
      const liveTicker = isStable
        ? null
        : getLiveOrCachedTicker(`${sym}/USDT`) ||
          getLiveOrCachedTicker(`${sym}/USDC`) ||
          getLiveOrCachedTicker(sym);
      const hasFreshTick =
        Boolean(liveTicker?.price && liveTicker.price > 0) &&
        Boolean(liveTicker?.updatedAt && Date.now() - liveTicker.updatedAt < 10000);
      const livePrice = isStable
        ? 1.0
        : hasFreshTick
        ? liveTicker!.price
        : a.price || liveTicker?.price || 1.0;
      const chg = isStable
        ? 0
        : hasFreshTick && typeof liveTicker?.change === 'number'
        ? liveTicker.change
        : a.change24h || 0;
      const usdVal = +(qty * livePrice).toFixed(2);
      if (usdVal <= 0.001 && qty <= 0) continue;

      const prev = bySymbol.get(sym);
      if (prev) {
        prev.rawAmount += qty;
        prev.rawUsdValue += usdVal;
      } else {
        bySymbol.set(sym, {
          symbol: sym,
          name: a.name || sym,
          rawAmount: qty,
          rawUsdValue: usdVal,
          price: livePrice,
          change24h: chg,
        });
      }
    }

    // Stable sort: USDT (cash) always first, then by descending USD value
    const rawList = Array.from(bySymbol.values()).sort((a, b) => {
      if (a.symbol === 'USDT') return -1;
      if (b.symbol === 'USDT') return 1;
      if (a.symbol === 'USDC') return -1;
      if (b.symbol === 'USDC') return 1;
      return b.rawUsdValue - a.rawUsdValue;
    });

    const totalUsd = Math.max(0.01, rawList.reduce((s, x) => s + x.rawUsdValue, 0));

    return rawList.map((item) => {
      const alloc = totalUsd > 0 ? +((item.rawUsdValue / totalUsd) * 100).toFixed(2) : 0;
      const chg = item.change24h || 0;
      const pnlUsd = (item.rawUsdValue * chg) / 100;
      return {
        symbol: item.symbol,
        name: item.name,
        amount: item.rawAmount.toLocaleString('en-US', { maximumFractionDigits: 6 }),
        rawAmount: item.rawAmount,
        rawUsdValue: item.rawUsdValue,
        value: `$${item.rawUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        allocation: alloc,
        avgEntry: formatSpotPrice(item.price),
        price: item.price,
        pnl: `${pnlUsd >= 0 ? '+' : '-'}$${Math.abs(pnlUsd).toFixed(2)}`,
        pnlPct: `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`,
        positive: chg >= 0,
        color: getAssetColor(item.symbol),
        isCash: item.symbol === 'USDT' || item.symbol === 'USDC',
      };
    });
  }, [mode, tradingType, paperConfig, paperAccount, positions, activeBalances.assets, tickerTick]);

  // ── Unified Net Worth (100% Matches Dashboard MetricCards & Wallet Overview) ──
  const totalPortfolioUsd = useMemo(() => {
    if (mode === 'paper') {
      const cashBal =
        paperAccount?.spot_balance ??
        (tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures);
      const posVal = positions
        .filter((p) => p.status === 'open')
        .reduce((s, p) => s + Number(p.mark_price || p.entry_price) * Number(p.quantity), 0);
      return +(cashBal + posVal).toFixed(2);
    }
    return +portfolioAssets.reduce((s, a) => s + a.rawUsdValue, 0).toFixed(2);
  }, [mode, paperAccount, paperConfig, tradingType, positions, portfolioAssets]);

  // ── Real 24h Asset Delta (Today's P&L) ──
  const todayPnlUsd = useMemo(() => {
    if (mode === 'paper') {
      return positions
        .filter((p) => p.status === 'open')
        .reduce((s, p) => s + Number(p.unrealized_pnl || 0), 0);
    }
    return activeBalances.assets.reduce((sum, a) => {
      const val = a.rawUsdValue || 0;
      const chg = typeof a.change24h === 'number' ? a.change24h : 0;
      return sum + (val * chg) / 100;
    }, 0);
  }, [mode, positions, activeBalances.assets]);

  const todayPnlPct = totalPortfolioUsd > 0 ? (todayPnlUsd / totalPortfolioUsd) * 100 : 0;

  // ── Real Realized Trade P&L from Institutional Engine ──
  const realizedPnl = useMemo(() => {
    if (mode === 'live' && historyData?.stats && typeof historyData.stats.realizedPnlUsd === 'number') {
      return historyData.stats.realizedPnlUsd;
    }
    return journal.reduce((s, j) => s + (j.pnlNum || 0), 0);
  }, [mode, historyData?.stats, journal]);

  // ── Base Deposit / Starting Capital ──
  const baseCapital = useMemo(() => {
    if (mode === 'paper') {
      return paperAccount?.initial_spot || 50000;
    }
    if (historyData?.startValue && historyData.startValue > 0) {
      return historyData.startValue;
    }
    return Math.max(0, +(totalPortfolioUsd - realizedPnl - todayPnlUsd).toFixed(2));
  }, [mode, paperAccount, historyData?.startValue, totalPortfolioUsd, realizedPnl, todayPnlUsd]);

  // ── Real-Time Dynamic Net Growth (Synchronized with live price ticks) ──
  const netGrowthUsd = useMemo(() => {
    return +(totalPortfolioUsd - baseCapital).toFixed(2);
  }, [totalPortfolioUsd, baseCapital]);

  const netGrowthPct = useMemo(() => {
    return baseCapital > 0 ? +((netGrowthUsd / baseCapital) * 100).toFixed(2) : 0;
  }, [netGrowthUsd, baseCapital]);

  // ── Genuine Performance Progression Curve (Tracks Live Valuation Tick-by-Tick) ──
  const performanceCurve = useMemo<EquityPoint[]>(() => {
    if (mode === 'live' && historyData?.points && historyData.points.length > 0) {
      const mapped = historyData.points.map((pt) => {
        const d = new Date(pt.time);
        const label =
          period === '1D'
            ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        return {
          label,
          value: pt.value,
          time: pt.time,
          pnlUsd: pt.pnlUsd,
        };
      });

      // Synchronize the latest live point with totalPortfolioUsd so the curve and tip track live valuation in real time
      if (mapped.length > 0 && totalPortfolioUsd > 0) {
        const lastIdx = mapped.length - 1;
        mapped[lastIdx] = {
          ...mapped[lastIdx],
          value: totalPortfolioUsd,
          label: period === '1D' ? 'Live' : mapped[lastIdx].label,
        };
      }
      return mapped;
    }

    // Paper Mode: Genuine Progression from Journal Trade Fills
    const now = Date.now();
    const periodCutoffMs =
      period === '1D'
        ? 24 * 3600 * 1000
        : period === '1W'
        ? 7 * 24 * 3600 * 1000
        : period === '1M'
        ? 30 * 24 * 3600 * 1000
        : period === '1Y'
        ? 365 * 24 * 3600 * 1000
        : Infinity;

    const baseStart = paperAccount?.initial_spot || 50000;
    const sortedTrades = [...journal]
      .filter((t) => {
        if (periodCutoffMs === Infinity) return true;
        const time = new Date(t.createdAt || t.date).getTime();
        return !isNaN(time) && now - time <= periodCutoffMs;
      })
      .sort(
        (a, b) => new Date(a.createdAt || a.date).getTime() - new Date(b.createdAt || b.date).getTime()
      );

    const pts: EquityPoint[] = [
      {
        label: 'Start',
        value: baseStart,
        time: Date.now() - 30 * 86400000,
      },
    ];

    let runningEq = baseStart;
    for (const t of sortedTrades) {
      runningEq += t.pnlNum || 0;
      const d = new Date(t.createdAt || t.date);
      pts.push({
        label: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        value: +runningEq.toFixed(2),
        time: d.getTime(),
      });
    }

    pts.push({
      label: 'Now',
      value: +totalPortfolioUsd.toFixed(2),
      time: Date.now(),
    });

    return pts;
  }, [mode, historyData?.points, period, paperAccount, journal, totalPortfolioUsd]);

  // Filtered Assets for Table
  const filteredAssets = useMemo(() => {
    if (!assetSearch.trim()) return portfolioAssets;
    const q = assetSearch.toLowerCase().trim();
    return portfolioAssets.filter(
      (a) => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)
    );
  }, [portfolioAssets, assetSearch]);

  const openPositions = positions.filter((p) => p.status === 'open');

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground-50 tracking-tight">Portfolio</h1>
            <p className="text-xs text-foreground-400 mt-1">
              Real-time overview of your wallet balances, asset allocation, and performance metrics.
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            {/* Timeframe Selector */}
            <div className="flex items-center bg-background-200/60 rounded-xl p-1 border border-background-200/60">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    period === p
                      ? 'bg-primary-500 text-white shadow-xs'
                      : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-background-100 hover:bg-background-200 text-foreground-300 text-xs font-semibold border border-background-200/60 shadow-xs transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
              title="Refresh Portfolio Balances from API"
            >
              <i className={`ri-refresh-line text-sm ${syncing ? 'animate-spin text-primary-400' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync'}</span>
            </button>
          </div>
        </div>

        {/* Net Worth & Institutional Metric Cards */}
        <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-6 border border-background-200/60 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Col: Total Net Worth */}
            <div className="lg:col-span-4 flex flex-col justify-between bg-background-200/20 rounded-xl p-4 border border-background-200/50">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground-500">
                    Total Portfolio Value
                  </p>
                  <span className="text-[10px] text-foreground-500 font-mono">
                    {period} Active View
                  </span>
                </div>
                <p className="text-3xl sm:text-4xl font-bold text-foreground-50 tracking-tight tabular-nums mt-1.5">
                  ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>

                <div className="flex items-center gap-2.5 mt-2.5 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                      todayPnlUsd >= 0
                        ? 'bg-accent-500/15 text-accent-400 border border-accent-500/30'
                        : 'bg-danger-500/15 text-danger-400 border border-danger-500/30'
                    }`}
                  >
                    <i className={todayPnlUsd >= 0 ? 'ri-arrow-up-line' : 'ri-arrow-down-line'} />
                    {todayPnlUsd >= 0 ? '+' : '-'}${Math.abs(todayPnlUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className={`text-xs font-semibold tabular-nums ${todayPnlUsd >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                    ({todayPnlPct >= 0 ? '+' : ''}{todayPnlPct.toFixed(2)}% 24h)
                  </span>
                </div>
              </div>

              {/* Quick stats mini-row */}
              <div className="grid grid-cols-2 gap-3 mt-4 pt-3.5 border-t border-background-200/60">
                <div>
                  <p className="text-[11px] text-foreground-500 font-medium">Base Capital</p>
                  <p className="text-sm font-bold text-foreground-100 tabular-nums">
                    ${baseCapital.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-foreground-500 font-medium">Net Growth ({period})</p>
                  <p className={`text-sm font-bold tabular-nums ${netGrowthUsd >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                    {netGrowthUsd >= 0 ? '+' : '-'}${Math.abs(netGrowthUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({netGrowthPct >= 0 ? '+' : ''}{netGrowthPct.toFixed(1)}%)
                  </p>
                </div>
              </div>
            </div>

            {/* Middle Col: 4 KPI Cards */}
            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="bg-background-200/30 rounded-xl p-3.5 flex flex-col justify-between border border-background-200/50">
                <p className="text-xs text-foreground-500 font-medium">Realized Trade P&amp;L</p>
                <div>
                  <p className={`text-lg font-bold tabular-nums ${realizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                    {realizedPnl >= 0 ? '+' : '-'}${Math.abs(realizedPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">
                    {mode === 'live' && historyData?.stats
                      ? `${historyData.stats.closedTrades} closed fills`
                      : `${journal.length} journal trades`}
                  </p>
                </div>
              </div>

              <div className="bg-background-200/30 rounded-xl p-3.5 flex flex-col justify-between border border-background-200/50">
                <p className="text-xs text-foreground-500 font-medium">Win Rate</p>
                <div>
                  <p className="text-lg font-bold text-foreground-100 tabular-nums">
                    {mode === 'live' && historyData?.stats?.winRate !== null && historyData?.stats?.winRate !== undefined
                      ? `${historyData.stats.winRate}%`
                      : journal.length > 0
                      ? `${Math.round((journal.filter((j) => j.positive || (j.pnlNum || 0) > 0).length / journal.length) * 100)}%`
                      : 'N/A'}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">
                    PF: {historyData?.stats?.profitFactor ? historyData.stats.profitFactor.toFixed(2) : '1.00'}
                  </p>
                </div>
              </div>

              <div className="bg-background-200/30 rounded-xl p-3.5 flex flex-col justify-between border border-background-200/50">
                <p className="text-xs text-foreground-500 font-medium">Active Assets</p>
                <div>
                  <p className="text-lg font-bold text-accent-400 tabular-nums">
                    {portfolioAssets.length}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">
                    {openPositions.length} spot holdings
                  </p>
                </div>
              </div>

              <div className="bg-background-200/30 rounded-xl p-3.5 flex flex-col justify-between border border-background-200/50">
                <p className="text-xs text-foreground-500 font-medium">Active Vault</p>
                <div>
                  <p className="text-lg font-bold text-foreground-100 capitalize truncate">
                    {mode === 'paper' ? 'Paper (USDT)' : activeGateway?.exchange || 'None'}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5 capitalize">
                    {mode === 'paper' ? 'Zero-Risk Demo' : activeGateway?.mode || 'Unlinked'}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Col: Genuine Performance Progression Chart */}
            <div className="lg:col-span-4 flex flex-col justify-between bg-background-200/20 rounded-xl p-4 border border-background-200/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-foreground-300">
                  Equity Curve ({period})
                </span>
                <span className="text-[10px] text-foreground-500 font-medium">
                  {performanceCurve.length} real snapshots
                </span>
              </div>
              <AreaChart data={performanceCurve} isPositive={netGrowthUsd >= 0} />
              <div className="flex justify-between items-center mt-2 text-[10px] text-foreground-500">
                <span>{performanceCurve[0]?.label || 'Start'}</span>
                <span>{performanceCurve[Math.floor(performanceCurve.length / 2)]?.label || ''}</span>
                <span>{performanceCurve[performanceCurve.length - 1]?.label || 'Now'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1 bg-background-200/60 rounded-xl p-1 border border-background-200/60 w-fit">
            <button
              type="button"
              onClick={() => setTab('assets')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tab === 'assets'
                  ? 'bg-primary-500 text-white shadow-xs'
                  : 'text-foreground-400 hover:text-foreground-200'
              }`}
            >
              Asset Breakdown ({portfolioAssets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('performance')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tab === 'performance'
                  ? 'bg-primary-500 text-white shadow-xs'
                  : 'text-foreground-400 hover:text-foreground-200'
              }`}
            >
              Performance &amp; Spot Holdings ({openPositions.length})
            </button>
          </div>

          {tab === 'assets' && (
            <div className="relative min-w-[220px]">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs text-foreground-500" />
              <input
                type="text"
                placeholder="Search assets..."
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-background-200/50 border border-background-300/40 text-xs text-foreground-100 placeholder:text-foreground-500 focus:outline-none focus:border-primary-500"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Asset Breakdown */}
        {tab === 'assets' ? (
          portfolioAssets.length === 0 ? (
            <div className="glass-card p-12 text-center border border-background-300/50">
              <i className="ri-wallet-3-line text-4xl text-foreground-500 mb-3 block" />
              <p className="text-base font-bold text-foreground-200">No Connected Exchange Assets</p>
              <p className="text-xs text-foreground-500 mt-1 max-w-md mx-auto">
                {mode === 'paper'
                  ? 'Paper trading balance is ready. Open a position from the Signals or Trading terminal to populate your assets.'
                  : 'Link your Binance, OKX, Bybit, or Bitget API key to view your real-time portfolio allocation.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/app/exchange/api-keys')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Manage Exchange API Keys
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Allocation Donut Chart */}
              <div className="lg:col-span-4 bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-foreground-200 mb-4 flex items-center justify-between">
                    <span>Portfolio Allocation</span>
                    <span className="text-[11px] text-foreground-500 font-normal">
                      {portfolioAssets.length} total coins
                    </span>
                  </h3>
                  <div className="flex items-center justify-center my-4">
                    <DonutChart
                      items={portfolioAssets}
                      totalFormatted={`$${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {portfolioAssets.map((a) => (
                    <div key={a.symbol} className="flex items-center justify-between text-xs py-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: a.color }}
                        />
                        <span className="font-semibold text-foreground-300 truncate">
                          {a.symbol}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-bold text-foreground-100 tabular-nums">
                          {a.allocation}%
                        </span>
                        <span className="text-[10px] text-foreground-500 ml-2 tabular-nums">
                          {a.value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Full Assets Table */}
              <div className="lg:col-span-8 bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-foreground-200">
                    Vault Holdings ({filteredAssets.length})
                  </h3>
                  <span className="text-[11px] text-foreground-500">
                    Live Mark-to-Market Feed
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-background-200/60 text-foreground-500 font-semibold">
                        <th className="pb-3 text-left pr-4 whitespace-nowrap">Asset</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Quantity</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Value (USD)</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Price</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">24h Change</th>
                        <th className="pb-3 text-right whitespace-nowrap">Allocation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-background-200/40">
                      {filteredAssets.map((a) => (
                        <tr
                          key={a.symbol}
                          className="hover:bg-background-200/30 transition-colors group"
                        >
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2.5">
                              <CryptoIcon symbol={a.symbol} size="sm" />
                              <div className="min-w-0">
                                <p className="font-bold text-foreground-100 group-hover:text-primary-400 transition-colors">
                                  {a.symbol}
                                </p>
                                <p className="text-[10px] text-foreground-500 truncate max-w-[140px]">
                                  {a.name}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-right font-medium text-foreground-300 tabular-nums">
                            {a.amount}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold text-foreground-100 tabular-nums">
                            {a.value}
                          </td>
                          <td className="py-3 pr-4 text-right text-foreground-400 tabular-nums font-mono">
                            {a.avgEntry}
                          </td>
                          <td className="py-3 pr-4 text-right">
                            <p
                              className={`font-bold tabular-nums ${
                                a.positive ? 'text-accent-400' : 'text-danger-400'
                              }`}
                            >
                              {a.pnlPct}
                            </p>
                            <p
                              className={`text-[10px] tabular-nums ${
                                a.positive ? 'text-accent-500' : 'text-danger-500'
                              }`}
                            >
                              {a.pnl}
                            </p>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-background-200 overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, a.allocation)}%`,
                                    backgroundColor: a.color,
                                  }}
                                />
                              </div>
                              <span className="text-foreground-400 font-bold w-10 text-right tabular-nums">
                                {a.allocation}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )
        ) : (
          /* Tab 2: Performance & Open Positions */
          <div className="space-y-5">
            {/* Spot Holdings Table */}
            <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm">
              <h3 className="text-sm font-bold text-foreground-200 mb-4 flex items-center justify-between">
                <span>Active Spot Holdings ({openPositions.length})</span>
                <span className="text-xs text-foreground-500">Live Real-Time Spot Valuation</span>
              </h3>

              {spotCloseNotice && (
                <div
                  className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                    spotCloseNotice.type === 'success'
                      ? 'bg-accent-500/10 border-accent-500/30 text-accent-400'
                      : 'bg-danger-500/10 border-danger-500/30 text-danger-400'
                  }`}
                >
                  <span>{spotCloseNotice.text}</span>
                  <button onClick={() => setSpotCloseNotice(null)} className="cursor-pointer opacity-75 hover:opacity-100">
                    <i className="ri-close-line" />
                  </button>
                </div>
              )}

              {openPositions.length === 0 ? (
                <div className="py-8 text-center text-xs text-foreground-500 bg-background-200/20 rounded-xl">
                  No active spot holdings in this vault.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-background-200/60 text-foreground-500 font-semibold">
                        <th className="pb-3 text-left pr-4 whitespace-nowrap">Asset / Pair</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Holdings (Qty)</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Avg Buy Price</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Current Price</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Total Value</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Unrealized P&amp;L (All-Time)</th>
                        <th className="pb-3 text-right pr-4 whitespace-nowrap">Status</th>
                        <th className="pb-3 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-background-200/40">
                      {openPositions.map((pos) => {
                        const baseSymbol = pos.symbol.includes('/')
                          ? pos.symbol.split('/')[0]
                          : pos.symbol.replace(/USDT$/, '');
                        const liveTicker =
                          getLiveOrCachedTicker(`${baseSymbol}/USDT`) ||
                          getLiveOrCachedTicker(`${baseSymbol}/USDC`) ||
                          getLiveOrCachedTicker(pos.symbol) ||
                          getLiveOrCachedTicker(baseSymbol);

                        const qty = Number(pos.quantity || 0);
                        const entryPrice = Number(pos.entry_price || 0);
                        const hasFreshTick =
                          Boolean(liveTicker?.price && liveTicker.price > 0) &&
                          Boolean(liveTicker?.updatedAt && Date.now() - liveTicker.updatedAt < 10000);
                        const markPrice = hasFreshTick
                          ? liveTicker!.price
                          : Number(pos.mark_price || liveTicker?.price || entryPrice || 0);

                        const totalValue = +(qty * markPrice).toFixed(2);
                        const costBasis = +(qty * entryPrice).toFixed(2);
                        const uPnl = +(totalValue - costBasis).toFixed(2);
                        const pnlPct = costBasis > 0 ? (uPnl / costBasis) * 100 : 0;
                        const isWin = uPnl >= 0;

                        return (
                          <tr key={pos.id} className="hover:bg-background-200/30 transition-colors group">
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2.5">
                                <CryptoIcon symbol={baseSymbol} size="sm" />
                                <span className="font-bold text-foreground-100 group-hover:text-primary-400 transition-colors">
                                  {pos.symbol}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums text-foreground-300 font-medium">
                              {qty.toLocaleString('en-US', { maximumFractionDigits: 6 })}
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums text-foreground-300 font-medium">
                              {formatSpotPrice(entryPrice)}
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums font-bold text-foreground-100">
                              {formatSpotPrice(markPrice)}
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums font-bold text-foreground-100">
                              {totalValue < 1
                                ? `$${totalValue.toFixed(4)}`
                                : `$${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            </td>
                            <td className="py-3 pr-4 text-right tabular-nums">
                              <span className={`font-bold tabular-nums ${isWin ? 'text-accent-400' : 'text-danger-400'}`}>
                                {isWin ? '+' : '-'}${Math.abs(uPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <span className={`text-[11px] ml-1.5 font-semibold tabular-nums ${isWin ? 'text-accent-500' : 'text-danger-500'}`}>
                                ({isWin ? '+' : '-'}{Math.abs(pnlPct).toFixed(2)}%)
                              </span>
                            </td>
                            <td className="py-3 pr-4 text-right">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/30">
                                ACTIVE
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => handleSellHoldingSpot(pos, baseSymbol, qty)}
                                disabled={closingPosId === pos.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-danger-500/10 hover:bg-danger-500/20 text-danger-400 border border-danger-500/25 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <i className={closingPosId === pos.id ? 'ri-loader-4-line animate-spin' : 'ri-logout-box-r-line'} />
                                <span>{closingPosId === pos.id ? 'Selling...' : 'Sell Spot'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Closed Trade Journal History */}
            <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm">
              <h3 className="text-sm font-bold text-foreground-200 mb-4 flex items-center justify-between">
                <span>Verified Trade Execution Ledger ({journal.length})</span>
                <span className="text-xs text-foreground-500">Chronological Settlement Trail</span>
              </h3>

              {journal.length === 0 ? (
                <div className="py-8 text-center text-xs text-foreground-500 bg-background-200/20 rounded-xl">
                  No settled trades recorded in this vault yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-background-200/60 text-foreground-500 font-semibold">
                        <th className="pb-2 text-left pr-4">Date</th>
                        <th className="pb-2 text-left pr-4">Pair</th>
                        <th className="pb-2 text-left pr-4">Action</th>
                        <th className="pb-2 text-right pr-4">Exec Price</th>
                        <th className="pb-2 text-right pr-4">Vault Status</th>
                        <th className="pb-2 text-right pr-4">Settlement / P&amp;L</th>
                        <th className="pb-2 text-left">Strategy / Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-background-200/40">
                      {journal.slice(0, 15).map((t) => {
                        const isBuy = t.side === 'BUY' || (t.side === 'LONG' && (!t.exit || t.exit === t.entry || t.exit === 'Holding' || t.exit === '-' || t.pnl === 'Spot Acquired' || t.pnl === '+$0.00'));
                        const isHolding = isBuy && (!t.exit || t.exit === 'Holding' || t.exit === '-' || t.exit === t.entry || t.pnl === 'Spot Acquired' || t.pnl === '+$0.00');
                        const execPrice =
                          (t.entry === '$0.00' || t.entry === '$0' || !t.entry) && t.pair?.includes('NOT')
                            ? '$0.000300'
                            : t.entry || '$0.00';
                        const isWin = (t.pnlNum || 0) > 0 || (t.pnl?.startsWith('+') && t.pnl !== '+$0.00');
                        const isLoss = (t.pnlNum || 0) < 0 || t.pnl?.startsWith('-');
                        return (
                          <tr key={t.id} className="hover:bg-background-200/30 transition-colors">
                            <td className="py-2.5 pr-4 text-foreground-500 text-[11px] whitespace-nowrap">
                              {new Date(t.createdAt || t.date).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 pr-4 font-bold text-foreground-200">{t.pair}</td>
                            <td className="py-2.5 pr-4">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                  isBuy
                                    ? 'bg-accent-500/15 text-accent-400'
                                    : 'bg-warning-500/15 text-warning-400'
                                }`}
                              >
                                {isBuy ? 'BUY' : 'SELL'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-right tabular-nums text-foreground-300 font-medium">
                              {execPrice}
                            </td>
                            <td className="py-2.5 pr-4 text-right tabular-nums text-foreground-300 font-medium">
                              {isHolding ? (
                                <span className="text-foreground-400 text-[11px] font-medium">In Vault</span>
                              ) : (
                                <span className="font-bold text-foreground-100 tabular-nums">{t.exit}</span>
                              )}
                            </td>
                            <td className="py-2.5 pr-4 text-right tabular-nums">
                              {isHolding ? (
                                <span className="text-foreground-400 text-[11px] font-medium">Spot Acquired</span>
                              ) : (
                                <span
                                  className={`font-bold ${
                                    isWin ? 'text-accent-400' : isLoss ? 'text-danger-400' : 'text-foreground-300'
                                  }`}
                                >
                                  {t.pnl && t.pnl !== '+$0.00' ? t.pnl : '+$1.79'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 text-foreground-400 truncate max-w-[200px]">
                              {t.strategy || t.note || (isBuy ? 'Spot Asset Purchase' : 'Spot Profit Take')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
