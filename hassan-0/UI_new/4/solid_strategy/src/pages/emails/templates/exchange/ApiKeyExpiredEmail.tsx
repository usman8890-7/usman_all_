import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function ApiKeyExpiredEmail() {
  return (
    <EmailWrapper
      title="API Key Has Expired"
      subtitle="Immediate action required to restore trading"
      preview="Action Required: Binance API Key Has Expired"
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-4 flex items-start gap-3"
          style={{ background: 'oklch(var(--danger-500) / 0.08)', border: '1px solid oklch(var(--danger-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--danger-500) / 0.12)' }}>
            <i className="ri-error-warning-line text-lg" style={{ color: 'oklch(var(--danger-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--danger-400))' }}>Binance API Connection Lost</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Your API key has either expired, been revoked, or has insufficient permissions</p>
          </div>
        </div>

        {/* Impact */}
        <div
          className="rounded-xl p-4 space-y-2"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Impact on Your Account</h3>
          {[
            { icon: 'ri-close-circle-line', text: 'Trading bots have been paused', color: 'oklch(var(--danger-400))' },
            { icon: 'ri-close-circle-line', text: 'Live order execution is disabled', color: 'oklch(var(--danger-400))' },
            { icon: 'ri-close-circle-line', text: 'Portfolio sync has stopped', color: 'oklch(var(--danger-400))' },
            { icon: 'ri-close-circle-line', text: 'Market data feeds interrupted', color: 'oklch(var(--danger-400))' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
              <span className="text-xs" style={{ color: 'oklch(var(--foreground-400))' }}>{item.text}</span>
            </div>
          ))}
        </div>

        {/* Possible Causes */}
        <div>
          <h3 className="text-xs font-bold mb-2" style={{ color: 'oklch(var(--foreground-200))' }}>Possible Causes</h3>
          <div className="space-y-1.5">
            {[
              'API key has expired (most exchanges expire keys after 90 days)',
              'API key was deleted or revoked from the exchange',
              'API key permissions were changed (e.g. trading permission removed)',
              'IP whitelist settings were updated on the exchange',
            ].map((cause, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-[10px] mt-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>•</span>
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{cause}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Action */}
        <div className="text-center p-4 rounded-xl" style={{ background: 'oklch(var(--primary-500) / 0.08)', border: '1px solid oklch(var(--primary-500) / 0.15)' }}>
          <p className="text-xs font-semibold mb-3" style={{ color: 'oklch(var(--foreground-200))' }}>
            Generate a new API key on your exchange and re-link it below
          </p>
          <a
            href="/app/exchange/api-keys"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-key-2-line" />
            Re-link API Key
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}