interface ContextPanelProps {
  collapsed: boolean;
  onToggle: () => void;
}

const mockPortfolio = {
  totalValue: '$128,492.30',
  dailyPnL: '+$1,842.50',
  dailyPnLPercent: '+1.45%',
  assets: [
    { name: 'BTC', allocation: '42%', value: '$53,966', color: 'bg-secondary-400' },
    { name: 'ETH', allocation: '28%', value: '$35,978', color: 'bg-primary-400' },
    { name: 'SOL', allocation: '15%', value: '$19,274', color: 'bg-accent-400' },
    { name: 'Others', allocation: '15%', value: '$19,274', color: 'bg-foreground-400' },
  ],
};

const mockOpenTrades = [
  { pair: 'BTC/USDT', side: 'LONG', entry: '$96,420', current: '$97,850', pnl: '+$1,430', pnlPct: '+1.48%', positive: true },
  { pair: 'ETH/USDT', side: 'SHORT', entry: '$3,420', current: '$3,380', pnl: '+$40', pnlPct: '+1.17%', positive: true },
  { pair: 'SOL/USDT', side: 'LONG', entry: '$172.50', current: '$168.20', pnl: '-$43', pnlPct: '-2.49%', positive: false },
];

const mockSuggestions = [
  { icon: 'ri-lightbulb-line', text: 'Try adding ATR filter to reduce false breakouts' },
  { icon: 'ri-bar-chart-line', text: 'Consider adjusting take profit to 2.5R for better risk/reward' },
  { icon: 'ri-timer-line', text: '15m timeframe shows 12% better Sharpe ratio than 5m' },
];

export default function ContextPanel({ collapsed, onToggle }: ContextPanelProps) {
  if (collapsed) {
    return (
      <div className="w-12 flex flex-col items-center pt-4 border-l border-background-200 flex-shrink-0">
        <button
          onClick={onToggle}
          className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center hover:bg-background-300/50 transition-colors cursor-pointer"
        >
          <i className="ri-menu-fold-line text-foreground-400 text-sm" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-72 flex flex-col border-l border-background-200 flex-shrink-0 overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-background-200 flex items-center justify-between flex-shrink-0">
        <h3 className="text-xs font-semibold text-foreground-400 uppercase tracking-wider">Context</h3>
        <button
          onClick={onToggle}
          className="w-7 h-7 rounded-lg hover:bg-background-200/40 flex items-center justify-center transition-colors cursor-pointer"
        >
          <i className="ri-menu-unfold-line text-foreground-500 text-sm" />
        </button>
      </div>

      <div className="p-3 space-y-4">
        {/* Portfolio Snapshot */}
        <div className="glass-card p-4">
          <h4 className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <i className="ri-pie-chart-line text-sm" />
            Portfolio
          </h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-foreground-500">Total Value</span>
              <span className="text-sm font-bold text-foreground-50">{mockPortfolio.totalValue}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-foreground-500">Today's P&L</span>
              <span className="text-xs font-semibold text-accent-400">{mockPortfolio.dailyPnL} ({mockPortfolio.dailyPnLPercent})</span>
            </div>
            <div className="pt-2 space-y-1.5">
              {mockPortfolio.assets.map((asset) => (
                <div key={asset.name} className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${asset.color}`} />
                  <span className="text-[11px] text-foreground-500 flex-1">{asset.name}</span>
                  <span className="text-[11px] text-foreground-400">{asset.allocation}</span>
                  <span className="text-[11px] font-medium text-foreground-200 w-16 text-right">{asset.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Open Trades */}
        <div className="glass-card p-4">
          <h4 className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <i className="ri-exchange-line text-sm" />
            Open Trades
          </h4>
          <div className="space-y-3">
            {mockOpenTrades.map((trade) => (
              <div key={trade.pair} className="space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground-200">{trade.pair}</span>
                    <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-md ${
                      trade.side === 'LONG'
                        ? 'bg-accent-500/15 text-accent-400'
                        : 'bg-danger-500/15 text-danger-400'
                    }`}>
                      {trade.side}
                    </span>
                  </div>
                  <span className={`text-xs font-semibold ${trade.positive ? 'text-accent-400' : 'text-danger-400'}`}>
                    {trade.pnl}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-foreground-500">Entry: {trade.entry}</span>
                  <span className="text-[11px] text-foreground-400">{trade.pnlPct}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Suggestions */}
        <div className="glass-card p-4">
          <h4 className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <i className="ri-brain-line text-sm" />
            AI Suggestions
          </h4>
          <div className="space-y-3">
            {mockSuggestions.map((s, i) => (
              <button
                key={i}
                className="w-full text-left flex items-start gap-2 p-2 rounded-lg hover:bg-background-200/40 transition-colors cursor-pointer group"
              >
                <i className={`${s.icon} text-foreground-500 text-sm mt-0.5 group-hover:text-primary-400 transition-colors`} />
                <span className="text-[11px] text-foreground-400 group-hover:text-foreground-200 transition-colors leading-relaxed">
                  {s.text}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}