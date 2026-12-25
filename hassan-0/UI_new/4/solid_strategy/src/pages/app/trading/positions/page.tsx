import { useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingEngine, type TradingPosition } from '@/hooks/useTradingEngine';
import { useTradingMode } from '@/hooks/useTradingMode';

export default function PositionsPage() {
  const { mode } = useTradingMode();
  const { positions, loading, error, refreshAll } = useTradingEngine(mode);

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const openPositions = positions.filter((p) => p.status === 'open');
  const totalUnrealizedPnl = openPositions.reduce((sum, p) => sum + Number(p.unrealized_pnl), 0);
  const totalMargin = openPositions.reduce((sum, p) => {
    return sum + (Number(p.entry_price) * Number(p.quantity)) / Number(p.leverage);
  }, 0);
  const avgLeverage = openPositions.length > 0
    ? Math.round(openPositions.reduce((sum, p) => sum + Number(p.leverage), 0) / openPositions.length)
    : 0;

  const formatPnl = (val: number) => {
    const sign = val >= 0 ? '+' : '';
    return `${sign}$${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatPct = (entry: number, mark: number, qty: number, lev: number) => {
    const entryVal = entry * qty;
    const currentVal = mark * qty;
    const pnl = (currentVal - entryVal) * lev;
    const pct = entryVal > 0 ? (pnl / entryVal) * 100 : 0;
    return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Positions</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {openPositions.length} open · Unrealized P&amp;L: <span className={totalUnrealizedPnl >= 0 ? 'text-accent-400 font-semibold' : 'text-danger-400 font-semibold'}>{formatPnl(totalUnrealizedPnl)}</span>
              <span className="text-xs text-foreground-500 ml-1 capitalize">· {mode} mode</span>
            </p>
          </div>
          <button onClick={refreshAll} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-refresh-line" />Refresh
          </button>
        </div>

        {/* Loading & Error */}
        {loading && (
          <div className="glass-card p-8 text-center">
            <div className="w-10 h-10 rounded-full border-2 border-primary-500/30 border-t-primary-500 animate-spin mx-auto mb-3" />
            <p className="text-sm text-foreground-400">Loading positions...</p>
          </div>
        )}

        {error && (
          <div className="glass-card p-5 border border-danger-500/20 bg-danger-500/5">
            <div className="flex items-center gap-3">
              <i className="ri-error-warning-line text-danger-400" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-danger-400">Failed to load positions</p>
                <p className="text-xs text-foreground-500 mt-0.5">{error}</p>
              </div>
              <button onClick={refreshAll} className="px-4 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-sm hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap">Retry</button>
            </div>
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Open Positions', value: String(openPositions.length), sub: mode + ' mode', color: 'text-foreground-50' },
            { label: 'Unrealized P&L', value: formatPnl(totalUnrealizedPnl), sub: totalUnrealizedPnl >= 0 ? 'In profit' : 'In loss', color: totalUnrealizedPnl >= 0 ? 'text-accent-400' : 'text-danger-400' },
            { label: 'Total Margin', value: `$${totalMargin.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, sub: 'Locked', color: 'text-foreground-50' },
            { label: 'Avg Leverage', value: `${avgLeverage}x`, sub: 'Across positions', color: 'text-secondary-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {!loading && openPositions.length === 0 && (
          <div className="glass-card p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
              <i className="ri-exchange-funds-line text-2xl text-foreground-500" />
            </div>
            <p className="text-base font-semibold text-foreground-200">No open positions</p>
            <p className="text-sm text-foreground-500 mt-1">Place an order to open a position in {mode} trading mode</p>
            <a
              href="/app/trading/orders"
              className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-add-line" />
              Go to Orders
            </a>
          </div>
        )}

        {/* Positions List */}
        {openPositions.length > 0 && (
          <div className="space-y-3">
            {openPositions.map((pos) => {
              const entryPrice = Number(pos.entry_price);
              const markPrice = Number(pos.mark_price);
              const qty = Number(pos.quantity);
              const lev = Number(pos.leverage);
              const entryVal = entryPrice * qty;
              const margin = entryVal / lev;
              const pnl = pos.side === 'LONG'
                ? (markPrice - entryPrice) * qty * lev
                : (entryPrice - markPrice) * qty * lev;
              const pnlPct = entryVal > 0 ? (pnl / entryVal) * 100 : 0;
              const positive = pnl >= 0;
              const liqPrice = pos.side === 'LONG'
                ? entryPrice * (1 - 0.9 / lev)
                : entryPrice * (1 + 0.9 / lev);

              return (
                <div key={pos.id} className="glass-card p-5 hover:bg-background-200/40 transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${pos.side === 'LONG' ? 'bg-accent-500/15' : 'bg-danger-500/15'}`}>
                        <i className={`${pos.side === 'LONG' ? 'ri-arrow-up-line text-accent-400' : 'ri-arrow-down-line text-danger-400'} text-xl`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold text-foreground-50">{pos.symbol}</span>
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${pos.side === 'LONG' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>{pos.side}</span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary-500/15 text-primary-400">{lev}x</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200/60 text-foreground-400 capitalize">{pos.mode}</span>
                        </div>
                        <p className="text-xs text-foreground-500 mt-0.5">{pos.exchange} · {pos.margin_type}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xl font-bold ${positive ? 'text-accent-400' : 'text-danger-400'}`}>{formatPnl(pnl)}</p>
                      <p className={`text-sm font-medium ${positive ? 'text-accent-500' : 'text-danger-500'}`}>{pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 md:grid-cols-5 gap-3 mb-4">
                    {[
                      { label: 'Size', value: `${qty.toFixed(4)} ${pos.symbol.split('/')[0]}` },
                      { label: 'Entry', value: `$${entryPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                      { label: 'Mark', value: `$${markPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                      { label: 'Liq. Price', value: `$${liqPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                      { label: 'Margin', value: `$${margin.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
                    ].map((f) => (
                      <div key={f.label} className="bg-background-200/40 rounded-xl p-2.5">
                        <p className="text-[10px] text-foreground-500">{f.label}</p>
                        <p className="text-xs font-semibold text-foreground-200 mt-0.5 whitespace-nowrap">{f.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Distance to Liquidation */}
                  <div className="mb-4">
                    <div className="flex justify-between text-[10px] text-foreground-500 mb-1.5">
                      <span>Distance to Liquidation</span>
                      <span className={positive ? 'text-accent-400' : 'text-secondary-400'}>
                        {entryPrice > 0
                          ? `${Math.abs(((markPrice - liqPrice) / markPrice) * 100).toFixed(1)}% away`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-background-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${positive ? 'bg-accent-500' : 'bg-secondary-500'}`}
                        style={{ width: `${Math.min(Math.abs(((markPrice - liqPrice) / markPrice) * 100) * 5, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* P&L Breakdown */}
                  <div className="flex items-center gap-3 text-xs text-foreground-500 pt-3 border-t border-background-200/50">
                    <span>Realized: <strong className={Number(pos.realized_pnl) >= 0 ? 'text-accent-400' : 'text-danger-400'}>{formatPnl(Number(pos.realized_pnl))}</strong></span>
                    <span>Unrealized: <strong className={Number(pos.unrealized_pnl) >= 0 ? 'text-accent-400' : 'text-danger-400'}>{formatPnl(Number(pos.unrealized_pnl))}</strong></span>
                    <span className="ml-auto text-foreground-500">
                      Opened {new Date(pos.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}