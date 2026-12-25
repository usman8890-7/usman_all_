'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

// ── Shared style tag ──────────────────────────────────────────────────────────
const SHARED_STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; overflow: hidden; }
  @keyframes fadeIn  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
  @keyframes glow    { 0%,100%{box-shadow:0 0 24px rgba(16,185,129,.35)} 50%{box-shadow:0 0 48px rgba(16,185,129,.6)} }
  @keyframes spin    { to{transform:rotate(360deg)} }
  @keyframes float   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
  @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
  .rp-input { width:100%; padding:13px 16px; border-radius:10px; background:rgba(255,255,255,.04); border:1.5px solid rgba(255,255,255,.08); color:#f0f4ff; font-size:14px; outline:none; font-family:'Inter',sans-serif; transition:all .2s; }
  .rp-input:focus { border-color:rgba(16,185,129,.65); background:rgba(16,185,129,.07); box-shadow:0 0 0 3px rgba(16,185,129,.15); }
  .rp-input::placeholder { color:rgba(255,255,255,.2); }
  .rp-btn { width:100%; padding:14px; border-radius:10px; border:none; cursor:pointer; background:linear-gradient(135deg,#10b981,#059669); color:#fff; font-size:15px; font-weight:700; font-family:'Inter',sans-serif; transition:all .25s; }
  .rp-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 10px 28px rgba(16,185,129,.5); }
  .rp-btn:disabled { opacity:.55; cursor:not-allowed; }
  .otp-box { display:flex; gap:8px; justify-content:center; }
  .otp-digit { width:46px; height:54px; border-radius:10px; background:rgba(255,255,255,.04); border:1.5px solid rgba(255,255,255,.08); color:#f0f4ff; font-size:22px; font-weight:800; text-align:center; outline:none; font-family:'Inter',sans-serif; transition:all .2s; }
  .otp-digit:focus { border-color:rgba(16,185,129,.7); background:rgba(16,185,129,.08); box-shadow:0 0 0 3px rgba(16,185,129,.15); }
`;

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email,           setEmail]          = useState('');
  const [otpDigits,       setOtpDigits]      = useState(['', '', '', '', '', '']);
  const [password,        setPassword]       = useState('');
  const [confirmPassword, setConfirmPassword]= useState('');
  const [showPass,        setShowPass]       = useState(false);
  const [showConfirm,     setShowConfirm]    = useState(false);
  const [loading,         setLoading]        = useState(false);
  const [error,           setError]          = useState('');
  const [success,         setSuccess]        = useState(false);
  const [mounted,         setMounted]        = useState(false);
  const [brandLogo,       setBrandLogo]      = useState('');
  const [otpVerified,     setOtpVerified]    = useState(false);
  const [isLocalhost,     setIsLocalhost]    = useState(false);

  useEffect(() => {
    setMounted(true);
    const emailParam = searchParams?.get('email') || searchParams?.get('phone') || searchParams?.get('identifier') || '';
    if (emailParam) setEmail(emailParam);
    try { const l = localStorage.getItem('ss_logo_data'); if (l) setBrandLogo(l); } catch {}
    fetch('/api/v1/settings/branding').then(r => r.json()).then(d => {
      const logo = d?.branding?.logoData || '';
      if (logo) { setBrandLogo(logo); try { localStorage.setItem('ss_logo_data', logo); } catch {} }
    }).catch(() => {});

    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168.')) {
        setIsLocalhost(true);
      }
    }
  }, [searchParams]);

  const otpValue = otpDigits.join('');

  const handleOtpChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = digit;
    setOtpDigits(next);
    if (digit && idx < 5) {
      const el = document.getElementById(`otp-${idx + 1}`);
      if (el) (el as HTMLInputElement).focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      const el = document.getElementById(`otp-${idx - 1}`);
      if (el) (el as HTMLInputElement).focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (text) {
      setOtpDigits(prev => prev.map((_, i) => text[i] || ''));
      e.preventDefault();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!email) { setError('Email/Phone is missing'); return; }
    if (otpValue.length !== 6) { setError('Please enter the complete 6-digit OTP'); return; }
    setLoading(true);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/verify-reset-otp`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otpValue.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Failed to verify OTP' }));
        const detail = err.detail;
        let msg = 'Failed to verify OTP';
        if (typeof detail === 'string') msg = detail;
        else if (Array.isArray(detail)) msg = detail.map((e: any) => e.msg ? e.msg.replace('Value error, ', '') : JSON.stringify(e)).join(', ');
        else if (detail && typeof detail === 'object') msg = detail.message || JSON.stringify(detail);
        throw new Error(msg);
      }
      setOtpVerified(true);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'Failed to verify OTP'); }
    finally { setLoading(false); }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); return; }
    if (!email) { setError('Email/Phone is missing'); return; }
    if (otpValue.length !== 6) { setError('Please enter the complete 6-digit OTP'); return; }
    setLoading(true);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otpValue.trim(), new_password: password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Failed' }));
        const detail = err.detail;
        let msg = 'Failed';
        if (typeof detail === 'string') msg = detail;
        else if (Array.isArray(detail)) msg = detail.map((e: any) => e.msg ? e.msg.replace('Value error, ', '') : JSON.stringify(e)).join(', ');
        else if (detail && typeof detail === 'object') msg = detail.message || JSON.stringify(detail);
        throw new Error(msg);
      }
      setSuccess(true);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setLoading(false); }
  };

  return (
    <>
      <style>{SHARED_STYLES}</style>
      <div style={{ position: 'fixed', inset: 0, display: 'flex', fontFamily: "'Inter',sans-serif", background: '#020510', overflow: 'hidden' }}>

        {/* ═══ LEFT Panel ═══════════════════════════════════════════════════════ */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0, background: 'linear-gradient(135deg,#03080f,#06100e)' }}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(16,185,129,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(16,185,129,.03) 1px,transparent 1px)', backgroundSize: '48px 48px' }} />
          <div style={{ position: 'absolute', top: '25%', left: '35%', width: 450, height: 450, borderRadius: '50%', background: 'radial-gradient(circle,rgba(16,185,129,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />

          {/* Top brand */}
          <div style={{ position: 'relative', zIndex: 10, padding: '22px 32px', display: 'flex', alignItems: 'center', gap: 12 }}>
            {brandLogo
              ? <img src={brandLogo} alt="Logo" style={{ height: 38, width: 'auto', maxWidth: 52, objectFit: 'contain', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,.5))' }} />
              : <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#10b981,#059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(16,185,129,.4)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 17l4-8 4 4 4-6 4 10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
            }
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>Solid Strategy</div>
              <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,.35)', fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>The Market Hood</div>
            </div>
          </div>

          {/* Center hero */}
          <div style={{ flex: 1, position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 56px 60px', opacity: mounted ? 1 : 0, transition: 'opacity .6s' }}>
            <div style={{ marginBottom: 32, animation: 'float 4s ease-in-out infinite' }}>
              <div style={{ width: 88, height: 88, borderRadius: 24, background: 'linear-gradient(135deg,rgba(16,185,129,.15),rgba(5,150,105,.1))', border: '1px solid rgba(16,185,129,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 40px rgba(16,185,129,.15)' }}>
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
                  <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" stroke="url(#g2)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  <defs><linearGradient id="g2" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse"><stop stopColor="#34d399"/><stop offset="1" stopColor="#10b981"/></linearGradient></defs>
                </svg>
              </div>
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(16,185,129,.85)', letterSpacing: '.13em', textTransform: 'uppercase', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 1.5, background: 'rgba(16,185,129,.7)', display: 'inline-block' }} />
              Secure Password Reset
            </div>

            <h1 style={{ fontSize: 'clamp(28px,3.2vw,46px)', fontWeight: 900, color: '#fff', lineHeight: 1.1, letterSpacing: '-.03em', marginBottom: 16 }}>
              Set Your New<br />
              <span style={{ background: 'linear-gradient(90deg,#10b981,#34d399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Password.
              </span>
            </h1>
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.38)', maxWidth: 360, lineHeight: 1.75, marginBottom: 36 }}>
              Enter the 6-digit OTP code sent to your email or phone number, then choose a strong new password for your account.
            </p>

            {/* Security tips */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 320 }}>
              {[
                { icon: '🔢', t: 'Enter OTP from your inbox / messages' },
                { icon: '🔒', t: 'Use at least 8 characters with mixed case' },
                { icon: '⚡', t: 'Password reset is instant and secure' },
              ].map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.05)' }}>
                  <span style={{ fontSize: 17 }}>{s.icon}</span>
                  <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,.55)', fontWeight: 500 }}>{s.t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ═══ RIGHT Panel ════════════════════════════════════════════════════════ */}
        <div style={{
          width: 'clamp(380px, 28vw, 460px)', flexShrink: 0,
          background: 'linear-gradient(170deg,#080f20,#050a17)',
          borderLeft: '1px solid rgba(255,255,255,.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '24px 40px', position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -100, right: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(16,185,129,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -100, left: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(5,150,105,.07) 0%,transparent 70%)', pointerEvents: 'none' }} />

          <div style={{ width: '100%', position: 'relative', overflowY: 'auto', maxHeight: 'calc(100vh - 48px)', scrollbarWidth: 'none', animation: mounted ? 'slideIn .5s ease both' : 'none' }}>

            {success ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18, animation: 'fadeIn .4s ease both' }}>
                <div style={{ padding: '28px 24px', borderRadius: 18, background: 'rgba(16,185,129,.05)', border: '1px solid rgba(16,185,129,.2)' }}>
                  <div style={{ fontSize: 52, marginBottom: 14 }}>🎉</div>
                  <h2 style={{ fontSize: 20, fontWeight: 900, color: '#10b981', margin: '0 0 8px' }}>Password Reset!</h2>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.5)', lineHeight: 1.6 }}>Your password has been successfully updated. You can now sign in with your new password.</p>
                </div>
                <Link href="/auth/login" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', borderRadius: 10, textDecoration: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontSize: 14, fontWeight: 700, boxShadow: '0 8px 24px rgba(16,185,129,.4)' }}>
                  Sign In Now →
                </Link>
              </div>
            ) : (
              <>
                <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
                  <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-.02em', marginBottom: 6 }}>Reset Password</h1>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.38)', fontWeight: 400 }}>OTP sent to <span style={{ color: 'rgba(255,255,255,.55)' }}>{email || 'your email/phone'}</span></p>
                </div>

                <form onSubmit={otpVerified ? handleResetPassword : handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {!otpVerified ? (
                    <>
                      {/* OTP Boxes */}
                      <div>
                        <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 10, letterSpacing: '.08em', textTransform: 'uppercase' }}>6-Digit OTP Code</label>
                        <div className="otp-box" onPaste={handleOtpPaste}>
                          {otpDigits.map((d, i) => (
                            <input key={i} id={`otp-${i}`} type="text" inputMode="numeric" maxLength={1} value={d} className="otp-digit"
                              onChange={e => handleOtpChange(i, e.target.value)}
                              onKeyDown={e => handleOtpKeyDown(i, e)}
                            />
                          ))}
                        </div>
                        <p style={{ fontSize: 11, color: 'rgba(255,255,255,.25)', marginTop: 6, textAlign: 'center' }}>Check your inbox / messages</p>
                      </div>

                      {error && (
                        <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                          {error}
                        </div>
                      )}

                      <button type="submit" disabled={loading} className="rp-btn" style={{ marginTop: 4 }}>
                        {loading
                          ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                              <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                              Verifying OTP…
                            </span>
                          : 'Verify OTP →'
                        }
                      </button>
                    </>
                  ) : (
                    <>
                      {/* OTP Verified Toast */}
                      <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(16,185,129,.08)', border: '1px solid rgba(16,185,129,.22)', color: '#34d399', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                        OTP verified! Now enter your new password.
                      </div>

                      {/* New Password */}
                      <div>
                        <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 7, letterSpacing: '.08em', textTransform: 'uppercase' }}>New Password</label>
                        <div style={{ position: 'relative' }}>
                          <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required placeholder="Minimum 8 characters" className="rp-input" style={{ paddingRight: 44 }} />
                          <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,.3)', padding: 4, transition: 'color .2s' }} onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,.7)')} onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,.3)')}>
                            {showPass ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round"/><circle cx="12" cy="12" r="3"/></svg>}
                          </button>
                        </div>
                      </div>

                      {/* Confirm Password */}
                      <div>
                        <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 7, letterSpacing: '.08em', textTransform: 'uppercase' }}>Confirm Password</label>
                        <div style={{ position: 'relative' }}>
                          <input type={showConfirm ? 'text' : 'password'} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required placeholder="Repeat new password" className="rp-input" style={{ paddingRight: 44 }} />
                          <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,.3)', padding: 4, transition: 'color .2s' }} onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,.7)')} onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,.3)')}>
                            {showConfirm ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round"/><circle cx="12" cy="12" r="3"/></svg>}
                          </button>
                        </div>
                        {password && confirmPassword && password !== confirmPassword && (
                          <p style={{ fontSize: 11, color: '#f87171', marginTop: 5 }}>⚠ Passwords do not match</p>
                        )}
                        {password && confirmPassword && password === confirmPassword && (
                          <p style={{ fontSize: 11, color: '#34d399', marginTop: 5 }}>✓ Passwords match</p>
                        )}
                      </div>

                      {error && (
                        <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                          {error}
                        </div>
                      )}

                      <button type="submit" disabled={loading} className="rp-btn" style={{ marginTop: 4 }}>
                        {loading
                          ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                              <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                              Resetting…
                            </span>
                          : 'Set New Password →'
                        }
                      </button>
                    </>
                  )}
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,.18)', fontWeight: 700, letterSpacing: '.07em' }}>OR</span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                </div>

                <Link href="/auth/forgot-password" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px', borderRadius: 10, textDecoration: 'none', background: 'rgba(255,255,255,.03)', border: '1.5px solid rgba(255,255,255,.07)', color: 'rgba(255,255,255,.5)', fontSize: 13, fontWeight: 600, transition: 'all .25s', marginBottom: 8 }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(16,185,129,.35)'; e.currentTarget.style.color = '#fff'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,.07)'; e.currentTarget.style.color = 'rgba(255,255,255,.5)'; }}
                >
                  Resend OTP Code
                </Link>
                <Link href="/auth/login" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px', textDecoration: 'none', color: 'rgba(255,255,255,.3)', fontSize: 12, fontWeight: 600 }}>
                  ← Back to Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#020510' }} />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
