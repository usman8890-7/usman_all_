import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function SubscriptionConfirmationEmail() {
  const subscription = {
    plan: 'Pro Plan',
    price: '$49.00',
    billing: 'Monthly',
    nextBilling: 'August 31, 2026',
    invoiceId: 'INV-20260731-0042',
    paymentMethod: 'Visa ending in 4242',
  };

  return (
    <EmailWrapper
      title="Subscription Activated!"
      subtitle={`Your ${subscription.plan} is now active`}
      preview={`Your Solid Strategy ${subscription.plan} is Active!`}
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-check-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>Payment Successful</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Your subscription has been activated</p>
          </div>
        </div>

        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>{subscription.plan}</p>
          <p className="text-3xl font-black mb-1" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>{subscription.price}</p>
          <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>per month • Next billing: {subscription.nextBilling}</p>
        </div>

        <div
          className="rounded-xl p-4 space-y-2.5"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'oklch(var(--foreground-300))' }}>Order Summary</h3>
          {[
            { label: 'Plan', value: subscription.plan },
            { label: 'Billing Cycle', value: subscription.billing },
            { label: 'Amount', value: subscription.price },
            { label: 'Payment Method', value: subscription.paymentMethod },
            { label: 'Invoice #', value: subscription.invoiceId },
            { label: 'Next Billing', value: subscription.nextBilling },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.2)' }}>
              <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
              <span className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
            </div>
          ))}
        </div>

        {/* Now Available */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Now Unlocked</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              'Unlimited Bots', 'Real-Time Data', 'All Exchanges', 'AI Builder',
              'Unlimited Backtests', 'Copy Trading', 'Priority Support', 'API Access',
            ].map((feat) => (
              <div key={feat} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
                <i className="ri-checkbox-circle-fill text-xs" style={{ color: 'oklch(var(--accent-400))' }} />
                <span className="text-xs font-medium" style={{ color: 'oklch(var(--foreground-300))' }}>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/settings/billing"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Manage Subscription
            <i className="ri-settings-3-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}