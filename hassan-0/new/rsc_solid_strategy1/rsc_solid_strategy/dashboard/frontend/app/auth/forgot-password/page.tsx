'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const trimmed = email.trim();
      if (!trimmed) { setError('Please enter your email address'); setLoading(false); return; }
      if (!trimmed.includes('@')) {
        // Allow phone numbers through, only validate email-like inputs
        if (trimmed.startsWith('+') === false) {
          const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRe.test(trimmed)) { setError('Please enter a valid email address'); setLoading(false); return; }
        }
      }
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Failed' }));
        throw new Error(err.detail || 'Failed');
      }
      await res.json();
      setSuccess(true);
      setTimeout(() => {
        router.push(`/auth/reset-password?email=${encodeURIComponent(email.trim())}`);
      }, 2000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed';
      if (message.includes('OTP delivery failed')) {
        setSuccess(true);
        setTimeout(() => {
          router.push(`/auth/reset-password?email=${encodeURIComponent(email.trim())}`);
        }, 800);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const isPhoneInput = email && !email.includes('@');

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

      <div className="page signup-page signin-page" style={{ position: 'fixed', inset: 0, overflow: 'auto', fontFamily: "'Inter', sans-serif" }}>
        <main className="signup-shell">
          <section className="signup-showcase signin-showcase">
            <a className="logo" href="/">
              <img className="logo-image" src="/assets/images/solid_strategy.png" alt="Solid Strategy logo" />
              <span>SOLID STRATEGY<small>THE MARKET HOOD</small></span>
            </a>
            <div>
              <h1><i className="fa-solid fa-lock"></i> Account Recovery</h1>
              <p>Enter your email or phone number and we'll send you a secure OTP code to reset your password instantly.</p>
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
                  <div style={{ fontSize: 52, marginBottom: 14, color: '#22c55e' }}>🔑</div>
                  <h2 style={{ fontSize: 20, fontWeight: 900, color: '#22c55e', margin: '0 0 8px' }}>OTP Sent!</h2>
                  <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.6 }}>
                    A 6-digit OTP code has been sent to your {isPhoneInput ? 'phone' : 'email'}. Check your inbox / messages.
                  </p>
                </div>
                <p style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <svg style={{ animation: 'spin .8s linear infinite' }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56" /></svg>
                  Redirecting to reset screen…
                </p>
              </div>
            ) : (
              /* ── Form State ── */
              <>
                <h1><i className="fa-solid fa-unlock-keyhole"></i> Reset Password</h1>
                <p className="lead">Enter email or phone number to receive an OTP code</p>

                <form onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="forgot-email"><i className="fa-solid fa-envelope"></i> Email or Phone Number</label>
                    <input
                      className="input"
                      id="forgot-email"
                      type="text"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      style={{ background: '#ffffff', color: '#0f172a' }}
                    />
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#b91c1c', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                      {error}
                    </div>
                  )}

                  <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%' }}>
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                          <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56" /></svg>
                          Sending OTP…
                        </span>
                      : 'Send OTP Code →'
                    }
                  </button>
                </form>

                <p className="signup-switch" style={{ marginTop: 24 }}>
                  Remember it?{' '}
                  <Link className="link" href="/auth/login">Sign In</Link>
                </p>
              </>
            )}
          </section>
        </main>
      </div>
    </>
  );
}
