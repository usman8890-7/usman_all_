import { useRef, useEffect, useState } from 'react';
import { useLiveExchangeData, SUPPORTED_EXCHANGES } from '@/hooks/useLiveExchangeData';

const FALLBACK_DATA = [
  { symbol: 'BTC/USDT', price: 67842.00, change: 2.41, volume: '1.2B' },
  { symbol: 'ETH/USDT', price: 3847.50, change: 1.82, volume: '892M' },
  { symbol: 'SOL/USDT', price: 143.62, change: 4.12, volume: '445M' },
  { symbol: 'BNB/USDT', price: 618.40, change: -0.74, volume: '312M' },
  { symbol: 'XRP/USDT', price: 2.84, change: 3.12, volume: '678M' },
  { symbol: 'DOGE/USDT', price: 0.382, change: -1.44, volume: '234M' },
  { symbol: 'ADA/USDT', price: 1.08, change: 2.78, volume: '156M' },
  { symbol: 'AVAX/USDT', price: 38.42, change: -2.11, volume: '98M' },
  { symbol: 'LINK/USDT', price: 18.94, change: 5.21, volume: '142M' },
  { symbol: 'DOT/USDT', price: 8.72, change: 1.23, volume: '87M' },
];

export default function LiveTicker() {
  const [isPaused, setIsPaused] = useState(false);
  const [selectedExchange, setSelectedExchange] = useState('binance');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { data, loading } = useLiveExchangeData(undefined, selectedExchange);

  const displayData = data.length > 0 ? data : FALLBACK_DATA;
  const selectedLabel = SUPPORTED_EXCHANGES.find((e) => e.id === selectedExchange)?.label || 'Binance';

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || isPaused) return;
    let animId: number;
    let pos = 0;
    const speed = 0.5;
    const step = () => {
      pos += speed;
      if (el && pos >= el.scrollWidth / 2) pos = 0;
      if (el) el.scrollLeft = pos;
      animId = requestAnimationFrame(step);
    };
    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isPaused, displayData.length]);

  const doubled = [...displayData, ...displayData];

  return (
    <div
      className="bg-background-100 rounded-2xl py-3 overflow-hidden relative select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="flex items-center justify-between px-4 mb-2.5 gap-3">
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-dot" />
          <span className="text-[10px] font-bold text-accent-400 uppercase tracking-[0.12em]">Live Markets</span>
          {loading && data.length === 0 && (
            <span className="text-[10px] text-foreground-500 ml-1">(connecting...)</span>
          )}
          {!loading && data.length > 0 && (
            <span className="text-[10px] text-accent-500/60 ml-1">(live)</span>
          )}
        </div>

        {/* Exchange Selector */}
        <div ref={dropdownRef} className="relative flex-shrink-0">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{
              background: 'oklch(var(--background-200) / 0.6)',
              border: '1px solid oklch(var(--background-300) / 0.4)',
              color: 'oklch(var(--foreground-300))',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-400" />
            {selectedLabel}
            <i className="ri-arrow-down-s-line text-[10px]" />
          </button>

          {dropdownOpen && (
            <div
              className="absolute right-0 top-full mt-1 w-36 bg-background-100 rounded-xl border border-background-200 py-1 shadow-lg z-50 animate-slide-down"
            >
              {SUPPORTED_EXCHANGES.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => {
                    setSelectedExchange(ex.id);
                    setDropdownOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    selectedExchange === ex.id
                      ? 'bg-primary-500/10 text-primary-400 font-semibold'
                      : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${selectedExchange === ex.id ? 'bg-primary-400' : 'bg-foreground-600'}`} />
                  {ex.label}
                  {selectedExchange === ex.id && (
                    <i className="ri-check-line text-[10px] ml-auto" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div
        ref={scrollRef}
        className="flex items-center gap-8 overflow-hidden px-4"
        style={{
          scrollBehavior: 'auto',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 3%, black 97%, transparent 100%)',
        }}
      >
        {doubled.map((coin, i) => {
          const isPositive = coin.change >= 0;
          return (
            <div
              key={`${coin.symbol}-${i}`}
              className="flex items-center gap-3 flex-shrink-0 py-1 px-3 rounded-lg hover:bg-background-200/50 transition-colors duration-150 cursor-default"
            >
              <span className="text-xs font-semibold text-foreground-200 tracking-wide">{coin.symbol}</span>
              <span className="text-xs text-foreground-400 tabular-nums">
                ${coin.price < 10 ? coin.price.toFixed(3) : coin.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
              <span className={`text-[11px] font-semibold tabular-nums ${isPositive ? 'text-accent-400' : 'text-danger-400'}`}>
                {isPositive ? '+' : ''}{coin.change}%
              </span>
              <span className="text-[10px] text-foreground-600">{coin.volume}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}