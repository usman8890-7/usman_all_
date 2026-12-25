import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import InteractiveChart from '@/pages/app/analytics/performance/components/InteractiveChart';

const metrics = [
  { label: 'Total ROI', value: '+18.7%', sub: 'Since inception', color: 'text-accent-400' },
  { label: 'Sharpe Ratio', value: '1.84', sub: 'Risk-adjusted return', color: 'text-foreground-50' },
  { label: 'Sortino Ratio', value: '2.41', sub: 'Downside risk', color: 'text-foreground-50' },
  { label: 'Calmar Ratio', value: '1.68', sub: 'Return/max drawdown', color: 'text-foreground-50' },
  { label: 'Max Drawdown', value: '-11.2%', sub: 'Peak to trough', color: 'text-danger-400' },
  { label: 'Win Rate', value: '64.8%', sub: 'All trades', color: 'text-foreground-50' },
  { label: 'Profit Factor', value: '2.14', sub: 'Gross profit / loss', color: 'text-foreground-50' },
  { label: 'Alpha', value: '+4.2%', sub: 'vs BTC benchmark', color: 'text-accent-400' },
  { label: 'Beta', value: '0.72', sub: 'Market correlation', color: 'text-foreground-50' },
  { label: 'Volatility', value: '18.4%', sub: 'Annualized', color: 'text-foreground-50' },
  { label: 'Exposure', value: '68%', sub: 'Avg time in market', color: 'text-foreground-50' },
  { label: 'Avg Trade', value: '+0.82%', sub: 'Per trade average', color: 'text-accent-400' },
];

// Generate equity curve data — 365 days
const equityData = (() => {
  const data = [];
  let v = 10000;
  const now = new Date('2026-07-28');
  for (let i = 365; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    v = v * (1 + (Math.random() * 0.018 - 0.006));
    data.push({
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      value: Math.round(v),
    });
  }
  return data;
})();

// Drawdown data
const drawdownData = (() => {
  let peak = equityData[0].value;
  return equityData.map((d) => {
    peak = Math.max(peak, d.value);
    const dd = ((d.value - peak) / peak) * 100;
    return { date: d.date, value: Math.max(-30, dd) + 30, pnl: dd };
  });
})();

const monthlyData = [
  { month: 'Jan', roi: 3.2, trades: 42 },
  { month: 'Feb', roi: -1.8, trades: 38 },
  { month: 'Mar', roi: 7.5, trades: 56 },
  { month: 'Apr', roi: 4.1, trades: 44 },
  { month: 'May', roi: -2.3, trades: 31 },
  { month: 'Jun', roi: 6.8, trades: 61 },
  { month: 'Jul', roi: 5.4, trades: 48 },
  { month: 'Aug', roi: 9.2, trades: 72 },
  { month: 'Sep', roi: -3.1, trades: 29 },
  { month: 'Oct', roi: 11.4, trades: 88 },
  { month: 'Nov', roi: 4.8, trades: 54 },
  { month: 'Dec', roi: 7.2, trades: 66 },
];

const strategies = [
  { name: 'RSI + MACD Scalper', trades: 284, win: '67%', pf: '2.14', roi: '+24.8%', sharpe: '2.14', dd: '-4.2%', pos: true },
  { name: 'EMA Swing System', trades: 42, win: '71%', pf: '1.87', roi: '+18.2%', sharpe: '1.87', dd: '-3.1%', pos: true },
  { name: 'Grid Master Bot', trades: 412, win: '52%', pf: '1.38', roi: '+7.1%', sharpe: '1.38', dd: '-6.2%', pos: true },
  { name: 'AI Trend Follower', trades: 78, win: '74%', pf: '2.56', roi: '+31.4%', sharpe: '2.56', dd: '-2.8%', pos: true },
  { name: 'Bollinger Scalper', trades: 198, win: '59%', pf: '1.62', roi: '-2.4%', sharpe: '0.82', dd: '-9.1%', pos: false },
];

