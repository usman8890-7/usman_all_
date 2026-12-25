'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { settingsApi } from '@/lib/api';
import { useTrading, type TradingMode } from '@/context/TradingContext';
import { useUserProfile } from '@/context/UserProfileContext';
import { triggerConfirm } from '@/context/ConfirmContext';
import { useAuthOptional } from '@/context/AuthContext';
import { MODE_OPTIONS } from '@/lib/tradingLabels';
import { RefreshCw, CheckCircle, XCircle, Wifi, RotateCcw, Shield } from 'lucide-react';
import { EXCHANGES, fmt } from '@/lib/utils';

interface ApiRiskPanelProps {
  settings?: {
    exchange?: string;
    connected?: boolean;
    has_keys?: boolean;
    has_testnet_keys?: boolean;
    has_live_keys?: boolean;
    saved_keys_status?: Record<string, Record<string, boolean>>;
    active_account?: string;
    accounts?: string[];
    account_masks?: Record<string, string>;
  };
  balance?: any;
  onRefresh: () => void;
}

const SS_FORM_KEY = 'api_panel_form';
const DUMMY_MASK = '••••••••••••••••';
type CredDraft = { api_key: string; secret: string; passphrase: string };

const getExchangeBg = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return 'rgba(243, 186, 47, 0.12)';
    case 'bybit': return 'rgba(255, 156, 0, 0.12)';
    case 'okx': return 'rgba(255, 255, 255, 0.08)';
    case 'bitget': return 'rgba(0, 240, 255, 0.12)';
    case 'kucoin': return 'rgba(0, 229, 117, 0.12)';
    case 'gate': return 'rgba(30, 86, 160, 0.12)';
    case 'mexc': return 'rgba(0, 180, 255, 0.12)';
    case 'coinbase': return 'rgba(0, 82, 255, 0.12)';
    default: return 'rgba(96, 165, 250, 0.12)';
  }
};

const getExchangeBorder = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return 'rgba(243, 186, 47, 0.35)';
    case 'bybit': return 'rgba(255, 156, 0, 0.35)';
    case 'okx': return 'rgba(255, 255, 255, 0.2)';
    case 'bitget': return 'rgba(0, 240, 255, 0.35)';
    case 'kucoin': return 'rgba(0, 229, 117, 0.35)';
    case 'gate': return 'rgba(30, 86, 160, 0.35)';
    case 'mexc': return 'rgba(0, 180, 255, 0.35)';
    case 'coinbase': return 'rgba(0, 82, 255, 0.35)';
    default: return 'rgba(96, 165, 250, 0.35)';
  }
};

const getExchangeGlow = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return 'rgba(243, 186, 47, 0.15)';
    case 'bybit': return 'rgba(255, 156, 0, 0.15)';
    case 'okx': return 'rgba(255, 255, 255, 0.05)';
    case 'bitget': return 'rgba(0, 240, 255, 0.15)';
    case 'kucoin': return 'rgba(0, 229, 117, 0.15)';
    case 'gate': return 'rgba(30, 86, 160, 0.15)';
    case 'mexc': return 'rgba(0, 180, 255, 0.15)';
    case 'coinbase': return 'rgba(0, 82, 255, 0.15)';
    default: return 'rgba(96, 165, 250, 0.15)';
  }
};

const EXCHANGE_LOGOS: Record<string, string> = {
  binance: 'https://coin-images.coingecko.com/markets/images/52/small/binance.jpg?1706864274',
  bybit: 'https://coin-images.coingecko.com/markets/images/698/small/bybit_spot.png?1706864649',
  okx: 'https://coin-images.coingecko.com/markets/images/96/small/WeChat_Image_20220117220452.png?1706864283',
  bitget: 'https://coin-images.coingecko.com/markets/images/540/small/2023-07-25_21.47.43.jpg?1706864507',
  kucoin: 'https://coin-images.coingecko.com/markets/images/61/small/kucoin.png?1706864282',
  gate: 'https://coin-images.coingecko.com/markets/images/60/small/Frame_1.png?1747795534',
  mexc: 'https://coin-images.coingecko.com/markets/images/409/small/164286be-32a5-4b58-978c-d072eea00eb9.jpeg?1775619316',
  coinbase: 'https://coin-images.coingecko.com/markets/images/23/small/Coinbase_Coin_Primary.png?1706864258',
};

const getExchangeIcon = (ex: string) => {
  const label = (ex || '').charAt(0).toUpperCase();
  const color = (() => {
    switch ((ex || '').toLowerCase()) {
      case 'binance': return '#f3ba2f';
      case 'bybit': return '#ff9c00';
      case 'okx': return '#ffffff';
      case 'bitget': return '#00f0ff';
      case 'kucoin': return '#00e575';
      case 'gate': return '#1e56a0';
      case 'mexc': return '#00b4ff';
      case 'coinbase': return '#0052ff';
      default: return '#60a5fa';
    }
  })();
  return <span style={{ color, fontWeight: 900, fontSize: 13, fontFamily: 'var(--font-display)' }}>{label}</span>;
};

