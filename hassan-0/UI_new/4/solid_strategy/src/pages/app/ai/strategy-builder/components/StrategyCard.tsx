interface StrategyCondition {
  indicator: string;
  condition: string;
  value: string;
}

interface StrategyData {
  name: string;
  description: string;
  pair: string;
  timeframe: string;
  entryConditions: StrategyCondition[];
  exitConditions: StrategyCondition[];
  riskManagement: {
    positionSize: string;
    takeProfit: string;
    stopLoss: string;
    trailingStop: string;
    maxDrawdown: string;
  };
}

interface StrategyCardProps {
  data: StrategyData;
}

export default function StrategyCard({ data }: StrategyCardProps) {
  return (
    <div className="glass-card p-5 space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-500/15 flex items-center justify-center">
            <i className="ri-magic-line text-accent-400 text-lg" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground-50">{data.name}</h4>
            <p className="text-xs text-foreground-500">{data.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 text-[11px] font-medium bg-background-200 rounded-lg text-foreground-300">
            {data.pair}
          </span>
          <span className="px-2.5 py-1 text-[11px] font-medium bg-background-200 rounded-lg text-foreground-300">
            {data.timeframe}
          </span>
        </div>
      </div>

      {/* Entry Conditions */}
      <div>
        <h5 className="text-xs font-semibold text-accent-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <i className="ri-login-circle-line text-sm" />
          Entry Conditions
        </h5>
        <div className="space-y-2">
          {data.entryConditions.map((cond, i) => (
            <div key={i} className="flex items-center gap-3 bg-background-200/40 rounded-xl px-4 py-3">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400 flex-shrink-0" />
              <span className="text-xs font-medium text-foreground-300">{cond.indicator}</span>
              <span className="text-[11px] text-foreground-500">{cond.condition}</span>
              <span className="text-xs font-semibold text-foreground-100 ml-auto">{cond.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Exit Conditions */}
      <div>
        <h5 className="text-xs font-semibold text-danger-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <i className="ri-logout-circle-line text-sm" />
          Exit Conditions
        </h5>
        <div className="space-y-2">
          {data.exitConditions.map((cond, i) => (
            <div key={i} className="flex items-center gap-3 bg-background-200/40 rounded-xl px-4 py-3">
              <span className="w-1.5 h-1.5 rounded-full bg-danger-400 flex-shrink-0" />
              <span className="text-xs font-medium text-foreground-300">{cond.indicator}</span>
              <span className="text-[11px] text-foreground-500">{cond.condition}</span>
              <span className="text-xs font-semibold text-foreground-100 ml-auto">{cond.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Risk Management */}
      <div>
        <h5 className="text-xs font-semibold text-secondary-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <i className="ri-shield-flash-line text-sm" />
          Risk Management
        </h5>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-[11px] text-foreground-500">Position Size</span>
            <span className="text-xs font-semibold text-foreground-100">{data.riskManagement.positionSize}</span>
          </div>
          <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-[11px] text-foreground-500">Take Profit</span>
            <span className="text-xs font-semibold text-accent-400">{data.riskManagement.takeProfit}</span>
          </div>
          <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-[11px] text-foreground-500">Stop Loss</span>
            <span className="text-xs font-semibold text-danger-400">{data.riskManagement.stopLoss}</span>
          </div>
          <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
            <span className="text-[11px] text-foreground-500">Trailing Stop</span>
            <span className="text-xs font-semibold text-foreground-100">{data.riskManagement.trailingStop}</span>
          </div>
          <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between col-span-2">
            <span className="text-[11px] text-foreground-500">Max Drawdown</span>
            <span className="text-xs font-semibold text-danger-400">{data.riskManagement.maxDrawdown}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2 border-t border-background-200/50">
        <button className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer">
          <i className="ri-rocket-line" />
          Deploy Strategy
        </button>
        <button className="px-4 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 hover:bg-background-300/60 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer">
          <i className="ri-download-line" />
          Export
        </button>
        <button className="px-4 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 hover:bg-background-300/60 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer">
          <i className="ri-play-circle-line" />
          Paper Trade
        </button>
      </div>
    </div>
  );
}