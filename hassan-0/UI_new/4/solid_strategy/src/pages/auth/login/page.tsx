import { useState, type FormEvent, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Logo from '@/components/base/Logo';

function AmbientBackgroundOrbs() {
  return (
    <>
      <div
        className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] rounded-full blur-[140px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.05)' }}
      />
      <div
        className="absolute bottom-[-15%] right-[-10%] w-[550px] h-[550px] rounded-full blur-[140px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }}
      />
    </>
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
      setError('Invalid credentials. Please verify your details and try again.');
    }, 1500);
  };

  return (
    <div className="min-h-screen flex relative overflow-hidden bg-background-50 text-foreground-50 selection:bg-primary-500/25">
      <AmbientBackgroundOrbs />

      {/* Left Column: Enterprise Branding & Social Proof */}
      <div
        className="hidden lg:flex flex-col justify-between w-[46%] shrink-0 p-12 xl:p-16 relative z-10"
        style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}
      >
        <div>
          <Logo size="lg" className="mb-14" />

          <div className="max-w-[440px]">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary-500/10 border border-primary-500/20 text-primary-400 mb-8 whitespace-nowrap shadow-sm">
              <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse" />
              Platform Status: All Systems Operational
            </span>

            <h1 className="text-[44px] xl:text-[54px] font-bold leading-[1.06] mb-6 tracking-tight font-heading text-foreground-50">
              Algorithmic trading,<br />
              <span className="bg-gradient-to-r from-primary-400 via-primary-500 to-accent-400 bg-clip-text text-transparent">
                redefined.
              </span>
            </h1>
            <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[400px]">
              Join 50,000+ traders already using AI to automate their strategies and generate consistent returns. Unlock the power of algorithmic trading in minutes.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: '50K+', label: 'Active Traders' },
              { value: '$2.8B', label: 'Monthly Volume' },
              { value: '68.4%', label: 'Avg. Win Rate' },
            ].map((s) => (
              <div
                key={s.label}
                className="p-4 rounded-2xl bg-background-100/60 border border-background-200/40 backdrop-blur-md"
              >
                <div className="text-[22px] font-bold font-heading text-foreground-50 mb-0.5">{s.value}</div>
                <div className="text-[11px] font-medium text-foreground-500">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-background-100/60 border border-background-200/40 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center shrink-0">
              <span className="text-[13px] font-bold text-primary-400">JD</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] italic leading-relaxed text-foreground-400 truncate">
                &ldquo;Solid Strategy helped our fund achieve 312% returns in 8 months. The visual strategy builder is unlike anything I&apos;ve used.&rdquo;
              </p>
            </div>
            <div className="flex gap-0.5 shrink-0">
              {[1, 2, 3, 4, 5].map((i) => (
                <i key={i} className="ri-star-fill text-[10px] text-secondary-400" />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Super Sleek Stripe / Vercel Style Login Card */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-14 relative z-10">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden text-center mb-8 flex justify-center">
            <Logo size="md" />
          </div>

          {/* Super Sleek Minimal Card Container */}
          <div className="rounded-3xl p-8 sm:p-9 bg-background-100/80 border border-background-200/70 backdrop-blur-xl shadow-2xl shadow-black/40 ring-1 ring-white/5">
            {/* Header */}
            <div className="mb-7 text-left">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-heading text-foreground-50 mb-1.5">
                Welcome back
              </h2>
              <p className="text-xs text-foreground-400">
                Sign in to your Solid Strategy account.
              </p>
            </div>

            {/* 2 Clean SSO Buttons (Google & GitHub) */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                type="button"
                disabled={socialLoading === 'Google'}
                onClick={() => {
                  setSocialLoading('Google');
                  setTimeout(() => setSocialLoading(''), 2000);
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer bg-background-100 border border-background-200/80 hover:border-primary-500/40 hover:bg-background-200/60 text-foreground-200 hover:text-foreground-50 shadow-sm active:scale-98"
              >
                {socialLoading === 'Google' ? (
                  <i className="ri-loader-4-line animate-spin text-sm text-[#EA4335]" />
                ) : (
                  <i className="ri-google-fill text-base text-[#EA4335]" />
                )}
                <span>Google</span>
              </button>

              <button
                type="button"
                disabled={socialLoading === 'GitHub'}
                onClick={() => {
                  setSocialLoading('GitHub');
                  setTimeout(() => setSocialLoading(''), 2000);
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer bg-background-100 border border-background-200/80 hover:border-primary-500/40 hover:bg-background-200/60 text-foreground-200 hover:text-foreground-50 shadow-sm active:scale-98"
              >
                {socialLoading === 'GitHub' ? (
                  <i className="ri-loader-4-line animate-spin text-sm" />
                ) : (
                  <i className="ri-github-fill text-base" />
                )}
                <span>GitHub</span>
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-px bg-background-200/60" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-500 whitespace-nowrap">
                OR CONTINUE WITH EMAIL
              </span>
              <div className="flex-1 h-px bg-background-200/60" />
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-2xl flex items-start gap-3 text-xs bg-danger-500/10 border border-danger-500/20 text-danger-400 animate-slide-up">
                <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-2 text-foreground-300">Email Address</label>
                <div className="relative group">
                  <i className="ri-mail-line absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                  <input
                    ref={emailRef}
                    type="email"
                    name="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full py-2.5 pl-10 pr-4 text-xs font-medium rounded-xl bg-background-200/30 border border-background-300/40 text-foreground-50 placeholder:text-foreground-600 outline-none transition-all duration-200 focus:border-primary-500/50 focus:ring-4 focus:ring-primary-500/10 focus:bg-background-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-foreground-300">Password</label>
                  <Link
                    to="/auth/forgot-password"
                    className="text-[11px] text-primary-400 hover:text-primary-300 transition-colors font-semibold"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative group">
                  <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    name="password"
                    className="w-full py-2.5 pl-10 pr-12 text-xs font-medium rounded-xl bg-background-200/30 border border-background-300/40 text-foreground-50 placeholder:text-foreground-600 outline-none transition-all duration-200 focus:border-primary-500/50 focus:ring-4 focus:ring-primary-500/10 focus:bg-background-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300"
                  >
                    <i className={`${showPassword ? 'ri-eye-off-line' : 'ri-eye-line'} text-sm`} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5 py-1">
                <button
                  type="button"
                  onClick={() => setRemember(!remember)}
                  className="relative w-4 h-4 rounded-md flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer"
                  style={{
                    background: remember ? 'oklch(var(--primary-500))' : 'transparent',
                    border: `1.5px solid ${remember ? 'oklch(var(--primary-500))' : 'oklch(var(--background-300))'}`,
                  }}
                >
                  {remember && <i className="ri-check-line text-[9px] text-white font-bold" />}
                </button>
                <span className="text-xs text-foreground-400 select-none">Remember me on this device</span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-xs font-bold uppercase tracking-wider rounded-xl transition-all duration-300 flex items-center justify-center gap-2 text-white bg-primary-500 hover:bg-primary-600 shadow-md shadow-primary-500/20 cursor-pointer active:scale-98"
              >
                {loading ? (
                  <>
                    <i className="ri-loader-4-line animate-spin text-sm" /> Signing in...
                  </>
                ) : (
                  <>
                    Sign In <i className="ri-arrow-right-line text-sm" />
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs mt-6 text-foreground-500">
              Don&apos;t have an account?{' '}
              <Link to="/auth/register" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors">
                Sign up <i className="ri-arrow-right-line text-[11px]" />
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}