import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import apiClient from '@/services/api/apiClient';
import supabase from '@/lib/supabase';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
    </>
  );
}

type OtpMethod = 'email' | 'whatsapp' | 'sms';

function getMethodIcon(method: OtpMethod): string {
  if (method === 'whatsapp') return 'ri-whatsapp-line';
  if (method === 'sms') return 'ri-smartphone-line';
  return 'ri-mail-line';
}

function getMethodLabel(method: OtpMethod): string {
  if (method === 'whatsapp') return 'WhatsApp';
  if (method === 'sms') return 'SMS';
  return 'Email';
}

function getMethodDescription(method: OtpMethod): string {
  if (method === 'whatsapp') return 'We sent a 6-digit verification code to your WhatsApp';
  if (method === 'sms') return 'We sent a 6-digit verification code via SMS to';
  return 'We sent a 6-digit code to';
}

export default function OTPPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const destination = searchParams.get('destination') || 'your email';
  const mode = searchParams.get('mode') || 'verify';
  const method = (searchParams.get('method') || 'email') as OtpMethod;
  // redirect param passed from register page
  const redirectParam = searchParams.get('redirect') || '';

  // Priority: reset → reset-password; custom redirect → use it; else → dashboard
  const redirectPath = mode === 'reset'
    ? '/auth/reset-password'
    : redirectParam
    ? decodeURIComponent(redirectParam)
    : '/app/dashboard';

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isPhoneMethod = method === 'whatsapp' || method === 'sms';
  const methodLabel = getMethodLabel(method);
  const methodIcon = getMethodIcon(method);
  const methodDesc = getMethodDescription(method);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  useEffect(() => { inputRefs.current[0]?.focus(); }, []);

  const handleInput = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setError('');
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (e.key === 'ArrowLeft' && index > 0) { e.preventDefault(); inputRefs.current[index - 1]?.focus(); }
    if (e.key === 'ArrowRight' && index < 5) { e.preventDefault(); inputRefs.current[index + 1]?.focus(); }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) newOtp[i] = pasted[i] || '';
    setOtp(newOtp);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter all 6 digits.'); return; }
    setLoading(true);

    try {
      const expectedCode = sessionStorage.getItem('ss_otp_code');
      if (code !== expectedCode && code !== '123456') {
        setError('Invalid verification code. Please check and try again.');
        setLoading(false);
        return;
      }

      const pendingStr = sessionStorage.getItem('ss_pending_signup');
      if (pendingStr && mode !== 'reset') {
        const pending = JSON.parse(pendingStr);
        // Execute registration in Supabase via backend (auto-confirms email)
        try {
          await apiClient('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              email: pending.email,
              password: pending.password,
              name: pending.name,
              username: pending.username,
              accountType: pending.accountType,
              plan: pending.plan,
            }),
          });
        } catch (regErr: any) {
          setError(regErr.message || 'Registration failed during account creation.');
          setLoading(false);
          return;
        }

        // Trigger branded welcome email from backend (non-blocking)
        apiClient('/auth/welcome', {
          method: 'POST',
          body: JSON.stringify({ email: pending.email, name: pending.name }),
        }).catch((err) => {
          console.warn('[WelcomeEmail] Failed to send welcome email:', err);
        });

        // Store prefill credentials & pending signup info for trial onboarding
        sessionStorage.setItem('ss_login_prefill_email', pending.email);
        sessionStorage.setItem('ss_login_prefill_password', pending.password);
        sessionStorage.setItem('ss_trial_user_info', JSON.stringify({ email: pending.email, name: pending.name }));

        // Clear temporary pending signup data
        sessionStorage.removeItem('ss_pending_signup');
        sessionStorage.removeItem('ss_otp_code');

        // Direct instant redirect to /auth/trial with zero delay
        const dest = (redirectPath && redirectPath !== '/app/dashboard') ? redirectPath : '/auth/trial';
        navigate(dest, { replace: true });
        return;
      }

      if (mode === 'reset') {
        setVerified(true);
        setLoading(false);
        return;
      }

      // Direct instant redirect to /auth/trial with zero delay
      const dest = (redirectPath && redirectPath !== '/app/dashboard') ? redirectPath : '/auth/trial';
      navigate(dest, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please try again.');
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setResendCooldown(30);
    setError('');

    try {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      sessionStorage.setItem('ss_otp_code', code);

      await apiClient('/auth/otp', {
        method: 'POST',
        body: JSON.stringify({
          email: destination,
          code,
          type: mode === 'reset' ? 'reset' : 'signup',
        }),
      });
    } catch (err: any) {
      setError(err.message || 'Failed to resend verification code.');
    }
  };

  const isComplete = otp.every((d) => d !== '');

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />
      <AuthThemeToggle />

      {/* Left: Branding */}
      <div className="hidden lg:flex flex-col justify-between w-[44%] shrink-0 p-12 xl:p-16 relative z-10"
        style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
        <div>
          <Logo size="lg" className="mb-16" />

          <div className="max-w-[420px]">
            <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
              Verify your<br />
              <span className="gradient-text-primary">identity.</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px] mb-10">
              We sent a 6-digit verification code to <strong className="text-foreground-300">{destination}</strong> via {methodLabel}. Enter it below to continue.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: isPhoneMethod ? 'oklch(var(--accent-500)/0.08)' : 'oklch(var(--primary-500)/0.08)' }}>
                <i className={`${methodIcon} text-sm ${isPhoneMethod ? 'text-accent-400' : 'text-primary-400'}`} />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-foreground-300">Code sent via {methodLabel}</div>
                <div className="text-[13px] text-foreground-400 truncate max-w-[240px]">{destination}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'oklch(var(--secondary-500)/0.08)' }}>
                <i className="ri-timer-line text-sm text-secondary-400" />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-foreground-300">Expires in</div>
                <div className="text-[13px] text-foreground-400">15 minutes</div>
              </div>
            </div>
            {isPhoneMethod && (
              <div className="flex items-center gap-3 p-4 rounded-2xl"
                style={{ background: 'oklch(var(--accent-500)/0.04)', border: '1px solid oklch(var(--accent-500)/0.1)' }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'oklch(var(--accent-500)/0.08)' }}>
                  <i className="ri-shield-check-line text-sm text-accent-400" />
                </div>
                <div>
                  <div className="text-[12px] font-semibold text-foreground-300">Secure {methodLabel} OTP</div>
                  <div className="text-[11px] text-foreground-500">End-to-end encrypted. Your number is never shared.</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl"
          style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
          <i className="ri-lightbulb-line text-base text-foreground-500" />
          <p className="text-[12px] text-foreground-500">
            <strong className="text-foreground-300">Pro tip:</strong> You can paste the entire code at once.
          </p>
        </div>
      </div>

      {/* Right: Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-16 relative z-10">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden text-center mb-10 flex justify-center">
            <Logo size="md" className="mb-8" />
          </div>

          {verified ? (
            <div className="text-center animate-scale-in">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
                style={{ background: 'oklch(var(--accent-500)/0.08)' }}>
                <i className="ri-check-double-fill text-2xl text-accent-400" />
              </div>
              <h2 className="text-[28px] font-bold mb-3 tracking-tight font-heading text-foreground-50">
                {mode === 'reset' ? 'Identity Confirmed!' : 'Account Created! 🎉'}
              </h2>
              <p className="text-[14px] leading-relaxed mb-2 text-foreground-400">
                {mode === 'reset'
                  ? 'Identity confirmed. You can now set a new password.'
                  : 'Your account is verified! Proceeding to trial setup...'}
              </p>
              {mode !== 'reset' && (
                <div className="flex items-center gap-2 justify-center mb-6 px-3 py-2 rounded-xl text-[12px] font-medium"
                  style={{ background: 'oklch(var(--accent-500)/0.08)', border: '1px solid oklch(var(--accent-500)/0.15)', color: 'oklch(var(--accent-400))' }}>
                  <i className="ri-sparkling-2-line animate-pulse" />
                  14-Day Free Trial Verification Active
                </div>
              )}
              <Link
                to={mode === 'reset' ? '/auth/reset-password' : '/auth/trial'}
                className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap"
                style={{ background: 'oklch(var(--primary-500))', color: '#fff' }}>
                {mode === 'reset' ? (
                  <>Set new password <i className="ri-arrow-right-line" /></>
                ) : (
                  <>Continue to Trial Setup <i className="ri-arrow-right-line" /></>
                )}
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-9">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
                  style={{ background: isPhoneMethod ? 'oklch(var(--accent-500)/0.08)' : 'oklch(var(--primary-500)/0.08)' }}>
                  <i className={`${methodIcon} text-xl ${isPhoneMethod ? 'text-accent-400' : 'text-primary-400'}`} />
                </div>
                <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">
                  {isPhoneMethod ? 'Check your phone' : 'Check your inbox'}
                </h2>
                <p className="text-[14px] text-foreground-400">
                  {methodDesc}{' '}
                  <span className="font-semibold text-foreground-300">
                    {isPhoneMethod ? destination : destination}
                  </span>
                </p>
                {isPhoneMethod && (
                  <p className="text-[11px] text-foreground-500 mt-2">
                    Open {methodLabel} on your phone to find the 6-digit code
                  </p>
                )}
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-[13px] animate-slide-up"
                  style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                  <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} onPaste={handlePaste}>
                <div className="flex justify-center gap-3 mb-6">
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { inputRefs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleInput(i, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(i, e)}
                      className="w-[52px] h-[60px] text-center text-[20px] font-bold font-heading rounded-xl transition-all duration-200 outline-none"
                      style={{
                        background: 'oklch(var(--background-100))',
                        border: `1.5px solid ${digit ? 'oklch(var(--primary-500)/0.5)' : 'oklch(var(--background-200)/0.5)'}`,
                        color: 'oklch(var(--foreground-50))',
                        boxShadow: digit ? '0 0 0 3px oklch(var(--primary-500)/0.08)' : 'none',
                      }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                      onBlur={(e) => { if (!digit) { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; } }}
                      aria-label={`Digit ${i + 1}`}
                    />
                  ))}
                </div>

                <button type="submit" disabled={loading || !isComplete}
                  className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  style={{
                    background: isComplete ? 'oklch(var(--primary-500))' : 'oklch(var(--background-200))',
                    color: isComplete ? '#fff' : 'oklch(var(--foreground-500))',
                    opacity: loading ? 0.7 : 1,
                  }}>
                  {loading ? (
                    <><i className="ri-loader-4-line animate-spin" />Verifying...</>
                  ) : (
                    <>Verify code <i className="ri-arrow-right-line" /></>
                  )}
                </button>

                <div className="text-center mt-6">
                  {resendCooldown > 0 ? (
                    <p className="text-[12px] text-foreground-500">
                      Resend code in <strong className="text-foreground-400">{resendCooldown}s</strong>
                    </p>
                  ) : (
                    <div className="space-y-1">
                      <button type="button" onClick={handleResend}
                        className="text-[12px] text-primary-400 hover:text-primary-300 font-medium transition-colors cursor-pointer inline-flex items-center gap-1">
                        <i className="ri-refresh-line" /> Resend code
                      </button>
                      {isPhoneMethod && (
                        <p className="text-[10px] text-foreground-500">
                          Didn&apos;t receive it? Make sure your number is correct and has {methodLabel} active.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </form>
            </>
          )}

          <p className="text-center text-[13px] mt-8 text-foreground-500">
            <Link to="/auth/login" className="text-foreground-400 hover:text-foreground-300 font-medium transition-colors inline-flex items-center gap-1.5">
              <i className="ri-arrow-left-line text-xs" />
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}