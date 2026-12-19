import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function ReferralEmail() {
  const referral = {
    code: 'TRADER42',
    commission: '30%',
    totalEarned: '$1,842.00',
    referrals: 12,
  };

  return (
    <EmailWrapper
      title="Invite Friends, Earn Crypto"
      subtitle="Share Solid Strategy and earn 30% lifetime commission"
      preview="Invite Friends & Earn 30% Commission on Solid Strategy"
    >
      <div className="space-y-6">
        {/* Earnings Banner */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--secondary-500) / 0.08)', border: '1px solid oklch(var(--secondary-500) / 0.15)' }}
        >
          <i className="ri-gift-2-line text-3xl mb-2 block" style={{ color: 'oklch(var(--secondary-400))' }} />
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>You've Earned</p>
          <p className="text-3xl font-black" style={{ color: 'oklch(var(--secondary-400))', fontFamily: 'var(--font-heading)' }}>{referral.totalEarned}</p>
          <p className="text-xs mt-1" style={{ color: 'oklch(var(--foreground-500))' }}>from {referral.referrals} referrals</p>
        </div>

        {/* Your Referral Code */}
        <div
          className="rounded-xl p-4 text-center"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <p className="text-xs font-semibold mb-2" style={{ color: 'oklch(var(--foreground-300))' }}>Your Referral Code</p>
          <div className="inline-flex items-center gap-2 px-5 py-3 rounded-xl" style={{ background: 'oklch(var(--background-200) / 0.5)' }}>
            <span className="text-xl font-black tracking-widest" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>{referral.code}</span>
          </div>
          <p className="text-[10px] mt-2" style={{ color: 'oklch(var(--foreground-600))' }}>
            Share this code or your unique referral link below
          </p>
        </div>

        {/* How it Works */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>How It Works</h3>
          <div className="space-y-2">
            {[
              { step: '1', title: 'Share Your Link', desc: 'Send your referral link to friends and fellow traders' },
              { step: '2', title: 'They Sign Up', desc: 'When they create an account with your code, they get 14 days free' },
              { step: '3', title: 'You Earn 30%', desc: 'Earn 30% commission on every payment they make — forever' },
            ].map((s) => (
              <div
                key={s.step}
                className="flex items-start gap-3 p-3 rounded-xl"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold" style={{ background: 'oklch(var(--secondary-500) / 0.15)', color: 'oklch(var(--secondary-400))' }}>
                  {s.step}
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{s.title}</p>
                  <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Commission Tiers */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { refs: '1-10', rate: '20%', icon: 'ri-medal-line' },
            { refs: '11-50', rate: '30%', icon: 'ri-vip-crown-line', active: true },
            { refs: '51+', rate: '40%', icon: 'ri-vip-diamond-line' },
          ].map((tier) => (
            <div
              key={tier.refs}
              className="p-3 rounded-xl text-center"
              style={{
                background: tier.active ? 'oklch(var(--secondary-500) / 0.1)' : 'oklch(var(--background-50))',
                border: `1px solid ${tier.active ? 'oklch(var(--secondary-500) / 0.2)' : 'oklch(var(--background-200) / 0.3)'}`,
              }}
            >
              <i className={`${tier.icon} text-lg mb-1 block`} style={{ color: tier.active ? 'oklch(var(--secondary-400))' : 'oklch(var(--foreground-400))' }} />
              <p className="text-lg font-black" style={{ color: tier.active ? 'oklch(var(--secondary-400))' : 'oklch(var(--foreground-300))' }}>{tier.rate}</p>
              <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{tier.refs} refs</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <a
            href="/app/community/referral"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl text-sm font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            View Referral Dashboard
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}