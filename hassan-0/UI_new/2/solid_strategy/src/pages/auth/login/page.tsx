import { useState, type FormEvent, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] right-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
      <div className="absolute top-[40%] left-[30%] w-[300px] h-[300px] rounded-full blur-[100px] pointer-events-none animate-float-line-3"
        style={{ background: 'oklch(var(--secondary-500)/0.03)' }} />
    </>
  );
}

const socialProviders = [
  { icon: 'ri-google-fill', label: 'Google', color: '#EA4335' },
  { icon: 'ri-facebook-fill', label: 'Facebook', color: '#1877F2' },
  { icon: 'ri-instagram-fill', label: 'Instagram', color: '#E4405F' },
  { icon: 'ri-twitter-x-fill', label: 'Twitter', color: '#E5E7EB' },
];

function SocialButton({ icon, label, color, loading, onClick }: {
  icon: string; label: string; color: string; loading: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} disabled={loading}
      className="relative flex items-center justify-center gap-2.5 w-full py-2.5 rounded-xl text-[13px] font-medium transition-all duration-300 cursor-pointer overflow-hidden group disabled:opacity-60"
      style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200)/0.5)', color: 'oklch(var(--foreground-300))' }}>
      <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: 'oklch(var(--background-200)/0.3)' }} />
      {loading ? (
        <i className="ri-loader-4-line animate-spin text-sm relative z-10" style={{ color }} />
      ) : (
        <i className={`${icon} text-base relative z-10`} style={{ color }} />
      )}
      <span className="relative z-10">{label}</span>
    </button>
  );
}

type LoginMethod = 'email' | 'phone';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('email');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState('');
  const [error, setError] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setError('Invalid credentials. Please try again.');
    }, 1500);
  };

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
              style={{ background: 'oklch(var(--primary-500)/0.06)', border: '1px solid oklch(var(--primary-500)/0.12)', color: 'oklch(var(--primary-400))' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-primary-500 animate-pulse-dot" />
              Platform Status: All Systems Operational
            </span>

            <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
              Algorithmic trading,<br />
              <span className="gradient-text-primary">redefined.</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px]">
              Join 50,000+ traders already using AI to automate their strategies and generate consistent returns. Get started with Solid Strategy and unlock the power of algorithmic trading in minutes.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="flex gap-4">
            {[
              { value: '50K+', label: 'Active Traders' },
              { value: '$2.8B', label: 'Monthly Volume' },
              { value: '68.4%', label: 'Avg. Win Rate' },
            ].map((s) => (
              <div key={s.label} className="flex-1 p-4 rounded-2xl"
                style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
                <div className="text-[22px] font-bold font-heading text-foreground-50 mb-0.5">{s.value}</div>
                <div className="text-[11px] text-foreground-500">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center shrink-0">
              <span className="text-[13px] font-bold text-primary-400">JD</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] italic leading-relaxed text-foreground-400 truncate">
                &ldquo;Solid Strategy helped our fund achieve 312% returns in 8 months. The visual strategy builder is unlike anything I&apos;ve used.&rdquo;
              </p>
            </div>
            <div className="flex gap-0.5 shrink-0">
              {[1,2,3,4,5].map((i) => <i key={i} className="ri-star-fill text-[10px] text-secondary-400" />)}
            </div>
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
            <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">Welcome back</h2>
            <p className="text-[14px] text-foreground-400">Sign in to access your trading dashboard.</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-6">
            {socialProviders.map((s) => (
              <SocialButton key={s.label} {...s} loading={socialLoading === s.label} onClick={() => {
                setSocialLoading(s.label); setTimeout(() => setSocialLoading(''), 2000);
              }} />
            ))}
          </div>

          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px" style={{ background: 'oklch(var(--background-200)/0.4)' }} />
            <span className="text-[11px] font-medium text-foreground-500 tracking-wide">or continue with credentials</span>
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
            {/* Login method toggle */}
            <div>
              <div className="flex gap-1 bg-background-200/40 rounded-xl p-1 mb-4">
                <button type="button" onClick={() => setLoginMethod('email')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    loginMethod === 'email' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
                  }`}>
                  <i className="ri-mail-line text-xs" /> Email
                </button>
                <button type="button" onClick={() => setLoginMethod('phone')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    loginMethod === 'phone' ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
                  }`}>
                  <i className="ri-smartphone-line text-xs" /> Phone
                </button>
              </div>

              {loginMethod === 'email' ? (
                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">Email</label>
                  <div className="relative group">
                    <i className="ri-mail-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                    <input ref={emailRef} type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com" required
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
              ) : (
                <div>
                  <label className="block text-[13px] font-medium mb-2 text-foreground-300">Phone number</label>
                  <div className="relative group">
                    <i className="ri-smartphone-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-accent-400" />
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
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[13px] font-medium text-foreground-300">Password</label>
                <Link to="/auth/forgot-password" className="text-[12px] text-primary-400 hover:text-primary-300 transition-colors font-medium">
                  Forgot?
                </Link>
              </div>
              <div className="relative group">
                <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                <input type={showPassword ? 'text' : 'password'} value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required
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
            </div>

            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setRemember(!remember)}
                className="relative w-[18px] h-[18px] rounded-md flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer"
                style={{
                  background: remember ? 'oklch(var(--primary-500))' : 'transparent',
                  border: `1.5px solid ${remember ? 'oklch(var(--primary-500))' : 'oklch(var(--background-300))'}`,
                }}>
                {remember && <i className="ri-check-line text-[10px] text-white" />}
              </button>
              <span className="text-[13px] text-foreground-400 select-none">Keep me signed in</span>
            </div>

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
                <><i className="ri-loader-4-line animate-spin" />Signing in...</>
              ) : (
                <>Sign in <i className="ri-arrow-right-line" /></>
              )}
            </button>
          </form>

          <p className="text-center text-[13px] mt-8 text-foreground-500">
            Don&apos;t have an account?{' '}
            <Link to="/auth/register" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors">
              Start free trial <i className="ri-arrow-right-up-line text-[11px]" />
            </Link>
          </p>

          <p className="text-center text-[11px] mt-5 text-foreground-600">
            By continuing, you agree to Solid Strategy&apos;s{' '}
            <a href="#" className="hover:text-foreground-400 transition-colors underline underline-offset-2">Terms</a>
            {' '}&amp;{' '}
            <a href="#" className="hover:text-foreground-400 transition-colors underline underline-offset-2">Privacy</a>
          </p>
        </div>
      </div>
    </div>
  );
}