'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email,    setEmail]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [success,  setSuccess]  = useState(false);
  const [mounted,  setMounted]  = useState(false);
  const [brandLogo, setBrandLogo] = useState('');
  const [bName,     setBName]      = useState('Solid Strategy');
  const [bSub,      setBSub]       = useState('The Market Hood');

  useEffect(() => {
    setMounted(true);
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
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${API_BASE}/api/v1/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({ detail: 'Failed' })); throw new Error(err.detail || 'Failed'); }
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
    }
    finally { setLoading(false); }
  };

  const isPhoneInput = email && !email.includes('@');

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; overflow: hidden; }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow    { 0%,100%{box-shadow:0 0 24px rgba(99,102,241,.35)} 50%{box-shadow:0 0 48px rgba(99,102,241,.6)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes float   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
        @keyframes pulse   { 0%,100%{opacity:1} 50%{opacity:.5} }
        @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
        .fp-input { width:100%; padding:13px 16px; border-radius:10px; background:rgba(255,255,255,.04); border:1.5px solid rgba(255,255,255,.08); color:#f0f4ff; font-size:14px; outline:none; font-family:'Inter',sans-serif; transition:all .2s; }
        .fp-input:focus { border-color:rgba(99,102,241,.65); background:rgba(99,102,241,.07); box-shadow:0 0 0 3px rgba(99,102,241,.15); }
        .fp-input::placeholder { color:rgba(255,255,255,.2); }
        .fp-btn { width:100%; padding:14px; border-radius:10px; border:none; cursor:pointer; background:linear-gradient(135deg,#5b5ef4,#7c3aed); color:#fff; font-size:15px; font-weight:700; font-family:'Inter',sans-serif; transition:all .25s; }
        .fp-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 10px 28px rgba(91,94,244,.5); }
        .fp-btn:disabled { opacity:.55; cursor:not-allowed; }
      `}</style>

      <div style={{ position: 'fixed', inset: 0, display: 'flex', fontFamily: "'Inter',sans-serif", background: '#020510', overflow: 'hidden' }}>

        {/* ═══ LEFT — Visual Panel ═══════════════════════════════════════════ */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0, background: 'linear-gradient(135deg,#04060f 0%,#080f1e 100%)' }}>

          {/* Animated grid */}
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(99,102,241,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(99,102,241,.04) 1px,transparent 1px)', backgroundSize: '48px 48px' }} />

          {/* Radial glows */}
          <div style={{ position: 'absolute', top: '30%', left: '40%', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle,rgba(99,102,241,.1) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: '10%', left: '10%', width: 250, height: 250, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,.07) 0%,transparent 70%)', pointerEvents: 'none' }} />

          {/* Top logo */}
          <div style={{ position: 'relative', zIndex: 10, padding: '22px 32px', display: 'flex', alignItems: 'center', gap: 12 }}>
            {brandLogo
              ? <img src={brandLogo} alt="Logo" style={{ height: 38, width: 'auto', maxWidth: 52, objectFit: 'contain', filter: 'drop-shadow(0 2px 8px rgba(0,0,0,.5))' }} />
              : <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#5b5ef4,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'glow 3s ease-in-out infinite' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 17l4-8 4 4 4-6 4 10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
            }
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fff', letterSpacing: '-.01em' }}>{bName}</div>
              <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,.35)', fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>{bSub}</div>
            </div>
          </div>

          {/* Center content */}
          <div style={{ flex: 1, position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 56px 60px', opacity: mounted ? 1 : 0, transition: 'opacity .6s' }}>
            {/* Lock icon — big + animated */}
            <div style={{ marginBottom: 32, animation: 'float 4s ease-in-out infinite' }}>
              <div style={{
                width: 88, height: 88, borderRadius: 24,
                background: 'linear-gradient(135deg,rgba(91,94,244,.2),rgba(124,58,237,.15))',
                border: '1px solid rgba(99,102,241,.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 0 40px rgba(99,102,241,.2)',
              }}>
                <svg width="44" height="44" viewBox="0 0 24 24" fill="none">
                  <rect x="3" y="11" width="18" height="11" rx="2" stroke="url(#lg1)" strokeWidth="1.8"/>
                  <path d="M7 11V7a5 5 0 0110 0v4" stroke="url(#lg1)" strokeWidth="1.8" strokeLinecap="round"/>
                  <circle cx="12" cy="16" r="1.5" fill="url(#lg1)"/>
                  <defs>
                    <linearGradient id="lg1" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#818cf8"/><stop offset="1" stopColor="#a78bfa"/>
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>

            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(99,102,241,.85)', letterSpacing: '.13em', textTransform: 'uppercase', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 1.5, background: 'rgba(99,102,241,.7)', display: 'inline-block' }} />
              Account Recovery
            </div>

            <h1 style={{ fontSize: 'clamp(28px,3.2vw,46px)', fontWeight: 900, color: '#fff', lineHeight: 1.1, letterSpacing: '-.03em', marginBottom: 16 }}>
              Forgot Your<br />
              <span style={{ background: 'linear-gradient(90deg,#6366f1,#a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Password?
              </span>
            </h1>

            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.38)', maxWidth: 360, lineHeight: 1.75, marginBottom: 40 }}>
              No worries. Enter your registered email or phone number and we'll send you a secure OTP code to reset your password instantly.
            </p>

            {/* Steps */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 320 }}>
              {[
                { n: '1', t: 'Enter your registered email or phone number' },
                { n: '2', t: 'Receive a 6-digit OTP code' },
                { n: '3', t: 'Enter OTP and set your new password' },
              ].map(s => (
                <div key={s.n} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.05)' }}>
                  <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg,#5b5ef4,#7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 11, fontWeight: 800, color: '#fff' }}>{s.n}</div>
                  <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,.55)', fontWeight: 500 }}>{s.t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ═══ RIGHT — Form Panel ═══════════════════════════════════════════════ */}
        <div style={{
          width: 'clamp(380px, 28vw, 460px)', flexShrink: 0,
          background: 'linear-gradient(170deg,#080f20,#050a17)',
          borderLeft: '1px solid rgba(255,255,255,.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '32px 40px', position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -100, right: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(91,94,244,.12) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -100, left: -100, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,.08) 0%,transparent 70%)', pointerEvents: 'none' }} />

          <div style={{ width: '100%', position: 'relative', animation: mounted ? 'slideIn .5s ease both' : 'none' }}>

            {success ? (
              /* ── Success State ── */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, textAlign: 'center', animation: 'fadeIn .4s ease both' }}>
                <div style={{ padding: '28px 24px', borderRadius: 18, background: 'rgba(34,197,94,.05)', border: '1px solid rgba(34,197,94,.2)' }}>
                  <div style={{ fontSize: 52, marginBottom: 14 }}>🔑</div>
                  <h2 style={{ fontSize: 20, fontWeight: 900, color: '#22c55e', margin: '0 0 8px' }}>OTP Sent!</h2>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.5)', lineHeight: 1.6 }}>
                    A 6-digit OTP code has been sent to your {isPhoneInput ? 'phone' : 'email'}. Check your inbox / messages.
                  </p>
                </div>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <svg style={{ animation: 'spin .8s linear infinite' }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                  Redirecting to reset screen…
                </p>
              </div>
            ) : (
              <>
                <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
                  <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-.02em', marginBottom: 6 }}>Reset Password</h1>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.38)', fontWeight: 400 }}>Enter email or phone number to receive an OTP code</p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 7, letterSpacing: '.08em', textTransform: 'uppercase' }}>Email or Phone Number</label>
                    <input id="forgot-email" type="text" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com or +1234567890" className="fp-input" />
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      {error}
                    </div>
                  )}

                  <button id="forgot-submit-btn" type="submit" disabled={loading} className="fp-btn" style={{ marginTop: 4 }}>
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                          <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
                          Sending OTP…
                        </span>
                      : 'Send OTP Code →'
                    }
                  </button>
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '22px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,.18)', fontWeight: 700, letterSpacing: '.07em' }}>REMEMBER IT?</span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                </div>

                <Link href="/auth/login" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px', borderRadius: 10, textDecoration: 'none', background: 'rgba(255,255,255,.03)', border: '1.5px solid rgba(255,255,255,.07)', color: 'rgba(255,255,255,.6)', fontSize: 14, fontWeight: 600, transition: 'all .25s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,.4)'; e.currentTarget.style.color = '#fff'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,.07)'; e.currentTarget.style.color = 'rgba(255,255,255,.6)'; }}
                >
                  ← Back to Sign In
                </Link>

                <p style={{ textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,.12)', marginTop: 20 }}>© 2025 Solid Strategy · The Market Hood</p>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
