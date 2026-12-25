'use client';

import { Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

// ── Candlestick data ──────────────────────────────────────────────────────────
function generateCandles(n: number) {
  const out = [];
  let p = 44000 + Math.random() * 8000;
  for (let i = 0; i < n; i++) {
    const d = (Math.random() - 0.47) * 900;
    const o = p, c = p + d;
    const h = Math.max(o, c) + Math.random() * 350;
    const l = Math.min(o, c) - Math.random() * 350;
    out.push({ o, c, h, l });
    p = c;
  }
  return out;
}

// ── Ticker pairs ──────────────────────────────────────────────────────────────
const TICKERS = [
  { sym: 'BTC/USDT', price: '$67,842', chg: '+2.41%', up: true },
  { sym: 'ETH/USDT', price: '$3,521', chg: '+1.83%', up: true },
  { sym: 'SOL/USDT', price: '$182.4', chg: '+5.22%', up: true },
  { sym: 'BNB/USDT', price: '$412.5', chg: '-0.34%', up: false },
  { sym: 'XRP/USDT', price: '$0.624', chg: '+3.11%', up: true },
  { sym: 'AVAX/USDT', price: '$38.91', chg: '+4.65%', up: true },
  { sym: 'DOT/USDT', price: '$7.84', chg: '+1.22%', up: true },
  { sym: 'LINK/USDT', price: '$14.32', chg: '-0.88%', up: false },
];

function LoginPageContent() {
  const { login, oauthSimulateLogin } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [brandLogo, setBrandLogo] = useState<string>('');

  // Simulated OAuth states
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simProvider, setSimProvider] = useState<'google' | 'facebook'>('google');
  const [simEmail, setSimEmail] = useState('');
  const [simName, setSimName] = useState('');
  const [simError, setSimError] = useState('');
  const [simLoading, setSimLoading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const candlesRef = useRef(generateCandles(80));
  const offsetRef = useRef(0);

  const getPostLoginPath = useCallback(() => {
    const next = searchParams.get('next') || '/dashboard';
    if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/auth/')) {
      return '/dashboard';
    }
    return next;
  }, [searchParams]);

  // Load branding logo: first from localStorage (instant), then from public API (authoritative)
  useEffect(() => {
    setMounted(true);
    // 1. Immediate: try localStorage
    try {
      const cached = localStorage.getItem('ss_logo_data');
      if (cached) setBrandLogo(cached);
    } catch { }
    // 2. Authoritative: fetch from public backend API (no auth needed)
    fetch('/api/v1/settings/branding')
      .then(r => r.json())
      .then(data => {
        const logo = data?.branding?.logoData || data?.branding?.logo_data || '';
        if (logo) {
          setBrandLogo(logo);
          try { localStorage.setItem('ss_logo_data', logo); } catch { }
        }
      })
      .catch(() => { }); // silent fail — fallback to localStorage / default icon
  }, []);

  // ── Live candlestick chart ──────────────────────────────────────────────────
  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.offsetWidth;
    const H = canvas.offsetHeight;
    ctx.clearRect(0, 0, W, H);

    // Deep dark bg
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#020510');
    bg.addColorStop(1, '#060c1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(99,102,241,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const y = (H / 10) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let i = 0; i <= 16; i++) {
      const x = (W / 16) * i;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }

    const candles = candlesRef.current;
    const cW = 12, gap = 5, step = cW + gap;
    const visible = Math.floor(W / step) + 3;
    const startIdx = Math.floor(offsetRef.current / step) % candles.length;
    const pixOff = offsetRef.current % step;

    const slice = Array.from({ length: visible + 2 }, (_, i) => candles[(startIdx + i) % candles.length]);
    const prices = slice.flatMap(c => [c.h, c.l]);
    const minP = Math.min(...prices), maxP = Math.max(...prices);
    const rng = (maxP - minP) || 1;
    const padT = H * 0.14, padB = H * 0.1;
    const toY = (p: number) => padT + ((maxP - p) / rng) * (H - padT - padB);

    // MA ribbon
    const maPoints: [number, number][] = slice.map((_, i) => {
      const s = slice.slice(Math.max(0, i - 9), i + 1);
      const ma = s.reduce((a, c) => a + (c.o + c.c) / 2, 0) / s.length;
      return [i * step - pixOff + cW / 2, toY(ma)];
    });
    const gradMA = ctx.createLinearGradient(0, 0, W, 0);
    gradMA.addColorStop(0, 'rgba(99,102,241,0.15)');
    gradMA.addColorStop(0.5, 'rgba(99,102,241,0.5)');
    gradMA.addColorStop(1, 'rgba(139,92,246,0.15)');
    ctx.beginPath();
    ctx.strokeStyle = gradMA;
    ctx.lineWidth = 1.5;
    maPoints.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Candles
    slice.forEach((c, i) => {
      const x = i * step - pixOff;
      const bull = c.c >= c.o;
      const wick = bull ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.6)';
      const body = bull ? 'rgba(34,197,94,0.8)' : 'rgba(239,68,68,0.8)';

      // Wick
      ctx.strokeStyle = wick; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + cW / 2, toY(c.h));
      ctx.lineTo(x + cW / 2, toY(c.l));
      ctx.stroke();

      // Body
      const bTop = toY(Math.max(c.o, c.c));
      const bH = Math.max(2, Math.abs(toY(c.o) - toY(c.c)));
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.roundRect(x + 1, bTop, cW - 2, bH, 2);
      ctx.fill();
    });

    // Edge fades
    const fadeL = ctx.createLinearGradient(0, 0, 60, 0);
    fadeL.addColorStop(0, '#020510'); fadeL.addColorStop(1, 'transparent');
    ctx.fillStyle = fadeL; ctx.fillRect(0, 0, 60, H);

    const fadeR = ctx.createLinearGradient(W - 80, 0, W, 0);
    fadeR.addColorStop(0, 'transparent'); fadeR.addColorStop(1, '#020510');
    ctx.fillStyle = fadeR; ctx.fillRect(W - 80, 0, 80, H);

    const fadeTop = ctx.createLinearGradient(0, 0, 0, 60);
    fadeTop.addColorStop(0, '#020510'); fadeTop.addColorStop(1, 'transparent');
    ctx.fillStyle = fadeTop; ctx.fillRect(0, 0, W, 60);

    const fadeBtm = ctx.createLinearGradient(0, H - 60, 0, H);
    fadeBtm.addColorStop(0, 'transparent'); fadeBtm.addColorStop(1, '#020510');
    ctx.fillStyle = fadeBtm; ctx.fillRect(0, H - 60, W, 60);

    offsetRef.current += 0.25;
    animRef.current = requestAnimationFrame(drawChart);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize = () => {
      canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1);
      canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1);
      ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
    };
    resize();
    window.addEventListener('resize', resize);
    animRef.current = requestAnimationFrame(drawChart);
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener('resize', resize); };
  }, [drawChart]);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      await login(email, password);
      router.push(getPostLoginPath());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      if (msg.startsWith('EMAIL_NOT_VERIFIED')) {
        router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
      } else setError(msg);
    } finally { setLoading(false); }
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
      router.push(getPostLoginPath());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Simulated OAuth login failed';
      setSimError(msg);
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; overflow: hidden; }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow    { 0%,100%{box-shadow:0 0 24px rgba(99,102,241,.35),0 0 48px rgba(99,102,241,.12)} 50%{box-shadow:0 0 40px rgba(99,102,241,.6),0 0 80px rgba(99,102,241,.25)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes ticker  { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
        @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
        .ss-input {
          width:100%; padding:10px 14px; border-radius:8px;
          background:rgba(255,255,255,0.04); border:1.5px solid rgba(255,255,255,0.08);
          color:#f0f4ff; font-size:13.5px; outline:none; font-family:'Inter',sans-serif;
          transition:border-color .2s, background .2s, box-shadow .2s;
        }
        .ss-input:focus { border-color:rgba(99,102,241,.65); background:rgba(99,102,241,.07); box-shadow:0 0 0 3px rgba(99,102,241,.15); }
        .ss-input::placeholder { color:rgba(255,255,255,.2); }
        .ss-btn {
          width:100%; padding:11px 20px; border-radius:8px; border:none; cursor:pointer;
          background:linear-gradient(135deg,#5b5ef4 0%,#7c3aed 100%);
          color:#fff; font-size:14.5px; font-weight:700; letter-spacing:.02em; font-family:'Inter',sans-serif;
          transition:all .25s; position:relative; overflow:hidden;
        }
        .ss-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 10px 28px rgba(91,94,244,.5); }
        .ss-btn:disabled { opacity:.55; cursor:not-allowed; }
        .ss-btn::after { content:''; position:absolute; inset:0; background:linear-gradient(to right,transparent,rgba(255,255,255,.08),transparent); }
        .eye-btn { position:absolute; right:12px; top:50%; transform:translateY(-50%); background:none; border:none; cursor:pointer; color:rgba(255,255,255,.28); padding:4px; transition:color .2s; }
        .eye-btn:hover { color:rgba(255,255,255,.7); }
        .ticker-row { display:flex; gap:0; animation:ticker 36s linear infinite; white-space:nowrap; }
        .ghost-btn { width:100%; padding:11px; border-radius:8px; background:rgba(255,255,255,.03); border:1.5px solid rgba(255,255,255,.07); color:rgba(255,255,255,.6); font-size:13.5px; font-weight:600; font-family:'Inter',sans-serif; cursor:pointer; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px; transition:all .25s; }
        .ghost-btn:hover { border-color:rgba(99,102,241,.4); color:#fff; background:rgba(99,102,241,.07); }
        .ss-scroll {
          overflow-y: auto;
          max-height: calc(100vh - 48px);
          padding-right: 6px;
          width: 100%;
        }
        .ss-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .ss-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.01);
          border-radius: 10px;
        }
        .ss-scroll::-webkit-scrollbar-thumb {
          background: rgba(99, 102, 241, 0.25);
          border-radius: 10px;
        }
        .ss-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(99, 102, 241, 0.45);
        }
      `}</style>

      <div style={{
        position: 'fixed', inset: 0,
        display: 'flex', fontFamily: "'Inter', sans-serif",
        background: '#020510', overflow: 'hidden',
      }}>

        {/* ══ LEFT — Live Chart Panel ══════════════════════════════════════════ */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
          <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

          {/* Top nav */}
          <div style={{ position: 'relative', zIndex: 10, padding: '22px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Brand — top-left nav */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {brandLogo ? (
                <img src={brandLogo} alt="Logo" style={{
                  height: 38, width: 'auto', maxWidth: 52,
                  objectFit: 'contain', flexShrink: 0,
                  filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.5))',
                }} />
              ) : (
                <div style={{
                  width: 38, height: 38, borderRadius: 10,
                  background: 'linear-gradient(135deg,#5b5ef4,#7c3aed)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, animation: 'glow 3s ease-in-out infinite',
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M3 17l4-8 4 4 4-6 4 10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em', lineHeight: 1.25 }}>Solid Strategy</div>
                <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,.4)', fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase', lineHeight: 1 }}>The Market Hood</div>
              </div>
            </div>

            {/* Live indicator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, background: 'rgba(34,197,94,.08)', border: '1px solid rgba(34,197,94,.25)', borderRadius: 20, padding: '5px 12px' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 8px #22c55e', display: 'inline-block', animation: 'glow 2s infinite' }} />
              <span style={{ fontSize: 10.5, fontWeight: 700, color: '#22c55e', letterSpacing: '.07em' }}>LIVE MARKETS</span>
            </div>
          </div>

          {/* Hero text — center */}
          <div style={{
            flex: 1, position: 'relative', zIndex: 10,
            display: 'flex', flexDirection: 'column', justifyContent: 'center',
            padding: '0 52px 60px',
            opacity: mounted ? 1 : 0, transition: 'opacity .7s ease',
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(99,102,241,.85)', letterSpacing: '.13em', textTransform: 'uppercase', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 32, height: 1.5, background: 'rgba(99,102,241,.7)', display: 'inline-block' }} />
              AI-Powered Trading Intelligence
            </div>

            <h1 style={{ fontSize: 'clamp(34px,3.8vw,56px)', fontWeight: 900, color: '#fff', lineHeight: 1.08, letterSpacing: '-0.03em', marginBottom: 18 }}>
              Trade Smarter.<br />
              <span style={{ background: 'linear-gradient(90deg,#6366f1,#a78bfa,#22c55e)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Win Bigger.
              </span>
            </h1>

            <p style={{ fontSize: 15, color: 'rgba(255,255,255,.4)', maxWidth: 420, lineHeight: 1.75, marginBottom: 44, fontWeight: 400 }}>
              Institutional-grade SMC strategy engine with real-time market analysis, automated execution, and intelligent risk management.
            </p>

            {/* Stats */}
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              {[
                { v: '94.7%', l: 'Signal Accuracy', c: '#22c55e' },
                { v: '+31.2%', l: 'Avg Monthly ROI', c: '#6366f1' },
                { v: '1,200+', l: 'Active Traders', c: '#f59e0b' },
              ].map(s => (
                <div key={s.l} style={{
                  background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)',
                  borderRadius: 14, padding: '14px 20px', backdropFilter: 'blur(8px)',
                  animation: 'fadeIn .5s ease both',
                }}>
                  <div style={{ fontSize: 22, fontWeight: 900, color: s.c, letterSpacing: '-0.02em' }}>{s.v}</div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,.35)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.07em', marginTop: 4 }}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Ticker bar */}
          <div style={{ position: 'relative', zIndex: 10, background: 'rgba(0,0,0,.45)', backdropFilter: 'blur(12px)', borderTop: '1px solid rgba(255,255,255,.05)', padding: '9px 0', overflow: 'hidden' }}>
            <div style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <div className="ticker-row">
                {[...TICKERS, ...TICKERS].map((t, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 22px', borderRight: '1px solid rgba(255,255,255,.06)' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,.55)' }}>{t.sym}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#fff' }}>{t.price}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, color: t.up ? '#22c55e' : '#ef4444' }}>{t.chg}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ══ RIGHT — Login Card ═══════════════════════════════════════════════ */}
        <div style={{
          width: 'clamp(380px, 28vw, 460px)', flexShrink: 0,
          background: 'linear-gradient(170deg,#080f20 0%,#050a17 100%)',
          borderLeft: '1px solid rgba(255,255,255,.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '32px 40px', position: 'relative', overflow: 'hidden',
        }}>
          {/* BG glows */}
          <div style={{ position: 'absolute', top: -120, right: -120, width: 320, height: 320, borderRadius: '50%', background: 'radial-gradient(circle,rgba(91,94,244,.14) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -120, left: -120, width: 320, height: 320, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,.09) 0%,transparent 70%)', pointerEvents: 'none' }} />

          {/* Card */}
          <div className="ss-scroll" style={{
            position: 'relative',
            animation: mounted ? 'slideIn .5s ease both' : 'none',
          }}>

            {/* Card Header */}
            <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
              <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-.02em', marginBottom: 6 }}>Welcome Back</h1>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,.38)', fontWeight: 400 }}>Sign in to your trading account</p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,.38)', display: 'block', marginBottom: 7, letterSpacing: '.08em', textTransform: 'uppercase' }}>Email or Phone Number</label>
                <input
                  id="login-email" type="text" value={email}
                  onChange={e => setEmail(e.target.value)} required placeholder="you@example.com or +1234567890"
                  className="ss-input"
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,.38)', letterSpacing: '.08em', textTransform: 'uppercase' }}>Password</label>
                  <Link href="/auth/forgot-password" style={{ fontSize: 11, color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>Forgot?</Link>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password" type={showPass ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} required placeholder="••••••••"
                    className="ss-input" style={{ paddingRight: 44 }}
                  />
                  <button type="button" className="eye-btn" onClick={() => setShowPass(!showPass)}>
                    {showPass
                      ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" /><circle cx="12" cy="12" r="3" /></svg>
                    }
                  </button>
                </div>
              </div>

              {error && (
                <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                  {error}
                </div>
              )}

              <button id="login-submit-btn" type="submit" disabled={loading} className="ss-btn" style={{ marginTop: 4 }}>
                {loading
                  ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                    <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56" /></svg>
                    Signing in…
                  </span>
                  : 'Sign In →'
                }
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
              <span style={{ fontSize: 10, color: 'rgba(255,255,255,.18)', fontWeight: 700, letterSpacing: '.07em' }}>OR SIGN IN WITH</span>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
              <button
                type="button"
                onClick={handleGoogleLogin}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1.5px solid rgba(255, 255, 255, 0.08)',
                  color: '#fff',
                  fontSize: '13.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.25s',
                  fontFamily: "'Inter', sans-serif"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(99, 102, 241, 0.4)';
                  e.currentTarget.style.background = 'rgba(99, 102, 241, 0.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                }}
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
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1.5px solid rgba(255, 255, 255, 0.08)',
                  color: '#fff',
                  fontSize: '13.5px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.25s',
                  fontFamily: "'Inter', sans-serif"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(99, 102, 241, 0.4)';
                  e.currentTarget.style.background = 'rgba(99, 102, 241, 0.05)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                Facebook
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '22px 0' }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
              <span style={{ fontSize: 10, color: 'rgba(255,255,255,.18)', fontWeight: 700, letterSpacing: '.07em' }}>NEW HERE?</span>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
            </div>

            <Link href="/auth/signup" className="ghost-btn">
              Create Account
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" /></svg>
            </Link>

            <p style={{ textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,.12)', marginTop: 20, lineHeight: 1.6 }}>
              © 2025 Solid Strategy. All rights reserved.
            </p>
          </div>
        </div>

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
                      background: 'rgba(255,255,255,0.04)', border: '1.5px solid rgba(255,255,255,0.08)',
                      color: '#f0f4ff', fontSize: '13.5px', outline: 'none', fontFamily: "'Inter', sans-serif"
                    }}
                    onFocus={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,.65)'; e.currentTarget.style.background = 'rgba(99,102,241,.07)'; }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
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

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#020510' }} />}>
      <LoginPageContent />
    </Suspense>
  );
}
