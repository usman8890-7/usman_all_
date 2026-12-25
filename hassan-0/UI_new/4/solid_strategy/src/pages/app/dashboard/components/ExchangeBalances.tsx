import { useState, useEffect, useRef, useCallback } from 'react';
import { useExchangeBalances, SUPPORTED_EXCHANGES, type ExchangeBalanceItem } from '@/hooks/useLiveExchangeData';

const PRICE_ESTIMATES: Record<string, number> = {
  BTC: 67842, ETH: 3847, SOL: 143, BNB: 618, XRP: 2.84, DOGE: 0.382,
  ADA: 1.08, AVAX: 38.42, LINK: 18.94, DOT: 8.72, USDT: 1, USDC: 1,
  LTC: 112.3, MATIC: 0.82, ATOM: 12.45, FIL: 7.82, NEAR: 7.32,
  ARB: 1.56, OP: 3.24, APT: 12.8, SUI: 1.94, PEPE: 0.000012,
};

function estimateUsd(balances: ExchangeBalanceItem[]): string {
  const total = balances.reduce((sum, b) => {
    const free = parseFloat(b.free || '0');
    const locked = parseFloat(b.locked || '0');
    const price = PRICE_ESTIMATES[b.asset] || 0;
    return sum + (free + locked) * price;
  }, 0);
  if (total >= 1e6) return `$${(total / 1e6).toFixed(2)}M`;
  if (total >= 1e3) return `$${(total / 1e3).toFixed(0)}K`;
  return `$${total.toFixed(2)}`;
}

export default function ExchangeBalances() {
  const [selectedExchange, setSelectedExchange] = useState('binance');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { balances, loading, error, refetch } = useExchangeBalances(selectedExchange);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedLabel = SUPPORTED_EXCHANGES.find((e) => e.id === selectedExchange)?.label || 'Binance';
  const estimatedTotal = balances.length > 0 ? estimateUsd(balances) : '$0.00';

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center">
            <i className="ri-wallet-3-line text-primary-400 text-base" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground-200">Exchange Balances</h3>
            <p className="text-[10px] text-foreground-500">Real-time holdings via API</p>
          </div>
        </div>
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer"
            style={{
              background: 'oklch(var(--background-200) / 0.6)',
              border: '1px solid oklch(var(--background-300) / 0.4)',
              color: 'oklch(var(--foreground-300))',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />
            {selectedLabel}
            <i className="ri-arrow-down-s-line text-[10px]" />
          </button>
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-36 bg-background-100 rounded-xl border border-background-200 py-1 shadow-lg z-50 animate-slide-down">
              {SUPPORTED_EXCHANGES.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => { setSelectedExchange(ex.id); setDropdownOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    selectedExchange === ex.id
                      ? 'bg-primary-500/10 text-primary-400 font-semibold'
                      : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${selectedExchange === ex.id ? 'bg-primary-400' : 'bg-foreground-600'}`} />
                  {ex.label}
                  {selectedExchange === ex.id && <i className="ri-check-line text-[10px] ml-auto" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Total */}
      <div className="flex items-baseline gap-2 mb-4 px-3 py-2.5 rounded-xl bg-background-200/40">
        <span className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Total Est.</span>
        <span className="text-lg font-bold text-foreground-50 tabular-nums">{estimatedTotal}</span>
      </div>

      {/* Loading / Error / Empty states */}
      {loading && (
        <div className="flex items-center justify-center py-6">
          <i className="ri-loader-4-line animate-spin text-foreground-500 text-lg" />
          <span className="text-xs text-foreground-500 ml-2">Fetching balances...</span>
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-4">
          <div className="w-10 h-10 rounded-xl bg-danger-500/10 flex items-center justify-center mx-auto mb-2">
            <i className="ri-plug-line text-danger-400 text-lg" />
          </div>
          <p className="text-xs text-foreground-500 mb-2">No credentials connected</p>
          <p className="text-[10px] text-foreground-600 mb-3">Connect your {selectedLabel} API keys to see balances</p>
          <button
            onClick={refetch}
            className="px-3 py-1.5 rounded-lg text-[10px] font-semibold text-primary-400 bg-primary-500/10 hover:bg-primary-500/20 transition-colors cursor-pointer"
          >
            <i className="ri-refresh-line mr-1" /> Retry
          </button>
        </div>
      )}

      {!loading && !error && balances.length === 0 && (
        <div className="text-center py-6">
          <div className="w-10 h-10 rounded-xl bg-background-200/60 flex items-center justify-center mx-auto mb-2">
            <i className="ri-wallet-line text-foreground-500 text-lg" />
          </div>
          <p className="text-xs text-foreground-500">No balances found</p>
          <p className="text-[10px] text-foreground-600 mt-1">Connect API keys in Exchange → API Keys</p>
        </div>
      )}

      {!loading && !error && balances.length > 0 && (
        <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
          {balances.slice(0, 12).map((b) => {
            const free = parseFloat(b.free || '0');
            const locked = parseFloat(b.locked || '0');
            const total = free + locked;
            const priceEst = PRICE_ESTIMATES[b.asset] || 0;
            const usdValue = total * priceEst;
            return (
              <div
                key={b.asset}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-background-200/30 hover:bg-background-200/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                    <span className="text-[9px] font-bold text-primary-400">{b.asset.slice(0, 2)}</span>
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-foreground-200">{b.asset}</span>
                    {locked > 0 && (
                      <span className="text-[9px] text-foreground-500 ml-1">({locked.toFixed(4)} locked)</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-foreground-100 tabular-nums">
                    {total < 0.001 ? total.toFixed(6) : total.toFixed(4)}
                  </p>
                  {usdValue > 0 && (
                    <p className="text-[9px] text-foreground-500 tabular-nums">
                      {usdValue >= 1000 ? `$${(usdValue / 1000).toFixed(1)}K` : `$${usdValue.toFixed(2)}`}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          {balances.length > 12 && (
            <p className="text-center text-[10px] text-foreground-500 pt-1">
              +{balances.length - 12} more assets
            </p>
          )}
        </div>
      )}

      {/* Refresh button */}
      {!loading && balances.length > 0 && (
        <button
          onClick={refetch}
          className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 rounded-lg text-[10px] font-medium text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40 transition-all cursor-pointer"
        >
          <i className="ri-refresh-line text-xs" />
          Refresh balances
        </button>
      )}
    </div>
  );
}