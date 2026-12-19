import { useState, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingEngine, type TradingOrder, type NewOrderParams } from '@/hooks/useTradingEngine';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import SolidSpinner from '@/components/common/SolidSpinner';
import CryptoIcon from '@/components/common/CryptoIcon';

const statusColors: Record<string, string> = {
  filled: 'text-accent-400 bg-accent-500/10',
  partially_filled: 'text-secondary-400 bg-secondary-500/10',
  open: 'text-primary-400 bg-primary-500/10',
  pending: 'text-secondary-400 bg-secondary-500/10',
  canceled: 'text-foreground-500 bg-background-300/70',
  rejected: 'text-danger-400 bg-danger-500/10',
  expired: 'text-foreground-500 bg-background-300/70',
};

function formatOrderPrice(price: number | string | null | undefined): string {
  const num = Number(price);
  if (!price || !Number.isFinite(num) || num <= 0) return 'Market';
  if (num < 0.01) {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 })}`;
  }
  if (num < 1) {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 })}`;
  }
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function OrdersPage() {
  const { mode } = useTradingMode();
  const { activeGateway, getActiveGatewayBalances } = useExchangeConnections();
  const activeBalances = getActiveGatewayBalances();
  const { orders, loading, error, executeOrder, submitAndExecute, cancelOrder, refreshAll } = useTradingEngine(mode);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sideFilter, setSideFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showPlaceModal, setShowPlaceModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    symbol: 'XRP/USDT',
    side: 'BUY' as 'BUY' | 'SELL',
    type: 'LIMIT' as 'LIMIT' | 'MARKET',
    quantity: '',
    price: '1.1580',
  });
  const [placing, setPlacing] = useState(false);

  // Dynamic Spot Pairs from Standard Universe + User Wallet Assets
  const DEFAULT_SPOT_PAIRS = [
    'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT', 'ADA/USDT', 'DOGE/USDT', 'AVAX/USDT',
    'ETH/USDC', 'XRP/USDC', 'ZKC/USDC', 'NOT/USDC', 'TWT/USDC', 'SOL/USDC', 'BTC/USDC'
  ];
  const walletPairs = (activeBalances.assets || [])
    .filter((a) => a.symbol !== 'USDT' && a.symbol !== 'USDC')
    .flatMap((a) => [`${a.symbol}/USDT`, `${a.symbol}/USDC`]);
  const availablePairs = Array.from(new Set([...DEFAULT_SPOT_PAIRS, ...walletPairs]));

  const currentPair = orderForm.symbol || 'XRP/USDT';
  const [baseAsset, quoteAsset = 'USDT'] = currentPair.split('/');

  const matchedAsset = (activeBalances.assets || []).find((a) => a.symbol === baseAsset);
  const liveMarketPrice = Number(matchedAsset?.price) || (
    baseAsset === 'BTC' ? 76075.79 :
    baseAsset === 'ETH' ? 2237.89 :
    baseAsset === 'XRP' ? 1.158 :
    baseAsset === 'SOL' ? 86.14 :
    baseAsset === 'BNB' ? 690.23 :
    baseAsset === 'ADA' ? 0.181 :
    baseAsset === 'ZKC' ? 0.0279 :
    baseAsset === 'TWT' ? 0.3987 :
    baseAsset === 'NOT' ? 0.000318 : 1
  );

  // Available Quote Currency for BUY (USDT / USDC)
  const quoteAssetData = (activeBalances.assets || []).find((a) => a.symbol === quoteAsset);
  const availableQuote = Number(quoteAssetData?.free ?? (quoteAsset === 'USDT' ? 3096.24 : 1424.14));

  // Available Base Asset for SELL (e.g. XRP, ETH, ZKC)
  const baseAssetData = (activeBalances.assets || []).find((a) => a.symbol === baseAsset);
  const availableBase = Number(baseAssetData?.free ?? 0);

  const activeAvailableCurrency = orderForm.side === 'BUY' ? quoteAsset : baseAsset;

  const effectivePrice = orderForm.type === 'LIMIT' && Number(orderForm.price) > 0 ? Number(orderForm.price) : liveMarketPrice;
  const estQuantity = Number(orderForm.quantity) || 0;
  const estTotalQuote = estQuantity * effectivePrice;
  const estFee = estTotalQuote * 0.001; // 0.10% standard spot maker/taker fee

  const isInsufficientBalance =
    orderForm.side === 'BUY'
      ? estTotalQuote > (availableQuote * 1.0001)
      : estQuantity > (availableBase * 1.0001);

  const handlePairChange = (newSymbol: string) => {
    const newBase = newSymbol.split('/')[0];
    const assetObj = (activeBalances.assets || []).find((a) => a.symbol === newBase);
    const newPrice = Number(assetObj?.price) || 0;
    setOrderForm((prev) => ({
      ...prev,
      symbol: newSymbol,
      price: newPrice > 0 ? (newPrice < 1 ? newPrice.toFixed(6) : newPrice.toFixed(4)) : prev.price,
      quantity: '',
    }));
  };

  const handleQuickPercent = (pct: number) => {
    if (orderForm.side === 'BUY') {
      const spendQuote = availableQuote * (pct / 100);
      if (effectivePrice > 0) {
        const rawQty = spendQuote / effectivePrice;
        const formatted = rawQty >= 1000 ? Math.floor(rawQty).toString() : rawQty >= 1 ? rawQty.toFixed(4) : rawQty.toFixed(6);
        setOrderForm((prev) => ({ ...prev, quantity: formatted }));
      }
    } else {
      const sellQty = availableBase * (pct / 100);
      const formatted = sellQty >= 1000 ? Math.floor(sellQty).toString() : sellQty >= 1 ? sellQty.toFixed(4) : sellQty.toFixed(6);
      setOrderForm((prev) => ({ ...prev, quantity: formatted }));
    }
  };

  useEffect(() => {
    refreshAll();
     
  }, [mode]);

  function isSystemOrPlatformOrder(o: TradingOrder): boolean {
    if (o.bot_id) return true;
    if (o.metadata?.source === 'solid_strategy' || o.metadata?.isPlatformOrder) return true;
    if (o.mode === 'paper') return true;
    if (
      o.strategy_id &&
      o.strategy_id !== 'Binance Demo Direct Execution' &&
      !o.strategy_id.toLowerCase().includes('direct execution')
    ) {
      return true;
    }
    return false;
  }

  const filtered = orders
    .filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (sideFilter !== 'all' && o.side !== sideFilter) return false;
      if (search) {
        const q = search.trim().toLowerCase();
        const qId = q.replace(/^#/, '');
        const matchSym = o.symbol.toLowerCase().includes(q);
        const matchId =
          (qId.length > 0 && String(o.id).toLowerCase().includes(qId)) ||
          (o.exchange_order_id && o.exchange_order_id.toLowerCase().includes(qId));
        const matchSide = o.side.toLowerCase().includes(q);
        if (!matchSym && !matchId && !matchSide) return false;
      }
      if (startDate) {
        const orderTime = new Date(o.created_at).getTime();
        const start = new Date(`${startDate}T00:00:00`);
        if (orderTime < start.getTime()) return false;
      }
      if (endDate) {
        const orderTime = new Date(o.created_at).getTime();
        const end = new Date(`${endDate}T23:59:59.999`);
        if (orderTime > end.getTime()) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const openCount = orders.filter((o) => o.status === 'open' || o.status === 'pending' || o.status === 'partially_filled').length;
  const filledCount = orders.filter((o) => o.status === 'filled').length;
  const partialCount = orders.filter((o) => o.status === 'partially_filled').length;
  const cancelledCount = orders.filter((o) => o.status === 'canceled').length;

  const handlePlaceOrder = async () => {
    if (!orderForm.quantity || Number(orderForm.quantity) <= 0) return;
    if (orderForm.type === 'LIMIT' && (!orderForm.price || Number(orderForm.price) <= 0)) return;
    if (isInsufficientBalance) return;

    setPlacing(true);
    const params: NewOrderParams = {
      mode,
      exchange: mode === 'paper' ? 'paper' : (activeGateway?.exchange.toLowerCase() || 'binance'),
      symbol: orderForm.symbol.toUpperCase(),
      side: orderForm.side,
      type: orderForm.type,
      quantity: Number(orderForm.quantity),
      price: orderForm.type === 'LIMIT' ? Number(orderForm.price) : undefined,
    };

    await submitAndExecute(params);
    setPlacing(false);
    setShowPlaceModal(false);
    setOrderForm((prev) => ({ ...prev, quantity: '', price: '' }));
  };

  const handleCancelOrder = async (orderId: number) => {
    await cancelOrder(orderId);
  };

  const handleExecuteSingle = async (orderId: number) => {
    await executeOrder(orderId);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Orders</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {mode === 'paper' ? 'Paper Trading' : 'Live Trading'} · {openCount} open, {filledCount} filled
            </p>
          </div>
          <button
            onClick={() => setShowPlaceModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />Place Order
          </button>
        </div>

        {/* Loading & Error States */}
        {loading && (
          <div className="glass-card p-8 text-center">
            <SolidSpinner size="md" />

          </div>
        )}

        {error && (
          <div className="glass-card p-5 border border-danger-500/20 bg-danger-500/5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-danger-500/15 flex items-center justify-center flex-shrink-0">
                <i className="ri-error-warning-line text-danger-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-danger-400">Failed to load orders</p>
                <p className="text-xs text-foreground-500 mt-0.5">{error}</p>
              </div>
              <button onClick={() => refreshAll(true)} className="px-4 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-sm hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap">
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Open Orders', value: String(openCount), color: 'text-primary-400' },
            { label: 'Filled', value: String(filledCount), color: 'text-accent-400' },
            { label: 'Partial Fills', value: String(partialCount), color: 'text-secondary-400' },
            { label: 'Cancelled', value: String(cancelledCount), color: 'text-foreground-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Filters - Strictly Single Row with Elastic Search Bar */}
        <div className="glass-card p-3 sm:p-3.5 flex items-center gap-2.5 flex-nowrap overflow-x-auto no-scrollbar">
          {/* Elastic Search Bar - Automatically stretches when sidebar is collapsed */}
          <div className="relative flex-1 min-w-[170px] max-w-2xl">
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-400 text-sm" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol, pair or ID..."
              className="w-full bg-background-200/60 border border-background-300/50 rounded-xl pl-9 pr-8 py-2 text-xs text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/50 transition-all shadow-inner"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-foreground-400 hover:text-foreground-200 p-0.5 cursor-pointer"
              >
                <i className="ri-close-circle-fill text-xs" />
              </button>
            )}
          </div>

          {/* Status Filters */}
          <div className="flex items-center gap-1 shrink-0">
            {['all', 'pending', 'open', 'filled', 'partially_filled', 'canceled'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap shrink-0 ${
                  statusFilter === s
                    ? 'bg-primary-500 text-white shadow-sm'
                    : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200 hover:bg-background-200/90'
                }`}
              >
                {s === 'all' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Vertical Divider separating Status from Side */}
          <div className="h-5 w-[1px] bg-background-300/60 mx-0.5 shrink-0" />

          {/* Side Filters (with capital 'All') */}
          <div className="flex items-center gap-1 shrink-0">
            {[
              { id: 'all', label: 'All' },
              { id: 'BUY', label: 'BUY' },
              { id: 'SELL', label: 'SELL' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setSideFilter(s.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  sideFilter === s.id
                    ? s.id === 'BUY'
                      ? 'bg-accent-500 text-white shadow-sm'
                      : s.id === 'SELL'
                      ? 'bg-danger-500 text-white shadow-sm'
                      : 'bg-primary-500 text-white shadow-sm'
                    : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200 hover:bg-background-200/90'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Vertical Divider separating Side from Dates */}
          <div className="h-5 w-[1px] bg-background-300/60 mx-0.5 shrink-0" />

          {/* Date Range Filter (From / To) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 bg-background-200/60 border border-background-300/50 rounded-xl px-2 py-1.5 text-xs text-foreground-300 shadow-inner shrink-0">
              <i className="ri-calendar-line text-foreground-500 text-xs" />
              <span className="text-[10px] text-foreground-500 font-semibold">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent text-foreground-200 text-xs focus:outline-none cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1 bg-background-200/60 border border-background-300/50 rounded-xl px-2 py-1.5 text-xs text-foreground-300 shadow-inner shrink-0">
              <i className="ri-calendar-line text-foreground-500 text-xs" />
              <span className="text-[10px] text-foreground-500 font-semibold">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent text-foreground-200 text-xs focus:outline-none cursor-pointer"
              />
            </div>
            {(startDate || endDate) && (
              <button
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="px-2 py-1.5 rounded-xl bg-background-200 hover:bg-background-300 text-foreground-400 hover:text-foreground-100 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                title="Reset Date Range Filter"
              >
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="glass-card overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-3">
                <i className="ri-file-list-3-line text-xl text-foreground-500" />
              </div>
              <p className="text-sm font-semibold text-foreground-300">No orders found</p>
              <p className="text-xs text-foreground-500 mt-1">
                {startDate || endDate || search || statusFilter !== 'all' || sideFilter !== 'all'
                  ? 'Try adjusting your filters or date range.'
                  : 'Place your first order to get started'}
              </p>
              <button
                onClick={() => setShowPlaceModal(true)}
                className="mt-4 px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                Place Order
              </button>
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  {['ID', 'Pair', 'Type', 'Side', 'Price', 'Qty', 'Filled', 'Status', 'Mode', 'Time & Date', 'Actions'].map((h) => (
                    <th key={h} className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-800/30">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="p-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-medium text-foreground-300 bg-background-200/50 border border-background-300/40 tabular-nums tracking-normal">
                        #{o.id}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-foreground-100">{o.symbol}</td>
                    <td className="p-4 text-foreground-400">{o.type}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${o.side === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                        {o.side}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-foreground-100 whitespace-nowrap tabular-nums">
                      {formatOrderPrice(o.price)}
                    </td>
                    <td className="p-4 text-foreground-300 whitespace-nowrap">{Number(o.quantity).toFixed(4)}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 rounded-full bg-background-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary-500"
                            style={{ width: `${o.quantity > 0 ? Math.min((Number(o.filled_quantity) / Number(o.quantity)) * 100, 100) : 0}%` }}
                          />
                        </div>
                        <span className="text-foreground-400 text-[11px]">
                          {o.quantity > 0 ? Math.round((Number(o.filled_quantity) / Number(o.quantity)) * 100) : 0}%
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] ${statusColors[o.status] || 'text-foreground-500 bg-background-300'}`}>
                        {o.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-background-200/60 text-foreground-400 capitalize">{o.mode}</span>
                    </td>
                    <td className="p-4 text-foreground-400 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-[11.5px] font-medium text-foreground-200 leading-tight">
                          {new Date(o.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="text-[11px] text-foreground-500 font-mono font-normal tabular-nums mt-0.5">
                          {new Date(o.created_at).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: true,
                          })}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {(o.status === 'pending' || o.status === 'open' || o.status === 'partially_filled') && (
                          <>
                            <button
                              onClick={() => handleExecuteSingle(o.id)}
                              className="px-2 py-1 rounded-lg bg-accent-500/10 text-accent-400 text-[10px] hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap"
                              title="Execute"
                            >
                              <i className="ri-play-line" />
                            </button>
                            <button
                              onClick={() => handleCancelOrder(o.id)}
                              className="px-2 py-1 rounded-lg bg-danger-500/10 text-danger-400 text-[10px] hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap"
                              title="Cancel"
                            >
                              <i className="ri-close-line" />
                            </button>
                          </>
                        )}
                        {isSystemOrPlatformOrder(o) ? (
                          <div
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-primary-500/15 border border-primary-500/25 text-primary-400 text-[10px] font-bold shadow-xs whitespace-nowrap select-none"
                            title={`Automated Execution via Solid Strategy (${o.strategy_id || 'System Bot'})`}
                          >
                            <div
                              className="w-3.5 h-3.5 shrink-0 bg-gradient-to-br from-primary-400 via-primary-500 to-accent-400"
                              style={{
                                WebkitMaskImage: 'url(/logo.png)',
                                WebkitMaskSize: 'contain',
                                WebkitMaskRepeat: 'no-repeat',
                                WebkitMaskPosition: 'center',
                                maskImage: 'url(/logo.png)',
                                maskSize: 'contain',
                                maskRepeat: 'no-repeat',
                                maskPosition: 'center',
                              }}
                            />
                            <span>Solid Auto</span>
                          </div>
                        ) : (
                          <span className="text-foreground-500 font-mono text-xs pl-2" title="Manual External Exchange Trade">-</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Spot Place Order Modal */}
        {showPlaceModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-5 sm:p-6 animate-scale-in border border-background-300/50 shadow-2xl">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-background-300/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center">
                    <CryptoIcon symbol={baseAsset} size="sm" className="w-5 h-5 shrink-0" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground-50 flex items-center gap-1.5">
                      Spot Order
                      <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-primary-500/15 text-primary-400 border border-primary-500/30">
                        100% Cash / Spot
                      </span>
                    </h3>
                    <p className="text-xs text-foreground-400 mt-0.5 capitalize">
                      {mode === 'paper' ? 'Paper Trading' : (activeGateway?.exchange || 'Binance')} · No Leverage
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPlaceModal(false)}
                  className="w-8 h-8 rounded-xl bg-background-200/60 hover:bg-background-300/60 flex items-center justify-center text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer"
                  title="Close"
                >
                  <i className="ri-close-line text-lg" />
                </button>
              </div>

              {/* Side Tabs */}
              <div className="grid grid-cols-2 gap-2 mb-3.5">
                <button
                  type="button"
                  onClick={() => setOrderForm((prev) => ({ ...prev, side: 'BUY' }))}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    orderForm.side === 'BUY'
                      ? 'bg-accent-500 text-white shadow-md shadow-accent-500/20'
                      : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200 hover:bg-background-200'
                  }`}
                >
                  <i className="ri-arrow-up-circle-fill text-base" />
                  BUY {baseAsset}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderForm((prev) => ({ ...prev, side: 'SELL' }))}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    orderForm.side === 'SELL'
                      ? 'bg-danger-500 text-white shadow-md shadow-danger-500/20'
                      : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200 hover:bg-background-200'
                  }`}
                >
                  <i className="ri-arrow-down-circle-fill text-base" />
                  SELL {baseAsset}
                </button>
              </div>

              {/* Pair Selector & Market Price */}
              <div className="bg-background-200/40 border border-background-300/40 rounded-xl p-3 mb-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-400 font-medium">Spot Trading Pair</span>
                  <div className="flex items-center gap-1.5 text-foreground-200 font-mono text-[11px]">
                    <span className="text-foreground-500">Live Price:</span>
                    <span className="font-bold text-accent-400 tabular-nums">
                      ${liveMarketPrice < 0.01 ? liveMarketPrice.toFixed(6) : liveMarketPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                    </span>
                    <span className="text-[10px] text-foreground-500">{quoteAsset}</span>
                  </div>
                </div>
                <div className="relative">
                  <select
                    value={orderForm.symbol}
                    onChange={(e) => handlePairChange(e.target.value)}
                    className="w-full bg-background-200/80 border border-background-300/60 rounded-xl px-3.5 py-2 text-sm font-bold text-foreground-100 focus:outline-none focus:border-primary-500/50 cursor-pointer appearance-none"
                  >
                    {availablePairs.map((p) => (
                      <option key={p} value={p} className="bg-background-100 text-foreground-100">
                        {p}
                      </option>
                    ))}
                  </select>
                  <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-foreground-400 pointer-events-none text-base" />
                </div>
              </div>

              {/* Order Type Toggle */}
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-foreground-400 font-medium">Order Type</span>
                  <span className="text-[10.5px] text-foreground-500">
                    {orderForm.type === 'MARKET' ? 'Immediate execution at current market ask/bid' : 'Executes strictly when price reaches your limit'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 bg-background-200/50 p-1 rounded-xl border border-background-300/40">
                  {(['LIMIT', 'MARKET'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setOrderForm((prev) => ({ ...prev, type: t }))}
                      className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        orderForm.type === t
                          ? 'bg-primary-500 text-white shadow-sm'
                          : 'text-foreground-400 hover:text-foreground-200'
                      }`}
                    >
                      {t} Order
                    </button>
                  ))}
                </div>
              </div>

              {/* Available Spot Balance */}
              <div className="flex items-center justify-between text-xs px-1 mb-2.5 text-foreground-400">
                <span className="flex items-center gap-1">
                  <i className="ri-wallet-3-line text-foreground-500" />
                  Available {activeAvailableCurrency}:
                </span>
                <span className="font-mono font-semibold text-foreground-200 tabular-nums">
                  {orderForm.side === 'BUY'
                    ? `$${availableQuote.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${quoteAsset}`
                    : `${availableBase.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${baseAsset}`}
                </span>
              </div>

              {/* Limit Price Input (Only for LIMIT) */}
              {orderForm.type === 'LIMIT' && (
                <div className="mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-foreground-400 font-medium">Limit Price</span>
                    <button
                      type="button"
                      onClick={() =>
                        setOrderForm((prev) => ({
                          ...prev,
                          price: liveMarketPrice < 1 ? liveMarketPrice.toFixed(6) : liveMarketPrice.toFixed(4),
                        }))
                      }
                      className="text-[10.5px] text-primary-400 hover:text-primary-300 font-medium cursor-pointer"
                    >
                      Use Market Price
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      value={orderForm.price}
                      onChange={(e) => setOrderForm((prev) => ({ ...prev, price: e.target.value }))}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl pl-3.5 pr-14 py-2 text-sm font-mono text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
                      placeholder="0.00"
                      min="0"
                      step="any"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-foreground-500">
                      {quoteAsset}
                    </span>
                  </div>
                </div>
              )}

              {/* Quantity Input */}
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-foreground-400 font-medium">Order Quantity</span>
                  <span className="text-[10.5px] text-foreground-500">Asset: {baseAsset}</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm((prev) => ({ ...prev, quantity: e.target.value }))}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl pl-3.5 pr-14 py-2 text-sm font-mono text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
                    placeholder="0.00"
                    min="0"
                    step="any"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-foreground-500">
                    {baseAsset}
                  </span>
                </div>
              </div>

              {/* Quick Balance Percentage Buttons */}
              <div className="grid grid-cols-4 gap-1.5 mb-3.5">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleQuickPercent(pct)}
                    className="py-1 rounded-lg bg-background-200/70 hover:bg-background-200 text-foreground-300 hover:text-foreground-100 text-xs font-semibold border border-background-300/40 transition-colors cursor-pointer"
                  >
                    {pct === 100 ? '100% MAX' : `${pct}%`}
                  </button>
                ))}
              </div>

              {/* Summary Card */}
              <div className="bg-background-200/30 border border-background-300/40 rounded-xl p-3 mb-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-foreground-400">
                  <span>Estimated Order Total</span>
                  <span className="font-mono font-bold text-foreground-100 tabular-nums">
                    ${estTotalQuote < 0.01 && estTotalQuote > 0 ? estTotalQuote.toFixed(4) : estTotalQuote.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {quoteAsset}
                  </span>
                </div>
                <div className="flex items-center justify-between text-foreground-500 text-[11px]">
                  <span>Estimated Spot Fee (0.10%)</span>
                  <span className="font-mono tabular-nums">~${estFee.toFixed(3)} {quoteAsset}</span>
                </div>
                {isInsufficientBalance && (
                  <div className="pt-1.5 border-t border-danger-500/20 text-danger-400 text-xs flex items-center gap-1 font-semibold">
                    <i className="ri-error-warning-fill text-sm" />
                    <span>
                      Insufficient {activeAvailableCurrency} balance! Available:{' '}
                      {orderForm.side === 'BUY'
                        ? `$${availableQuote.toFixed(2)} ${quoteAsset}`
                        : `${availableBase.toFixed(4)} ${baseAsset}`}
                    </span>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPlaceModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-xs sm:text-sm font-semibold hover:text-foreground-200 hover:bg-background-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={placing || !orderForm.quantity || Number(orderForm.quantity) <= 0 || isInsufficientBalance}
                  className={`flex-1 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed shadow-md ${
                    orderForm.side === 'BUY'
                      ? 'bg-accent-500 hover:bg-accent-600 shadow-accent-500/20'
                      : 'bg-danger-500 hover:bg-danger-600 shadow-danger-500/20'
                  }`}
                >
                  {placing ? (
                    <span className="flex items-center justify-center gap-2">
                      <SolidSpinner size="xs" />
                      Placing Spot Order...
                    </span>
                  ) : (
                    `Execute ${orderForm.side} ${baseAsset}`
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