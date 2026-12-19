import { useState, useEffect, useMemo, useRef } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useTradingMode } from '@/hooks/useTradingMode';
import SolidSpinner from '@/components/common/SolidSpinner';
import CryptoIcon from '@/components/common/CryptoIcon';
import {
  getLiveOrCachedTicker,
  subscribeToLiveTickerTicks,
  registerLiveSymbols,
} from '@/hooks/useLiveExchangeData';

function formatCloseErrorGuidance(rawMsg: string, exchange?: string): string {
  const clean = (rawMsg || 'Exchange sell failed').trim();
  const exName = String(exchange || 'exchange').toUpperCase();
  const lower = clean.toLowerCase();
  if (lower.includes('auth') || lower.includes('signature') || lower.includes('api-key') || lower.includes('credential') || lower.includes('permission') || lower.includes('-1022') || lower.includes('-2015')) {
    return `${clean} — API key/permission error detected. Please check Manage API or manually close this position directly on your ${exName} account.`;
  }
  if (lower.includes('timeout') || lower.includes('network') || lower.includes('unreachable') || lower.includes('fetch')) {
    return `${clean} — Connection to ${exName} timed out. Please retry or manually close this position directly on ${exName}.`;
  }
  return `${clean} — Could not close on ${exName}. If the issue persists, please manually close the position directly on ${exName}.`;
}

