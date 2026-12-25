import { useState, useEffect, useCallback } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { supabase } from '@/lib/supabase';

interface ExchangeConnection {
  id: number;
  exchange: string;
  label: string;
  mode: string;
  is_active: boolean;
  permissions: string[];
  created_at: string;
  api_key_encrypted?: string;
}

const EXCHANGES = [
  { id: 'binance', name: 'Binance', icon: 'ri-exchange-dollar-line', needsPassphrase: false },
  { id: 'bybit', name: 'Bybit', icon: 'ri-currency-line', needsPassphrase: false },
  { id: 'okx', name: 'OKX', icon: 'ri-global-line', needsPassphrase: true },
  { id: 'bitget', name: 'Bitget', icon: 'ri-shield-line', needsPassphrase: true },
  { id: 'kucoin', name: 'KuCoin', icon: 'ri-store-2-line', needsPassphrase: true },
  { id: 'kraken', name: 'Kraken', icon: 'ri-anchor-line', needsPassphrase: false },
];

const MODES = ['live', 'paper', 'demo'];
const PERMISSION_OPTIONS = ['Trade', 'Read', 'Withdraw'];

function getExchangeInfo(id: string) {
  return EXCHANGES.find((e) => e.id === id) || EXCHANGES[0];
}

function getModeColor(mode: string): string {
  switch (mode) {
    case 'live': return '#00E676';
    case 'paper': return '#FFC107';
    case 'demo': return '#6366F1';
    default: return 'oklch(var(--foreground-400))';
  }
}

