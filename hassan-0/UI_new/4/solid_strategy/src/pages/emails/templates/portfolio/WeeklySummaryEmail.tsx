import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function WeeklySummaryEmail() {
  const summary = {
    week: 'July 28 — Aug 3, 2026',
    totalPnl: '+$4,821.50',
    pnlPct: '+3.84%',
    trades: 47,
    winRate: '68.1%',
    bestTrade: '+$1,842.00 (BTC/USDT)',
    worstTrade: '-$380.00 (SOL/USDT)',
    activeBots: 5,
    topBot: 'BTC Grid Bot (+2.8%)',
  };

  return (
    <EmailWrapper
      title="Weekly Portfolio Summary"
      subtitle={summary.week}
      preview={`Your Weekly Portfolio Report — ${summary.week}`}
    >
      <div className="space-y-6">
        {/* Hero P&L */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'oklch(var(--foreground-500))' }}>Weekly P&amp;L</p>
          <p className="text-4xl font-black mb-1" style={{ color: 'oklch(var(--accent-400))', fontFamily: 'var(--font-heading)' }}>
            {summary.pnlPct}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'oklch(var(--accent-400))' }}>{summary.totalPnl}</p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Total Trades', value: String(summary.trades), icon: 'ri-arrow-left-right-line' },
            { label: 'Win Rate', value: summary.winRate, icon: 'ri-trophy-line' },
            { label: 'Active Bots', value: String(summary.activeBots), icon: 'ri-robot-2-line' },
            { label: 'Best Trade', value: summary.bestTrade, icon: 'ri-arrow-up-circle-line' },
          ].map((m) => (
            <div key={m.label} className="p-3 rounded-xl" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
              <div className="flex items-center gap-1.5 mb-1.5">
                <i className={`${m.icon} text-xs`} style={{ color: 'oklch(var(--primary-400))' }} />
                <span className="text-[10px] font-medium" style={{ color: 'oklch(var(--foreground-500))' }}>{m.label}</span>
              </div>
              <p className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-100))' }}>{m.value}</p>
            </div>
          ))}
        </div>

        {/* Bot Performance */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Bot Performance</h3>
          <div className="space-y-2">
            {[
              { name: 'BTC Grid Bot', pnl: '+2.8%', trades: 18, trend: 'up' as const },
              { name: 'ETH Scalper', pnl: '+1.4%', trades: 12, trend: 'up' as const },
              { name: 'SOL Momentum', pnl: '-0.6%', trades: 8, trend: 'down' as const },
              { name: 'DOGE Sniper', pnl: '+4.2%', trades: 5, trend: 'up' as const },
              { name: 'AVAX Breakout', pnl: '+0.9%', trades: 4, trend: 'up' as const },
            ].map((bot) => (
              <div
                key={bot.name}
                className="flex items-center justify-between p-2.5 rounded-lg"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: bot.trend === 'up' ? 'oklch(var(--accent-500))' : 'oklch(var(--danger-500))' }} />
                  <span className="text-xs font-medium" style={{ color: 'oklch(var(--foreground-200))' }}>{bot.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{bot.trades} trades</span>
                  <span className="text-xs font-bold" style={{ color: bot.trend === 'up' ? 'oklch(var(--accent-400))' : 'oklch(var(--danger-400))' }}>{bot.pnl}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Worst Trade */}
        <div className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: 'oklch(var(--danger-500) / 0.04)', border: '1px solid oklch(var(--danger-500) / 0.08)' }}>
          <span className="text-[10px] font-medium" style={{ color: 'oklch(var(--foreground-500))' }}>Worst Trade</span>
          <span className="text-xs font-bold" style={{ color: 'oklch(var(--danger-400))' }}>{summary.worstTrade}</span>
        </div>

        <div className="text-center">
          <a
            href="/app/analytics/performance"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            View Full Report
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}