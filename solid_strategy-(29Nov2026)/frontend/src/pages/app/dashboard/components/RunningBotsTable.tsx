import { useNavigate } from 'react-router-dom';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';

export default function RunningBotsTable() {
  const navigate = useNavigate();
  const { mode } = useTradingMode();
  const { bots } = useTradingEngine(mode);

  const activeCount = bots.filter((b) => b.status === 'running').length;

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-background-200/60 shadow-sm flex flex-col justify-between h-full min-h-[300px]">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-foreground-100 tracking-tight">Top Performing Bots</h3>
          <span className="text-[11px] font-semibold text-accent-400 bg-accent-500/10 px-2 py-0.5 rounded-md">
            {activeCount} Active
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_auto] gap-4 pb-1.5 border-b border-background-200/50 text-[10px] font-bold text-foreground-500 uppercase tracking-wider px-2">
          <span>Bot Name</span>
          <span className="text-right">Profit</span>
          <span className="text-right w-16">Win Rate</span>
        </div>

        {bots.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl bg-background-200/20 border border-background-300/20 my-2">
            <i className="ri-robot-2-line text-2xl text-foreground-500 mb-1.5 block" />
            <p className="text-xs font-semibold text-foreground-300">No Bots Deployed Yet</p>
            <p className="text-[11px] text-foreground-500 mt-0.5">
              Deploy a strategy bot to automate execution on your connected exchange.
            </p>
            <button
              onClick={() => navigate('/app/trading/bots')}
              className="mt-3 px-3.5 py-1.5 rounded-lg bg-primary-500/15 text-primary-400 hover:bg-primary-500/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              Deploy Bot
            </button>
          </div>
        ) : (
          <div className="divide-y divide-background-200/30">
            {bots.slice(0, 5).map((bot) => {
              const isProfit = (bot.profitUsd || 0) >= 0;
              return (
                <div
                  key={bot.id}
                  onClick={() => navigate('/app/trading/bots')}
                  className="grid grid-cols-[1fr_auto_auto] gap-4 items-center py-2 px-2 rounded-xl hover:bg-background-200/40 transition-colors duration-150 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          bot.status === 'running'
                            ? 'bg-accent-400'
                            : bot.status === 'paused'
                              ? 'bg-secondary-400'
                              : 'bg-foreground-500'
                        }`}
                      />
                      <p className="text-xs font-bold text-foreground-100 tracking-tight">{bot.name}</p>
                    </div>
                    <p className="text-[10px] text-foreground-500 font-medium">
                      {bot.strategy} ({bot.pair})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-xs font-bold tabular-nums ${isProfit ? 'text-accent-400' : 'text-danger-400'}`}>
                      {isProfit ? '+' : '-'}${Math.abs(bot.profitUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="text-right w-16">
                    <span className="text-xs font-bold text-foreground-100 tabular-nums">{bot.winRate || 0}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-background-200/40 mt-2 text-center">
        <button
          onClick={() => navigate('/app/trading/bots')}
          className="text-xs font-bold text-foreground-300 hover:text-foreground-100 transition-colors cursor-pointer py-1 px-4 rounded-lg hover:bg-background-200/50 inline-flex items-center gap-1.5"
        >
          Manage All Bots <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>
    </div>
  );
}
