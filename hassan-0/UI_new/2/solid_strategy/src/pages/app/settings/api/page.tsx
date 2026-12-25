import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface ApiToken {
  id: number;
  name: string;
  scope: string;
  created: string;
  lastUsed: string;
  calls24h: number;
  callsTotal: string;
  active: boolean;
  partial: string;
}

interface WebhookEndpoint {
  id: number;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
  lastTriggered: string;
  successRate: number;
}

const initialTokens: ApiToken[] = [
  { id: 1, name: 'Main API Token', scope: 'Full Access', created: 'Jan 15, 2026', lastUsed: '2 min ago', calls24h: 4284, callsTotal: '142,841', active: true, partial: 'txk_3f8a...9k2m' },
  { id: 2, name: 'Webhook Token', scope: 'Read Only', created: 'Mar 8, 2026', lastUsed: '1h ago', calls24h: 842, callsTotal: '28,410', active: true, partial: 'txk_7c2b...4n8p' },
  { id: 3, name: 'Dev Token', scope: 'Sandbox', created: 'Jun 1, 2026', lastUsed: '5 days ago', calls24h: 0, callsTotal: '4,284', active: false, partial: 'txk_2d4e...7q1r' },
  { id: 4, name: 'Analytics Export', scope: 'Read Only', created: 'Jul 15, 2026', lastUsed: '30 min ago', calls24h: 120, callsTotal: '1,840', active: true, partial: 'txk_9m5n...2k8j' },
];

const initialWebhooks: WebhookEndpoint[] = [
  { id: 1, name: 'TradingView Alerts', url: 'https://hooks.tradex.ai/webhook/tv-alerts', events: ['signal.received', 'trade.executed'], active: true, createdAt: 'Feb 2026', lastTriggered: '5 min ago', successRate: 99.8 },
  { id: 2, name: 'Discord Notifications', url: 'https://discord.com/api/webhooks/1245/abc', events: ['bot.started', 'bot.stopped', 'trade.closed'], active: true, createdAt: 'Apr 2026', lastTriggered: '10 min ago', successRate: 98.4 },
  { id: 3, name: 'Slack Integration', url: 'https://hooks.slack.com/services/T01/B02/xyz', events: ['alert.triggered', 'error.occurred'], active: false, createdAt: 'May 2026', lastTriggered: '2 days ago', successRate: 95.2 },
];

const rateLimits = [
  { tier: 'Pro', limit: '100 req/min', burst: '20 req/sec', concurrent: '5', daily: '100,000' },
];

