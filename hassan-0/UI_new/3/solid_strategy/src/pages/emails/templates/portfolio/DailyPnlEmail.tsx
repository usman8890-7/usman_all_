import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function DailyPnlEmail() {
  const pnl = {
    date: 'July 31, 2026',
    totalPnl: '+$1,248.50',
    pnlPct: '+0.98%',
    winningBots: 3,
    totalBots: 5,
    bestBot: { name: 'DOGE Sniper', pnl: '+$842.00', pnlPct: '+4.2%' },
    worstBot: { name: 'SOL Momentum', pnl: '-$124.00', pnlPct: '-0.6%' },
  };

  return (
    <EmailWrapper
      title="Daily P&L Summary"
      subtitle={pnl.date}
      preview={`Daily P&L: ${pnl.totalPnl} — ${pnl.winningBots} Winning Bots Today`}
    >
      <div className="space-y-6">
        {/* Hero P&L */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>Today&apos;s P&amp;L</p>
          <p className="text-4xl font-black mb-1" style={{ color: 'oklch(var(--accent-400))', fontFamily: 'var(--font-heading)' }}>
            {pnl.pnlPct}
          </p>
          <p className="text-lg font-semibold" style={{ color: 'oklch(var(--accent-400))' }}>{pnl.totalPnl}</p>
          <div className="flex items-center justify-center gap-2 mt-3">
            <span className="flex items-center gap-1 text-xs" style={{ color: 'oklch(var(--accent-400))' }}>
              <i className="ri-trophy-line" /> {pnl.winningBots}
            </span>
            <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>of {pnl.totalBots} bots profitable</span>
          </div>
        </div>

        {/* Bot Cards */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Bot Performance Today</h3>
          <div className="space-y-2">
            {[
              { name: 'DOGE Sniper', pnl: '+$842.00', pnlPct: '+4.2%', trades: 5, trend: 'up' as const },
              { name: 'BTC Grid Bot', pnl: '+$320.50', pnlPct: '+1.4%', trades: 8, trend: 'up' as const },
              { name: 'ETH Scalper', pnl: '+$210.00', pnlPct: '+0.8%', trades: 12, trend: 'up' as const },
              { name: 'AVAX Breakout', pnl: '-$0.00', pnlPct: '0.0%', trades: 0, trend: 'flat' as const },
              { name: 'SOL Momentum', pnl: '-$124.00', pnlPct: '-0.6%', trades: 3, trend: 'down' as const },
            ].map((bot) => {
              const color = bot.trend === 'up' ? 'oklch(var(--accent-400))' : bot.trend === 'down' ? 'oklch(var(--danger-400))' : 'oklch(var(--foreground-500))';
              return (
                <div
                  key={bot.name}
                  className="flex items-center justify-between p-3 rounded-xl"
                  style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: bot.trend === 'up' ? 'oklch(var(--accent-500))' : bot.trend === 'down' ? 'oklch(var(--danger-500))' : 'oklch(var(--foreground-400))' }}
                    />
                    <span className="text-xs font-medium" style={{ color: 'oklch(var(--foreground-200))' }}>{bot.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{bot.trades} trades</span>
                    <span className="text-xs font-bold" style={{ color }}>{bot.pnl}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Dashboard', icon: 'ri-dashboard-line' },
            { label: 'Positions', icon: 'ri-bar-chart-line' },
            { label: 'Settings', icon: 'ri-settings-3-line' },
          ].map((link) => (
            <a
              key={link.label}
              href="#"
              className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl text-xs font-medium cursor-pointer"
              style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)', color: 'oklch(var(--foreground-400))' }}
            >
              <i className={`${link.icon} text-xs`} style={{ color: 'oklch(var(--primary-400))' }} />
              {link.label}
            </a>
          ))}
        </div>

        <p className="text-[10px] text-center" style={{ color: 'oklch(var(--foreground-600))' }}>
          Auto-generated daily report. Adjust notification frequency in Settings → Notifications.
        </p>
      </div>
    </EmailWrapper>
  );
}