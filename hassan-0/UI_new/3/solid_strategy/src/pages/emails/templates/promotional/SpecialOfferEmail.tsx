import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function SpecialOfferEmail() {
  return (
    <EmailWrapper
      title="50% Off Pro Plan"
      subtitle="48-hour flash sale — upgrade now and save"
      preview="Limited Time: 50% Off Pro Plan — 48 Hours Only!"
    >
      <div className="space-y-6">
        {/* Timer Banner */}
        <div
          className="rounded-xl p-4 text-center"
          style={{ background: 'oklch(var(--secondary-500) / 0.1)', border: '1px solid oklch(var(--secondary-500) / 0.2)' }}
        >
          <div className="flex items-center justify-center gap-2 mb-2">
            <i className="ri-timer-flash-line text-lg" style={{ color: 'oklch(var(--secondary-400))' }} />
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--secondary-400))' }}>Offer Expires In</span>
          </div>
          <div className="flex items-center justify-center gap-3">
            {[
              { num: '44', label: 'Hours' },
              { num: '32', label: 'Minutes' },
              { num: '18', label: 'Seconds' },
            ].map((unit, i) => (
              <div key={i} className="text-center">
                <div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.5)' }}>
                  <span className="text-xl font-black" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>{unit.num}</span>
                </div>
                <span className="text-[9px] font-semibold mt-1 block" style={{ color: 'oklch(var(--foreground-500))' }}>{unit.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pricing Comparison */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="rounded-xl p-4 text-center relative"
            style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
          >
            <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>Regular Price</p>
            <p className="text-xl font-bold mb-1 line-through" style={{ color: 'oklch(var(--foreground-400))' }}>$99/mo</p>
            <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Billed monthly</p>
          </div>
          <div
            className="rounded-xl p-4 text-center relative overflow-hidden"
            style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '2px solid oklch(var(--accent-500) / 0.3)' }}
          >
            <div className="absolute top-0 right-0 px-2 py-1 rounded-bl-xl text-[9px] font-bold text-white" style={{ background: 'oklch(var(--accent-500))' }}>SAVE 50%</div>
            <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'oklch(var(--accent-400))' }}>Flash Sale</p>
            <p className="text-2xl font-black" style={{ color: 'oklch(var(--accent-400))', fontFamily: 'var(--font-heading)' }}>$49/mo</p>
            <p className="text-[10px]" style={{ color: 'oklch(var(--accent-400))' }}>Locked in forever</p>
          </div>
        </div>

        {/* What's included */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Pro Plan Includes</h3>
          <div className="space-y-2">
            {[
              'Unlimited active trading bots',
              'All 6 exchanges supported',
              'Real-time market data (no delay)',
              'AI Strategy Builder with unlimited backtests',
              'Priority execution speed',
              'Advanced analytics & reporting',
              'Email & chat support',
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <i className="ri-checkbox-circle-fill text-xs" style={{ color: 'oklch(var(--accent-400))' }} />
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-400))' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <a
            href="/app/subscription"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--accent-500))' }}
          >
            Claim 50% Discount
            <i className="ri-arrow-right-line" />
          </a>
          <p className="text-[10px] mt-2" style={{ color: 'oklch(var(--foreground-600))' }}>
            Use code: <span className="font-mono font-bold" style={{ color: 'oklch(var(--accent-400))' }}>FLASH50</span> at checkout
          </p>
        </div>
      </div>
    </EmailWrapper>
  );
}