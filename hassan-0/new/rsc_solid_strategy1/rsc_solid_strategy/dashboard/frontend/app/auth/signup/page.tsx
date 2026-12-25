'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

// Password strength calculator
function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['', '#ef4444', '#f59e0b', '#3b82f6', '#22c55e'];
  return { score, label: labels[score] || '', color: colors[score] || '' };
}

export default function SignupPage() {
  const { signup, oauthSimulateLogin } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [regEmail, setRegEmail] = useState('');
  const [regUser, setRegUser] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const pwStrength = getPasswordStrength(password);

  // Simulated OAuth states
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simProvider, setSimProvider] = useState<'google' | 'facebook'>('google');
  const [simEmail, setSimEmail] = useState('');
  const [simName, setSimName] = useState('');
  const [simError, setSimError] = useState('');
  const [simLoading, setSimLoading] = useState(false);

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const nameVal = fullName.trim();
    if (!nameVal || nameVal.length < 2) { setError('Full name must be at least 2 characters'); return; }
    const emailVal = email.trim().toLowerCase();
    if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) { setError('Please enter a valid email address'); return; }
    if (pwStrength.score < 2) { setError('Password is too weak. Add uppercase, numbers, or special characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    if (!termsAccepted) { setError('You must accept the Terms & Conditions'); return; }
    setLoading(true);
    try {
      const data = await signup(emailVal, null, nameVal, password, inviteCode);
      if (data?.status === 'pending_verification') {
        router.push(`/auth/verify-email?email=${encodeURIComponent(emailVal)}`);
      } else if (data?.status === 'pending_approval') {
        setRegEmail(emailVal);
        setRegUser(nameVal);
        setIsPending(true);
      } else {
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Signup failed';
      if (message.includes('OTP delivery failed')) {
        router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      setSimProvider('google');
      setSimEmail('');
      setSimName('');
      setSimError('');
      setShowSimulateModal(true);
      return;
    }
    const redirectUri = window.location.origin + '/auth/oauth-callback?provider=google';
    const nonce = Math.random().toString(36).substring(2, 15);
    const url = `https://accounts.google.com/o/oauth2/v2/auth?response_type=id_token&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=openid%20email%20profile&nonce=${nonce}`;
    window.location.href = url;
  };

  const handleFacebookLogin = () => {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || '';
    if (!appId) {
      setSimProvider('facebook');
      setSimEmail('');
      setSimName('');
      setSimError('');
      setShowSimulateModal(true);
      return;
    }
    const redirectUri = window.location.origin + '/auth/oauth-callback?provider=facebook';
    const url = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=email,public_profile`;
    window.location.href = url;
  };

  const handleSimulatedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimError('');
    setSimLoading(true);
    try {
      await oauthSimulateLogin(simEmail, simName, simProvider);
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Simulated OAuth login failed';
      setSimError(msg);
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <>
      <link rel="stylesheet" href="/assets/css/style.css" />
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" crossOrigin="anonymous" referrerPolicy="no-referrer" />
      <style>{`
        @keyframes spin { to{transform:rotate(360deg)} }
        .signup-shell {
          background: rgba(255, 255, 255, 0.8) !important;
          border: 1px solid rgba(226, 232, 240, 0.8) !important;
          box-shadow: 0 30px 70px rgba(15, 23, 42, 0.1) !important;
          backdrop-filter: blur(24px) !important;
          color: #0f172a !important;
        }
        .signup-form-panel {
          background: transparent !important;
          color: #0f172a !important;
        }
        .signup-form-panel h1 {
          color: #0f172a !important;
          font-weight: 800 !important;
        }
        .signup-form-panel .lead {
          color: #475569 !important;
        }
        .signup-form-panel .form-group label {
          color: #334155 !important;
          font-weight: 600 !important;
        }
        html body .signup-form-panel input.input {
          background: #ffffff !important;
          border: 1.5px solid #cbd5e1 !important;
          color: #0f172a !important;
          transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease !important;
        }
        html body .signup-form-panel input.input::placeholder {
          color: #94a3b8 !important;
        }
        html body .signup-form-panel input.input:hover {
          border-color: #1C9770 !important;
          background: #ffffff !important;
        }
        html body .signup-form-panel input.input:focus {
          border-color: #1C9770 !important;
          background: #ffffff !important;
          box-shadow: 0 0 0 4px rgba(28, 151, 112, 0.12) !important;
        }
        html body .signup-form-panel input.input:-webkit-autofill,
        html body .signup-form-panel input.input:-webkit-autofill:hover, 
        html body .signup-form-panel input.input:-webkit-autofill:focus, 
        html body .signup-form-panel input.input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
          -webkit-text-fill-color: #0f172a !important;
          transition: background-color 5000s ease-in-out 0s !important;
        }
        .signup-switch {
          color: #64748b !important;
        }
        .signup-switch .link {
          color: #1C9770 !important;
          font-weight: 600 !important;
        }
        .social-btn {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 12px;
          border-radius: 10px;
          background: #ffffff !important;
          border: 1.5px solid #e2e8f0 !important;
          color: #334155 !important;
          font-size: 13.5px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.25s;
          font-family: 'Inter', sans-serif;
        }
        .social-btn:hover {
          border-color: #1C9770 !important;
          background: rgba(28, 151, 112, 0.04) !important;
          box-shadow: 0 4px 12px rgba(28, 151, 112, 0.05) !important;
        }
        .signup-form-panel .btn-primary {
          background: linear-gradient(135deg, #1C9770 0%, #22B887 100%) !important;
          border: none !important;
          color: #ffffff !important;
          font-weight: 700 !important;
          transition: all 0.25s !important;
        }
        .signup-form-panel .btn-primary:hover {
          transform: translateY(-1px) !important;
          box-shadow: 0 8px 24px rgba(28, 151, 112, 0.25) !important;
        }
      `}</style>

      <div className="page signup-page" style={{ position: 'fixed', inset: 0, overflow: 'auto', fontFamily: "'Inter', sans-serif" }}>
        <main className="signup-shell">
          <section className="signup-showcase">
            <a className="logo" href="/">
              <img className="logo-image" src="/assets/images/solid_strategy.png" alt="Solid Strategy logo" />
              <span>SOLID STRATEGY<small>THE MARKET HOOD</small></span>
            </a>
            <div>
              <h1><i className="fa-solid fa-rocket"></i> Let's Get Started!</h1>
              <p>Deploy institutional-grade SMC strategies with real-time market analysis in minutes.</p>
            </div>
          </section>

          <section className="signup-form-panel">
            <a className="logo" href="/" aria-label="Solid Strategy home">
              <img className="logo-image auth-logo-image" src="/assets/images/solid_strategy.png" alt="Solid Strategy logo" />
            </a>

            {isPending ? (
              /* ── Verification Pending State ── */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '8px 0' }}>
                <div style={{ textAlign: 'center', padding: '28px 20px', borderRadius: 18, background: 'rgba(34,197,94,.05)', border: '1px solid rgba(34,197,94,.2)' }}>
                  <div style={{ fontSize: 48, marginBottom: 14, color: '#22c55e' }}>✓</div>
                  <h2 style={{ fontSize: 19, fontWeight: 900, color: '#22c55e', margin: '0 0 8px', letterSpacing: '-.01em' }}>Account Created</h2>
                  <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>Your OTP is ready. Verify it now to activate your account instantly.</p>
                </div>

                {[['Username', regUser], ['Contact', regEmail], ['Status', 'OTP verification required']].map(([l, v]) => (
                  <div key={l} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: 10, background: '#ffffff', border: '1px solid #cbd5e1' }}>
                    <span style={{ fontSize: 10, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.07em' }}>{l}</span>
                    <span style={{ fontSize: 12, color: l === 'Status' ? '#22c55e' : '#0f172a', fontWeight: 600 }}>{v}</span>
                  </div>
                ))}

                <Link href={`/auth/verify-email?email=${encodeURIComponent(regEmail)}`} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none', width: '100%' }}>
                  Verify OTP →
                </Link>
              </div>
            ) : (
              /* ── Form State ── */
              <>
                <h1><i className="fa-solid fa-user-plus"></i> Create Account</h1>
                <p className="lead">Fill in the details to start your trading journey.</p>

                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="signup-fullname"><i className="fa-solid fa-user" /> Full Name</label>
                    <input
                      className="input"
                      id="signup-fullname"
                      type="text"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      required
                      minLength={2}
                      placeholder="John Doe"
                      style={{ background: '#ffffff', color: '#0f172a' }}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-email"><i className="fa-solid fa-envelope"></i> Email Address</label>
                    <input
                      className="input"
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      style={{ background: '#ffffff', color: '#0f172a' }}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-password"><i className="fa-solid fa-lock"></i> Password</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        className="input"
                        id="signup-password"
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="Min 8 chars, uppercase, number, symbol"
                        style={{ paddingRight: 44, background: '#ffffff', color: '#0f172a' }}
                      />
                      <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(0,0,0,.28)', padding: '4px' }}>
                        {showPass
                          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" /><circle cx="12" cy="12" r="3" /></svg>
                        }
                      </button>
                    </div>
                    {password && (
                      <div style={{ marginTop: 6 }}>
                        <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                          {[1,2,3,4].map(i => (
                            <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= pwStrength.score ? pwStrength.color : '#e2e8f0', transition: 'background 0.3s' }} />
                          ))}
                        </div>
                        <span style={{ fontSize: 11, color: pwStrength.color, fontWeight: 600 }}>{pwStrength.label}</span>
                      </div>
                    )}
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-confirm"><i className="fa-solid fa-lock" /> Confirm Password</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        className="input"
                        id="signup-confirm"
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        required
                        placeholder="Repeat your password"
                        style={{ paddingRight: 44, background: '#ffffff', color: '#0f172a' }}
                      />
                      <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(0,0,0,.28)', padding: '4px' }}>
                        {showConfirm
                          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" /><circle cx="12" cy="12" r="3" /></svg>
                        }
                      </button>
                    </div>
                    {confirmPassword && password !== confirmPassword && (
                      <p style={{ fontSize: 11, color: '#ef4444', marginTop: 5 }}>⚠ Passwords do not match</p>
                    )}
                    {confirmPassword && password === confirmPassword && (
                      <p style={{ fontSize: 11, color: '#22c55e', marginTop: 5 }}>✓ Passwords match</p>
                    )}
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-invite"><i className="fa-solid fa-ticket"></i> Invite Code <span className="optional">(Optional)</span></label>
                    <input
                      className="input"
                      id="signup-invite"
                      type="text"
                      value={inviteCode}
                      onChange={e => setInviteCode(e.target.value)}
                      placeholder="Enter referral code"
                      style={{ background: '#ffffff', color: '#0f172a' }}
                    />
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: '#475569' }}>
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={e => setTermsAccepted(e.target.checked)}
                        style={{ width: 15, height: 15, accentColor: '#1C9770', cursor: 'pointer' }}
                      />
                      <span>I agree to the <a href="#" style={{ color: '#1C9770', textDecoration: 'underline', fontWeight: 600 }}>Terms &amp; Conditions</a></span>
                    </label>
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#b91c1c', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                      {error}
                    </div>
                  )}

                  <button className="btn btn-primary" type="submit" disabled={loading || !termsAccepted} style={{ width: '100%', opacity: !termsAccepted ? 0.6 : 1, transition: 'opacity 0.2s' }}>
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                          <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56" /></svg>
                          Creating Account…
                        </span>
                      : <><i className="fa-solid fa-user-plus"></i> Sign Up</>
                    }
                  </button>
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(0,0,0,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(0,0,0,.26)', fontWeight: 700, letterSpacing: '.07em' }}>OR SIGN UP WITH</span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(0,0,0,.06)' }} />
                </div>

                <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="social-btn"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    Google
                  </button>

                  <button
                    type="button"
                    onClick={handleFacebookLogin}
                    className="social-btn"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    Facebook
                  </button>
                </div>

                <p className="signup-switch">Already have an account? <Link className="link" href="/auth/login">Sign In</Link></p>
              </>
            )}
          </section>
        </main>

        {/* Simulated OAuth Modal */}
        {showSimulateModal && (
          <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(2, 5, 16, 0.85)',
            backdropFilter: 'blur(10px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            fontFamily: "'Inter', sans-serif"
          }}>
            <div style={{
              background: 'linear-gradient(170deg, #090f22 0%, #050a17 100%)',
              border: '1.5px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '420px',
              padding: '32px',
              position: 'relative',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.75)',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px'
            }}>
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowSimulateModal(false)}
                style={{
                  position: 'absolute',
                  top: '20px',
                  right: '20px',
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255, 255, 255, 0.35)',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '4px',
                  transition: 'color 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255, 255, 255, 0.35)'}
              >
                ✕
              </button>

              {/* Title & Provider Info */}
              <div style={{ textAlign: 'center', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
                  {simProvider === 'google' ? (
                    <div style={{
                      width: '54px', height: '54px', borderRadius: '50%',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1.5px solid rgba(255, 255, 255, 0.1)',
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                      </svg>
                    </div>
                  ) : (
                    <div style={{
                      width: '54px', height: '54px', borderRadius: '50%',
                      background: 'rgba(24, 119, 242, 0.1)',
                      border: '1.5px solid rgba(24, 119, 242, 0.25)',
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'center', color: '#1877F2'
                    }}>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </div>
                  )}
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 900, color: '#fff', letterSpacing: '-0.02em', marginBottom: '6px' }}>
                  {simProvider === 'google' ? 'Sign in with Google' : 'Sign in with Facebook'}
                </h2>
                <p style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.4)', fontWeight: 400 }}>
                  Enter your details to simulate secure {simProvider === 'google' ? 'Google' : 'Facebook'} authentication
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSimulatedSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: '7px', letterSpacing: '.08em', textTransform: 'uppercase' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={simEmail}
                    onChange={e => setSimEmail(e.target.value)}
                    placeholder={simProvider === 'google' ? 'username@gmail.com' : 'username@facebook.com'}
                    style={{
                      width: '100%', padding: '10px 14px', borderRadius: '8px',
                      background: 'rgba(255,255,255,0.04)', border: '1.5px solid rgba(255,255,255,0.08)',
                      color: '#f0f4ff', fontSize: '13.5px', outline: 'none', fontFamily: "'Inter', sans-serif"
                    }}
                    onFocus={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,.65)'; e.currentTarget.style.background = 'rgba(99,102,241,.07)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '10.5px', fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: '7px', letterSpacing: '.08em', textTransform: 'uppercase' }}>
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={simName}
                    onChange={e => setSimName(e.target.value)}
                    placeholder="John Doe"
                    style={{
                      width: '100%', padding: '10px 14px', borderRadius: '8px',
                      background: 'rgba(255,255,255,0.04)', border: '1.5px solid rgba(255, 255, 255, 0.08)',
                      color: '#f0f4ff', fontSize: '13.5px', outline: 'none', fontFamily: "'Inter', sans-serif"
                    }}
                    onFocus={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,.65)'; e.currentTarget.style.background = 'rgba(99,102,241,.07)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'; e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)'; }}
                  />
                </div>

                {/* Info Note */}
                <div style={{
                  padding: '10px 12px', borderRadius: '8px',
                  background: 'rgba(99, 102, 241, 0.06)',
                  border: '1.5px solid rgba(99, 102, 241, 0.15)',
                  fontSize: '11.5px', color: 'rgba(165, 180, 252, 0.85)',
                  lineHeight: '1.5'
                }}>
                  ℹ This will log you in instantly. Since this is a pre-verified social sign-in, OTP verification code is bypassed.
                </div>

                {simError && (
                  <div style={{
                    padding: '10px 14px', borderRadius: '8px',
                    background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)',
                    color: '#fca5a5', fontSize: '13px', fontWeight: 500,
                    display: 'flex', alignItems: 'center', gap: '8px'
                  }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {simError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={simLoading}
                  style={{
                    width: '100%', padding: '11px 20px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                    background: simProvider === 'google'
                      ? 'linear-gradient(135deg, #4285F4 0%, #34A853 100%)'
                      : 'linear-gradient(135deg, #1877F2 0%, #3b5998 100%)',
                    color: '#fff', fontSize: '14.5px', fontWeight: 700, letterSpacing: '.02em',
                    transition: 'all 0.25s', position: 'relative', overflow: 'hidden'
                  }}
                  onMouseEnter={(e) => {
                    if (!simLoading) {
                      e.currentTarget.style.transform = 'translateY(-1px)';
                      e.currentTarget.style.boxShadow = simProvider === 'google'
                        ? '0 10px 28px rgba(66,133,244,.4)'
                        : '0 10px 28px rgba(24,119,242,.4)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  {simLoading ? (
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px' }}>
                      <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M21 12a9 9 0 11-6.219-8.56" />
                      </svg>
                      Connecting…
                    </span>
                  ) : (
                    'Connect Account →'
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