export default function ConnectionsPage() {
  const [connections, setConnections] = useState<ExchangeConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Form state
  const [formExchange, setFormExchange] = useState('binance');
  const [formLabel, setFormLabel] = useState('');
  const [formKey, setFormKey] = useState('');
  const [formSecret, setFormSecret] = useState('');
  const [formPassphrase, setFormPassphrase] = useState('');
  const [formMode, setFormMode] = useState('live');
  const [formPermissions, setFormPermissions] = useState<string[]>(['Trade', 'Read']);

  // Test connection state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; balances?: { asset: string; free: string }[] } | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchConnections = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError('Please sign in to manage exchange connections');
        return;
      }
      const { data, error: dbError } = await supabase
        .from('exchange_connections')
        .select('id, exchange, label, mode, is_active, permissions, created_at, api_key_encrypted')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (dbError) throw dbError;
      setConnections((data as ExchangeConnection[]) || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load connections');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  const resetForm = () => {
    setFormExchange('binance');
    setFormLabel('');
    setFormKey('');
    setFormSecret('');
    setFormPassphrase('');
    setFormMode('live');
    setFormPermissions(['Trade', 'Read']);
    setTestResult(null);
  };

  const handleCloseAdd = () => {
    setShowAdd(false);
    resetForm();
  };

  const handleTestConnection = async () => {
    if (!formKey.trim() || !formSecret.trim()) {
      setTestResult({ success: false, message: 'API Key and Secret are required' });
      return;
    }
    try {
      setTesting(true);
      setTestResult(null);
      const { data, error: fnError } = await supabase.functions.invoke('exchange-connector', {
        body: {
          action: 'test',
          exchange: formExchange,
          apiKey: formKey,
          secret: formSecret,
          passphrase: formPassphrase || undefined,
        },
      });
      if (fnError) throw fnError;
      const resp = data?.data;
      if (resp?.valid) {
        setTestResult({
          success: true,
          message: `Connected to ${getExchangeInfo(formExchange).name} successfully!`,
          balances: (resp.balances || []).slice(0, 3),
        });
      } else {
        setTestResult({ success: false, message: resp?.error?.message || 'Connection test failed' });
      }
    } catch (err) {
      setTestResult({ success: false, message: err instanceof Error ? err.message : 'Connection test failed' });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    if (!formKey.trim() || !formSecret.trim()) return;
    try {
      setSaving(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setTestResult({ success: false, message: 'Not authenticated' });
        return;
      }

      const { error: insertError } = await supabase
        .from('exchange_connections')
        .insert({
          user_id: session.user.id,
          exchange: formExchange,
          api_key_encrypted: formKey,
          secret_encrypted: formSecret,
          passphrase_encrypted: getExchangeInfo(formExchange).needsPassphrase ? formPassphrase : null,
          label: formLabel || `${getExchangeInfo(formExchange).name} Connection`,
          mode: formMode,
          is_active: true,
          permissions: formPermissions,
        });

      if (insertError) {
        setTestResult({ success: false, message: insertError.message || 'Failed to save connection' });
        return;
      }

      setTestResult({ success: true, message: 'Exchange connected successfully!' });
      await fetchConnections();
      setTimeout(() => handleCloseAdd(), 1200);
    } catch (err) {
      setTestResult({ success: false, message: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: number, current: boolean) => {
    try {
      const { error: dbError } = await supabase
        .from('exchange_connections')
        .update({ is_active: !current })
        .eq('id', id);
      if (dbError) throw dbError;
      setConnections((prev) => prev.map((c) => (c.id === id ? { ...c, is_active: !current } : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const { error: dbError } = await supabase.from('exchange_connections').delete().eq('id', id);
      if (dbError) throw dbError;
      setConnections((prev) => prev.filter((c) => c.id !== id));
      setDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
    }
  };

  const connectedExchanges = new Set(connections.map((c) => c.exchange));
  const availableExchanges = EXCHANGES.filter((e) => !connectedExchanges.has(e.id));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Connected Exchanges</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              {connections.filter((c) => c.is_active).length} of {connections.length} exchanges active
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />Add Exchange
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-danger-500/10 text-danger-400 text-sm">
            <i className="ri-error-warning-line mt-0.5" />
            {error}
            <button onClick={() => setError(null)} className="ml-auto"><i className="ri-close-line" /></button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
          </div>
        )}

        {/* Connected List */}
        {!loading && connections.length > 0 && (
          <div className="space-y-3">
            {connections.map((ex) => {
              const info = getExchangeInfo(ex.exchange);
              const modeColor = getModeColor(ex.mode);
              return (
                <div key={ex.id} className="glass-card p-5 flex items-center gap-4">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: ex.is_active ? 'oklch(var(--primary-500) / 0.15)' : 'oklch(var(--background-200) / 0.6)' }}
                  >
                    <i className={`${info.icon} text-xl ${ex.is_active ? 'text-primary-400' : 'text-foreground-600'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="text-sm font-bold text-foreground-100">{info.name}</h3>
                      {ex.label && (
                        <span className="text-[11px] text-foreground-500 truncate max-w-[140px]">{ex.label}</span>
                      )}
                      <span
                        className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold"
                        style={{ background: `${modeColor}15`, color: modeColor }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: modeColor }} />
                        {ex.mode.toUpperCase()}
                      </span>
                      <span
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                          ex.is_active ? 'bg-accent-500/10 text-accent-400' : 'bg-foreground-600/10 text-foreground-500'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${ex.is_active ? 'bg-accent-400' : 'bg-foreground-500'}`} />
                        {ex.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-foreground-500 flex-wrap">
                      <span>Key: <span className="font-mono text-foreground-300">{ex.api_key_encrypted?.slice(0, 6)}...{ex.api_key_encrypted?.slice(-4)}</span></span>
                      <div className="flex gap-1">
                        {(ex.permissions || []).map((p: string) => (
                          <span key={p} className="px-1.5 py-0.5 rounded-md bg-background-200 text-foreground-400">{p}</span>
                        ))}
                      </div>
                      <span>Added {new Date(ex.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleToggle(ex.id, ex.is_active)}
                      className={`relative w-10 h-5 rounded-full transition-all cursor-pointer ${ex.is_active ? 'bg-primary-500' : 'bg-background-300'}`}
                      title={ex.is_active ? 'Deactivate' : 'Activate'}
                    >
                      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${ex.is_active ? 'left-5' : 'left-0.5'}`} />
                    </button>
                    <button
                      onClick={() => setDeleteId(ex.id)}
                      className="w-8 h-8 rounded-lg bg-danger-500/10 flex items-center justify-center hover:bg-danger-500/20 cursor-pointer"
                      title="Delete"
                    >
                      <i className="ri-delete-bin-line text-danger-400 text-sm" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {!loading && connections.length === 0 && (
          <div className="glass-card p-10 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary-500/10 flex items-center justify-center mx-auto mb-4">
              <i className="ri-exchange-line text-2xl text-primary-400" />
            </div>
            <h3 className="text-base font-semibold text-foreground-200 mb-1">No Exchanges Connected</h3>
            <p className="text-sm text-foreground-500 mb-4 max-w-md mx-auto">
              Connect your exchange API keys to start trading, view balances, and deploy bots across multiple exchanges.
            </p>
            <button
              onClick={() => setShowAdd(true)}
              className="px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              Connect Your First Exchange
            </button>
          </div>
        )}

        {/* Available */}
        {availableExchanges.length > 0 && (
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-foreground-200 mb-4">Available Exchanges</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {availableExchanges.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => { setFormExchange(ex.id); setShowAdd(true); }}
                  className="p-4 rounded-xl bg-background-200/40 hover:bg-background-300/40 transition-all cursor-pointer text-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-background-300/60 flex items-center justify-center mx-auto mb-2">
                    <i className={`${ex.icon} text-foreground-400 text-lg`} />
                  </div>
                  <p className="text-xs font-medium text-foreground-300">{ex.name}</p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">Connect</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Add Modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-card w-full max-w-lg animate-scale-in max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-base font-bold text-foreground-50">Connect Exchange</h3>
                  <button onClick={handleCloseAdd} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                    <i className="ri-close-line text-foreground-400" />
                  </button>
                </div>

                <div className="space-y-3">
                  {/* Exchange */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                    <select
                      value={formExchange}
                      onChange={(e) => { setFormExchange(e.target.value); setTestResult(null); }}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                    >
                      {EXCHANGES.map((e) => (
                        <option key={e.id} value={e.id}>{e.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Label */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Label (optional)</label>
                    <input
                      value={formLabel}
                      onChange={(e) => setFormLabel(e.target.value)}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                      placeholder={`My ${getExchangeInfo(formExchange).name} Account`}
                    />
                  </div>

                  {/* API Key */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">API Key</label>
                    <input
                      value={formKey}
                      onChange={(e) => { setFormKey(e.target.value); setTestResult(null); }}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40"
                      placeholder="Enter API Key"
                    />
                  </div>

                  {/* API Secret */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">API Secret</label>
                    <input
                      type="password"
                      value={formSecret}
                      onChange={(e) => { setFormSecret(e.target.value); setTestResult(null); }}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40"
                      placeholder="Enter API Secret"
                    />
                  </div>

                  {/* Passphrase (conditional) */}
                  {getExchangeInfo(formExchange).needsPassphrase && (
                    <div>
                      <label className="text-xs text-foreground-400 mb-1.5 block">API Passphrase <span className="text-foreground-600">(required for {getExchangeInfo(formExchange).name})</span></label>
                      <input
                        type="password"
                        value={formPassphrase}
                        onChange={(e) => { setFormPassphrase(e.target.value); setTestResult(null); }}
                        className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/40"
                        placeholder="Enter API Passphrase"
                      />
                    </div>
                  )}

                  {/* Mode */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Trading Mode</label>
                    <div className="flex gap-2">
                      {MODES.map((m) => (
                        <button
                          key={m}
                          onClick={() => setFormMode(m)}
                          className={`flex-1 py-2 rounded-xl text-xs font-medium capitalize transition-all cursor-pointer whitespace-nowrap ${
                            formMode === m
                              ? 'bg-primary-500 text-white'
                              : 'bg-background-200/60 text-foreground-400 hover:bg-background-300/60'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Permissions */}
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Permissions</label>
                    <div className="flex gap-2 flex-wrap">
                      {PERMISSION_OPTIONS.map((p) => (
                        <button
                          key={p}
                          onClick={() => {
                            setFormPermissions((prev) =>
                              prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                            formPermissions.includes(p)
                              ? 'bg-primary-500/15 text-primary-400 border border-primary-500/20'
                              : 'bg-background-200/60 text-foreground-400 border border-background-300/30'
                          }`}
                        >
                          {formPermissions.includes(p) && <i className="ri-check-line mr-1" />}
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Test / Save Result */}
                  {testResult && (
                    <div className={`flex items-start gap-2 p-3 rounded-xl text-sm ${testResult.success ? 'bg-accent-500/10 text-accent-400' : 'bg-danger-500/10 text-danger-400'}`}>
                      <i className={`mt-0.5 ${testResult.success ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}`} />
                      <div>
                        <p>{testResult.message}</p>
                        {testResult.balances && testResult.balances.length > 0 && (
                          <div className="mt-1.5 text-xs text-foreground-400">
                            Detected balances: {testResult.balances.map((b) => `${b.free} ${b.asset}`).join(', ')}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 mt-5">
                  <button
                    onClick={handleCloseAdd}
                    className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleTestConnection}
                    disabled={testing || !formKey.trim() || !formSecret.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-secondary-500/10 text-secondary-400 text-sm font-medium hover:bg-secondary-500/20 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {testing ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-3.5 h-3.5 border border-secondary-400/20 border-t-secondary-400 rounded-full animate-spin" />
                        Testing...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-1.5">
                        <i className="ri-wifi-line" />Test Connection
                      </span>
                    )}
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving || !formKey.trim() || !formSecret.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-3.5 h-3.5 border border-white/20 border-t-white rounded-full animate-spin" />
                        Saving...
                      </span>
                    ) : (
                      'Connect'
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {deleteId !== null && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-card w-full max-w-sm p-6 animate-scale-in">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-danger-500/10 flex items-center justify-center">
                  <i className="ri-alert-line text-danger-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground-50">Delete Connection?</h3>
                  <p className="text-xs text-foreground-500 mt-0.5">This will remove the API keys permanently.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteId(null)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteId)}
                  className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-semibold hover:bg-danger-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}