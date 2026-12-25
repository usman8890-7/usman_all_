'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, BarChart3, TrendingUp,
  Cpu, Activity, Zap, RotateCcw, RefreshCw, Play, Square, StopCircle, RotateCw,
  Upload, Settings, ChevronDown, User, Plus, Trash2, Palette, Shield, LogOut, Eye, EyeOff,
  Layout, Sun, Moon,
} from 'lucide-react';
import { api, settingsApi } from '@/lib/api';
import { triggerToast } from '@/context/ToastContext';
import { useTradingOptional } from '@/context/TradingContext';
import { useBacktestOptional } from '@/context/BacktestContext';
import { useTheme, THEMES } from '@/context/ThemeContext';
import { useUserProfile } from '@/context/UserProfileContext';
import { useAuthOptional } from '@/context/AuthContext';
import { hasPermission as canUserAccess, type PermissionName } from '@/lib/authz';
import { ProfileModal } from './ProfileModal';

const NAV: Array<{ href: string; label: string; icon: typeof LayoutDashboard; sub: string; permission: PermissionName }> = [
  { href: '/dashboard', label: 'Live Dashboard', icon: LayoutDashboard, sub: 'Real-time Execution', permission: 'can_view_dashboard' },
  { href: '/backtest', label: 'Strategy Backtest', icon: BarChart3, sub: '15m / 1h / 4h / 1d Bias', permission: 'can_run_backtest' },
  { href: '/backtest-long', label: 'Spot Backtesting', icon: TrendingUp, sub: 'Spot Long-Only', permission: 'can_spot_backtest' },
];

// Routes to prefetch on mount for instant navigation
const PREFETCH_ROUTES = ['/dashboard', '/backtest', '/backtest-long'];

const LOGO_LS_KEY = 'ss_logo_data';
const LOGO_SIZE_KEY = 'ss_logo_size';
const LOGO_POS_KEY = 'ss_logo_pos';
const LOGO_PLACEMENT_KEY = 'ss_logo_placement';
const BRAND_SCALE_KEY = 'ss_brand_scale';
const BRAND_ALIGN_KEY = 'ss_brand_align';
const LOGO_RADIUS_KEY = 'ss_logo_radius';
const BRAND_NAME_KEY = 'ss_brand_name';
const BRAND_SUBTITLE_KEY = 'ss_brand_subtitle';
const BRAND_FONT_KEY = 'ss_brand_font';
const BRAND_WEIGHT_KEY = 'ss_brand_weight';
const BRAND_COLOR_KEY = 'ss_brand_color';
const SUBTITLE_SCALE_KEY = 'ss_subtitle_scale';
const SUBTITLE_COLOR_KEY = 'ss_subtitle_color';

