import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useStrategyStore, getPendingBacktest, setPendingBacktest, type SavedStrategy } from '@/hooks/useStrategyStore';

const defaultTrades = [
  { no: 1, date: 'Jan 12 \'26', side: 'BUY', entry: '$84,200', exit: '$91,480', pnl: '+$876.00', pnlPct: '+8.65%', duration: '3d 4h', reason: 'RSI Cross', positive: true },
  { no: 2, date: 'Feb 1 \'26', side: 'BUY', entry: '$93,120', exit: '$88,640', pnl: '-$537.60', pnlPct: '-4.81%', duration: '1d 8h', reason: 'Stop Loss', positive: false },
  { no: 3, date: 'Mar 8 \'26', side: 'BUY', entry: '$79,400', exit: '$88,100', pnl: '+$1,044.00', pnlPct: '+10.96%', duration: '5d 2h', reason: 'TP Hit', positive: true },
  { no: 4, date: 'Apr 3 \'26', side: 'SELL', entry: '$94,800', exit: '$89,200', pnl: '+$672.00', pnlPct: '+5.91%', duration: '2d', reason: 'MACD Cross', positive: true },
  { no: 5, date: 'May 18 \'26', side: 'BUY', entry: '$88,400', exit: '$96,200', pnl: '+$936.00', pnlPct: '+8.82%', duration: '4d 6h', reason: 'TP Hit', positive: true },
];

const defaultMonthlyReturns = [
  { m: 'J', v: 3.2 }, { m: 'F', v: -1.8 }, { m: 'M', v: 7.5 }, { m: 'A', v: 4.1 },
  { m: 'M', v: -2.3 }, { m: 'J', v: 6.8 }, { m: 'J', v: 5.4 },
];