function credsKey(getStorageKey: (k: string) => string, mode: TradingMode, exchange: string) {
  return getStorageKey(`api_creds_${mode}_${exchange}`);
}

export function ApiRiskPanel({ settings, balance, onRefresh }: ApiRiskPanelProps) {
  const {
    mode,
    marketType,
    displayBalance,
    setPaperBalance,
    paperBalance,
    setTradingMode,
    setMarketType,
    setExchange,
    clearUnsavedUi,
    allBalances,
    activeAccount,
    accounts,
    exchange,
  } = useTrading();
  const { activeProfile, getStorageKey } = useUserProfile();
  const auth = useAuthOptional();
  const isAuth = auth?.isAuthenticated ?? false;

  const [form, setForm] = useState({
    exchange: 'binance',
    api_key: '',
    secret: '',
    passphrase: '',
    risk_pct: '1.0',
    demo_balance: '',
    account_name: 'Default',
  });
  const [saving, setSaving] = useState(false);
  const [resettingPaper, setResettingPaper] = useState(false);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [showAccountsModal, setShowAccountsModal] = useState(false);
  const [msg, setMsg] = useState('');
  const prevModeRef = useRef<TradingMode>(mode);

  const [showManageModal, setShowManageModal] = useState(false);

  useEffect(() => {
    if (showManageModal) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [showManageModal]);
  const [allAccounts, setAllAccounts] = useState<{
    exchange: string;
    lane: string;
    account_name: string;
    is_active: boolean;
    mask: string;
  }[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  const fetchAllAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const { data } = await settingsApi.allConfiguredAccounts();
      setAllAccounts(data || []);
    } catch (err: any) {
      console.warn("Failed to fetch all configured accounts:", err);
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    if (showManageModal) {
      fetchAllAccounts();
    }
  }, [showManageModal, fetchAllAccounts]);

  const handleSwitchAccountExMode = async (ex: string, modeVal: string, accName: string) => {
    setSaving(true); setMsg('');
    try {
      await settingsApi.update({
        exchange: ex,
        mode: modeVal,
        market_type: marketType,
        switch_to_account: accName,
      });
      setMsg(`✓ Switched default to "${ex.toUpperCase()} (${modeVal.toUpperCase()}) - ${accName}"`);
      setExchange(ex);
      setTradingMode(modeVal as any);
      await onRefresh();
      setShowManageModal(false);
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccountInModal = async (ex: string, modeVal: string, accName: string) => {
    const confirmed = await triggerConfirm({
      title: 'Delete API Account',
      message: `Are you sure you want to delete the API account "${accName}" for ${ex.toUpperCase()} (${modeVal.toUpperCase()})?`,
      confirmText: 'Delete Account',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;
    setSaving(true);
    try {
      await settingsApi.update({
        exchange: ex,
        mode: modeVal,
        market_type: marketType,
        delete_account: accName,
      });
      await fetchAllAccounts();
      await onRefresh();
    } catch (e: any) {
      alert(`Delete failed: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const saveCredDraft = useCallback((m: TradingMode, ex: string, draft: CredDraft) => {
    if (m === 'paper') return;
    try { localStorage.setItem(credsKey(getStorageKey, m, ex), JSON.stringify(draft)); } catch { /* ignore */ }
  }, [getStorageKey]);

  const loadCredDraft = useCallback((m: TradingMode, ex: string): CredDraft => {
    if (m === 'paper') return { api_key: '', secret: '', passphrase: '' };
    try {
      const raw = localStorage.getItem(credsKey(getStorageKey, m, ex));
      if (raw) return JSON.parse(raw) as CredDraft;
    } catch { /* ignore */ }
    return { api_key: '', secret: '', passphrase: '' };
  }, [getStorageKey]);

  const updateForm = (updates: Partial<typeof form>) => {
    const next = { ...form, ...updates };
    setForm(next);
    try {
      sessionStorage.setItem(getStorageKey(SS_FORM_KEY), JSON.stringify({ exchange: next.exchange, risk_pct: next.risk_pct, demo_balance: next.demo_balance }));
    } catch { /* ignore */ }
    if (mode !== 'paper' && ('api_key' in updates || 'secret' in updates || 'passphrase' in updates)) {
      saveCredDraft(mode, next.exchange, { api_key: next.api_key, secret: next.secret, passphrase: next.passphrase });
    }
  };

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(getStorageKey(SS_FORM_KEY));
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm(f => ({ ...f, exchange: parsed.exchange || f.exchange, risk_pct: parsed.risk_pct || f.risk_pct, demo_balance: parsed.demo_balance || '' }));
      }
    } catch { /* ignore */ }
  }, [getStorageKey]);

  useEffect(() => {
    if (settings?.exchange) setForm(f => ({ ...f, exchange: settings.exchange! }));
  }, [settings?.exchange]);

  useEffect(() => {
    if (balance?.demo_balance != null) {
      setForm(f => ({ ...f, demo_balance: String(balance.demo_balance) }));
      setPaperBalance(Number(balance.demo_balance) || 0);
    }
  }, [balance?.demo_balance, setPaperBalance]);

  const prevModeMarket = useRef<{ mode: string | null, marketType: string | null }>({ mode: null, marketType: null });
  useEffect(() => {
    const prev = prevModeMarket.current;
    if (prev.mode !== mode || prev.marketType !== marketType) {
      const val = allBalances[mode]?.[marketType] ?? (mode === 'paper' ? paperBalance : 0);
      setForm(f => ({ ...f, demo_balance: String(val) }));
      prevModeMarket.current = { mode, marketType };
    }
  }, [mode, marketType, allBalances, paperBalance]);

  // Load credentials draft when mode, exchange, or activeProfile changes
  useEffect(() => {
    setIsAddingNew(false);

    const prev = prevModeRef.current;
    if (prev !== mode && prev !== 'paper') {
      const saveKey = form.api_key === DUMMY_MASK ? '' : form.api_key;
      const saveSecret = form.secret === DUMMY_MASK ? '' : form.secret;
      const savePassphrase = form.passphrase === DUMMY_MASK ? '' : form.passphrase;
      saveCredDraft(prev, form.exchange, { api_key: saveKey, secret: saveSecret, passphrase: savePassphrase });
    }

    const loaded = loadCredDraft(mode, form.exchange);
    const hasKeysOnServer = !!(settings as any)?.saved_keys_status?.[form.exchange]?.[mode];
          
    const apiKeyVal = loaded.api_key || (hasKeysOnServer ? DUMMY_MASK : '');
    const secretVal = loaded.secret || (hasKeysOnServer ? DUMMY_MASK : '');
    const passphraseVal = loaded.passphrase || (hasKeysOnServer && ['okx', 'kucoin', 'bitget'].includes(form.exchange) ? DUMMY_MASK : '');

    setForm(f => ({
      ...f,
      api_key: apiKeyVal,
      secret: secretVal,
      passphrase: passphraseVal,
      account_name: (settings as any)?.active_account || 'Default'
    }));

    prevModeRef.current = mode;
  }, [mode, form.exchange, activeProfile.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const serverHasKeysForMode = !!(settings as any)?.saved_keys_status?.[form.exchange]?.[mode];

  const connected = mode === 'paper' ? true : !!(settings?.connected && settings?.has_keys);
  const showBalanceBlock = mode === 'paper' ? true : connected && settings?.has_keys && displayBalance.showLive;

  const handleSave = async () => {
    setSaving(true); setMsg('');
    try {
      const apiKeyVal = form.api_key === DUMMY_MASK ? '' : form.api_key.trim();
      const secretVal = form.secret === DUMMY_MASK ? '' : form.secret.trim();
      const passphraseVal = form.passphrase === DUMMY_MASK ? '' : form.passphrase.trim();

      const hasNewCreds = !!(apiKeyVal || secretVal);
      if (mode !== 'paper' && !hasNewCreds && !serverHasKeysForMode) {
        throw new Error('API Key and Secret Key are required for Demo Trading and Real Live Trading.');
      }
      await settingsApi.update({
        exchange: form.exchange,
        api_key: apiKeyVal ? apiKeyVal : undefined,
        secret: secretVal ? secretVal : undefined,
        passphrase: passphraseVal ? passphraseVal : undefined,
        mode,
        market_type: marketType,
        account_name: form.account_name,
      });
      if (mode === 'paper') {
        const amt = parseFloat(form.demo_balance);
        const finalAmt = isNaN(amt) ? 0 : Math.max(0, amt);
        setPaperBalance(finalAmt);
        await settingsApi.setDemoBalance(Math.max(finalAmt, 0.001));
      } else {
        const saveKey = form.api_key === DUMMY_MASK ? '' : form.api_key;
        const saveSecret = form.secret === DUMMY_MASK ? '' : form.secret;
        const savePassphrase = form.passphrase === DUMMY_MASK ? '' : form.passphrase;
        saveCredDraft(mode, form.exchange, { api_key: saveKey, secret: saveSecret, passphrase: savePassphrase });
      }
      clearUnsavedUi();
      setIsAddingNew(false);
      setMsg('✓ Saved & connected');
      await onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchAccount = async (accName: string) => {
    setSaving(true); setMsg('');
    try {
      await settingsApi.update({
        exchange: form.exchange,
        mode,
        market_type: marketType,
        switch_to_account: accName,
      });
      setMsg(`✓ Switched to account "${accName}"`);
      await onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveActiveAccount = async () => {
    const accName = activeAccount || 'Default';
    const confirmed = await triggerConfirm({
      title: 'Remove API Account',
      message: `Are you sure you want to remove the API account "${accName}" for ${form.exchange.toUpperCase()}?`,
      confirmText: 'Remove Account',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;
    setSaving(true); setMsg('');
    try {
      await settingsApi.update({
        exchange: form.exchange,
        mode,
        market_type: marketType,
        delete_account: accName,
      });
      if (mode !== 'paper') {
        try { localStorage.removeItem(credsKey(getStorageKey, mode, form.exchange)); } catch {}
      }
      setForm(f => ({ ...f, api_key: '', secret: '', passphrase: '' }));
      setIsAddingNew(false);
      setMsg(`✓ API account "${accName}" removed and disconnected`);
      await onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNamedAccount = async (accName: string) => {
    const confirmed = await triggerConfirm({
      title: 'Delete API Account',
      message: `Are you sure you want to delete the API account "${accName}" for ${form.exchange.toUpperCase()}?`,
      confirmText: 'Delete Account',
      cancelText: 'Cancel',
      type: 'danger',
    });
    if (!confirmed) return;
    setSaving(true); setMsg('');
    try {
      await settingsApi.update({
        exchange: form.exchange,
        mode,
        market_type: marketType,
        delete_account: accName,
      });
      if (mode !== 'paper' && accName === activeAccount) {
        try { localStorage.removeItem(credsKey(getStorageKey, mode, form.exchange)); } catch {}
      }
      setForm(f => ({ ...f, api_key: '', secret: '', passphrase: '' }));
      setIsAddingNew(false);
      setMsg(`✓ API account "${accName}" deleted successfully`);
      if (accName === activeAccount) {
        setShowAccountsModal(false);
      }
      await onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveKeys = async () => {
    await handleRemoveActiveAccount();
  };

  const handleResetPaper = async () => {
    setResettingPaper(true);
    try {
      await settingsApi.setDemoBalance(0.001);
      setPaperBalance(0);
      setForm(f => ({ ...f, demo_balance: '' }));
      try { sessionStorage.removeItem(SS_FORM_KEY); } catch { /* ignore */ }
      setMsg('✓ Paper balance reset — enter new amount and save');
      await onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setResettingPaper(false);
    }
  };

  const handlePaperBalanceChange = (val: string) => {
    updateForm({ demo_balance: val });
    const n = parseFloat(val);
    if (!Number.isNaN(n) && n >= 0) setPaperBalance(n);
  };

  const handleModeSelect = (next: TradingMode) => {
    if (mode !== 'paper') {
      const saveKey = form.api_key === DUMMY_MASK ? '' : form.api_key;
      const saveSecret = form.secret === DUMMY_MASK ? '' : form.secret;
      const savePassphrase = form.passphrase === DUMMY_MASK ? '' : form.passphrase;
      saveCredDraft(mode, form.exchange, { api_key: saveKey, secret: saveSecret, passphrase: savePassphrase });
    }
    const loaded = loadCredDraft(next, form.exchange);
    const hasKeysOnServer = !!(settings as any)?.saved_keys_status?.[form.exchange]?.[next];
          
    const apiKeyVal = loaded.api_key || (hasKeysOnServer ? DUMMY_MASK : '');
    const secretVal = loaded.secret || (hasKeysOnServer ? DUMMY_MASK : '');
    const passphraseVal = loaded.passphrase || (hasKeysOnServer && form.exchange === 'okx' ? DUMMY_MASK : '');

    setForm(f => ({ ...f, api_key: apiKeyVal, secret: secretVal, passphrase: passphraseVal }));
    prevModeRef.current = next;
    setTradingMode(next);
  };

  const modeConfig: Record<string, { color: string; bg: string; border: string }> = {
    paper:   { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)',  border: 'rgba(245,158,11,0.35)' },
    testnet: { color: '#60a5fa', bg: 'rgba(96,165,250,0.1)',  border: 'rgba(96,165,250,0.35)' },
    live:    { color: '#10b981', bg: 'rgba(16,185,129,0.1)',   border: 'rgba(16,185,129,0.35)'  },
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', position: 'relative' }}>
      {/* If not authenticated, overlay a beautiful glassmorphism lock screen */}
      {!isAuth && (
        <div className="auth-lock-overlay" style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.55)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          textAlign: 'center',
        }}>
          {/* Padlock Icon & Description */}
          <div style={{
            width: 44, height: 44, borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: 12,
            boxShadow: '0 0 16px rgba(239, 68, 68, 0.25)',
          }}>
            <Shield size={20} color="var(--loss)" />
          </div>
          <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-bright)', marginBottom: 6 }}>
            Authentication Required
          </h4>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 280, lineHeight: 1.5, marginBottom: 16 }}>
            Sign up or Log in to unlock live, paper, and demo trading bot deployment, real-time portfolio management, and API configurations.
          </p>
          <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 220 }}>
            <a href="/auth/login" style={{ flex: 1, textDecoration: 'none' }}>
              <button type="button" className="btn btn-accent btn-sm" style={{ width: '100%', justifyContent: 'center', fontSize: 11 }}>
                Log In
              </button>
            </a>
            <a href="/auth/signup" style={{ flex: 1, textDecoration: 'none' }}>
              <button type="button" className="btn btn-sm" style={{ width: '100%', justifyContent: 'center', fontSize: 11, background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                Sign Up
              </button>
            </a>
          </div>
        </div>
      )}
      {/* ── Header ── */}
      <div style={{
        padding: '12px 14px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--bg-secondary)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Dynamic Exchange Logo */}
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: getExchangeBg(form.exchange),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `1px solid ${getExchangeBorder(form.exchange)}`,
            boxShadow: `0 0 10px ${getExchangeGlow(form.exchange)}`,
            transition: 'all 0.3s ease',
            overflow: 'hidden',
          }}>
            {EXCHANGE_LOGOS[form.exchange.toLowerCase()] ? (
              <img
                src={EXCHANGE_LOGOS[form.exchange.toLowerCase()]}
                alt={form.exchange}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              getExchangeIcon(form.exchange)
            )}
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-bright)', display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1 }}>
              <span style={{ textTransform: 'uppercase' }}>
                {mode === 'paper' ? 'Paper' : form.exchange}
              </span>
              <span style={{
                fontSize: 8,
                padding: '2px 6px',
                borderRadius: 4,
                fontWeight: 900,
                background: mode === 'live' ? 'rgba(16,185,129,0.15)' : mode === 'testnet' ? 'rgba(96,165,250,0.15)' : 'rgba(245,158,11,0.15)',
                color: mode === 'live' ? '#10b981' : mode === 'testnet' ? 'var(--accent)' : 'var(--warning)',
                border: `1px solid ${mode === 'live' ? 'rgba(16,185,129,0.3)' : mode === 'testnet' ? 'rgba(96,165,250,0.3)' : 'rgba(245,158,11,0.3)'}`,
              }}>
                ACTIVE
              </span>
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 3, fontWeight: 600 }}>
              {mode === 'paper' ? 'Simulated Trading' : activeAccount || 'Default'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{
            width: 6, height: 6, borderRadius: '50%',
            background: connected ? 'var(--profit)' : 'var(--loss)',
            boxShadow: connected ? '0 0 8px var(--profit)' : '0 0 8px var(--loss)',
          }} />
          <span style={{
            fontSize: 9, fontWeight: 900, letterSpacing: '0.06em',
            color: connected ? 'var(--profit)' : 'var(--loss)',
          }}>
            {connected ? 'CONNECTED' : 'OFFLINE'}
          </span>
        </div>
      </div>

      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>

        {/* Key status badges */}
        {(settings?.has_testnet_keys || settings?.has_live_keys) && (
          <div style={{ display: 'flex', gap: 6 }}>
            {settings?.has_testnet_keys && (
              <span style={{
                fontSize: 9, padding: '3px 8px', borderRadius: 20, fontWeight: 800,
                background: 'rgba(96,165,250,0.1)', color: 'var(--accent)',
                border: '1px solid rgba(96,165,250,0.3)',
              }}>✓ Demo Keys Saved</span>
            )}
            {settings?.has_live_keys && (
              <span style={{
                fontSize: 9, padding: '3px 8px', borderRadius: 20, fontWeight: 800,
                background: 'rgba(34,197,94,0.1)', color: 'var(--profit)',
                border: '1px solid rgba(34,197,94,0.3)',
              }}>✓ Live Keys Saved</span>
            )}
          </div>
        )}

        {/* Exchange */}
        <div>
          <label className="label">Exchange</label>
          <select
            className="input"
            value={form.exchange}
            onChange={(e) => {
              const nextEx = e.target.value;
              updateForm({ exchange: nextEx });
              setExchange(nextEx);
            }}
          >
            {EXCHANGES.map((ex) => (
              <option key={ex} value={ex}>{ex.charAt(0).toUpperCase() + ex.slice(1)}</option>
            ))}
          </select>
        </div>

        {/* Trading Mode */}
        <div>
          <label className="label">Trading Mode</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {MODE_OPTIONS.map((opt) => {
              const cfg = modeConfig[opt.value] || {};
              const isActive = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleModeSelect(opt.value as TradingMode)}
                  style={{
                    padding: '6px 4px', borderRadius: 8, cursor: 'pointer',
                    background: isActive ? cfg.bg : 'var(--bg-input)',
                    color: isActive ? cfg.color : 'var(--text-muted)',
                    border: `1px solid ${isActive ? cfg.border : 'var(--border-color)'}`,
                    fontSize: 10, fontWeight: 800, letterSpacing: '0.02em',
                    transition: 'all 0.15s',
                    boxShadow: isActive ? `0 0 12px ${cfg.bg}` : 'none',
                  }}
                >
                  {opt.icon} {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Market Type */}
        <div>
          <label className="label">Market Type</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {(['spot', 'futures'] as const).map((mt) => {
              const isActive = marketType === mt;
              return (
                <button
                  key={mt}
                  type="button"
                  onClick={() => setMarketType(mt)}
                  style={{
                    padding: '6px', borderRadius: 8, cursor: 'pointer',
                    background: isActive ? 'var(--accent-dim)' : 'var(--bg-input)',
                    color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                    border: `1px solid ${isActive ? 'var(--border-accent)' : 'var(--border-color)'}`,
                    fontSize: 11, fontWeight: 800, textTransform: 'uppercase',
                    letterSpacing: '0.04em', transition: 'all 0.15s',
                  }}
                >
                  {mt === 'spot' ? '🟢 Spot' : '⚡ Futures'}
                </button>
              );
            })}
          </div>
        </div>

        {/* API Keys (Demo / Live) */}
        {mode !== 'paper' && (
          <>
            {serverHasKeysForMode && !isAddingNew ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <label className="label" style={{ margin: 0 }}>API Connections</label>
                    <button
                      type="button"
                      onClick={() => setShowManageModal(true)}
                      style={{
                        fontSize: 8.5,
                        fontWeight: 800,
                        color: 'var(--accent)',
                        background: 'var(--accent-dim)',
                        border: '1px solid var(--border-accent)',
                        padding: '1px 6px',
                        borderRadius: 4,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'var(--accent)';
                        e.currentTarget.style.color = '#fff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'var(--accent-dim)';
                        e.currentTarget.style.color = 'var(--accent)';
                      }}
                    >
                      Manage
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingNew(true);
                      const modeLabel = mode === 'testnet' ? 'Demo' : 'Live';
                      const exLabel = form.exchange.charAt(0).toUpperCase() + form.exchange.slice(1);
                      setForm(f => ({ ...f, api_key: '', secret: '', passphrase: '', account_name: `${exLabel} ${modeLabel} - Account ${accounts.length + 1}` }));
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: '2px 6px',
                      borderRadius: 4,
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--accent-dim)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                  >
                    + Add API
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {accounts.map((acc) => {
                    const isActive = acc === (activeAccount || 'Default');
                    return (
                      <div
                        key={acc}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: isActive ? 'rgba(16, 185, 129, 0.03)' : 'var(--bg-input)',
                          border: `1px solid ${isActive ? 'rgba(16, 185, 129, 0.25)' : 'var(--border-color)'}`,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                          <div style={{
                            width: 6, height: 6, borderRadius: '50%',
                            background: isActive ? '#10B981' : 'rgba(255,255,255,0.2)',
                            boxShadow: isActive ? '0 0 6px #10B981' : 'none',
                            flexShrink: 0,
                          }} />
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: isActive ? 'var(--text-bright)' : 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                              {acc}
                            </span>
                            {settings?.account_masks?.[acc] && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                                <span style={{
                                  fontSize: 9.5,
                                  fontWeight: 700,
                                  color: '#10B981',
                                  background: 'rgba(16, 185, 129, 0.08)',
                                  border: '1px solid rgba(16, 185, 129, 0.2)',
                                  padding: '1px 5px',
                                  borderRadius: 4,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3
                                }}>
                                  <CheckCircle size={8} color="#10B981" />
                                  Successfully Configured
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                          {isActive ? (
                            <span style={{
                              fontSize: 9,
                              fontWeight: 900,
                              color: '#10B981',
                              border: '1px solid rgba(16, 185, 129, 0.4)',
                              padding: '2px 6px',
                              borderRadius: 4,
                              background: 'rgba(16, 185, 129, 0.1)',
                              textTransform: 'uppercase',
                              letterSpacing: '0.04em'
                            }}>
                              Default
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSwitchAccount(acc)}
                              style={{
                                background: 'var(--bg-secondary)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-primary)',
                                cursor: 'pointer',
                                padding: '3px 8px',
                                borderRadius: 4,
                                fontSize: 9,
                                fontWeight: 800,
                                transition: 'all 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'var(--accent-dim)';
                                e.currentTarget.style.borderColor = 'var(--border-accent)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'var(--bg-secondary)';
                                e.currentTarget.style.borderColor = 'var(--border-color)';
                              }}
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteNamedAccount(acc);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              padding: '4px 6px',
                              borderRadius: 4,
                              fontSize: 9,
                              fontWeight: 700,
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.stopPropagation();
                              e.currentTarget.style.color = 'var(--loss)';
                              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)';
                            }}
                            onMouseLeave={(e) => {
                              e.stopPropagation();
                              e.currentTarget.style.color = 'var(--text-muted)';
                              e.currentTarget.style.background = 'none';
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="label">Account Name</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. Main, Subaccount 1..."
                    value={form.account_name}
                    onChange={(e) => updateForm({ account_name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">API Key <span style={{ opacity: 0.6 }}>({mode === 'testnet' ? 'Demo' : 'Live'})</span></label>
                  <input
                    type="password"
                    className="input"
                    placeholder={serverHasKeysForMode && !form.api_key ? 'Saved on server — enter to replace' : 'Enter API key...'}
                    value={form.api_key}
                    onFocus={() => {
                      if (form.api_key === DUMMY_MASK) updateForm({ api_key: '' });
                    }}
                    onChange={(e) => updateForm({ api_key: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Secret Key</label>
                  <input
                    type="password"
                    className="input"
                    placeholder={serverHasKeysForMode && !form.secret ? 'Saved on server — enter to replace' : 'Enter secret...'}
                    value={form.secret}
                    onFocus={() => {
                      if (form.secret === DUMMY_MASK) updateForm({ secret: '' });
                    }}
                    onChange={(e) => updateForm({ secret: e.target.value })}
                  />
                </div>
                {['okx', 'kucoin', 'bitget'].includes(form.exchange) && (
                  <div>
                    <label className="label">Passphrase</label>
                    <input
                      type="password"
                      className="input"
                      placeholder="Enter passphrase..."
                      value={form.passphrase}
                      onFocus={() => {
                        if (form.passphrase === DUMMY_MASK) updateForm({ passphrase: '' });
                      }}
                      onChange={(e) => updateForm({ passphrase: e.target.value })}
                    />
                  </div>
                )}
                {serverHasKeysForMode && !form.api_key && !form.secret && (
                  <p style={{ fontSize: 10, color: 'var(--profit)' }}>
                    ✓ {mode === 'testnet' ? 'Demo' : 'Live'} API keys saved — Save & Connect without re-typing.
                  </p>
                )}
              </>
            )}
          </>
        )}

        {/* Paper Balance */}
        {mode === 'paper' && (
          <div>
            <label className="label">Virtual Balance (USDT)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                className="input"
                placeholder="e.g. 1000, 5000..."
                value={form.demo_balance}
                min="1"
                onChange={(e) => handlePaperBalanceChange(e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                id="paper-reset-btn-dashboard"
                onClick={handleResetPaper}
                disabled={resettingPaper}
                title="Reset paper balance"
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '8px 12px', borderRadius: 8,
                  background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                  color: 'var(--text-muted)', fontSize: 10, fontWeight: 700,
                  cursor: resettingPaper ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
                  transition: 'all 0.15s',
                }}
              >
                <RotateCcw size={11} />
                {resettingPaper ? '...' : 'Reset'}
              </button>
            </div>
          </div>
        )}


        {/* Save Button / Action row */}
        {(mode === 'paper' || !serverHasKeysForMode || isAddingNew) && (
          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
            {isAddingNew && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setIsAddingNew(false);
                  const loaded = loadCredDraft(mode, form.exchange);
                  const apiKeyVal = loaded.api_key || (serverHasKeysForMode ? DUMMY_MASK : '');
                  const secretVal = loaded.secret || (serverHasKeysForMode ? DUMMY_MASK : '');
                  const passphraseVal = loaded.passphrase || (serverHasKeysForMode && form.exchange === 'okx' ? DUMMY_MASK : '');
                  setForm(f => ({ ...f, api_key: apiKeyVal, secret: secretVal, passphrase: passphraseVal }));
                }}
                style={{ flex: 1, justifyContent: 'center', background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
              style={{ flex: isAddingNew ? 2 : undefined, width: isAddingNew ? undefined : '100%', justifyContent: 'center' }}
            >
              {saving
                ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Connecting...</>
                : <><Wifi size={13} /> Save & Connect</>}
            </button>
          </div>
        )}

        {/* Message */}
        {msg && (
          <div style={{
            fontSize: 11, padding: '8px 12px', borderRadius: 8, fontWeight: 600,
            background: msg.startsWith('✓') ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
            color: msg.startsWith('✓') ? 'var(--profit)' : 'var(--loss)',
            border: `1px solid ${msg.startsWith('✓') ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
          }}>
            {msg}
          </div>
        )}

        {/* Balance Block */}
        {showBalanceBlock && (
          <div style={{
            padding: '12px 14px',
            background: 'var(--bg-secondary)',
            borderRadius: 10,
            border: '1px solid var(--border-color)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {displayBalance.showLive ? 'Total Equity' : 'Total Balance'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--accent)' }}>
                {fmt.usdPlain(displayBalance.total)}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {displayBalance.showLive ? 'Available Capital' : 'Available to Trade'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--profit)' }}>
                {fmt.usdPlain(displayBalance.free)}
              </span>
            </div>
            {mode === 'paper' && (
              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 8, borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
                Paper trading virtual balance — reconciled with active bot allocations
              </p>
            )}
          </div>
        )}
        {!showBalanceBlock && mode !== 'paper' && (
          <p style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            Save & Connect with {mode === 'testnet' ? 'Demo' : 'Live'} API keys to load your exchange balance.
          </p>
        )}
      </div>

      {/* ── Manage API Configurations Modal Popup ── */}
      {showManageModal && (
        <div 
          onClick={() => setShowManageModal(false)}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(7, 11, 20, 0.85)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 16px',
            overflowY: 'auto',
            animation: 'fade-in 0.2s ease',
          }}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              width: '100%',
              maxWidth: 640,
              height: 'auto',
              maxHeight: 'calc(100vh - 80px)',
              margin: 'auto',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 0 60px rgba(0, 0, 0, 0.6)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 24px',
              borderBottom: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
            }}>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                  Manage API Configurations
                </h3>
                <p style={{ fontSize: 9.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                  Manage multiple API keys and select primary active account
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManageModal(false)}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  borderRadius: '50%',
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: 10,
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>

            {/* Content Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {loadingAccounts ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: 10 }}>
                  <RefreshCw size={24} className="spin" style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Loading credentials list...</span>
                </div>
              ) : allAccounts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 11 }}>
                  No API configurations found. Add API keys first.
                </div>
              ) : (
                allAccounts.map((item) => {
                  const logoUrl = EXCHANGE_LOGOS[item.exchange.toLowerCase()];
                  const isItemActive =
                    item.exchange.toLowerCase() === exchange.toLowerCase() &&
                    item.lane === (mode === 'testnet' ? 'testnet' : mode === 'live' ? 'live' : '') &&
                    item.account_name === activeAccount;
                  return (
                    <div
                      key={`${item.exchange}-${item.lane}-${item.account_name}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: isItemActive ? 'rgba(16, 185, 129, 0.03)' : 'var(--bg-input)',
                        border: `1px solid ${isItemActive ? 'rgba(16, 185, 129, 0.25)' : 'var(--border-color)'}`,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {/* Logo + Name Info */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                        <div style={{
                          width: 28, height: 28, borderRadius: 6,
                          background: 'var(--bg-secondary)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          border: '1px solid var(--border-color)',
                          overflow: 'hidden',
                          flexShrink: 0
                        }}>
                          {logoUrl ? (
                            <img src={logoUrl} alt={item.exchange} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <span style={{ fontSize: 10, fontWeight: 900 }}>{item.exchange.substring(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: 'var(--text-primary)' }}>
                              {item.exchange}
                            </span>
                            <span style={{
                              fontSize: 7.5,
                              fontWeight: 900,
                              padding: '1px 4px',
                              borderRadius: 3,
                              background: item.lane === 'live' ? 'rgba(239,68,68,0.15)' : 'rgba(96,165,250,0.15)',
                              color: item.lane === 'live' ? 'var(--loss)' : 'var(--accent)',
                              textTransform: 'uppercase',
                              border: `1px solid ${item.lane === 'live' ? 'rgba(239,68,68,0.3)' : 'rgba(96,165,250,0.3)'}`
                            }}>
                              {item.lane === 'live' ? 'Live' : 'Demo'}
                            </span>
                          </div>
                          <span style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>
                            {item.account_name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                            <span style={{
                              fontSize: 9,
                              fontWeight: 700,
                              color: '#10B981',
                              background: 'rgba(16, 185, 129, 0.08)',
                              border: '1px solid rgba(16, 185, 129, 0.2)',
                              padding: '1px 4px',
                              borderRadius: 4,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 2.5
                            }}>
                              <CheckCircle size={7.5} color="#10B981" />
                              Configured
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {isItemActive ? (
                          <span style={{
                            fontSize: 9,
                            fontWeight: 900,
                            color: '#10B981',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            padding: '2.5px 6px',
                            borderRadius: 4,
                            background: 'rgba(16, 185, 129, 0.1)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em'
                          }}>
                            Primary Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSwitchAccountExMode(item.exchange, item.lane === 'live' ? 'live' : 'testnet', item.account_name)}
                            style={{
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-primary)',
                              cursor: 'pointer',
                              padding: '3px 8px',
                              borderRadius: 4,
                              fontSize: 9,
                              fontWeight: 800,
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'var(--accent-dim)';
                              e.currentTarget.style.borderColor = 'var(--border-accent)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'var(--bg-secondary)';
                              e.currentTarget.style.borderColor = 'var(--border-color)';
                            }}
                          >
                            Set Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAccountInModal(item.exchange, item.lane, item.account_name)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                            padding: '4px 6px',
                            borderRadius: 4,
                            fontSize: 9,
                            fontWeight: 700,
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = 'var(--loss)';
                            e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = 'var(--text-muted)';
                            e.currentTarget.style.background = 'none';
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              display: 'flex',
              justifyContent: 'flex-end',
            }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowManageModal(false)}
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
