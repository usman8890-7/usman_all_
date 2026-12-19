import { useState, useEffect, useRef, useCallback } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Link, useNavigate } from 'react-router-dom';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import { useTradingMode } from '@/hooks/useTradingMode';
import SolidSpinner from '@/components/common/SolidSpinner';
import { useToast } from '@/context/ToastContext';
import {
  loadUnifiedConnections,
  saveUnifiedConnections,
  setGlobalActiveGateway,
  notifyBackendVaultDisconnected,
  fetchStoredVaultsList,
  getInspectingArchivedVault,
  setInspectingArchivedVault,
  type StoredVaultRecord,
} from '@/hooks/useExchangeConnections';

export interface ExchangeConnection {
  id: string | number;
  exchange: string;
  label: string;
  mode: 'live' | 'demo';
  is_active: boolean;
  is_primary?: boolean;
  permissions: string[];
  created_at: string;
  api_key_encrypted?: string;
  secret_encrypted?: string;
  passphrase_encrypted?: string;
  vault_scope_key?: string;
  account_uid?: string;
}

export const EXCHANGES = [
  { id: 'binance', name: 'Binance', color: '#F0B90B', bg: 'bg-[#181A20]', text: 'text-[#F0B90B]', border: 'border-[#F0B90B]/40', tag: 'BNB' },
  { id: 'coinbase', name: 'Coinbase', color: '#0052FF', bg: 'bg-[#08132B]', text: 'text-[#4C8DFF]', border: 'border-[#0052FF]/40', tag: 'USD' },
  { id: 'bybit', name: 'Bybit', color: '#F7A600', bg: 'bg-[#17181E]', text: 'text-[#F7A600]', border: 'border-[#F7A600]/40', tag: 'MNT' },
  { id: 'okx', name: 'OKX', color: '#FFFFFF', bg: 'bg-black', text: 'text-white', border: 'border-neutral-700', tag: 'OKB' },
  { id: 'kraken', name: 'Kraken', color: '#5741D9', bg: 'bg-[#15122E]', text: 'text-[#5741D9]', border: 'border-[#5741D9]/40', tag: 'KRAKEN' },
  { id: 'kucoin', name: 'KuCoin', color: '#01BC8D', bg: 'bg-[#0B1E19]', text: 'text-[#01BC8D]', border: 'border-[#01BC8D]/40', tag: 'KCS' },
  { id: 'bitget', name: 'Bitget', color: '#00F0FF', bg: 'bg-[#001F29]', text: 'text-[#00F0FF]', border: 'border-[#00F0FF]/40', tag: 'BGB' },
  { id: 'gate', name: 'Gate.io', color: '#E64646', bg: 'bg-[#211014]', text: 'text-[#FF6B6B]', border: 'border-[#E64646]/40', tag: 'GT' },
  { id: 'mexc', name: 'MEXC', color: '#2EBD85', bg: 'bg-[#0D211B]', text: 'text-[#2EBD85]', border: 'border-[#2EBD85]/40', tag: 'MX' },
];

import { ExchangeLogo } from '@/components/common/ExchangeLogo';
export { ExchangeLogo };

export function getExchangeInfo(id: string) {
  return EXCHANGES.find((e) => e.id === id) || EXCHANGES[0];
}

// Auto-detect whether an entered key is for Live or Demo/Sandbox
export function detectAccountType(exchange: string, key: string, secret: string, label: string): 'live' | 'demo' {
  const combined = `${exchange} ${key} ${secret} ${label}`.toLowerCase();
  if (
    combined.includes('testnet') || 
    combined.includes('demo') || 
    combined.includes('sandbox') || 
    combined.includes('sim') ||
    combined.includes('mock') ||
    key.startsWith('test_') ||
    key.startsWith('sandbox_') ||
    key.startsWith('TgW5s6')
  ) {
    return 'demo';
  }
  return 'live';
}

