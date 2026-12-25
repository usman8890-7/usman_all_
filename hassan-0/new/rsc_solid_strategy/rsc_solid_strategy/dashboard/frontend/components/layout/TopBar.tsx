'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Bell, Shield, Wifi, WifiOff, Layout, RotateCcw, Menu, X, Search, Maximize2, AlertTriangle, AlertCircle, AlertOctagon, TrendingUp, TrendingDown, Clock, Info, Trash2, LogOut } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useTradingOptional, type TradingMode, type MarketType } from '@/context/TradingContext';
import { useAuthOptional } from '@/context/AuthContext';
import { settingsApi } from '@/lib/api';
import { useUserProfile } from '@/context/UserProfileContext';
import { ProfileModal } from './ProfileModal';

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

const getExchangeBg = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return 'rgba(243, 186, 47, 0.08)';
    case 'bybit': return 'rgba(255, 156, 0, 0.08)';
    case 'okx': return 'rgba(255, 255, 255, 0.05)';
    case 'bitget': return 'rgba(0, 240, 255, 0.08)';
    case 'kucoin': return 'rgba(0, 229, 117, 0.08)';
    case 'gate': return 'rgba(30, 86, 160, 0.08)';
    case 'mexc': return 'rgba(0, 180, 255, 0.08)';
    case 'coinbase': return 'rgba(0, 82, 255, 0.08)';
    default: return 'var(--bg-secondary)';
  }
};

const getExchangeBorder = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return 'rgba(243, 186, 47, 0.25)';
    case 'bybit': return 'rgba(255, 156, 0, 0.25)';
    case 'okx': return 'rgba(255, 255, 255, 0.15)';
    case 'bitget': return 'rgba(0, 240, 255, 0.25)';
    case 'kucoin': return 'rgba(0, 229, 117, 0.25)';
    case 'gate': return 'rgba(30, 86, 160, 0.25)';
    case 'mexc': return 'rgba(0, 180, 255, 0.25)';
    case 'coinbase': return 'rgba(0, 82, 255, 0.25)';
    default: return 'var(--border-color)';
  }
};

const getExchangeColor = (ex: string) => {
  switch ((ex || '').toLowerCase()) {
    case 'binance': return '#f3ba2f';
    case 'bybit': return '#ff9c00';
    case 'okx': return '#ffffff';
    case 'bitget': return '#00f0ff';
    case 'kucoin': return '#00e575';
    case 'gate': return '#1e56a0';
    case 'mexc': return '#00b4ff';
    case 'coinbase': return '#0052ff';
    default: return 'var(--accent)';
  }
};

const PAGE_TITLES: Record<string, { title: string; sub: string }> = {
  '/dashboard':     { title: 'Live Trading Dashboard',    sub: 'Real-time execution monitoring' },
  '/backtest':      { title: 'Strategy Backtesting Engine', sub: 'Multi-coin · Custom date range · strategies' },
  '/backtest-long': { title: 'Spot Backtesting Engine',   sub: 'Spot long-only · Bull market strategy analysis' },
};

