import { Link } from 'react-router-dom';
import { useState } from 'react';
import { headerData } from './dashboardData';
import ExportModal from './ExportModal';
import { useTradingMode } from '@/hooks/useTradingMode';

export default function HeaderSection() {
  const [greetHover, setGreetHover] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const { mode, modeLabel, modeColor, modeIcon, tradingType, paperConfig, demoConfig } = useTradingMode();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  // Mode-specific data
  const getBalanceDisplay = () => {
    if (mode === 'paper') {
      const bal = tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
      return `$${bal.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
    }
    if (mode === 'demo') {
      const bal = tradingType === 'spot' ? demoConfig.currentBalance.spot : demoConfig.currentBalance.futures;
      return `$${bal.toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
    }
    return headerData.portfolioValue;
  };

  const getModeTag = () => {
    const colors = { paper: '#FFC107', demo: '#6366F1', live: '#00E676' };
    const labels = { paper: 'PAPER', demo: 'DEMO', live: 'LIVE' };
    return { color: colors[mode], label: labels[mode] };
  };

  const modeTag = getModeTag();

  return (
    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
      <div
        className="flex items-center gap-4 min-w-0"
        onMouseEnter={() => setGreetHover(true)}
        onMouseLeave={() => setGreetHover(false)}
      >
        <div className="relative">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500/20 to-accent-500/10 flex items-center justify-center flex-shrink-0 transition-all duration-300"
            style={{ transform: greetHover ? 'scale(1.05)' : 'scale(1)' }}>
            <span className="text-sm font-bold text-primary-400 tracking-tight">{headerData.avatarInitials}</span>
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 flex-shrink-0"
            style={{ backgroundColor: modeTag.color, borderColor: 'oklch(var(--background-50))' }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-semibold text-foreground-500 uppercase tracking-[0.14em] bg-background-200/40 px-2.5 py-0.5 rounded-md">
              Dashboard
            </span>
            <span className="text-foreground-600 text-[10px] select-none">&middot;</span>
            <span className="text-[11px] text-foreground-500 font-medium">{today}</span>
            <span
              className="flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md text-[10px] font-semibold"
              style={{ backgroundColor: `${modeTag.color}15`, color: modeTag.color }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-pulse-soft" style={{ backgroundColor: modeTag.color }} />
              {modeTag.label}
            </span>
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-background-200/30 text-[10px] font-semibold text-foreground-400 uppercase">
              {tradingType}
            </span>
          </div>
          <h1 className="text-[1.75rem] font-bold text-foreground-50 tracking-tight leading-tight">
            {greeting}, <span className="gradient-text-primary">{headerData.userName}</span>
          </h1>
          <p className="text-[12px] text-foreground-500 mt-1">
            {headerData.plan} &middot; {mode === 'paper' ? `${tradingType === 'spot' ? 'Spot' : 'Futures'} Paper · Balance: ` : mode === 'demo' ? `${tradingType === 'spot' ? 'Spot' : 'Futures'} Demo · Balance: ` : 'Portfolio: '}{getBalanceDisplay()}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-shrink-0 flex-wrap">
        <button
          onClick={() => setExportOpen(true)}
          className="group flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-foreground-400 bg-background-100 rounded-xl hover:bg-background-200 hover:text-foreground-200 transition-all duration-200 cursor-pointer whitespace-nowrap"
        >
          <i className="ri-download-line text-sm transition-transform duration-200 group-hover:-translate-y-px" />
          Export Report
        </button>
        <Link
          to="/app/ai/backtesting"
          className="group flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-foreground-200 bg-background-100 rounded-xl hover:bg-secondary-500/10 hover:text-secondary-300 transition-all duration-200 cursor-pointer whitespace-nowrap"
        >
          <i className="ri-flask-line text-sm transition-transform duration-200 group-hover:-translate-y-px" />
          Backtest
        </Link>
        {mode === 'paper' ? (
          <Link
            to="/app/ai/visual-builder"
            className="group flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl transition-all duration-300 cursor-pointer whitespace-nowrap relative overflow-hidden"
            style={{ backgroundColor: '#FFC107', color: '#0A0A0B' }}
          >
            <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <i className="ri-test-tube-line text-sm relative z-10" />
            <span className="relative z-10">Paper Trade</span>
          </Link>
        ) : mode === 'demo' ? (
          <Link
            to="/app/trading/bots"
            className="group flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl transition-all duration-300 cursor-pointer whitespace-nowrap relative overflow-hidden"
            style={{ backgroundColor: '#6366F1', color: '#FFFFFF' }}
          >
            <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <i className="ri-computer-line text-sm relative z-10" />
            <span className="relative z-10">Demo Deploy</span>
          </Link>
        ) : (
          <Link
            to="/app/trading/bots"
            className="group flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-background-950 bg-gradient-to-r from-primary-500 to-primary-400 rounded-xl hover:from-primary-400 hover:to-primary-300 transition-all duration-300 cursor-pointer whitespace-nowrap relative overflow-hidden"
          >
            <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <i className="ri-rocket-2-line text-sm relative z-10" />
            <span className="relative z-10">Deploy Bot</span>
          </Link>
        )}
      </div>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}