export default function APIManagementPage() {
  const [tokens, setTokens] = useState<ApiToken[]>(initialTokens);
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>(initialWebhooks);
  const [showToken, setShowToken] = useState(false);
  const [showWebhook, setShowWebhook] = useState(false);
  const [tokenForm, setTokenForm] = useState({ name: '', scope: 'Read Only' });
  const [webhookForm, setWebhookForm] = useState({ name: '', url: '', events: ['trade.executed'] as string[] });
  const [generatedToken, setGeneratedToken] = useState('');
  const [deleteTokenId, setDeleteTokenId] = useState<number | null>(null);
  const [deleteWebhookId, setDeleteWebhookId] = useState<number | null>(null);
  const [copySuccess, setCopySuccess] = useState('');

  const handleCreateToken = () => {
    if (!tokenForm.name.trim()) return;
    const token: ApiToken = {
      id: Date.now(),
      name: tokenForm.name,
      scope: tokenForm.scope,
      created: 'Just now',
      lastUsed: 'Never',
      calls24h: 0,
      callsTotal: '0',
      active: true,
      partial: 'txk_' + Math.random().toString(36).slice(2, 6) + '...' + Math.random().toString(36).slice(2, 6),
    };
    setTokens((prev) => [token, ...prev]);
    setGeneratedToken('txk_live_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
    setTokenForm({ name: '', scope: 'Read Only' });
  };

  const handleCreateWebhook = () => {
    if (!webhookForm.name.trim() || !webhookForm.url.trim()) return;
    const webhook: WebhookEndpoint = {
      id: Date.now(),
      name: webhookForm.name,
      url: webhookForm.url,
      events: webhookForm.events,
      active: true,
      createdAt: 'Just now',
      lastTriggered: 'Never',
      successRate: 100,
    };
    setWebhooks((prev) => [webhook, ...prev]);
    setWebhookForm({ name: '', url: '', events: ['trade.executed'] });
    setShowWebhook(false);
  };

  const toggleToken = (id: number) => {
    setTokens((prev) => prev.map((t) => t.id === id ? { ...t, active: !t.active } : t));
  };

  const toggleWebhook = (id: number) => {
    setWebhooks((prev) => prev.map((w) => w.id === id ? { ...w, active: !w.active } : w));
  };

  const handleDeleteToken = (id: number) => {
    setTokens((prev) => prev.filter((t) => t.id !== id));
    setDeleteTokenId(null);
  };

  const handleDeleteWebhook = (id: number) => {
    setWebhooks((prev) => prev.filter((w) => w.id !== id));
    setDeleteWebhookId(null);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopySuccess(label);
    setTimeout(() => setCopySuccess(''), 2000);
  };

  const toggleEvent = (event: string) => {
    setWebhookForm((prev) => ({
      ...prev,
      events: prev.events.includes(event) ? prev.events.filter((e) => e !== event) : [...prev.events, event],
    }));
  };

  const allEvents = ['trade.executed', 'trade.closed', 'bot.started', 'bot.stopped', 'signal.received', 'alert.triggered', 'error.occurred', 'balance.updated'];

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-3xl space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">API Management</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Manage API tokens, webhooks & monitor usage</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowWebhook(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs font-medium hover:text-foreground-200 cursor-pointer whitespace-nowrap">
              <i className="ri-webhook-line text-sm" />Add Webhook
            </button>
            <button onClick={() => setShowToken(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
              <i className="ri-add-line" />New Token
            </button>
          </div>
        </div>

        {/* Base URL & Rate Limits */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-background-100 rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center">
                <i className="ri-link text-primary-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-foreground-300">Base URL</p>
                <code className="text-xs text-primary-400 font-mono">https://api.tradex.ai/v1</code>
              </div>
            </div>
            <button onClick={() => copyToClipboard('https://api.tradex.ai/v1', 'url')} className="px-3 py-1.5 rounded-lg bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 cursor-pointer whitespace-nowrap">
              {copySuccess === 'url' ? <><i className="ri-check-line mr-1" />Copied</> : <><i className="ri-file-copy-line mr-1" />Copy</>}
            </button>
          </div>
          <div className="bg-background-100 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-accent-500/10 flex items-center justify-center">
                  <i className="ri-speed-up-line text-accent-400" />
                </div>
                <span className="text-xs font-medium text-foreground-300">Rate Limits (Pro)</span>
              </div>
              <span className="text-[10px] text-accent-400">{rateLimits[0].limit}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-background-200/40 rounded-lg py-1.5">
                <p className="text-[10px] text-foreground-500">Burst</p>
                <p className="text-[11px] font-semibold text-foreground-300">{rateLimits[0].burst}</p>
              </div>
              <div className="bg-background-200/40 rounded-lg py-1.5">
                <p className="text-[10px] text-foreground-500">Concurrent</p>
                <p className="text-[11px] font-semibold text-foreground-300">{rateLimits[0].concurrent}</p>
              </div>
              <div className="bg-background-200/40 rounded-lg py-1.5">
                <p className="text-[10px] text-foreground-500">Daily</p>
                <p className="text-[11px] font-semibold text-foreground-300">{rateLimits[0].daily}</p>
              </div>
            </div>
          </div>
        </div>

        {/* API Tokens */}
        <div className="bg-background-100 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">API Tokens ({tokens.length})</h3>
          <div className="space-y-2">
            {tokens.map((token) => (
              <div key={token.id} className="flex items-center gap-4 p-4 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all group">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${token.active ? 'bg-primary-500/15' : 'bg-background-200/60'}`}>
                  <i className={`ri-code-s-slash-line text-lg ${token.active ? 'text-primary-400' : 'text-foreground-600'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-sm font-semibold text-foreground-100">{token.name}</h3>
                    <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{token.scope}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-foreground-500">
                    <span className="font-mono">{token.partial}</span>
                    <span>Created {token.created}</span>
                    <span>Last used {token.lastUsed}</span>
                    <span className="font-semibold text-foreground-400">{token.calls24h.toLocaleString()} calls today</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleToken(token.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${token.active ? 'bg-primary-500' : 'bg-background-300'}`}>
                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${token.active ? 'left-5' : 'left-0.5'}`} />
                  </button>
                  <button onClick={() => setDeleteTokenId(token.id)} className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                    <i className="ri-delete-bin-line text-danger-400 text-sm" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Generated Token Display */}
        {generatedToken && (
          <div className="bg-accent-500/5 rounded-2xl border border-accent-500/15 p-5 animate-scale-in">
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-key-2-line text-accent-400" />
              <h3 className="text-sm font-semibold text-accent-400">Token Generated — Copy it now!</h3>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-background-200/60 rounded-xl px-4 py-2.5 text-xs font-mono text-foreground-200 break-all">{generatedToken}</code>
              <button onClick={() => copyToClipboard(generatedToken, 'token')} className="px-4 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
                {copySuccess === 'token' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <p className="text-[10px] text-foreground-500 mt-2">This token will never be shown again. Store it securely.</p>
          </div>
        )}

        {/* Webhooks */}
        <div className="bg-background-100 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Webhooks ({webhooks.length})</h3>
          <div className="space-y-2">
            {webhooks.map((wh) => (
              <div key={wh.id} className="p-4 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all group">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${wh.active ? 'bg-accent-500/10' : 'bg-background-200/60'}`}>
                      <i className={`ri-webhook-line ${wh.active ? 'text-accent-400' : 'text-foreground-600'}`} />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground-100">{wh.name}</h4>
                      <p className="text-[10px] text-foreground-500 font-mono mt-0.5 truncate max-w-[300px]">{wh.url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggleWebhook(wh.id)} className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${wh.active ? 'bg-primary-500' : 'bg-background-300'}`}>
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${wh.active ? 'left-5' : 'left-0.5'}`} />
                    </button>
                    <button onClick={() => setDeleteWebhookId(wh.id)} className="w-7 h-7 rounded-lg bg-danger-500/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                      <i className="ri-delete-bin-line text-danger-400 text-xs" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {wh.events.map((e) => (
                    <span key={e} className="px-2 py-0.5 rounded-md text-[9px] bg-background-200 text-foreground-400 font-mono">
                      {e}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-4 mt-2 text-[10px] text-foreground-500">
                  <span>Success: <span className="text-accent-400 font-semibold">{wh.successRate}%</span></span>
                  <span>Last triggered: {wh.lastTriggered}</span>
                  <span>Created: {wh.createdAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* API Documentation CTA */}
        <div className="bg-background-100 rounded-2xl p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center">
              <i className="ri-book-open-line text-primary-400 text-lg" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground-200">API Documentation</p>
              <p className="text-xs text-foreground-500">Full REST & WebSocket API reference with examples</p>
            </div>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-external-link-line text-sm" />View Docs
          </button>
        </div>

        {/* New Token Modal */}
        {showToken && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create API Token</h3>
                <button onClick={() => setShowToken(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Token Name</label>
                  <input value={tokenForm.name} onChange={(e) => setTokenForm((f) => ({ ...f, name: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="My API Token" />
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Scope</label>
                  <select value={tokenForm.scope} onChange={(e) => setTokenForm((f) => ({ ...f, scope: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none cursor-pointer">
                    <option>Read Only</option>
                    <option>Full Access</option>
                    <option>Sandbox</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowToken(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={handleCreateToken} disabled={!tokenForm.name.trim()} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap">Generate Token</button>
              </div>
            </div>
          </div>
        )}

        {/* New Webhook Modal */}
        {showWebhook && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Add Webhook</h3>
                <button onClick={() => setShowWebhook(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">Name</label>
                  <input value={webhookForm.name} onChange={(e) => setWebhookForm((f) => ({ ...f, name: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="My Webhook" />
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1.5 block">URL</label>
                  <input value={webhookForm.url} onChange={(e) => setWebhookForm((f) => ({ ...f, url: e.target.value }))} className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="https://your-server.com/webhook" />
                </div>
                <div>
                  <label className="text-[11px] text-foreground-500 mb-2 block">Events to subscribe</label>
                  <div className="flex flex-wrap gap-1.5">
                    {allEvents.map((event) => (
                      <button
                        key={event}
                        onClick={() => toggleEvent(event)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer whitespace-nowrap ${
                          webhookForm.events.includes(event)
                            ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                            : 'bg-background-200/60 text-foreground-500 border border-transparent hover:border-background-300/50'
                        }`}
                      >
                        {event}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowWebhook(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={handleCreateWebhook} disabled={!webhookForm.name.trim() || !webhookForm.url.trim()} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap">Create Webhook</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Token Confirm */}
        {deleteTokenId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-key-2-line text-xl text-danger-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Delete Token?</h3>
              <p className="text-xs text-foreground-500 mb-5">All integrations using this token will immediately stop working.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteTokenId(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleDeleteToken(deleteTokenId)} className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Delete</button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Webhook Confirm */}
        {deleteWebhookId && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-sm mx-4 p-6 animate-scale-in text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                <i className="ri-webhook-line text-xl text-danger-400" />
              </div>
              <h3 className="text-sm font-bold text-foreground-50 mb-1">Delete Webhook?</h3>
              <p className="text-xs text-foreground-500 mb-5">This endpoint will no longer receive events.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteWebhookId(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => handleDeleteWebhook(deleteWebhookId)} className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold cursor-pointer whitespace-nowrap">Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}