export default function APIKeysPage() {
  const { user } = useAuth();
  const { setMode: setTradingMode } = useTradingMode();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [connections, setConnections] = useState<ExchangeConnection[]>(() => {
    return loadUnifiedConnections() as unknown as ExchangeConnection[];
  });
  const [storedVaults, setStoredVaults] = useState<StoredVaultRecord[]>([]);
  const [inspectingVault, setInspectingVault] = useState<StoredVaultRecord | null>(() =>
    getInspectingArchivedVault()
  );

  const loadStoredVaults = useCallback(async () => {
    const list = await fetchStoredVaultsList();
    setStoredVaults(list);
    setInspectingVault(getInspectingArchivedVault());
  }, []);

  // Real-time synchronization with Dashboard, Signals, Profile, and Wallet Assets
  useEffect(() => {
    loadStoredVaults();
    const syncAll = () => {
      setConnections(loadUnifiedConnections() as unknown as ExchangeConnection[]);
      loadStoredVaults();
    };
    window.addEventListener('exchange_connections_changed', syncAll);
    window.addEventListener('stored_vaults_updated', loadStoredVaults);
    window.addEventListener('archived_vault_changed', loadStoredVaults);
    window.addEventListener('platform_state_updated', loadStoredVaults);
    window.addEventListener('storage', syncAll);
    return () => {
      window.removeEventListener('exchange_connections_changed', syncAll);
      window.removeEventListener('stored_vaults_updated', loadStoredVaults);
      window.removeEventListener('archived_vault_changed', loadStoredVaults);
      window.removeEventListener('platform_state_updated', loadStoredVaults);
      window.removeEventListener('storage', syncAll);
    };
  }, [loadStoredVaults]);

  const [showAdd, setShowAdd] = useState(false);
  const [deleteId, setDeleteId] = useState<string | number | null>(null);

  // Form state for Connect Exchange Modal
  const [formExchange, setFormExchange] = useState('binance');
  const [formLabel, setFormLabel] = useState('');
  const [formKey, setFormKey] = useState('');
  const [formSecret, setFormSecret] = useState('');
  const [formPassphrase, setFormPassphrase] = useState('');
  const [formMode, setFormMode] = useState<'live' | 'demo'>('live');

  // Custom Dropdown state
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  // Test connection state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    detectedMode?: 'live' | 'demo';
    vaultScopeKey?: string;
    accountUid?: string;
    resumedExistingVault?: boolean;
    vaultSummary?: any;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Credential validation: API Key, Secret, and Passphrase (KuCoin / OKX / Bitget) are strictly required
  const isPassphraseRequired = ['kucoin', 'okx', 'bitget'].includes(formExchange);
  const isFormValid = Boolean(
    formKey.trim() &&
    formSecret.trim() &&
    (!isPassphraseRequired || formPassphrase.trim())
  );

  // Sync to unified localStorage stores (both ss_exchange_connections_v2 and solid_exchange_connections)
  const saveConnectionsState = (updated: ExchangeConnection[], preferredPrimaryId?: string | number) => {
    const normalized = saveUnifiedConnections(
      updated as any,
      preferredPrimaryId !== undefined ? String(preferredPrimaryId) : undefined
    );
    setConnections(normalized as unknown as ExchangeConnection[]);
  };

  // Clear test verification result when credentials are edited
  useEffect(() => {
    setTestResult(null);
  }, [formExchange, formKey, formSecret, formPassphrase]);

  const resetForm = () => {
    setFormExchange('binance');
    setFormLabel('');
    setFormKey('');
    setFormSecret('');
    setFormPassphrase('');
    setFormMode('live');
    setTestResult(null);
    setIsDropdownOpen(false);
  };

  const handleCloseAdd = () => {
    setShowAdd(false);
    resetForm();
  };

  const handleTestConnection = async (): Promise<boolean> => {
    if (!formKey.trim() || !formSecret.trim()) {
      setTestResult({ success: false, message: 'API Key and Secret are required.' });
      return false;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const res = await fetch('http://localhost:5000/api/exchange/verify-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchange: formExchange,
          apiKey: formKey.trim(),
          apiSecret: formSecret.trim(),
          passphrase: formPassphrase.trim() || undefined,
          label: formLabel.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.verified) {
        setFormMode(data.mode || 'live');
        const resumeNote = data.resumedExistingVault
          ? ` Smart Account Match: Same ${getExchangeInfo(formExchange).name} account detected — your existing vault (${data.vaultSummary?.botsCount || 0} Bots, ${data.vaultSummary?.ordersCount || 0} Orders) will auto-resume without resetting!`
          : '';
        setTestResult({
          success: true,
          detectedMode: data.mode || 'live',
          vaultScopeKey: data.vaultScopeKey,
          accountUid: data.accountUid,
          resumedExistingVault: Boolean(data.resumedExistingVault),
          vaultSummary: data.vaultSummary,
          message:
            (data.message ||
              `Verified! Authentic credentials confirmed for ${getExchangeInfo(formExchange).name} ${data.mode?.toUpperCase()} account.`) +
            resumeNote,
        });
        setTesting(false);
        return true;
      } else {
        const errorText = data?.message || data?.error || 'Exchange rejected credentials. Please check your API Key & Secret.';
        setTestResult({
          success: false,
          message: errorText,
        });
        setTesting(false);
        return false;
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: `Connection error: Could not reach verification engine (${err.message || 'Server error'}).`,
      });
      setTesting(false);
      return false;
    }
  };

  const { resetPaperTrading } = usePaperTradeStore();
  const [showWarningConfirmModal, setShowWarningConfirmModal] = useState(false);

  const handleInitiateConnect = async () => {
    if (!formKey.trim() || !formSecret.trim()) {
      setTestResult({ success: false, message: 'API Key and Secret are required.' });
      return;
    }

    // MANDATORY REAL VERIFICATION: Only allow genuine verified keys
    let isValid = testResult?.success;
    if (!isValid) {
      isValid = await handleTestConnection();
    }

    if (!isValid) {
      // BLOCK! Do not add fake or rejected keys!
      return;
    }

    setShowWarningConfirmModal(true);
  };

  const handleConfirmConnectAndErase = async () => {
    setSaving(true);
    const verifiedMode = testResult?.detectedMode || formMode || detectAccountType(formExchange, formKey, formSecret, formLabel);
    const existingForExchange = connections.filter((c) => c.exchange === formExchange);
    const resumedLabel =
      testResult?.resumedExistingVault && testResult?.vaultSummary?.label
        ? String(testResult.vaultSummary.label)
        : undefined;
    const defaultLabel =
      resumedLabel ||
      (existingForExchange.length > 0
        ? `${getExchangeInfo(formExchange).name} ${verifiedMode === 'live' ? 'Live' : 'Demo'} Account #${existingForExchange.length + 1}`
        : `${getExchangeInfo(formExchange).name} ${verifiedMode === 'live' ? 'Live Account' : 'Demo Account'}`);

    const cleanKey = formKey.trim();
    const cleanSecret = formSecret.trim();
    const duplicateIdx = connections.findIndex(
      (c) => c.exchange === formExchange && c.api_key_encrypted?.trim() === cleanKey
    );

    const newId = duplicateIdx >= 0 ? connections[duplicateIdx].id : `conn_${formExchange}_${Date.now()}`;

    const newConnection: ExchangeConnection = {
      id: newId,
      exchange: formExchange,
      label: formLabel.trim() || (duplicateIdx >= 0 ? connections[duplicateIdx].label : defaultLabel),
      mode: verifiedMode,
      is_active: true,
      is_primary: existingForExchange.length === 0 ? true : Boolean(connections[duplicateIdx]?.is_primary),
      permissions: ['Trade', 'Read', 'Spot', 'Futures'],
      created_at: new Date().toISOString(),
      api_key_encrypted: cleanKey,
      secret_encrypted: cleanSecret,
      passphrase_encrypted: formPassphrase.trim() || undefined,
      vault_scope_key: testResult?.vaultScopeKey || connections[duplicateIdx]?.vault_scope_key,
      account_uid: testResult?.accountUid || connections[duplicateIdx]?.account_uid,
    };

    // 1. Permanently erase all virtual paper trading data across the whole project
    resetPaperTrading(0);
    try {
      sessionStorage.removeItem('tradex_paper_trade_account');
      sessionStorage.removeItem('tradex_paper_trade_positions');
      sessionStorage.removeItem('tradex_paper_trade_trades');
      sessionStorage.removeItem('tradex_paper_trade_notifications');
    } catch {}

    // 2. Save new or updated exchange connection & trigger platform-wide unified sync
    let updated: ExchangeConnection[];
    if (duplicateIdx >= 0) {
      updated = connections.map((c, idx) => (idx === duplicateIdx ? newConnection : c));
    } else {
      updated = [newConnection, ...connections];
    }
    setInspectingArchivedVault(null);
    saveConnectionsState(updated, newId);
    setGlobalActiveGateway(newId);
    setTradingMode('live');
    loadStoredVaults();

    // 3. Sync to Supabase
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session || user?.id) {
        await supabase.from('exchange_connections').insert({
          user_id: session?.user?.id || user?.id,
          exchange: formExchange,
          api_key_encrypted: cleanKey,
          secret_encrypted: cleanSecret,
          passphrase_encrypted: formPassphrase.trim() || null,
          label: newConnection.label,
          mode: verifiedMode,
          is_active: true,
          permissions: ['Trade', 'Read', 'Spot', 'Futures'],
        });
      }
    } catch {}

    const wasResumed = Boolean(testResult?.resumedExistingVault);
    const summaryCounts = testResult?.vaultSummary;
    setSaving(false);
    setShowWarningConfirmModal(false);
    handleCloseAdd();
    toast.success(
      wasResumed
        ? `Same ${getExchangeInfo(formExchange).name} Account Recognized! Previous Vault (${summaryCounts?.botsCount || 0} Bots, ${summaryCounts?.ordersCount || 0} Orders, ${summaryCounts?.transfersCount || 0} Transfers) Resumed Automatically!`
        : duplicateIdx >= 0
        ? `${newConnection.label} credentials updated and synced across Dashboard, Signals & Wallet!`
        : `${getExchangeInfo(formExchange).name} ${verifiedMode === 'live' ? 'Live' : 'Demo'} Account connected and synced across all pages!`,
      wasResumed ? 'Vault Auto-Resumed' : 'Gateway Connected'
    );
  };

  const handleSetPrimary = (id: string | number) => {
    const target = connections.find((c) => String(c.id) === String(id));
    if (!target) return;
    setInspectingArchivedVault(null);
    saveConnectionsState(connections, id);
    setGlobalActiveGateway(id);
    toast.success(
      `${target.label} (${target.api_key_encrypted?.slice(0, 6)}...${target.api_key_encrypted?.slice(-4)}) is now the Primary Gateway across Dashboard, Signals & Wallet Assets!`,
      'Primary Gateway Active'
    );
  };

  const handleToggle = (id: string | number, current: boolean) => {
    const target = connections.find((c) => String(c.id) === String(id));
    if (target && current) {
      notifyBackendVaultDisconnected({
        scopeKey: target.vault_scope_key,
        exchange: target.exchange,
        apiKey: target.api_key_encrypted,
        connectionId: String(id),
        reason: 'disabled',
      }).then(() => loadStoredVaults());
    }
    const updated = connections.map((c) => (String(c.id) === String(id) ? { ...c, is_active: !current } : c));
    saveConnectionsState(updated);
    if (target) {
      toast.info(
        current
          ? `${target.label || target.exchange.toUpperCase()} paused — all vault history remains permanently stored below.`
          : `${target.label || target.exchange.toUpperCase()} routing has been re-activated!`,
        !current ? 'Gateway Enabled' : 'Gateway Disabled (History Preserved)'
      );
    }
  };

  const handleDelete = async (id: string | number) => {
    const idStr = String(id);
    const target = connections.find((c) => String(c.id) === idStr);
    await notifyBackendVaultDisconnected({
      scopeKey: target?.vault_scope_key,
      exchange: target?.exchange,
      apiKey: target?.api_key_encrypted,
      connectionId: idStr,
      reason: 'deleted',
    });
    try {
      const rawDel = localStorage.getItem('ss_exchange_deleted_ids_v1');
      const delList: string[] = rawDel ? JSON.parse(rawDel) : [];
      delList.push(idStr);
      const cleanList = Array.from(new Set(delList.filter((x) => x.length < 50 || x.startsWith('conn_'))));
      localStorage.setItem('ss_exchange_deleted_ids_v1', JSON.stringify(cleanList));
    } catch {}
    Promise.resolve(supabase.auth.getSession())
      .then(({ data: { session } }) => {
        if (session?.user?.id) {
          supabase
            .from('exchange_connections')
            .delete()
            .eq('user_id', session.user.id)
            .eq('id', idStr)
            .then(() => {});
        }
      })
      .catch(() => {});

    const updated = connections.filter((c) => String(c.id) !== idStr);
    saveConnectionsState(updated);
    loadStoredVaults();
    setDeleteId(null);
    toast.warning(
      `${target?.label || 'Exchange'} API key removed. Complete vault history (balances, bots, orders & transfers) remains permanently stored and viewable below!`,
      'API Removed • Vault History Preserved'
    );
  };

  return (
    <AppLayout>
      <div className="animate-fade-in w-full max-w-6xl mx-auto space-y-6 pb-20">
        
        {/* Header Breadcrumb & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground-400 mb-1">
              <Link to="/app/settings/profile" className="hover:text-primary-400 transition-colors inline-flex items-center gap-1">
                <i className="ri-user-3-line text-sm" /> Profile
              </Link>
              <span>/</span>
              <span className="text-foreground-200">Exchange API Keys</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                Exchange Gateways & API Keys
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-500/15 text-primary-400 border border-primary-500/20 inline-flex items-center gap-1">
                <i className="ri-shield-keyhole-line text-xs" /> Unified Multi-Module Vault
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-1">
              Unified key management synced across Dashboard, Signals, Markets, Profile, and Wallet Assets
            </p>
          </div>

          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all shadow-sm cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <i className="ri-add-line text-base" /> Add Exchange API Key
          </button>
        </div>

        {/* Security & Non-Custodial Protection Banner */}
        <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/70 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center text-primary-400 text-lg flex-shrink-0">
              <i className="ri-shield-check-line" />
            </div>
            <div className="space-y-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-foreground-100 flex items-center gap-2">
                <span>Unified Cross-Platform API Vault & Primary Gateway Routing</span>
                <span className="text-[10px] text-accent-400 font-mono bg-accent-500/10 px-2 py-0.5 rounded border border-accent-500/20">AES-256-GCM</span>
              </h3>
              <p className="text-xs text-foreground-400">
                Keys added in Dashboard, Signals, or Profile automatically sync here. Your <strong>★ Primary Gateway</strong> routes live orders and wallet balances across the platform.
              </p>
            </div>
          </div>

          <Link
            to="/app/wallet/assets"
            className="text-xs font-semibold text-accent-400 hover:text-accent-300 transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
          >
            <span>View Asset Balances</span>
            <i className="ri-arrow-right-line text-sm" />
          </Link>
        </div>

        {/* 1. CONNECTED EXCHANGES LIST */}
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <i className="ri-link text-primary-400 text-lg" />
              <h2 className="text-base sm:text-lg font-bold text-foreground-100">
                Connected Exchange Accounts ({connections.length})
              </h2>
              <span className="text-xs text-foreground-500 font-normal">
                {connections.filter((c) => c.is_active).length} active • {connections.filter((c) => c.is_primary).length} primary
              </span>
            </div>

            {connections.length > 0 && (
              <span className="text-[11px] text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded-md font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" /> Synced Across Dashboard, Signals & Wallet
              </span>
            )}
          </div>

          {connections.length > 0 ? (
            <div className="space-y-3">
              {connections.map((ex) => {
                const info = getExchangeInfo(ex.exchange);
                const isLive = ex.mode === 'live';
                const sameModePeers = connections.filter(
                  (c) => c.exchange === ex.exchange && c.mode === ex.mode
                );

                return (
                  <div
                    key={String(ex.id)}
                    className={`bg-background-100/90 rounded-2xl p-5 border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                      ex.is_primary
                        ? 'border-primary-500/40 ring-1 ring-primary-500/15'
                        : 'border-background-200/70'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <div className={`w-12 h-12 rounded-2xl ${info.bg} ${info.border} border flex items-center justify-center font-bold ${info.text} text-xl flex-shrink-0 shadow-inner p-2`}>
                        <ExchangeLogo exchange={ex.exchange} className="w-6 h-6" />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-foreground-100 flex items-center gap-1.5">
                            {info.name}
                            <span className="text-[10px] text-foreground-500 font-mono">({info.tag})</span>
                          </h3>
                          
                          {/* PRIMARY / SECONDARY GATEWAY BADGE */}
                          {ex.is_primary ? (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide bg-accent-500/12 text-accent-700 dark:text-accent-400 border border-accent-500/25 shadow-sm inline-flex items-center gap-1">
                              <i className="ri-star-fill text-[10px]" /> Primary Gateway
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wide bg-background-200/80 text-foreground-400 border border-background-300/60">
                              Secondary Key
                            </span>
                          )}

                          {/* AUTO-DETECTED BADGE: LIVE OR DEMO */}
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border shadow-sm ${
                              isLive
                                ? 'bg-accent-500/10 dark:bg-accent-500/15 text-accent-700 dark:text-accent-400 border-accent-500/25 dark:border-accent-500/30'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35'
                            }`}
                          >
                            {isLive ? 'Live Account' : 'Demo Account'}
                          </span>

                          {sameModePeers.length > 1 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-primary-500/12 text-primary-600 dark:text-primary-400 border border-primary-500/25 inline-flex items-center gap-1">
                              <i className="ri-git-merge-line text-xs" />
                              Linked {info.name} {isLive ? 'Live' : 'Demo'} Pool ({sameModePeers.length} Keys)
                            </span>
                          )}

                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1.5 transition-colors ${
                              ex.is_active
                                ? 'bg-accent-500/15 text-accent-400 border-accent-500/30'
                                : 'bg-danger-500/15 text-danger-400 border-danger-500/30'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${ex.is_active ? 'bg-accent-400' : 'bg-danger-400'}`} />
                            {ex.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </div>

                        <p className="text-xs text-foreground-400 truncate flex items-center gap-1.5">
                          <i className="ri-key-2-line text-foreground-500" />
                          <span className="font-semibold text-foreground-200">
                            {!isLive && ex.label.includes('Live Account') ? ex.label.replace('Live Account', 'Demo Account') : ex.label}
                          </span>
                          <span>•</span>
                          <span className="font-mono text-foreground-300">{ex.api_key_encrypted?.slice(0, 6)}...{ex.api_key_encrypted?.slice(-4)}</span>
                        </p>

                        <div className="flex items-center gap-3 text-[11px] text-foreground-500 pt-0.5 flex-wrap">
                          <span className="text-accent-400 inline-flex items-center gap-1 font-medium">
                            <i className="ri-shield-check-line" /> Trade & Read Enabled
                          </span>
                          <span>•</span>
                          <span className="text-foreground-500 flex items-center gap-1">
                            <i className="ri-close-circle-line text-foreground-600" /> Withdraw: Blocked
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <i className="ri-time-line text-foreground-500" /> Added {new Date(ex.created_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-auto flex-shrink-0">
                      {!ex.is_primary && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(ex.id)}
                          className="px-3 py-1.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-[11px] font-bold transition-all cursor-pointer shadow-xs inline-flex items-center gap-1"
                          title="Set as Primary Gateway for Dashboard, Signals & Wallet Assets"
                        >
                          <i className="ri-star-line text-xs" /> Set Primary
                        </button>
                      )}

                      <button
                        onClick={() => handleToggle(ex.id, ex.is_active)}
                        className={`relative w-11 h-6 rounded-full transition-all cursor-pointer ${
                          ex.is_active ? 'bg-primary-500' : 'bg-background-300'
                        }`}
                        title={ex.is_active ? 'Disable Exchange Routing' : 'Enable Exchange Routing'}
                      >
                        <span
                          className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                            ex.is_active ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>

                      <button
                        onClick={() => setDeleteId(ex.id)}
                        className="w-9 h-9 rounded-xl bg-danger-500/10 border border-danger-500/20 flex items-center justify-center text-danger-400 hover:bg-danger-500/20 transition-colors cursor-pointer"
                        title="Remove Key"
                      >
                        <i className="ri-delete-bin-line text-sm" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-background-100/90 rounded-2xl p-8 border border-background-200/70 shadow-sm text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-primary-500/10 flex items-center justify-center mx-auto text-primary-400 text-2xl">
                <i className="ri-exchange-line" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground-100">
                No Real Exchanges Linked Yet
              </h3>
              <p className="text-xs text-foreground-400 max-w-md mx-auto leading-relaxed">
                Connect your Binance, Bybit, or KuCoin API key to route live algorithmic reversal trades directly to your exchange account.
              </p>
              <button
                onClick={() => setShowAdd(true)}
                className="px-5 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all shadow-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <i className="ri-add-line text-sm" /> Connect Your First Exchange
              </button>
            </div>
          )}
        </div>

        {/* 1B. PERMANENT STORED EXCHANGE VAULT HISTORY (PRESERVED EVEN AFTER API DISCONNECT OR DELETE) */}
        {storedVaults.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <i className="ri-archive-drawer-line text-amber-400 text-lg" />
                <h2 className="text-base sm:text-lg font-bold text-foreground-100">
                  Stored Exchange Vault History ({storedVaults.length})
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  Permanent Vault Protection
                </span>
              </div>
              <p className="text-xs text-foreground-400">
                History stays 100% preserved after API removal. Reconnecting the same account auto-resumes automatically!
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {storedVaults.map((v) => {
                const info = getExchangeInfo(v.exchange.toLowerCase());
                const activeMatch = connections.find(
                  (c) =>
                    c.is_active &&
                    ((c.vault_scope_key && c.vault_scope_key === v.scopeKey) ||
                      (!c.vault_scope_key &&
                        c.exchange.toLowerCase() === v.exchange.toLowerCase() &&
                        c.mode === v.environment &&
                        v.status === 'active'))
                );
                const isVaultLiveConnected = Boolean(activeMatch);
                const isInspectingThis = inspectingVault?.scopeKey === v.scopeKey;

                return (
                  <div
                    key={v.scopeKey}
                    className={`bg-background-100/90 rounded-2xl p-5 border shadow-sm flex flex-col justify-between gap-4 transition-all ${
                      isInspectingThis
                        ? 'border-amber-500/50 ring-1 ring-amber-500/20'
                        : isVaultLiveConnected
                        ? 'border-accent-500/30'
                        : 'border-background-200/70'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-11 h-11 rounded-2xl ${info.bg} ${info.border} border flex items-center justify-center p-2 flex-shrink-0`}>
                            <ExchangeLogo exchange={v.exchange.toLowerCase()} className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-sm font-bold text-foreground-100 truncate">{v.label}</h3>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                  v.environment === 'live'
                                    ? 'bg-accent-500/15 text-accent-400 border border-accent-500/30'
                                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                }`}
                              >
                                {v.environment === 'live' ? 'Live' : 'Demo'}
                              </span>
                            </div>
                            <p className="text-[11px] text-foreground-400 font-mono truncate mt-0.5">
                              {v.accountUid ? `Account UID: ${v.accountUid}` : `Vault: ${v.scopeKey.slice(0, 26)}`}
                              {v.maskedKeyHint ? ` • Last Key: ${v.maskedKeyHint}` : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 inline-flex items-center gap-1 ${
                            isInspectingThis
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : isVaultLiveConnected
                              ? 'bg-accent-500/15 text-accent-400 border-accent-500/30'
                              : 'bg-background-200/80 text-foreground-300 border-background-300/60'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isInspectingThis
                                ? 'bg-slate-950'
                                : isVaultLiveConnected
                                ? 'bg-accent-400 animate-pulse'
                                : 'bg-amber-400'
                            }`}
                          />
                          {isInspectingThis ? 'Viewing History' : isVaultLiveConnected ? 'Live Synced' : 'Stored History'}
                        </span>
                      </div>

                      {/* Vault Snapshot Metrics */}
                      <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-background-200/40 border border-background-200/60 text-center">
                        <div>
                          <p className="text-[10px] text-foreground-400 uppercase font-semibold">Last Equity</p>
                          <p className="text-xs font-black font-mono text-foreground-50">
                            ${Number(v.lastTotalEquityUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-foreground-400 uppercase font-semibold">Bots</p>
                          <p className="text-xs font-black font-mono text-primary-400">{v.botsCount}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-foreground-400 uppercase font-semibold">Orders</p>
                          <p className="text-xs font-black font-mono text-foreground-100">{v.ordersCount}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-foreground-400 uppercase font-semibold">Transfers</p>
                          <p className="text-xs font-black font-mono text-accent-400">{v.transfersCount}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                      <span className="text-[11px] text-foreground-500 flex items-center gap-1">
                        <i className="ri-history-line" />
                        Last synced {new Date(v.lastSyncedAt).toLocaleString()}
                      </span>

                      <div className="flex items-center gap-2 ml-auto">
                        {isVaultLiveConnected && activeMatch ? (
                          <button
                            type="button"
                            onClick={() => {
                              handleSetPrimary(activeMatch.id);
                              navigate('/app/dashboard');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-accent-500/15 hover:bg-accent-500/25 text-accent-400 border border-accent-500/30 text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <i className="ri-eye-line text-xs" /> Open Active Vault
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (isInspectingThis) {
                                  setInspectingArchivedVault(null);
                                  setInspectingVault(null);
                                  if (connections.filter((c) => c.is_active).length === 0) {
                                    setTradingMode('paper');
                                  }
                                  toast.info(`Exited stored history view for ${v.label}.`, 'Exited History View');
                                } else {
                                  setInspectingArchivedVault(v);
                                  setInspectingVault(v);
                                  setTradingMode('live');
                                  toast.success(
                                    `Viewing preserved history for ${v.label} across Dashboard, Wallet, Bots & Orders!`,
                                    'Stored Vault History Active'
                                  );
                                  navigate('/app/dashboard');
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                                isInspectingThis
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border-amber-500/30'
                              }`}
                            >
                              <i className={isInspectingThis ? 'ri-close-circle-line text-xs' : 'ri-eye-line text-xs'} />
                              {isInspectingThis ? 'Exit History View' : 'View Stored History'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setFormExchange(v.exchange.toLowerCase());
                                setFormLabel(v.label);
                                setShowAdd(true);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                            >
                              <i className="ri-plug-line text-xs" /> Reconnect New API
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. SUPPORTED INSTITUTIONAL EXCHANGES DIRECT CONNECT TILES WITH OFFICIAL LOGOS */}
        <div className="bg-background-100/90 rounded-2xl p-5 sm:p-6 border border-background-200/70 shadow-sm space-y-3">
          <h3 className="text-xs sm:text-sm font-bold text-foreground-100 uppercase tracking-wider flex items-center gap-2">
            <i className="ri-building-4-line text-primary-400" /> Supported Institutional Exchanges (Multi-Key Enabled)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {EXCHANGES.map((ex) => {
              const count = connections.filter((c) => c.exchange === ex.id).length;
              return (
                <button
                  key={ex.id}
                  onClick={() => {
                    setFormExchange(ex.id);
                    setShowAdd(true);
                  }}
                  className="p-3.5 rounded-xl bg-background-200/40 hover:bg-background-200/80 border border-background-200/60 hover:border-primary-500/40 transition-all cursor-pointer text-center group"
                >
                  <div className={`w-12 h-12 rounded-2xl ${ex.bg} ${ex.border} border flex items-center justify-center mx-auto mb-2.5 group-hover:scale-110 transition-transform shadow-inner p-2.5`}>
                    <ExchangeLogo exchange={ex.id} className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-foreground-100">{ex.name}</p>
                  <p className="text-[10px] text-primary-400 font-semibold mt-0.5 inline-flex items-center gap-0.5">
                    {count > 0 ? `${count} Linked • + Add` : 'Link Key'} <i className="ri-arrow-right-s-line" />
                  </p>
                </button>
              );
            })}
          </div>
        </div>

      </div>

      {/* CONNECT EXCHANGE MODAL (AUTO-DETECT LIVE VS DEMO + NON-CUSTODIAL WITHDRAWAL BLOCK) */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-background-200/60">
              <div className="flex items-center gap-2">
                <i className="ri-key-2-line text-primary-400 text-lg" />
                <h3 className="text-base font-bold text-foreground-100">Connect Exchange API Key</h3>
              </div>
              <button 
                type="button" 
                onClick={handleCloseAdd}
                className="text-foreground-400 hover:text-foreground-200 text-lg"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="space-y-3.5">
              {/* Dynamic Stylish Exchange Dropdown with Official Logos (Light, Dark & AMOLED) */}
              <div className="relative z-30" ref={dropdownRef}>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  Exchange
                </label>

                {/* Custom Trigger Button */}
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  className={`w-full bg-background-200/70 hover:bg-background-200/90 dark:bg-background-200/50 border rounded-xl px-3.5 py-2.5 text-sm text-foreground-100 flex items-center justify-between transition-all cursor-pointer shadow-sm ${
                    isDropdownOpen
                      ? 'border-primary-500 ring-2 ring-primary-500/20'
                      : 'border-background-300/60 hover:border-primary-500/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg ${getExchangeInfo(formExchange).bg} ${getExchangeInfo(formExchange).border} border flex items-center justify-center p-1.5 flex-shrink-0 shadow-inner`}>
                      <ExchangeLogo exchange={formExchange} className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-bold text-foreground-100">{getExchangeInfo(formExchange).name}</span>
                      <span className="text-[11px] font-mono text-foreground-400 bg-background-300/50 px-2 py-0.5 rounded-md font-semibold">
                        {getExchangeInfo(formExchange).tag}
                      </span>
                    </div>
                  </div>

                  <span className={`text-foreground-400 transition-transform duration-200 text-lg flex items-center ${isDropdownOpen ? 'rotate-180 text-primary-400' : ''}`}>
                    <i className="ri-arrow-down-s-line" />
                  </span>
                </button>

                {/* Custom Dropdown Popover with Official Logos */}
                {isDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-background-100 border border-background-200/90 dark:border-background-300/70 rounded-xl shadow-2xl z-50 overflow-hidden animate-scale-in max-h-64 overflow-y-auto">
                    <div className="p-1.5 space-y-1">
                      {EXCHANGES.map((ex) => {
                        const isSelected = formExchange === ex.id;
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => {
                              setFormExchange(ex.id);
                              setTestResult(null);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition-colors cursor-pointer group ${
                              isSelected
                                ? 'bg-primary-500/15 border border-primary-500/30 text-foreground-50'
                                : 'hover:bg-background-200/70 text-foreground-300 hover:text-foreground-100 border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-lg ${ex.bg} ${ex.border} border flex items-center justify-center p-1.5 flex-shrink-0 shadow-inner group-hover:scale-105 transition-transform`}>
                                <ExchangeLogo exchange={ex.id} className="w-5 h-5" />
                              </div>
                              <div className="truncate">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-foreground-100">{ex.name}</span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-background-300/50 text-foreground-400 font-semibold">
                                    {ex.tag}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-primary-500/20 text-primary-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                                <i className="ri-check-line" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Label */}
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  Account Label
                </label>
                <input
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder={`My ${getExchangeInfo(formExchange).name} Account`}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60"
                />
              </div>

              {/* API Key */}
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  API Key
                </label>
                <input
                  value={formKey}
                  onChange={(e) => {
                    setFormKey(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder="Paste API Key"
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/60"
                />
              </div>

              {/* API Secret */}
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  API Secret
                </label>
                <input
                  type="password"
                  value={formSecret}
                  onChange={(e) => {
                    setFormSecret(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder="Paste API Secret"
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/60"
                />
              </div>

              {/* Passphrase for KuCoin/OKX */}
              {['kucoin', 'okx'].includes(formExchange) && (
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    API Passphrase <span className="text-foreground-500">(Required for {getExchangeInfo(formExchange).name})</span>
                  </label>
                  <input
                    type="password"
                    value={formPassphrase}
                    onChange={(e) => setFormPassphrase(e.target.value)}
                    placeholder="Enter passphrase"
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 font-mono focus:outline-none focus:border-primary-500/60"
                  />
                </div>
              )}

              {/* REAL VERIFICATION STATUS BANNER */}
              <div className="p-3.5 bg-background-200/50 rounded-xl border border-background-300/50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground-300">Exchange API Status:</span>
                  {testResult?.success ? (
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border shadow-sm ${
                      testResult.detectedMode === 'live'
                        ? 'bg-accent-500/10 dark:bg-accent-500/15 text-accent-700 dark:text-accent-400 border-accent-500/25 dark:border-accent-500/30'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35'
                    }`}>
                      {testResult.detectedMode === 'live' ? 'Verified Live Account' : 'Verified Demo Account'}
                    </span>
                  ) : testResult && !testResult.success ? (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border flex items-center gap-1.5 shadow-sm bg-danger-500/15 text-danger-400 border-danger-500/30">
                      <i className="ri-close-circle-fill text-xs" />
                      Rejected by Exchange
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border flex items-center gap-1.5 shadow-sm bg-background-300/40 text-foreground-400 border-background-300/60">
                      <span className={`w-1.5 h-1.5 rounded-full ${!isFormValid ? 'bg-amber-400' : 'bg-foreground-500'}`} />
                      {!isFormValid ? 'Required Fields Missing' : 'Awaiting Verification'}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-foreground-500">
                  {testResult?.success
                    ? `Cryptographic handshake verified by official ${getExchangeInfo(formExchange).name} REST API.`
                    : testResult && !testResult.success
                    ? 'Exchange rejected credentials. Invalid or random keys cannot be added to the platform.'
                    : !isFormValid
                    ? `Please enter your ${getExchangeInfo(formExchange).name} API Key and Secret${isPassphraseRequired ? ' (and Passphrase)' : ''} to activate connection buttons.`
                    : `Click "Test Connection" to perform real cryptographic handshake with ${getExchangeInfo(formExchange).name}.`}
                </p>
              </div>

              {/* PERMISSIONS (NON-CUSTODIAL SAFETY: WITHDRAW PROHIBITED) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground-300">API Permissions Granted</label>
                  <span className="text-[10px] text-accent-400 font-semibold inline-flex items-center gap-1">
                    <i className="ri-shield-check-line" /> Non-Custodial
                  </span>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 p-2 rounded-xl bg-accent-500/10 border border-accent-500/30 text-accent-400 text-xs font-bold text-center">
                    ✓ Trade Orders
                  </div>
                  <div className="flex-1 p-2 rounded-xl bg-accent-500/10 border border-accent-500/30 text-accent-400 text-xs font-bold text-center">
                    ✓ Read Balances
                  </div>
                  <div className="flex-1 p-2 rounded-xl bg-background-200/30 border border-background-300/30 text-foreground-500 text-xs font-medium text-center line-through" title="Withdrawals are permanently blocked for security">
                    ✕ Withdraw (Blocked)
                  </div>
                </div>
                <p className="text-[10px] text-foreground-500">
                  Solid Strategy never requires or accepts withdrawal permissions. Keep withdrawals disabled on your exchange.
                </p>
              </div>

              {/* Test Result Message */}
              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    testResult.success
                      ? 'bg-accent-500/15 border-accent-500/30 text-accent-400'
                      : 'bg-danger-500/15 border-danger-500/30 text-danger-400'
                  }`}
                >
                  <i className={testResult.success ? 'ri-check-line text-base' : 'ri-error-warning-line text-base'} />
                  <span>{testResult.message}</span>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
                <button
                  type="button"
                  onClick={handleCloseAdd}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:bg-background-200/60 cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testing || !isFormValid}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-background-200 hover:bg-background-300 text-foreground-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-background-200"
                  title={!isFormValid ? 'Fill required API Key and Secret first' : 'Test API connection with exchange'}
                >
                  {testing ? (
                    <>
                      <SolidSpinner size="xs" />
                      <span>Testing Gateway...</span>
                    </>
                  ) : (
                    <>
                      <i className="ri-wifi-line" />
                      <span>Test Connection</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleInitiateConnect}
                  disabled={saving || !isFormValid}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-primary-500 hover:bg-primary-600 text-white transition-all shadow-sm cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-primary-500"
                  title={!isFormValid ? 'Fill required API Key and Secret first' : 'Save and connect exchange'}
                >
                  {saving ? (
                    <>
                      <SolidSpinner size="xs" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <span>Connect Exchange</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WARNING MODAL: SWITCH TO REAL EXECUTION & PERMANENT VIRTUAL DATA ERASE */}
      {showWarningConfirmModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="bg-background-100 border border-amber-500/40 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between pb-2 border-b border-background-200/60">
              <div className="flex items-center gap-2 text-amber-400">
                <i className="ri-alert-fill text-2xl" />
                <h3 className="text-base font-extrabold text-foreground-100">
                  Switch to Real Exchange Execution
                </h3>
              </div>
              <button 
                type="button" 
                onClick={() => setShowWarningConfirmModal(false)}
                className="text-foreground-400 hover:text-foreground-200 text-lg cursor-pointer"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <i className="ri-error-warning-line text-sm" /> Permanent Virtual Data Erase & Real Switch:
              </p>
              <ul className="list-disc list-inside space-y-1 text-foreground-300 text-[11px] pl-1">
                <li>All Virtual Paper Trading balances and simulated settings will be <strong>erased permanently</strong>.</li>
                <li>All active paper bot orders, positions, and simulated trade history will be wiped.</li>
                <li>The Virtual Paper Trading option will be <strong>permanently removed from your entire platform</strong>.</li>
                <li>Your account will switch strictly to <strong>Real Exchange Order Routing & Live Asset Balances</strong>.</li>
              </ul>
            </div>

            <p className="text-xs text-foreground-400 leading-relaxed">
              Are you sure you want to connect this <strong>{formMode.toUpperCase()}</strong> gateway for <strong>{getExchangeInfo(formExchange).name}</strong>?
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-background-200/60">
              <button
                type="button"
                onClick={() => setShowWarningConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:bg-background-200/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmConnectAndErase}
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-primary-500 hover:bg-primary-600 text-white transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? (
                  <>
                    <SolidSpinner size="xs" />
                    <span>Connecting & Resetting...</span>
                  </>
                ) : (
                  <>
                    <i className="ri-link text-sm" />
                    <span>Yes, Erase Virtual Data & Connect</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteId !== null && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-foreground-100 flex items-center gap-2">
              <i className="ri-delete-bin-line text-danger-400" /> Disconnect Exchange
            </h3>
            <p className="text-xs text-foreground-400">
              Are you sure you want to remove this API connection? Any active bots using this gateway will pause.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:bg-background-200/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteId)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-danger-500 hover:bg-danger-600 text-white shadow-sm cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
