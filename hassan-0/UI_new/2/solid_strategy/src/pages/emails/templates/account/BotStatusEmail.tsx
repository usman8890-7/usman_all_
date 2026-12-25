import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function BotStatusEmail() {
  const bot = {
    name: 'BTC Grid Bot',
    status: 'stopped',
    stoppedAt: 'July 31, 2026 at 18:45 UTC',
    reason: 'Maximum daily loss limit reached (-5% configured)',
    runtime: '3 days 14 hours',
    totalPnl: '-$842.50',
    totalPnlPct: '-3.2%',
    trades: 28,
    exchange: 'Binance',
    pair: 'BTC/USDT',
  };

  return (
    <EmailWrapper
      title="Bot Has Stopped"
      subtitle={`${bot.name} requires your attention`}
      preview={`Bot Status: ${bot.name} Has Stopped — Review Required`}
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-4 flex items-start gap-3"
          style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--danger-500) / 0.12)' }}>
            <i className="ri-stop-circle-line text-lg" style={{ color: 'oklch(var(--danger-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--danger-400))' }}>{bot.name} Stopped</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{bot.reason}</p>
          </div>
        </div>

        <div
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Bot Summary</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Status', value: 'Stopped', color: 'oklch(var(--danger-400))' },
              { label: 'Pair', value: bot.pair },
              { label: 'Exchange', value: bot.exchange },
              { label: 'Runtime', value: bot.runtime },
              { label: 'Total Trades', value: String(bot.trades) },
              { label: 'Total P&L', value: bot.totalPnl, color: 'oklch(var(--danger-400))' },
            ].map((item) => (
              <div key={item.label}>
                <span className="text-[10px] block mb-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs font-semibold" style={{ color: item.color || 'oklch(var(--foreground-200))' }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Next Steps */}
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: 'oklch(var(--foreground-100))' }}>What You Can Do</h3>
          <div className="space-y-1.5">
            {[
              'Review and adjust the daily loss limit in bot settings',
              'Check market conditions for BTC/USDT',
              'Consider paper trading the strategy first',
              'Restart the bot with revised parameters',
            ].map((tip, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-[10px] mt-0.5" style={{ color: 'oklch(var(--primary-400))' }}>•</span>
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{tip}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/trading/bots"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Manage Bot
            <i className="ri-settings-3-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}