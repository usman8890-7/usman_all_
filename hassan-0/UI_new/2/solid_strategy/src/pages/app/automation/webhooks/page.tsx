import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const webhooks = [
  { id: 1, name: 'TradingView Signals', url: 'https://tradex.ai/hook/tv-signals', events: ['signal.created', 'signal.expired'], active: true, deliveries: 284, lastTrigger: '2h ago' },
  { id: 2, name: 'Slack Notifications', url: 'https://hooks.slack.com/services/T000/B000/xxx', events: ['trade.opened', 'trade.closed', 'bot.error'], active: true, deliveries: 1841, lastTrigger: '18m ago' },
  { id: 3, name: 'Custom Dashboard', url: 'https://my-dashboard.com/webhook', events: ['portfolio.updated'], active: false, deliveries: 42, lastTrigger: '3d ago' },
];

export default function WebhooksPage() {
  const [items, setItems] = useState(webhooks);
  const [showCreate, setShowCreate] = useState(false);

  const toggle = (id: number) => setItems((prev) => prev.map((w) => w.id === id ? { ...w, active: !w.active } : w));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Webhooks</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Connect external services via webhooks</p>
          </div>
          <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
            <i className="ri-add-line" />Add Webhook
          </button>
        </div>

        <div className="space-y-3">
          {items.map((wh) => (
            <div key={wh.id} className="glass-card p-5">
              <div className="flex items-start gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${wh.active ? 'bg-primary-500/15' : 'bg-background-200/60'}`}>
                  <i className={`ri-link text-lg ${wh.active ? 'text-primary-400' : 'text-foreground-600'}`} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-foreground-100">{wh.name}</h3>
                    <div className="flex items-center gap-2">
                      <button onClick={() => toggle(wh.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${wh.active ? 'bg-primary-500' : 'bg-background-300'}`}>
                        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${wh.active ? 'left-5' : 'left-0.5'}`} />
                      </button>
                      <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center cursor-pointer"><i className="ri-edit-line text-foreground-400 text-sm" /></button>
                      <button className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center cursor-pointer"><i className="ri-delete-bin-line text-danger-400 text-sm" /></button>
                    </div>
                  </div>
                  <p className="font-mono text-xs text-foreground-500 truncate mb-2">{wh.url}</p>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {wh.events.map((e) => <span key={e} className="px-2 py-0.5 rounded-md text-[10px] bg-primary-500/10 text-primary-400">{e}</span>)}
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-foreground-500">
                    <span>{wh.deliveries} deliveries</span>
                    <span>Last: {wh.lastTrigger}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {showCreate && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Add Webhook</h3>
                <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer"><i className="ri-close-line text-foreground-400" /></button>
              </div>
              <div className="space-y-3">
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Name</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="Webhook Name" /></div>
                <div><label className="text-xs text-foreground-400 mb-1.5 block">Endpoint URL</label><input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40" placeholder="https://example.com/webhook" /></div>
                <div><label className="text-xs text-foreground-400 mb-2 block">Events</label>
                  <div className="flex flex-wrap gap-2">
                    {['trade.opened', 'trade.closed', 'bot.started', 'bot.stopped', 'signal.created', 'risk.alert'].map((e) => (
                      <label key={e} className="flex items-center gap-1.5 text-xs text-foreground-400 cursor-pointer">
                        <input type="checkbox" className="rounded" />{e}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Save Webhook</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}