import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme, type ThemeMode } from '@/hooks/useTheme';
import { useTradingMode, type TradingMode } from '@/hooks/useTradingMode';
import { ALLOWED_EXCHANGES, useExchangeConnections } from '@/hooks/useExchangeConnections';
import { ExchangeLogo } from '@/components/common/ExchangeLogo';

interface TopbarProps {
  onMenuToggle: () => void;
  showMenuButton: boolean;
}

const themeOrder: Record<ThemeMode, ThemeMode> = {
  light: 'dark',
  dark: 'amoled',
  amoled: 'light',
};

const themeDetails: Record<ThemeMode, { icon: string; title: string }> = {
  light: { icon: 'ri-sun-line', title: 'Light Mode (Click to switch to Dark)' },
  dark: { icon: 'ri-moon-line', title: 'Dark Mode (Click to switch to AMOLED)' },
  amoled: { icon: 'ri-contrast-drop-2-line', title: 'AMOLED Mode (Click to switch to Light)' },
};

const modeOptions: { mode: TradingMode; label: string; shortLabel: string; icon: string; description: string }[] = [
  {
    mode: 'paper',
    label: 'Paper Mode',
    shortLabel: 'Paper',
    icon: 'ri-draft-line',
    description: 'Simulated trading with virtual balance',
  },
  {
    mode: 'live',
    label: 'Live Mode',
    shortLabel: 'Live',
    icon: 'ri-flashlight-line',
    description: 'Real exchange execution & live trading',
  },
];

