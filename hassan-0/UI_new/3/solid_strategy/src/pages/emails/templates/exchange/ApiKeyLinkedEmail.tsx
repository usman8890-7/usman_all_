import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function ApiKeyLinkedEmail() {
  const exchangeInfo = {
    exchange: 'Binance',
    permissions: 'Read, Trade, Withdraw (Disabled)',
    linkedAt: 'July 31, 2026 at 14:32 UTC',
    ipRestriction: 'Enabled (203.0.113.42)',
    keyLabel: 'Solid Strategy Bot',
  };

  return (
    <EmailWrapper
      title="API Key Successfully Linked"
      subtitle={`${exchangeInfo.exchange} is now connected to your account`}
      preview={`${exchangeInfo.exchange} API Key Successfully Connected to Solid Strategy`}
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-plug-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>Connection Successful</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Your API keys have been validated and saved securely</p>
          </div>
        </div>

        <div
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Connection Details</h3>
          {[
            { label: 'Exchange', value: exchangeInfo.exchange, icon: 'ri-exchange-line' },
            { label: 'Permissions', value: exchangeInfo.permissions, icon: 'ri-shield-keyhole-line' },
            { label: 'Key Label', value: exchangeInfo.keyLabel, icon: 'ri-price-tag-3-line' },
            { label: 'IP Restriction', value: exchangeInfo.ipRestriction, icon: 'ri-global-line' },
            { label: 'Linked At', value: exchangeInfo.linkedAt, icon: 'ri-time-line' },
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

        {/* Available Features */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>
            Now Available for {exchangeInfo.exchange}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Live Trading', icon: 'ri-flashlight-line' },
              { label: 'Portfolio Sync', icon: 'ri-refresh-line' },
              { label: 'Order Execution', icon: 'ri-send-plane-line' },
              { label: 'Market Data', icon: 'ri-bar-chart-line' },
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

        {/* Security Tip */}
        <div
          className="rounded-xl p-3"
          style={{ background: 'oklch(var(--primary-500) / 0.06)', border: '1px solid oklch(var(--primary-500) / 0.12)' }}
        >
          <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
            <i className="ri-lightbulb-line mr-1.5" style={{ color: 'oklch(var(--primary-400))' }} />
            Your API keys are encrypted and stored securely. We recommend enabling IP whitelisting on your exchange for additional security.
          </p>
        </div>
      </div>
    </EmailWrapper>
  );
}