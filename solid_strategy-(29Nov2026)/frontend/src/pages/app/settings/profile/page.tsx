import { useState, useEffect, useRef } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useUserPlan } from '@/hooks/useUserPlan';
import { useAuth } from '@/context/AuthContext';
import { Link } from 'react-router-dom';
import SolidSpinner from '@/components/common/SolidSpinner';
import { useToast } from '@/context/ToastContext';
import {
  loadUnifiedConnections,
  saveUnifiedConnections,
} from '@/hooks/useExchangeConnections';

const PLAN_LABELS: Record<string, string> = {
  free: 'Free Plan',
  trial: 'Trial Plan',
  basic: 'Basic Plan',
  starter: 'Starter Plan',
  plus: 'Plus Plan',
  pro: 'Pro Plan',
  business: 'Business Plan',
  elite: 'Elite Plan',
  enterprise: 'Enterprise Plan',
};

const PROFILE_STORAGE_KEY = 'ss_trader_pure_profile_v4';

interface PureProfileData {
  bio: string;
  timezone: string;
  currency: string;
  publicLeaderboard: boolean;
  publicHandle: string;
  showWinRate: boolean;
  showNetGain: boolean;
}

interface StoredExchangeConnection {
  id: string | number;
  exchange: string;
  label: string;
  mode: string;
  is_active: boolean;
  is_primary?: boolean;
  api_key_encrypted?: string;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const { displayName, userEmail, userInitials, currentPlan, updateUserName } = useUserPlan();
  
  const initialName = user?.username || displayName || 'Owner';
  const initialEmail = user?.email || userEmail || 'owner@solid-strategy.com';
  const uid = user?.id ? String(user.id).padStart(8, '0') : '89410293';

