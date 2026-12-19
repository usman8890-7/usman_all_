import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  OctagonX,
  Pause,
  Play,
  Rocket,
  ShieldCheck,
  Square,
  TrendingUp,
} from 'lucide-react';
import { ExchangeLogo } from '@/components/common/ExchangeLogo';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

const KNOWN_EXCHANGES = ['binance', 'bybit', 'okx', 'kucoin', 'gateio', 'gate', 'bitget', 'mexc', 'coinbase', 'kraken'];

function extractExchangeId(title: string): string | null {
  const lower = title.toLowerCase();
  for (const ex of KNOWN_EXCHANGES) {
    if (lower.includes(ex)) return ex === 'gate' ? 'gateio' : ex;
  }
  return null;
}

function renderActivityBadge(title: string): { iconBg: string; content: React.ReactNode } {
  const lower = title.toLowerCase();

  if (lower.includes('vault')) {
    return {
      iconBg: 'bg-sky-500/12',
      content: <ShieldCheck className="w-4 h-4 text-sky-500" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('gateway') || lower.includes('connected')) {
    const exId = extractExchangeId(title);
    if (exId) {
      return {
        iconBg: 'bg-amber-500/10',
        content: <ExchangeLogo exchange={exId} className="w-4 h-4" />,
      };
    }
    return {
      iconBg: 'bg-cyan-500/12',
      content: <ShieldCheck className="w-4 h-4 text-cyan-500" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('running') || lower.includes('resumed')) {
    return {
      iconBg: 'bg-emerald-500/12',
      content: <Play className="w-4 h-4 text-emerald-500 fill-emerald-500/20" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('paused')) {
    return {
      iconBg: 'bg-amber-500/12',
      content: <Pause className="w-4 h-4 text-amber-500" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('stopped')) {
    return {
      iconBg: 'bg-rose-500/12',
      content: <Square className="w-3.5 h-3.5 text-rose-500 fill-rose-500/20" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('deployed') || lower.includes('launched')) {
    return {
      iconBg: 'bg-indigo-500/12',
      content: <Rocket className="w-4 h-4 text-indigo-500" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('deleted') || lower.includes('closed') || lower.includes('sl')) {
    return {
      iconBg: 'bg-rose-500/12',
      content: <OctagonX className="w-4 h-4 text-rose-500" strokeWidth={2.2} />,
    };
  }
  if (lower.includes('filled') || lower.includes('executed') || lower.includes('tp') || lower.includes('win')) {
    return {
      iconBg: 'bg-teal-500/12',
      content: <TrendingUp className="w-4 h-4 text-teal-500" strokeWidth={2.2} />,
    };
  }
  return {
    iconBg: 'bg-primary-500/12',
    content: <Activity className="w-4 h-4 text-primary-500" strokeWidth={2.2} />,
  };
}

export default function ActivityFeed() {
  const navigate = useNavigate();
  const { mode } = useTradingMode();
  const { activities } = useTradingEngine(mode);
  const { connections, getLiveBalancesForExchange } = useExchangeConnections();

  const activeConns = connections.filter((c) => c.is_active);
  const connectionEvents = activeConns.map((c) => {
    const exBal = getLiveBalancesForExchange(c.exchange);
    return {
      id: `conn_${c.id}`,
      title: `${c.exchange.toUpperCase()} Gateway Connected`,
      detail: `Verified Spot Equity: $${exBal.totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${exBal.isDemo ? 'Demo' : 'Live'})`,
      time: 'Active',
      icon: 'ri-link-m',
      iconBg: 'bg-amber-500/10',
      iconColor: 'text-amber-500',
    };
  });

  const combinedActivities = [...connectionEvents, ...activities].slice(0, 8);

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm flex flex-col h-full">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <h3 className="text-base font-bold text-foreground-100 tracking-tight">Recent Activity</h3>
        <button
          onClick={() => navigate('/app/trading/orders')}
          className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer flex items-center gap-1"
        >
          View Orders <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>

      <div className="flex-1 min-h-0 max-h-[410px] space-y-1.5 overflow-y-auto custom-scrollbar pr-1">
        {combinedActivities.map((activity) => {
          const badge = renderActivityBadge(activity.title);
          return (
            <div
              key={activity.id}
              className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-background-200/40 transition-all duration-150 cursor-default"
            >
              <div className={`w-8 h-8 rounded-xl ${badge.iconBg} flex items-center justify-center shrink-0 mt-0.5`}>
                {badge.content}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground-100 leading-snug">{activity.title}</p>
                <p className="text-[11px] text-foreground-400 mt-0.5 leading-relaxed font-medium">{activity.detail}</p>
                <p className="text-[10px] text-foreground-500 mt-1 font-semibold">{activity.time}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
