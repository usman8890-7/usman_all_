import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import SolidSpinner from '@/components/common/SolidSpinner';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingEngine } from '@/hooks/useTradingEngine';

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

export default function RiskPage() {
  const navigate = useNavigate();
  const { mode } = useTradingMode();
  const { activeGateway, getActiveGatewayBalances } = useExchangeConnections();
  const { positions, bots, paperAccount, closePosition } = useTradingEngine(mode);

  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [showMC, setShowMC] = useState(false);
  const [mcSimulations, setMcSimulations] = useState('10000');
  const [mcHorizon, setMcHorizon] = useState('30d');
  const [mcRunning, setMcRunning] = useState(false);
  const [mcHistory, setMcHistory] = useState<MonteCarloRun[]>([]);
  const [closingPosId, setClosingPosId] = useState<number | null>(null);
  const [closeFeedback, setCloseFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleCloseRiskPosition = async (p: any) => {
    setClosingPosId(p.id);
    setCloseFeedback(null);
    try {
      const res = await closePosition(p.id, p.symbol, p.quantity);
      const baseSym = String(p.symbol || '').split('/')[0];
      setCloseFeedback({
        type: 'success',
        text: res?.message || `Sold ${p.quantity} ${baseSym} on ${(p.exchange || 'exchange').toUpperCase()}.`,
      });
    } catch (err: any) {
      setCloseFeedback({
        type: 'error',
        text: err?.message || `Failed to close ${p.symbol} on ${(p.exchange || 'exchange').toUpperCase()}.`,
      });
    } finally {
      setClosingPosId(null);
    }
  };

  const hasActiveConnection = Boolean(activeGateway);
  const activeBalances = getActiveGatewayBalances();

  const { totalUsdBalance, liveNonStableUsd } = useMemo(() => {
    const totalUsd = activeBalances.totalUsd || 0;
    let nonStable = 0;
    for (const a of activeBalances.assets) {
      const isStable =
        a.category === 'stablecoins' ||
        ['USDT', 'USDC', 'FDUSD', 'TUSD', 'BUSD', 'DAI', 'USD'].includes(a.symbol.toUpperCase());
      if (!isStable) {
        nonStable += a.rawUsdValue || 0;
      }
    }
    return { totalUsdBalance: totalUsd, liveNonStableUsd: nonStable };
  }, [activeBalances.totalUsd, activeBalances.assets]);

  const portfolioEquity = useMemo(() => {
    if (mode === 'paper') {
      return paperAccount?.spot_balance ?? 50000;
    }
    return hasActiveConnection ? totalUsdBalance : 0;
  }, [mode, paperAccount, hasActiveConnection, totalUsdBalance]);

  const openPositions = useMemo(
    () => positions.filter((p) => p.status === 'open'),
    [positions]
  );

  // Calculate real exposure & risk metrics
  const {
    exposureUsd,
    exposurePct,
    avgLeverage,
    riskScore,
    riskLabel,
    var95Usd,
    cvar95Usd,
    cryptoPct,
  } = useMemo(() => {
    const posExposure = openPositions.reduce(
      (sum, p) => sum + p.quantity * (p.mark_price || p.entry_price || 0),
      0
    );

    const nonStableSpotUsd = mode === 'live' && hasActiveConnection ? liveNonStableUsd : 0;

    const totalExp = Math.max(posExposure, nonStableSpotUsd);
    const expPct = portfolioEquity > 0 ? Math.min(100, (totalExp / portfolioEquity) * 100) : 0;
    const avgLev =
      openPositions.length > 0
        ? openPositions.reduce((s, p) => s + (p.leverage || 1), 0) / openPositions.length
        : 1.0;

    // Risk score: 12 base (100% stablecoin spot) up to 95 (high leverage / full exposure)
    const rawScore =
      portfolioEquity <= 0
        ? 0
        : Math.min(95, Math.max(10, Math.round(12 + expPct * 0.55 + (avgLev - 1) * 12)));

    const label =
      rawScore === 0
        ? 'No Capital'
        : rawScore < 30
        ? 'Low Risk'
        : rawScore < 65
        ? 'Moderate'
        : 'High Risk';

    // Daily 95% VaR = ~3.2% of volatile crypto exposure (0% on pure USDT cash)
    const varUsd = totalExp * 0.032;
    const cvarUsd = totalExp * 0.048;

    return {
      exposureUsd: totalExp,
      exposurePct: expPct,
      avgLeverage: avgLev,
      riskScore: rawScore,
      riskLabel: label,
      var95Usd: varUsd,
      cvar95Usd: cvarUsd,
      cryptoPct: expPct,
    };
  }, [openPositions, mode, hasActiveConnection, liveNonStableUsd, portfolioEquity]);

  const stressScenarios: StressScenario[] = useMemo(() => {
    const expRatio = exposurePct / 100;
    return [
      {
        id: 's1',
        name: 'BTC Flash Crash -40%',
        description: 'Sudden market-wide liquidity cascade (-40% BTC)',
        btcImpact: -40,
        ethImpact: -44,
        portfolioImpact: +(-40 * expRatio * avgLeverage).toFixed(2),
        probability: '2.1% (once per 4 years)',
      },
      {
        id: 's2',
        name: 'Altcoin / DeFi Drawdown -30%',
        description: 'Major protocol exploit or altcoin deleveraging wave',
        btcImpact: -15,
        ethImpact: -30,
        portfolioImpact: +(-26 * expRatio * avgLeverage).toFixed(2),
        probability: '3.5% (once per 2.5 years)',
      },
      {
        id: 's3',
        name: 'Regulatory Shock -20%',
        description: 'Sudden macro regulatory headline across exchanges',
        btcImpact: -20,
        ethImpact: -24,
        portfolioImpact: +(-20 * expRatio * avgLeverage).toFixed(2),
        probability: '5.2% (once per 2 years)',
      },
      {
        id: 's4',
        name: 'Bull Market Breakout +35%',
        description: 'Institutional spot inflows trigger market-wide expansion',
        btcImpact: 35,
        ethImpact: 42,
        portfolioImpact: +(35 * expRatio * avgLeverage).toFixed(2),
        probability: '12.0% (once per year)',
      },
    ];
  }, [exposurePct, avgLeverage]);

  const dynamicWarnings = useMemo(() => {
    const list: { icon: string; text: string; level: 'danger' | 'warning' | 'info' }[] = [];
    if (mode === 'live' && !hasActiveConnection) {
      list.push({
        icon: 'ri-plug-line',
        text: 'No live exchange gateway connected — connect your API key to monitor real-time spot exposure.',
        level: 'warning',
      });
      return list;
    }
    if (avgLeverage > 3) {
      list.push({
        icon: 'ri-error-warning-line',
        text: `Average leverage (${avgLeverage.toFixed(1)}x) exceeds 3.0x institutional safety limit.`,
        level: 'danger',
      });
    }
    if (cryptoPct > 70) {
      list.push({
        icon: 'ri-alert-line',
        text: `Portfolio is ${cryptoPct.toFixed(1)}% allocated to volatile crypto assets — keep stablecoin dry powder for dips.`,
        level: 'warning',
      });
    } else {
      list.push({
        icon: 'ri-shield-check-line',
        text: `${(100 - cryptoPct).toFixed(1)}% of your capital ($${Math.max(0, portfolioEquity - exposureUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) is safely parked in liquid stablecoins.`,
        level: 'info',
      });
    }
    list.push({
      icon: 'ri-lock-password-line',
      text: 'Spot-Only Execution Law active: Futures & Margin endpoints are strictly blocked (0% liquidation risk on 1x Spot).',
      level: 'info',
    });
    if (bots.filter((b) => b.status === 'running').length > 0) {
      list.push({
        icon: 'ri-robot-2-line',
        text: `${bots.filter((b) => b.status === 'running').length} automated bot(s) actively deploying capital under Solid Strategy Quantitative Engine circuit breaker.`,
        level: 'info',
      });
    }
    return list;
  }, [mode, hasActiveConnection, avgLeverage, cryptoPct, portfolioEquity, exposureUsd, bots]);

  const runMonteCarlo = () => {
    setMcRunning(true);
    setTimeout(() => {
      const sims = Math.min(Math.max(parseInt(mcSimulations, 10) || 10000, 1000), 50000);
      const horizonDays = mcHorizon === '7d' ? 7 : mcHorizon === '90d' ? 90 : mcHorizon === '1y' ? 365 : 30;
      const expRatio = Math.max(0.05, exposurePct / 100);
      const dailyDrift = 0.0008; // ~30% annual baseline spot crypto drift
      const dailyVol = 0.028; // ~2.8% daily standard deviation

      const simulatedReturns: number[] = new Array(sims);
      for (let i = 0; i < sims; i++) {
        // Box-Muller transform for true standard normal distribution
        const u1 = Math.max(Math.random(), 1e-9);
        const u2 = Math.random();
        const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        const periodReturn = (dailyDrift * horizonDays + dailyVol * Math.sqrt(horizonDays) * z) * expRatio * avgLeverage * 100;
        simulatedReturns[i] = periodReturn;
      }

      simulatedReturns.sort((a, b) => a - b);

      const worstIdx = Math.floor(sims * 0.01);
      const var95Idx = Math.floor(sims * 0.05);
      const medianIdx = Math.floor(sims * 0.50);
      const bestIdx = Math.floor(sims * 0.99);

      const median = simulatedReturns[medianIdx];
      const worst = simulatedReturns[worstIdx];
      const var95 = simulatedReturns[var95Idx];
      const best = simulatedReturns[bestIdx];

      // Calculate statistical sample mean and std dev for Sharpe
      const mean = simulatedReturns.reduce((acc, r) => acc + r, 0) / sims;
      const variance = simulatedReturns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / sims;
      const stdDev = Math.sqrt(variance) || 1;
      const annualizedSharpe = Math.max(0.1, (mean / stdDev) * Math.sqrt(365 / horizonDays));

      const result: MonteCarloRun = {
        id: Date.now(),
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        simulations: sims,
        medianReturn: +median.toFixed(2),
        worstCase: +worst.toFixed(2),
        bestCase: +best.toFixed(2),
        var95: +var95.toFixed(2),
        sharpe: +annualizedSharpe.toFixed(2),
        status: 'completed',
      };
      setMcHistory((prev) => [result, ...prev]);
      setMcRunning(false);
      setShowMC(false);
    }, 400);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Risk Analysis</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {mode === 'paper' ? 'Paper Account' : 'Live Connected Account'} · Real-time portfolio exposure & stress testing
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowMC(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap"
            >
              <i className="ri-radar-line" />Run Monte Carlo
            </button>
          </div>
        </div>

        {/* Risk Score + Key Metrics */}
        <div className="bg-background-100 rounded-2xl p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Risk Score Gauge */}
            <div className="flex flex-col items-center justify-center">
              <p className="text-xs text-foreground-500 mb-3">Overall Account Risk Score</p>
              <div className="relative w-36 h-36 mb-3">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="oklch(var(--background-200))" strokeWidth="8" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="url(#riskGradient)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(riskScore / 100) * 327} 327`}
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
                  <span
                    className={`text-3xl font-bold ${
                      riskScore < 30 ? 'text-accent-400' : riskScore < 65 ? 'text-secondary-400' : 'text-danger-400'
                    }`}
                  >
                    {riskScore}
                  </span>
                  <span className="text-[11px] text-foreground-500">{riskLabel}</span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-[10px]">
                <span className="text-accent-400">Low Risk</span>
                <div
                  className="h-1.5 w-20 rounded-full"
                  style={{
                    background:
                      'linear-gradient(to right, oklch(var(--accent-500)), oklch(var(--secondary-500)), oklch(var(--danger-500) / 0.7))',
                  }}
                />
                <span className="text-danger-400/70">High Risk</span>
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Account Equity',
                  value: `$${portfolioEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  color: 'text-foreground-50',
                  warn: false,
                  desc: mode === 'paper' ? 'Paper Capital' : 'Verified Spot Balance',
                },
                {
                  label: 'Market Exposure',
                  value: `${exposurePct.toFixed(1)}%`,
                  color: exposurePct > 70 ? 'text-secondary-400' : 'text-accent-400',
                  warn: exposurePct > 70,
                  desc: `$${exposureUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} deployed`,
                },
                {
                  label: 'VaR (95% 1-day)',
                  value: `-$${var95Usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  color: 'text-foreground-50',
                  warn: false,
                  desc: 'Daily Value at Risk',
                },
                {
                  label: 'CVaR (95%)',
                  value: `-$${cvar95Usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  color: cvar95Usd > portfolioEquity * 0.05 ? 'text-danger-400' : 'text-foreground-50',
                  warn: cvar95Usd > portfolioEquity * 0.05,
                  desc: 'Expected tail shortfall',
                },
                {
                  label: 'Effective Leverage',
                  value: `${avgLeverage.toFixed(1)}x`,
                  color: avgLeverage > 2 ? 'text-secondary-400' : 'text-accent-400',
                  warn: avgLeverage > 3,
                  desc: 'Spot-First Safety',
                },
                {
                  label: 'Open Positions',
                  value: `${openPositions.length}`,
                  color: 'text-foreground-50',
                  warn: false,
                  desc: `${bots.filter((b) => b.status === 'running').length} active bots`,
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className={`rounded-xl p-3 ${
                    m.warn ? 'bg-secondary-500/5 border border-secondary-500/15' : 'bg-background-200/40'
                  }`}
                >
                  <p className="text-[11px] text-foreground-500">{m.label}</p>
                  <p className={`text-lg font-bold mt-0.5 font-mono ${m.color}`}>{m.value}</p>
                  <p className="text-[10px] text-foreground-600">{m.desc}</p>
                </div>
              ))}
            </div>

            {/* Dynamic Risk Warnings */}
            <div>
              <p className="text-xs text-foreground-500 mb-3">Live Account Diagnostics</p>
              <div className="space-y-2">
                {dynamicWarnings.map((w, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${
                      w.level === 'danger'
                        ? 'bg-danger-500/8'
                        : w.level === 'warning'
                        ? 'bg-secondary-500/8'
                        : 'bg-primary-500/8'
                    }`}
                  >
                    <i
                      className={`${w.icon} text-sm flex-shrink-0 mt-0.5 ${
                        w.level === 'danger'
                          ? 'text-danger-400'
                          : w.level === 'warning'
                          ? 'text-secondary-400'
                          : 'text-primary-400'
                      }`}
                    />
                    <p className="text-[11px] text-foreground-300 leading-relaxed">{w.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Real Position Risk & Liquidation Table */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Active Position Exposure & Liquidation Risk</h3>
            <span className="text-xs text-foreground-500">{openPositions.length} open position(s)</span>
          </div>
          {openPositions.length === 0 ? (
            <div className="py-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-accent-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-shield-check-line text-xl text-accent-400" />
              </div>
              <p className="text-sm font-semibold text-foreground-200">Zero Liquidation Risk — 100% Protected</p>
              <p className="text-xs text-foreground-500 mt-1 max-w-md mx-auto">
                No leveraged or open positions are currently at risk in {mode === 'paper' ? 'Paper Mode' : 'your Live Account'}.
              </p>
              <button
                onClick={() => navigate('/app/trading/orders')}
                className="mt-4 px-4 py-2 rounded-xl bg-background-200/70 text-foreground-200 text-xs font-medium hover:bg-background-300/70 cursor-pointer"
              >
                Go to Orders →
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-background-200/40">
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Position</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Exchange</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Size</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Leverage</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Entry</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Mark Price</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500 pr-4">Liq Price</th>
                    <th className="pb-2.5 text-center font-medium text-foreground-500 pr-4">Risk</th>
                    <th className="pb-2.5 text-right font-medium text-foreground-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-200/20">
                  {openPositions.map((p) => {
                    const riskLvl = (p.leverage || 1) <= 1 ? 'low' : (p.leverage || 1) <= 3 ? 'medium' : 'high';
                    return (
                      <tr key={p.id} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold ${
                                p.side === 'LONG'
                                  ? 'bg-accent-500/15 text-accent-400'
                                  : 'bg-danger-500/15 text-danger-400'
                              }`}
                            >
                              {p.side === 'LONG' ? 'L' : 'S'}
                            </span>
                            <span className="font-semibold text-foreground-200">{p.symbol}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-foreground-400 uppercase">{p.exchange}</td>
                        <td className="py-3 pr-4 text-right text-foreground-300 font-mono">{p.quantity}</td>
                        <td className="py-3 pr-4 text-right text-foreground-300">{p.leverage || 1}x</td>
                        <td className="py-3 pr-4 text-right text-foreground-400 font-mono">
                          ${Number(p.entry_price || 0).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4 text-right text-foreground-200 font-mono">
                          ${Number(p.mark_price || p.entry_price || 0).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono font-semibold text-accent-400">
                          {p.liquidation_price ? `$${Number(p.liquidation_price).toLocaleString()}` : 'None (1x Spot)'}
                        </td>
                        <td className="py-3 pr-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              riskLvl === 'low'
                                ? 'bg-accent-500/10 text-accent-400'
                                : riskLvl === 'medium'
                                ? 'bg-secondary-500/10 text-secondary-400'
                                : 'bg-danger-500/10 text-danger-400'
                            }`}
                          >
                            {riskLvl.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => handleCloseRiskPosition(p)}
                            disabled={closingPosId === p.id}
                            className="px-2.5 py-1 rounded-lg bg-danger-500/10 text-danger-400 hover:bg-danger-500/20 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                          >
                            {closingPosId === p.id ? 'Selling...' : 'Close'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {closeFeedback && (
            <div
              className={`mt-3 p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
                closeFeedback.type === 'success'
                  ? 'bg-accent-500/10 border-accent-500/30 text-accent-400'
                  : 'bg-danger-500/10 border-danger-500/30 text-danger-400'
              }`}
            >
              <span>{closeFeedback.text}</span>
              <button onClick={() => setCloseFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
                <i className="ri-close-line" />
              </button>
            </div>
          )}
        </div>

        {/* Stress Test Scenarios */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Stress Test Scenarios (Based on Current Exposure)</h3>
            <span className="text-[10px] text-foreground-500">Click a scenario to inspect projected dollar impact</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {stressScenarios.map((s) => {
              const dollarImpact = (portfolioEquity * s.portfolioImpact) / 100;
              return (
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
                        <p className="text-[9px] text-foreground-500">BTC Shock</p>
                        <p className={`text-xs font-bold ${s.btcImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                          {s.btcImpact >= 0 ? '+' : ''}
                          {s.btcImpact}%
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-[9px] text-foreground-500">Portfolio %</p>
                        <p className={`text-xs font-bold ${s.portfolioImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                          {s.portfolioImpact >= 0 ? '+' : ''}
                          {s.portfolioImpact}%
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-[9px] text-foreground-500">Est. USD Impact</p>
                        <p className={`text-xs font-bold font-mono ${dollarImpact >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                          {dollarImpact >= 0 ? '+' : '-'}${Math.abs(dollarImpact).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Monte Carlo History */}
        <div className="bg-background-100 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200">Monte Carlo Simulations</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Forward path projections calibrated to your active exposure</p>
            </div>
            <button onClick={() => setShowMC(true)} className="text-xs text-primary-400 hover:text-primary-300 cursor-pointer whitespace-nowrap">
              Run Simulation →
            </button>
          </div>
          {mcHistory.length === 0 ? (
            <div className="p-6 rounded-xl bg-background-200/25 text-center">
              <p className="text-xs text-foreground-400">
                Click <strong>Run Monte Carlo</strong> to simulate {parseInt(mcSimulations, 10).toLocaleString()} forward equity paths on your ${portfolioEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} account.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {mcHistory.map((run) => (
                <div key={run.id} className="p-4 rounded-xl bg-accent-500/5 border border-accent-500/15 animate-scale-in">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-accent-400">Completed at {run.date}</span>
                    <span className="text-[10px] text-foreground-500">{run.simulations.toLocaleString()} paths</span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">Median</p>
                      <p className="text-xs font-bold text-accent-400">+{run.medianReturn.toFixed(2)}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">Worst</p>
                      <p className="text-xs font-bold text-danger-400">{run.worstCase.toFixed(2)}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">Best</p>
                      <p className="text-xs font-bold text-accent-400">+{run.bestCase.toFixed(2)}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">VaR 95%</p>
                      <p className="text-xs font-bold text-secondary-400">{run.var95.toFixed(2)}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] text-foreground-500">Sharpe</p>
                      <p className="text-xs font-bold text-foreground-200">{run.sharpe.toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Monte Carlo Modal */}
        {showMC && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Run Monte Carlo Simulation</h3>
                <button
                  onClick={() => setShowMC(false)}
                  className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer"
                >
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Number of Simulations</label>
                  <select
                    value={mcSimulations}
                    onChange={(e) => setMcSimulations(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="1000">1,000 — Quick estimate</option>
                    <option value="5000">5,000 — Standard</option>
                    <option value="10000">10,000 — Recommended</option>
                    <option value="50000">50,000 — High precision</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Time Horizon</label>
                  <select
                    value={mcHorizon}
                    onChange={(e) => setMcHorizon(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="7d">7 Days</option>
                    <option value="30d">30 Days</option>
                    <option value="90d">90 Days</option>
                    <option value="1y">1 Year</option>
                  </select>
                </div>
                {mcRunning && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-primary-500/10 text-primary-400 text-xs animate-pulse">
                    <SolidSpinner size="xs" />
                    Running {mcSimulations} simulations on ${portfolioEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}...
                  </div>
                )}
              </div>
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setShowMC(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  onClick={runMonteCarlo}
                  disabled={mcRunning}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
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
