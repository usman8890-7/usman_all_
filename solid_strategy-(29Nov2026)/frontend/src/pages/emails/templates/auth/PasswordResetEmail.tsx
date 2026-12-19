import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function PasswordResetEmail() {
  const resetLink = 'https://solidstrategy.io/auth/reset-password?token=abc123def456';
  const expiryMinutes = 30;

  return (
    <EmailWrapper
      title="Reset Your Password"
      subtitle="We received a request to reset your account password"
      preview="Reset Your Solid Strategy Password"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          Hi there,
        </p>
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          We received a request to reset the password for your Solid Strategy account. Click the button below to create a new password.
        </p>

        {/* Reset Button */}
        <div className="text-center">
          <a
            href={resetLink}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-lock-unlock-line" />
            Reset My Password
          </a>
        </div>

        {/* Link Info */}
        <div
          className="rounded-xl p-4 space-y-2"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
        >
          <div className="flex items-center gap-2">
            <i className="ri-timer-line text-sm" style={{ color: 'oklch(var(--secondary-400))' }} />
            <span className="text-xs font-medium" style={{ color: 'oklch(var(--secondary-400))' }}>
              This link expires in {expiryMinutes} minutes
            </span>
          </div>
          <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-600))', wordBreak: 'break-all' }}>
            Or copy and paste this link: {resetLink}
          </p>
        </div>

        {/* Didn't request */}
        <div
          className="rounded-xl p-4 flex items-start gap-3"
          style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
        >
          <i className="ri-error-warning-line mt-0.5" style={{ color: 'oklch(var(--danger-400))' }} />
          <div>
            <p className="text-xs font-semibold mb-0.5" style={{ color: 'oklch(var(--danger-400))' }}>
              Didn't request this?
            </p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
              If you didn't request a password reset, ignore this email. Your account remains secure. No changes have been made.
            </p>
          </div>
        </div>

        {/* Tips */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold" style={{ color: 'oklch(var(--foreground-300))' }}>Password Tips</h3>
          {[
            'Use at least 12 characters with a mix of letters, numbers, and symbols',
            'Avoid using the same password across multiple websites',
            'Consider using a password manager for stronger security',
          ].map((tip, i) => (
            <div key={i} className="flex items-start gap-2">
              <i className="ri-checkbox-circle-line text-xs mt-0.5" style={{ color: 'oklch(var(--accent-400))' }} />
              <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{tip}</span>
            </div>
          ))}
        </div>
      </div>
    </EmailWrapper>
  );
}