import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTheme, ThemeMode } from '@/hooks/useTheme';
import { useTradingMode, type TradingMode } from '@/hooks/useTradingMode';

interface TopbarProps {
  onMenuToggle: () => void;
  showMenuButton: boolean;
}

const themeIcons: { id: ThemeMode; icon: string; title: string }[] = [
  { id: 'amoled', icon: 'ri-contrast-line', title: 'AMOLED' },
  { id: 'dark', icon: 'ri-moon-line', title: 'Dark' },
  { id: 'light', icon: 'ri-sun-line', title: 'Light' },
];

const modeOptions: { mode: TradingMode; label: string; shortLabel: string; icon: string; description: string }[] = [
  { mode: 'paper', label: 'Paper Trading', shortLabel: 'Paper', icon: 'ri-test-tube-line', description: 'Virtual funds, zero risk' },
  { mode: 'demo', label: 'Demo Trading', shortLabel: 'Demo', icon: 'ri-computer-line', description: 'Simulated live environment' },
  { mode: 'live', label: 'Live Trading', shortLabel: 'Live', icon: 'ri-rocket-2-line', description: 'Real funds, real markets' },
];

export default function Topbar({ onMenuToggle, showMenuButton }: TopbarProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { mode, setMode, tradingType, setTradingType, modeLabel, modeColor, modeIcon } = useTradingMode();
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (modeRef.current && !modeRef.current.contains(e.target as Node)) setModeDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 bg-background-50/90 backdrop-blur-xl border-b border-background-200 flex items-center justify-between px-3 sm:px-4 lg:px-6">
      {/* Left: Menu button + breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {showMenuButton && (
          <button
            onClick={onMenuToggle}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors flex-shrink-0 cursor-pointer"
          >
            <i className="ri-menu-line text-lg" />
          </button>
        )}
        <div className="hidden sm:flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="text-sm font-medium text-foreground-300 whitespace-nowrap">Dashboard</span>
          <span className="text-foreground-500 hidden md:inline">/</span>
          <span className="text-sm text-foreground-500 hidden md:inline whitespace-nowrap">Overview</span>
        </div>
        {/* Mobile title */}
        <span className="sm:hidden text-sm font-semibold text-foreground-200 truncate">Dashboard</span>
      </div>

      {/* Center: Mode Switcher */}
      <div ref={modeRef} className="relative hidden sm:block">
        <button
          onClick={() => setModeDropdownOpen(!modeDropdownOpen)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all cursor-pointer"
          style={{
            borderColor: modeColor,
            backgroundColor: `${modeColor}15`,
          }}
        >
          <span className="w-2 h-2 rounded-full animate-pulse-soft flex-shrink-0" style={{ backgroundColor: modeColor }} />
          <span className="text-xs font-semibold whitespace-nowrap" style={{ color: modeColor }}>
            {modeLabel}
          </span>
          <i className="ri-arrow-down-s-line text-xs" style={{ color: modeColor }} />
        </button>

        {modeDropdownOpen && (
          <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 glass-card p-2 animate-slide-down z-50">
            <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wider px-3 py-2">Trading Mode</p>
            {modeOptions.map((opt) => (
              <button
                key={opt.mode}
                onClick={() => {
                  setMode(opt.mode);
                  setModeDropdownOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  mode === opt.mode
                    ? 'bg-background-200/60'
                    : 'hover:bg-background-200/40'
                }`}
                style={{
                  border: mode === opt.mode ? `1px solid ${opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676'}40` : '1px solid transparent',
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676'}15` }}
                >
                  <i className={`${opt.icon} text-sm`} style={{ color: opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground-100">{opt.label}</p>
                  <p className="text-[11px] text-foreground-500">{opt.description}</p>
                </div>
                {mode === opt.mode && (
                  <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color: opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676' }} />
                )}
              </button>
            ))}
            <div className="border-t border-background-200 mt-2 pt-2">
              <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wider px-3 py-1">Trading Type</p>
              <div className="flex gap-1 p-1 bg-background-200/40 rounded-xl mx-2">
                <button
                  onClick={() => setTradingType('spot')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    tradingType === 'spot'
                      ? 'bg-background-300 text-foreground-100'
                      : 'text-foreground-500 hover:text-foreground-300'
                  }`}
                >
                  Spot
                </button>
                <button
                  onClick={() => setTradingType('futures')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    tradingType === 'futures'
                      ? 'bg-background-300 text-foreground-100'
                      : 'text-foreground-500 hover:text-foreground-300'
                  }`}
                >
                  Futures
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {/* Mobile mode indicator */}
        <button
          onClick={() => setModeDropdownOpen(!modeDropdownOpen)}
          className="sm:hidden flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-semibold cursor-pointer"
          style={{ borderColor: modeColor, backgroundColor: `${modeColor}15`, color: modeColor }}
        >
          <span className="w-1.5 h-1.5 rounded-full animate-pulse-soft" style={{ backgroundColor: modeColor }} />
          {mode === 'paper' ? 'Paper' : mode === 'demo' ? 'Demo' : 'Live'}
        </button>

        {/* Theme Switcher */}
        <div
          className="flex items-center gap-0.5 p-1 rounded-full"
          style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200) / 0.6)' }}
        >
          {themeIcons.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setTheme(opt.id)}
              title={opt.title}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer"
              style={{
                background: theme === opt.id ? 'oklch(var(--primary-500) / 0.12)' : 'transparent',
                color: theme === opt.id ? 'oklch(var(--primary-500))' : 'oklch(var(--foreground-400))',
              }}
            >
              <i className={`${opt.icon} text-sm`} />
            </button>
          ))}
        </div>

        {/* Mobile search toggle */}
        <button
          onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
          className="sm:hidden w-8 h-8 rounded-lg bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer"
        >
          <i className="ri-search-line text-base" />
        </button>

        {/* Search — desktop */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-background-200/60 border border-background-300/50 rounded-xl">
          <i className="ri-search-line text-sm text-foreground-500 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search..."
            className="bg-transparent text-sm text-foreground-200 placeholder:text-foreground-500 outline-none w-24 sm:w-32 lg:w-36 xl:w-52 transition-all focus:w-36 sm:focus:w-44 lg:focus:w-52"
          />
          <span className="text-[10px] text-foreground-500 bg-background-300/60 px-1.5 py-0.5 rounded-md hidden lg:block">⌘K</span>
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 hover:border-background-300 transition-all cursor-pointer"
          >
            <i className="ri-notification-3-line text-base sm:text-lg" />
            <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full bg-danger-500" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 max-w-[90vw] glass-card p-2 animate-slide-down">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-sm font-semibold text-foreground-200">Notifications</span>
                <span className="text-xs text-primary-400">3 new</span>
              </div>
              {[
                { title: 'Bot started', desc: 'BTC Scalper is now running', time: '2m ago', icon: 'ri-robot-2-line', color: 'text-accent-400' },
                { title: 'Signal generated', desc: 'ETH buy signal triggered', time: '15m ago', icon: 'ri-flashlight-line', color: 'text-primary-400' },
                { title: 'Risk alert', desc: 'Portfolio risk exceeds 60%', time: '1h ago', icon: 'ri-alert-line', color: 'text-danger-400' },
              ].map((n) => (
                <div key={n.title} className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-background-200/50 transition-colors cursor-pointer">
                  <div className="w-8 h-8 rounded-lg bg-background-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className={`${n.icon} ${n.color} text-sm`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground-200 font-medium">{n.title}</p>
                    <p className="text-xs text-foreground-500 truncate">{n.desc}</p>
                  </div>
                  <span className="text-[10px] text-foreground-500 whitespace-nowrap">{n.time}</span>
                </div>
              ))}
              <Link
                to="/app/automation/notifications"
                className="block text-center text-xs text-primary-400 hover:text-primary-300 py-2 transition-colors"
              >
                View all notifications
              </Link>
            </div>
          )}
        </div>

        {/* Profile */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-1.5 sm:gap-2.5 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg sm:rounded-xl hover:bg-background-200/50 transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-br from-primary-500/30 to-accent-500/20 flex items-center justify-center text-xs sm:text-sm font-semibold text-primary-400">
              AD
            </div>
            <i className="ri-arrow-down-s-line text-xs text-foreground-500 hidden sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 sm:w-56 glass-card p-2 animate-slide-down">
              <div className="px-3 py-2.5 border-b border-background-200 mb-1">
                <p className="text-sm font-medium text-foreground-200">Alex DeFi</p>
                <p className="text-xs text-foreground-500">alex@tradex.ai</p>
              </div>
              {[
                { label: 'Profile', icon: 'ri-user-3-line', path: '/app/settings/profile' },
                { label: 'Billing', icon: 'ri-bank-card-line', path: '/app/settings/billing' },
                { label: 'Settings', icon: 'ri-settings-4-line', path: '/app/settings/profile' },
                { label: 'Help Center', icon: 'ri-question-line', path: '#' },
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-foreground-400 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
                >
                  <i className={`${item.icon} text-base`} />
                  {item.label}
                </Link>
              ))}
              <div className="border-t border-background-200 mt-1 pt-1">
                <button className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-danger-400 hover:bg-background-200/50 transition-all cursor-pointer">
                  <i className="ri-logout-box-line text-base" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile search expand */}
      {mobileSearchOpen && (
        <div className="absolute top-full left-0 right-0 px-3 py-2.5 bg-background-50/95 backdrop-blur-xl border-b border-background-200 sm:hidden animate-slide-down">
          <div className="flex items-center gap-2 px-3 py-2 bg-background-200/60 border border-background-300/50 rounded-xl">
            <i className="ri-search-line text-sm text-foreground-500" />
            <input
              type="text"
              placeholder="Search markets, strategies..."
              className="bg-transparent text-sm text-foreground-200 placeholder:text-foreground-500 outline-none w-full"
              autoFocus
            />
          </div>
        </div>
      )}

      {/* Mobile mode dropdown (rendered outside the header flow) */}
      {modeDropdownOpen && (
        <div className="fixed inset-0 z-50 sm:hidden" onClick={() => setModeDropdownOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="absolute top-16 left-4 right-4 glass-card p-3 animate-slide-down" onClick={(e) => e.stopPropagation()}>
            <p className="text-[11px] font-semibold text-foreground-500 uppercase tracking-wider px-3 py-2">Trading Mode</p>
            {modeOptions.map((opt) => (
              <button
                key={opt.mode}
                onClick={() => {
                  setMode(opt.mode);
                  setModeDropdownOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all cursor-pointer ${
                  mode === opt.mode ? 'bg-background-200/60' : 'hover:bg-background-200/40'
                }`}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676'}15` }}
                >
                  <i className={`${opt.icon} text-base`} style={{ color: opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676' }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground-100">{opt.label}</p>
                  <p className="text-xs text-foreground-500">{opt.description}</p>
                </div>
                {mode === opt.mode && (
                  <i className="ri-checkbox-circle-fill text-lg flex-shrink-0" style={{ color: opt.mode === 'paper' ? '#FFC107' : opt.mode === 'demo' ? '#6366F1' : '#00E676' }} />
                )}
              </button>
            ))}
            <div className="border-t border-background-200 mt-2 pt-2">
              <p className="text-[11px] font-semibold text-foreground-500 uppercase tracking-wider px-3 py-1">Trading Type</p>
              <div className="flex gap-1 p-1 bg-background-200/40 rounded-xl mx-2">
                <button onClick={() => setTradingType('spot')} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${tradingType === 'spot' ? 'bg-background-300 text-foreground-100' : 'text-foreground-500'}`}>Spot</button>
                <button onClick={() => setTradingType('futures')} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${tradingType === 'futures' ? 'bg-background-300 text-foreground-100' : 'text-foreground-500'}`}>Futures</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}