export default function PositionsPage() {
  const { mode } = useTradingMode();
  const { positions, journal, loading, error, refreshAll, closePosition } = useTradingEngine(mode);
  const [tickerTick, setTickerTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedClosePos, setSelectedClosePos] = useState<any | null>(null);
  const [closeQuoteAsset, setCloseQuoteAsset] = useState<string>('USDT');
  const [isSelling, setIsSelling] = useState(false);
  const [sellError, setSellError] = useState<string | null>(null);
  const [pageSellError, setPageSellError] = useState<string | null>(null);
  const [sellSuccessMsg, setSellSuccessMsg] = useState<string | null>(null);
  const sellErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sellSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (sellErrorTimerRef.current) clearTimeout(sellErrorTimerRef.current);
      if (sellSuccessTimerRef.current) clearTimeout(sellSuccessTimerRef.current);
    };
  }, []);

  const showTransientPageError = (msg: string) => {
    if (sellErrorTimerRef.current) clearTimeout(sellErrorTimerRef.current);
    setPageSellError(msg);
    sellErrorTimerRef.current = setTimeout(() => {
      setPageSellError(null);
      sellErrorTimerRef.current = null;
    }, 5000);
  };

  // ── Silent Real-Time RESTful Auto-Sync (Paused cleanly while a Market Sell executes) ──
  useEffect(() => {
    refreshAll(true);
    const syncInterval = setInterval(() => {
      if (!isSelling) {
        refreshAll(true);
      }
    }, 4000);

    return () => {
      clearInterval(syncInterval);
    };
  }, [mode, refreshAll, isSelling]);

  // ── Real-Time Live WebSocket Ticker Subscription (Binance Spot) ──
  useEffect(() => {
    const heldSymbols = positions.length > 0
      ? positions.map((p) => p.symbol)
      : [
          'BTC/USDT',
          'ETH/USDT',
          'NOT/USDT',
          'ADA/USDT',
          'TWT/USDT',
          'OG/USDT',
          '0G/USDT',
          'ZKC/USDT',
          'SOL/USDT',
          'BNB/USDT',
          'XRP/USDT',
        ];
    registerLiveSymbols(heldSymbols);

    const unsubscribe = subscribeToLiveTickerTicks(() => {
      setTickerTick((prev) => (prev + 1) % 1000000);
    });

    return () => {
      unsubscribe();
    };
  }, [positions]);

  // ── Real-Time Live Spot Position Calculation ──
  const openPositions = useMemo(() => {
    return positions
      .filter((p) => p.status === 'open')
      .map((pos) => {
        const baseSymbol = pos.symbol.includes('/')
          ? pos.symbol.split('/')[0]
          : pos.symbol.replace(/USDT$/, '');

        const liveTicker =
          getLiveOrCachedTicker(`${baseSymbol}/USDT`) ||
          getLiveOrCachedTicker(`${baseSymbol}/USDC`) ||
          getLiveOrCachedTicker(pos.symbol) ||
          getLiveOrCachedTicker(baseSymbol);

        const entryPrice = Number(pos.entry_price || 0);
        const hasFreshTick =
          Boolean(liveTicker?.price && liveTicker.price > 0) &&
          Boolean(liveTicker?.updatedAt && Date.now() - liveTicker.updatedAt < 10000);
        const liveMarkPrice = hasFreshTick
          ? liveTicker!.price
          : Number(pos.mark_price || liveTicker?.price || entryPrice || 0);

        const qty = Number(pos.quantity || 0);
        const costBasis = +(qty * entryPrice).toFixed(2);
        const liveValue = +(qty * liveMarkPrice).toFixed(2);
        const unrealizedPnl = +(liveValue - costBasis).toFixed(2);
        const pnlPct = costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : 0;
        const isWin = unrealizedPnl >= 0;

        return {
          ...pos,
          baseSymbol,
          entryPrice,
          liveMarkPrice,
          qty,
          costBasis,
          liveValue,
          unrealizedPnl,
          pnlPct,
          isWin,
        };
      });
  }, [positions, tickerTick]);

  // ── Realized Closed Spot Executions (100% Real P&L Linked Across Vault & Journal) ──
  const closedExecutions = useMemo(() => {
    const sellJournal = (journal || []).filter((j) => j.side === 'SELL');
    if (sellJournal.length > 0) {
      return sellJournal.map((j) => {
        const pair = j.pair || 'SPOT/USDT';
        const baseSymbol = pair.split('/')[0].replace(/[^A-Z0-9]/gi, '').toUpperCase();
        const pnlNum = Number(j.pnlNum || 0);
        return {
          id: String(j.id),
          symbol: pair,
          baseSymbol,
          quantity: j.quantity || '--',
          entry: j.entry || '$0.00',
          exit: j.exit || '$0.00',
          pnlNum,
          pnlPct: j.pnlPct || '0.00%',
          date: j.date || '',
          note: j.note || '',
          createdAt: j.createdAt || '',
        };
      });
    }
    return positions
      .filter((p) => p.status === 'closed')
      .map((p) => {
        const baseSymbol = String(p.symbol || '').split('/')[0].replace(/[^A-Z0-9]/gi, '').toUpperCase();
        const pnlNum = Number(p.realized_pnl || 0);
        const cost = Number(p.entry_price || 0) * Number(p.quantity || 0);
        const pct = cost > 0 ? (pnlNum / cost) * 100 : 0;
        return {
          id: String(p.id),
          symbol: p.symbol,
          baseSymbol,
          quantity: `${Number(p.quantity || 0).toLocaleString()} ${baseSymbol}`,
          entry: p.entry_price > 0 ? `$${Number(p.entry_price).toFixed(4)}` : '$0.00',
          exit: p.mark_price > 0 ? `$${Number(p.mark_price).toFixed(4)}` : '$0.00',
          pnlNum,
          pnlPct: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
          date: p.updated_at ? new Date(p.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '',
          note: '',
          createdAt: p.updated_at || '',
        };
      });
  }, [journal, positions]);

  const totalRealizedPnl = useMemo(
    () => +closedExecutions.reduce((sum, c) => sum + (c.pnlNum || 0), 0).toFixed(2),
    [closedExecutions]
  );

  const totalInvestedCost = openPositions.reduce((sum, p) => sum + p.costBasis, 0);
  const totalLiveValue = openPositions.reduce((sum, p) => sum + p.liveValue, 0);
  const totalUnrealizedPnl = +(totalLiveValue - totalInvestedCost).toFixed(2);
  const totalPnlPct = totalInvestedCost > 0 ? (totalUnrealizedPnl / totalInvestedCost) * 100 : 0;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll(true);
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  const handleConfirmClose = async () => {
    if (!selectedClosePos) return;
    setIsSelling(true);
    setSellError(null);
    setPageSellError(null);
    if (sellErrorTimerRef.current) {
      clearTimeout(sellErrorTimerRef.current);
      sellErrorTimerRef.current = null;
    }
    try {
      const closed = await closePosition(
        selectedClosePos.id,
        selectedClosePos.symbol,
        selectedClosePos.qty,
        closeQuoteAsset
      );
      if (!closed) {
        const guided = formatCloseErrorGuidance('Could not complete spot market sell on exchange.', selectedClosePos.exchange);
        setSellError(guided);
        showTransientPageError(guided);
        return;
      }
      const soldQty = Number(closed.executedQty || closed.quantity || selectedClosePos.qty);
      const exitPx = Number(closed.exitPrice || closed.mark_price || selectedClosePos.liveMarkPrice);
      const actualQuote =
        closed.pair && String(closed.pair).includes('/')
          ? String(closed.pair).split('/')[1]
          : closeQuoteAsset;
      const proceeds = Number(closed.receivedQuote || +(soldQty * exitPx).toFixed(2));
      const realizedVal = Number(closed.realizedPnl ?? closed.realized_pnl ?? 0);
      const cancelledSells = Number(closed.cancelledSellOrders || 0) + Number(closed.cancelledOcoLists || 0);
      const keptBuys = Number(closed.preservedBuyOrders || 0);
      const orderNoteParts: string[] = [];
      if (cancelledSells > 0) {
        orderNoteParts.push(`${cancelledSells} pending ${selectedClosePos.baseSymbol} SELL/OCO order(s) auto-cancelled`);
      }
      if (keptBuys > 0) {
        orderNoteParts.push(`${keptBuys} pending BUY order(s) preserved untouched`);
      }
      const suffix = orderNoteParts.length > 0 ? ` (${orderNoteParts.join(' · ')})` : '';
      const venueTag = `${String(closed.exchange || selectedClosePos.exchange || 'exchange').toUpperCase()} ${closed.mode === 'demo' ? 'Demo' : closed.mode === 'paper' ? 'Paper' : 'Live'}`;
      const pnlNote = `Realized P&L: ${realizedVal >= 0 ? '+' : '-'}$${Math.abs(realizedVal).toFixed(2)}`;
      setSellSuccessMsg(
        `Sold ${soldQty.toLocaleString()} ${selectedClosePos.baseSymbol} on ${venueTag} for ~$${proceeds.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${actualQuote} (${pnlNote})!${suffix}`
      );
      setSellError(null);
      setPageSellError(null);
      setSelectedClosePos(null);
      if (sellSuccessTimerRef.current) clearTimeout(sellSuccessTimerRef.current);
      sellSuccessTimerRef.current = setTimeout(() => setSellSuccessMsg(null), 6500);
    } catch (err: any) {
      const guided = formatCloseErrorGuidance(err?.message || 'Failed to execute spot sell on exchange', selectedClosePos.exchange);
      setSellError(guided);
      showTransientPageError(guided);
    } finally {
      setIsSelling(false);
    }
  };

  const formatPrice = (price: number) => {
    if (price <= 0) return '$0.00';
    if (price < 0.001) return `$${price.toFixed(6)}`;
    if (price < 1) return `$${price.toFixed(4)}`;
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatPnl = (val: number, pct?: number) => {
    const sign = val >= 0 ? '+' : '-';
    const formattedVal = `${sign}$${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (typeof pct === 'number') {
      const formattedPct = `(${sign}${Math.abs(pct).toFixed(2)}%)`;
      return `${formattedVal} ${formattedPct}`;
    }
    return formattedVal;
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Positions</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {openPositions.length} open · Unrealized P&amp;L:{' '}
              <span
                className={`font-bold tabular-nums ${
                  totalUnrealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'
                }`}
              >
                {formatPnl(totalUnrealizedPnl, totalPnlPct)}
              </span>
              {' · '}Realized P&amp;L:{' '}
              <span
                className={`font-bold tabular-nums ${
                  totalRealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'
                }`}
              >
                {formatPnl(totalRealizedPnl)}
              </span>
              <span className="text-xs text-foreground-500 ml-1.5 capitalize">
                · {mode} mode
              </span>
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200/90 text-foreground-300 hover:text-foreground-100 text-sm font-medium transition-all cursor-pointer whitespace-nowrap shadow-xs active:scale-95 disabled:opacity-50"
          >
            <i className={`ri-refresh-line ${refreshing ? 'animate-spin text-primary-400' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {/* Genuine Error Toast (Shows ONLY on genuine exchange/API error for 5 seconds) */}
        {pageSellError && (
          <div className="p-4 rounded-xl bg-danger-500/10 border border-danger-500/35 text-danger-400 text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in shadow-xs">
            <div className="flex items-center gap-2.5">
              <i className="ri-error-warning-fill text-base shrink-0" />
              <span>{pageSellError}</span>
            </div>
            <button
              onClick={() => setPageSellError(null)}
              className="text-danger-400 hover:text-danger-200 cursor-pointer p-1"
            >
              <i className="ri-close-line" />
            </button>
          </div>
        )}

        {/* Success Toast */}
        {sellSuccessMsg && (
          <div className="p-4 rounded-xl bg-accent-500/10 border border-accent-500/30 text-accent-400 text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in shadow-xs">
            <div className="flex items-center gap-2">
              <i className="ri-checkbox-circle-fill text-base shrink-0" />
              <span>{sellSuccessMsg}</span>
            </div>
            <button
              onClick={() => setSellSuccessMsg(null)}
              className="text-accent-400 hover:text-accent-200 cursor-pointer p-1"
            >
              <i className="ri-close-line" />
            </button>
          </div>
        )}

        {/* Loading & Error */}
        {loading && (
          <div className="glass-card p-8 text-center">
            <SolidSpinner size="md" />
          </div>
        )}

        {error && (
          <div className="glass-card p-5 border border-danger-500/20 bg-danger-500/5">
            <div className="flex items-center gap-3">
              <i className="ri-error-warning-line text-danger-400 text-xl" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-danger-400">Failed to sync positions</p>
                <p className="text-xs text-foreground-500 mt-0.5">{error}</p>
              </div>
              <button
                onClick={handleRefresh}
                className="px-4 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-sm hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Summary KPI Cards (Pure Spot Metrics - Live Unrealized + Realized P&L) */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="glass-card p-4">
            <p className="text-xs text-foreground-500 font-medium">Active Spot Holdings</p>
            <p className="text-xl font-bold mt-1 text-foreground-50 tabular-nums">
              {openPositions.length}
            </p>
            <p className="text-[11px] text-foreground-500 mt-0.5 capitalize">
              {mode} Spot Vault
            </p>
          </div>

          <div className="glass-card p-4">
            <p className="text-xs text-foreground-500 font-medium">Unrealized P&amp;L (Open)</p>
            <p
              className={`text-xl font-bold mt-1 tabular-nums ${
                totalUnrealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'
              }`}
            >
              {formatPnl(totalUnrealizedPnl)}
            </p>
            <p
              className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                totalUnrealizedPnl >= 0 ? 'text-accent-500' : 'text-danger-500'
              }`}
            >
              {totalUnrealizedPnl >= 0 ? '+' : '-'}{Math.abs(totalPnlPct).toFixed(2)}% net
            </p>
          </div>

          <div className="glass-card p-4">
            <p className="text-xs text-foreground-500 font-medium">Realized P&amp;L (Closed)</p>
            <p
              className={`text-xl font-bold mt-1 tabular-nums ${
                totalRealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'
              }`}
            >
              {formatPnl(totalRealizedPnl)}
            </p>
            <p className="text-[11px] text-foreground-500 mt-0.5 tabular-nums">
              {closedExecutions.length} closed sell{closedExecutions.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="glass-card p-4">
            <p className="text-xs text-foreground-500 font-medium">Total Invested Capital</p>
            <p className="text-xl font-bold mt-1 text-foreground-50 tabular-nums">
              ${totalInvestedCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-foreground-500 mt-0.5">Spot Cost Basis</p>
          </div>

          <div className="glass-card p-4 col-span-2 md:col-span-1">
            <p className="text-xs text-foreground-500 font-medium">Live Market Valuation</p>
            <p className="text-xl font-bold mt-1 text-primary-400 tabular-nums">
              ${totalLiveValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-foreground-500 mt-0.5">Mark-to-Market</p>
          </div>
        </div>

        {/* Empty State */}
        {!loading && openPositions.length === 0 && (
          <div className="glass-card p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
              <i className="ri-exchange-funds-line text-2xl text-foreground-500" />
            </div>
            <p className="text-base font-semibold text-foreground-200">No active spot positions</p>
            <p className="text-sm text-foreground-500 mt-1">
              Acquire a spot asset or place an order in {mode} trading mode
            </p>
            <a
              href="/app/trading/orders"
              className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <i className="ri-add-line" />
              Go to Orders
            </a>
          </div>
        )}

        {/* Spot Positions List */}
        {openPositions.length > 0 && (
          <div className="space-y-3">
            {openPositions.map((pos) => {
              return (
                <div
                  key={pos.id}
                  className="glass-card p-5 hover:bg-background-200/40 transition-all border border-background-200/60 shadow-sm"
                >
                  {/* Card Header (Clean: SPOT and Live Badges Removed) */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <CryptoIcon symbol={pos.baseSymbol} size="md" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold text-foreground-50">
                            {pos.symbol}
                          </span>
                        </div>
                        <p className="text-xs text-foreground-500 mt-0.5 capitalize">
                          {pos.exchange || 'Binance'} · Spot Wallet
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-xl font-bold tabular-nums ${
                          pos.isWin ? 'text-accent-400' : 'text-danger-400'
                        }`}
                      >
                        {formatPnl(pos.unrealizedPnl)}
                      </p>
                      <p
                        className={`text-xs font-semibold tabular-nums ${
                          pos.isWin ? 'text-accent-500' : 'text-danger-500'
                        }`}
                      >
                        {pos.isWin ? '+' : '-'}{Math.abs(pos.pnlPct).toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  {/* 5-Column Spot Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-4">
                    <div className="bg-background-200/40 rounded-xl p-2.5 border border-background-200/40">
                      <p className="text-[10px] text-foreground-500 font-medium">Holdings (Qty)</p>
                      <p className="text-xs font-bold text-foreground-200 mt-0.5 tabular-nums truncate">
                        {pos.qty.toLocaleString('en-US', { maximumFractionDigits: 6 })} {pos.baseSymbol}
                      </p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 border border-background-200/40">
                      <p className="text-[10px] text-foreground-500 font-medium">Avg Buy Price</p>
                      <p className="text-xs font-bold text-foreground-200 mt-0.5 tabular-nums">
                        {formatPrice(pos.entryPrice)}
                      </p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 border border-background-200/40">
                      <p className="text-[10px] text-foreground-500 font-medium">Current Live Price</p>
                      <p className="text-xs font-bold text-foreground-100 mt-0.5 tabular-nums">
                        {formatPrice(pos.liveMarkPrice)}
                      </p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 border border-background-200/40">
                      <p className="text-[10px] text-foreground-500 font-medium">Cost Basis</p>
                      <p className="text-xs font-bold text-foreground-200 mt-0.5 tabular-nums">
                        ${pos.costBasis.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 border border-background-200/40">
                      <p className="text-[10px] text-foreground-500 font-medium">Live Market Value</p>
                      <p className="text-xs font-bold text-foreground-100 mt-0.5 tabular-nums">
                        ${pos.liveValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  {/* Return Progression Bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-[10px] text-foreground-500 mb-1.5 font-medium">
                      <span>Unrealized Return (All-Time)</span>
                      <span className={`font-semibold tabular-nums ${pos.isWin ? 'text-accent-400' : 'text-danger-400'}`}>
                        {pos.isWin ? '+' : '-'}{Math.abs(pos.pnlPct).toFixed(2)}% {pos.isWin ? 'Gain' : 'Drawdown'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-background-200/60 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${pos.isWin ? 'bg-accent-500' : 'bg-danger-500'}`}
                        style={{ width: `${Math.min(100, Math.max(5, Math.abs(pos.pnlPct) * 2))}%` }}
                      />
                    </div>
                  </div>

                  {/* Footer & Professional Institutional Sell Button */}
                  <div className="flex items-center gap-3 text-xs text-foreground-500 pt-3 border-t border-background-200/50 flex-wrap justify-between">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span>Vault: <strong className="text-foreground-300">Spot Acquired</strong></span>
                      <span>Realized P&amp;L: <strong className={Number(pos.realized_pnl) >= 0 ? 'text-accent-400' : 'text-danger-400'}>{formatPnl(Number(pos.realized_pnl))}</strong></span>
                      <span className="text-foreground-500 text-[11px]">
                        Opened {new Date(pos.created_at || '2026-11-08T16:00:00Z').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setSellError(null);
                        const exLower = String(pos.exchange || '').toLowerCase();
                        const pairQuote = pos.symbol.includes('/') ? pos.symbol.split('/')[1].toUpperCase() : '';
                        const defaultQ =
                          pairQuote || (exLower === 'coinbase' || exLower === 'kraken' ? 'USD' : 'USDT');
                        setCloseQuoteAsset(defaultQ);
                        setSelectedClosePos(pos);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-danger-500/10 hover:bg-danger-500/20 text-danger-400 border border-danger-500/25 font-semibold text-xs transition-all cursor-pointer whitespace-nowrap shadow-xs hover:border-danger-500/40 active:scale-95"
                    >
                      <i className="ri-logout-box-r-line text-sm" />
                      <span>Sell / Close Spot</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Realized / Closed Spot Executions History */}
        {closedExecutions.length > 0 && (
          <div className="glass-card p-5 border border-background-200/60 shadow-sm space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <i className="ri-history-line text-primary-400 text-base" />
                <h2 className="text-sm font-bold text-foreground-100">Closed Spot Executions (Realized P&amp;L)</h2>
              </div>
              <span className={`text-xs font-bold tabular-nums ${totalRealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                Net Realized: {formatPnl(totalRealizedPnl)}
              </span>
            </div>
            <div className="divide-y divide-background-200/40">
              {closedExecutions.slice(0, 10).map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs">
                  <div className="flex items-center gap-2.5">
                    <CryptoIcon symbol={c.baseSymbol} size="sm" />
                    <div>
                      <span className="font-bold text-foreground-100">{c.symbol}</span>
                      <span className="text-foreground-500 ml-2">{c.quantity}</span>
                      {c.date && <span className="text-foreground-500 ml-2">· {c.date}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-foreground-500 hidden sm:inline">
                      Buy {c.entry} → Sell {c.exit}
                    </span>
                    <span className={`font-bold ${c.pnlNum >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                      {formatPnl(c.pnlNum)} ({c.pnlPct})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Institutional Spot Market Sell Confirmation Modal */}
        {selectedClosePos && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="glass-card border border-background-200/80 shadow-2xl max-w-md w-full p-6 space-y-5 animate-scale-in">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-background-200/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-danger-500/10 text-danger-400 flex items-center justify-center">
                    <i className="ri-logout-box-r-line text-lg" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground-50">Confirm Spot Market Sell</h3>
                    <p className="text-xs text-foreground-500">Liquidate holding into {closeQuoteAsset} cash</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!isSelling) setSelectedClosePos(null);
                  }}
                  disabled={isSelling}
                  className="text-foreground-500 hover:text-foreground-200 text-lg transition-colors cursor-pointer p-1"
                >
                  <i className="ri-close-line" />
                </button>
              </div>

              {/* Asset Preview */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-background-200/40 border border-background-200/50">
                <CryptoIcon symbol={selectedClosePos.baseSymbol} size="lg" />
                <div className="flex-1">
                  <p className="text-base font-bold text-foreground-50">{selectedClosePos.symbol}</p>
                  <p className="text-xs text-foreground-500 capitalize">
                    {selectedClosePos.exchange || 'Binance'} · {selectedClosePos.mode === 'demo' ? 'Demo Account' : selectedClosePos.mode === 'paper' ? 'Paper Vault' : 'Live Spot Vault'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-background-200 text-foreground-300">
                    Market Sell
                  </span>
                </div>
              </div>

              {/* Order Details Breakdown */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-background-200/30">
                  <span className="text-foreground-500">Selling Quantity</span>
                  <span className="font-bold text-foreground-100 tabular-nums">
                    {selectedClosePos.qty.toLocaleString('en-US', { maximumFractionDigits: 6 })} {selectedClosePos.baseSymbol}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-background-200/30">
                  <span className="text-foreground-500">Live Market Price</span>
                  <span className="font-bold text-foreground-100 tabular-nums">
                    {formatPrice(selectedClosePos.liveMarkPrice)}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-background-200/30">
                  <span className="text-foreground-500">Cost Basis (Invested)</span>
                  <span className="font-semibold text-foreground-300 tabular-nums">
                    ${selectedClosePos.costBasis.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-background-200/30 gap-2">
                  <span className="text-foreground-500">Convert Into Cash</span>
                  <div className="flex items-center gap-1">
                    {Array.from(new Set(['USDT', 'USDC', 'USD', 'FDUSD'])).map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={isSelling}
                        onClick={() => setCloseQuoteAsset(q)}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                          closeQuoteAsset === q
                            ? 'bg-primary-500/20 text-primary-400 border-primary-500/40'
                            : 'bg-background-200/40 text-foreground-400 border-transparent hover:text-foreground-200'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between py-1 border-b border-background-200/30">
                  <span className="text-foreground-500">Estimated Proceeds ({closeQuoteAsset})</span>
                  <span className="font-bold text-accent-400 tabular-nums text-sm">
                    ~${selectedClosePos.liveValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {closeQuoteAsset}
                  </span>
                </div>

                <div className="flex justify-between py-1">
                  <span className="text-foreground-500">Estimated Realized P&amp;L</span>
                  <span
                    className={`font-bold tabular-nums ${
                      selectedClosePos.isWin ? 'text-accent-400' : 'text-danger-400'
                    }`}
                  >
                    {formatPnl(selectedClosePos.unrealizedPnl, selectedClosePos.pnlPct)}
                  </span>
                </div>
              </div>

              {/* Execution Route Info */}
              <div className="p-3.5 rounded-xl bg-background-200/80 border border-background-300/60 text-xs text-foreground-200 flex items-start gap-2.5 leading-relaxed">
                <i className="ri-shield-check-line text-base text-primary-500 mt-0.5 shrink-0" />
                <span>
                  Executes an immediate <strong className="text-foreground-50">Spot Market Sell</strong>. Only pending <strong className="text-foreground-50">SELL orders</strong> (OCO, Take-Profit, Stop-Loss, or Limit Sell) for {selectedClosePos.baseSymbol} will auto-cancel; any pending <strong className="text-foreground-50">BUY orders (including with TP/SL)</strong> remain untouched.
                </span>
              </div>

              {sellError && (
                <div className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-xs text-danger-400 flex items-center gap-2">
                  <i className="ri-error-warning-line text-sm shrink-0" />
                  <span>{sellError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => setSelectedClosePos(null)}
                  disabled={isSelling}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 hover:bg-background-200 text-foreground-300 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmClose}
                  disabled={isSelling}
                  className={`flex-1 py-2.5 rounded-xl text-white font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-2 ${
                    isSelling
                      ? 'bg-danger-600/95 cursor-wait'
                      : 'bg-danger-500 hover:bg-danger-600 cursor-pointer active:scale-95'
                  }`}
                >
                  {isSelling ? (
                    <>
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-white/35 border-t-white animate-spin shrink-0" />
                      <span>Selling on Exchange...</span>
                    </>
                  ) : (
                    <>
                      <i className="ri-check-line font-bold" />
                      <span>Confirm Market Sell</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