// ── Global Mode + Market Type Switcher ────────────────────────────────────────
function TopBarModeSwitcher() {
  const trading = useTradingOptional();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !trading) return <div style={{ width: 280 }} />;

  const { mode, marketType, setTradingMode, setMarketType } = trading;

  const MODES: { value: TradingMode; label: string; color: string; bg: string; border: string }[] = [
    { value: 'paper',   label: '📄 Paper', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.4)' },
    { value: 'testnet', label: '🧪 Demo',  color: '#60a5fa', bg: 'rgba(96,165,250,0.15)', border: 'rgba(96,165,250,0.4)' },
    { value: 'live',    label: '🟢 Live',  color: '#10b981', bg: 'rgba(16,185,129,0.15)',  border: 'rgba(16,185,129,0.4)'  },
  ];

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      background: 'var(--bg-secondary)',
      border: '1px solid var(--border-color)',
      borderRadius: 10, padding: '5px 8px',
      flexShrink: 0,
      flexWrap: 'nowrap',
    }}>
      {/* Mode pills */}
      <div style={{ display: 'flex', gap: 3, flexWrap: 'nowrap' }}>
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            id={`topbar-mode-${m.value}`}
            onClick={() => setTradingMode(m.value)}
            style={{
              padding: '4px 10px', borderRadius: 7, border: 'none', cursor: 'pointer',
              fontSize: 10, fontWeight: 800,
              background: mode === m.value ? m.bg : 'transparent',
              color: mode === m.value ? m.color : 'var(--text-muted)',
              boxShadow: mode === m.value ? `0 0 10px ${m.bg}` : 'none',
              outline: mode === m.value ? `1px solid ${m.border}` : '1px solid transparent',
              transition: 'all 0.15s ease',
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div style={{ width: 1, height: 18, background: 'var(--border-color)', flexShrink: 0 }} />

      {/* Spot / Futures toggle */}
      <div style={{ display: 'flex', gap: 3, flexWrap: 'nowrap' }}>
        {(['spot', 'futures'] as MarketType[]).map((mt) => (
          <button
            key={mt}
            type="button"
            id={`topbar-market-${mt}`}
            onClick={() => setMarketType(mt)}
            style={{
              padding: '4px 9px', borderRadius: 7, border: 'none', cursor: 'pointer',
              fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
              background: marketType === mt ? 'var(--accent-dim)' : 'transparent',
              color: marketType === mt ? 'var(--accent)' : 'var(--text-muted)',
              outline: marketType === mt ? '1px solid var(--border-accent)' : '1px solid transparent',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            {mt === 'spot' ? '🟢 Spot' : '⚡ Futures'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TopBar() {
  const pathname = usePathname() || '';
  const trading = useTradingOptional();
  const auth = useAuthOptional();
  const user = auth?.user;
  const exchange = trading?.exchange || 'binance';
  const hasKeys = trading?.hasKeys ?? false;
  const mode = trading?.mode || 'paper';

  const { activeProfile } = useUserProfile();
  const [previewUser, setPreviewUser] = useState<any>(null);
  const displayUser = previewUser || user;
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    const handleProfilePreview = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setPreviewUser(detail);
    };
    window.addEventListener('profile-settings-preview', handleProfilePreview);
    return () => {
      window.removeEventListener('profile-settings-preview', handleProfilePreview);
    };
  }, []);

  const [connected,  setConnected]  = useState(false);
  const [showNotif,  setShowNotif]  = useState(false);
  const [time,       setTime]       = useState('');
  const [isEditing,  setIsEditing]  = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [logoData, setLogoData] = useState('');
  const [brandName, setBrandName] = useState('SOLID STRATEGY');
  const [logoRadius, setLogoRadius] = useState(8);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showModal, setShowModal] = useState(false);
  const [filterType, setFilterType] = useState('ALL'); // ALL, ERROR, TRADE, SYSTEM
  const [searchQuery, setSearchQuery] = useState('');

  const loadBrandingSettings = async () => {
    try {
      const { data } = await settingsApi.getBranding();
      if (data && data.branding) {
        const b = data.branding;
        if (b.logoData !== undefined) setLogoData(b.logoData);
        if (b.brandName !== undefined) setBrandName(b.brandName);
        if (b.logoRadius !== undefined) setLogoRadius(Number(b.logoRadius));
        return;
      }
    } catch {}
    try {
      const d = localStorage.getItem('ss_logo_data'); if (d) setLogoData(d);
      const bn = localStorage.getItem('ss_brand_name'); if (bn) setBrandName(bn);
      const lr = localStorage.getItem('ss_logo_radius'); if (lr) setLogoRadius(Number(lr));
    } catch {}
  };

  useEffect(() => {
    loadBrandingSettings();
    window.addEventListener('branding-settings-changed', loadBrandingSettings);
    return () => {
      window.removeEventListener('branding-settings-changed', loadBrandingSettings);
    };
  }, []);

  const fetchNotifications = async () => {
    if (!auth?.accessToken) return;
    try {
      const res = await fetch('/api/v1/profile/notifications', {
        headers: {
          Authorization: `Bearer ${auth.accessToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  const dismissAllNotifications = async () => {
    if (!auth?.accessToken) return;
    try {
      await fetch('/api/v1/profile/notifications/clear', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.accessToken}`
        }
      });
      setNotifications([]);
    } catch (err) {
      console.error('Failed to dismiss notifications:', err);
    }
  };

  useEffect(() => {
    if (auth?.accessToken) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 10000);
      return () => clearInterval(interval);
    }
  }, [auth?.accessToken]);

  const formatTimeAgo = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
      if (seconds < 60) return 'Just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      return date.toLocaleDateString();
    } catch {
      return 'Just now';
    }
  };

  const formatExactLocalTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  };

  const getNotificationCategory = (title: string = '') => {
    const t = title.toUpperCase();
    if (t.includes('ERROR') || t.includes('CRITICAL') || t.includes('WARNING') || t.includes('CRASH')) {
      return 'ERROR';
    }
    if (t.includes('TRADE')) {
      return 'TRADE';
    }
    return 'SYSTEM';
  };

  const getCategoryStyles = (title: string = '') => {
    const cat = getNotificationCategory(title);
    switch (cat) {
      case 'ERROR':
        return {
          color: '#ef4444',
          bg: 'rgba(239, 68, 68, 0.05)',
          border: 'rgba(239, 68, 68, 0.2)',
          iconColor: '#ef4444',
        };
      case 'TRADE':
        if (title.toUpperCase().includes('CLOSED')) {
          return {
            color: '#f59e0b',
            bg: 'rgba(245, 158, 11, 0.05)',
            border: 'rgba(245, 158, 11, 0.2)',
            iconColor: '#f59e0b',
          };
        }
        return {
          color: '#10b981',
          bg: 'rgba(16, 185, 129, 0.05)',
          border: 'rgba(16, 185, 129, 0.2)',
          iconColor: '#10b981',
        };
      default:
        if (title.toUpperCase().includes('QUEUED')) {
          return {
            color: '#8b5cf6',
            bg: 'rgba(139, 92, 246, 0.05)',
            border: 'rgba(139, 92, 246, 0.2)',
            iconColor: '#8b5cf6',
          };
        }
        return {
          color: 'var(--accent)',
          bg: 'rgba(124, 58, 237, 0.05)',
          border: 'var(--border-color)',
          iconColor: 'var(--accent)',
        };
    }
  };

  const getNotificationIcon = (title: string = '', size = 12) => {
    const t = title.toUpperCase();
    if (t.includes('ERROR') || t.includes('CRITICAL') || t.includes('CRASH')) {
      return <AlertOctagon size={size} style={{ color: '#ef4444', flexShrink: 0 }} />;
    }
    if (t.includes('WARNING') || t.includes('LIMIT')) {
      return <AlertTriangle size={size} style={{ color: '#f59e0b', flexShrink: 0 }} />;
    }
    if (t.includes('TRADE_OPENED') || t.includes('TRADE_MERGED')) {
      return <TrendingUp size={size} style={{ color: '#10b981', flexShrink: 0 }} />;
    }
    if (t.includes('TRADE_CLOSED')) {
      return <TrendingDown size={size} style={{ color: '#f59e0b', flexShrink: 0 }} />;
    }
    if (t.includes('QUEUED')) {
      return <Clock size={size} style={{ color: '#8b5cf6', flexShrink: 0 }} />;
    }
    return <Info size={size} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />;
  };

  const filteredNotifications = () => {
    return notifications.filter(n => {
      if (filterType !== 'ALL') {
        const cat = getNotificationCategory(n.title);
        if (cat !== filterType) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const msg = (n.message || '').toLowerCase();
        const title = (n.title || '').toLowerCase();
        if (!msg.includes(q) && !title.includes(q)) return false;
      }
      return true;
    });
  };

  useEffect(() => {
    const handleStateChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setIsEditing(detail.isEditing);
      }
    };
    window.addEventListener('dashboard-edit-state-changed', handleStateChange);
    return () => {
      window.removeEventListener('dashboard-edit-state-changed', handleStateChange);
    };
  }, []);

  const pageInfo = PAGE_TITLES[pathname] || { title: 'Solid Strategy', sub: 'The Market Hood' };

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('en-US', { hour12: false }));
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/health', { method: 'GET', cache: 'no-store' });
        setConnected(res.ok);
      } catch {
        setConnected(false);
      }
    };
    check();
    const ms = process.env.NEXT_PUBLIC_LIGHT_MODE === '1' ? 30000 : 20000;
    const i = setInterval(check, ms);
    return () => clearInterval(i);
  }, []);

  return (
    <>
      <header 
        className="mobile-header-padding"
        style={{
          height: 'var(--topbar-height)',
          background: 'var(--bg-card)',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          zIndex: 15,
          gap: 16,
        }}
      >
        {/* Mobile Menu Toggle Button */}
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => window.dispatchEvent(new CustomEvent('toggle-sidebar'))}
          style={{
            padding: '6px',
            borderRadius: 8,
            background: 'var(--bg-input)',
            border: '1px solid var(--border-color)',
            cursor: 'pointer',
            color: 'var(--text-secondary)',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Menu size={16} />
        </button>

        {/* Left: Page Title & Mobile Branding */}
        <div style={{ minWidth: 0, flex: 1, display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Mobile/Tablet Brand Indicator */}
          <div className="mobile-brand-wrap show-on-tablet-mobile" style={{ alignItems: 'center', gap: 8 }}>
            {logoData ? (
              <img
                src={logoData}
                alt="Logo"
                style={{
                  width: 24,
                  height: 24,
                  objectFit: 'contain',
                  borderRadius: logoRadius,
                  border: '1px solid var(--border-color)',
                }}
              />
            ) : (
              <div style={{
                width: 24, height: 24, borderRadius: logoRadius,
                background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 900, color: '#fff', fontSize: 11, fontFamily: 'var(--font-display)',
              }}>
                S
              </div>
            )}
            <span style={{ fontSize: 12, fontWeight: 900, fontFamily: 'var(--font-display)', letterSpacing: '0.03em', color: 'var(--text-bright)' }}>
              {brandName}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: 12, margin: '0 2px' }}>/</span>
          </div>

          <div style={{ minWidth: 0 }}>
            <h1 className="topbar-page-title" style={{
              fontSize: 14, fontWeight: 800, color: 'var(--text-primary)',
              lineHeight: 1, fontFamily: 'var(--font-display)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {pageInfo.title}
            </h1>
            <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, fontWeight: 500 }} className="hide-on-mobile">
              {pageInfo.sub}
            </p>
          </div>
        </div>

        {/* Right: Status bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {displayUser && (
            <div 
              className="topbar-profile-action show-on-tablet-mobile" 
              onClick={() => setIsProfileModalOpen(true)}
              title="Click to update profile settings"
              style={{
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: 8,
                transition: 'background 0.2s',
                minWidth: 0,
              }}
            >
              {displayUser.avatar ? (
                <div 
                  style={{
                    width: displayUser.avatar_size || 30,
                    height: displayUser.avatar_size || 30,
                    borderRadius: `${displayUser.avatar_radius !== undefined ? displayUser.avatar_radius : 50}%`,
                    border: '1.5px solid var(--border-color)',
                    background: 'var(--bg-input)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                    boxShadow: '0 0 10px var(--accent-glow)',
                    position: 'relative',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                >
                  <img
                    src={displayUser.avatar}
                    alt={displayUser.username}
                    draggable={false}
                    style={{
                      position: 'absolute',
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      transform: `translate(${(displayUser.avatar_x || 0) * ((displayUser.avatar_size || 30) / 150)}px, ${(displayUser.avatar_y || 0) * ((displayUser.avatar_size || 30) / 150)}px) scale(${displayUser.avatar_zoom || 1.0}) rotate(${displayUser.avatar_rotate || 0}deg)`,
                      filter: `brightness(${displayUser.avatar_brightness !== undefined ? displayUser.avatar_brightness : 1.0}) contrast(${displayUser.avatar_contrast !== undefined ? displayUser.avatar_contrast : 1.0}) grayscale(${displayUser.avatar_grayscale !== undefined ? displayUser.avatar_grayscale : 0.0})`,
                      pointerEvents: 'none',
                      userSelect: 'none',
                    }}
                  />
                </div>
              ) : (
                <div style={{
                  width: displayUser.avatar_size || 30,
                  height: displayUser.avatar_size || 30,
                  borderRadius: `${displayUser.avatar_radius !== undefined ? displayUser.avatar_radius : 50}%`,
                  border: '1.5px solid var(--border-color)',
                  background: 'linear-gradient(135deg, var(--accent) 0%, #3b82f6 50%, #8b5cf6 100%)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: Math.max((displayUser.avatar_size || 30) * 0.35, 10),
                  boxShadow: '0 0 10px var(--accent-glow)',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                }}>
                  {displayUser.username?.substring(0, 2).toUpperCase()}
                </div>
              )}
              
              <div className="hide-on-mobile" style={{ minWidth: 0, textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div style={{ fontSize: 11 * ((displayUser.profile_name_scale || 100) / 100), fontWeight: 800, color: 'var(--text-bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 100 }}>
                    {displayUser.username}
                  </div>
                  <span className="pulse-dot" style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: '#22c55e',
                    boxShadow: '0 0 6px #22c55e',
                    display: 'inline-block',
                    flexShrink: 0,
                  }} />
                </div>
                <div style={{ fontSize: 8, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {displayUser.role || 'USER'}
                </div>
              </div>
            </div>
          )}

          {/* Direct Mobile & Desktop Sign Out Button */}
          {displayUser && (
            <button
              type="button"
              id="topbar-signout-btn"
              onClick={async () => {
                try {
                  if (auth?.logout) await auth.logout();
                } catch (e) {
                  console.error(e);
                }
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = '/signin';
              }}
              title="Sign Out Account"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 10px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
                e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)';
                e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
              }}
            >
              <LogOut size={13} />
              <span className="hide-on-mobile">Sign Out</span>
            </button>
          )}

          {/* Clock */}
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 13, fontWeight: 700,
            color: 'var(--accent)',
            letterSpacing: '0.04em',
            background: 'var(--accent-dim)',
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid var(--border-color)',
          }} className="hide-on-tablet">
            {time}
          </div>

          {/* Connection status */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 10px', borderRadius: 20,
            background: connected ? 'rgba(34,197,94,0.06)' : 'rgba(239,68,68,0.06)',
            border: `1px solid ${connected ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
            fontSize: 10, fontWeight: 700,
            color: connected ? 'var(--profit)' : 'var(--loss)',
          }} title={connected ? 'Server Connected' : 'Server Disconnected'}>
            <span style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: connected ? '#22c55e' : '#ef4444',
              boxShadow: connected 
                ? '0 0 8px #22c55e, 0 0 14px rgba(34,197,94,0.5)' 
                : '0 0 8px #ef4444, 0 0 14px rgba(239,68,68,0.5)',
              display: 'inline-block',
              flexShrink: 0,
            }} className="pulse-dot" />
            <span style={{ fontSize: 9.5, letterSpacing: '0.04em', fontWeight: 800 }}>
              {connected ? 'LIVE' : 'OFFLINE'}
            </span>
          </div>

          {/* Notifications */}
          <div style={{ position: 'relative' }}>
            <button
              id="topbar-notifications-btn"
              onClick={() => setShowNotif(!showNotif)}
              style={{
                padding: '6px', borderRadius: 8,
                background: 'var(--bg-input)',
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
                color: 'var(--text-secondary)',
                position: 'relative',
                display: 'flex', alignItems: 'center',
              }}>
              <Bell size={14} />
              {notifications.some(n => !n.read) && (
                <span style={{
                  position: 'absolute', top: 4, right: 4,
                  width: 6, height: 6,
                  borderRadius: '50%', background: 'var(--accent)',
                }} />
              )}
            </button>
            {showNotif && (
              <div style={{
                position: 'absolute', right: 0, top: '100%', marginTop: 8,
                width: 340, background: 'var(--bg-elevated)',
                border: '1px solid var(--border-color)', borderRadius: 12,
                boxShadow: 'var(--shadow-lg)', zIndex: 50, padding: 12,
                maxHeight: 450, display: 'flex', flexDirection: 'column', gap: 8
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 4, borderBottom: '1px solid var(--border-color)' }}>
                  <span>System Notifications</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>({notifications.length})</span>
                    <button
                      onClick={() => {
                        setShowModal(true);
                        setShowNotif(false);
                      }}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--accent)', display: 'flex', alignItems: 'center',
                        padding: 2, borderRadius: 4,
                      }}
                      title="Expand View"
                    >
                      <Maximize2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Notification Items List */}
                <div style={{ overflowY: 'auto', flex: 1, maxHeight: 300, display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 2 }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '24px 10px', fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                      No notifications
                    </div>
                  ) : (
                    notifications.map((n, i) => {
                      const isExpanded = !!expandedIds[n.id || i];
                      const styles = getCategoryStyles(n.title);
                      return (
                        <div
                          key={n.id || i}
                          onClick={() => setExpandedIds({ ...expandedIds, [n.id || i]: !isExpanded })}
                          style={{
                            padding: '10px 12px', borderRadius: 8,
                            background: 'var(--bg-secondary)',
                            border: `1px solid ${isExpanded ? styles.color : 'var(--border-color)'}`,
                            borderLeft: `4.5px solid ${styles.color}`,
                            textAlign: 'left', cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              {getNotificationIcon(n.title, 12)}
                              <span style={{ fontSize: 9.5, fontWeight: 800, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                {n.title?.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <span style={{ fontSize: 8, color: 'var(--text-muted)' }}>{formatTimeAgo(n.created_at)}</span>
                          </div>
                          
                          <div style={{
                            fontSize: 10, color: isExpanded ? 'var(--text-primary)' : 'var(--text-secondary)',
                            lineHeight: 1.4,
                            overflow: isExpanded ? 'visible' : 'hidden',
                            display: isExpanded ? 'block' : '-webkit-box',
                            WebkitLineClamp: isExpanded ? undefined : 2,
                            WebkitBoxOrient: 'vertical',
                            textOverflow: isExpanded ? undefined : 'ellipsis',
                            whiteSpace: 'pre-wrap'
                          }}>
                            {n.message}
                          </div>

                          {/* Render exact time when expanded */}
                          {isExpanded && (
                            <div style={{ fontSize: 8, color: 'var(--text-muted)', marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: 4 }}>
                              <span>Local Time:</span>
                              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{formatExactLocalTime(n.created_at)}</span>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer buttons */}
                {notifications.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border-color)', marginTop: 2 }}>
                    <button onClick={dismissAllNotifications}
                      style={{ fontSize: 10.5, color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, padding: 0 }}>
                      Clear all
                    </button>
                    <button
                      onClick={() => {
                        setShowModal(true);
                        setShowNotif(false);
                      }}
                      style={{ fontSize: 10.5, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, padding: 0 }}
                    >
                      Expand View
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fullscreen Notifications Modal */}
          {showModal && (
            <div style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(8px)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              zIndex: 999, padding: 16
            }} onClick={() => setShowModal(false)}>
              <div style={{
                width: '100%', maxWidth: 700, maxHeight: '85vh',
                background: 'var(--bg-elevated)', border: '1px solid var(--border-color)',
                borderRadius: 16, boxShadow: 'var(--shadow-2xl)', display: 'flex',
                flexDirection: 'column', overflow: 'hidden'
              }} onClick={(e) => e.stopPropagation()}>
                
                {/* Modal Header */}
                <div style={{
                  padding: '16px 20px', borderBottom: '1px solid var(--border-color)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: 'var(--bg-card)'
                }}>
                  <div>
                    <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Bell size={18} style={{ color: 'var(--accent)' }} />
                      System Alert History
                    </h2>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                      Browse, search, and manage all background bot events and system notifications.
                    </p>
                  </div>
                  <button onClick={() => setShowModal(false)} style={{
                    background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                    borderRadius: 8, padding: 6, cursor: 'pointer', color: 'var(--text-secondary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <X size={16} />
                  </button>
                </div>

                {/* Modal Toolbar (Filters & Search) */}
                <div style={{
                  padding: '12px 20px', borderBottom: '1px solid var(--border-color)',
                  display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center',
                  justifyContent: 'space-between', background: 'var(--bg-secondary)'
                }}>
                  {/* Filter buttons */}
                  <div style={{ display: 'flex', gap: 4 }}>
                    {['ALL', 'ERROR', 'TRADE', 'SYSTEM'].map((type) => (
                      <button
                        key={type}
                        onClick={() => setFilterType(type)}
                        style={{
                          padding: '4px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
                          fontSize: 10, fontWeight: 700,
                          background: filterType === type ? 'var(--accent-dim)' : 'transparent',
                          color: filterType === type ? 'var(--accent)' : 'var(--text-muted)',
                          outline: filterType === type ? '1px solid var(--border-accent)' : 'none',
                        }}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  {/* Search & Actions */}
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: 1, justifyContent: 'flex-end', minWidth: 200 }}>
                    <div style={{ position: 'relative', width: '100%', maxWidth: 200 }}>
                      <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                      <input
                        type="text"
                        placeholder="Search logs..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                          width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                          borderRadius: 6, padding: '4px 8px 4px 26px', fontSize: 11, color: 'var(--text-primary)',
                          outline: 'none'
                        }}
                      />
                    </div>
                    {notifications.length > 0 && (
                      <button
                        onClick={() => {
                          dismissAllNotifications();
                          setShowModal(false);
                        }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 4,
                          padding: '5px 10px', borderRadius: 6, background: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.2)', fontSize: 10, fontWeight: 700,
                          color: '#ef4444', cursor: 'pointer', whiteSpace: 'nowrap'
                        }}
                      >
                        <Trash2 size={12} />
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {/* Modal Scroll List */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', background: 'var(--bg-card)' }}>
                  {filteredNotifications().length === 0 ? (
                    <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                      No matching notifications found.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {filteredNotifications().map((n, i) => {
                        const isExpanded = !!expandedIds[n.id || i];
                        const styles = getCategoryStyles(n.title);
                        return (
                          <div
                            key={n.id || i}
                            onClick={() => setExpandedIds({ ...expandedIds, [n.id || i]: !isExpanded })}
                            style={{
                              padding: 12, borderRadius: 10, background: 'var(--bg-secondary)',
                              border: `1px solid ${isExpanded ? styles.color : 'var(--border-color)'}`,
                              borderLeft: `4px solid ${styles.color}`, cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              boxShadow: isExpanded ? '0 4px 12px rgba(0,0,0,0.15)' : 'none',
                              textAlign: 'left'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                {getNotificationIcon(n.title, 14)}
                                <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-bright)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                  {n.title?.replace(/_/g, ' ')}
                                </span>
                              </div>
                              {/* Timestamp badges */}
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 600 }}>{formatTimeAgo(n.created_at)}</span>
                                <span style={{ fontSize: 8, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                                  {formatExactLocalTime(n.created_at)}
                                </span>
                              </div>
                            </div>
                            
                            <div style={{
                              fontSize: 11, color: isExpanded ? 'var(--text-primary)' : 'var(--text-secondary)',
                              lineHeight: 1.5, marginTop: 8,
                              overflow: isExpanded ? 'visible' : 'hidden',
                              display: isExpanded ? 'block' : '-webkit-box',
                              WebkitLineClamp: isExpanded ? undefined : 2,
                              WebkitBoxOrient: 'vertical',
                              textOverflow: isExpanded ? undefined : 'ellipsis',
                              whiteSpace: 'pre-wrap'
                            }}>
                              {n.message}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div style={{
                  padding: '12px 20px', borderTop: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', fontSize: 10, color: 'var(--text-muted)'
                }}>
                  <span>Total: {filteredNotifications().length} active items</span>
                  <span>Local timezone verified</span>
                </div>

              </div>
            </div>
          )}

          {/* Secure badge */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '5px 10px', borderRadius: 6,
            background: 'var(--accent-dim)',
            border: '1px solid var(--border-color)',
            fontSize: 10, fontWeight: 700, color: 'var(--accent)',
          }} className="hide-on-tablet">
            <Shield size={11} />SECURE
          </div>
        </div>
      </header>

      <style jsx global>{`
        @media (max-width: 767px) {
          .hide-on-mobile {
            display: none !important;
          }
          .mobile-header-padding {
            padding: 0 12px !important;
            gap: 8px !important;
          }
        }
      `}</style>

      {/* Profile Settings Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </>
  );
}