  // Dynamic Page Title based on role
  const roleTitle = user?.role 
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase() 
    : 'Trader';
  const dynamicPageTitle = `${roleTitle} Profile`;

  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangeStatus, setEmailChangeStatus] = useState<string | null>(null);

  const [profile, setProfile] = useState<PureProfileData>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      bio: 'Systematic quantitative trader executing Refined Structure Concept (RSC) and Double Bottom reversal strategies.',
      timezone: 'UTC+5 (PKT)',
      currency: 'USD ($)',
      publicLeaderboard: true,
      publicHandle: user?.username ? `@${user.username}` : '@owner',
      showWinRate: true,
      showNetGain: true,
    };
  });

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatar || null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Read unified connected exchanges (synced across Dashboard, Signals, Profile & Wallet)
  const [connectedExchanges, setConnectedExchanges] = useState<StoredExchangeConnection[]>(() => {
    return loadUnifiedConnections() as unknown as StoredExchangeConnection[];
  });

  useEffect(() => {
    const syncConnections = () => {
      setConnectedExchanges(loadUnifiedConnections() as unknown as StoredExchangeConnection[]);
    };
    window.addEventListener('storage', syncConnections);
    window.addEventListener('exchange_connections_changed', syncConnections);
    return () => {
      window.removeEventListener('storage', syncConnections);
      window.removeEventListener('exchange_connections_changed', syncConnections);
    };
  }, []);

  const handleSetPrimaryFromProfile = (id: string | number) => {
    const target = connectedExchanges.find((c) => String(c.id) === String(id));
    const normalized = saveUnifiedConnections(connectedExchanges as any, String(id));
    setConnectedExchanges(normalized as unknown as StoredExchangeConnection[]);
    if (target) {
      toast.success(
        `${target.label || target.exchange.toUpperCase()} set as Primary Gateway across Dashboard, Signals & Wallet!`,
        'Primary Gateway Updated'
      );
    }
  };

  useEffect(() => {
    if (user?.username) {
      setName(user.username);
    }
    if (user?.email) {
      setEmail(user.email);
    }
  }, [user]);

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(uid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('Image file size must be less than 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    setSaving(true);
    updateUserName(name);
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    setTimeout(() => {
      setSaving(false);
      setSaved(true);
      toast.success('Profile and identity settings saved successfully!', 'Settings Saved');
      setTimeout(() => setSaved(false), 2500);
    }, 600);
  };

  const handleRequestEmailChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmailInput.trim() || !newEmailInput.includes('@')) {
      alert('Please enter a valid email address');
      return;
    }
    setEmailChangeStatus('Verification email dispatched! Please confirm from your inbox.');
    setEmail(newEmailInput.trim());
    setTimeout(() => {
      setShowEmailModal(false);
      setEmailChangeStatus(null);
      setNewEmailInput('');
    }, 2500);
  };

  const planText = PLAN_LABELS[currentPlan] || 'Elite Plan';

  return (
    <AppLayout>
      <div className="animate-fade-in w-full max-w-6xl mx-auto space-y-6 pb-20">
        
        {/* Header Breadcrumb & Dynamic Title & Top-Right Save Changes Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground-400 mb-1">
              <Link to="/app/settings/profile" className="hover:text-primary-400 transition-colors inline-flex items-center gap-1">
                <i className="ri-settings-4-line text-sm" /> Settings
              </Link>
              <span>/</span>
              <span className="text-foreground-200">Profile</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground-50 tracking-tight">
                {dynamicPageTitle}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-500/15 text-accent-400 border border-accent-500/20 inline-flex items-center gap-1">
                <i className="ri-verified-badge-fill text-xs" /> Verified Institutional
              </span>
            </div>
            <p className="text-xs sm:text-sm text-foreground-400 mt-1">
              Manage your personal identity, credentials, and public leaderboard visibility
            </p>
          </div>

          {/* TOP-RIGHT SAVE CHANGES ACTION BUTTON */}
          <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
            <button
              onClick={handleSave}
              disabled={saving}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md whitespace-nowrap active:scale-[0.98] ${
                saving
                  ? 'bg-primary-500/70 text-white opacity-60 cursor-not-allowed pointer-events-none'
                  : saved
                  ? 'bg-accent-500 text-white shadow-accent-500/25 cursor-default'
                  : 'bg-primary-500 text-white hover:bg-primary-600 shadow-primary-500/25 cursor-pointer'
              }`}
            >
              {saving ? (
                <>
                  <SolidSpinner size="xs" />
                  <span>Saving Changes...</span>
                </>
              ) : saved ? (
                <>
                  <i className="ri-check-line text-base font-bold" />
                  <span>Saved Successfully!</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-base font-bold" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 1. Trader Identity & Account Overview Card */}
        <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 relative z-10 w-full">
            <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
              
              {/* Avatar with Upload Trigger */}
              <div className="relative flex-shrink-0 group">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarChange}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  title="Click to upload custom avatar"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-primary-500/30 via-accent-500/20 to-background-300/40 border border-primary-500/30 flex items-center justify-center shadow-inner cursor-pointer overflow-hidden relative"
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xl sm:text-3xl font-black text-primary-400 font-heading">
                      {userInitials || name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-semibold">
                    <i className="ri-camera-line text-base mb-0.5" />
                    <span>Upload</span>
                  </div>
                </div>

                <div className="absolute -bottom-1 -right-1 flex items-center justify-center pointer-events-none">
                  <span className="relative flex h-3.5 w-3.5 sm:h-4 sm:w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 sm:h-4 sm:w-4 bg-accent-500 border-2 border-background-100" />
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg md:text-xl font-bold text-foreground-50 tracking-tight truncate">
                    {name}
                  </h2>
                  <span className="px-2.5 py-0.5 text-[11px] font-bold bg-primary-500/15 text-primary-400 rounded-lg border border-primary-500/25">
                    {planText}
                  </span>
                  <Link
                    to="/app/settings/billing"
                    className="text-[11px] font-semibold text-accent-400 hover:text-accent-300 transition-colors inline-flex items-center gap-0.5"
                  >
                    Upgrade Plan <i className="ri-arrow-right-up-line" />
                  </Link>
                </div>

                <p className="text-xs text-foreground-400 font-medium truncate">
                  {email}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-mono text-foreground-400 bg-background-200/50 px-2 py-0.5 rounded-md border border-background-300/40">
                    UID: #{uid}
                  </span>
                  <button
                    onClick={handleCopyUid}
                    className="text-[11px] font-semibold text-primary-400 hover:text-primary-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUid ? (
                      <>
                        <i className="ri-check-line text-xs text-accent-400" />
                        <span className="text-accent-400">Copied!</span>
                      </>
                    ) : (
                      <>
                        <i className="ri-file-copy-line text-xs" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <span className="text-foreground-600 text-xs hidden sm:inline">•</span>
                  <span className="text-[11px] text-foreground-400">RSC Reversal Trader</span>
                </div>
              </div>
            </div>

            {/* Read-Only Trader Performance Scorecard with Icons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-background-200/30 p-3 rounded-xl border border-background-200/50 w-full xl:w-auto flex-shrink-0">
              <div className="px-3 py-2 bg-background-100/80 rounded-lg border border-background-200/40">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                  <span>Win Rate</span>
                  <i className="ri-trophy-line text-accent-400" />
                </div>
                <span className="text-sm sm:text-base font-extrabold text-accent-400 tabular-nums">55.84%</span>
                <span className="text-[9px] text-foreground-500 block">172W / 136L</span>
              </div>
              <div className="px-3 py-2 bg-background-100/80 rounded-lg border border-background-200/40">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                  <span>Net Gain</span>
                  <i className="ri-funds-line text-accent-400" />
                </div>
                <span className="text-sm sm:text-base font-extrabold text-accent-400 tabular-nums">+204.35 R</span>
                <span className="text-[9px] text-foreground-500 block">2.72 Profit Factor</span>
              </div>
              <div className="px-3 py-2 bg-background-100/80 rounded-lg border border-background-200/40">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                  <span>Total Trades</span>
                  <i className="ri-exchange-line text-primary-400" />
                </div>
                <span className="text-sm sm:text-base font-extrabold text-foreground-100 tabular-nums">308</span>
                <span className="text-[9px] text-foreground-500 block">1:2.15 R:R Target</span>
              </div>
              <div className="px-3 py-2 bg-background-100/80 rounded-lg border border-background-200/40">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-foreground-400 tracking-wider">
                  <span>Active Bots</span>
                  <i className="ri-robot-2-line text-accent-400" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse" />
                  <span className="text-sm sm:text-base font-extrabold text-foreground-100 tabular-nums">3 Active</span>
                </div>
                <span className="text-[9px] text-foreground-500 block">Spot Reversal</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Main Section: Personal Info + Social Profile */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Section A: Personal Information */}
          <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-background-200/40">
              <i className="ri-user-settings-line text-primary-400 text-lg" />
              <h3 className="text-sm font-bold text-foreground-100 uppercase tracking-wider">
                Personal Information
              </h3>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  Display / Trader Name
                </label>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!profile.publicHandle || profile.publicHandle === `@${initialName}`) {
                      setProfile({ ...profile, publicHandle: `@${e.target.value.toLowerCase().replace(/\s+/g, '_')}` });
                    }
                  }}
                  placeholder="Enter your name (e.g. Owner)"
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60 transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 flex items-center justify-between">
                  <span>Registered Email</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-accent-400 font-semibold inline-flex items-center gap-1">
                      <i className="ri-shield-check-line" /> Verified
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowEmailModal(true)}
                      className="text-[10px] text-primary-400 hover:text-primary-300 font-bold underline cursor-pointer"
                    >
                      Change Email
                    </button>
                  </div>
                </label>
                <div className="relative">
                  <input
                    value={email}
                    readOnly
                    className="w-full bg-background-200/30 border border-background-300/30 rounded-xl px-4 py-2.5 text-sm text-foreground-300 cursor-not-allowed font-mono pr-24"
                  />
                  <span className="absolute right-3 top-2.5 text-[11px] text-foreground-500 inline-flex items-center gap-1">
                    <i className="ri-lock-2-line text-accent-400" /> Locked
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    Timezone
                  </label>
                  <select
                    value={profile.timezone}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="UTC+5 (PKT)">UTC+5 (PKT)</option>
                    <option value="UTC+0 (GMT)">UTC+0 (GMT)</option>
                    <option value="UTC+5:30 (IST)">UTC+5:30 (IST)</option>
                    <option value="UTC-5 (EST)">UTC-5 (EST)</option>
                    <option value="UTC+8 (SGT)">UTC+8 (SGT)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                    Base Currency
                  </label>
                  <select
                    value={profile.currency}
                    onChange={(e) => setProfile({ ...profile, currency: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-foreground-100 focus:outline-none cursor-pointer"
                  >
                    <option value="USD ($)">USD ($)</option>
                    <option value="USDT (₮)">USDT (₮)</option>
                    <option value="EUR (€)">EUR (€)</option>
                    <option value="BTC (₿)">BTC (₿)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  Trader Bio & Philosophy
                </label>
                <textarea
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  rows={3}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-foreground-100 resize-none focus:outline-none focus:border-primary-500/60 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Section B: Social & Public Profile */}
          <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-background-200/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-background-200/40">
              <div className="flex items-center gap-2">
                <i className="ri-global-line text-accent-400 text-lg" />
                <h3 className="text-sm font-bold text-foreground-100 uppercase tracking-wider">
                  Social & Public Profile
                </h3>
              </div>
              <span className="text-[10px] font-semibold text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                <i className="ri-community-line" /> Community Feed
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  Public Profile Handle
                </label>
                <div className="relative">
                  <input
                    value={profile.publicHandle}
                    onChange={(e) => setProfile({ ...profile, publicHandle: e.target.value })}
                    placeholder="@handle"
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60 transition-colors font-mono"
                  />
                </div>
                <p className="text-[10px] text-foreground-500 mt-1">
                  Public handle visible on Community Leaderboard & Trader ranking lists.
                </p>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-background-200/40 rounded-xl border border-background-200/50">
                <div className="space-y-0.5 pr-2">
                  <span className="text-xs font-bold text-foreground-200 flex items-center gap-1.5">
                    <i className="ri-medal-line text-accent-400" /> Public on Leaderboard
                  </span>
                  <p className="text-[10px] text-foreground-500">
                    Display your monthly Win Rate and Net Gain on the Community Leaderboard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, publicLeaderboard: !profile.publicLeaderboard })}
                  className={`relative w-10 h-5 rounded-full transition-all cursor-pointer flex-shrink-0 ${
                    profile.publicLeaderboard ? 'bg-primary-500' : 'bg-background-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                      profile.publicLeaderboard ? 'left-5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, showWinRate: !profile.showWinRate })}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    profile.showWinRate
                      ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                      : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                  }`}
                >
                  <span className="text-xs font-medium flex items-center gap-1.5">
                    <i className="ri-pie-chart-line text-accent-400" /> Show Win Rate
                  </span>
                  <i className={`text-sm ${profile.showWinRate ? 'ri-checkbox-circle-fill text-accent-400' : 'ri-checkbox-blank-circle-line text-foreground-600'}`} />
                </button>

                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, showNetGain: !profile.showNetGain })}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    profile.showNetGain
                      ? 'bg-accent-500/10 border-accent-500/30 text-foreground-100'
                      : 'bg-background-200/30 border-background-200/50 text-foreground-500'
                  }`}
                >
                  <span className="text-xs font-medium flex items-center gap-1.5">
                    <i className="ri-line-chart-line text-accent-400" /> Show Net Gain
                  </span>
                  <i className={`text-sm ${profile.showNetGain ? 'ri-checkbox-circle-fill text-accent-400' : 'ri-checkbox-blank-circle-line text-foreground-600'}`} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Section C: Connected Exchange Integration Card (UNIFIED ACROSS DASHBOARD, SIGNALS, PROFILE & WALLET) */}
        <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/70 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center font-bold text-primary-600 dark:text-primary-400 text-xl flex-shrink-0 shadow-inner">
              <i className="ri-exchange-dollar-line" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-foreground-100">Connected Exchange Gateways</h4>
                {connectedExchanges.length > 0 ? (
                  connectedExchanges.map((ex) => (
                    <div
                      key={String(ex.id)}
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border shadow-sm inline-flex items-center gap-1.5 ${
                        ex.mode === 'live' 
                          ? 'bg-accent-500/10 dark:bg-accent-500/15 text-accent-700 dark:text-accent-400 border-accent-500/25 dark:border-accent-500/30' 
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35'
                      }`}
                    >
                      {ex.is_primary && (
                        <span className="px-1.5 py-0.2 rounded bg-accent-500/15 text-accent-700 dark:text-accent-400 border border-accent-500/25 text-[9.5px] font-bold">
                          Primary
                        </span>
                      )}
                      <span>
                        {ex.exchange.toUpperCase()} ({ex.mode === 'live' ? 'Live' : 'Demo'})
                      </span>
                      {ex.api_key_encrypted && (
                        <span className="font-mono opacity-80">
                          {ex.api_key_encrypted.slice(0, 4)}...{ex.api_key_encrypted.slice(-3)}
                        </span>
                      )}
                      {!ex.is_primary && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryFromProfile(ex.id)}
                          className="ml-1 px-1.5 py-0.2 rounded bg-primary-500 hover:bg-primary-600 text-white text-[9.5px] font-bold transition-colors cursor-pointer shadow-xs"
                          title="Make this key the Primary Gateway"
                        >
                          Make Primary
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <span className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-accent-500/10 dark:bg-accent-500/15 text-accent-700 dark:text-accent-400 border border-accent-500/25 dark:border-accent-500/30 shadow-sm">
                    Paper Trading Active (Virtual Sandbox)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-foreground-500">
                {connectedExchanges.length > 0 
                  ? `Unified across Dashboard, Signals, Profile & Wallet (${connectedExchanges.length} linked ${connectedExchanges.length === 1 ? 'key' : 'keys'}). Click "Make Primary" to switch active execution gateway.`
                  : 'Zero exchange keys connected. Platform is running on Free Virtual Paper Trading money.'}
              </p>
            </div>
          </div>

          {/* REFINED SOLID BLUE ACTION BUTTON WITH IN-PLACE SWAYING ARROW */}
          <Link
            to="/app/exchange/api-keys"
            className="relative group overflow-hidden flex items-center gap-2.5 px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold shadow-sm shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap cursor-pointer border border-primary-400/25 flex-shrink-0"
          >
            <span>Manage Connected Exchanges</span>
            <span className="inline-flex items-center text-white" style={{ animation: 'arrow-sway 1.4s ease-in-out infinite' }}>
              <i className="ri-arrow-right-line text-sm font-bold" />
            </span>
          </Link>
          <style>{`
            @keyframes arrow-sway {
              0%, 100% { transform: translateX(0); }
              50% { transform: translateX(4px); }
            }
          `}</style>
        </div>

        {/* Clean Reassurance Bar */}
        <div className="flex items-center justify-between p-4 bg-background-100/60 rounded-xl border border-background-200/50 text-xs text-foreground-400">
          <div className="flex items-center gap-2">
            <i className="ri-shield-check-line text-accent-400 text-base" />
            <span>Profile and identity settings sync instantaneously across your algo bots and public leaderboard.</span>
          </div>
          <span className="text-[11px] text-foreground-500 hidden sm:inline">Engine v2.4 Active</span>
        </div>

      </div>

      {/* Change Email Security Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between pb-2 border-b border-background-200/60">
              <div className="flex items-center gap-2">
                <i className="ri-mail-lock-line text-primary-400 text-lg" />
                <h3 className="text-base font-bold text-foreground-100">Update Registered Email</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setShowEmailModal(false)}
                className="text-foreground-400 hover:text-foreground-200 text-lg"
              >
                <i className="ri-close-line" />
              </button>
            </div>

            <p className="text-xs text-foreground-400 leading-relaxed">
              To prevent account hijacking, a verification authorization link will be sent to both your existing email (<strong>{email}</strong>) and your new email address.
            </p>

            <form onSubmit={handleRequestEmailChange} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground-300 mb-1.5 block">
                  New Email Address
                </label>
                <input
                  type="email"
                  required
                  value={newEmailInput}
                  onChange={(e) => setNewEmailInput(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/60 font-mono"
                />
              </div>

              {emailChangeStatus && (
                <div className="p-3 rounded-xl bg-accent-500/15 border border-accent-500/30 text-accent-400 text-xs font-medium flex items-center gap-2">
                  <i className="ri-check-line text-base" />
                  <span>{emailChangeStatus}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEmailModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground-400 hover:bg-background-200/60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-primary-500 hover:bg-primary-600 text-white transition-all shadow-sm"
                >
                  Send Verification Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
