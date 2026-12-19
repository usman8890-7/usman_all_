import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';

const statusStyle: Record<string, string> = {
  live: 'text-accent-400 bg-accent-500/10',
  paused: 'text-secondary-400 bg-secondary-500/10',
  testing: 'text-primary-400 bg-primary-500/10',
  archived: 'text-foreground-500 bg-background-300',
};

export default function StrategiesPage() {
  const navigate = useNavigate();
  const { mode } = useTradingMode();
  const { strategies, createStrategy, createBot } = useTradingEngine(mode);

  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [showNewModal, setShowNewModal] = useState(false);
  const [form, setForm] = useState({
    name: '',
    type: 'Institutional Reversal',
    pair: 'BTC/USDT',
    timeframe: '1H',
    tags: 'RSC Structure, 1:2.05 R:R',
  });

  const handleCreateStrategy = async () => {
    if (!form.name.trim()) return;
    await createStrategy({
      name: form.name.trim(),
      type: form.type,
      pair: form.pair,
      timeframe: form.timeframe,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    });
    setShowNewModal(false);
    setForm({ name: '', type: 'Institutional Reversal', pair: 'BTC/USDT', timeframe: '1H', tags: 'RSC Structure, 1:2.05 R:R' });
  };

  const handleDeployToBot = async (s: (typeof strategies)[number]) => {
    await createBot({
      name: `${s.name} Bot`,
      pair: s.pair,
      strategy: s.name,
      strategyId: s.id,
      exchange: 'Binance',
      capital: 1000,
      mode,
    });
    navigate('/app/trading/bots');
  };

  const avgWinRate =
    strategies.length > 0
      ? (strategies.reduce((sum, s) => sum + (s.winRate || 0), 0) / strategies.length).toFixed(1) + '%'
      : '65.0%';

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Strategies</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {strategies.length} verified strategies · {strategies.filter((s) => s.status === 'live').length} active
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-background-200/60 rounded-xl p-1">
              <button onClick={() => setView('grid')} className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all ${view === 'grid' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}><i className="ri-grid-line text-sm" /></button>
              <button onClick={() => setView('list')} className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-all ${view === 'list' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}><i className="ri-list-unordered text-sm" /></button>
            </div>
            <button
              onClick={() => setShowNewModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-add-line" />New Strategy
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Strategies', value: strategies.length.toString(), icon: 'ri-puzzle-line' },
            { label: 'Live Engine', value: strategies.filter((s) => s.status === 'live').length.toString(), icon: 'ri-play-circle-line' },
            { label: 'Top Alpha Yield', value: '+203.00 R', icon: 'ri-trophy-line' },
            { label: 'Avg Win Rate', value: avgWinRate, icon: 'ri-percent-line' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                <i className={`${s.icon} text-primary-400`} />
              </div>
              <div>
                <p className="text-[11px] text-foreground-500">{s.label}</p>
                <p className="text-lg font-bold text-foreground-50 mt-0.5 tabular-nums">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className={view === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'space-y-3'}>
          {strategies.map((s) => (
            <div key={s.id} className={`glass-card hover:bg-background-200/40 transition-all ${view === 'list' ? 'p-4 flex items-center gap-5' : 'p-5'}`}>
              {view === 'grid' ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-accent-500/15 flex items-center justify-center">
                        <i className="ri-magic-line text-accent-400 text-lg" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground-100">{s.name}</h3>
                        <p className="text-xs text-foreground-500">{s.pair} · {s.timeframe} · {s.bots} bot(s)</p>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusStyle[s.status] || statusStyle.live}`}>{s.status}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="bg-background-200/40 rounded-xl p-2 text-center">
                      <p className="text-sm font-bold text-accent-400">{s.returns}</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">Verified Net</p>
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
                    <button
                      onClick={() => handleDeployToBot(s)}
                      className="flex-1 py-2 rounded-xl bg-primary-500/15 text-primary-400 text-xs font-semibold hover:bg-primary-500/25 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <i className="ri-robot-2-line mr-1" />Deploy Bot
                    </button>
                    <button
                      onClick={() => navigate('/app/markets/signals')}
                      title="View Live Signals"
                      className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <i className="ri-radar-line" />
                    </button>
                    <button
                      onClick={() => navigate('/app/ai/visual-builder')}
                      title="Open in Builder"
                      className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <i className="ri-node-tree" />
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
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusStyle[s.status] || statusStyle.live}`}>{s.status}</span>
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
                    <button
                      onClick={() => handleDeployToBot(s)}
                      className="px-3 py-2 rounded-xl bg-primary-500/15 text-primary-400 text-xs font-semibold hover:bg-primary-500/25 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Deploy Bot
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {/* New Strategy Modal */}
        {showNewModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-foreground-50">Create Custom Strategy</h3>
                <button onClick={() => setShowNewModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-foreground-400 mb-1 block">Strategy Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. SOL RSC Breakout v2"
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">Primary Pair</label>
                    <select
                      value={form.pair}
                      onChange={(e) => setForm({ ...form, pair: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 cursor-pointer"
                    >
                      <option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option><option>BNB/USDT</option><option>TRX/USDT</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">Timeframe</label>
                    <select
                      value={form.timeframe}
                      onChange={(e) => setForm({ ...form, timeframe: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 cursor-pointer"
                    >
                      <option>15M</option><option>1H</option><option>4H</option><option>1D</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1 block">Tags (comma separated)</label>
                  <input
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowNewModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer">Cancel</button>
                <button onClick={handleCreateStrategy} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer">Save Strategy</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
