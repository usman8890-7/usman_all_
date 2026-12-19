import { useState, useMemo } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

export default function PnLPage() {
  const [period, setPeriod] = useState('7D');
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { positions, journal } = useTradingEngine(mode);
  const { getActiveGatewayBalances } = useExchangeConnections();

  const liveTotalUsd = getActiveGatewayBalances().totalUsd || 0;

  const currentEquity =
    mode === 'paper'
      ? tradingType === 'spot'
        ? paperConfig.currentBalance.spot
        : paperConfig.currentBalance.futures
      : liveTotalUsd;

  // Filter journal trades strictly by selected time horizon
  const filteredJournal = useMemo(() => {
    if (!journal || journal.length === 0) return [];
    if (period === 'All') return journal;

    const now = Date.now();
    const days = period === '7D' ? 7 : period === '1M' ? 30 : period === '3M' ? 90 : 365;
    const cutoff = now - days * 86400000;

    return journal.filter((j) => {
      const ts = j.createdAt ? new Date(j.createdAt).getTime() : 0;
      return ts === 0 || ts >= cutoff;
    });
  }, [journal, period]);

  const realizedTotal = useMemo(
    () => filteredJournal.reduce((s, j) => s + (j.pnlNum || 0), 0),
    [filteredJournal]
  );

  const unrealizedTotal = useMemo(
    () => positions.filter((p) => p.status === 'open').reduce((s, p) => s + Number(p.unrealized_pnl || 0), 0),
    [positions]
  );

  // Dynamic profit factor calculation from actual trade results
  const { grossProfit, grossLoss, profitFactorStr } = useMemo(() => {
    let gp = 0;
    let gl = 0;
    for (const j of filteredJournal) {
      const val = j.pnlNum || 0;
      if (val > 0) gp += val;
      else if (val < 0) gl += Math.abs(val);
    }
    const pf = gl > 0 ? `${(gp / gl).toFixed(2)}x` : gp > 0 ? '∞' : '0.00x';
    return { grossProfit: gp, grossLoss: gl, profitFactorStr: pf };
  }, [filteredJournal]);

  const daysCount = period === '7D' ? 7 : period === '1M' ? 30 : period === '3M' ? 90 : 30;

  const dailyBreakdown = useMemo(() => {
    const rows = [];
    const maxDays = Math.min(daysCount, 30); // show up to 30 recent daily rows in table
    for (let i = 0; i < maxDays; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const dayRealized = filteredJournal
        .filter((j) => j.date === label)
        .reduce((s, j) => s + (j.pnlNum || 0), 0);
      const dayUnrealized = i === 0 ? unrealizedTotal : 0;
      rows.push({
        date: label,
        realized: dayRealized,
        unrealized: dayUnrealized,
        total: dayRealized + dayUnrealized,
      });
    }
    return rows;
  }, [filteredJournal, unrealizedTotal, daysCount]);

  const wins = filteredJournal.filter((j) => j.positive).length;
  const winRateStr = filteredJournal.length > 0 ? `${((wins / filteredJournal.length) * 100).toFixed(1)}% WR` : '0.0% WR';

  // Dynamic Top Pairs calculated directly from journal executions & open positions
  const dynamicTopPairs = useMemo(() => {
    const pairMap: Record<string, { pnl: number; wins: number; total: number }> = {};

    for (const j of filteredJournal) {
      const pair = j.pair || 'BTC/USDT';
      if (!pairMap[pair]) pairMap[pair] = { pnl: 0, wins: 0, total: 0 };
      pairMap[pair].pnl += (j.pnlNum || 0);
      pairMap[pair].total += 1;
      if (j.positive) pairMap[pair].wins += 1;
    }

    // Also include open positions if journal is short
    if (Object.keys(pairMap).length === 0) {
      for (const p of positions.filter((pos) => pos.status === 'open')) {
        const pair = p.symbol;
        if (!pairMap[pair]) pairMap[pair] = { pnl: 0, wins: 0, total: 0 };
        pairMap[pair].pnl += Number(p.unrealized_pnl || 0);
        pairMap[pair].total += 1;
        if (Number(p.unrealized_pnl || 0) >= 0) pairMap[pair].wins += 1;
      }
    }

    return Object.entries(pairMap)
      .map(([pair, data]) => {
        const wr = data.total > 0 ? (data.wins / data.total) * 100 : 0;
        return {
          pair,
          pnl: `${data.pnl >= 0 ? '+' : '-'}$${Math.abs(data.pnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          pnlNum: data.pnl,
          pct: `${wr.toFixed(1)}% WR`,
          trades: data.total,
          positive: data.pnl >= 0,
        };
      })
      .sort((a, b) => Math.abs(b.pnlNum) - Math.abs(a.pnlNum))
      .slice(0, 6);
  }, [filteredJournal, positions]);

  const maxPairPnl = dynamicTopPairs.length > 0
    ? Math.max(...dynamicTopPairs.map((p) => Math.abs(p.pnlNum)), 1)
    : 1;

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">PnL Analytics</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              Real-time account profit &amp; loss breakdown ({mode} mode · Equity: ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
            </p>
          </div>
          <div className="flex items-center gap-2">
            {['7D', '1M', '3M', 'YTD', 'All'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all whitespace-nowrap ${
                  p === period ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: 'Account Equity',
              value: `$${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              sub: `${mode.toUpperCase()} Mode Verified`,
              color: 'text-foreground-50',
            },
            {
              label: 'Realized P&L',
              value: `${realizedTotal >= 0 ? '+' : '-'}$${Math.abs(realizedTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              sub: `${filteredJournal.length} closed trades (${winRateStr})`,
              color: realizedTotal >= 0 ? 'text-accent-400' : 'text-danger-400',
            },
            {
              label: 'Unrealized P&L',
              value: `${unrealizedTotal >= 0 ? '+' : '-'}$${Math.abs(unrealizedTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
              sub: `${positions.filter((p) => p.status === 'open').length} open positions`,
              color: unrealizedTotal >= 0 ? 'text-primary-400' : 'text-danger-400',
            },
            {
              label: 'Account Profit Factor',
              value: profitFactorStr,
              sub: grossLoss > 0 ? `Gross +$${grossProfit.toFixed(0)} / -$${grossLoss.toFixed(0)}` : 'Target: 1:2.15 R:R',
              color: 'text-accent-400',
            },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 tabular-nums ${s.color}`}>{s.value}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Daily PnL Table */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">
              {period === '7D' ? 'Last 7 Days' : period === '1M' ? 'Last 30 Days' : `${period}`} Account PnL Breakdown
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-background-200/60">
                    {['Date', 'Realized', 'Unrealized', 'Net Total'].map((h) => (
                      <th key={h} className="pb-2 text-left font-medium text-foreground-500 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-800/30">
                  {dailyBreakdown.map((d) => (
                    <tr key={d.date} className="hover:bg-background-200/20 transition-colors">
                      <td className="py-2.5 pr-4 text-foreground-400">{d.date}</td>
                      <td className={`py-2.5 pr-4 font-semibold tabular-nums ${d.realized >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {d.realized >= 0 ? '+' : ''}{d.realized.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                      </td>
                      <td className={`py-2.5 pr-4 tabular-nums ${d.unrealized >= 0 ? 'text-primary-400' : 'text-danger-400'}`}>
                        {d.unrealized >= 0 ? '+' : ''}{d.unrealized.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                      </td>
                      <td className={`py-2.5 pr-4 font-bold tabular-nums ${d.total >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {d.total >= 0 ? '+' : ''}{d.total.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Pairs */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">Account Alpha by Pair</h3>
            {dynamicTopPairs.length > 0 ? (
              <div className="space-y-3">
                {dynamicTopPairs.map((p) => (
                  <div key={p.pair}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground-200">{p.pair}</span>
                        <span className="text-[11px] text-foreground-500">{p.trades} {p.trades === 1 ? 'trade' : 'trades'}</span>
                      </div>
                      <div className="text-right">
                        <span className={`text-sm font-bold ${p.positive ? 'text-accent-400' : 'text-danger-400'}`}>{p.pnl}</span>
                        <span className={`text-xs ml-2 ${p.positive ? 'text-accent-500' : 'text-danger-500'}`}>{p.pct}</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-background-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${p.positive ? 'bg-accent-500' : 'bg-danger-500'}`}
                        style={{ width: `${Math.min(Math.max((Math.abs(p.pnlNum) / maxPairPnl) * 100, 8), 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="w-10 h-10 rounded-xl bg-background-200/60 flex items-center justify-center mx-auto mb-2 text-foreground-500">
                  <i className="ri-donut-chart-line text-lg" />
                </div>
                <p className="text-xs text-foreground-300 font-semibold">No Trades Recorded in {period} Period</p>
                <p className="text-[11px] text-foreground-500 mt-1">
                  Active pairs will automatically rank here as trades are executed.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
