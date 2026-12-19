import { Link } from 'react-router-dom';
import { useState } from 'react';
import ExportModal from './ExportModal';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useUserPlan } from '@/hooks/useUserPlan';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

const PLAN_LABELS: Record<string, string> = {
  free: 'Free Plan',
  trial: 'Trial Plan',
  basic: 'Basic Plan',
  starter: 'Starter Plan',
  plus: 'Plus Plan',
  pro: 'Pro Plan',
  business: 'Business Plan',
  elite: 'Elite Plan',
  enterprise: 'Enterprise Plan',
};

export default function HeaderSection() {
  const [greetHover, setGreetHover] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { displayName, userInitials, currentPlan } = useUserPlan();
  const { connections, getActiveGatewayBalances } = useExchangeConnections();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const today = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const planText = PLAN_LABELS[currentPlan] || 'Free Plan';

  // Mode-specific data backed by real exchange REST API
  const getBalanceDisplay = () => {
    if (mode === 'paper') {
      const bal = tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
      return `$${bal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    const totalLiveUsd = getActiveGatewayBalances().totalUsd || 0;
    return `$${totalLiveUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getModeTag = () => {
    const colors = { paper: '#F59E0B', live: '#10B981' };
    const labels = { paper: 'PAPER', live: 'LIVE' };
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
            <span className="text-sm font-bold text-primary-400 tracking-tight">{userInitials}</span>
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-background-100 bg-accent-400 flex-shrink-0" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-semibold text-foreground-500 uppercase tracking-[0.14em] bg-background-200/40 px-2.5 py-0.5 rounded-md">
              Dashboard
            </span>
            <span className="text-foreground-600 text-[10px] select-none">&middot;</span>
            <span className="text-[11px] text-foreground-500 font-medium">{today}</span>
            {mode === 'live' ? (
              <span className="flex items-center gap-1.5 ml-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent-500/10 border border-accent-500/20 text-accent-400">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" />
                LIVE
              </span>
            ) : (
              <span className="flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md text-[10px] font-bold text-foreground-300">
                PAPER
              </span>
            )}
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-background-200/30 text-[10px] font-semibold text-foreground-400 uppercase">
              {tradingType}
            </span>
          </div>
          <h1 className="text-[1.75rem] font-bold text-foreground-50 tracking-tight leading-tight">
            {greeting}, <span className="gradient-text-primary">{displayName}</span>
          </h1>
          <p className="text-[12px] text-foreground-500 mt-1">
            {planText} &middot; {mode === 'paper' ? `${tradingType === 'spot' ? 'Spot' : 'Futures'} Paper · Balance: ` : 'Portfolio: '}{getBalanceDisplay()}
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
          className="group flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-foreground-300 bg-background-100 rounded-xl hover:bg-background-200 hover:text-foreground-50 transition-all duration-200 cursor-pointer whitespace-nowrap border border-background-200/50"
        >
          <i className="ri-flask-line text-sm transition-transform duration-200 group-hover:-translate-y-px" />
          Backtest
        </Link>
        <Link
          to="/app/trading/bots"
          className="group flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-primary-500 hover:bg-primary-600 rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap shadow-md shadow-primary-500/20 hover:shadow-lg hover:shadow-primary-500/30 active:scale-95 relative overflow-hidden"
        >
          <i className="ri-robot-2-line text-sm relative z-10" />
          <span className="relative z-10">Deploy Bot</span>
        </Link>
      </div>

      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}