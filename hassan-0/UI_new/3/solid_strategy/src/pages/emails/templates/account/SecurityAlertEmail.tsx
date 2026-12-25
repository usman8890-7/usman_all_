import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function SecurityAlertEmail() {
  const alert = {
    type: '2FA Enabled',
    time: 'July 31, 2026 at 14:32 UTC',
    method: 'Google Authenticator (TOTP)',
    ip: '203.0.113.42',
    location: 'Karachi, Pakistan',
    device: 'Chrome on Windows 11',
  };

  return (
    <EmailWrapper
      title="Security Setting Changed"
      subtitle="Two-Factor Authentication has been enabled"
      preview="Security Update: Two-Factor Authentication Enabled"
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-shield-check-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{alert.type}</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Your account is now more secure</p>
          </div>
        </div>

        <div
          className="rounded-xl p-4 space-y-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--foreground-300))' }}>Change Details</h3>
          {[
            { label: 'Change', value: alert.type, icon: 'ri-shield-keyhole-line' },
            { label: 'Method', value: alert.method, icon: 'ri-smartphone-line' },
            { label: 'Time', value: alert.time, icon: 'ri-time-line' },
            { label: 'IP Address', value: alert.ip, icon: 'ri-global-line' },
            { label: 'Location', value: alert.location, icon: 'ri-map-pin-line' },
            { label: 'Device', value: alert.device, icon: 'ri-computer-line' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 py-1.5" style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.2)' }}>
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--background-200) / 0.4)' }}>
                <i className={`${item.icon} text-[10px]`} style={{ color: 'oklch(var(--foreground-400))' }} />
              </div>
              <div className="flex-1 flex items-center justify-between gap-2">
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs font-semibold text-right" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
              </div>
            </div>
          ))}
        </div>

        <div
          className="rounded-xl p-3 flex items-start gap-3"
          style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
        >
          <i className="ri-error-warning-line mt-0.5" style={{ color: 'oklch(var(--danger-400))' }} />
          <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
            If you did not make this change, please secure your account immediately.
          </p>
        </div>

        <div className="text-center">
          <a
            href="/app/settings/security"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Review Security Settings
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}