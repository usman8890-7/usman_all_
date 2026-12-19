import { useState, useEffect, useRef, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getOAuthScopes, loginUser, extractUserAvatar } from '@/hooks/useUserPlan';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import supabase from '@/lib/supabase';

const OAUTH_CALLBACK = `${window.location.origin}/auth/callback`;

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1" style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] right-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2" style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
      <div className="absolute top-[40%] left-[30%] w-[300px] h-[300px] rounded-full blur-[100px] pointer-events-none animate-float-line-3" style={{ background: 'oklch(var(--secondary-500)/0.03)' }} />
    </>
  );
}

const socialProviders = [
  {
    id: 'google',
    label: 'Google',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
      </svg>
    ),
  },
  {
    id: 'github',
    label: 'GitHub',
    icon: (
      <svg className="w-4 h-4 shrink-0 fill-current text-foreground-50" viewBox="0 0 24 24">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
      </svg>
    ),
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    icon: (
      <svg className="w-4 h-4 shrink-0 fill-current text-[#0A66C2]" viewBox="0 0 24 24">
        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
      </svg>
    ),
  },
  {
    id: 'twitter',
    label: 'Twitter',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0 fill-current text-foreground-50" viewBox="0 0 24 24">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    ),
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState('');
  const [error, setError] = useState(() => {
    // Show OAuth error if redirected back from /auth/callback with an error
    const urlError = new URLSearchParams(window.location.search).get('error');
    return urlError ? decodeURIComponent(urlError) : '';
  });

  useEffect(() => {
    const prefillEmail = sessionStorage.getItem('ss_login_prefill_email');
    const prefillPassword = sessionStorage.getItem('ss_login_prefill_password');
    if (prefillEmail) {
      setEmail(prefillEmail);
      sessionStorage.removeItem('ss_login_prefill_email');
    }
    if (prefillPassword) {
      setPassword(prefillPassword);
      sessionStorage.removeItem('ss_login_prefill_password');
    }
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (!password.trim()) { setError('Please enter your password.'); return; }
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) {
        const msg = authError.message?.toLowerCase() || '';
        if (msg.includes('invalid') || msg.includes('credentials') || msg.includes('wrong')) {
          setError('Incorrect email or password. Please check your credentials or reset your password.');
        } else if (msg.includes('email not confirmed')) {
          setError('Your email has not been verified yet. Please check your inbox.');
        } else if (msg.includes('rate limit') || msg.includes('too many')) {
          setError('Too many attempts. Please wait a few minutes before trying again.');
        } else {
          setError(authError.message || 'Sign-in failed. Please try again.');
        }
        setLoading(false);
        return;
      }

      const dest = redirectTo ? decodeURIComponent(redirectTo) : '/app/dashboard';

      if (data?.session?.user?.id) {
        const uid = data.session.user.id;

        // Check if user requires 2FA authentication
        const [{ data: aal }, { data: factors }] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
        ]);

        let has2FA = (aal?.currentLevel === 'aal1' && aal?.nextLevel === 'aal2') ||
                     !!factors?.totp?.some(f => f.status === 'verified');

        if (!has2FA) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('two_factor_enabled')
            .eq('id', uid)
            .single();
          if (profile?.two_factor_enabled) {
            has2FA = true;
          }
        }

        if (has2FA) {
          localStorage.setItem(`ss_2fa_configured_${uid}`, 'true');
          localStorage.setItem('ss_2fa_configured', 'true');
          const savedMethod = localStorage.getItem(`ss_2fa_method_${uid}`);
          if (savedMethod) {
            localStorage.setItem('ss_2fa_preferred_method', savedMethod);
          }
          navigate(`/auth/two-factor?redirect=${encodeURIComponent(dest)}`, { replace: true });
          return;
        }

        // If 2FA is not enabled, populate profile state and navigate straight to destination
        const platformAvatar = extractUserAvatar(data.session.user);
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name,current_plan,account_type,avatar_url')
          .eq('id', uid)
          .single();

        const resolvedAvatar = profile?.avatar_url || platformAvatar || null;
        loginUser(
          data.session.user.email || '',
          profile?.full_name || data.session.user.user_metadata?.full_name || 'Trader',
          (profile?.current_plan || 'free') as any,
          (profile?.account_type || 'individual') as any,
          resolvedAvatar
        );

        navigate(dest, { replace: true });
        return;
      }

      navigate(dest, { replace: true });
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: string) => {
    setOauthLoading(provider);
    setError('');
    const providerObj = socialProviders.find(s => s.id === provider);
    const providerLabel = providerObj ? providerObj.label : provider;
    try {
      const providersToTry = provider === 'linkedin' 
        ? ['linkedin_oidc', 'linkedin'] 
        : [provider];

      const callbackUrl = redirectTo
        ? `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`
        : OAUTH_CALLBACK;

      let lastErrorMsg = '';

      for (const p of providersToTry) {
        const scopes = getOAuthScopes(p);
        const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
          provider: p as any,
          options: {
            redirectTo: callbackUrl,
            skipBrowserRedirect: true,
            ...(scopes ? { scopes } : {}),
          },
        });

        if (oauthError) {
          lastErrorMsg = oauthError.message;
          continue;
        }

        if (data?.url) {
          try {
            const res = await fetch(data.url, { method: 'GET', redirect: 'manual' });
            if (res.status === 400) {
              const json = await res.json().catch(() => ({}));
              lastErrorMsg = json.msg || json.error_description || 'Provider is not enabled';
              continue;
            }
          } catch {
            // Ignore CORS error on redirect check and proceed to navigate
          }
          window.location.href = data.url;
          return;
        }
      }

      setError(`${providerLabel} sign-in is not enabled in your Supabase project settings (${lastErrorMsg}). Please enable ${providerLabel} under Supabase Dashboard -> Authentication -> Providers.`);
      setOauthLoading('');
    } catch (err: any) {
      setError(err.message || 'OAuth sign-in failed.');
      setOauthLoading('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-10" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />
      <AuthThemeToggle />

      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 animate-fade-in"
          style={{ background: 'oklch(var(--background-50)/0.95)', backdropFilter: 'blur(12px)' }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: 'oklch(var(--primary-500)/0.08)', border: '1px solid oklch(var(--primary-500)/0.2)' }}>
            <i className="ri-loader-4-line animate-spin text-2xl text-primary-400" />
          </div>
          <p className="text-[18px] font-bold text-foreground-50">Signing you in…</p>
        </div>
      )}

      <div className="w-full max-w-[1240px] flex rounded-3xl relative z-10 my-auto">
        {/* Left Branding */}
        <div className="hidden lg:flex flex-col justify-between w-[50%] shrink-0 p-10 xl:p-14" style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
          <div>
            <Logo size="lg" className="mb-16" />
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
                Join 50,000+ traders using AI to automate strategies. Secured with enterprise-grade MFA and passkey authentication.
              </p>
            </div>
          </div>
          <div className="space-y-3 max-w-[440px]">
            {[
              { icon: 'ri-fingerprint-line', color: 'primary', title: 'Passkey & Biometric Auth', desc: 'Sign in with Face ID, fingerprint, or Windows Hello' },
              { icon: 'ri-shield-keyhole-line', color: 'accent', title: 'TOTP Two-Factor Auth', desc: 'Authenticator app + recovery code protection' },
              { icon: 'ri-google-line', color: 'secondary', title: 'Multi-Provider SSO', desc: 'Google, GitHub, LinkedIn & Twitter OAuth' },
            ].map(f => (
              <div key={f.title} className="flex items-center gap-3.5 p-3.5 rounded-2xl"
                style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-${f.color}-500/10`}>
                  <i className={`${f.icon} text-base text-${f.color}-400`} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-foreground-50">{f.title}</div>
                  <div className="text-[11px] text-foreground-500">{f.desc}</div>
                </div>
              </div>
            ))}
            <div className="flex gap-4 pt-2">
              {[{ value: '50K+', label: 'Active Traders' }, { value: '$2.8B', label: 'Monthly Volume' }, { value: '68.4%', label: 'Avg. Win Rate' }].map(s => (
                <div key={s.label} className="flex-1 p-3.5 rounded-2xl"
                  style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
                  <div className="text-[22px] font-bold font-heading text-foreground-50 mb-0.5">{s.value}</div>
                  <div className="text-[11px] text-foreground-500 font-medium">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="flex-1 flex items-center justify-center p-8 lg:p-12 xl:p-14">
          <div className="w-full max-w-[400px]">
            <div className="lg:hidden text-center mb-10 flex justify-center">
              <Logo size="md" className="mb-8" />
            </div>

            <div className="mb-8">
              <h2 className="text-[32px] font-bold mb-2 tracking-tight font-heading text-foreground-50">Welcome back</h2>
              <p className="text-[14px] text-foreground-400">Sign in to access your trading workspace.</p>
            </div>

            {/* OAuth Buttons */}
            <div className="grid grid-cols-2 gap-2.5 mb-6">
              {socialProviders.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleOAuth(s.id)}
                  disabled={oauthLoading !== ''}
                  className="relative flex items-center justify-center gap-2.5 w-full py-2.5 px-3 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer border border-background-200/60 hover:border-primary-500/40 hover:bg-background-100/90 active:scale-[0.98] shadow-xs group disabled:opacity-60"
                  style={{
                    background: 'oklch(var(--background-100)/0.7)',
                    color: 'oklch(var(--foreground-100))',
                  }}
                >
                  {oauthLoading === s.id ? (
                    <i className="ri-loader-4-line animate-spin text-sm text-primary-400" />
                  ) : (
                    s.icon
                  )}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>

            <div className="relative flex items-center justify-center my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-background-200/50" />
              </div>
              <div className="relative px-3 text-[11px] font-semibold uppercase tracking-wider text-foreground-500 bg-background-50">or</div>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-[20px] flex items-start gap-3 text-[13px] animate-slide-up"
                style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                <span className="leading-relaxed">
                  {error}
                  {(error.toLowerCase().includes('incorrect') || error.toLowerCase().includes('password')) && (
                    <> — <Link to="/auth/forgot-password" className="underline underline-offset-2 font-semibold hover:opacity-80">Reset password</Link></>
                  )}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-semibold text-foreground-200 mb-2">Email</label>
                <div className="relative group">
                  <i className="ri-mail-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors group-focus-within:text-primary-400" />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="name@company.com" autoComplete="email" required
                    className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-full transition-all duration-200 outline-none"
                    style={{ background: 'oklch(var(--background-100))', border: '1.5px solid oklch(var(--background-200)/0.6)', color: 'oklch(var(--foreground-50))' }}
                    onFocus={e => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.12)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.6)'; e.currentTarget.style.boxShadow = 'none'; }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[13px] font-semibold text-foreground-200">Password</label>
                  <Link to="/auth/forgot-password" className="text-[12px] text-primary-400 hover:text-primary-300 transition-colors font-medium">Forgot password?</Link>
                </div>
                <div className="relative group">
                  <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors group-focus-within:text-primary-400" />
                  <input type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="Enter your password"
                    autoComplete="current-password" required
                    name="password"
                    className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-full transition-all duration-200 outline-none"
                    style={{ background: 'oklch(var(--background-100))', border: '1.5px solid oklch(var(--background-200)/0.6)', color: 'oklch(var(--foreground-50))' }}
                    onFocus={e => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.12)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.6)'; e.currentTarget.style.boxShadow = 'none'; }} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300">
                    <i className={`${showPassword ? 'ri-eye-line' : 'ri-eye-off-line'} text-base`} />
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading}
                className="w-full py-3 text-[14px] font-semibold rounded-full transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:shadow-primary-500/20 active:scale-[0.99]"
                style={{ background: loading ? 'oklch(var(--primary-600))' : 'oklch(var(--primary-500))', color: '#fff', opacity: loading ? 0.7 : 1 }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'oklch(var(--primary-600))'; }}
                onMouseLeave={e => { if (!loading) e.currentTarget.style.background = 'oklch(var(--primary-500))'; }}>
                {loading ? <><i className="ri-loader-4-line animate-spin" />Signing in…</> : <>Sign In <i className="ri-arrow-right-line" /></>}
              </button>
            </form>

            <p className="text-center text-[13px] mt-8 text-foreground-400">
              Don&apos;t have an account?{' '}
              <button type="button" onClick={() => navigate('/auth/register?plan=trial')}
                className="text-primary-400 hover:text-primary-300 font-semibold transition-colors bg-transparent border-none p-0 cursor-pointer outline-none inline-flex items-center gap-0.5">
                Start free trial <i className="ri-arrow-right-up-line text-[14px]" />
              </button>
            </p>

            <p className="text-center text-[11px] mt-4 text-foreground-500">
              By continuing, you agree to{' '}
              <Link to="/legal/terms" className="underline underline-offset-2 hover:text-foreground-300">Terms</Link>
              {' '}&amp;{' '}
              <Link to="/legal/privacy" className="underline underline-offset-2 hover:text-foreground-300">Privacy</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}