export default function Topbar({ onMenuToggle, showMenuButton }: TopbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { mode, setMode, hasExchange } = useTradingMode();
  const { connections, activeGateway, setActiveGateway, isConnected } = useExchangeConnections();
  const location = useLocation();
  const navigate = useNavigate();

  // Real-time network connectivity detection
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const activeConnections = connections.filter((c) => c.is_active);
  const activeExName = activeGateway
    ? ALLOWED_EXCHANGES.find((e) => e.id === activeGateway.exchange.toLowerCase())?.name || activeGateway.exchange.toUpperCase()
    : 'Live Mode';

  // Dot is visible & glowing strictly when Internet is online AND exchange API is live connected
  const isHealthyAndConnected = Boolean(
    isOnline &&
    mode === 'live' &&
    activeGateway &&
    isConnected(activeGateway.exchange)
  );

  const getBreadcrumb = (pathname: string) => {
    const clean = pathname.replace(/^\/app\/?/, '');
    if (!clean) return { section: 'Dashboard', page: 'Overview' };
    const parts = clean.split('/').filter(Boolean);
    const format = (s: string) => {
      const lower = s.toLowerCase();
      if (lower === 'api') return 'API';
      if (lower === 'pnl') return 'PnL';
      if (lower === 'ai') return 'AI';
      if (lower === 'rsc') return 'RSC';
      return s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    };
    if (parts.length === 1) {
      return { section: format(parts[0]), page: 'Overview' };
    }
    return { section: format(parts[0]), page: format(parts[1]) };
  };

  const breadcrumb = getBreadcrumb(location.pathname);
  const notifRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (modeRef.current && !modeRef.current.contains(e.target as Node)) setModeDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const currentTheme = themeDetails[theme] || themeDetails.amoled;

  const handleCycleTheme = () => {
    const nextTheme = themeOrder[theme] || 'amoled';
    setTheme(nextTheme);
  };

  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 bg-background-50/90 backdrop-blur-xl border-b border-background-200 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 lg:px-6">
      {/* Left: Menu button + breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
        {showMenuButton && (
          <button
            type="button"
            onClick={onMenuToggle}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors flex-shrink-0 cursor-pointer"
          >
            <i className="ri-menu-line text-lg" />
          </button>
        )}
        <div className="hidden sm:flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="text-sm font-medium text-foreground-300 whitespace-nowrap">{breadcrumb.section}</span>
          <span className="text-foreground-500 hidden md:inline">/</span>
          <span className="text-sm text-foreground-500 hidden md:inline whitespace-nowrap">{breadcrumb.page}</span>
        </div>
        {/* Mobile title */}
        <span className="sm:hidden text-sm font-semibold text-foreground-200 truncate">{breadcrumb.page}</span>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0 min-w-0 justify-end">
        {/* Desktop Mode Switcher */}
        <div ref={modeRef} className="relative hidden sm:block shrink-0">
          <button
            type="button"
            onClick={() => setModeDropdownOpen(!modeDropdownOpen)}
            className="h-9 px-3 rounded-xl bg-background-200/60 hover:bg-background-200/90 border border-background-300/50 flex items-center gap-2 text-foreground-100 transition-all cursor-pointer shadow-xs"
          >
            {isHealthyAndConnected && (
              <span className="w-2 h-2 rounded-full bg-accent-400 animate-pulse shrink-0" />
            )}
            {mode === 'live' && activeGateway ? (
              <>
                <ExchangeLogo exchange={activeGateway.exchange.toLowerCase()} className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="text-xs font-bold text-foreground-100 tracking-tight whitespace-nowrap">
                  {activeExName}
                </span>
                {activeGateway.mode === 'demo' && (
                  <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#F59E0B] text-slate-950 shadow-xs tracking-wider">
                    DEMO
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs font-bold text-foreground-100 tracking-tight whitespace-nowrap">
                {mode === 'paper' ? 'Paper Mode' : 'Live Mode'}
              </span>
            )}
            <i className={`ri-arrow-down-s-line text-xs text-foreground-400 transition-transform duration-200 ${modeDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {modeDropdownOpen && (
            <div className="absolute right-0 top-full mt-2.5 w-72 bg-background-100 border border-background-200/90 shadow-2xl rounded-2xl p-3.5 animate-scale-up z-50">
              <div className="px-1.5 py-1 mb-2">
                <span className="text-[10px] font-extrabold text-foreground-400 uppercase tracking-wider">Trading Environment</span>
              </div>
              <div className="space-y-2 p-1.5 bg-background-200/50 rounded-[22px] border border-background-300/40">
                {modeOptions.map((opt) => {
                  const isSelected = mode === opt.mode;
                  const isPaperDisabled = opt.mode === 'paper' && hasExchange;
                  const isLiveDisabled = opt.mode === 'live' && !hasExchange;
                  const isDisabled = isPaperDisabled || isLiveDisabled;

                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (isDisabled) return;
                        setMode(opt.mode);
                        setModeDropdownOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-all border ${
                        isDisabled
                          ? 'opacity-40 cursor-not-allowed bg-background-200/20 border-transparent text-foreground-500'
                          : isSelected
                          ? 'bg-background-100 border-background-300/60 text-foreground-50 shadow-sm cursor-pointer'
                          : 'bg-transparent hover:bg-background-200/60 border-transparent text-foreground-400 hover:text-foreground-100 cursor-pointer'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isDisabled ? 'border-background-300/30 bg-background-200/40 text-foreground-600' : 'border-background-300/60 bg-background-200/90 text-foreground-200'
                      }`}>
                        <i className={`${opt.icon} text-base`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className={`text-xs font-bold ${isDisabled ? 'text-foreground-500' : 'text-foreground-100'}`}>
                            {opt.label}
                          </p>
                          {isSelected && (
                            <i className="ri-checkbox-circle-fill text-sm text-primary-500 dark:text-primary-400" />
                          )}
                          {isPaperDisabled && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-danger-500/15 text-danger-400 border border-danger-500/25">
                              Disabled
                            </span>
                          )}
                          {isLiveDisabled && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-background-300/60 text-foreground-400 border border-background-300/40">
                              No Exchange
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-foreground-400 leading-tight mt-0.5">
                          {isPaperDisabled
                            ? 'Disabled while real exchange is attached'
                            : isLiveDisabled
                            ? 'Connect an exchange to enable live trading'
                            : opt.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dedicated Active Exchange Vault Switcher */}
              {activeConnections.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-background-200/80">
                  <div className="flex items-center justify-between px-1.5 mb-2">
                    <span className="text-[10px] font-extrabold text-foreground-400 uppercase tracking-wider">
                      Dedicated Exchange Vaults
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setModeDropdownOpen(false);
                        navigate('/app/exchange/api-keys');
                      }}
                      className="text-[10px] font-bold text-primary-500 hover:text-primary-600 dark:text-primary-400 dark:hover:text-primary-300 cursor-pointer flex items-center gap-0.5"
                    >
                      <i className="ri-add-line text-xs" />
                      <span>New API</span>
                    </button>
                  </div>
                  <div className="space-y-2 p-1.5 bg-background-200/50 rounded-[22px] border border-background-300/40 max-h-48 overflow-y-auto custom-scrollbar">
                    {activeConnections.map((conn) => {
                      const isCurrentVault = activeGateway && String(activeGateway.id) === String(conn.id);
                      const exMeta = ALLOWED_EXCHANGES.find((e) => e.id === conn.exchange.toLowerCase());
                      return (
                        <button
                          key={conn.id}
                          type="button"
                          onClick={() => {
                            setActiveGateway(conn.id);
                            if (mode !== 'live') setMode('live');
                            setModeDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl text-left transition-all border ${
                            isCurrentVault
                              ? 'bg-background-100 border-background-300/60 text-foreground-100 shadow-sm cursor-pointer'
                              : 'bg-transparent hover:bg-background-200/60 border-transparent text-foreground-400 hover:text-foreground-100 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-background-300/60 bg-background-200/90">
                              <ExchangeLogo exchange={conn.exchange.toLowerCase()} className="w-4 h-4 flex-shrink-0" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground-100 truncate">
                                {conn.label || `${exMeta?.name || conn.exchange.toUpperCase()} Account`}
                              </p>
                              <p className="text-[10px] font-medium text-foreground-400 truncate">
                                {exMeta?.name || conn.exchange.toUpperCase()} · {conn.mode === 'demo' ? 'Demo Account' : 'Live Account'}
                              </p>
                            </div>
                          </div>
                          {isCurrentVault && (
                            <span className="text-[9.5px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-accent-400 shrink-0 flex items-center gap-1 shadow-xs">
                              <i className="ri-check-line text-xs font-black" />
                              <span>ACTIVE</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>

        {/* Search Bar - Responsive on Tablets (768px) and Laptops */}
        <div className="hidden md:flex items-center gap-2 h-9 px-3 bg-background-200/60 border border-background-300/50 focus-within:border-primary-500/50 rounded-xl transition-all shadow-xs w-44 lg:w-72 xl:w-80 shrink">
          <i className="ri-search-line text-sm text-foreground-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search markets, strategies, bots..."
            className="bg-transparent text-xs sm:text-sm text-foreground-100 placeholder:text-foreground-500 outline-none w-full min-w-0 transition-all h-full"
          />
          <span className="text-[9.5px] font-semibold text-foreground-500 bg-background-300/60 border border-background-300/40 px-1.5 py-0.5 rounded-md hidden xl:block flex-shrink-0">⌘K</span>
        </div>

        {/* Single Theme Toggle Button (Matching AuthThemeToggle) */}
        <button
          type="button"
          onClick={handleCycleTheme}
          title={currentTheme.title}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-100 hover:border-background-300 transition-all cursor-pointer shadow-xs"
        >
          <i className={`${currentTheme.icon} text-base sm:text-lg`} />
        </button>

        {/* Notifications Button & Dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen(!notifOpen)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 hover:border-background-300 transition-all cursor-pointer"
          >
            <i className="ri-notification-3-line text-base sm:text-lg" />
            <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-2 h-2 rounded-full bg-danger-500" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 max-w-[90vw] glass-card p-2 animate-slide-down z-50 shadow-xl">
              <div className="flex items-center justify-between px-3 py-2 border-b border-background-200/50 mb-1">
                <span className="text-sm font-semibold text-foreground-200">Notifications</span>
                <span className="text-xs text-primary-400 font-semibold">3 new</span>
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
                className="block text-center text-xs text-primary-400 hover:text-primary-300 py-2 transition-colors border-t border-background-200/50 mt-1 font-semibold"
              >
                View all notifications
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile mode dropdown */}
      {modeDropdownOpen && (
        <div className="fixed inset-0 z-50 sm:hidden" onClick={() => setModeDropdownOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="absolute top-16 left-4 right-4 glass-card p-3 animate-slide-down" onClick={(e) => e.stopPropagation()}>
            <p className="text-[11px] font-semibold text-foreground-500 uppercase tracking-wider px-3 py-2">Trading Environment</p>
            {modeOptions.map((opt) => (
              <button
                key={opt.mode}
                type="button"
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
                  style={{ backgroundColor: `${opt.mode === 'paper' ? '#F59E0B' : '#10B981'}15` }}
                >
                  <i className={`${opt.icon} text-base`} style={{ color: opt.mode === 'paper' ? '#F59E0B' : '#10B981' }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground-100">{opt.label}</p>
                  <p className="text-xs text-foreground-500">{opt.description}</p>
                </div>
                {mode === opt.mode && (
                  <i className="ri-checkbox-circle-fill text-lg flex-shrink-0" style={{ color: opt.mode === 'paper' ? '#F59E0B' : '#10B981' }} />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
