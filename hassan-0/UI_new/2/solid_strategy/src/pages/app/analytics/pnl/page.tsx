import AppLayout from '@/components/feature/AppLayout';

const pnlData = [
  { date: 'Jul 27', realized: 1842.5, unrealized: 435.78, total: 2278.28 },
  { date: 'Jul 26', realized: 2140.2, unrealized: 280.4, total: 2420.6 },
  { date: 'Jul 25', realized: -312.1, unrealized: 180.2, total: -131.9 },
  { date: 'Jul 24', realized: 890.4, unrealized: 420.6, total: 1311.0 },
  { date: 'Jul 23', realized: 1240.0, unrealized: 340.8, total: 1580.8 },
  { date: 'Jul 22', realized: 621.8, unrealized: 210.4, total: 832.2 },
  { date: 'Jul 21', realized: -180.5, unrealized: 95.2, total: -85.3 },
];

const topPairs = [
  { pair: 'BTC/USDT', pnl: '+$9,124.80', pct: '+18.9%', trades: 84, positive: true },
  { pair: 'XRP/USDT', pnl: '+$2,689.60', pct: '+32.7%', trades: 31, positive: true },
  { pair: 'ETH/USDT', pnl: '+$3,764.20', pct: '+15.0%', trades: 42, positive: true },
  { pair: 'SOL/USDT', pnl: '+$3,375.04', pct: '+18.6%', trades: 118, positive: true },
  { pair: 'BNB/USDT', pnl: '+$1,430.08', pct: '+14.1%', trades: 67, positive: true },
  { pair: 'AVAX/USDT', pnl: '-$312.10', pct: '-8.4%', trades: 24, positive: false },
];

export default function PnLPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">PnL Analytics</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Profit & loss breakdown</p>
          </div>
          <div className="flex items-center gap-2">
            {['7D', '1M', '3M', 'YTD', 'All'].map((p) => (
              <button key={p} className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all whitespace-nowrap ${p === '7D' ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}>{p}</button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total P&L (7D)', value: '+$8,006.78', sub: 'Realized + Unrealized', color: 'text-accent-400' },
            { label: 'Realized', value: '+$6,242.30', sub: 'Closed trades', color: 'text-accent-400' },
            { label: 'Unrealized', value: '+$1,764.48', sub: 'Open positions', color: 'text-primary-400' },
            { label: 'Best Day', value: '+$2,420.60', sub: 'Jul 26', color: 'text-foreground-50' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Daily PnL Table */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">Daily PnL Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-background-200/60">
                    {['Date', 'Realized', 'Unrealized', 'Total'].map((h) => (
                      <th key={h} className="pb-2 text-left font-medium text-foreground-500 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-800/30">
                  {pnlData.map((d) => (
                    <tr key={d.date} className="hover:bg-background-200/20 transition-colors">
                      <td className="py-2.5 pr-4 text-foreground-400">{d.date}</td>
                      <td className={`py-2.5 pr-4 font-semibold ${d.realized >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {d.realized >= 0 ? '+' : ''}{d.realized.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                      </td>
                      <td className={`py-2.5 pr-4 ${d.unrealized >= 0 ? 'text-primary-400' : 'text-danger-400'}`}>
                        {d.unrealized >= 0 ? '+' : ''}{d.unrealized.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                      </td>
                      <td className={`py-2.5 pr-4 font-bold ${d.total >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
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
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">PnL by Pair</h3>
            <div className="space-y-3">
              {topPairs.map((p) => (
                <div key={p.pair}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground-200">{p.pair}</span>
                      <span className="text-[11px] text-foreground-500">{p.trades} trades</span>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-bold ${p.positive ? 'text-accent-400' : 'text-danger-400'}`}>{p.pnl}</span>
                      <span className={`text-xs ml-2 ${p.positive ? 'text-accent-500' : 'text-danger-500'}`}>{p.pct}</span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-background-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${p.positive ? 'bg-accent-500' : 'bg-danger-500'}`}
                      style={{ width: `${Math.min(Math.abs(parseFloat(p.pct)), 40) * 2.5}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}