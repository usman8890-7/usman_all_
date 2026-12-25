import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface StressScenario {
  id: string;
  name: string;
  description: string;
  btcImpact: number;
  ethImpact: number;
  portfolioImpact: number;
  probability: string;
}

interface MonteCarloRun {
  id: number;
  date: string;
  simulations: number;
  medianReturn: number;
  worstCase: number;
  bestCase: number;
  var95: number;
  sharpe: number;
  status: 'completed' | 'running';
}

const stressScenarios: StressScenario[] = [
  { id: 's1', name: 'BTC Flash Crash -40%', description: 'Sudden BTC drop to $58K due to exchange hack', btcImpact: -40, ethImpact: -28, portfolioImpact: -32.4, probability: '2.1% (once per 4 years)' },
  { id: 's2', name: 'ETH DeFi Exploit', description: 'Major DeFi protocol hacked, ETH drops 35%', btcImpact: -15, ethImpact: -35, portfolioImpact: -22.8, probability: '3.5% (once per 2.5 years)' },
  { id: 's3', name: 'Regulatory Crackdown', description: 'US SEC classifies major altcoins as securities', btcImpact: -20, ethImpact: -25, portfolioImpact: -18.5, probability: '5.2% (once per 2 years)' },
  { id: 's4', name: 'Stablecoin Depeg', description: 'Major stablecoin loses dollar peg, market panic', btcImpact: +5, ethImpact: -10, portfolioImpact: -8.4, probability: '4.0% (once per 2.5 years)' },
  { id: 's5', name: 'Global Recession', description: 'Macro downturn triggers risk-off across all assets', btcImpact: -25, ethImpact: -30, portfolioImpact: -24.2, probability: '8.0% (once per year)' },
  { id: 's6', name: 'Bull Market Rally', description: 'BTC ETF inflows surge, market-wide bull run', btcImpact: +45, ethImpact: +38, portfolioImpact: +38.5, probability: '12.0% (once per year)' },
  { id: 's7', name: 'Interest Rate Cut', description: 'Fed cuts rates by 50bps — risk assets rally', btcImpact: +18, ethImpact: +22, portfolioImpact: +16.8, probability: '15.0%' },
  { id: 's8', name: 'Your Custom Scenario', description: 'Define custom market conditions to stress test', btcImpact: 0, ethImpact: 0, portfolioImpact: 0, probability: 'Custom' },
];

const mcRuns: MonteCarloRun[] = [
  { id: 1, date: 'Jul 30, 2026', simulations: 10000, medianReturn: 24.8, worstCase: -18.2, bestCase: 84.5, var95: -12.4, sharpe: 1.84, status: 'completed' },
  { id: 2, date: 'Jul 23, 2026', simulations: 10000, medianReturn: 22.1, worstCase: -20.4, bestCase: 78.2, var95: -14.1, sharpe: 1.62, status: 'completed' },
  { id: 3, date: 'Jul 16, 2026', simulations: 5000, medianReturn: 18.4, worstCase: -22.8, bestCase: 72.4, var95: -15.8, sharpe: 1.41, status: 'completed' },
];