export default function PerformancePage() {
  const [activePeriod, setActivePeriod] = useState('1Y');
  const [chartTab, setChartTab] = useState<'equity' | 'drawdown' | 'pnl'>('equity');
  const maxRoi = Math.max(...monthlyData.map((d) => Math.abs(d.roi)));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50 font-heading">Performance Analytics</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Comprehensive performance metrics across all strategies</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {['1W', '1M', '3M', '6M', '1Y', 'All'].map((p) => (
              <button
                key={p}
                onClick={() => setActivePeriod(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all whitespace-nowrap ${
                  p === activePeriod
                    ? 'bg-primary-500 text-white border border-primary-500'
                    : 'bg-background-200/60 text-foreground-500 border border-background-300/50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {metrics.map((m) => (
            <div key={m.label} className="glass-card p-4 group hover:border-primary-500/30 transition-all duration-200">
              <p className="text-[11px] text-foreground-500">{m.label}</p>
              <p className={`text-lg font-bold mt-1 font-heading ${m.color}`}>{m.value}</p>
              <p className="text-[10px] text-foreground-600 mt-0.5">{m.sub}</p>
            </div>
          ))}
        </div>

        {/* Interactive Chart */}
        <div className="glass-card p-5">
          {/* Chart tabs */}
          <div className="flex items-center gap-2 mb-5 flex-wrap">
            {[
              { id: 'equity', label: 'Equity Curve', icon: 'ri-line-chart-line', color: '#4F7CFF' },
              { id: 'drawdown', label: 'Drawdown', icon: 'ri-arrow-down-line', color: '#FF4D6D' },
              { id: 'pnl', label: 'P&L Chart', icon: 'ri-bar-chart-line', color: '#00E676' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setChartTab(tab.id as typeof chartTab)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  chartTab === tab.id
                    ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20'
                    : 'bg-background-200/60 text-foreground-500 border border-background-300/50'
                }`}
              >
                <i className={`${tab.icon} text-sm`} />
                {tab.label}
              </button>
            ))}
          </div>

          {chartTab === 'equity' && (
            <InteractiveChart
              data={equityData}
              color="#4F7CFF"
              title="Portfolio Equity Curve"
              height={260}
            />
          )}
          {chartTab === 'drawdown' && (
            <InteractiveChart
              data={drawdownData}
              color="#FF4D6D"
              title="Drawdown from Peak"
              height={260}
            />
          )}
          {chartTab === 'pnl' && (
            <InteractiveChart
              data={equityData.map((d, i) => ({
                ...d,
                value: i === 0 ? 0 : d.value - equityData[0].value,
              }))}
              color="#00E676"
              title="Cumulative P&L"
              height={260}
            />
          )}
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Monthly ROI Bars */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-5 font-heading">Monthly Returns</h3>
            <div className="flex items-end gap-2 h-36">
              {monthlyData.map((d) => (
                <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-sm transition-all duration-700 origin-bottom"
                    style={{
                      height: `${(Math.abs(d.roi) / maxRoi) * 100}px`,
                      backgroundColor: d.roi >= 0 ? '#00E676' : '#FF4D6D',
                      opacity: 0.85,
                      animationFillMode: 'both',
                    }}
                    title={`${d.month}: ${d.roi > 0 ? '+' : ''}${d.roi}%`}
                  />
                  <span className={`text-[10px] font-semibold ${d.roi >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                    {d.roi > 0 ? '+' : ''}{d.roi}%
                  </span>
                  <span className="text-[9px] text-foreground-600">{d.month}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Trade Distribution */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4 font-heading">Trade Distribution</h3>
            <div className="space-y-3">
              {[
                { label: 'Winning Trades', count: 168, pct: 64.8, color: '#00E676' },
                { label: 'Losing Trades', count: 91, pct: 35.2, color: '#FF4D6D' },
              ].map((t) => (
                <div key={t.label}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-foreground-400">{t.label}</span>
                    <span className="text-foreground-300 font-semibold">{t.count} ({t.pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-background-300 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-1000"
                      style={{ width: `${t.pct}%`, background: t.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-background-200/50 grid grid-cols-2 gap-2 mt-4">
              {[
                { label: 'Avg Win', value: '+2.84%', color: 'text-accent-400' },
                { label: 'Avg Loss', value: '-1.12%', color: 'text-danger-400' },
                { label: 'Best Trade', value: '+18.4%', color: 'text-accent-400' },
                { label: 'Worst Trade', value: '-7.2%', color: 'text-danger-400' },
                { label: 'Avg Duration', value: '4.2h', color: 'text-foreground-200' },
                { label: 'Total Trades', value: '259', color: 'text-foreground-200' },
              ].map((s) => (
                <div key={s.label} className="bg-background-200/40 rounded-xl p-2.5">
                  <p className="text-[10px] text-foreground-500">{s.label}</p>
                  <p className={`text-xs font-bold mt-0.5 font-heading ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* By Strategy */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4 font-heading">Performance by Strategy</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  {['Strategy', 'Trades', 'Win Rate', 'Profit Factor', 'ROI', 'Sharpe', 'Max DD'].map((h) => (
                    <th key={h} className="pb-2.5 text-left font-semibold text-foreground-500 pr-6 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {strategies.map((s) => (
                  <tr key={s.name} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-3 pr-6 font-semibold text-foreground-200 whitespace-nowrap">{s.name}</td>
                    <td className="py-3 pr-6 text-foreground-400">{s.trades}</td>
                    <td className="py-3 pr-6 text-foreground-200">{s.win}</td>
                    <td className="py-3 pr-6 text-foreground-200">{s.pf}</td>
                    <td className={`py-3 pr-6 font-bold ${s.pos ? 'text-accent-400' : 'text-danger-400'}`}>{s.roi}</td>
                    <td className="py-3 pr-6 text-foreground-200">{s.sharpe}</td>
                    <td className="py-3 pr-6 text-danger-400">{s.dd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}