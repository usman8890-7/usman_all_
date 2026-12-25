import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--accent-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--primary-500)/0.03)' }} />
      <div className="absolute top-[50%] left-[50%] w-[300px] h-[300px] rounded-full blur-[100px] pointer-events-none animate-float-line-3"
        style={{ background: 'oklch(var(--secondary-500)/0.03)' }} />
    </>
  );
}

const perks = [
  { icon: 'ri-robot-2-line', title: '10 Active Bots', desc: 'Run up to 10 strategies simultaneously', color: '#4F7CFF' },
  { icon: 'ri-brain-line', title: 'AI Strategy Builder', desc: 'Generate strategies from natural language', color: '#00E676' },
  { icon: 'ri-bar-chart-grouped-line', title: '5-Year Backtesting', desc: 'Test against historical market data', color: '#FFC107' },
  { icon: 'ri-shield-check-line', title: 'SOC2 Security', desc: 'Enterprise-grade encryption & compliance', color: '#FF4D6D' },
];

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org',
  'throwaway.email', 'sharklasers.com', 'trashmail.com', 'fakeinbox.com', 'getnada.com', 'tempinbox.com',
  'dispostable.com', 'maildrop.cc', 'harakirimail.com', 'mintemail.com', 'spam4.me', 'guerrillamail.info',
  'guerrillamail.biz', 'guerrillamail.org', 'guerrillamail.net', 'guerrillamail.de', 'sharklasers.com',
  'grr.la', 'pokemail.net', 'spam.la', 'tmpmail.org', 'tmpx.sa.com', 'moakt.co', 'moakt.cc',
]);

function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase();
  return domain ? DISPOSABLE_DOMAINS.has(domain) : false;
}

const socialProviders = [
  { icon: 'ri-google-fill', label: 'Google', color: '#EA4335' },
  { icon: 'ri-facebook-fill', label: 'Facebook', color: '#1877F2' },
  { icon: 'ri-instagram-fill', label: 'Instagram', color: '#E4405F' },
  { icon: 'ri-twitter-x-fill', label: 'Twitter', color: '#E5E7EB' },
];

