import { assetAllocationData } from './dashboardData';

function DonutChart() {
  const size = 140;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative w-[140px] h-[140px] flex-shrink-0 mx-auto">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="oklch(var(--background-200) / 0.5)" strokeWidth={strokeWidth} />
        {assetAllocationData.map((asset) => {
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
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-foreground-50 tracking-tight tabular-nums">$847K</span>
        <span className="text-[10px] font-medium text-foreground-500 uppercase tracking-wider mt-0.5">Total Value</span>
      </div>
    </div>
  );
}

export default function AssetAllocation() {
  return (
    <div className="bg-background-100 rounded-2xl p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground-200">Portfolio Allocation</h3>
        <button className="text-[11px] font-medium text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap bg-primary-500/8 px-2.5 py-1 rounded-lg hover:bg-primary-500/14">
          Rebalance
        </button>
      </div>

      <div className="flex flex-col items-center">
        <DonutChart />

        <div className="w-full mt-5 space-y-2.5">
          {assetAllocationData.map((asset) => (
            <div key={asset.symbol} className="group flex items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-transform duration-200 group-hover:scale-125"
                style={{ backgroundColor: asset.color }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-foreground-200 truncate">{asset.name}</span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] text-foreground-500">{asset.amount}</span>
                    <span className="text-xs font-semibold text-foreground-100 tabular-nums w-8 text-right">{asset.value}%</span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-background-200/50 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${asset.value}%`, backgroundColor: asset.color }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}