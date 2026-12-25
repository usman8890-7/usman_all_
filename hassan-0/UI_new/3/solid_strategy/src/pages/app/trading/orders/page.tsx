import { useState, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingEngine, type TradingOrder, type NewOrderParams } from '@/hooks/useTradingEngine';
import { useTradingMode } from '@/hooks/useTradingMode';

const statusColors: Record<string, string> = {
  filled: 'text-accent-400 bg-accent-500/10',
  partially_filled: 'text-secondary-400 bg-secondary-500/10',
  open: 'text-primary-400 bg-primary-500/10',
  pending: 'text-secondary-400 bg-secondary-500/10',
  canceled: 'text-foreground-500 bg-background-300/70',
  rejected: 'text-danger-400 bg-danger-500/10',
  expired: 'text-foreground-500 bg-background-300/70',
};

export default function OrdersPage() {
  const { mode } = useTradingMode();
  const { orders, positions, loading, error, createOrder, executeOrder, submitAndExecute, cancelOrder, refreshAll } = useTradingEngine(mode);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sideFilter, setSideFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showPlaceModal, setShowPlaceModal] = useState(false);
  const [orderForm, setOrderForm] = useState({
    symbol: 'BTC/USDT',
    side: 'BUY' as 'BUY' | 'SELL',
    type: 'LIMIT' as 'LIMIT' | 'MARKET',
    quantity: '',
    price: '',
    leverage: '1',
  });
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (sideFilter !== 'all' && o.side !== sideFilter) return false;
    if (search && !o.symbol.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const openCount = orders.filter((o) => o.status === 'open' || o.status === 'pending' || o.status === 'partially_filled').length;
  const filledCount = orders.filter((o) => o.status === 'filled').length;
  const partialCount = orders.filter((o) => o.status === 'partially_filled').length;
  const cancelledCount = orders.filter((o) => o.status === 'canceled').length;

  const handlePlaceOrder = async () => {
    if (!orderForm.quantity || Number(orderForm.quantity) <= 0) return;
    if (orderForm.type === 'LIMIT' && (!orderForm.price || Number(orderForm.price) <= 0)) return;

    setPlacing(true);
    const params: NewOrderParams = {
      mode,
      exchange: 'binance',
      symbol: orderForm.symbol.toUpperCase(),
      side: orderForm.side,
      type: orderForm.type,
      quantity: Number(orderForm.quantity),
      price: orderForm.type === 'LIMIT' ? Number(orderForm.price) : undefined,
      leverage: Number(orderForm.leverage),
    };

    await submitAndExecute(params);
    setPlacing(false);
    setShowPlaceModal(false);
    setOrderForm({ symbol: 'BTC/USDT', side: 'BUY', type: 'LIMIT', quantity: '', price: '', leverage: '1' });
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
              {mode === 'paper' ? 'Paper Trading' : mode === 'demo' ? 'Demo Trading' : 'Live Trading'} · {openCount} open, {filledCount} filled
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
            <div className="w-10 h-10 rounded-full border-2 border-primary-500/30 border-t-primary-500 animate-spin mx-auto mb-3" />
            <p className="text-sm text-foreground-400">Loading orders...</p>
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
              <button onClick={refreshAll} className="px-4 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-sm hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap">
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

        {/* Filters */}
        <div className="glass-card p-4 flex flex-wrap items-center gap-3">
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol..."
              className="bg-background-200/60 border border-background-300/50 rounded-xl pl-8 pr-3 py-2 text-xs text-foreground-200 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40 w-40"
            />
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {['all', 'pending', 'open', 'filled', 'partially_filled', 'canceled'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap ${statusFilter === s ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {['all', 'BUY', 'SELL'].map((s) => (
              <button
                key={s}
                onClick={() => setSideFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${sideFilter === s ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}
              >
                {s}
              </button>
            ))}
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
              <p className="text-xs text-foreground-500 mt-1">Place your first order to get started</p>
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
                  {['ID', 'Pair', 'Type', 'Side', 'Price', 'Qty', 'Filled', 'Status', 'Mode', 'Time', 'Actions'].map((h) => (
                    <th key={h} className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-800/30">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="p-4 font-mono text-foreground-400 text-[11px]">#{o.id}</td>
                    <td className="p-4 font-semibold text-foreground-100">{o.symbol}</td>
                    <td className="p-4 text-foreground-400">{o.type}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${o.side === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                        {o.side}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-foreground-100 whitespace-nowrap">
                      {o.price ? `$${Number(o.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : 'Market'}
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
                    <td className="p-4 text-foreground-500 whitespace-nowrap text-[11px]">
                      {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1">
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
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Place Order Modal */}
        {showPlaceModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-bold text-foreground-50">Place Order</h3>
                  <p className="text-xs text-foreground-500 mt-0.5 capitalize">{mode} trading · binance</p>
                </div>
                <button onClick={() => setShowPlaceModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Side Toggle */}
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Side</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setOrderForm({ ...orderForm, side: 'BUY' })}
                      className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${orderForm.side === 'BUY' ? 'bg-accent-500/15 text-accent-400 border border-accent-500/30' : 'bg-background-200/60 text-foreground-400 border border-transparent'}`}
                    >
                      <i className="ri-arrow-up-line mr-1" />BUY
                    </button>
                    <button
                      onClick={() => setOrderForm({ ...orderForm, side: 'SELL' })}
                      className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${orderForm.side === 'SELL' ? 'bg-danger-500/15 text-danger-400 border border-danger-500/30' : 'bg-background-200/60 text-foreground-400 border border-transparent'}`}
                    >
                      <i className="ri-arrow-down-line mr-1" />SELL
                    </button>
                  </div>
                </div>

                {/* Symbol */}
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Trading Pair</label>
                  <select
                    value={orderForm.symbol}
                    onChange={(e) => setOrderForm({ ...orderForm, symbol: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                  >
                    <option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option><option>BNB/USDT</option><option>XRP/USDT</option><option>ADA/USDT</option><option>DOGE/USDT</option><option>AVAX/USDT</option>
                  </select>
                </div>

                {/* Type */}
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Order Type</label>
                  <div className="flex gap-1">
                    {(['LIMIT', 'MARKET'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setOrderForm({ ...orderForm, type: t })}
                        className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${orderForm.type === t ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quantity */}
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Quantity</label>
                  <input
                    type="number"
                    value={orderForm.quantity}
                    onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                    placeholder="0.00"
                    min="0"
                    step="any"
                  />
                </div>

                {/* Price (LIMIT only) */}
                {orderForm.type === 'LIMIT' && (
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Limit Price (USDT)</label>
                    <input
                      type="number"
                      value={orderForm.price}
                      onChange={(e) => setOrderForm({ ...orderForm, price: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                      placeholder="0.00"
                      min="0"
                      step="any"
                    />
                  </div>
                )}

                {/* Leverage */}
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Leverage</label>
                  <select
                    value={orderForm.leverage}
                    onChange={(e) => setOrderForm({ ...orderForm, leverage: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                  >
                    {[1,2,3,5,10,20,25,50,75,100,125].map((l) => (
                      <option key={l} value={l}>{l}x</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setShowPlaceModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePlaceOrder}
                  disabled={placing || !orderForm.quantity}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {placing ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      Placing...
                    </span>
                  ) : (
                    `Place ${orderForm.side} ${orderForm.symbol}`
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