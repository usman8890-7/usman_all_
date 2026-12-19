import { Link } from 'react-router-dom';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingMode } from '@/hooks/useTradingMode';

const ASSET_COLORS: Record<string, string> = {
  USDT: '#10B981',
  USDC: '#2563EB',
  '0G': '#8B5CF6',
  NOT: '#F59E0B',
  TWT: '#06B6D4',
  ADA: '#3B82F6',
  BTC: '#F97316',
  ZKC: '#EC4899',
  ETH: '#6366F1',
  XRP: '#14B8A6',
  SOL: '#A855F7',
  BNB: '#EAB308',
};
const FALLBACK_COLORS = ['#10B981', '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#06B6D4', '#14B8A6', '#F97316'];

interface AllocationItem {
  symbol: string;
  name: string;
  amount: string;
  value: number;
  color: string;
}

function DonutChart({ items, totalFormatted }: { items: AllocationItem[]; totalFormatted: string }) {
  const size = 140;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative w-[140px] h-[140px] flex-shrink-0 mx-auto">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="oklch(var(--background-200) / 0.5)" strokeWidth={strokeWidth} />
        {items.map((asset) => {
          const dash = (asset.value / 100) * circumference;
          const segment = (
            <circle
              key={asset.symbol}
              cx={size / 2} cy={size / 2} r={radius}
              fill="none" stroke={asset.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
              className="transition-all duration-500 hover:opacity-80"
            />
          );
          offset += dash;
          return segment;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <span className="text-base font-bold text-foreground-50 tracking-tight tabular-nums truncate max-w-[105px]">
          {totalFormatted}
        </span>
        <span className="text-[10px] font-medium text-foreground-500 uppercase tracking-wider mt-0.5">Total Value</span>
      </div>
    </div>
  );
}

export default function AssetAllocation() {
  const { getActiveGatewayBalances } = useExchangeConnections();
  const { mode, tradingType, paperConfig } = useTradingMode();

  let totalUsd = 0;
  const mergedByAsset = new Map<string, { symbol: string; name: string; usd: number }>();

  if (mode === 'paper') {
    const paperBal = tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
    totalUsd = paperBal;
    if (paperBal > 0) {
      mergedByAsset.set('USDT', { symbol: 'USDT', name: 'Tether USD', usd: paperBal });
    }
  } else {
    const data = getActiveGatewayBalances();
    totalUsd = data.totalUsd || 0;
    for (const a of data.assets) {
      const prev = mergedByAsset.get(a.symbol);
      if (prev) {
        prev.usd += a.rawUsdValue || 0;
      } else {
        mergedByAsset.set(a.symbol, { symbol: a.symbol, name: a.name, usd: a.rawUsdValue || 0 });
      }
    }
  }

  const sortedAssets = Array.from(mergedByAsset.values()).sort((a, b) => b.usd - a.usd);
  const allocationItems: AllocationItem[] = sortedAssets.map((item, idx) => {
    const pct = totalUsd > 0 ? +((item.usd / totalUsd) * 100).toFixed(2) : 0;
    return {
      symbol: item.symbol,
      name: item.name,
      amount:
        item.usd > 0 && item.usd < 0.01
          ? `$${item.usd.toFixed(4)}`
          : `$${item.usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      value: pct,
      color: ASSET_COLORS[item.symbol] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
    };
  });

  const totalFormatted = `$${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-foreground-100 tracking-tight">Portfolio Allocation</h3>
          <Link
            to="/app/wallet/assets"
            className="text-xs font-semibold text-primary-400 bg-primary-500/10 px-2.5 py-1 rounded-md hover:bg-primary-500/20 transition-colors cursor-pointer"
          >
            Manage Assets
          </Link>
        </div>

        <div className="flex flex-col items-center">
          <DonutChart items={allocationItems} totalFormatted={totalFormatted} />

          {allocationItems.length === 0 ? (
            <p className="text-xs text-foreground-500 mt-4 text-center">
              Connect an exchange gateway to view real-time asset allocation.
            </p>
          ) : (
            <div className="w-full mt-4 space-y-2 max-h-[260px] overflow-y-auto pr-1.5 custom-scrollbar">
              {allocationItems.map((asset) => (
                <div key={asset.symbol} className="group flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-transform duration-200 group-hover:scale-125"
                    style={{ backgroundColor: asset.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-foreground-100 truncate">{asset.name}</span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[10px] text-foreground-500 font-medium">{asset.amount}</span>
                        <span className="text-xs font-bold text-foreground-100 tabular-nums w-12 text-right">
                          {asset.value}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-background-200/50 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(asset.value, 1)}%`, backgroundColor: asset.color }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}