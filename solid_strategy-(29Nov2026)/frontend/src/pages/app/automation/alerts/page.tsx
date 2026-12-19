import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const alerts = [
  { id: 1, name: 'BTC Above $100K', pair: 'BTC/USDT', type: 'Price', condition: 'Price ≥ $100,000', channel: 'Push + Email', active: true, triggered: 0, created: 'Jul 20' },
  { id: 2, name: 'ETH RSI Oversold', pair: 'ETH/USDT', type: 'Indicator', condition: 'RSI(14) ≤ 30', channel: 'Push', active: true, triggered: 2, created: 'Jul 18' },
  { id: 3, name: 'SOL Breakout Alert', pair: 'SOL/USDT', type: 'Pattern', condition: 'Breakout above $180', channel: 'Push + Telegram', active: true, triggered: 0, created: 'Jul 22' },
  { id: 4, name: 'Portfolio Value Drop', pair: 'Portfolio', type: 'Portfolio', condition: 'Value drops > 5% in 1H', channel: 'Push + Email + SMS', active: true, triggered: 1, created: 'Jul 15' },
  { id: 5, name: 'BTC Low Volume', pair: 'BTC/USDT', type: 'Volume', condition: 'Volume < 0.5x 7D avg', channel: 'Push', active: false, triggered: 4, created: 'Jun 30' },
];

export default function AlertsPage() {
  const [items, setItems] = useState(alerts);
  const [showCreate, setShowCreate] = useState(false);

  const toggle = (id: number) => {
    setItems((prev) => prev.map((a) => a.id === id ? { ...a, active: !a.active } : a));
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Alerts</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{items.filter(a => a.active).length} active alerts</p>
          </div>
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-add-line" />New Alert
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Active Alerts', value: items.filter(a => a.active).length.toString(), color: 'text-foreground-50' },
            { label: 'Triggered Today', value: '3', color: 'text-secondary-400' },
            { label: 'Price Alerts', value: items.filter(a => a.type === 'Price').length.toString(), color: 'text-primary-400' },
            { label: 'Indicator Alerts', value: items.filter(a => a.type === 'Indicator').length.toString(), color: 'text-accent-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="glass-card p-5 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${a.active ? 'bg-primary-500/15' : 'bg-background-200/60'}`}>
                <i className={`ri-alarm-line ${a.active ? 'text-primary-400' : 'text-foreground-600'} text-lg`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-foreground-100">{a.name}</h3>
                  <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{a.type}</span>
                  <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{a.pair}</span>
                </div>
                <p className="text-xs text-foreground-500">{a.condition}</p>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-foreground-500">
                  <span><i className="ri-notification-line mr-1" />{a.channel}</span>
                  <span>Triggered: {a.triggered}x</span>
                  <span>Created: {a.created}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <button onClick={() => toggle(a.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${a.active ? 'bg-primary-500' : 'bg-background-300'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${a.active ? 'left-5' : 'left-0.5'}`} />
                </button>
                <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-edit-line text-foreground-400 text-sm" />
                </button>
                <button className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 transition-colors cursor-pointer">
                  <i className="ri-delete-bin-line text-danger-400 text-sm" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {showCreate && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create Alert</h3>
                <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer"><i className="ri-close-line text-foreground-400" /></button>
              </div>
              <div className="space-y-3">
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Alert Name</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="My Alert" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs text-foreground-400 mb-1.5 block">Pair</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"><option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option></select>
                  </div>
                  <div><label className="text-xs text-foreground-400 mb-1.5 block">Type</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"><option>Price</option><option>Indicator</option><option>Pattern</option><option>Volume</option></select>
                  </div>
                </div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Condition</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="Price ≥ $100,000" /></div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Notification Channel</label>
                  <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"><option>Push</option><option>Push + Email</option><option>Push + Telegram</option><option>All Channels</option></select>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 cursor-pointer whitespace-nowrap">Cancel</button>
                <button className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">Create Alert</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}