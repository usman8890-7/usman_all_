import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const strategies = [
  { id: 's1', name: 'RSI + MACD Scalper', type: 'Scalping', pair: 'BTC/USDT', timeframe: '5M', status: 'live', winRate: 67, returns: '+24.8%', trades: 284, sharpe: '2.14', dd: '-4.2%', bots: 2, tags: ['RSI', 'MACD', 'Scalping'] },
  { id: 's2', name: 'EMA Swing System', type: 'Swing', pair: 'ETH/USDT', timeframe: '4H', status: 'live', winRate: 71, returns: '+18.2%', trades: 42, sharpe: '1.87', dd: '-3.1%', bots: 1, tags: ['EMA', 'Trend', 'Swing'] },
  { id: 's3', name: 'Bollinger Breakout', type: 'Breakout', pair: 'SOL/USDT', timeframe: '15M', status: 'paused', winRate: 58, returns: '+9.4%', trades: 118, sharpe: '1.22', dd: '-7.8%', bots: 0, tags: ['Bollinger', 'Volume'] },
  { id: 's4', name: 'Grid Master', type: 'Grid', pair: 'BNB/USDT', timeframe: '1H', status: 'live', winRate: 52, returns: '+7.1%', trades: 412, sharpe: '1.38', dd: '-6.2%', bots: 1, tags: ['Grid', 'Neutral'] },
  { id: 's5', name: 'AI Momentum Pro', type: 'AI Generated', pair: 'BTC/USDT', timeframe: '1H', status: 'testing', winRate: 73, returns: '+31.2%', trades: 96, sharpe: '2.68', dd: '-5.4%', bots: 0, tags: ['AI', 'Momentum', 'RSI'] },
  { id: 's6', name: 'XRP Breakout', type: 'Breakout', pair: 'XRP/USDT', timeframe: '4H', status: 'archived', winRate: 64, returns: '+12.3%', trades: 31, sharpe: '1.64', dd: '-5.4%', bots: 0, tags: ['S/R', 'Breakout'] },
];

const statusStyle: Record<string, string> = {
  live: 'text-accent-400 bg-accent-500/10',
  paused: 'text-secondary-400 bg-secondary-500/10',
  testing: 'text-primary-400 bg-primary-500/10',
  archived: 'text-foreground-500 bg-background-300',
};

export default function StrategiesPage() {
  const [view, setView] = useState<'grid' | 'list'>('grid');

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Strategies</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{strategies.length} strategies · {strategies.filter(s => s.status === 'live').length} live</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-background-200/60 rounded-xl p-1">
              <button onClick={() => setView('grid')} className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all ${view === 'grid' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}><i className="ri-grid-line text-sm" /></button>
              <button onClick={() => setView('list')} className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all ${view === 'list' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}><i className="ri-list-unordered text-sm" /></button>
            </div>
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-add-line" />New Strategy
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Strategies', value: strategies.length.toString(), icon: 'ri-puzzle-line' },
            { label: 'Live', value: strategies.filter(s => s.status === 'live').length.toString(), icon: 'ri-play-circle-line' },
            { label: 'Best Return', value: '+31.2%', icon: 'ri-trophy-line' },
            { label: 'Avg Win Rate', value: '64.2%', icon: 'ri-percent-line' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                <i className={`${s.icon} text-primary-400`} />
              </div>
              <div>
                <p className="text-[11px] text-foreground-500">{s.label}</p>
                <p className="text-lg font-bold text-foreground-50 mt-0.5">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className={view === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'space-y-3'}>
          {strategies.map((s) => (
            <div key={s.id} className={`glass-card hover:bg-background-200/40 transition-all cursor-pointer ${view === 'list' ? 'p-4 flex items-center gap-5' : 'p-5'}`}>
              {view === 'grid' ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-accent-500/15 flex items-center justify-center">
                        <i className="ri-magic-line text-accent-400 text-lg" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground-100">{s.name}</h3>
                        <p className="text-xs text-foreground-500">{s.pair} · {s.timeframe}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusStyle[s.status]}`}>{s.status}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="bg-background-200/40 rounded-xl p-2 text-center">
                      <p className="text-sm font-bold text-accent-400">{s.returns}</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">Return</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2 text-center">
                      <p className="text-sm font-bold text-foreground-100">{s.winRate}%</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">Win Rate</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2 text-center">
                      <p className="text-sm font-bold text-foreground-100">{s.sharpe}</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">Sharpe</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 mb-4">
                    {s.tags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{tag}</span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t border-background-200/50">
                    <button className="flex-1 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs font-semibold hover:bg-primary-500/20 transition-colors whitespace-nowrap">
                      <i className="ri-robot-2-line mr-1" />Deploy
                    </button>
                    <button className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors whitespace-nowrap">
                      <i className="ri-history-line" />
                    </button>
                    <button className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors whitespace-nowrap">
                      <i className="ri-edit-line" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-xl bg-accent-500/15 flex items-center justify-center flex-shrink-0">
                    <i className="ri-magic-line text-accent-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground-100">{s.name}</h3>
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusStyle[s.status]}`}>{s.status}</span>
                    </div>
                    <p className="text-xs text-foreground-500">{s.pair} · {s.timeframe} · {s.type}</p>
                  </div>
                  <div className="hidden md:flex items-center gap-6 text-xs">
                    <div className="text-center"><p className="font-bold text-accent-400">{s.returns}</p><p className="text-foreground-500">Return</p></div>
                    <div className="text-center"><p className="font-bold text-foreground-100">{s.winRate}%</p><p className="text-foreground-500">Win</p></div>
                    <div className="text-center"><p className="font-bold text-foreground-100">{s.sharpe}</p><p className="text-foreground-500">Sharpe</p></div>
                    <div className="text-center"><p className="font-bold text-foreground-100">{s.trades}</p><p className="text-foreground-500">Trades</p></div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="px-3 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs hover:bg-primary-500/20 transition-colors whitespace-nowrap cursor-pointer">Deploy</button>
                    <button className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer"><i className="ri-edit-line" /></button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}