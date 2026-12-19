import { Link } from 'react-router-dom';
import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function AccountCreatedEmail() {
  return (
    <EmailWrapper
      title="Account Successfully Created!"
      subtitle="Your Solid Strategy account is ready to go"
      preview="Your Solid Strategy Account is Ready!"
    >
      <div className="space-y-6">
        {/* Success Banner */}
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-check-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>Verification Complete!</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Your email has been verified successfully.</p>
          </div>
        </div>

        {/* Account Summary */}
        <div
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Account Summary</h3>

          {[
            { label: 'Account Type', value: 'Free Trial — 14 days', icon: 'ri-vip-crown-line' },
            { label: 'Email', value: 'trader@example.com', icon: 'ri-mail-line' },
            { label: 'Member Since', value: 'July 31, 2026', icon: 'ri-calendar-line' },
            { label: 'Trading Mode', value: 'Paper Trading (Demo)', icon: 'ri-funds-line' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 py-1.5" style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.2)' }}>
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--background-200) / 0.4)' }}>
                <i className={`${item.icon} text-[10px]`} style={{ color: 'oklch(var(--foreground-400))' }} />
              </div>
              <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs font-semibold text-right" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
              </div>
            </div>
          ))}
        </div>

        {/* What's Included */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>
            What's Included in Your Free Trial
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'AI Strategy Builder', icon: 'ri-robot-2-line' },
              { label: 'Paper Trading', icon: 'ri-file-copy-line' },
              { label: 'Backtesting Engine', icon: 'ri-history-line' },
              { label: 'Market Data (Delayed)', icon: 'ri-bar-chart-line' },
              { label: '1 Active Bot', icon: 'ri-settings-3-line' },
              { label: 'Community Access', icon: 'ri-team-line' },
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

        {/* CTA */}
        <div className="text-center">
          <Link
            to="/app/dashboard"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white transition-all duration-200"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Start Trading Now
            <i className="ri-arrow-right-line" />
          </Link>
        </div>
      </div>
    </EmailWrapper>
  );
}