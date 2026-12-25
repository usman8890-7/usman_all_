import { strategyData } from './dashboardData';

const statusDots: Record<string, string> = { active: 'bg-accent-400', paused: 'bg-secondary-400', stopped: 'bg-danger-400' };
const statusTexts: Record<string, string> = { active: 'text-accent-400', paused: 'text-secondary-400', stopped: 'text-danger-400' };
const statusBgs: Record<string, string> = { active: 'bg-accent-500/12', paused: 'bg-secondary-500/12', stopped: 'bg-danger-500/12' };

const riskBgs: Record<string, string> = { Low: 'bg-accent-500/10 text-accent-400', Medium: 'bg-secondary-500/10 text-secondary-400', High: 'bg-danger-500/10 text-danger-400' };

export default function RunningBotsTable() {
  const activeCount = strategyData.filter((s) => s.status === 'active').length;
  const inactiveCount = strategyData.length - activeCount;

  return (
    <div className="bg-background-100 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-foreground-200">Running Bots</h3>
          <span className="text-[10px] text-foreground-500">{activeCount} active, {inactiveCount} inactive</span>
        </div>
        <button className="text-[11px] font-medium text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1">
          View All <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px]">
          <thead>
            <tr>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Bot</th>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Strategy</th>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Pair</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Profit</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Win Rate</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Risk</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Runtime</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody>
            {strategyData.map((bot, idx) => {
              const isProfit = bot.profit >= 0;
              return (
                <tr
                  key={bot.id}
                  className="hover:bg-background-200/40 transition-colors duration-150 cursor-default rounded-lg"
                >
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-background-200/50 flex items-center justify-center flex-shrink-0">
                        <i className="ri-robot-2-line text-foreground-400 text-xs" />
                      </div>
                      <span className="text-xs font-semibold text-foreground-200">{bot.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-foreground-400">{bot.strategy}</td>
                  <td className="py-2.5 px-3">
                    <span className="text-xs font-medium text-foreground-300 bg-background-200/40 px-2.5 py-0.5 rounded-md">{bot.pair}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className={`text-xs font-bold tabular-nums ${isProfit ? 'text-accent-400' : 'text-danger-400'}`}>
                      {isProfit ? '+' : '-'}${Math.abs(bot.profit).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    <span className={`text-[10px] font-medium ml-1 tabular-nums ${isProfit ? 'text-accent-400/70' : 'text-danger-400/70'}`}>
                      ({isProfit ? '+' : ''}{bot.profitPct}%)
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className="text-xs font-bold text-foreground-200 tabular-nums">{bot.winRate}%</span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${riskBgs[bot.risk]}`}>{bot.risk}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className="text-xs text-foreground-400 tabular-nums">{bot.runtime}</span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${statusBgs[bot.status]} ${statusTexts[bot.status]}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDots[bot.status]}`} />
                      {bot.status.charAt(0).toUpperCase() + bot.status.slice(1)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}