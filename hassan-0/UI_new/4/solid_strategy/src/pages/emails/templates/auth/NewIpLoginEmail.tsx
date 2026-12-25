import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function NewIpLoginEmail() {
  const loginInfo = {
    ip: '203.0.113.42',
    location: 'Karachi, Pakistan',
    device: 'Chrome on Windows 11',
    time: 'July 31, 2026 at 14:32 UTC',
    isp: 'Pakistan Telecommunication Company Ltd',
  };

  return (
    <EmailWrapper
      title="New Login Detected"
      subtitle="A new sign-in to your Solid Strategy account was detected"
      preview="Security Alert: New Login Detected on Your Solid Strategy Account"
    >
      <div className="space-y-6">
        {/* Alert Banner */}
        <div
          className="rounded-xl p-4 flex items-start gap-3"
          style={{ background: 'oklch(var(--secondary-500) / 0.08)', border: '1px solid oklch(var(--secondary-500) / 0.15)' }}
        >
          <i className="ri-alert-line text-xl mt-0.5" style={{ color: 'oklch(var(--secondary-400))' }} />
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: 'oklch(var(--secondary-400))' }}>
              Unrecognized Sign-In Attempt
            </p>
            <p className="text-xs leading-relaxed" style={{ color: 'oklch(var(--foreground-500))' }}>
              We detected a login to your Solid Strategy account from a device or location we don't recognize. Please review the details below.
            </p>
          </div>
        </div>

        {/* Login Details Card */}
        <div
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Login Details</h3>

          {[
            { label: 'IP Address', value: loginInfo.ip, icon: 'ri-global-line' },
            { label: 'Location', value: loginInfo.location, icon: 'ri-map-pin-line' },
            { label: 'Device', value: loginInfo.device, icon: 'ri-computer-line' },
            { label: 'Time', value: loginInfo.time, icon: 'ri-time-line' },
            { label: 'ISP', value: loginInfo.isp, icon: 'ri-router-line' },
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

        {/* Actions */}
        <div className="space-y-3">
          <p className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-100))' }}>
            Was this you?
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
              style={{ background: 'oklch(var(--accent-500))' }}
            >
              <i className="ri-check-line mr-1" />
              Yes, It Was Me
            </button>
            <button
              className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer"
              style={{ background: 'oklch(var(--danger-500))', color: '#fff' }}
            >
              <i className="ri-shield-flash-line mr-1" />
              No — Secure My Account
            </button>
          </div>
        </div>

        {/* Tips */}
        <div
          className="rounded-xl p-3"
          style={{ background: 'oklch(var(--primary-500) / 0.06)', border: '1px solid oklch(var(--primary-500) / 0.12)' }}
        >
          <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
            <i className="ri-lightbulb-line mr-1.5" style={{ color: 'oklch(var(--primary-400))' }} />
            Tip: Enable Two-Factor Authentication (2FA) in your Security Settings for an extra layer of protection.
          </p>
        </div>
      </div>
    </EmailWrapper>
  );
}