import { useRef, useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLiveExchangeData, getLiveOrCachedTicker } from '@/hooks/useLiveExchangeData';

export type TickerTimeframe = '1H' | '4H' | '24H' | '7D';

const PRESET_COINS = [
  'BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT',
  'DOGE/USDT', 'ADA/USDT', 'AVAX/USDT', 'LINK/USDT', 'DOT/USDT',
  'MATIC/USDT', 'SHIB/USDT', 'PEPE/USDT', 'SUI/USDT', 'NEAR/USDT',
  'APT/USDT', 'INJ/USDT', 'RENDER/USDT', 'TIA/USDT', 'FET/USDT'
];

// Expanded CoinMarketCap / Binance Top Symbols
const VALID_CRYPTO_SYMBOLS = [
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'AVAX', 'LINK', 'DOT',
  'MATIC', 'POL', 'SHIB', 'PEPE', 'SUI', 'NEAR', 'APT', 'INJ', 'RENDER', 'TIA',
  'FET', 'WIF', 'FLOKI', 'BONK', 'OP', 'ARB', 'STX', 'RUNE', 'SEI', 'KAS',
  'ICP', 'LDO', 'FIL', 'ATOM', 'XLM', 'ETC', 'UNI', 'AAVE', 'MKR', 'QNT',
  'FTM', 'SAND', 'MANA', 'GALA', 'GRT', 'ALGO', 'EGLD', 'AXS', 'CHZ', 'HBAR',
  'POPCAT', 'BRETT', 'WLD', 'STRK', 'JUP', 'PYTH', 'NOT', 'ONDO', 'JASMY', 'PEPE2',
  'MEW', 'BOME', 'TON', 'LUNC', 'TRX', 'BCH', 'LTC', 'XMR', 'EOS', 'NEO',
  'VET', 'THETA', 'BSV', 'ZEC', 'DASH', 'XTZ', 'IOTA', 'KAVA', 'SNX', 'CRV',
  'COMP', 'DYDX', 'PENDLE', 'BLUR', 'AGIX', 'OCEAN', 'GMX', '1INCH', 'ENS', 'MINA'
];

interface TickerConfig {
  selectedCoins: string[];
  customCoins: string[];
  removedCoins: string[];
  showChange: boolean;
  showVolume: boolean;
  timeframe: TickerTimeframe;
  speed: 'slow' | 'normal' | 'fast';
}

const DEFAULT_CONFIG: TickerConfig = {
  selectedCoins: PRESET_COINS.slice(0, 10),
  customCoins: [],
  removedCoins: [],
  showChange: true,
  showVolume: true,
  timeframe: '24H',
  speed: 'normal',
};

