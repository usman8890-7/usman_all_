import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const topTraders = [
  { id: 1, name: 'AlphaWolf', roi: '+284.2%', monthly: '+42.8%', followers: '12.4K', winRate: '72%', sharpe: '2.84', maxDD: '-8.4%', minCopy: '$500', copying: false },
  { id: 2, name: 'CryptoSage', roi: '+241.8%', monthly: '+38.2%', followers: '9.8K', winRate: '68%', sharpe: '2.41', maxDD: '-6.2%', minCopy: '$250', copying: true },
  { id: 3, name: 'TradeMaster', roi: '+198.4%', monthly: '+31.4%', followers: '7.2K', winRate: '71%', sharpe: '2.14', maxDD: '-5.8%', minCopy: '$1000', copying: false },
  { id: 4, name: 'BullRunner', roi: '+167.2%', monthly: '+28.6%', followers: '5.4K', winRate: '64%', sharpe: '1.88', maxDD: '-9.1%', minCopy: '$250', copying: false },
];

const myCopying = [
  { name: 'CryptoSage', allocated: '$1,200', profit: '+$184.20', profitPct: '+15.4%', since: '12 days', trades: 8, positive: true },
];

export default function CopyTradingPage() {
  const [traders, setTraders] = useState(topTraders);

  const toggle = (id: number) => {
    setTraders((prev) => prev.map((t) => t.id === id ? { ...t, copying: !t.copying } : t));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Copy Trading</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Automatically copy top traders' positions</p>
        </div>

        {/* Currently Copying */}
        {myCopying.length > 0 && (
          <div className="glass-card p-5 border border-accent-500/20">
            <h3 className="text-xs font-semibold text-accent-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />Currently Copying
            </h3>
            <div className="space-y-3">
              {myCopying.map((t) => (
                <div key={t.name} className="flex items-center gap-4 p-3 bg-background-200/30 rounded-xl">
                  <div className="w-9 h-9 rounded-xl bg-accent-500/15 flex items-center justify-center">
                    <span className="text-sm font-bold text-accent-400">{t.name[0]}</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground-100">{t.name}</p>
                    <p className="text-xs text-foreground-500">Allocated: {t.allocated} · {t.trades} trades</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-accent-400">{t.profit}</p>
                    <p className="text-xs text-accent-500">{t.profitPct}</p>
                  </div>
                  <button className="px-3 py-1.5 rounded-lg bg-danger-500/10 text-danger-400 text-xs hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap">Stop</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Top Traders to Copy */}
        <div className="space-y-4">
          {traders.map((t) => (
            <div key={t.id} className="glass-card p-5">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-primary-500/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-lg font-bold text-primary-400">{t.name[0]}</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-foreground-100">{t.name}</h3>
                  <p className="text-xs text-foreground-500">{t.followers} followers · Min ${t.minCopy.replace('$', '')}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-accent-400">{t.roi}</p>
                  <p className="text-xs text-foreground-500">All-time ROI</p>
                </div>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
                {[
                  { label: 'Monthly', value: t.monthly, color: 'text-accent-400' },
                  { label: 'Win Rate', value: t.winRate, color: 'text-foreground-100' },
                  { label: 'Sharpe', value: t.sharpe, color: 'text-foreground-100' },
                  { label: 'Max DD', value: t.maxDD, color: 'text-danger-400' },
                  { label: 'Followers', value: t.followers, color: 'text-foreground-100' },
                  { label: 'Min Copy', value: t.minCopy, color: 'text-foreground-100' },
                ].map((m) => (
                  <div key={m.label} className="bg-background-200/40 rounded-xl p-2 text-center">
                    <p className={`text-xs font-bold ${m.color}`}>{m.value}</p>
                    <p className="text-[10px] text-foreground-500 mt-0.5">{m.label}</p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(t.id)} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${t.copying ? 'bg-danger-500/10 text-danger-400 hover:bg-danger-500/20' : 'bg-primary-500 text-white hover:bg-primary-600'}`}>
                  {t.copying ? 'Stop Copying' : 'Start Copying'}
                </button>
                <button className="px-4 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}