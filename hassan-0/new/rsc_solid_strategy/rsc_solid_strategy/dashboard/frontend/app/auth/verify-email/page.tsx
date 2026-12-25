'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; overflow: hidden; }
  @keyframes glow    { 0%,100%{box-shadow:0 0 24px rgba(59,130,246,.35)} 50%{box-shadow:0 0 48px rgba(59,130,246,.6)} }
  @keyframes spin    { to{transform:rotate(360deg)} }
  @keyframes float   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
  @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
  @keyframes fadeIn  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
  @keyframes blink   { 0%,100%{opacity:1} 50%{opacity:.2} }
  .ve-otp-box { display:flex; gap:8px; justify-content:center; }
  .ve-otp-digit { width:46px; height:54px; border-radius:10px; background:rgba(255,255,255,.04); border:1.5px solid rgba(255,255,255,.08); color:#f0f4ff; font-size:22px; font-weight:800; text-align:center; outline:none; font-family:'Inter',sans-serif; transition:all .2s; }
  .ve-otp-digit:focus { border-color:rgba(59,130,246,.7); background:rgba(59,130,246,.08); box-shadow:0 0 0 3px rgba(59,130,246,.15); }
  .ve-btn { width:100%; padding:14px; border-radius:10px; border:none; cursor:pointer; background:linear-gradient(135deg,#3b82f6,#2563eb); color:#fff; font-size:15px; font-weight:700; font-family:'Inter',sans-serif; transition:all .25s; }
  .ve-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 10px 28px rgba(59,130,246,.5); }
  .ve-btn:disabled { opacity:.55; cursor:not-allowed; }
`;

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email,     setEmail]      = useState('');
  const [otpDigits, setOtpDigits]  = useState(['', '', '', '', '', '']);
  const [error,     setError]      = useState('');
  const [success,   setSuccess]    = useState(false);
  const [loading,   setLoading]    = useState(false);
  const [mounted,   setMounted]    = useState(false);
  const [brandLogo, setBrandLogo]  = useState('');
  const [bName,     setBName]      = useState('Solid Strategy');
  const [bSub,      setBSub]       = useState('The Market Hood');
  const [isLocalhost, setIsLocalhost] = useState(false);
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
    setMounted(true);
    const emailParam = searchParams?.get('email') || '';
    if (emailParam) setEmail(emailParam);
    try {
      const l = localStorage.getItem('ss_logo_data'); if (l) setBrandLogo(l);
      const bn = localStorage.getItem('ss_brand_name'); if (bn) setBName(bn);
      const bs = localStorage.getItem('ss_brand_subtitle'); if (bs) setBSub(bs);
    } catch {}
    fetch('/api/v1/settings/branding').then(r => r.json()).then(d => {
      const b = d?.branding;
      if (b) {
        if (b.logoData) {
          setBrandLogo(b.logoData);
          try { localStorage.setItem('ss_logo_data', b.logoData); } catch {}
        }
        if (b.brandName) {
          setBName(b.brandName);
          try { localStorage.setItem('ss_brand_name', b.brandName); } catch {}
        }
        if (b.brandSubtitle) {
          setBSub(b.brandSubtitle);
          try { localStorage.setItem('ss_brand_subtitle', b.brandSubtitle); } catch {}
        }
      }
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
      <style>{STYLES}</style>
      <div style={{ position: 'fixed', inset: 0, display: 'flex', fontFamily: "'Inter',sans-serif", background: '#020510', overflow: 'hidden' }}>

        {/* ═══ LEFT Panel ═══════════════════════════════════════════════════════ */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0, background: 'linear-gradient(135deg,#03080f,#06090f)' }}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(59,130,246,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(59,130,246,.03) 1px,transparent 1px)', backgroundSize: '48px 48px' }} />
          <div style={{ position: 'absolute', top: '25%', left: '35%', width: 450, height: 450, borderRadius: '50%', background: 'radial-gradient(circle,rgba(59,130,246,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />

          {/* Top brand */}
          <div style={{ position: 'relative', zIndex: 10, padding: '22px 32px', display: 'flex', alignItems: 'center', gap: 12 }}>
            {brandLogo
              ? <img src={brandLogo} alt="Logo" style={{ height: 38, width: 'auto', maxWidth: 52, objectFit: 'contain', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,.5))' }} />
              : <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#3b82f6,#2563eb)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(59,130,246,.4)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 17l4-8 4 4 4-6 4 10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
            }
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fff' }}>{bName}</div>
              <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,.35)', fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>{bSub}</div>
            </div>
          </div>

          {/* Center */}
          <div style={{ flex: 1, position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 56px 60px', opacity: mounted ? 1 : 0, transition: 'opacity .6s' }}>
            <div style={{ marginBottom: 32, animation: 'float 4s ease-in-out infinite' }}>
              <div style={{ width: 88, height: 88, borderRadius: 24, background: 'linear-gradient(135deg,rgba(59,130,246,.15),rgba(37,99,235,.1))', border: '1px solid rgba(59,130,246,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 40px rgba(59,130,246,.15)' }}>
                {/* Envelope icon */}
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
                  <rect x="2" y="4" width="20" height="16" rx="2" stroke="url(#gve)" strokeWidth="1.8"/>
                  <path d="M22 7l-10 7L2 7" stroke="url(#gve)" strokeWidth="1.8" strokeLinecap="round"/>
                  <defs><linearGradient id="gve" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse"><stop stopColor="#60a5fa"/><stop offset="1" stopColor="#3b82f6"/></linearGradient></defs>
                </svg>
              </div>
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(59,130,246,.85)', letterSpacing: '.13em', textTransform: 'uppercase', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 1.5, background: 'rgba(59,130,246,.7)', display: 'inline-block' }} />
              {isPhone ? 'Phone Verification' : 'Email Verification'}
            </div>
            <h1 style={{ fontSize: 'clamp(28px,3.2vw,46px)', fontWeight: 900, color: '#fff', lineHeight: 1.1, letterSpacing: '-.03em', marginBottom: 16 }}>
              Verify Your<br />
              <span style={{ background: 'linear-gradient(90deg,#3b82f6,#60a5fa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                {isPhone ? 'Phone.' : 'Email.'}
              </span>
            </h1>
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.38)', maxWidth: 360, lineHeight: 1.75, marginBottom: 36 }}>
              {isPhone 
                ? 'A 6-digit verification code has been sent to your phone number via SMS. Enter it on the right to activate your account.' 
                : 'A 6-digit verification code has been sent to your inbox. Enter it on the right to activate your account.'}
            </p>

            {/* Info boxes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 320 }}>
              {[
                { icon: '📬', t: isPhone ? 'Check your SMS text messages' : 'Check your inbox and spam folder' },
                { icon: '⏳', t: 'OTP expires in 10 minutes' },
                { icon: '🔒', t: 'Your account will be active after verification' },
              ].map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.05)' }}>
                  <span style={{ fontSize: 16 }}>{s.icon}</span>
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
          padding: '32px 40px', position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -100, right: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(59,130,246,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -100, left: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(37,99,235,.07) 0%,transparent 70%)', pointerEvents: 'none' }} />

          <div style={{ width: '100%', position: 'relative', animation: mounted ? 'slideIn .5s ease both' : 'none' }}>

            {success ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18, animation: 'fadeIn .4s ease both' }}>
                <div style={{ padding: '28px 24px', borderRadius: 18, background: 'rgba(34,197,94,.05)', border: '1px solid rgba(34,197,94,.2)' }}>
                  <div style={{ fontSize: 52, marginBottom: 14 }}>✅</div>
                  <h2 style={{ fontSize: 20, fontWeight: 900, color: '#22c55e', margin: '0 0 8px' }}>
                    {isPhone ? 'Phone Verified!' : 'Email Verified!'}
                  </h2>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.5)', lineHeight: 1.6 }}>
                    {isPhone 
                      ? 'Your phone number has been verified successfully. Your account is now active and ready.' 
                      : 'Your email has been verified successfully. Your account is now active and ready.'}
                  </p>
                </div>
                <Link href="/auth/login" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px', borderRadius: 10, textDecoration: 'none', background: 'linear-gradient(135deg,#3b82f6,#2563eb)', color: '#fff', fontSize: 14, fontWeight: 700, boxShadow: '0 8px 24px rgba(59,130,246,.4)' }}>
                  Go to Sign In →
                </Link>
              </div>
            ) : (
              <>
                <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
                  <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-.02em', marginBottom: 6 }}>
                    {isPhone ? 'Verify Your Phone' : 'Verify Your Email'}
                  </h1>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.38)', fontWeight: 400 }}>
                    Code sent to <span style={{ color: 'rgba(255,255,255,.6)', fontWeight: 600 }}>{email || 'your email/phone'}</span>
                  </p>
                </div>



                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 10, letterSpacing: '.08em', textTransform: 'uppercase' }}>Enter 6-Digit OTP</label>
                    <div className="ve-otp-box" onPaste={handleOtpPaste}>
                      {otpDigits.map((d, i) => (
                        <input key={i} id={`ve-otp-${i}`} type="text" inputMode="numeric" maxLength={1} value={d} className="ve-otp-digit"
                          onChange={e => handleOtpChange(i, e.target.value)}
                          onKeyDown={e => handleOtpKeyDown(i, e)}
                        />
                      ))}
                    </div>
                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,.25)', marginTop: 8, textAlign: 'center' }}>{isPhone ? 'Check your messages — you can paste the code directly' : 'Check your inbox — you can paste the code directly'}</p>
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {error}
                    </div>
                  )}

                  <button type="submit" disabled={loading} className="ve-btn">
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                          <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                          Verifying…
                        </span>
                      : (isPhone ? 'Verify Phone →' : 'Verify Email →')
                    }
                  </button>
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,.18)', fontWeight: 700, letterSpacing: '.07em' }}>OR</span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                </div>

                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading || loading}
                  style={{
                    width: '100%', padding: '13px 20px', borderRadius: 10,
                    background: 'rgba(255,255,255,.03)', border: '1.5px solid rgba(255,255,255,.07)',
                    color: 'rgba(255,255,255,.5)', fontSize: 13, fontWeight: 600,
                    cursor: 'pointer', transition: 'all .25s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(59,130,246,.35)'; e.currentTarget.style.color = '#fff'; e.currentTarget.style.background = 'rgba(59,130,246,.08)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,.07)'; e.currentTarget.style.color = 'rgba(255,255,255,.5)'; e.currentTarget.style.background = 'rgba(255,255,255,.03)'; }}
                >
                  {resendLoading ? 'Sending...' : 'Resend Verification Code'}
                </button>

                {resendMessage && (
                  <p style={{ fontSize: 12, color: '#34d399', textAlign: 'center', marginTop: 10, fontWeight: 500 }}>{resendMessage}</p>
                )}

                <div style={{ textAlign: 'center', marginTop: 20 }}>
                  <Link href="/auth/login" style={{ fontSize: 12, color: 'rgba(255,255,255,.3)', textDecoration: 'none', fontWeight: 600 }}>← Back to Sign In</Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#020510' }} />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