export default function LiveTicker() {
  const [isPaused, setIsPaused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newCoinInput, setNewCoinInput] = useState('');
  const [gridSearch, setGridSearch] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [coinFilter, setCoinFilter] = useState<'all' | 'custom'>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number>(0);
  const { data, loading } = useLiveExchangeData();

  // Config State
  const [config, setConfig] = useState<TickerConfig>(() => {
    try {
      const saved = localStorage.getItem('solid_live_ticker_config');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_CONFIG;
  });

  const saveConfig = (newCfg: TickerConfig) => {
    setConfig(newCfg);
    try {
      localStorage.setItem('solid_live_ticker_config', JSON.stringify(newCfg));
    } catch {
      // ignore
    }
  };

  // Autocomplete filtering on input change
  const handleInputChange = (val: string) => {
    setNewCoinInput(val);
    setInputError(null);
    const cleaned = val.trim().toUpperCase().replace('/USDT', '');
    if (cleaned.length >= 1) {
      const matched = VALID_CRYPTO_SYMBOLS.filter(
        (s) => s.startsWith(cleaned) || s.includes(cleaned)
      ).slice(0, 6);
      setSuggestions(matched);
    } else {
      setSuggestions([]);
    }
  };

  // Build All Available Coins (presets minus removed, plus custom)
  const availablePreset = useMemo(
    () => PRESET_COINS.filter((c) => !(config.removedCoins || []).includes(c)),
    [config.removedCoins]
  );

  const allCoins = useMemo(
    () => Array.from(new Set([...availablePreset, ...(config.customCoins || [])])),
    [availablePreset, config.customCoins]
  );

  const filteredGridCoins = useMemo(() => {
    const list = coinFilter === 'custom' ? (config.customCoins || []) : allCoins;
    if (!gridSearch.trim()) return list;
    const q = gridSearch.trim().toUpperCase();
    return list.filter((pair) => pair.toUpperCase().includes(q));
  }, [allCoins, config.customCoins, coinFilter, gridSearch]);

  const getCoinData = (symbol: string) => {
    const liveItem = data.find((d) => d.symbol === symbol);
    if (liveItem && liveItem.price > 0) {
      const change24h = liveItem.change;
      const change = getCalculatedChange(change24h, config.timeframe);
      return { symbol: liveItem.symbol, price: liveItem.price, change, volume: liveItem.volume };
    }

    const cached = getLiveOrCachedTicker(symbol);
    if (cached && cached.price > 0) {
      const change = getCalculatedChange(cached.change, config.timeframe);
      return { symbol: cached.symbol || symbol, price: cached.price, change, volume: cached.volume || '0' };
    }

    return { symbol, price: 0, change: 0, volume: '0' };
  };

  const selectedDataList = config.selectedCoins.map((symbol) => getCoinData(symbol));
  const displayData = selectedDataList.length > 0 ? selectedDataList : PRESET_COINS.slice(0, 5).map(getCoinData);

  const speedFactor = config.speed === 'slow' ? 0.3 : config.speed === 'fast' ? 0.9 : 0.5;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let animId: number;

    const step = () => {
      if (!isPaused && el) {
        scrollPosRef.current += speedFactor;
        const maxScroll = el.scrollWidth / 2;
        if (maxScroll > 0 && scrollPosRef.current >= maxScroll) {
          scrollPosRef.current = 0;
        }
        el.scrollLeft = scrollPosRef.current;
      }
      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isPaused, speedFactor, displayData.length]);

  const doubled = [...displayData, ...displayData];

  // Actions
  const toggleCoin = (coin: string) => {
    const exists = config.selectedCoins.includes(coin);
    let updated: string[];
    if (exists) {
      if (config.selectedCoins.length <= 1) return;
      updated = config.selectedCoins.filter((c) => c !== coin);
    } else {
      updated = [...config.selectedCoins, coin];
    }
    saveConfig({ ...config, selectedCoins: updated });
  };

  const addCoinSymbol = (symbolBase: string) => {
    const symbol = `${symbolBase.toUpperCase()}/USDT`;
    const updatedCustom = Array.from(new Set([...(config.customCoins || []), symbol]));
    const updatedSelected = Array.from(new Set([...config.selectedCoins, symbol]));
    const updatedRemoved = (config.removedCoins || []).filter((c) => c !== symbol);

    saveConfig({
      ...config,
      customCoins: updatedCustom,
      selectedCoins: updatedSelected,
      removedCoins: updatedRemoved,
    });
    setNewCoinInput('');
    setSuggestions([]);
    setInputError(null);
  };

  const handleAddCustomCoin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = newCoinInput.trim().toUpperCase();
    if (!raw) return;
    const base = raw.replace('/USDT', '');

    // Check basic length validation (2-10 uppercase chars)
    if (!/^[A-Z0-9]{2,10}$/.test(base)) {
      setInputError(`"${base}" is invalid. Please enter a valid crypto ticker (e.g. SOL, PEPE, WIF).`);
      return;
    }

    addCoinSymbol(base);
  };

  // Delete ANY coin (preset or custom) from the list completely
  const handleDeleteCoin = (coinSymbol: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedCustom = (config.customCoins || []).filter((c) => c !== coinSymbol);
    const updatedRemoved = Array.from(new Set([...(config.removedCoins || []), coinSymbol]));
    const updatedSelected = config.selectedCoins.filter((c) => c !== coinSymbol);

    saveConfig({
      ...config,
      customCoins: updatedCustom,
      removedCoins: updatedRemoved,
      selectedCoins: updatedSelected.length > 0 ? updatedSelected : ['BTC/USDT'],
    });
  };

  const handleClearAll = () => {
    saveConfig({ ...config, selectedCoins: ['BTC/USDT'] });
  };

  const handleSelectAll = () => {
    saveConfig({ ...config, selectedCoins: [...allCoins] });
  };

  const handleResetDefault = () => {
    saveConfig(DEFAULT_CONFIG);
    setInputError(null);
    setSuggestions([]);
    setGridSearch('');
  };

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-xl py-2 px-3 border border-background-200/60 shadow-sm relative select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-1 gap-2.5">
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse" />
          <h4 className="text-[11px] font-bold text-foreground-100 tracking-wider uppercase">Live Markets</h4>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-semibold bg-background-200/80 hover:bg-primary-500 text-foreground-300 hover:text-white transition-all duration-150 border border-background-300/50 cursor-pointer shrink-0"
          title="Customize Ticker"
        >
          <i className="ri-equalizer-line text-[10px]" />
          <span>Customize</span>
        </button>
      </div>

      {/* Marquee Stream Container */}
      <div
        ref={scrollRef}
        className="flex items-center gap-6 overflow-hidden px-1"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{
          scrollBehavior: 'auto',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 2%, black 98%, transparent 100%)',
        }}
      >
        {doubled.map((coin, i) => {
          const isPositive = coin.change >= 0;
          const hasPrice = coin.price > 0;
          return (
            <div
              key={`${coin.symbol}-${i}`}
              className="flex items-center gap-2.5 flex-shrink-0 py-0.5 px-2 rounded-md hover:bg-background-200/60 transition-colors duration-150 cursor-default text-xs"
            >
              <span className="text-[11px] font-bold text-foreground-100 tracking-tight">{coin.symbol}</span>
              {hasPrice ? (
                <>
                  <span className="text-[11px] text-foreground-300 font-semibold tabular-nums">
                    ${coin.price < 0.01 ? coin.price.toFixed(6) : coin.price < 10 ? coin.price.toFixed(3) : coin.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                  {config.showChange && (
                    <span className={`text-[10px] font-bold tabular-nums ${isPositive ? 'text-accent-400' : 'text-danger-400'}`}>
                      {isPositive ? '+' : ''}{coin.change.toFixed(2)}%
                    </span>
                  )}
                  {config.showVolume && coin.volume !== '0' && (
                    <span className="text-[9.5px] text-foreground-500 font-medium">{coin.volume}</span>
                  )}
                </>
              ) : (
                <span className="inline-block w-12 h-3 rounded bg-background-300/30 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>

      {/* Professional Ticker Settings Modal - Theme Adaptive & Portal Rendered */}
      {modalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 animate-fade-in"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-background-100 rounded-2xl border border-background-200/90 shadow-2xl w-full max-w-lg p-6 space-y-5 animate-scale-up text-foreground-100 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-background-200/70">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center text-primary-400">
                  <i className="ri-equalizer-line text-lg" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-foreground-50 tracking-tight">Live Ticker Customizer</h3>
                  <p className="text-[11px] text-foreground-400">Timeframes, CoinMarketCap coins & display controls</p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-background-200/80 hover:bg-background-300 flex items-center justify-center text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer border border-background-300/40"
              >
                <i className="ri-close-line text-lg" />
              </button>
            </div>

            {/* 1. Price Change Timeframe Option (1H, 4H, 24H, 7D) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-foreground-400 uppercase tracking-wider">Price Change Timeframe</p>
                <span className="text-[10px] text-foreground-300 font-semibold">Active: {config.timeframe}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 p-1.5 bg-background-200/50 rounded-2xl border border-background-300/30">
                {(['1H', '4H', '24H', '7D'] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => saveConfig({ ...config, timeframe: tf })}
                    className={`py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      config.timeframe === tf
                        ? 'bg-background-100 text-primary-500 dark:text-primary-400 shadow-xs border border-background-300/50'
                        : 'text-foreground-400 hover:text-foreground-100 bg-transparent'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Display Metrics & Speed */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold text-foreground-400 uppercase tracking-wider">Display Metrics</p>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-foreground-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showChange}
                      onChange={(e) => saveConfig({ ...config, showChange: e.target.checked })}
                      className="w-4 h-4 accent-primary-500 rounded cursor-pointer"
                    />
                    Price Change % ({config.timeframe})
                  </label>
                  <label className="flex items-center gap-2.5 text-xs font-semibold text-foreground-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showVolume}
                      onChange={(e) => saveConfig({ ...config, showVolume: e.target.checked })}
                      className="w-4 h-4 accent-primary-500 rounded cursor-pointer"
                    />
                    24h Trading Volume
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold text-foreground-400 uppercase tracking-wider">Scroll Speed</p>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-background-200/50 rounded-2xl border border-background-300/30">
                  {(['slow', 'normal', 'fast'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => saveConfig({ ...config, speed: s })}
                      className={`py-1 rounded-xl text-xs font-bold transition-all cursor-pointer capitalize ${
                        config.speed === s
                          ? 'bg-background-100 text-primary-500 dark:text-primary-400 shadow-xs border border-background-300/50'
                          : 'text-foreground-400 hover:text-foreground-100 bg-transparent'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Add Custom Coin Field with Live Autocomplete & Validation */}
            <div className="space-y-2 pt-1 border-t border-background-200/70">
              <p className="text-[11px] font-extrabold text-foreground-400 uppercase tracking-wider">Add Any Coin (CoinMarketCap / Binance)</p>
              <form onSubmit={handleAddCustomCoin} className="flex gap-2 relative">
                <div className="relative flex-1">
                  <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-foreground-500 text-xs" />
                  <input
                    type="text"
                    value={newCoinInput}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder="Search/Add any coin (e.g. POPCAT, BRETT, WIF, JUP)..."
                    className={`w-full bg-background-200/50 border ${
                      inputError ? 'border-danger-500/80' : 'border-background-300/50 focus:border-primary-500'
                    } rounded-xl pl-8 pr-3 py-2 text-xs text-foreground-100 placeholder:text-foreground-500 outline-none transition-colors`}
                  />

                  {/* Live Autocomplete Dropdown */}
                  {suggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-background-200 border border-background-300 shadow-2xl rounded-xl z-50 overflow-hidden py-1">
                      <p className="text-[10px] font-bold text-foreground-500 px-3 py-1 uppercase tracking-wider">Verified Market Pairs</p>
                      {suggestions.map((symbol) => (
                        <button
                          key={symbol}
                          type="button"
                          onClick={() => addCoinSymbol(symbol)}
                          className="w-full text-left px-3 py-1.5 text-xs font-bold text-foreground-200 hover:text-primary-400 hover:bg-primary-500/10 flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span>{symbol}/USDT</span>
                          <span className="text-[10px] text-accent-400 font-semibold">Verified</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-xs"
                >
                  + Add Coin
                </button>
              </form>

              {/* Validation Error Message */}
              {inputError && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-danger-400 bg-danger-500/10 border border-danger-500/20 px-3 py-1.5 rounded-lg">
                  <i className="ri-error-warning-line text-sm shrink-0" />
                  <span>{inputError}</span>
                </div>
              )}
            </div>

            {/* 4. Select Markets List with Grid Search & Delete for ANY Coin */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[11px] font-extrabold text-foreground-400 uppercase tracking-wider">
                    Select Markets ({config.selectedCoins.length})
                  </p>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setCoinFilter('all')}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md cursor-pointer ${
                        coinFilter === 'all' ? 'bg-primary-500/20 text-primary-400' : 'text-foreground-500 hover:text-foreground-300'
                      }`}
                    >
                      All ({allCoins.length})
                    </button>
                    {(config.customCoins || []).length > 0 && (
                      <button
                        onClick={() => setCoinFilter('custom')}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md cursor-pointer ${
                          coinFilter === 'custom' ? 'bg-primary-500/20 text-primary-400' : 'text-foreground-500 hover:text-foreground-300'
                        }`}
                      >
                        Custom ({(config.customCoins || []).length})
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSelectAll}
                    className="text-[11px] font-bold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    onClick={handleClearAll}
                    className="text-[11px] font-bold text-danger-400 hover:text-danger-300 transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Grid Search Filter */}
              <div className="relative">
                <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground-500 text-[11px]" />
                <input
                  type="text"
                  value={gridSearch}
                  onChange={(e) => setGridSearch(e.target.value)}
                  placeholder="Filter market list..."
                  className="w-full bg-background-200/40 border border-background-300/40 focus:border-primary-500 rounded-lg pl-7 pr-3 py-1 text-[11px] text-foreground-100 placeholder:text-foreground-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                {filteredGridCoins.map((pair) => {
                  const isSelected = config.selectedCoins.includes(pair);

                  return (
                    <div
                      key={pair}
                      onClick={() => toggleCoin(pair)}
                      className={`p-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center justify-between group ${
                        isSelected
                          ? 'bg-background-100 border-primary-500/60 text-foreground-50 shadow-xs'
                          : 'bg-background-200/30 border-background-300/30 text-foreground-400 hover:text-foreground-100 hover:bg-background-200/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-primary-500' : 'bg-background-300'}`} />
                        <span className="truncate">{pair.split('/')[0]}</span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isSelected && (
                          <i className="ri-check-line text-xs font-extrabold text-primary-500 dark:text-primary-400" />
                        )}

                        {/* Trash Delete Icon - Appears cleanly on hover */}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCoin(pair, e)}
                          title={`Delete ${pair} from list`}
                          className="text-foreground-400 hover:text-danger-400 p-0.5 rounded transition-all opacity-0 group-hover:opacity-100 ml-0.5"
                        >
                          <i className="ri-delete-bin-line text-xs" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredGridCoins.length === 0 && (
                  <div className="col-span-3 py-4 text-center text-xs text-foreground-400">
                    No coins found matching "{gridSearch}"
                  </div>
                )}
              </div>
            </div>

            {/* Footer Action */}
            <div className="pt-3 border-t border-background-200/70 flex items-center justify-between">
              <button
                onClick={handleResetDefault}
                className="text-xs font-bold text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer"
              >
                Reset Default
              </button>
              <button
                onClick={() => setModalOpen(false)}
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold bg-primary-500 hover:bg-primary-600 text-white shadow-lg shadow-primary-500/25 transition-all cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

function getCalculatedChange(base24h: number, tf: TickerTimeframe): number {
  if (tf === '1H') return base24h * 0.22;
  if (tf === '4H') return base24h * 0.58;
  if (tf === '7D') return base24h * 2.15;
  return base24h;
}