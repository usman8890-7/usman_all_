import { useLiveTradeStore, type LiveDeployment } from '@/hooks/useLiveTradeStore';

const statusColors: Record<string, string> = {
  running: 'bg-[#00E676]/15 text-[#00E676]',
  paused: 'bg-[#FFC107]/15 text-[#FFC107]',
  stopped: 'bg-background-300 text-foreground-500',
};

const statusDot: Record<string, string> = {
  running: 'bg-[#00E676]',
  paused: 'bg-[#FFC107]',
  stopped: 'bg-foreground-600',
};

export default function LiveTradeHistory() {
  const { deployments } = useLiveTradeStore();

  const runningCount = deployments.filter((d) => d.status === 'running').length;
  const totalLivePnl = deployments.reduce((sum, d) => sum + d.livePnl, 0);

  return (
    <div className="h-full flex flex-col animate-fade-in">
      {/* Sub-header */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-background-200/40">
        <div>
          <h2 className="text-sm font-bold text-foreground-100">Live Trade History</h2>
          <p className="text-xs text-foreground-500 mt-0.5">
            {deployments.length} bot{deployments.length !== 1 ? 's' : ''} deployed · {runningCount} running · Total P&L{' '}
            <span className={totalLivePnl >= 0 ? 'text-[#00E676] font-semibold' : 'text-[#FF4D6D] font-semibold'}>
              {totalLivePnl >= 0 ? '+' : ''}${totalLivePnl.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-foreground-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#FFC107]" />
            Paper Deploy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#00E676]" />
            Direct Deploy
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {deployments.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center max-w-sm">
              <div className="w-20 h-20 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-5">
                <i className="ri-rocket-2-line text-3xl text-foreground-500" />
              </div>
              <h3 className="text-base font-bold text-foreground-200 mb-2">No Live Deployments Yet</h3>
              <p className="text-sm text-foreground-500 leading-relaxed mb-5">
                When you deploy a strategy from Paper Trading to a live exchange, it will appear here. Track your bot performance and compare paper vs live results.
              </p>
              <div className="space-y-3 text-left">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background-200/30 border border-background-300/30">
                  <div className="w-8 h-8 rounded-lg bg-[#FFC107]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-test-tube-line text-[#FFC107] text-sm" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground-200">1. Run Paper Trading</p>
                    <p className="text-[11px] text-foreground-500 mt-0.5">Simulate your strategy with virtual funds to validate performance</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background-200/30 border border-background-300/30">
                  <div className="w-8 h-8 rounded-lg bg-[#00E676]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-rocket-line text-[#00E676] text-sm" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground-200">2. Deploy to Live</p>
                    <p className="text-[11px] text-foreground-500 mt-0.5">Once results are solid, one-click deploy to a real exchange with real capital</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background-200/30 border border-background-300/30">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="ri-history-line text-primary-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground-200">3. Track Here</p>
                    <p className="text-[11px] text-foreground-500 mt-0.5">All deployments appear in this history with live performance tracking</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total Deployed', value: String(deployments.length), icon: 'ri-rocket-line', color: 'text-foreground-100' },
                { label: 'Running', value: `${runningCount}`, icon: 'ri-play-circle-line', color: 'text-[#00E676]' },
                { label: 'Total Live P&L', value: `${totalLivePnl >= 0 ? '+' : ''}$${totalLivePnl.toFixed(0)}`, icon: 'ri-funds-line', color: totalLivePnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]' },
                { label: 'Avg Win Rate', value: deployments.length > 0 ? `${Math.round(deployments.reduce((sum, d) => sum + d.winRate, 0) / deployments.length)}%` : '—', icon: 'ri-trophy-line', color: 'text-foreground-100' },
              ].map((s) => (
                <div key={s.label} className="glass-card p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <i className={`${s.icon} text-sm text-foreground-500`} />
                    <span className="text-[10px] text-foreground-500">{s.label}</span>
                  </div>
                  <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Deployments Table */}
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-foreground-500 bg-background-200/30">
                      <th className="py-3 px-4 font-medium">Bot</th>
                      <th className="py-3 px-4 font-medium">Exchange</th>
                      <th className="py-3 px-4 font-medium">Pair</th>
                      <th className="py-3 px-4 font-medium">Capital</th>
                      <th className="py-3 px-4 font-medium">Deployed</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Live P&amp;L</th>
                      <th className="py-3 px-4 font-medium text-center">Trades</th>
                      <th className="py-3 px-4 font-medium text-center">Win Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deployments.map((d) => (
                      <tr key={d.id} className="border-b border-background-300/30 hover:bg-background-200/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${d.deployedFrom === 'paper' ? 'bg-[#FFC107]/10' : 'bg-[#00E676]/10'}`}>
                              <i className={`text-sm ${d.deployedFrom === 'paper' ? 'ri-test-tube-line text-[#FFC107]' : 'ri-rocket-2-line text-[#00E676]'}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground-100 truncate">{d.botName}</p>
                              <p className="text-[10px] text-foreground-500 truncate">{d.strategyName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-foreground-300">{d.exchange}</td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-foreground-300">{d.pair}</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-foreground-300">${d.capital}</td>
                        <td className="py-3 px-4 text-foreground-500">
                          {new Date(d.deployedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold ${statusColors[d.status]}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusDot[d.status]} ${d.status === 'running' ? 'animate-pulse-soft' : ''}`} />
                            {d.status.charAt(0).toUpperCase() + d.status.slice(1)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className={`font-bold font-mono ${d.livePnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {d.livePnl >= 0 ? '+' : ''}${Math.abs(d.livePnl).toFixed(2)}
                          </span>
                          <span className={`ml-1.5 text-[10px] ${d.livePnlPct >= 0 ? 'text-[#00E676]/70' : 'text-[#FF4D6D]/70'}`}>
                            ({d.livePnlPct >= 0 ? '+' : ''}{d.livePnlPct.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center text-foreground-300">{d.trades}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`font-semibold ${d.winRate >= 50 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {d.winRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      {deployments.length > 0 && (
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-t border-background-200/40">
          <span className="text-[11px] text-foreground-500">
            <kbd className="px-1.5 py-0.5 rounded-md bg-background-200/60 font-mono text-[10px]">Ctrl+D</kbd> Quick Deploy
          </span>
          <span className="text-[11px] text-foreground-500">
            Data refreshes every 30s · Switch back to Strategy Builder to create new strategies
          </span>
        </div>
      )}
    </div>
  );
}