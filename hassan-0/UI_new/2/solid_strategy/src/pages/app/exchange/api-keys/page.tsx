import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const keys = [
  { id: 1, name: 'Main Trading Key', exchange: 'Binance', permissions: ['Trade', 'Read'], created: 'Jan 15, 2026', lastUsed: '2 min ago', active: true, partial: '3f8a...9k2m' },
  { id: 2, name: 'Swing Bot Key', exchange: 'Bybit', permissions: ['Trade', 'Read'], created: 'Feb 8, 2026', lastUsed: '18 min ago', active: true, partial: '7c2b...4n8p' },
  { id: 3, name: 'Read Only Analytics', exchange: 'OKX', permissions: ['Read'], created: 'Mar 22, 2026', lastUsed: '1h ago', active: true, partial: '2d4e...7q1r' },
  { id: 4, name: 'Old Key (Inactive)', exchange: 'KuCoin', permissions: ['Trade', 'Read', 'Withdraw'], created: 'Dec 1, 2025', lastUsed: '30 days ago', active: false, partial: '8a1f...3s5t' },
];

export default function APIKeysPage() {
  const [items, setItems] = useState(keys);
  const [showCreate, setShowCreate] = useState(false);

  const toggle = (id: number) => setItems((prev) => prev.map((k) => k.id === id ? { ...k, active: !k.active } : k));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">API Keys</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Manage exchange API keys securely</p>
          </div>
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-add-line" />Add Key
          </button>
        </div>

        <div className="glass-card p-4 flex items-start gap-3 border border-secondary-500/20">
          <i className="ri-shield-keyhole-line text-secondary-400 text-lg flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-secondary-400">Security Best Practice</p>
            <p className="text-xs text-foreground-500 mt-0.5">Never share your API keys. Use IP restrictions and disable withdrawal permissions unless required. Keys are encrypted at rest.</p>
          </div>
        </div>

        <div className="space-y-3">
          {items.map((key) => (
            <div key={key.id} className="glass-card p-5 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${key.active ? 'bg-primary-500/15' : 'bg-background-200/60'}`}>
                <i className={`ri-key-2-line text-lg ${key.active ? 'text-primary-400' : 'text-foreground-600'}`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-foreground-100">{key.name}</h3>
                  <span className="px-2 py-0.5 rounded-md text-[11px] bg-background-200 text-foreground-400">{key.exchange}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-foreground-500">
                  <span className="font-mono">{key.partial}</span>
                  <div className="flex gap-1">{key.permissions.map((p) => <span key={p} className="px-1.5 py-0.5 rounded-md bg-background-200">{p}</span>)}</div>
                  <span>Last used: {key.lastUsed}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button onClick={() => toggle(key.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${key.active ? 'bg-primary-500' : 'bg-background-300'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${key.active ? 'left-5' : 'left-0.5'}`} />
                </button>
                <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 cursor-pointer">
                  <i className="ri-eye-line text-foreground-400 text-sm" />
                </button>
                <button className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 cursor-pointer">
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
                <h3 className="text-base font-bold text-foreground-50">Add API Key</h3>
                <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer"><i className="ri-close-line text-foreground-400" /></button>
              </div>
              <div className="space-y-3">
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Label</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="My API Key" /></div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                  <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer"><option>Binance</option><option>Bybit</option><option>OKX</option></select>
                </div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">API Key</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40" placeholder="API Key" /></div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">API Secret</label><input type="password" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40" placeholder="API Secret" /></div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">Save Key</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}