type OtpMethod = 'email' | 'whatsapp' | 'sms';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState('');
  const [error, setError] = useState('');
  const [strength, setStrength] = useState(0);
  const [otpMethod, setOtpMethod] = useState<OtpMethod>('email');
  const [emailWarning, setEmailWarning] = useState('');

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    let s = 0;
    if (val.length >= 8) s++;
    if (/[A-Z]/.test(val)) s++;
    if (/[0-9]/.test(val)) s++;
    if (/[^A-Za-z0-9]/.test(val)) s++;
    setStrength(s);
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (val && isDisposableEmail(val)) {
      setEmailWarning('Temporary/disposable emails are not allowed. Please use a real email address.');
    } else {
      setEmailWarning('');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) { setError('Please agree to the Terms of Service to continue.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }

    if (otpMethod === 'email') {
      if (!email) { setError('Email is required.'); return; }
      if (isDisposableEmail(email)) { setError('Temporary/disposable emails are not allowed. Please use a real email address.'); return; }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) { setError('Please enter a valid email address.'); return; }
    } else {
      const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
      if (!cleanPhone || cleanPhone.length < 10) { setError('Please enter a valid phone number with country code.'); return; }
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const destination = otpMethod === 'email' ? email : phone;
      navigate(`/auth/otp?destination=${encodeURIComponent(destination)}&mode=verify&method=${otpMethod}`);
    }, 1500);
  };

  const strengthColors = ['#FF4D6D', '#FF4D6D', '#FFC107', '#00E676', '#00E676'];
  const strengthLabels = ['', 'Weak', 'Getting better', 'Good', 'Strong'];

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />

      {/* Left: Branding */}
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
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold mb-8"
              style={{ background: 'oklch(var(--accent-500)/0.06)', border: '1px solid oklch(var(--accent-500)/0.12)', color: 'oklch(var(--accent-400))' }}>
              <i className="ri-sparkling-2-line text-xs" />
              14-day free trial · No credit card required
            </span>

            <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
              Start trading<br />
              <span className="gradient-text-accent">smarter.</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px]">
              Join 50,000+ traders already using AI to automate their strategies and generate consistent returns. Get started with Solid Strategy and unlock algorithmic trading in minutes.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {perks.map((p) => (
            <div key={p.title} className="flex items-start gap-3 p-3.5 rounded-2xl transition-colors duration-200"
              style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `${p.color}14` }}>
                <i className={`${p.icon} text-sm`} style={{ color: p.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-foreground-300">{p.title}</div>
                <div className="text-[11px] text-foreground-500 mt-0.5">{p.desc}</div>
              </div>
              <i className="ri-arrow-right-line text-sm text-foreground-600 mt-1" />
            </div>
          ))}

          <div className="flex items-center gap-3 p-4 rounded-2xl mt-2"
            style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
            <div className="flex -space-x-2">
              {['#4F7CFF', '#00E676', '#FFC107'].map((c, i) => (
                <div key={i} className="w-7 h-7 rounded-full border-2 flex items-center justify-center text-[9px] font-bold text-white" style={{ background: c, borderColor: 'oklch(var(--background-100))' }}>
                  {String.fromCharCode(65 + i)}
                </div>
              ))}
            </div>
            <p className="text-[12px] text-foreground-400">
              <strong className="text-foreground-300">+312%</strong> avg. annual return across active users
            </p>
          </div>
        </div>
      </div>

      {/* Right: Form */}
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

          <div className="mb-9">
            <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">Create account</h2>
            <p className="text-[14px] text-foreground-400">Free forever to start. No credit card required.</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-6">
            {socialProviders.map((s) => (
              <button key={s.label} type="button" onClick={() => { setSocialLoading(s.label); setTimeout(() => setSocialLoading(''), 2000); }}
                disabled={socialLoading !== ''}
                className="relative flex items-center justify-center gap-2.5 w-full py-2.5 rounded-xl text-[13px] font-medium transition-all duration-300 cursor-pointer overflow-hidden group disabled:opacity-60"
                style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200)/0.5)', color: 'oklch(var(--foreground-300))' }}>
                <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  style={{ background: 'oklch(var(--background-200)/0.3)' }} />
                {socialLoading === s.label ? (
                  <i className="ri-loader-4-line animate-spin text-sm relative z-10" style={{ color: s.color }} />
                ) : (
                  <i className={`${s.icon} text-base relative z-10`} style={{ color: s.color }} />
                )}
                <span className="relative z-10">{s.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px" style={{ background: 'oklch(var(--background-200)/0.4)' }} />
            <span className="text-[11px] font-medium text-foreground-500 tracking-wide">or sign up manually</span>
            <div className="flex-1 h-px" style={{ background: 'oklch(var(--background-200)/0.4)' }} />
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl flex items-start gap-3 text-[13px] animate-slide-up"
              style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
              <i className="ri-error-warning-line text-base shrink-0 mt-px" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium mb-2 text-foreground-300">Full name</label>
              <div className="relative group">
                <i className="ri-user-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" required
                  className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                  style={{
                    background: 'oklch(var(--background-100))',
                    border: '1.5px solid oklch(var(--background-200)/0.5)',
                    color: 'oklch(var(--foreground-50))',
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
              </div>
            </div>

            {/* OTP Method Toggle */}
            <div>
              <label className="block text-[13px] font-medium mb-2 text-foreground-300">Verification method</label>
              <div className="flex gap-1 bg-background-200/40 rounded-xl p-1">
                {([
                  { value: 'email' as OtpMethod, label: 'Email', icon: 'ri-mail-line' },
                  { value: 'whatsapp' as OtpMethod, label: 'WhatsApp', icon: 'ri-whatsapp-line' },
                  { value: 'sms' as OtpMethod, label: 'SMS', icon: 'ri-smartphone-line' },
                ]).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setOtpMethod(opt.value)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      otpMethod === opt.value
                        ? 'bg-primary-500 text-white'
                        : 'text-foreground-400 hover:text-foreground-200'
                    }`}
                  >
                    <i className={`${opt.icon} text-xs`} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Email (shown when email method selected) */}
            {otpMethod === 'email' && (
              <div>
                <label className="block text-[13px] font-medium mb-2 text-foreground-300">Email</label>
                <div className="relative group">
                  <i className="ri-mail-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                  <input type="email" name="email" value={email} onChange={(e) => handleEmailChange(e.target.value)} placeholder="you@example.com" required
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
                    <i className="ri-error-warning-line text-xs" />
                    {emailWarning}
                  </p>
                )}
                {!emailWarning && (
                  <p className="text-[10px] text-foreground-500 mt-1.5">We&apos;ll send a verification code to this email</p>
                )}
              </div>
            )}

            {/* Phone (shown when WhatsApp or SMS selected) */}
            {otpMethod !== 'email' && (
              <div>
                <label className="block text-[13px] font-medium mb-2 text-foreground-300">
                  Phone number {otpMethod === 'whatsapp' ? '(WhatsApp)' : '(SMS)'}
                </label>
                <div className="relative group">
                  <i className={`${otpMethod === 'whatsapp' ? 'ri-whatsapp-line' : 'ri-smartphone-line'} absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-accent-400`} />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    required
                    className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                    style={{
                      background: 'oklch(var(--background-100))',
                      border: '1.5px solid oklch(var(--background-200)/0.5)',
                      color: 'oklch(var(--foreground-50))',
                    }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--accent-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--accent-500)/0.08)'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                </div>
                <p className="text-[10px] text-foreground-500 mt-1.5">
                  We&apos;ll send a 6-digit code to your phone via {otpMethod === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                </p>
              </div>
            )}

            <div>
              <label className="block text-[13px] font-medium mb-2 text-foreground-300">Password</label>
              <div className="relative group">
                <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                <input type={showPassword ? 'text' : 'password'} value={password}
                  onChange={(e) => handlePasswordChange(e.target.value)} placeholder="At least 8 characters" required minLength={8}
                  name="password"
                  className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-xl transition-all duration-200 outline-none"
                  style={{
                    background: 'oklch(var(--background-100))',
                    border: '1.5px solid oklch(var(--background-200)/0.5)',
                    color: 'oklch(var(--foreground-50))',
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300">
                  <i className={`${showPassword ? 'ri-eye-off-line' : 'ri-eye-line'} text-base`} />
                </button>
              </div>
              {password.length > 0 && (
                <div className="mt-2.5">
                  <div className="flex gap-1.5 mb-1.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="flex-1 h-1 rounded-full transition-all duration-400"
                        style={{
                          background: i <= strength ? strengthColors[strength] : 'oklch(var(--background-300))',
                          boxShadow: i <= strength ? `0 0 6px ${strengthColors[strength]}40` : 'none',
                        }} />
                    ))}
                  </div>
                  <p className="text-[11px] font-medium" style={{ color: strengthColors[strength] || 'oklch(var(--foreground-500))' }}>
                    {strengthLabels[strength] || 'Enter a password'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <button type="button" onClick={() => setAgreed(!agreed)}
                className="relative w-[18px] h-[18px] rounded-md flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer mt-0.5"
                style={{
                  background: agreed ? 'oklch(var(--primary-500))' : 'transparent',
                  border: `1.5px solid ${agreed ? 'oklch(var(--primary-500))' : 'oklch(var(--background-300))'}`,
                }}>
                {agreed && <i className="ri-check-line text-[10px] text-white" />}
              </button>
              <span className="text-[12px] leading-relaxed text-foreground-500 select-none">
                I agree to the{' '}
                <a href="#" className="text-foreground-300 hover:text-foreground-200 underline underline-offset-2 transition-colors">Terms of Service</a>
                {' '}and{' '}
                <a href="#" className="text-foreground-300 hover:text-foreground-200 underline underline-offset-2 transition-colors">Privacy Policy</a>
              </span>
            </div>

            <button type="submit" disabled={loading}
              className="w-full py-3 text-[14px] font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              style={{
                background: loading ? 'oklch(var(--accent-600))' : 'oklch(var(--accent-500))',
                color: '#000',
                opacity: loading ? 0.7 : 1,
              }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--accent-600))'; }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = 'oklch(var(--accent-500))'; }}>
              {loading ? (
                <><i className="ri-loader-4-line animate-spin" />Creating account...</>
              ) : (
                <>Get started free <i className="ri-arrow-right-line" /></>
              )}
            </button>
          </form>

          <p className="text-center text-[13px] mt-8 text-foreground-500">
            Already have an account?{' '}
            <Link to="/auth/login" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors">
              Sign in <i className="ri-arrow-right-up-line text-[11px]" />
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}