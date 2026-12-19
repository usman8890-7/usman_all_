import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function UpgradeReminderEmail() {
  const usage = {
    botLimit: 1,
    botsUsed: 1,
    botLimitPct: 100,
    backtestLimit: 5,
    backtestsUsed: 4,
    backtestPct: 80,
    dataDelay: '15 min',
  };

  return (
    <EmailWrapper
      title="You're Almost at Your Limit"
      subtitle="Upgrade to Pro to unlock unlimited trading"
      preview="You're Almost at Your Limit — Upgrade to Pro"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          Hi there! You're getting great value from Solid Strategy — here's a quick look at your current usage.
        </p>

        {/* Usage Meters */}
        <div className="space-y-4">
          <div
            className="rounded-xl p-4"
            style={{ background: 'oklch(var(--secondary-500) / 0.06)', border: '1px solid oklch(var(--secondary-500) / 0.12)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>Active Bots</span>
              <span className="text-xs font-bold" style={{ color: 'oklch(var(--secondary-400))' }}>{usage.botsUsed}/{usage.botLimit}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'oklch(var(--background-200))' }}>
              <div className="h-full rounded-full" style={{ background: 'oklch(var(--secondary-500))', width: `${usage.botLimitPct}%` }} />
            </div>
            <p className="text-[10px] mt-1.5" style={{ color: 'oklch(var(--secondary-400))' }}>Limit reached — cannot create more bots</p>
          </div>

          <div
            className="rounded-xl p-4"
            style={{ background: 'oklch(var(--primary-500) / 0.06)', border: '1px solid oklch(var(--primary-500) / 0.12)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>Backtests This Month</span>
              <span className="text-xs font-bold" style={{ color: 'oklch(var(--primary-400))' }}>{usage.backtestsUsed}/{usage.backtestLimit}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'oklch(var(--background-200))' }}>
              <div className="h-full rounded-full" style={{ background: 'oklch(var(--primary-500))', width: `${usage.backtestPct}%` }} />
            </div>
            <p className="text-[10px] mt-1.5" style={{ color: 'oklch(var(--primary-400))' }}>{usage.backtestLimit - usage.backtestsUsed} backtest remaining</p>
          </div>
        </div>

        {/* What you're missing */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Upgrade to Unlock</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Unlimited Bots', icon: 'ri-robot-2-line' },
              { label: 'Real-Time Data', icon: 'ri-flashlight-line' },
              { label: 'Unlimited Backtests', icon: 'ri-history-line' },
              { label: 'All 6 Exchanges', icon: 'ri-exchange-line' },
              { label: 'AI Strategy Builder', icon: 'ri-brain-line' },
              { label: 'Priority Support', icon: 'ri-customer-service-line' },
            ].map((feat) => (
              <div
                key={feat.label}
                className="flex items-center gap-2 p-2.5 rounded-lg"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <i className={`${feat.icon} text-xs`} style={{ color: 'oklch(var(--accent-400))' }} />
                <span className="text-xs font-medium" style={{ color: 'oklch(var(--foreground-300))' }}>{feat.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center p-4 rounded-xl" style={{ background: 'oklch(var(--primary-500) / 0.08)', border: '1px solid oklch(var(--primary-500) / 0.15)' }}>
          <p className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Pro Plan — $99/mo</p>
          <a
            href="/app/subscription"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Upgrade Now
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}