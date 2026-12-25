'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email,     setEmail]      = useState('');
  const [otpDigits, setOtpDigits]  = useState(['', '', '', '', '', '']);
  const [error,     setError]      = useState('');
  const [success,   setSuccess]    = useState(false);
  const [loading,   setLoading]    = useState(false);
  const isPhone = email && !email.includes('@');

  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  const handleResend = async () => {
    if (!email) {
      setError('Contact identifier is missing. Please sign up again.');
      return;
    }
    setResendLoading(true);
    setError('');
    setResendMessage('');
    setOtpDigits(['', '', '', '', '', '']);
    setTimeout(() => {
      const firstInput = document.getElementById('ve-otp-0');
      if (firstInput) (firstInput as HTMLInputElement).focus();
    }, 50);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Resend failed' }));
        throw new Error(err.detail || 'Resend failed');
      }
      setResendMessage('✓ A new verification code has been sent successfully.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Resend failed');
    } finally {
      setResendLoading(false);
    }
  };

  useEffect(() => {
    const emailParam = searchParams?.get('email') || '';
    if (emailParam) setEmail(emailParam);
  }, [searchParams]);

  const otpValue = otpDigits.join('');

  const handleOtpChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    if (digit && idx < 5) {
      const el = document.getElementById(`ve-otp-${idx + 1}`);
      if (el) (el as HTMLInputElement).focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      const el = document.getElementById(`ve-otp-${idx - 1}`);
      if (el) (el as HTMLInputElement).focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text) { setOtpDigits(prev => prev.map((_, i) => text[i] || '')); e.preventDefault(); }
  };

  const doVerify = async (otp: string) => {
    setError(''); setLoading(true);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/verify-email`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token: otp.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Verification failed' }));
        const detail = err.detail;
        let msg = 'Verification failed';
        if (typeof detail === 'string') msg = detail;
        else if (Array.isArray(detail)) msg = detail.map((e: any) => e.msg ? e.msg.replace('Value error, ', '') : JSON.stringify(e)).join(', ');
        else if (detail && typeof detail === 'object') msg = detail.message || JSON.stringify(detail);
        throw new Error(msg);
      }
      setSuccess(true);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'Verification failed'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpValue.length !== 6) { setError('Please enter the complete 6-digit OTP code'); return; }
    await doVerify(otpValue);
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
        .signup-switch {
          color: #64748b !important;
        }
        .signup-switch .link {
          color: #1C9770 !important;
          font-weight: 600 !important;
        }
        .signup-form-panel .btn-primary {
          background: linear-gradient(135deg, #1C9770 0%, #22B887 100%) !important;
          border: none !important;
          color: #ffffff !important;
          font-weight: 700 !important;
          transition: all 0.25s !important;
        }
        .signup-form-panel .btn-primary:hover:not(:disabled) {
          transform: translateY(-1px) !important;
          box-shadow: 0 8px 24px rgba(28, 151, 112, 0.25) !important;
        }
        .ve-otp-box { display:flex; gap:8px; justify-content:flex-start; margin-bottom: 15px; }
        .ve-otp-digit { width:50px; height:60px; border-radius:10px; background:#ffffff !important; border:1.5px solid #cbd5e1 !important; color:#0f172a !important; font-size:24px; font-weight:800; text-align:center; outline:none; transition:border-color 0.2s ease, box-shadow 0.2s ease; }
        .ve-otp-digit:focus { border-color:#1C9770 !important; box-shadow:0 0 0 4px rgba(28, 151, 112, 0.12) !important; }
      `}</style>

      <div className="page signup-page signin-page" style={{ position: 'fixed', inset: 0, overflow: 'auto', fontFamily: "'Inter', sans-serif" }}>
        <main className="signup-shell">
          <section className="signup-showcase signin-showcase">
            <a className="logo" href="/">
              <img className="logo-image" src="/assets/images/solid_strategy.png" alt="Solid Strategy logo" />
              <span>SOLID STRATEGY<small>THE MARKET HOOD</small></span>
            </a>
            <div>
              <h1><i className="fa-solid fa-shield-halved"></i> Security Verification</h1>
              <p>We've sent a 6-digit OTP code to verify your identity and protect your account.</p>
            </div>
          </section>

          <section className="signup-form-panel">
            <a className="logo" href="/" aria-label="Solid Strategy home">
              <img className="logo-image auth-logo-image" src="/assets/images/solid_strategy.png" alt="Solid Strategy logo" />
            </a>

            {success ? (
              /* ── Success State ── */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center' }}>
                <div style={{ padding: '28px 24px', borderRadius: 18, background: 'rgba(34,197,94,.05)', border: '1px solid rgba(34,197,94,.2)' }}>
                  <div style={{ fontSize: 52, marginBottom: 14, color: '#22c55e' }}>✅</div>
                  <h2 style={{ fontSize: 20, fontWeight: 900, color: '#22c55e', margin: '0 0 8px' }}>
                    {isPhone ? 'Phone Verified!' : 'Email Verified!'}
                  </h2>
                  <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
                    {isPhone 
                      ? 'Your phone number has been verified successfully. Your account is now active and ready.' 
                      : 'Your email has been verified successfully. Your account is now active and ready.'}
                  </p>
                </div>
                <Link href="/auth/login" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none' }}>
                  Go to Sign In →
                </Link>
              </div>
            ) : (
              /* ── Form State ── */
              <>
                <h1><i className="fa-solid fa-envelope-circle-check"></i> {isPhone ? 'Verify Phone' : 'Verify Email'}</h1>
                <p className="lead">Code sent to <strong>{email || 'your email/phone'}</strong></p>

                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label style={{ display: 'block', marginBottom: 12 }}><i className="fa-solid fa-key"></i> Enter 6-Digit OTP</label>
                    <div className="ve-otp-box" onPaste={handleOtpPaste}>
                      {otpDigits.map((d, i) => (
                        <input key={i} id={`ve-otp-${i}`} type="text" inputMode="numeric" maxLength={1} value={d} className="ve-otp-digit"
                          onChange={e => handleOtpChange(i, e.target.value)}
                          onKeyDown={e => handleOtpKeyDown(i, e)}
                        />
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#b91c1c', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {error}
                    </div>
                  )}

                  {resendMessage && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(34,197,94,.08)', border: '1px solid rgba(34,197,94,.22)', color: '#15803d', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                      {resendMessage}
                    </div>
                  )}

                  <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', marginBottom: 16 }}>
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                          <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                          Verifying…
                        </span>
                      : (isPhone ? 'Verify Phone →' : 'Verify Email →')
                    }
                  </button>

                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendLoading || loading}
                    className="btn"
                    style={{
                      width: '100%',
                      background: '#ffffff',
                      border: '1.5px solid #e2e8f0',
                      color: '#475569',
                      fontWeight: 600,
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    onMouseEnter={(e) => {
                      if (!resendLoading && !loading) {
                        e.currentTarget.style.borderColor = '#1C9770';
                        e.currentTarget.style.color = '#1C9770';
                        e.currentTarget.style.background = 'rgba(28, 151, 112, 0.04)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.color = '#475569';
                      e.currentTarget.style.background = '#ffffff';
                    }}
                  >
                    {resendLoading ? 'Sending...' : 'Resend Code'}
                  </button>
                </form>

                <p className="signup-switch" style={{ marginTop: 24, textAlign: 'center' }}>
                  <Link className="link" href="/auth/login">← Back to Sign In</Link>
                </p>
              </>
            )}
          </section>
        </main>
      </div>
    </>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#ffffff' }} />}>
      <VerifyEmailContent />
    </Suspense>
  );
}

