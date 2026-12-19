interface BacktestData {
  totalReturn: string;
  winRate: string;
  sharpeRatio: string;
  maxDrawdown: string;
  totalTrades: number;
  profitFactor: string;
  avgWin: string;
  avgLoss: string;
  bestTrade: string;
  worstTrade: string;
  monthlyReturns: { month: string; return_pct: number }[];
  equityCurve: { label: string; value: number }[];
}

interface BacktestResultsProps {
  data: BacktestData;
}

const barMaxHeight = 120;

export default function BacktestResults({ data }: BacktestResultsProps) {
  const maxReturn = Math.max(...data.monthlyReturns.map((m) => Math.abs(m.return_pct)), 1);

  return (
    <div className="glass-card p-5 space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center">
          <i className="ri-history-line text-primary-400 text-lg" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground-50">Backtest Results</h4>
          <p className="text-xs text-foreground-500">Jan 2024 - Jul 2026 • Spot • 0.1% Fee</p>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-background-200/40 rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-accent-400">{data.totalReturn}</p>
          <p className="text-[11px] text-foreground-500 mt-0.5">Total Return</p>
        </div>
        <div className="bg-background-200/40 rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-foreground-50">{data.winRate}</p>
          <p className="text-[11px] text-foreground-500 mt-0.5">Win Rate</p>
        </div>
        <div className="bg-background-200/40 rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-foreground-50">{data.sharpeRatio}</p>
          <p className="text-[11px] text-foreground-500 mt-0.5">Sharpe</p>
        </div>
        <div className="bg-background-200/40 rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-danger-400">{data.maxDrawdown}</p>
          <p className="text-[11px] text-foreground-500 mt-0.5">Max DD</p>
        </div>
      </div>

      {/* Equity Curve (simple bar chart) */}
      <div>
        <h5 className="text-xs font-semibold text-foreground-400 mb-3">Equity Curve</h5>
        <div className="flex items-end gap-1 h-[140px]">
          {data.equityCurve.map((point, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-sm transition-all duration-500"
                style={{
                  height: `${(point.value / 20000) * barMaxHeight}px`,
                  backgroundColor: point.value >= 10000 ? 'rgb(0, 230, 118)' : 'rgb(255, 77, 109)',
                  opacity: 0.8,
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-[10px] text-foreground-500">{data.equityCurve[0]?.label}</span>
          <span className="text-[10px] text-foreground-500">{data.equityCurve[data.equityCurve.length - 1]?.label}</span>
        </div>
      </div>

      {/* Monthly Returns */}
      <div>
        <h5 className="text-xs font-semibold text-foreground-400 mb-3">Monthly Returns</h5>
        <div className="flex items-end gap-1 h-[100px]">
          {data.monthlyReturns.map((m, i) => {
            const isPositive = m.return_pct >= 0;
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-sm"
                  style={{
                    height: `${(Math.abs(m.return_pct) / maxReturn) * 80}px`,
                    backgroundColor: isPositive ? 'rgb(0, 230, 118)' : 'rgb(255, 77, 109)',
                    opacity: 0.75,
                  }}
                />
                <span className="text-[9px] text-foreground-600 leading-none">{m.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trade Stats */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Total Trades</span>
          <span className="text-xs font-semibold text-foreground-100">{data.totalTrades}</span>
        </div>
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Profit Factor</span>
          <span className="text-xs font-semibold text-foreground-100">{data.profitFactor}</span>
        </div>
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Avg Win</span>
          <span className="text-xs font-semibold text-accent-400">{data.avgWin}</span>
        </div>
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Avg Loss</span>
          <span className="text-xs font-semibold text-danger-400">{data.avgLoss}</span>
        </div>
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Best Trade</span>
          <span className="text-xs font-semibold text-accent-400">{data.bestTrade}</span>
        </div>
        <div className="bg-background-200/40 rounded-xl px-4 py-3 flex items-center justify-between">
          <span className="text-[11px] text-foreground-500">Worst Trade</span>
          <span className="text-xs font-semibold text-danger-400">{data.worstTrade}</span>
        </div>
      </div>

      {/* Direct link to Quantitative Backtesting Engine */}
      <div className="pt-2 border-t border-background-200/40 flex justify-end">
        <a
          href="/app/ai/backtesting"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold transition-all shadow-xs"
        >
          <i className="ri-line-chart-line" />
          <span>Open Full Multi-Coin Backtest Engine</span>
          <i className="ri-arrow-right-line" />
        </a>
      </div>
    </div>
  );
}