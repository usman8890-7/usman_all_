import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function OtpVerificationEmail() {
  const otpCode = '837492';
  const expiryMinutes = 10;

  return (
    <EmailWrapper
      title="Verify Your Identity"
      subtitle="Use the code below to complete your authentication"
      preview="Your Solid Strategy Verification Code — 837492"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          Hi there,
        </p>
        <p className="text-sm leading-relaxed" style={{ color: 'oklch(var(--foreground-400))' }}>
          You requested a verification code for your Solid Strategy account. Enter the code below to complete your authentication.
        </p>

        {/* OTP Code Display */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--primary-500) / 0.08)', border: '1px solid oklch(var(--primary-500) / 0.15)' }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'oklch(var(--foreground-500))' }}>
            Your Verification Code
          </p>
          <div className="flex items-center justify-center gap-3">
            {otpCode.split('').map((digit, i) => (
              <div
                key={i}
                className="w-12 h-14 rounded-xl flex items-center justify-center"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.5)' }}
              >
                <span className="text-2xl font-black tracking-widest" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>
                  {digit}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Expiry & Security */}
        <div className="flex items-start gap-3 p-4 rounded-xl" style={{ background: 'oklch(var(--secondary-500) / 0.06)', border: '1px solid oklch(var(--secondary-500) / 0.12)' }}>
          <i className="ri-timer-line text-lg mt-0.5" style={{ color: 'oklch(var(--secondary-400))' }} />
          <div>
            <p className="text-xs font-semibold mb-0.5" style={{ color: 'oklch(var(--secondary-400))' }}>
              This code expires in {expiryMinutes} minutes
            </p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
              For your security, never share this code with anyone. Solid Strategy will never ask for your verification code.
            </p>
          </div>
        </div>

        {/* Method Info */}
        <div
          className="rounded-xl p-3 flex items-center gap-3"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'oklch(var(--accent-500) / 0.12)' }}>
            <i className="ri-smartphone-line text-sm" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>Sent via Email</p>
            <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Check your inbox and spam folder if you don't see it</p>
          </div>
        </div>

        {/* Didn't request */}
        <div
          className="rounded-xl p-3"
          style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
        >
          <p className="text-xs" style={{ color: 'oklch(var(--danger-400))' }}>
            <i className="ri-error-warning-line mr-1.5" />
            If you didn't request this code, please ignore this email and secure your account immediately.
          </p>
        </div>
      </div>
    </EmailWrapper>
  );
}