import { useState, useMemo, useEffect } from 'react';
import CryptoIcon from '@/components/common/CryptoIcon';
import {
  useRankingsEngine,
  EXCHANGE_OPTIONS,
  type ExchangeId,
  type ExchangeTicker,
} from '@/hooks/useRankingsEngine';

type ChangeWindow = '1h' | '4h' | '24h';
type ViewMode = 'gainers' | 'losers' | 'movers' | 'hot' | 'volume';

function fmtPrice(p: number): string {
  if (!p || isNaN(p)) return '$0.00';
  if (p >= 1000) return `$${p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (p >= 10)   return `$${p.toFixed(2)}`;
  if (p >= 1)    return `$${p.toFixed(3)}`;
  if (p >= 0.1)  return `$${p.toFixed(4)}`;
  if (p >= 0.001) return `$${p.toFixed(5)}`;
  if (p >= 0.00001) return `$${p.toFixed(6)}`;
  return `$${p.toFixed(8)}`;
}

function fmtVol(v: number): string {
  if (!v || isNaN(v)) return '$0';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

function getChange(t: ExchangeTicker, w: ChangeWindow): number {
  if (w === '1h') return t.change1h;
  if (w === '4h') return t.change4h;
  return t.change24h;
}

const EXCLUDED_TOKENIZED_EQUITIES = new Set([
  'CRMB', 'AAOIB', 'AGPUB', 'DJTB', 'AXTIB', 'SHAZB', 'UVXYB', 'SKDDB',
  'CYPHB', 'MSTRB', 'SNDKB', 'ASTSB', 'KORUB', 'SNXXB', 'INTWB', 'SKHYNIX5X',
  'GOLDXAUT', '4STOCK', 'RDLLL', 'RMUU', 'RSNDU', 'RASTX', 'RAAOX', 'XSNXX',
  'SOXSB', 'SOXLB', 'SQQQB', 'PDDB', 'MVLLB', 'ANTB', 'NBISB', 'QNTB', 'MUUB',
  'SKUUB', 'AMDB', 'NVDAB', 'TQQQB', 'TSLAB', 'BABAB', 'ZMB', 'IRENB', 'CBRSB', 'CRWVB',
  // Bitget / Gate / OKX Tokenized US Stock Equities & ETFs
  'RSPY', 'RQQQ', 'RNVDA', 'RAAPL', 'RMU', 'RMSFT', 'RAMD', 'RANT', 'RAVGO', 'RVOO',
  'RCAPR', 'RIRE', 'RSNXX', 'RSOXL', 'RCSIQ', 'RNVDL', 'RNVDX', 'RMULL', 'RSKUU', 'RNVR',
  'RSOXS', 'RSNDQ', 'RSKDD', 'RNVD', 'RCRDO', 'RLITE', 'RSNDK', 'RAAOI', 'RAXTI', 'RUVIX',
  'RUVXY', 'RGDXU', 'RNTES', 'RCBRG', 'RFRMI', 'RINSM', 'RPARA', 'RRWM', 'RSNEX', 'RPS',
  'RSLS', 'RSA', 'RFBYD', 'RBOT', 'RPURR', 'RVVV', 'RP', 'RNTSK', 'ROKTA', 'RIVA', 'RTU',
  'RPLBL', 'RSABR', 'RPANW', 'RZS', 'RINBX', 'RINTW', 'RMUU', 'RDLLL', 'RMSTR', 'RTSLA',
  'RAMZN', 'RGOOGL', 'RMETA', 'RCOIN', 'RPLTR', 'RHOOD', 'RMARA', 'RRIOT', 'RARM', 'RSMCI',
  'RDELL', 'RORCL', 'RUBER', 'RINTC', 'RTSM', 'RBABA', 'RASTX', 'RDJTB', 'RAXTIB', 'RCRMB',
]);

const US_STOCK_SET = new Set([
  'SPY', 'QQQ', 'NVDA', 'AAPL', 'MU', 'MSFT', 'AMD', 'AVGO', 'VOO', 'CAPR',
  'IRE', 'SNXX', 'SOXL', 'CSIQ', 'NVDL', 'NVDX', 'MULL', 'SKUU', 'NVR', 'SOXS',
  'SNDQ', 'SKDD', 'NVD', 'GOOGL', 'GOOG', 'TSLA', 'AMZN', 'META', 'COIN', 'PLTR',
  'MARA', 'RIOT', 'HOOD', 'ARM', 'SMCI', 'DELL', 'ORCL', 'UBER', 'INTC', 'TSM',
  'TSMC', 'BABA', 'UVXY', 'SQQQ', 'TQQQ', 'ASTS', 'MSTR', 'SNDK', 'DJT', 'AXTI',
  'CYPH', 'AAOI', 'AGPU', 'INTW', 'CBRS', 'CRWV', 'IREN', 'ANT', 'KORU', 'MVLL',
  'PDD', 'SKU', 'QNT', 'MUU', 'CRMB', 'SHAZ', 'RDLL', 'RMUU', 'RSND', 'RAST',
  'RAAO', 'XSNX', 'COHR', 'APP', 'NFLX', 'SMHI', 'CRCL', 'SPCX', 'GDXU', 'NTES',
  'CBRG', 'FRMI', 'INSM', 'PARA', 'RWM', 'SNEX', 'SLS', 'FBYD', 'BYD', 'NTSK',
  'OKTA', 'IVA', 'PLBL', 'SABR', 'PANW', 'INBX', 'MRVL', 'NBIS', 'MRNA'
]);

const LEGIT_B_COINS = new Set([
  'BNB', 'BGB', 'FLOKIB', 'YB', 'ARB', 'TRB', 'SUB', 'MOB', 'GLB', 'RLB', 'ORB', 'BOMB', 'SLERFB',
]);

const LEGIT_R_COINS = new Set([
  'RENDER', 'ROSE', 'RAY', 'RUNE', 'RARE', 'RSR', 'REQ', 'REZ', 'RAD', 'RIF',
  'RONIN', 'REI', 'REN', 'RBN', 'RLC', 'RNDR', 'RATS', 'ROAM', 'RESOLV', 'RIVER',
  'RECALL', 'RLS', 'RAVE', 'ROLL', 'ROBO', 'RED', 'RWA', 'RLUSD', 'RARI', 'RDNT',
  'RSS3', 'RFR', 'RPL', 'REP', 'RADAR', 'RAMP', 'RND', 'RON', 'ROOT', 'RISE',
  'RAIN', 'RLB', 'REAL', 'RE', 'RVN', 'REKT', 'RHEA', 'RITUAL', 'RSC', 'RUJI',
  'ROG', 'RIO', 'REF', 'RBNT', 'RIDE', 'RING', 'ROOBEE', 'ROYAL', 'RAIL', 'RUG',
  'RBT', 'RAI', 'RAKE', 'RBX'
]);

function isExcludedToken(sym: string): boolean {
  if (!sym) return true;
  const upper = sym.toUpperCase().trim();
  if (EXCLUDED_TOKENIZED_EQUITIES.has(upper)) return true;
  if (upper.endsWith('B') && upper.length >= 4 && !LEGIT_B_COINS.has(upper)) return true;
  if (upper.endsWith('5X') || upper.endsWith('3X') || upper.includes('STOCK')) return true;
  // Bitget & Gate.io synthetic tokenized US equities starting with R (e.g. RSPY, RQQQ, RNVDA, RSOXL, RCAPR, RNOK, RBE, RCIEN)
  if (upper.startsWith('R') && upper.length >= 3 && !LEGIT_R_COINS.has(upper)) {
    return true;
  }
  if (upper.startsWith('X') && upper.length >= 3 && !['XRP', 'XMR', 'XTZ', 'XLM', 'XNO', 'XDC', 'XRD', 'XAI', 'XAUT', 'XVS'].includes(upper)) {
    const stripped = upper.slice(1);
    if (US_STOCK_SET.has(stripped)) return true;
  }
  return false;
}

const MODE_CYCLE: ViewMode[] = ['gainers', 'losers', 'movers', 'hot', 'volume'];

const MODE_CONFIG: Record<ViewMode, { label: string; icon: string; color: string }> = {
  gainers: { label: 'Top Gainers', icon: 'ri-arrow-right-up-line',      color: 'text-accent-400'  },
  losers:  { label: 'Top Losers',  icon: 'ri-arrow-right-down-line',    color: 'text-danger-400'  },
  movers:  { label: 'Top Movers',  icon: 'ri-pulse-line',               color: 'text-primary-400' },
  hot:     { label: 'Hot Coins',   icon: 'ri-fire-fill',                color: 'text-amber-400'   },
  volume:  { label: 'Top Volume',  icon: 'ri-bar-chart-grouped-line',   color: 'text-sky-600 dark:text-sky-400' },
};

const PREFS_STORAGE_KEY = 'solid_strategy_top_movers_prefs_v1';
const VALID_WINDOWS: ChangeWindow[] = ['1h', '4h', '24h'];

interface TopMoversPrefs {
  exchange: ExchangeId;
  window: ChangeWindow;
  mode: ViewMode;
}

function loadSavedPrefs(): TopMoversPrefs {
  const defaults: TopMoversPrefs = { exchange: 'binance', window: '24h', mode: 'gainers' };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TopMoversPrefs>;
    const validEx = EXCHANGE_OPTIONS.some((ex) => ex.id === parsed.exchange)
      ? (parsed.exchange as ExchangeId)
      : defaults.exchange;
    const validWin = VALID_WINDOWS.includes(parsed.window as ChangeWindow)
      ? (parsed.window as ChangeWindow)
      : defaults.window;
    const validMode = MODE_CYCLE.includes(parsed.mode as ViewMode)
      ? (parsed.mode as ViewMode)
      : defaults.mode;
    return { exchange: validEx, window: validWin, mode: validMode };
  } catch {
    return defaults;
  }
}

export default function TopMovers() {
  const initialPrefs = useMemo(() => loadSavedPrefs(), []);
  const [selectedExchange, setSelectedExchange] = useState<ExchangeId>(initialPrefs.exchange);
  const [changeWindow, setChangeWindow]         = useState<ChangeWindow>(initialPrefs.window);
  const [viewMode, setViewMode]                 = useState<ViewMode>(initialPrefs.mode);
  const [showModeMenu, setShowModeMenu]         = useState(false);
  const [showExchangeMenu, setShowExchangeMenu] = useState(false);
  const [showWindowMenu, setShowWindowMenu]     = useState(false);

  // Persist user's exchange, timeframe (1h/4h/24h), and view mode in browser cache
  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ exchange: selectedExchange, window: changeWindow, mode: viewMode })
      );
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }, [selectedExchange, changeWindow, viewMode]);

  const { tickers, loading, isLiveWs } = useRankingsEngine(selectedExchange, changeWindow, viewMode);
  const activeExchange =
    EXCHANGE_OPTIONS.find((ex) => ex.id === selectedExchange) || EXCHANGE_OPTIONS[0];

  // ── Top 10 ranked coins on selected exchange (dynamic live sorting on 1h, 4h, 24h) ───
  // STRICT RULE: Guarantees EXACTLY 10 rows at all times across all modes & timeframes!
  const displayList = useMemo(() => {
    if (!tickers.length) return [] as ExchangeTicker[];
    // Filter out zero-price, dust pairs (< $5k 24h volume), and tokenized synthetic equities
    const cleanPool = tickers.filter((t) => {
      if (!t.price || t.price <= 0) return false;
      const sym = t.symbol.toUpperCase();
      if (isExcludedToken(sym)) return false;
      return true;
    });
    const activePool = cleanPool.filter((t) => (t.volume || 0) >= 10000);
    const pool = activePool.length >= 10 ? activePool : cleanPool;

    if (viewMode === 'gainers') {
      const sorted = [...pool].sort((a, b) => {
        const diff = getChange(b, changeWindow) - getChange(a, changeWindow);
        if (Math.abs(diff) > 0.05) return diff;
        return (b.volume || 0) - (a.volume || 0);
      });
      const positive = sorted.filter((t) => getChange(t, changeWindow) > 0);
      if (positive.length >= 10) return positive.slice(0, 10);
      return sorted.slice(0, 10); // Guaranteed exactly 10 rows
    }
    if (viewMode === 'losers') {
      const sorted = [...pool].sort((a, b) => {
        const diff = getChange(a, changeWindow) - getChange(b, changeWindow);
        if (Math.abs(diff) > 0.05) return diff;
        return (b.volume || 0) - (a.volume || 0);
      });
      const negative = sorted.filter((t) => getChange(t, changeWindow) < 0);
      if (negative.length >= 10) return negative.slice(0, 10);
      return sorted.slice(0, 10); // Guaranteed exactly 10 rows
    }
    if (viewMode === 'movers') {
      return [...pool]
        .sort((a, b) => Math.abs(getChange(b, changeWindow)) - Math.abs(getChange(a, changeWindow)))
        .slice(0, 10);
    }
    if (viewMode === 'volume') {
      return [...pool]
        .sort((a, b) => (b.volume || 0) - (a.volume || 0))
        .slice(0, 10);
    }
    if (viewMode === 'hot') {
      // Dynamic Hot Coins: Matches Binance Hot Coins composition (Core Titans BTC, ETH, BNB, SOL, XRP + highest trending momentum)
      const CORE_TITANS = new Set(['BTC', 'ETH', 'BNB', 'SOL', 'XRP']);
      const getHeat = (t: ExchangeTicker) => {
        const isCore = CORE_TITANS.has(t.symbol);
        const titanBoost = isCore ? 10_000_000_000 : 0;
        const trades = t.tradeCount > 0 ? t.tradeCount : (t.volume || 0) / 400;
        const momentumBoost = 1 + Math.abs(getChange(t, changeWindow)) * 0.1;
        return titanBoost + (trades + (t.volume || 0) * 0.05) * momentumBoost;
      };
      return [...pool]
        .sort((a, b) => getHeat(b) - getHeat(a))
        .slice(0, 10);
    }

    return pool.slice(0, 10);
  }, [tickers, changeWindow, viewMode]);

  // Intelligent Multi-Category In-Memory Image Preloader
  // Automatically preloads the top coins of ALL 5 categories into browser RAM in the background!
  // When the user clicks Gainers, Losers, Movers, Hot, or Volume, images appear in 0.0ms!
  useEffect(() => {
    if (!tickers || tickers.length < 10) return;
    const preloadSet = new Set<string>();

    // 1. Current display list
    for (const t of displayList) {
      if (t.logoUrl) preloadSet.add(t.logoUrl);
      const sym = (t.symbol || '').replace(/(USDT|USDC|USD|BUSD|BTC|ETH)$/i, '').toLowerCase();
      if (sym) preloadSet.add(`/coins/${sym}.png`);
    }

    // 2. Top 10 Gainers, Losers, and Volume coins across the active pool
    const activePool = tickers.filter((t) => t.price > 0 && (t.volume || 0) >= 20000);
    const pool = activePool.length >= 10 ? activePool : tickers;

    const gainers = [...pool].sort((a, b) => b.change24h - a.change24h).slice(0, 10);
    const losers  = [...pool].sort((a, b) => a.change24h - b.change24h).slice(0, 10);
    const volume  = [...pool].sort((a, b) => (b.volume || 0) - (a.volume || 0)).slice(0, 10);

    for (const group of [gainers, losers, volume]) {
      for (const item of group) {
        if (item.logoUrl) preloadSet.add(item.logoUrl);
        const sym = (item.symbol || '').replace(/(USDT|USDC|USD|BUSD|BTC|ETH)$/i, '').toLowerCase();
        if (sym) preloadSet.add(`/coins/${sym}.png`);
      }
    }

    // Preload into browser image memory cache off-thread
    for (const url of preloadSet) {
      const img = new Image();
      img.src = url;
    }
  }, [tickers, displayList]);

  const hasData = displayList.length > 0;
  const { label: modeLabel, icon: modeIcon, color: modeColor } = MODE_CONFIG[viewMode];

  function cycleMode() {
    const idx = MODE_CYCLE.indexOf(viewMode);
    setViewMode(MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]);
  }

  function closeMenus() {
    setShowModeMenu(false);
    setShowExchangeMenu(false);
    setShowWindowMenu(false);
  }

  return (
    <div
      className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm flex flex-col justify-between h-full select-none"
      onClick={() => closeMenus()}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <div>
        <div className="relative z-50 flex items-center justify-between mb-3">

          {/* Left: Mode Switcher Icon + Title Dropdown + Live Badge + Tick Counter */}
          <div className="flex items-center gap-2 relative" onClick={(e) => e.stopPropagation()}>
            {/* Quick-cycle icon button */}
            <button
              onClick={() => cycleMode()}
              title="Quick Switch: Gainers → Losers → Movers → Hot Coins → Top Volume"
              className="w-7 h-7 rounded-lg bg-background-200/50 hover:bg-background-200/80 border border-background-300/40 flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0"
            >
              <i className={`${modeIcon} ${modeColor} text-sm`} />
            </button>

            {/* Clickable Mode Dropdown Title */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowModeMenu((p) => !p);
                  setShowExchangeMenu(false);
                  setShowWindowMenu(false);
                }}
                className="flex items-center gap-1.5 text-base font-bold text-foreground-100 tracking-tight hover:text-primary-400 transition-colors cursor-pointer"
                title="Select Mode"
              >
                <span>{modeLabel}</span>
                <i className="ri-arrow-down-s-line text-xs text-foreground-400" />
              </button>

              {/* 5-in-1 Mode Dropdown Menu */}
              {showModeMenu && (
                <div className="absolute left-0 top-full mt-1.5 z-[100] bg-background-100/95 backdrop-blur-md border border-background-200/80 rounded-xl shadow-xl overflow-hidden min-w-[165px] py-1">
                  {MODE_CYCLE.map((m) => {
                    const conf = MODE_CONFIG[m];
                    const isSelected = m === viewMode;
                    return (
                      <button
                        key={m}
                        onClick={() => {
                          setViewMode(m);
                          setShowModeMenu(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-[11.5px] font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'text-primary-400 bg-primary-500/10 font-bold'
                            : 'text-foreground-300 hover:text-foreground-100 hover:bg-background-200/60'
                        }`}
                      >
                        <i className={`${conf.icon} ${conf.color} text-sm shrink-0`} />
                        <span>{conf.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live / Syncing Status Pill */}
            <div className="flex items-center gap-1.5 shrink-0">
              {loading && !hasData ? (
                <span
                  className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap transition-all duration-300 bg-primary-500/10 text-primary-400 border-primary-500/25"
                  title={`Syncing live ${activeExchange.label} market feed...`}
                >
                  <svg
                    className="w-2.5 h-2.5 animate-spin text-primary-400 shrink-0"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="8"
                      cy="8"
                      r="6"
                      stroke="currentColor"
                      strokeOpacity="0.25"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M14 8a6 6 0 0 0-6-6"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Syncing</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap transition-all duration-300 bg-accent-500/10 text-accent-400 border-accent-500/25"
                  title={`Live streaming from ${activeExchange.label}`}
                >
                  <span className="relative flex h-1.5 w-1.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-accent-400" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-accent-400" />
                  </span>
                  <span>Live</span>
                </span>
              )}
            </div>
          </div>

          {/* Right: Multi-Exchange Dropdown Selector */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setShowExchangeMenu((p) => !p);
                setShowModeMenu(false);
                setShowWindowMenu(false);
              }}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground-200 hover:text-foreground-100 bg-background-200/50 hover:bg-background-200/80 border border-background-300/40 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              title="Select Exchange"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${activeExchange.color} shrink-0`} />
              <span>{activeExchange.label}</span>
              <i className="ri-arrow-down-s-line text-xs text-foreground-400" />
            </button>

              {showExchangeMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-[100] bg-background-100 border border-background-200/90 rounded-xl shadow-2xl overflow-hidden min-w-[140px] py-1">
                {EXCHANGE_OPTIONS.map((ex) => {
                  const isSelected = ex.id === selectedExchange;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setSelectedExchange(ex.id);
                        setShowExchangeMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'text-primary-400 bg-primary-500/15 font-bold'
                          : 'text-foreground-300 hover:text-foreground-100 hover:bg-background-200/60'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${ex.color} shrink-0`} />
                        <span>{ex.label}</span>
                      </span>
                      {isSelected && <i className="ri-check-line text-xs text-primary-400" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Table Header: # | Name | Price | Change ▾ / Volume ── */}
        <div className="relative z-30 grid grid-cols-[20px_1fr_80px_90px] gap-x-3 text-[10.5px] font-semibold text-foreground-400 mb-2 px-1 pb-1.5 border-b border-background-200/40 items-center">
          <span className="text-center text-foreground-500">#</span>
          <span>Name</span>
          <span className="text-left pl-1">Price</span>

          {/* Timeframe Dropdown (1h, 4h, 24h) */}
          <div
            className="relative z-40 flex items-center justify-end whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
          >
            {viewMode === 'volume' ? (
              <span className="text-[10.5px] font-semibold text-foreground-400 whitespace-nowrap">24h Volume</span>
            ) : (
              <>
                <button
                  type="button"
                  className="text-[10.5px] font-semibold text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer flex items-center gap-0.5 whitespace-nowrap px-1 py-0.5 rounded hover:bg-background-200/50"
                  onClick={() => {
                    setShowWindowMenu((p) => !p);
                    setShowModeMenu(false);
                    setShowExchangeMenu(false);
                  }}
                  title="Change timeframe"
                >
                  <span className="whitespace-nowrap">{changeWindow} Change</span>
                  <i className="ri-arrow-down-s-line text-[11px] shrink-0" />
                </button>

                {showWindowMenu && (
                  <div className="absolute right-0 top-full mt-1.5 z-50 bg-background-100 border border-background-200/90 rounded-xl shadow-2xl min-w-[105px] py-1">
                    {(['1h', '4h', '24h'] as ChangeWindow[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          setChangeWindow(w);
                          setShowWindowMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-between ${
                          w === changeWindow
                            ? 'text-primary-400 bg-primary-500/15'
                            : 'text-foreground-200 hover:text-foreground-100 hover:bg-background-200/80'
                        }`}
                      >
                        <span>{w} Change</span>
                        {w === changeWindow && <i className="ri-check-line text-xs text-primary-400" />}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* ── Coin List ── */}
        <div className="space-y-1">
          {displayList.length === 0
            ? Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[20px_1fr_80px_90px] gap-x-3 py-1 px-1 rounded-lg bg-background-200/15 items-center border border-background-300/10 animate-pulse"
                >
                  <div className="h-2 w-3 rounded bg-background-300/40 mx-auto" />
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-background-300/40 shrink-0" />
                    <div className="h-2.5 w-14 rounded bg-background-300/40" />
                  </div>
                  <div className="h-2.5 w-12 rounded bg-background-300/40 pl-1" />
                  <div className="h-2.5 w-12 rounded bg-background-300/40 ml-auto" />
                </div>
              ))
            : (
                <>
                  {displayList.map((item, idx) => {
                    const chg   = getChange(item, changeWindow);
                    const isUp  = chg >= 0;

                    // Rank styling: Clean, high-contrast, uniform tabular styling across all 1 to 10 rows
                    const rankColor =
                      idx < 3
                        ? 'text-foreground-100 font-bold'
                        : 'text-foreground-400 font-semibold';

                    return (
                      <div
                        key={`${selectedExchange}-${item.symbol}`}
                        className="grid grid-cols-[20px_1fr_80px_90px] gap-x-3 py-1 px-1 rounded-lg hover:bg-background-200/40 transition-colors duration-150 cursor-pointer items-center group"
                      >
                        {/* Rank */}
                        <span className={`text-[11px] text-center tabular-nums ${rankColor}`}>
                          {idx + 1}
                        </span>

                        {/* Logo + Symbol */}
                        <div className="flex items-center gap-2 min-w-0">
                          <CryptoIcon
                            symbol={item.symbol}
                            logoUrl={item.logoUrl}
                            exchange={selectedExchange}
                            size="sm"
                            className="w-5.5 h-5.5 shrink-0"
                          />
                          <span className="text-[12px] font-bold text-foreground-100 tracking-tight truncate group-hover:text-primary-400 transition-colors">
                            {item.symbol}
                          </span>
                        </div>

                        {/* Price — Clean tabular price display (NO flashing background box) */}
                        <span className="text-[11.5px] tabular-nums font-semibold text-foreground-200 whitespace-nowrap pl-1">
                          {fmtPrice(item.price)}
                        </span>

                        {/* 4th Column: Change % or 24h Volume — Clean high-contrast typography, NO flashing */}
                        {viewMode === 'volume' ? (
                          <span className="text-[11.5px] font-bold tabular-nums text-right text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {fmtVol(item.volume)}
                          </span>
                        ) : (
                          <span
                            className={`text-[11.5px] font-bold tabular-nums text-right whitespace-nowrap ${
                              isUp ? 'text-accent-400' : 'text-danger-400'
                            }`}
                          >
                            {isUp ? '+' : ''}
                            {chg.toFixed(2)}%
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {displayList.length < 10 &&
                    Array.from({ length: 10 - displayList.length }).map((_, i) => (
                      <div
                        key={`placeholder-${i}`}
                        className="grid grid-cols-[20px_1fr_80px_90px] gap-x-3 py-1 px-1 rounded-lg bg-background-200/15 items-center border border-background-300/10 animate-pulse"
                      >
                        <div className="h-2 w-3 rounded bg-background-300/40 mx-auto" />
                        <div className="flex items-center gap-2">
                          <div className="w-5.5 h-5.5 rounded-full bg-background-300/40 shrink-0" />
                          <div className="h-2.5 w-14 rounded bg-background-300/40" />
                        </div>
                        <div className="h-2.5 w-12 rounded bg-background-300/40 pl-1" />
                        <div className="h-2.5 w-12 rounded bg-background-300/40 ml-auto" />
                      </div>
                    ))}
                </>
              )}
        </div>
      </div>
    </div>
  );
}