export default function RiskPage() {
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [showMC, setShowMC] = useState(false);
  const [mcSimulations, setMcSimulations] = useState('10000');
  const [mcHorizon, setMcHorizon] = useState('30d');
  const [mcRunning, setMcRunning] = useState(false);
  const [mcResult, setMcResult] = useState<MonteCarloRun | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const runMonteCarlo = () => {
    setMcRunning(true);
    setTimeout(() => {
      const result: MonteCarloRun = {
        id: Date.now(),
        date: 'Just now',
        simulations: parseInt(mcSimulations),
        medianReturn: 21.4 + Math.random() * 8,
        worstCase: -(15 + Math.random() * 12),
        bestCase: 70 + Math.random() * 20,
        var95: -(10 + Math.random() * 8),
        sharpe: 1.5 + Math.random() * 0.6,
        status: 'completed',
      };
      setMcResult(result);
      setMcRunning(false);
    }, 2500);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Risk Analysis</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Comprehensive portfolio risk assessment & stress testing</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowMC(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
              <i className="ri-radar-line" />Run Monte Carlo
            </button>
          </div>
        </div>

        {/* Risk Score + Key Metrics */}
        <div className="bg-background-100 rounded-2xl p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Risk Score Gauge */}
            <div className="flex flex-col items-center justify-center">
              <p className="text-xs text-foreground-500 mb-3">Overall Risk Score</p>
              <div className="relative w-36 h-36 mb-3">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(var(--background-200))" strokeWidth="8" />
                  <circle
                    cx="60" cy="60" r="52" fill="none"
                    stroke="url(#riskGradient)" strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(62 / 100) * 327} 327`}
                  />
                  <defs>
                    <linearGradient id="riskGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="oklch(var(--accent-500))" />
                      <stop offset="50%" stopColor="oklch(var(--secondary-500))" />
                      <stop offset="100%" stopColor="oklch(var(--danger-500) / 0.7)" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-secondary-400">62</span>
                  <span className="text-[11px] text-foreground-500">Moderate</span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-[10px]">
                <span className="text-accent-400">Low Risk</span>
                <div className="h-1.5 w-20 rounded-full" style={{ background: 'linear-gradient(to right, oklch(var(--accent-500)), oklch(var(--secondary-500)), oklch(var(--danger-500) / 0.7))' }} />
                <span className="text-danger-400/70">High Risk</span>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Portfolio Leverage', value: '3.2x', color: 'text-secondary-400', warn: true, desc: 'Limit: 3.0x' },
                { label: 'Max Drawdown', value: '-11.2%', color: 'text-danger-400', warn: true, desc: 'Since Jan 2026' },
                { label: 'VaR (95% 1-day)', value: '-$2,840', color: 'text-foreground-50', warn: false, desc: 'Value at Risk' },
                { label: 'CVaR (95%)', value: '-$4,120', color: 'text-danger-400', warn: true, desc: 'Expected shortfall' },
                { label: 'Portfolio Beta', value: '0.72', color: 'text-foreground-50', warn: false, desc: 'vs BTC benchmark' },
                { label: 'Sharpe Ratio', value: '1.84', color: 'text-accent-400', warn: false, desc: 'Risk-adjusted return' },
                { label: 'Volatility (Ann.)', value: '18.4%', color: 'text-foreground-50', warn: false, desc: 'Annualized σ' },
                { label: 'Correlation (BTC)', value: '0.78', color: 'text-secondary-400', warn: true, desc: 'BTC-ETH corr.' },
              ].map((m) => (
                <div key={m.label} className={`rounded-xl p-3 ${m.warn ? 'bg-secondary-500/5 border border-secondary-500/15' : 'bg-background-200/40'}`}>
                  <p className="text-[11px] text-foreground-500">{m.label}</p>
                  <p className={`text-lg font-bold mt-0.5 ${m.color}`}>{m.value}</p>
                  <p className="text-[10px] text-foreground-600">{m.desc}</p>
                </div>
              ))}
            </div>

            {/* Risk Warnings */}
            <div>
              <p className="text-xs text-foreground-500 mb-3">Risk Warnings</p>
              <div className="space-y-2">
                {[
                  { icon: 'ri-error-warning-line', text: 'Leverage exceeds recommended 3x limit — auto-deleveraging possible', level: 'danger' },
                  { icon: 'ri-alert-line', text: 'BTC-ETH correlation at 0.78 — concentrated exposure risk', level: 'warning' },
                  { icon: 'ri-information-line', text: '2 positions missing stop-loss orders — max loss uncapped', level: 'info' },
                  { icon: 'ri-alert-line', text: 'Portfolio 68% crypto — consider diversifying into stable yield', level: 'warning' },
                ].map((w, i) => (
                  <div key={i} className={`flex items-start gap-2 p-2.5 rounded-xl ${
                    w.level === 'danger' ? 'bg-danger-500/8' : w.level === 'warning' ? 'bg-secondary-500/8' : 'bg-primary-500/8'
                  }`}>
                    <i className={`${w.icon} text-sm flex-shrink-0 mt-0.5 ${
                      w.level === 'danger' ? 'text-danger-400' : w.level === 'warning' ? 'text-secondary-400' : 'text-primary-400'
                    }`} />
                    <p className="text-[11px] text-foreground-300 leading-relaxed">{w.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Liquidation Price Analysis */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Liquidation Risk</h3>
            <span className="text-xs text-foreground-500">Current positions</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/40">
                  <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Position</th>
                  <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Exchange</th>
                  <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Size</th>
                  <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Leverage</th>
                  <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Entry</th>
                  <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Liq Price</th>
                  <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Distance</th>
                  <th className="pb-2.5 text-center font-medium text-foreground-500">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/20">
                {[
                  { pair: 'BTC/USDT', exchange: 'Binance', side: 'LONG', size: '0.42 BTC', lev: '5x', entry: '$96,420', liq: '$82,150', dist: '14.8%', risk: 'medium' },
                  { pair: 'ETH/USDT', exchange: 'Bybit', side: 'SHORT', size: '12.4 ETH', lev: '3x', entry: '$3,480', liq: '$4,524', dist: '30.0%', risk: 'low' },
                  { pair: 'SOL/USDT', exchange: 'Binance', side: 'LONG', size: '85 SOL', lev: '2x', entry: '$176', liq: '$142', dist: '19.3%', risk: 'low' },
                  { pair: 'XRP/USDT', exchange: 'OKX', side: 'LONG', size: '4,200 XRP', lev: '4x', entry: '$2.64', liq: '$2.11', dist: '20.1%', risk: 'medium' },
                ].map((p, i) => (
                  <tr key={i} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold ${p.side === 'LONG' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                          {p.side === 'LONG' ? 'L' : 'S'}
                        </span>
                        <span className="font-semibold text-foreground-200">{p.pair}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-foreground-400">{p.exchange}</td>
                    <td className="py-3 pr-4 text-right text-foreground-300">{p.size}</td>
                    <td className="py-3 pr-4 text-right text-foreground-300">{p.lev}</td>
                    <td className="py-3 pr-4 text-right text-foreground-400 font-mono">{p.entry}</td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-danger-400">{p.liq}</td>
                    <td className="py-3 pr-4 text-right font-semibold text-accent-400">{p.dist}</td>
                    <td className="py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        p.risk === 'low' ? 'bg-accent-500/10 text-accent-400' :
                        p.risk === 'medium' ? 'bg-secondary-500/10 text-secondary-400' :
                        'bg-danger-500/10 text-danger-400'
                      }`}>
                        {p.risk.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stress Test Scenarios */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Stress Test Scenarios</h3>
            <span className="text-[10px] text-foreground-500">Click a scenario to see impact</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {stressScenarios.map((s) => (
              <div
                key={s.id}
                onClick={() => setSelectedScenario(selectedScenario === s.id ? null : s.id)}
                className={`p-4 rounded-xl cursor-pointer transition-all border ${
                  selectedScenario === s.id
                    ? 'border-primary-500/30 bg-primary-500/5'
                    : 'border-background-200/30 bg-background-200/20 hover:border-background-200/60'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h4 className="text-xs font-semibold text-foreground-200">{s.name}</h4>
                    <p className="text-[10px] text-foreground-500 mt-0.5">{s.description}</p>
                  </div>
                  <span className="text-[10px] text-foreground-600 whitespace-nowrap">{s.probability}</span>
                </div>
                {selectedScenario === s.id && (
                  <div className="mt-3 pt-3 border-t border-background-200/30 grid grid-cols-3 gap-2 animate-scale-in">
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">BTC</p>
                      <p className={`text-xs font-bold ${s.btcImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {s.btcImpact >= 0 ? '+' : ''}{s.btcImpact}%
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">ETH</p>
                      <p className={`text-xs font-bold ${s.ethImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {s.ethImpact >= 0 ? '+' : ''}{s.ethImpact}%
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">Your Portfolio</p>
                      <p className={`text-xs font-bold ${s.portfolioImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                        {s.portfolioImpact >= 0 ? '+' : ''}{s.portfolioImpact}%
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Monte Carlo History */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Monte Carlo Simulations</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">10,000 path simulations for 30-day forward projection</p>
            </div>
            <button onClick={() => setShowMC(true)} className="text-xs text-primary-400 hover:text-primary-300 cursor-pointer whitespace-nowrap">Run New →</button>
          </div>
          <div className="space-y-2">
            {mcResult && (
              <div className="p-4 rounded-xl bg-accent-500/5 border border-accent-500/15 animate-scale-in mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-accent-400">Latest Run — {mcResult.date}</span>
                  <span className="text-[10px] text-foreground-500">{mcResult.simulations.toLocaleString()} paths</span>
                </div>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                  <div className="text-center"><p className="text-[9px] text-foreground-500">Median</p><p className="text-xs font-bold text-accent-400">+{mcResult.medianReturn.toFixed(1)}%</p></div>
                  <div className="text-center"><p className="text-[9px] text-foreground-500">Worst</p><p className="text-xs font-bold text-danger-400">{mcResult.worstCase.toFixed(1)}%</p></div>
                  <div className="text-center"><p className="text-[9px] text-foreground-500">Best</p><p className="text-xs font-bold text-accent-400">+{mcResult.bestCase.toFixed(1)}%</p></div>
                  <div className="text-center"><p className="text-[9px] text-foreground-500">VaR 95%</p><p className="text-xs font-bold text-secondary-400">{mcResult.var95.toFixed(1)}%</p></div>
                  <div className="text-center"><p className="text-[9px] text-foreground-500">Sharpe</p><p className="text-xs font-bold text-foreground-200">{mcResult.sharpe.toFixed(2)}</p></div>
                  <div className="text-center"><p className="text-[9px] text-foreground-500">Profit Prob</p><p className="text-xs font-bold text-accent-400">78.4%</p></div>
                </div>
              </div>
            )}
            {mcRuns.map((run) => (
              <div key={run.id} className="flex items-center justify-between p-3 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/10 flex items-center justify-center">
                    <i className="ri-radar-line text-primary-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground-200">{run.simulations.toLocaleString()} simulations</p>
                    <p className="text-[10px] text-foreground-500">{run.date}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] text-foreground-500">Median Return</p>
                    <p className="text-xs font-bold text-accent-400">+{run.medianReturn}%</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-foreground-500">VaR 95%</p>
                    <p className="text-xs font-bold text-secondary-400">{run.var95}%</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-foreground-500">Sharpe</p>
                    <p className="text-xs font-bold text-foreground-200">{run.sharpe}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Recommendations */}
        <div className="bg-background-100 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">AI Risk Recommendations</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { icon: 'ri-shield-check-line', title: 'Reduce Leverage', desc: 'Lower BTC position leverage from 5x to 3x to reduce liquidation risk by 60%. Current liq price of $82,150 is only 14.8% away.', action: 'Adjust Positions', color: 'text-accent-400 bg-accent-500/10' },
              { icon: 'ri-pie-chart-line', title: 'Add Stablecoin Allocation', desc: 'Convert 15% of ETH position to USDC yield farming. Reduces portfolio volatility by ~22% while maintaining 8-12% APY.', action: 'View Options', color: 'text-primary-400 bg-primary-500/10' },
              { icon: 'ri-timer-line', title: 'Set Trailing Stop on SOL', desc: 'Current SOL position has no stop-loss. A 15% trailing stop would protect $1,200 in unrealized gains.', action: 'Set Stop Loss', color: 'text-secondary-400 bg-secondary-500/10' },
              { icon: 'ri-bar-chart-line', title: 'Diversify Exchanges', desc: '80% of your portfolio is on Binance. Consider moving 30% to Bybit to reduce exchange concentration risk.', action: 'View Analysis', color: 'text-foreground-300 bg-background-200/60' },
            ].map((r) => (
              <div key={r.title} className="flex items-start gap-3 p-4 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${r.color.split(' ')[1]}`}>
                  <i className={`${r.icon} ${r.color.split(' ')[0]}`} />
                </div>
                <div className="flex-1">
                  <h4 className="text-xs font-semibold text-foreground-100 mb-1">{r.title}</h4>
                  <p className="text-[11px] text-foreground-500 leading-relaxed mb-2">{r.desc}</p>
                  <button className="text-xs text-primary-400 hover:text-primary-300 transition-colors cursor-pointer">{r.action} →</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Monte Carlo Modal */}
        {showMC && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Run Monte Carlo Simulation</h3>
                <button onClick={() => setShowMC(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Number of Simulations</label>
                  <select value={mcSimulations} onChange={(e) => setMcSimulations(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                    <option value="1000">1,000 — Quick estimate</option>
                    <option value="5000">5,000 — Standard</option>
                    <option value="10000">10,000 — Recommended</option>
                    <option value="50000">50,000 — High precision</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Time Horizon</label>
                  <select value={mcHorizon} onChange={(e) => setMcHorizon(e.target.value)} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                    <option value="7d">7 Days</option>
                    <option value="30d">30 Days</option>
                    <option value="90d">90 Days</option>
                    <option value="1y">1 Year</option>
                  </select>
                </div>
                {mcRunning && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-primary-500/10 text-primary-400 text-xs animate-pulse">
                    <i className="ri-loader-4-line animate-spin text-lg" />
                    Running {mcSimulations} simulations... This may take a few seconds.
                  </div>
                )}
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowMC(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={runMonteCarlo} disabled={mcRunning} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap">
                  {mcRunning ? 'Running...' : 'Run Simulation'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}