export function Sidebar() {
  const pathname = usePathname() || '';
  const router = useRouter();
  const trading = useTradingOptional();
  const backtest = useBacktestOptional();
  const { themeId, setTheme, cycleTheme } = useTheme();
  const { activeProfile } = useUserProfile();
  const auth = useAuthOptional();
  const user = auth?.user;
  const isAuth = auth?.isAuthenticated;
  const [previewUser, setPreviewUser] = useState<any>(null);
  const displayUser = previewUser || user;
  const isAdmin = user && (user.role === 'ADMIN' || user.role === 'CEO' || user.role === 'CO_FOUNDER' || user.role === 'FOUNDER');
  const isFounder = user?.email === 'hasnai3001@gmail.com'; // Only hasnai3001@gmail.com can access logo & branding
  const isImpersonating = auth?.isImpersonating ?? false;
  const impersonatedUser = auth?.impersonatedUser ?? null;

  const hasPermission = useCallback((permName: PermissionName): boolean => canUserAccess(user, permName), [user]);

  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const [isEditing, setIsEditing] = useState(false);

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

  useEffect(() => {
    const handleBrandingPreview = (e: Event) => {
      const b = (e as CustomEvent).detail;
      if (b) {
        if (b.logoData !== undefined) setLogoData(b.logoData);
        if (b.logoSize !== undefined) setLogoSize(Number(b.logoSize));
        if (b.logoPos !== undefined) setLogoPos(b.logoPos);
        if (b.logoPlacement !== undefined) setLogoPlacement(b.logoPlacement);
        if (b.brandScale !== undefined) setBrandScale(Number(b.brandScale));
        if (b.brandAlign !== undefined) setBrandAlign(b.brandAlign);
        if (b.logoRadius !== undefined) setLogoRadius(Number(b.logoRadius));
        if (b.brandName !== undefined) setBrandName(b.brandName);
        if (b.brandSubtitle !== undefined) setBrandSubtitle(b.brandSubtitle);
        if (b.brandFont !== undefined) setBrandFont(b.brandFont);
        if (b.brandWeight !== undefined) setBrandWeight(b.brandWeight);
        if (b.brandColor !== undefined) setBrandColor(b.brandColor);
        if (b.subtitleScale !== undefined) setSubtitleScale(Number(b.subtitleScale));
        if (b.subtitleColor !== undefined) setSubtitleColor(b.subtitleColor);
      }
    };
    window.addEventListener('branding-settings-preview', handleBrandingPreview);
    return () => {
      window.removeEventListener('branding-settings-preview', handleBrandingPreview);
    };
  }, []);

  // User Profile settings modal
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isAuth || !isAdmin) {
      setPendingCount(0);
      return;
    }
    const fetchPendingUsers = async () => {
      try {
        const res = await api.get('/api/v1/admin/users');
        if (res.data && Array.isArray(res.data)) {
          const inactive = res.data.filter((u: any) => !u.is_active);
          setPendingCount(inactive.length);
        }
      } catch (err) {
        console.warn('Failed to poll user registrations:', err);
      }
    };
    fetchPendingUsers();
    const interval = setInterval(fetchPendingUsers, 12000);
    return () => clearInterval(interval);
  }, [isAuth, isAdmin]);

  useEffect(() => {
    const handleToggle = () => setIsOpen(open => !open);
    const handleClose = () => setIsOpen(false);

    window.addEventListener('toggle-sidebar', handleToggle);
    window.addEventListener('close-sidebar', handleClose);
    return () => {
      window.removeEventListener('toggle-sidebar', handleToggle);
      window.removeEventListener('close-sidebar', handleClose);
    };
  }, []);

  // Close sidebar automatically on navigation
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const futuresBt = backtest?.state;
  const spotBt = backtest?.spotState;
  const btRunning = futuresBt?.status === 'running' || futuresBt?.status === 'pending' || spotBt?.status === 'running' || spotBt?.status === 'pending';
  
  const futuresHasResults = (futuresBt?.results && futuresBt.results.length > 0) || futuresBt?.status === 'done';
  const spotHasResults = (spotBt?.results && spotBt.results.length > 0) || spotBt?.status === 'done';
  const btHasResults = futuresHasResults || spotHasResults;

  const btDone = btHasResults;
  const activeBt = (futuresBt?.status === 'running' || futuresBt?.status === 'pending' || futuresHasResults)
    ? futuresBt
    : spotBt;
  const activeBtHref = (futuresBt?.status === 'running' || futuresBt?.status === 'pending' || futuresHasResults)
    ? '/backtest'
    : '/backtest-long';
  const futuresRunning = futuresBt?.status === 'running' || futuresBt?.status === 'pending';
  const spotRunning = spotBt?.status === 'running' || spotBt?.status === 'pending';

  // Quick-action states
  const [resetting, setResetting] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [stoppingAll, setStoppingAll] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [resumeMsg, setResumeMsg] = useState('');
  const [resumeErr, setResumeErr] = useState('');

  // Context: which page are we on?
  const isOnDashboard = pathname.startsWith('/dashboard');
  const isOnBacktest  = pathname.startsWith('/backtest');

  // Prefetch all nav routes on mount for instant page switching
  useEffect(() => {
    PREFETCH_ROUTES.forEach(route => router.prefetch(route));
  }, [router]);


  // Logo states
  const [logoData, setLogoData] = useState('');
  const [logoSize, setLogoSize] = useState(100);   // percent
  const [logoPos, setLogoPos] = useState<'left' | 'center' | 'right'>('center');
  const [logoPlacement, setLogoPlacement] = useState<'top' | 'inline'>('top');
  const [brandScale, setBrandScale] = useState(100);
  const [brandAlign, setBrandAlign] = useState<'left' | 'center' | 'right'>('left');
  const [logoRadius, setLogoRadius] = useState(8);
  const [showLogoPanel, setShowLogoPanel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // New Brand Typography States
  const [brandName, setBrandName] = useState('SOLID STRATEGY');
  const [brandSubtitle, setBrandSubtitle] = useState('THE MARKET HOOD');
  const [brandFont, setBrandFont] = useState("'Inter', sans-serif");
  const [brandWeight, setBrandWeight] = useState('800');
  const [brandColor, setBrandColor] = useState('default');
  const [subtitleScale, setSubtitleScale] = useState(100);
  const [subtitleColor, setSubtitleColor] = useState('default');

  // Settings panel (logo + theme)
  const [showSettings, setShowSettings] = useState(false);

  // Save all branding configs to the database helper
  const saveBrandingToDb = async (updatedFields: Record<string, any>) => {
    try {
      const payload = {
        logoData,
        logoSize,
        logoPos,
        logoPlacement,
        brandScale,
        brandAlign,
        logoRadius,
        brandName,
        brandSubtitle,
        brandFont,
        brandWeight,
        brandColor,
        subtitleScale,
        subtitleColor,
        ...updatedFields
      };
      await settingsApi.saveBranding(payload);
      // Notify other components of the branding change
      window.dispatchEvent(new CustomEvent('branding-settings-changed'));
    } catch (e: any) {
      console.warn("Failed to save branding settings to DB:", e.message);
    }
  };

  // Restore from DB on mount (with localStorage fallback)
  const loadBrandingSettings = useCallback(async () => {
    try {
      const { data } = await settingsApi.getBranding();
      if (data && data.branding) {
        const b = data.branding;
        if (b.logoData !== undefined) {
          setLogoData(b.logoData);
          try { localStorage.setItem(LOGO_LS_KEY, b.logoData); } catch {}
        }
        if (b.logoSize !== undefined) {
          setLogoSize(Number(b.logoSize));
          try { localStorage.setItem(LOGO_SIZE_KEY, String(b.logoSize)); } catch {}
        }
        if (b.logoPos !== undefined) {
          setLogoPos(b.logoPos);
          try { localStorage.setItem(LOGO_POS_KEY, b.logoPos); } catch {}
        }
        if (b.logoPlacement !== undefined) {
          setLogoPlacement(b.logoPlacement);
          try { localStorage.setItem(LOGO_PLACEMENT_KEY, b.logoPlacement); } catch {}
        }
        if (b.brandScale !== undefined) {
          setBrandScale(Number(b.brandScale));
          try { localStorage.setItem(BRAND_SCALE_KEY, String(b.brandScale)); } catch {}
        }
        if (b.brandAlign !== undefined) {
          setBrandAlign(b.brandAlign);
          try { localStorage.setItem(BRAND_ALIGN_KEY, b.brandAlign); } catch {}
        }
        if (b.logoRadius !== undefined) {
          setLogoRadius(Number(b.logoRadius));
          try { localStorage.setItem(LOGO_RADIUS_KEY, String(b.logoRadius)); } catch {}
        }
        if (b.brandName !== undefined) {
          setBrandName(b.brandName);
          try { localStorage.setItem(BRAND_NAME_KEY, b.brandName); } catch {}
        }
        if (b.brandSubtitle !== undefined) {
          setBrandSubtitle(b.brandSubtitle);
          try { localStorage.setItem(BRAND_SUBTITLE_KEY, b.brandSubtitle); } catch {}
        }
        if (b.brandFont !== undefined) {
          setBrandFont(b.brandFont);
          try { localStorage.setItem(BRAND_FONT_KEY, b.brandFont); } catch {}
        }
        if (b.brandWeight !== undefined) {
          setBrandWeight(b.brandWeight);
          try { localStorage.setItem(BRAND_WEIGHT_KEY, b.brandWeight); } catch {}
        }
        if (b.brandColor !== undefined) {
          setBrandColor(b.brandColor);
          try { localStorage.setItem(BRAND_COLOR_KEY, b.brandColor); } catch {}
        }
        if (b.subtitleScale !== undefined) {
          setSubtitleScale(Number(b.subtitleScale));
          try { localStorage.setItem(SUBTITLE_SCALE_KEY, String(b.subtitleScale)); } catch {}
        }
        if (b.subtitleColor !== undefined) {
          setSubtitleColor(b.subtitleColor);
          try { localStorage.setItem(SUBTITLE_COLOR_KEY, b.subtitleColor); } catch {}
        }
        return;
      }
    } catch {}
    
    // Fallback
    try {
      const d = localStorage.getItem(LOGO_LS_KEY); if (d) setLogoData(d); else setLogoData('');
      const s = localStorage.getItem(LOGO_SIZE_KEY); if (s) setLogoSize(Number(s));
      const p = localStorage.getItem(LOGO_POS_KEY); if (p) setLogoPos(p as 'left' | 'center' | 'right');
      const pl = localStorage.getItem(LOGO_PLACEMENT_KEY); if (pl) setLogoPlacement(pl as 'top' | 'inline');
      const bs = localStorage.getItem(BRAND_SCALE_KEY); if (bs) setBrandScale(Number(bs));
      const ba = localStorage.getItem(BRAND_ALIGN_KEY); if (ba) setBrandAlign(ba as 'left' | 'center' | 'right');
      const lr = localStorage.getItem(LOGO_RADIUS_KEY); if (lr) setLogoRadius(Number(lr));
      const bn = localStorage.getItem(BRAND_NAME_KEY); if (bn) setBrandName(bn); else setBrandName('SOLID STRATEGY');
      const bsub = localStorage.getItem(BRAND_SUBTITLE_KEY); if (bsub) setBrandSubtitle(bsub); else setBrandSubtitle('THE MARKET HOOD');
      const bf = localStorage.getItem(BRAND_FONT_KEY); if (bf) setBrandFont(bf); else setBrandFont("'Inter', sans-serif");
      const bw = localStorage.getItem(BRAND_WEIGHT_KEY); if (bw) setBrandWeight(bw); else setBrandWeight('800');
      const bc = localStorage.getItem(BRAND_COLOR_KEY); if (bc) setBrandColor(bc); else setBrandColor('default');
      const ss = localStorage.getItem(SUBTITLE_SCALE_KEY); if (ss) setSubtitleScale(Number(ss)); else setSubtitleScale(100);
      const sc = localStorage.getItem(SUBTITLE_COLOR_KEY); if (sc) setSubtitleColor(sc); else setSubtitleColor('default');
    } catch {}
  }, []);

  useEffect(() => {
    loadBrandingSettings();
  }, [isAuth, loadBrandingSettings]);

  useEffect(() => {
    window.addEventListener('branding-settings-changed', loadBrandingSettings);
    return () => {
      window.removeEventListener('branding-settings-changed', loadBrandingSettings);
    };
  }, [loadBrandingSettings]);

  // Logo upload — only JPEG and PNG allowed
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      triggerToast("Image size exceeds 2MB limit! Please upload a smaller image.", 'warning');
      return;
    }
    const fileType = file.type.toLowerCase();
    const fileName = file.name.toLowerCase();
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    const hasValidExt = fileName.endsWith('.jpg') || fileName.endsWith('.jpeg') || fileName.endsWith('.png');
    if (!validTypes.includes(fileType) && !hasValidExt) {
      triggerToast('Only JPEG and PNG images are allowed!', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      // Store original file as-is — zero quality loss
      const data = ev.target?.result as string;
      setLogoData(data);
      saveBrandingToDb({ logoData: data });
      try { localStorage.setItem(LOGO_LS_KEY, data); } catch {}
    };
    reader.readAsDataURL(file);
  };

  const resetLogo = () => {
    setLogoData('');
    setLogoSize(100);
    setLogoPos('center');
    setLogoPlacement('top');
    setBrandScale(100);
    setBrandAlign('left');
    setLogoRadius(8);
    setBrandName('SOLID STRATEGY');
    setBrandSubtitle('THE MARKET HOOD');
    setBrandFont("'Inter', sans-serif");
    setBrandWeight('800');
    setBrandColor('default');
    setSubtitleScale(100);
    setSubtitleColor('default');
    saveBrandingToDb({
      logoData: '',
      logoSize: 100,
      logoPos: 'center',
      logoPlacement: 'top',
      brandScale: 100,
      brandAlign: 'left',
      logoRadius: 8,
      brandName: 'SOLID STRATEGY',
      brandSubtitle: 'THE MARKET HOOD',
      brandFont: "'Inter', sans-serif",
      brandWeight: '800',
      brandColor: 'default',
      subtitleScale: 100,
      subtitleColor: 'default',
    });
    try {
      localStorage.removeItem(LOGO_LS_KEY);
      localStorage.removeItem(LOGO_SIZE_KEY);
      localStorage.removeItem(LOGO_POS_KEY);
      localStorage.removeItem(LOGO_PLACEMENT_KEY);
      localStorage.removeItem(BRAND_SCALE_KEY);
      localStorage.removeItem(BRAND_ALIGN_KEY);
      localStorage.removeItem(LOGO_RADIUS_KEY);
      localStorage.removeItem(BRAND_NAME_KEY);
      localStorage.removeItem(BRAND_SUBTITLE_KEY);
      localStorage.removeItem(BRAND_FONT_KEY);
      localStorage.removeItem(BRAND_WEIGHT_KEY);
      localStorage.removeItem(BRAND_COLOR_KEY);
      localStorage.removeItem(SUBTITLE_SCALE_KEY);
      localStorage.removeItem(SUBTITLE_COLOR_KEY);
    } catch {}
  };

  const saveSizePos = (size: number, pos: string) => {
    setLogoSize(size);
    setLogoPos(pos as 'left' | 'center' | 'right');
    saveBrandingToDb({ logoSize: size, logoPos: pos });
    try {
      localStorage.setItem(LOGO_SIZE_KEY, String(size));
      localStorage.setItem(LOGO_POS_KEY, pos);
    } catch {}
  };

  const getBrandColor = () => {
    switch (brandColor) {
      case 'gold': return 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)';
      case 'accent': return 'linear-gradient(135deg, var(--accent) 0%, var(--accent-hover) 100%)';
      case 'neon': return 'linear-gradient(135deg, #60a5fa 0%, #06b6d4 100%)';
      default: return 'var(--text-bright)';
    }
  };

  const getSubtitleColor = () => {
    switch (subtitleColor) {
      case 'accent': return 'var(--accent)';
      case 'muted': return 'var(--text-muted)';
      case 'white': return 'var(--text-bright)';
      default: return 'var(--accent)';
    }
  };

  const updatePlacement = (pl: 'top' | 'inline') => {
    setLogoPlacement(pl);
    saveBrandingToDb({ logoPlacement: pl });
    try {
      localStorage.setItem(LOGO_PLACEMENT_KEY, pl);
    } catch {}
  };

  const updateBrandScale = (scale: number) => {
    setBrandScale(scale);
    saveBrandingToDb({ brandScale: scale });
    try {
      localStorage.setItem(BRAND_SCALE_KEY, String(scale));
    } catch {}
  };

  const updateBrandAlign = (align: 'left' | 'center' | 'right') => {
    setBrandAlign(align);
    saveBrandingToDb({ brandAlign: align });
    try {
      localStorage.setItem(BRAND_ALIGN_KEY, align);
    } catch {}
  };

  const updateLogoRadius = (r: number) => {
    setLogoRadius(r);
    saveBrandingToDb({ logoRadius: r });
    try {
      localStorage.setItem(LOGO_RADIUS_KEY, String(r));
    } catch {}
  };

  // Paper reset
  const handleResetPaper = async () => {
    setResetting(true);
    try {
      await settingsApi.resetPaper();
      trading?.setPaperBalance(0);
      setResumeMsg('Paper balance reset to $0');
      setTimeout(() => setResumeMsg(''), 3000);
    } catch (e: unknown) { triggerToast(e instanceof Error ? e.message : 'Reset failed', 'error'); }
    finally { setResetting(false); }
  };

  // Stop ALL bots
  const handleStopAll = async () => {
    setStoppingAll(true);
    try {
      await api.post('/api/v1/bots/stop-all');
      setResumeMsg('✓ All bots stopped');
      setTimeout(() => setResumeMsg(''), 4000);
      if (isOnDashboard) {
        router.refresh();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('dashboard-force-refresh'));
        }
      }
    } catch (e: unknown) {
      setResumeErr(e instanceof Error ? e.message : 'Stop failed');
      setTimeout(() => setResumeErr(''), 5000);
    } finally { setStoppingAll(false); }
  };

  // Restart ALL bots (stop then start)
  const handleRestartAll = async () => {
    setRestarting(true);
    try {
      await api.post('/api/v1/bots/restart-all');
      setResumeMsg('✓ All bots restarted');
      setTimeout(() => setResumeMsg(''), 4000);
      if (isOnDashboard) {
        router.refresh();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('dashboard-force-refresh'));
        }
      }
    } catch (e: unknown) {
      setResumeErr(e instanceof Error ? e.message : 'Restart failed');
      setTimeout(() => setResumeErr(''), 5000);
    } finally { setRestarting(false); }
  };

  // Stop running backtest
  const handleStopBacktest = () => {
    const lane = pathname.startsWith('/backtest-long') ? 'spot' : 'futures';
    backtest?.abort(lane);
    setResumeMsg('✓ Backtest stopped');
    setTimeout(() => setResumeMsg(''), 3000);
  };

  // Reset backtest results
  const handleResetBacktest = () => {
    const lane = pathname.startsWith('/backtest-long') ? 'spot' : 'futures';
    backtest?.reset(lane);
    setResumeMsg('✓ Results cleared');
    setTimeout(() => setResumeMsg(''), 3000);
  };

  // Resume — reconnect saved API keys
  const handleResume = async () => {
    setResuming(true); setResumeMsg(''); setResumeErr('');
    try {
      await settingsApi.resume();
      setResumeMsg('✓ Reconnected successfully!');
      setTimeout(() => setResumeMsg(''), 4000);
      if (pathname.startsWith('/dashboard')) {
        router.refresh();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('dashboard-force-refresh'));
        }
      }
    } catch (e: unknown) {
      setResumeErr(e instanceof Error ? e.message : 'Reconnect failed — try refreshing the page');
      setTimeout(() => setResumeErr(''), 5000);
    } finally { setResuming(false); }
  };

  // Reconnect & Resume active backtests
  const handleBacktestReconnect = async () => {
    setResuming(true); setResumeMsg(''); setResumeErr('');
    try {
      if (backtest?.syncActiveJobs) {
        const lane = pathname.startsWith('/backtest-long') ? 'spot' : 'futures';
        await backtest.syncActiveJobs(lane);
      }
      setResumeMsg('✓ Reconnected & Resumed successfully!');
      setTimeout(() => setResumeMsg(''), 4000);
    } catch (e: unknown) {
      setResumeErr(e instanceof Error ? e.message : 'Reconnect failed — try refreshing the page');
      setTimeout(() => setResumeErr(''), 5000);
    } finally {
      setResuming(false);
    }
  };

  // Per-theme color pills for the appearance manager
  const THEME_META: Record<string, { sub: string; pills: string[] }> = {
    'dark-navy':        { sub: 'Default · Classic Blue',    pills: ['#3b82f6', '#1a2437', '#22c55e'] },
    'midnight-purple':  { sub: 'Dark · Rich Violet',        pills: ['#a855f7', '#1c1433', '#34d399'] },
    'deep-ocean':       { sub: 'Dark · Cyan Depths',        pills: ['#06b6d4', '#0e1e2e', '#4ade80'] },
    'terminal-green':   { sub: 'Hacker · Emerald Grid',     pills: ['#10b981', '#0c1f17', '#4ade80'] },
    'full-white':       { sub: 'Premium · Slate White',     pills: ['#0f172a', '#ffffff', '#16a34a'] },
    'full-dark':        { sub: 'Cotton Blue · Deep HUD',    pills: ['#60a5fa', '#070b14', '#3b82f6'] },
    'ultra-dark':       { sub: 'Matte Black · Pure White Chrome', pills: ['#FFFFFF', '#18181c', '#ef4444'] },
  };

  if (!mounted) {
    return (
      <>
        <div className="sidebar-overlay" />
        <aside className="sidebar-panel" />
      </>
    );
  }

  return (
    <>
      {/* Mobile overlay */}
      <div 
        className={`sidebar-overlay ${isOpen ? 'visible' : ''}`} 
        onClick={() => setIsOpen(false)} 
      />
      <aside className={`sidebar-panel ${isOpen ? 'sidebar-open' : ''}`}>
      {/* ── Branding ──────────────────────────────────────────── */}
      <div 
        className="hide-on-tablet-mobile"
        style={{ 
          padding: '12px 14px 10px', 
          borderBottom: '1px solid var(--border-color)', 
          display: 'flex', 
          flexDirection: logoPlacement === 'top' ? 'column' : 'row',
          alignItems: logoPlacement === 'top' ? (logoPos === 'left' ? 'flex-start' : logoPos === 'right' ? 'flex-end' : 'center') : 'center',
          justifyContent: logoPlacement === 'top' ? 'center' : (logoPos === 'left' ? 'flex-start' : logoPos === 'right' ? 'flex-end' : 'center'),
          textAlign: brandAlign,
          gap: logoPlacement === 'top' ? 8 : 10 
        }}
      >
        {logoData ? (
          <img
            src={logoData}
            alt="Brand Logo"
            style={{
              width: 32 * (logoSize / 100),
              height: 'auto',
              maxHeight: 40 * (logoSize / 100),
              borderRadius: logoRadius,
              objectFit: 'contain',
              flexShrink: 0,
              alignSelf: logoPlacement === 'top' ? (logoPos === 'left' ? 'flex-start' : logoPos === 'right' ? 'flex-end' : 'center') : 'auto',
            }}
          />
        ) : (
          <div 
            className="sidebar-text-logo"
            style={{
              width: 28 * (logoSize / 100), 
              height: 28 * (logoSize / 100), 
              borderRadius: logoRadius,
              background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontWeight: 900, 
              color: '#fff', 
              fontSize: 13 * (logoSize / 100), 
              fontFamily: 'var(--font-display)',
              flexShrink: 0,
              alignSelf: logoPlacement === 'top' ? (logoPos === 'left' ? 'flex-start' : logoPos === 'right' ? 'flex-end' : 'center') : 'auto',
            }}
          >
            S
          </div>
        )}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: logoPlacement === 'top' ? (brandAlign === 'left' ? 'flex-start' : brandAlign === 'right' ? 'flex-end' : 'center') : 'flex-start',
        }}>
          <span style={{ 
            fontSize: 13 * (brandScale / 100), 
            fontWeight: brandWeight as any, 
            fontFamily: brandFont, 
            letterSpacing: '0.03em', 
            lineHeight: 1.2,
            textAlign: brandAlign,
            background: brandColor !== 'default' ? getBrandColor() : 'none',
            WebkitBackgroundClip: brandColor !== 'default' ? 'text' : 'unset',
            WebkitTextFillColor: brandColor !== 'default' ? 'transparent' : 'unset',
            color: brandColor === 'default' ? 'var(--text-bright)' : 'transparent',
            display: 'inline-block',
          }}>
            {brandName}
          </span>
          <span style={{ 
            fontSize: 9 * (brandScale / 100) * (subtitleScale / 100), 
            fontWeight: 700, 
            color: getSubtitleColor(), 
            textTransform: 'uppercase', 
            letterSpacing: '0.06em',
            textAlign: brandAlign,
            display: 'inline-block',
            marginTop: 2,
          }}>
            {brandSubtitle}
          </span>
        </div>
      </div>

      {/* Scrollable Container for Navigation & Options to prevent scrollbar gaps in header */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

      {/* ── Impersonation Banner (shown when admin is viewing a user's workspace) ── */}
      {isImpersonating && impersonatedUser && (
        <div style={{
          margin: '8px 10px',
          padding: '10px 12px',
          borderRadius: 10,
          background: 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(239,68,68,0.12))',
          border: '1px solid rgba(245,158,11,0.5)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          boxShadow: '0 0 12px rgba(245,158,11,0.15)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Eye size={11} color="#f59e0b" />
            <span style={{ fontSize: 9, fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Viewing as User
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 26, height: 26, borderRadius: '50%',
              background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: 800, color: '#fff', flexShrink: 0,
            }}>
              {impersonatedUser.username.substring(0, 2).toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fbbf24', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {impersonatedUser.username}
              </div>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.45)' }}>{impersonatedUser.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { auth?.stopImpersonating(); router.push('/admin/dashboard'); }}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              width: '100%', padding: '5px 8px', borderRadius: 6,
              background: 'rgba(239,68,68,0.2)', border: '1px solid rgba(239,68,68,0.4)',
              color: '#fca5a5', fontSize: 10, fontWeight: 700, cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.35)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.2)')}
          >
            <EyeOff size={10} /> Exit View → Admin Panel
          </button>
        </div>
      )}

      {/* ── Navigation ────────────────────────────────────────── */}
      <nav style={{ padding: '8px 10px', flex: 1 }}>
        <div className="section-title" style={{ padding: '0 4px', marginBottom: 8 }}>
          Navigation
        </div>

        {/* Live backtest indicator — visible on any page except the active backtest page */}
        {(btRunning || btDone) && pathname !== activeBtHref && activeBt && (
          <Link href={activeBtHref} style={{ textDecoration: 'none', display: 'block', marginBottom: 6 }}>
            <div style={{
              padding: '8px 10px', borderRadius: 8,
              background: btRunning ? 'rgba(99,102,241,0.12)' : 'rgba(52,211,153,0.08)',
              border: `1px solid ${btRunning ? 'rgba(99,102,241,0.4)' : 'rgba(52,211,153,0.3)'}`,
              cursor: 'pointer',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                {btRunning
                  ? <RefreshCw size={11} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
                  : <Zap size={11} color="var(--profit)" />}
                <span style={{ fontSize: 11, fontWeight: 700, color: btRunning ? 'var(--accent)' : 'var(--profit)' }}>
                  {futuresRunning && spotRunning
                    ? 'Futures + Spot Running…'
                    : futuresRunning
                      ? 'Futures Backtest Running…'
                      : spotRunning
                        ? 'Spot Backtest Running…'
                        : 'Backtest Complete ✓'}
                </span>
              </div>
              {activeBt.totalCount > 1 && (
                <>
                  <div style={{ height: 3, borderRadius: 2, background: 'var(--bg-input)', overflow: 'hidden', marginBottom: 4 }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.round((activeBt.completedCount / activeBt.totalCount) * 100)}%`,
                      background: btRunning ? 'var(--accent)' : 'var(--profit)',
                      borderRadius: 2, transition: 'width 0.4s',
                    }} />
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                    {activeBt.completedCount} / {activeBt.totalCount} coins · click to view
                  </div>
                </>
              )}
            </div>
          </Link>
        )}

        {/* Nav links */}
        {NAV.filter(item => hasPermission(item.permission)).map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '7px 10px', borderRadius: 8, marginBottom: 2,
                background: active ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                color: active ? 'var(--text-bright)' : 'var(--text-secondary)',
                borderLeft: active ? '3px solid var(--accent)' : '3px solid transparent',
                paddingLeft: active ? 7 : 10,
                transition: 'all var(--transition-fast)',
                cursor: 'pointer',
              }}
                onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'var(--bg-card-hover)'; }}
                onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
                <Icon size={15} />
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700 }}>{item.label}</div>
                  <div style={{ fontSize: 8.5, opacity: 0.65, fontWeight: 500 }}>{item.sub}</div>
                </div>
              </div>
            </Link>
          );
        })}

        {/* Admin Panel (CEO / Admin ONLY) */}
        {hasPermission('can_access_admin') && (
          <Link href="/admin/dashboard" style={{ textDecoration: 'none' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '7px 10px', borderRadius: 8, marginBottom: 2,
              background: pathname === '/admin/dashboard' ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
              color: pathname === '/admin/dashboard' ? 'var(--text-bright)' : 'var(--text-secondary)',
              borderLeft: pathname === '/admin/dashboard' ? '3px solid var(--accent)' : '3px solid transparent',
              paddingLeft: pathname === '/admin/dashboard' ? 7 : 10,
              transition: 'all var(--transition-fast)',
              cursor: 'pointer',
            }}
              onMouseEnter={(e) => { if (pathname !== '/admin/dashboard') (e.currentTarget as HTMLElement).style.background = 'var(--bg-card-hover)'; }}
              onMouseLeave={(e) => { if (pathname !== '/admin/dashboard') (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
              <Shield size={15} />
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  Admin Panel
                  {pendingCount > 0 && (
                    <>
                      <style>{`
                        @keyframes pulseGlow {
                          0%, 100% { transform: scale(1); box-shadow: 0 0 6px rgba(239, 68, 68, 0.5); }
                          50% { transform: scale(1.05); box-shadow: 0 0 14px rgba(239, 68, 68, 0.9); }
                        }
                      `}</style>
                      <span style={{
                        background: 'linear-gradient(135deg, var(--loss) 0%, #ff6b6b 100%)',
                        color: '#fff',
                        fontSize: '9px',
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        display: 'inline-block',
                        animation: 'pulseGlow 1.5s infinite ease-in-out',
                        boxShadow: '0 0 8px rgba(239, 68, 68, 0.6)',
                      }}>
                        {pendingCount} REQ
                      </span>
                    </>
                  )}
                </div>
                <div style={{ fontSize: 8.5, opacity: 0.65, fontWeight: 500 }}>CEO / Admin Dashboard</div>
              </div>
            </div>
          </Link>
        )}

        {/* System status */}
        <div style={{ marginTop: 10, padding: '0 4px' }}>
          <div className="section-title" style={{ marginBottom: 5 }}>System</div>
          {[
            { label: 'Engine', status: 'ACTIVE', icon: Cpu },
            { label: 'WebSocket', status: 'LIVE', icon: Activity },
            { label: 'Backtest', status: 'READY', icon: Zap },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '5px 2px', marginBottom: 2,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 11 }}>
                  <Icon size={11} />{item.label}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div className="pulse-dot" style={{ width: 6, height: 6 }} />
                  <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--profit)' }}>{item.status}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick actions — Context-Aware */}
        <div style={{ marginTop: 8, padding: '0 4px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="section-title" style={{ marginBottom: 4 }}>
            {isOnDashboard ? 'Dashboard Controls' : 'Backtest Controls'}
          </div>

          {/* ── DASHBOARD MODE ────────────────────────────────────── */}
          {isOnDashboard && (
            <>
              {/* Reconnect */}
              <button type="button" onClick={handleResume} disabled={resuming}
                id="sidebar-reconnect-btn"
                className="btn btn-accent btn-sm"
                style={{ width: '100%', justifyContent: 'center' }}>
                {resuming
                  ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} />
                  : <RefreshCw size={12} />}
                {resuming ? 'Reconnecting…' : 'Reconnect'}
              </button>

              {/* Stop All Bots & Restart All Bots in one line */}
              {hasPermission('can_manage_bots') && (
                <div className="sidebar-controls-row" style={{ display: 'flex', gap: 6, width: '100%' }}>
                  <button type="button" onClick={handleStopAll} disabled={stoppingAll}
                    id="sidebar-stop-all-btn"
                    className="btn btn-sm"
                    style={{
                      flex: 1, justifyContent: 'center',
                      background: 'rgba(239,68,68,0.10)',
                      color: 'var(--loss)',
                      border: '1px solid rgba(239,68,68,0.30)',
                      fontSize: '10px',
                      padding: '8px 4px',
                      whiteSpace: 'nowrap',
                    }}>
                    {stoppingAll
                      ? <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
                      : <StopCircle size={11} />}
                    {stoppingAll ? 'Stopping…' : 'Stop All'}
                  </button>

                  <button type="button" onClick={handleRestartAll} disabled={restarting}
                    id="sidebar-restart-all-btn"
                    className="btn btn-sm"
                    style={{
                      flex: 1, justifyContent: 'center',
                      background: 'rgba(245,158,11,0.10)',
                      color: 'var(--warning)',
                      border: '1px solid rgba(245,158,11,0.30)',
                      fontSize: '10px',
                      padding: '8px 4px',
                      whiteSpace: 'nowrap',
                    }}>
                    {restarting
                      ? <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
                      : <RotateCw size={11} />}
                    {restarting ? 'Restarting…' : 'Restart All'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* ── BACKTEST MODE ─────────────────────────────────────── */}
          {isOnBacktest && (
            <>
              {/* Stop Backtest */}
              <button type="button" onClick={handleStopBacktest}
                id="sidebar-stop-backtest-btn"
                disabled={!btRunning}
                className="btn btn-sm"
                style={{
                  width: '100%', justifyContent: 'center',
                  background: btRunning ? 'rgba(239,68,68,0.12)' : 'var(--bg-input)',
                  color: btRunning ? 'var(--loss)' : 'var(--text-muted)',
                  border: `1px solid ${btRunning ? 'rgba(239,68,68,0.35)' : 'var(--border-color)'}`,
                  cursor: btRunning ? 'pointer' : 'not-allowed',
                }}>
                <Square size={12} />
                Stop Backtest
              </button>

              {/* Reset Results & Reconnect Backend in one line */}
              <div style={{ display: 'flex', gap: 6, width: '100%' }}>
                <button type="button" onClick={handleResetBacktest}
                  id="sidebar-reset-backtest-btn"
                  disabled={!btDone && !btRunning}
                  className="btn btn-sm"
                  style={{
                    flex: 1, justifyContent: 'center',
                    background: 'rgba(99,102,241,0.06)',
                    color: (btDone || btRunning) ? 'var(--accent)' : 'var(--text-muted)',
                    border: `1px solid ${(btDone || btRunning) ? 'rgba(99,102,241,0.3)' : 'var(--border-color)'}`,
                    cursor: (btDone || btRunning) ? 'pointer' : 'not-allowed',
                    fontSize: '10px',
                    padding: '8px 4px',
                    whiteSpace: 'nowrap',
                  }}>
                  <RotateCcw size={11} />
                  Reset Results
                </button>

                <button type="button" onClick={handleBacktestReconnect} disabled={resuming}
                  className="btn btn-accent btn-sm"
                  style={{
                    flex: 1, justifyContent: 'center',
                    fontSize: '10px',
                    padding: '8px 4px',
                    whiteSpace: 'nowrap',
                  }}>
                  {resuming
                    ? <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
                    : <RefreshCw size={11} />}
                  {resuming ? 'Connecting…' : 'Reconnect'}
                </button>
              </div>
            </>
          )}

          {/* Status messages */}
          {resumeMsg && <p style={{ fontSize: 9, color: 'var(--profit)', textAlign: 'center' }}>{resumeMsg}</p>}
          {resumeErr && <p style={{ fontSize: 9, color: 'var(--loss)', textAlign: 'center' }}>⚠ {resumeErr}</p>}
        </div>
      </nav>

      {/* ── Settings Panel (Theme + Logo) ────────────────────── */}
      <div style={{ borderTop: '1px solid var(--border-color)', padding: '10px 12px' }}>
        <button
          type="button"
          onClick={() => setShowSettings(s => !s)}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            width: '100%', background: 'transparent', border: 'none',
            color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px 4px',
            borderRadius: 6, fontSize: 11, fontWeight: 700,
          }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Settings size={13} />
            Settings
          </div>
          <ChevronDown size={12} className={`expandable-chevron${showSettings ? ' open' : ''}`} />
        </button>

        {showSettings && (
          <div style={{ paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 14 }} className="slide-in-left">

            {/* ── Premium Theme Selector ── */}
            <div style={{ marginBottom: 4 }}>
              <div style={{
                fontSize: 9, color: 'var(--text-muted)', fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                <span style={{
                  width: 14, height: 14, borderRadius: 4,
                  background: 'var(--accent-dim)', border: '1px solid var(--border-accent)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', display: 'block' }} />
                </span>
                Appearance
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                {THEMES.map(t => {
                  const active = t.id === themeId;
                  
                  // Label & Icon definition
                  let label = 'Light';
                  let ThemeIcon = Sun;
                  let iconColor = active ? 'var(--accent)' : 'currentColor';
                  
                  if (t.id === 'ultra-dark') {
                    label = 'Amoled';
                    ThemeIcon = Moon;
                  } else if (t.id === 'full-dark') {
                    label = 'Dark';
                    ThemeIcon = Palette;
                  }

                  // Force icon color to white for active Light theme
                  if (t.id === 'full-white' && active) {
                    iconColor = '#ffffff';
                  }
                  
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      title={`Switch to ${t.name}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '10px 4px',
                        borderRadius: 12,
                        background: active 
                          ? (t.id === 'full-white' ? '#000000' : 'var(--accent-dim, rgba(255,255,255,0.06))')
                          : 'rgba(255,255,255,0.02)',
                        border: `1.5px solid ${active ? 'var(--accent)' : 'rgba(255,255,255,0.06)'}`,
                        color: active 
                          ? (t.id === 'full-white' ? '#ffffff' : 'var(--text-bright)') 
                          : 'var(--text-secondary)',
                        cursor: 'pointer',
                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: active ? '0 0 12px var(--accent-glow)' : 'none',
                        flex: 1,
                      }}
                      onMouseEnter={e => {
                        if (!active) {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
                          e.currentTarget.style.color = 'var(--text-primary)';
                        }
                      }}
                      onMouseLeave={e => {
                        if (!active) {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                          e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
                          e.currentTarget.style.color = 'var(--text-secondary)';
                        }
                      }}
                    >
                      <ThemeIcon size={14} color={iconColor} />
                      <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.01em' }}>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>


            {/* ── User Profile Picture Customizer (Only visible if logged in) ── */}
            {isAuth && user && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--border-color)', paddingTop: 6 }}>
                <div style={{
                  fontSize: 9, color: 'var(--text-muted)', fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  <User size={10} color="var(--accent)" />
                  My Account Profile
                </div>
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(true)}
                  style={{
                    width: '100%',
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 12px', borderRadius: 10,
                    background: 'var(--bg-input)',
                    color: 'var(--text-primary)',
                    border: '1.5px solid var(--border-color)',
                    cursor: 'pointer', transition: 'all 0.2s',
                    fontSize: 11, fontWeight: 700,
                    justifyContent: 'center',
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
                >
                  <User size={12} />
                  Update Profile Settings
                </button>
              </div>
            )}

            {/* ── User Auth Panel Spacer ── */}
            <div style={{ height: 4 }} />

          </div>
        )}
      </div>

      {/* ── User Auth Panel ── */}
      <div 
        className="hide-on-tablet-mobile"
        style={{
        borderTop: '1px solid var(--border-color)',
        padding: '14px 12px',
        background: 'linear-gradient(180deg, transparent 0%, rgba(255, 255, 255, 0.005) 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}>
        {isAuth && user ? (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: 10,
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.015) 0%, rgba(255, 255, 255, 0.002) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.04)',
            borderRadius: 14,
            padding: '12px 12px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            transition: 'all 0.3s ease',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            e.currentTarget.style.boxShadow = '0 12px 40px rgba(0, 0, 0, 0.3), 0 0 10px rgba(59, 130, 246, 0.05)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.04)';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.2)';
          }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {/* Dynamic Sized & Rounded Avatar Container */}
              {displayUser.avatar ? (
                <div 
                  onClick={() => setIsProfileModalOpen(true)}
                  title="Click to update profile settings"
                  style={{
                    width: displayUser.avatar_size || 32,
                    height: displayUser.avatar_size || 32,
                    borderRadius: `${displayUser.avatar_radius !== undefined ? displayUser.avatar_radius : 50}%`,
                    border: '1.5px solid var(--border-color)',
                    background: 'var(--bg-input)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                    boxShadow: '0 0 10px var(--accent-glow)',
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.transform = 'scale(1.05)';
                    e.currentTarget.style.borderColor = 'var(--accent)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.borderColor = 'var(--border-color)';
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
                      transform: `translate(${(displayUser.avatar_x || 0) * ((displayUser.avatar_size || 32) / 150)}px, ${(displayUser.avatar_y || 0) * ((displayUser.avatar_size || 32) / 150)}px) scale(${displayUser.avatar_zoom || 1.0}) rotate(${displayUser.avatar_rotate || 0}deg)`,
                      filter: `brightness(${displayUser.avatar_brightness !== undefined ? displayUser.avatar_brightness : 1.0}) contrast(${displayUser.avatar_contrast !== undefined ? displayUser.avatar_contrast : 1.0}) grayscale(${displayUser.avatar_grayscale !== undefined ? displayUser.avatar_grayscale : 0.0})`,
                      pointerEvents: 'none',
                      userSelect: 'none',
                    }}
                  />
                </div>
              ) : (
                <div style={{
                  width: displayUser.avatar_size || 32,
                  height: displayUser.avatar_size || 32,
                  borderRadius: `${displayUser.avatar_radius !== undefined ? displayUser.avatar_radius : 50}%`,
                  border: '1.5px solid var(--border-color)',
                  background: 'linear-gradient(135deg, var(--accent) 0%, #3b82f6 50%, #8b5cf6 100%)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  fontSize: Math.max((displayUser.avatar_size || 32) * 0.35, 10),
                  boxShadow: '0 0 10px var(--accent-glow)',
                  cursor: 'pointer',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
                  onClick={() => setIsProfileModalOpen(true)}
                  title="Click to update profile settings"
                  onMouseEnter={e => {
                    e.currentTarget.style.transform = 'scale(1.05)';
                    e.currentTarget.style.borderColor = 'var(--accent)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                  }}
                >
                  {displayUser.username.substring(0, 2).toUpperCase()}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5 * ((displayUser.profile_name_scale || 100) / 100), fontWeight: 800, color: 'var(--text-bright)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', fontFamily: 'var(--font-display)', letterSpacing: '0.01em', flexShrink: 1 }}>
                    {displayUser.username}
                  </div>
                  {/* Live green dot for normal users next to their username */}
                  {!['FOUNDER', 'CO_FOUNDER', 'CEO', 'ADMIN', 'MANAGER'].includes(displayUser.role) && (
                    <span className="pulse-dot" style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#22c55e',
                      boxShadow: '0 0 8px #22c55e, 0 0 14px rgba(34,197,94,0.5)',
                      display: 'inline-block',
                      flexShrink: 0,
                    }} />
                  )}
                </div>

                {/* Role badge row — only for privileged roles */}
                {['FOUNDER', 'CO_FOUNDER', 'CEO', 'ADMIN', 'MANAGER'].includes(displayUser.role) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                    <span style={{
                      fontSize: 8,
                      fontWeight: 900,
                      letterSpacing: '0.05em',
                      padding: '2px 6px',
                      borderRadius: 5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      textTransform: 'uppercase',
                      // Premium role-based styled gradients
                      background: displayUser.role === 'FOUNDER'
                        ? 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)'
                        : displayUser.role === 'CO_FOUNDER'
                          ? 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)'
                        : displayUser.role === 'CEO'
                          ? 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)'
                          : displayUser.role === 'ADMIN'
                            ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)'
                            : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', // Manager = green
                      color: displayUser.role === 'CEO' ? '#111827' : '#ffffff',
                      boxShadow: displayUser.role === 'FOUNDER'
                        ? '0 0 10px rgba(236, 72, 153, 0.45)'
                        : displayUser.role === 'CO_FOUNDER'
                          ? '0 0 8px rgba(20, 184, 166, 0.35)'
                        : displayUser.role === 'CEO'
                          ? '0 0 8px rgba(245, 158, 11, 0.35)'
                          : displayUser.role === 'ADMIN'
                            ? '0 0 8px rgba(239, 68, 68, 0.35)'
                            : '0 0 8px rgba(16, 185, 129, 0.35)',
                    }}>
                      {displayUser.role}
                    </span>
                    
                    {/* Live green dot next to the role badge */}
                    <span className="pulse-dot" style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#22c55e',
                      boxShadow: '0 0 8px #22c55e, 0 0 14px rgba(34,197,94,0.5)',
                      display: 'inline-block',
                      marginLeft: 2,
                      flexShrink: 0,
                    }} />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => auth?.logout().then(() => router.push('/auth/login'))}
                title="Log Out"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  padding: 6,
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#fff';
                  e.currentTarget.style.background = 'rgba(239,68,68,0.2)';
                  e.currentTarget.style.borderColor = 'rgba(239,68,68,0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--text-muted)';
                  e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                }}
              >
                <LogOut size={13} />
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>You are in Demo/Legacy mode.</div>
            <div style={{ display: 'flex', gap: 4 }}>
              <Link href="/auth/login" style={{ flex: 1, textDecoration: 'none' }}>
                <button type="button" className="btn btn-xs btn-accent" style={{ width: '100%', justifyContent: 'center', fontSize: 10, padding: '4px 8px' }}>
                  Login
                </button>
              </Link>
              <Link href="/auth/signup" style={{ flex: 1, textDecoration: 'none' }}>
                <button type="button" className="btn btn-xs btn-ghost" style={{ width: '100%', justifyContent: 'center', fontSize: 10, padding: '4px 8px', border: '1px solid var(--border-color)', background: 'var(--bg-input)' }}>
                  Sign Up
                </button>
              </Link>
            </div>
          </div>
        )}
      </div>

      </div> {/* End Scrollable Container */}

      {/* Profile Settings Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </aside>
  </>
);
}
