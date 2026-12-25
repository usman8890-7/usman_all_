import { recentTradesData } from './dashboardData';

export default function RecentTradesTable() {
  return (
    <div className="bg-background-100 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-foreground-200">Recent Trades</h3>
          <span className="text-[10px] text-foreground-500">Last 8 executions across all bots</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-foreground-500">Filter:</span>
          <span className="text-[10px] font-medium text-foreground-300 bg-background-200/30 px-2.5 py-0.5 rounded-lg">
            All Bots <i className="ri-arrow-down-s-line text-foreground-500 text-xs ml-0.5" />
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px]">
          <thead>
            <tr>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Pair</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Type</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Amount</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Price</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Value</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">PnL</th>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Bot</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Time</th>
            </tr>
          </thead>
          <tbody>
            {recentTradesData.map((trade) => {
              const isBuy = trade.type === 'buy';
              const isProfit = trade.pnl.startsWith('+');
              return (
                <tr key={trade.id} className="hover:bg-background-200/40 transition-colors duration-150 cursor-default">
                  <td className="py-2.5 px-3">
                    <span className="text-xs font-semibold text-foreground-200">{trade.pair}</span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md ${isBuy ? 'bg-accent-500/14 text-accent-400' : 'bg-danger-500/14 text-danger-400'}`}>
                      {trade.side}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-300 tabular-nums">{trade.amount}</span></td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-400 tabular-nums">{trade.price}</span></td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs font-medium text-foreground-200 tabular-nums">{trade.value}</span></td>
                  <td className="py-2.5 px-3 text-right">
                    <span className={`text-xs font-bold tabular-nums ${isProfit ? 'text-accent-400' : 'text-danger-400'}`}>{trade.pnl}</span>
                    <span className={`text-[10px] font-medium ml-1 tabular-nums ${isProfit ? 'text-accent-400/70' : 'text-danger-400/70'}`}>{trade.pnlPct}</span>
                  </td>
                  <td className="py-2.5 px-3"><span className="text-xs text-foreground-400">{trade.bot}</span></td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-500 tabular-nums">{trade.time}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}