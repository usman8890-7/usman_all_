import { useLiveExchangeData } from '@/hooks/useLiveExchangeData';

const FALLBACK_DATA = [
  { pair: 'BTC/USDT', price: '$67,234.50', change: '+2.34%', isUp: true },
  { pair: 'ETH/USDT', price: '$3,456.78', change: '+1.87%', isUp: true },
  { pair: 'SOL/USDT', price: '$142.30', change: '+4.52%', isUp: true },
  { pair: 'AVAX/USDT', price: '$38.92', change: '-3.21%', isUp: false },
  { pair: 'LINK/USDT', price: '$18.45', change: '+6.78%', isUp: true },
  { pair: 'ARB/USDT', price: '$1.23', change: '-5.43%', isUp: false },
  { pair: 'MATIC/USDT', price: '$0.84', change: '+1.12%', isUp: true },
  { pair: 'BNB/USDT', price: '$598.20', change: '+0.89%', isUp: true },
];

export default function TopMovers() {
  const { data } = useLiveExchangeData();

  // Sort by absolute change for movers
  const sorted = [...data].sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  const displayData = sorted.length > 0
    ? sorted.slice(0, 8).map((item) => ({
        pair: item.symbol,
        price: `$${item.price < 10 ? item.price.toFixed(3) : item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
        change: `${item.change >= 0 ? '+' : ''}${item.change.toFixed(2)}%`,
        isUp: item.change >= 0,
      }))
    : FALLBACK_DATA;

  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground-200">Top Movers 24h</h3>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-dot" />
          <span className="text-[10px] font-semibold text-foreground-500 bg-background-200/30 px-2.5 py-0.5 rounded-lg">24h</span>
        </div>
      </div>

      <div className="flex-1">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider mb-2 px-1">
          <span>Pair</span>
          <span className="text-right">Price</span>
          <span className="text-right">Change</span>
        </div>
        <div className="space-y-0">
          {displayData.map((item, index) => (
            <div
              key={index}
              className="grid grid-cols-[1fr_auto_auto] gap-x-3 py-2 px-1 rounded-lg hover:bg-background-200/40 transition-all duration-150 cursor-default"
            >
              <span className="text-xs font-semibold text-foreground-200">{item.pair}</span>
              <span className="text-xs text-foreground-400 tabular-nums text-right">{item.price}</span>
              <span className={`text-xs font-semibold tabular-nums text-right ${item.isUp ? 'text-accent-400' : 'text-danger-400'}`}>
                {item.change}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}