function EquityCurveChart({ data }: { data: { month: string; value: number }[] }) {
  if (!data || data.length === 0) return null;
  const maxVal = Math.max(...data.map((d) => d.value));
  const minVal = Math.min(...data.map((d) => d.value));
  const range = maxVal - minVal || 1;
  const width = data.length * 70 + 40;
  const height = 180;
  const padding = { top: 20, right: 20, bottom: 30, left: 60 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const points = data.map((d, i) => {
    const x = padding.left + (i / (data.length - 1 || 1)) * chartW;
    const y = padding.top + chartH - ((d.value - minVal) / range) * chartH;
    return `${x},${y}`;
  });

  const areaPath = `M${points[0]} ${points.slice(1).map((p) => `L${p}`).join(' ')} L${padding.left + chartW},${padding.top + chartH} L${padding.left},${padding.top + chartH} Z`;
  const linePath = `M${points.join(' L')}`;

  const yLabels = [maxVal, maxVal - range * 0.25, maxVal - range * 0.5, maxVal - range * 0.75, minVal];

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="min-w-full">
        {/* Grid lines */}
        {yLabels.map((val, i) => {
          const y = padding.top + (i / 4) * chartH;
          return (
            <g key={i}>
              <line x1={padding.left} y1={y} x2={padding.left + chartW} y2={y} stroke="var(--background-700)" strokeOpacity="0.3" strokeDasharray="4 4" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fill="var(--foreground-500)" fontSize="9" fontFamily="monospace">
                ${(val / 1000).toFixed(1)}k
              </text>
            </g>
          );
        })}
        {/* Area fill */}
        <path d={areaPath} fill="url(#equityGradient)" opacity="0.4" />
        {/* Line */}
        <path d={linePath} fill="none" stroke="#00E676" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {/* Dots */}
        {data.map((d, i) => {
          const x = padding.left + (i / (data.length - 1 || 1)) * chartW;
          const y = padding.top + chartH - ((d.value - minVal) / range) * chartH;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="3" fill="#00E676" />
              <text x={x} y={height - 6} textAnchor="middle" fill="var(--foreground-500)" fontSize="9" fontFamily="sans-serif">
                {d.month}
              </text>
            </g>
          );
        })}
        {/* Gradient def */}
        <defs>
          <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00E676" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#00E676" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export default function BacktestingPage() {
  const [searchParams] = useSearchParams();
  const { strategies } = useStrategyStore();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [vbStrategy, setVbStrategy] = useState<SavedStrategy | null>(null);
  const [strategySelect, setStrategySelect] = useState('RSI + MACD Scalper');
  const [activeTab, setActiveTab] = useState<'manual' | 'visual-builder' | 'compare'>('manual');

  // Compare state
  const [compareStratA, setCompareStratA] = useState<string>('');
  const [compareStratB, setCompareStratB] = useState<string>('');
  const [compareRunning, setCompareRunning] = useState(false);
  const [compareDone, setCompareDone] = useState(false);

  // Check for pending backtest from Visual Builder
  useEffect(() => {
    const pendingId = getPendingBacktest();
    if (pendingId) {
      const found = strategies.find((s) => s.id === pendingId);
      if (found && found.backtestResults) {
        setVbStrategy(found);
        setDone(true);
        setActiveTab('visual-builder');
        setPendingBacktest(null);
      }
    }
    // Also check URL param
    const urlId = searchParams.get('strategyId');
    if (urlId) {
      const found = strategies.find((s) => s.id === urlId);
      if (found && found.backtestResults) {
        setVbStrategy(found);
        setDone(true);
        setActiveTab('visual-builder');
      }
    }
  }, [strategies, searchParams]);

  const handleRun = () => {
    setRunning(true);
    setDone(false);
    setVbStrategy(null);
    setTimeout(() => { setRunning(false); setDone(true); }, 2000);
  };

  const generateMockResults = (name: string): SavedStrategy['backtestResults'] => {
    const seed = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const rand = (min: number, max: number) => {
      const x = Math.sin(seed * 9301 + min * 49297) * 49297;
      return min + (Math.abs(x - Math.floor(x))) * (max - min);
    };
    const equityCurve = ['J', 'F', 'M', 'A', 'M', 'J', 'J'].map((month, i) => ({
      month,
      value: 10000 + Math.sin(i * (0.6 + (seed % 100) * 0.005)) * 3500 + i * (1200 + rand(0, 800)),
    }));
    return {
      totalReturn: '+' + rand(40, 180).toFixed(1) + '%',
      winRate: rand(55, 75).toFixed(1) + '%',
      sharpeRatio: rand(1.2, 2.8).toFixed(2),
      maxDrawdown: '-' + rand(3, 12).toFixed(1) + '%',
      totalTrades: Math.floor(rand(100, 400)),
      profitFactor: rand(1.3, 2.8).toFixed(2),
      equityCurve,
      trades: defaultTrades as any,
    };
  };

  const results = vbStrategy?.backtestResults;
  const equityData = results?.equityCurve || [
    { month: 'J', value: 10000 },
    { month: 'F', value: 9820 },
    { month: 'M', value: 10550 },
    { month: 'A', value: 10980 },
    { month: 'M', value: 10730 },
    { month: 'J', value: 11460 },
    { month: 'J', value: 12080 },
  ];

  const metricCards = results ? [
    { label: 'Total Return', value: results.totalReturn, color: 'text-accent-400' },
    { label: 'Win Rate', value: results.winRate, color: 'text-foreground-50' },
    { label: 'Sharpe Ratio', value: results.sharpeRatio, color: 'text-foreground-50' },
    { label: 'Max Drawdown', value: results.maxDrawdown, color: 'text-danger-400' },
    { label: 'Total Trades', value: String(results.totalTrades), color: 'text-foreground-50' },
    { label: 'Profit Factor', value: results.profitFactor, color: 'text-foreground-50' },
    { label: 'Avg Win', value: '+3.2%', color: 'text-accent-400' },
    { label: 'Avg Loss', value: '-1.1%', color: 'text-danger-400' },
  ] : [
    { label: 'Total Return', value: '+142.8%', color: 'text-accent-400' },
    { label: 'Win Rate', value: '67.2%', color: 'text-foreground-50' },
    { label: 'Sharpe Ratio', value: '2.14', color: 'text-foreground-50' },
    { label: 'Max Drawdown', value: '-8.4%', color: 'text-danger-400' },
    { label: 'Total Trades', value: '284', color: 'text-foreground-50' },
    { label: 'Profit Factor', value: '2.14', color: 'text-foreground-50' },
    { label: 'Avg Win', value: '+3.2%', color: 'text-accent-400' },
    { label: 'Avg Loss', value: '-1.1%', color: 'text-danger-400' },
  ];

  const tradeLog = results?.trades || defaultTrades;
  const monthlyReturns = defaultMonthlyReturns;

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">AI Backtesting</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Test your strategy against historical data</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 bg-background-200/40 rounded-full p-1 w-fit flex-wrap">
          <button
            onClick={() => setActiveTab('manual')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'manual'
                ? 'bg-background-300 text-foreground-100'
                : 'text-foreground-500 hover:text-foreground-300'
            }`}
          >
            <i className="ri-settings-3-line mr-1.5" />
            Manual Config
          </button>
          <button
            onClick={() => setActiveTab('visual-builder')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'visual-builder'
                ? 'bg-background-300 text-foreground-100'
                : 'text-foreground-500 hover:text-foreground-300'
            }`}
          >
            <i className="ri-node-tree mr-1.5" />
            Visual Builder
            {strategies.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-accent-500/15 text-accent-400 text-[10px]">
                {strategies.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('compare')}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'compare'
                ? 'bg-background-300 text-foreground-100'
                : 'text-foreground-500 hover:text-foreground-300'
            }`}
          >
            <i className="ri-scales-line mr-1.5" />
            Compare Strategies
          </button>
        </div>

        {/* Visual Builder Strategy Selector */}
        {activeTab === 'visual-builder' && strategies.length > 0 && (
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">Saved Visual Builder Strategies</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {strategies.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setVbStrategy(s);
                    setDone(!!s.backtestResults);
                  }}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    vbStrategy?.id === s.id
                      ? 'border-accent-500/50 bg-accent-500/5'
                      : 'border-background-300/50 bg-background-200/40 hover:border-background-300/50'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-7 h-7 rounded-lg bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                      <i className="ri-node-tree text-primary-400 text-xs" />
                    </div>
                    <span className="text-sm font-semibold text-foreground-100 truncate">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-foreground-500">
                    <span>{s.nodes.length} nodes</span>
                    <span>{s.connections.length} connections</span>
                    {s.backtestResults && (
                      <span className="px-1.5 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-medium">
                        Results Ready
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
            {vbStrategy && !vbStrategy.backtestResults && (
              <button
                onClick={() => {
                  setRunning(true);
                  setTimeout(() => {
                    setRunning(false);
                    // Generate mock results for this strategy
                    const results = {
                      totalReturn: '+' + (Math.random() * 150 + 40).toFixed(1) + '%',
                      winRate: (Math.random() * 25 + 58).toFixed(1) + '%',
                      sharpeRatio: (Math.random() * 2 + 1).toFixed(2),
                      maxDrawdown: '-' + (Math.random() * 8 + 2).toFixed(1) + '%',
                      totalTrades: Math.floor(Math.random() * 300 + 100),
                      profitFactor: (Math.random() * 1.5 + 1.5).toFixed(2),
                      equityCurve: equityData,
                      trades: tradeLog as any,
                    };
                    setVbStrategy({ ...vbStrategy, backtestResults: results });
                    setDone(true);
                  }, 2000);
                }}
                disabled={running}
                className="mt-4 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {running ? (
                  <><i className="ri-loader-4-line animate-spin" />Running Backtest...</>
                ) : (
                  <><i className="ri-play-circle-line" />Run Backtest on "{vbStrategy.name}"</>
                )}
              </button>
            )}
          </div>
        )}

        {/* Manual Config */}
        {activeTab === 'manual' && (
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">Backtest Configuration</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
              {[
                { label: 'Strategy', type: 'select', options: ['RSI + MACD Scalper', 'EMA Swing', 'Grid Master'] },
                { label: 'Pair', type: 'select', options: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'] },
                { label: 'Timeframe', type: 'select', options: ['5M', '15M', '1H', '4H', '1D'] },
                { label: 'Capital', type: 'input', placeholder: '$10,000' },
                { label: 'Leverage', type: 'select', options: ['1x', '2x', '3x', '5x', '10x'] },
                { label: 'Fee', type: 'input', placeholder: '0.1%' },
              ].map((f) => (
                <div key={f.label}>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">{f.label}</label>
                  {f.type === 'select' ? (
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-200 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      {f.options?.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input placeholder={f.placeholder} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-200 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40" />
                  )}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-[11px] text-foreground-500 mb-1.5 block">Start Date</label>
                <input type="date" defaultValue="2024-01-01" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-200 focus:outline-none focus:border-primary-500/40" />
              </div>
              <div>
                <label className="text-[11px] text-foreground-500 mb-1.5 block">End Date</label>
                <input type="date" defaultValue="2026-07-27" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3 py-2 text-xs text-foreground-200 focus:outline-none focus:border-primary-500/40" />
              </div>
            </div>
            <button onClick={handleRun} disabled={running} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
              {running ? <><i className="ri-loader-4-line animate-spin" />Running...</> : <><i className="ri-play-circle-line" />Run Backtest</>}
            </button>
          </div>
        )}

        {/* Results Section */}
        {done && (
          <>
            {/* Strategy info banner */}
            {vbStrategy && (
              <div className="glass-card p-4 border border-accent-500/20 bg-accent-500/5 animate-scale-in">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                    <i className="ri-node-tree text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground-100">{vbStrategy.name}</p>
                    <p className="text-xs text-foreground-500">
                      {vbStrategy.nodes.length} nodes · {vbStrategy.connections.length} connections · Backtest completed
                    </p>
                  </div>
                  <a
                    href="/app/ai/visual-builder"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-accent-400 bg-accent-500/10 hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-edit-line" />
                    Edit in Builder
                  </a>
                </div>
              </div>
            )}

            {/* Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {metricCards.map((s) => (
                <div key={s.label} className="glass-card p-4 animate-scale-in">
                  <p className="text-xs text-foreground-500">{s.label}</p>
                  <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Equity Curve */}
            <div className="glass-card p-5 animate-scale-in">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Equity Curve</h3>
              <EquityCurveChart data={equityData} />
            </div>

            {/* Monthly Returns */}
            <div className="glass-card p-5 animate-scale-in">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Monthly Returns</h3>
              <div className="flex items-end gap-2 h-24">
                {monthlyReturns.map((d, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className="w-full rounded-sm transition-all duration-300"
                      style={{
                        height: `${(Math.abs(d.v) / 8) * 80}px`,
                        backgroundColor: d.v >= 0 ? '#00E676' : '#FF4D6D',
                        opacity: 0.8,
                      }}
                    />
                    <span className={`text-[10px] ${d.v >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                      {d.v > 0 ? '+' : ''}{d.v}%
                    </span>
                    <span className="text-[9px] text-foreground-600">{d.m}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Trade Log */}
            <div className="glass-card p-5 animate-scale-in">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Trade Log</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      {['#', 'Date', 'Side', 'Entry', 'Exit', 'P&L', '%', 'Duration', 'Reason'].map((h) => (
                        <th key={h} className="pb-2 text-left font-medium text-foreground-500 pr-4 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/30">
                    {tradeLog.map((t, idx) => (
                      <tr key={t.no || idx} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-2.5 pr-4 text-foreground-500">{t.no}</td>
                        <td className="py-2.5 pr-4 text-foreground-400 whitespace-nowrap">{t.date}</td>
                        <td className="py-2.5 pr-4">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${t.side === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>{t.side}</span>
                        </td>
                        <td className="py-2.5 pr-4 text-foreground-300 whitespace-nowrap">{t.entry}</td>
                        <td className="py-2.5 pr-4 text-foreground-300 whitespace-nowrap">{t.exit}</td>
                        <td className={`py-2.5 pr-4 font-semibold ${t.positive ? 'text-accent-400' : 'text-danger-400'}`}>{t.pnl}</td>
                        <td className={`py-2.5 pr-4 font-semibold ${t.positive ? 'text-accent-400' : 'text-danger-400'}`}>{t.pnlPct}</td>
                        <td className="py-2.5 pr-4 text-foreground-500">{t.duration}</td>
                        <td className="py-2.5 pr-4 text-foreground-400">{t.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Compare Strategies */}
        {activeTab === 'compare' && (
          <div className="space-y-5 animate-fade-in">
            {/* Strategy Selectors */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Select Two Strategies to Compare</h3>
              {strategies.length < 2 ? (
                <div className="text-center py-8">
                  <div className="w-14 h-14 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-3">
                    <i className="ri-node-tree text-xl text-foreground-500" />
                  </div>
                  <p className="text-sm font-semibold text-foreground-300">Need at least 2 saved strategies</p>
                  <p className="text-xs text-foreground-500 mt-1">Save strategies from Visual Builder to compare them</p>
                  <a href="/app/ai/visual-builder" className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-add-line" />Go to Visual Builder
                  </a>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="text-xs text-foreground-400 mb-2 block">Strategy A</label>
                      <div className="space-y-1.5">
                        {strategies
                          .filter((s) => s.id !== compareStratB)
                          .map((s) => (
                            <button
                              key={s.id}
                              onClick={() => setCompareStratA(s.id)}
                              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                compareStratA === s.id
                                  ? 'border-accent-500/50 bg-accent-500/5'
                                  : 'border-background-300/50 bg-background-200/40 hover:border-background-300/50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                                    <i className="ri-node-tree text-primary-400 text-xs" />
                                  </div>
                                  <span className="text-sm font-semibold text-foreground-100 truncate">{s.name}</span>
                                </div>
                                {s.backtestResults && (
                                  <span className="px-2 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-medium whitespace-nowrap">
                                    {s.backtestResults.totalReturn}
                                  </span>
                                )}
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-foreground-400 mb-2 block">Strategy B</label>
                      <div className="space-y-1.5">
                        {strategies
                          .filter((s) => s.id !== compareStratA)
                          .map((s) => (
                            <button
                              key={s.id}
                              onClick={() => setCompareStratB(s.id)}
                              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                compareStratB === s.id
                                  ? 'border-[#FFC107]/50 bg-[#FFC107]/5'
                                  : 'border-background-300/50 bg-background-200/40 hover:border-background-300/50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-[#FFC107]/15 flex items-center justify-center flex-shrink-0">
                                    <i className="ri-node-tree text-[#FFC107] text-xs" />
                                  </div>
                                  <span className="text-sm font-semibold text-foreground-100 truncate">{s.name}</span>
                                </div>
                                {s.backtestResults && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FFC107]/10 text-[#FFC107] text-[10px] font-medium whitespace-nowrap">
                                    {s.backtestResults.totalReturn}
                                  </span>
                                )}
                              </div>
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setCompareRunning(true);
                      const sA = strategies.find((s) => s.id === compareStratA);
                      const sB = strategies.find((s) => s.id === compareStratB);
                      // Generate backtest results if not present
                      if (sA && !sA.backtestResults) {
                        const results = generateMockResults(sA.name);
                        sA.backtestResults = results;
                      }
                      if (sB && !sB.backtestResults) {
                        const results = generateMockResults(sB.name);
                        sB.backtestResults = results;
                      }
                      setTimeout(() => {
                        setCompareRunning(false);
                        setCompareDone(true);
                      }, 2000);
                    }}
                    disabled={!compareStratA || !compareStratB || compareRunning}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {compareRunning ? (
                      <><i className="ri-loader-4-line animate-spin" />Comparing...</>
                    ) : (
                      <><i className="ri-scales-line" />Run Comparison</>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Comparison Results */}
            {compareDone && (() => {
              const sA = strategies.find((s) => s.id === compareStratA);
              const sB = strategies.find((s) => s.id === compareStratB);
              if (!sA || !sB) return null;
              const rA = sA.backtestResults!;
              const rB = sB.backtestResults!;

              const comparisonMetrics = [
                { label: 'Total Return', a: rA.totalReturn, b: rB.totalReturn, higherBetter: true },
                { label: 'Win Rate', a: rA.winRate, b: rB.winRate, higherBetter: true },
                { label: 'Sharpe Ratio', a: rA.sharpeRatio, b: rB.sharpeRatio, higherBetter: true },
                { label: 'Max Drawdown', a: rA.maxDrawdown, b: rB.maxDrawdown, higherBetter: false },
                { label: 'Total Trades', a: String(rA.totalTrades), b: String(rB.totalTrades), higherBetter: true },
                { label: 'Profit Factor', a: rA.profitFactor, b: rB.profitFactor, higherBetter: true },
              ];

              // Combined equity curve data for dual chart
              const allMonths = ['J', 'F', 'M', 'A', 'M', 'J', 'J'];
              const combinedValues: number[] = [];
              const aValues: number[] = [];
              const bValues: number[] = [];
              rA.equityCurve.forEach((e) => { combinedValues.push(e.value); aValues.push(e.value); });
              allMonths.forEach((m, i) => {
                const bPoint = rB.equityCurve[i];
                if (bPoint) { combinedValues.push(bPoint.value); bValues.push(bPoint.value); }
              });
              const globalMax = Math.max(...combinedValues);
              const globalMin = Math.min(...combinedValues);
              const range = globalMax - globalMin || 1;
              const chartW = 500;
              const chartH = 200;
              const pad = { t: 20, r: 20, b: 30, l: 60 };
              const cw = chartW - pad.l - pad.r;
              const ch = chartH - pad.t - pad.b;

              const toX = (i: number) => pad.l + (i / (allMonths.length - 1)) * cw;
              const toY = (v: number) => pad.t + ch - ((v - globalMin) / range) * ch;

              const aLine = aValues.map((v, i) => `${toX(i)},${toY(v)}`).join(' L');
              const bLine = bValues.map((v, i) => `${toX(i)},${toY(v)}`).join(' L');
              const yTicks = [globalMax, globalMax - range * 0.25, globalMax - range * 0.5, globalMax - range * 0.75, globalMin];

              return (
                <>
                  {/* Side-by-Side Metric Comparison */}
                  <div className="glass-card p-5 animate-scale-in">
                    <h3 className="text-sm font-semibold text-foreground-200 mb-4 flex items-center gap-2">
                      <i className="ri-scales-line text-accent-400" />
                      Head-to-Head Comparison
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-background-200/60">
                            <th className="pb-3 text-left font-medium text-foreground-500 pr-4">Metric</th>
                            <th className="pb-3 text-left font-medium text-accent-400 pr-4">
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-accent-500" />{sA.name}
                              </span>
                            </th>
                            <th className="pb-3 text-left font-medium text-[#FFC107] pr-4">
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#FFC107]" />{sB.name}
                              </span>
                            </th>
                            <th className="pb-3 text-left font-medium text-foreground-500">Winner</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-background-800/30">
                          {comparisonMetrics.map((m) => {
                            const aVal = parseFloat(m.a.replace(/[^0-9.-]/g, ''));
                            const bVal = parseFloat(m.b.replace(/[^0-9.-]/g, ''));
                            const aWins = m.higherBetter ? aVal > bVal : aVal < bVal;
                            const bWins = m.higherBetter ? bVal > aVal : bVal < aVal;
                            return (
                              <tr key={m.label} className="hover:bg-background-200/20 transition-colors">
                                <td className="py-3 pr-4 text-foreground-400">{m.label}</td>
                                <td className={`py-3 pr-4 font-semibold ${aWins ? 'text-accent-400 text-sm' : 'text-foreground-300'}`}>
                                  {m.a}
                                </td>
                                <td className={`py-3 pr-4 font-semibold ${bWins ? 'text-[#FFC107] text-sm' : 'text-foreground-300'}`}>
                                  {m.b}
                                </td>
                                <td className="py-3 pr-4">
                                  {aWins && !bWins ? (
                                    <span className="px-2 py-0.5 rounded-md bg-accent-500/15 text-accent-400 text-[10px] font-semibold">Strategy A</span>
                                  ) : bWins && !aWins ? (
                                    <span className="px-2 py-0.5 rounded-md bg-[#FFC107]/15 text-[#FFC107] text-[10px] font-semibold">Strategy B</span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-background-300/50 text-foreground-500 text-[10px]">Tie</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Overlaid Equity Curves */}
                  <div className="glass-card p-5 animate-scale-in">
                    <h3 className="text-sm font-semibold text-foreground-200 mb-4">Equity Curve Overlay</h3>
                    <div className="flex items-center gap-5 mb-3">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 rounded-full bg-accent-500" /><span className="text-[11px] text-foreground-400">{sA.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-0.5 rounded-full bg-[#FFC107]" /><span className="text-[11px] text-foreground-400">{sB.name}</span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <svg viewBox={`0 0 ${chartW} ${chartH}`} width={chartW} height={chartH} className="min-w-full">
                        {yTicks.map((val, i) => {
                          const y = pad.t + (i / 4) * ch;
                          return (
                            <g key={i}>
                              <line x1={pad.l} y1={y} x2={pad.l + cw} y2={y} stroke="var(--background-700)" strokeOpacity="0.3" strokeDasharray="4 4" />
                              <text x={pad.l - 8} y={y + 4} textAnchor="end" fill="var(--foreground-500)" fontSize="9" fontFamily="monospace">
                                ${(val / 1000).toFixed(1)}k
                              </text>
                            </g>
                          );
                        })}
                        {/* Area A */}
                        <polygon
                          points={`${pad.l},${pad.t + ch} ${aLine} ${pad.l + cw},${pad.t + ch}`}
                          fill="#00E676"
                          opacity="0.08"
                        />
                        {/* Area B */}
                        <polygon
                          points={`${pad.l},${pad.t + ch} ${bLine} ${pad.l + cw},${pad.t + ch}`}
                          fill="#FFC107"
                          opacity="0.08"
                        />
                        {/* Line A */}
                        <polyline points={aLine} fill="none" stroke="#00E676" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        {/* Line B */}
                        <polyline points={bLine} fill="none" stroke="#FFC107" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 3" strokeLinejoin="round" />
                        {/* Dots A */}
                        {aValues.map((v, i) => (
                          <circle key={'a' + i} cx={toX(i)} cy={toY(v)} r="3" fill="#00E676" />
                        ))}
                        {/* Dots B */}
                        {bValues.map((v, i) => (
                          <circle key={'b' + i} cx={toX(i)} cy={toY(v)} r="3" fill="#FFC107" />
                        ))}
                        {/* Month labels */}
                        {allMonths.map((m, i) => (
                          <text key={'m' + i} x={toX(i)} y={chartH - 6} textAnchor="middle" fill="var(--foreground-500)" fontSize="9" fontFamily="sans-serif">
                            {m}
                          </text>
                        ))}
                      </svg>
                    </div>
                  </div>

                  {/* Final Verdict */}
                  <div className="glass-card p-5 animate-scale-in border border-accent-500/20">
                    <h3 className="text-sm font-semibold text-foreground-200 mb-4">Verdict</h3>
                    {(() => {
                      const aRet = parseFloat(rA.totalReturn.replace(/[^0-9.-]/g, ''));
                      const bRet = parseFloat(rB.totalReturn.replace(/[^0-9.-]/g, ''));
                      const aWR = parseFloat(rA.winRate);
                      const bWR = parseFloat(rB.winRate);
                      const aDD = Math.abs(parseFloat(rA.maxDrawdown));
                      const bDD = Math.abs(parseFloat(rB.maxDrawdown));
                      const aScore = aRet * 0.4 + aWR * 0.35 - aDD * 0.25;
                      const bScore = bRet * 0.4 + bWR * 0.35 - bDD * 0.25;
                      const winner = aScore > bScore ? 'A' : 'B';
                      const wName = winner === 'A' ? sA.name : sB.name;
                      return (
                        <div className="flex items-start gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${winner === 'A' ? 'bg-accent-500/15' : 'bg-[#FFC107]/15'}`}>
                            <i className={`text-xl ${winner === 'A' ? 'ri-trophy-line text-accent-400' : 'ri-medal-line text-[#FFC107]'}`} />
                          </div>
                          <div>
                            <p className="text-base font-bold text-foreground-100">
                              <span className={winner === 'A' ? 'text-accent-400' : 'text-[#FFC107]'}>{wName}</span> wins overall
                            </p>
                            <p className="text-xs text-foreground-500 mt-1">
                              Based on weighted scoring: 40% return + 35% win rate + 25% drawdown protection.
                              {winner === 'A' ? ' Higher returns and better risk-adjusted performance.' : ' More consistent with better risk management.'}
                            </p>
                            <div className="flex items-center gap-3 mt-3">
                              <div className="flex-1">
                                <div className="flex justify-between text-[10px] text-foreground-500 mb-1">
                                  <span>{sA.name}</span><span>{Math.round((aScore / (aScore + bScore)) * 100)}%</span>
                                </div>
                                <div className="h-2 rounded-full bg-background-200 overflow-hidden">
                                  <div className="h-full rounded-full bg-accent-500" style={{ width: `${Math.round((aScore / (aScore + bScore)) * 100)}%` }} />
                                </div>
                              </div>
                              <div className="flex-1">
                                <div className="flex justify-between text-[10px] text-foreground-500 mb-1">
                                  <span>{sB.name}</span><span>{Math.round((bScore / (aScore + bScore)) * 100)}%</span>
                                </div>
                                <div className="h-2 rounded-full bg-background-200 overflow-hidden">
                                  <div className="h-full rounded-full bg-[#FFC107]" style={{ width: `${Math.round((bScore / (aScore + bScore)) * 100)}%` }} />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>
    </AppLayout>
  );
}