import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--secondary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] right-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--primary-500)/0.03)' }} />
    </>
  );
}

const steps = [
  { step: '01', icon: 'ri-mail-send-line', title: 'Enter your contact', desc: 'We\'ll send a 6-digit verification code via your chosen method.' },
  { step: '02', icon: 'ri-shield-check-line', title: 'Verify identity', desc: 'Enter the code to confirm you own this account.' },
  { step: '03', icon: 'ri-lock-password-line', title: 'Reset password', desc: 'Create a new strong password for your account.' },
];

type OtpMethod = 'email' | 'whatsapp' | 'sms';

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org',
  'throwaway.email', 'sharklasers.com', 'trashmail.com', 'fakeinbox.com', 'getnada.com', 'tempinbox.com',
]);

function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase();
  return domain ? DISPOSABLE_DOMAINS.has(domain) : false;
}

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otpMethod, setOtpMethod] = useState<OtpMethod>('email');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emailWarning, setEmailWarning] = useState('');

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (val && isDisposableEmail(val)) {
      setEmailWarning('Temporary/disposable emails are not allowed.');
    } else {
      setEmailWarning('');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (otpMethod === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) { setError('Please enter a valid email address.'); return; }
      if (isDisposableEmail(email)) { setError('Temporary/disposable emails are not allowed.'); return; }
    } else {
      const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
      if (!cleanPhone || cleanPhone.length < 10) { setError('Please enter a valid phone number with country code.'); return; }
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const destination = otpMethod === 'email' ? email : phone;
      navigate(`/auth/otp?destination=${encodeURIComponent(destination)}&mode=reset&method=${otpMethod}`);
    }, 1500);
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />

      <div className="hidden lg:flex flex-col justify-between w-[44%] shrink-0 p-12 xl:p-16 relative z-10"
        style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 group mb-16">
            <div className="w-10 h-10 rounded-xl bg-primary-500 flex items-center justify-center relative overflow-hidden transition-all duration-300 group-hover:scale-105">
              <span className="absolute inset-0 bg-gradient-to-br from-white/25 via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <span className="relative z-10 text-white font-black text-xl leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
            </div>
            <span className="text-[18px] font-bold tracking-tight font-heading text-foreground-50">
              Solid <span className="text-primary-400">Strategy</span>
            </span>
          </Link>

          <div className="max-w-[420px]">
            <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
              Reset your<br />
              <span className="gradient-text-gold">password.</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px] mb-10">
              No stress. It happens to everyone. Enter your email or phone and we&apos;ll help you get back into your account securely.
            </p>
          </div>

          <div className="space-y-3">
            {steps.map((s) => (
              <div key={s.step} className="flex items-center gap-4 p-4 rounded-2xl transition-colors duration-200"
                style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
                <span className="text-[11px] font-bold text-foreground-600 w-5 shrink-0">{s.step}</span>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'oklch(var(--primary-500)/0.08)' }}>
                  <i className={`${s.icon} text-sm text-primary-400`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-foreground-300">{s.title}</div>
                  <div className="text-[11px] text-foreground-500 mt-0.5">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-2xl"
          style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
          <i className="ri-timer-line text-base text-foreground-500" />
          <p className="text-[12px] text-foreground-500">
            Reset codes expire in <strong className="text-foreground-300">15 minutes</strong> for security.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-16 relative z-10">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden text-center mb-10">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-8">
              <div className="w-9 h-9 rounded-xl bg-primary-500 flex items-center justify-center relative overflow-hidden">
                <span className="relative z-10 text-white font-black text-lg leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
              </div>
              <span className="text-[16px] font-bold font-heading text-foreground-50">Solid <span className="text-primary-400">Strategy</span></span>
            </Link>
          </div>

          <>
            <div className="mb-9">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5"
                style={{ background: 'oklch(var(--secondary-500)/0.08)' }}>
                <i className="ri-key-2-line text-xl text-secondary-400" />
              </div>
              <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">Forgot password?</h2>
              <p className="text-[14px] text-foreground-400">Enter your email or phone and we&apos;ll send you a verification code.</p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-[13px] animate-slide-up"
                style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Method toggle */}
              <div>
                <label className="block text-[13px] font-medium mb-2 text-foreground-300">Recovery method</label>
                <div className="flex gap-1 bg-background-200/40 rounded-xl p-1">
                  {([
                    { value: 'email' as OtpMethod, label: 'Email', icon: 'ri-mail-line' },
                    { value: 'whatsapp' as OtpMethod, label: 'WhatsApp', icon: 'ri-whatsapp-line' },
                    { value: 'sms' as OtpMethod, label: 'SMS', icon: 'ri-smartphone-line' },
                  ]).map((opt) => (
                    <button key={opt.value} type="button" onClick={() => setOtpMethod(opt.value)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        otpMethod === opt.value ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
                      }`}
                    >
                      <i className={`${opt.icon} text-xs`} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {otpMethod === 'email' ? (
                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">Email address</label>
                  <div className="relative group">
                    <i className="ri-mail-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                    <input type="email" name="email" value={email} onChange={(e) => handleEmailChange(e.target.value)}
                      placeholder="you@example.com" required
                      className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                      style={{
                        background: 'oklch(var(--background-100))',
                        border: `1.5px solid ${emailWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)'}`,
                        color: 'oklch(var(--foreground-50))',
                      }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = emailWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                  </div>
                  {emailWarning && (
                    <p className="text-[11px] font-medium mt-1.5 text-danger-400 flex items-center gap-1">
                      <i className="ri-error-warning-line text-xs" /> {emailWarning}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">
                    Phone number {otpMethod === 'whatsapp' ? '(WhatsApp)' : '(SMS)'}
                  </label>
                  <div className="relative group">
                    <i className={`${otpMethod === 'whatsapp' ? 'ri-whatsapp-line' : 'ri-smartphone-line'} absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-accent-400`} />
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000" required
                      className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                      style={{
                        background: 'oklch(var(--background-100))',
                        border: '1.5px solid oklch(var(--background-200)/0.5)',
                        color: 'oklch(var(--foreground-50))',
                      }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--accent-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--accent-500)/0.08)'; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                  </div>
                </div>
              )}

              <button type="submit" disabled={loading}
                className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                style={{
                  background: loading ? 'oklch(var(--primary-600))' : 'oklch(var(--primary-500))',
                  color: '#fff',
                  opacity: loading ? 0.7 : 1,
                }}
                onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--primary-600))'; }}
                onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--primary-500))'; }}>
                {loading ? (
                  <><i className="ri-loader-4-line animate-spin" />Sending code...</>
                ) : (
                  <>Send verification code <i className="ri-arrow-right-line" /></>
                )}
              </button>
            </form>
          </>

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