'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

const COUNTRY_CODES = [
  { code: '+92', name: 'Pakistan', flag: '🇵🇰' },
  { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: '+1', name: 'United States', flag: '🇺🇸' },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
  { code: '+91', name: 'India', flag: '🇮🇳' },
  { code: '+880', name: 'Bangladesh', flag: '🇧🇩' },
  { code: '+93', name: 'Afghanistan', flag: '🇦🇫' },
  { code: '+355', name: 'Albania', flag: '🇦🇱' },
  { code: '+213', name: 'Algeria', flag: '🇩🇿' },
  { code: '+376', name: 'Andorra', flag: '🇦🇩' },
  { code: '+244', name: 'Angola', flag: '🇦🇴' },
  { code: '+1268', name: 'Antigua and Barbuda', flag: '🇦🇬' },
  { code: '+54', name: 'Argentina', flag: '🇦🇷' },
  { code: '+374', name: 'Armenia', flag: '🇦🇲' },
  { code: '+61', name: 'Australia', flag: '🇦🇺' },
  { code: '+43', name: 'Austria', flag: '🇦🇹' },
  { code: '+994', name: 'Azerbaijan', flag: '🇦🇿' },
  { code: '+1242', name: 'Bahamas', flag: '🇧🇸' },
  { code: '+973', name: 'Bahrain', flag: '🇧🇭' },
  { code: '+1246', name: 'Barbados', flag: '🇧🇧' },
  { code: '+375', name: 'Belarus', flag: '🇧🇾' },
  { code: '+32', name: 'Belgium', flag: '🇧🇪' },
  { code: '+501', name: 'Belize', flag: '🇧🇿' },
  { code: '+229', name: 'Benin', flag: '🇧🇯' },
  { code: '+975', name: 'Bhutan', flag: '🇧🇹' },
  { code: '+591', name: 'Bolivia', flag: '🇧🇴' },
  { code: '+387', name: 'Bosnia and Herzegovina', flag: '🇧🇦' },
  { code: '+267', name: 'Botswana', flag: '🇧🇼' },
  { code: '+55', name: 'Brazil', flag: '🇧🇷' },
  { code: '+673', name: 'Brunei', flag: '🇧🇳' },
  { code: '+359', name: 'Bulgaria', flag: '🇧🇬' },
  { code: '+226', name: 'Burkina Faso', flag: '🇧🇫' },
  { code: '+257', name: 'Burundi', flag: '🇧🇮' },
  { code: '+855', name: 'Cambodia', flag: '🇰🇭' },
  { code: '+237', name: 'Cameroon', flag: '🇨🇲' },
  { code: '+1', name: 'Canada', flag: '🇨🇦' },
  { code: '+238', name: 'Cape Verde', flag: '🇨🇻' },
  { code: '+236', name: 'Central African Republic', flag: '🇨🇫' },
  { code: '+235', name: 'Chad', flag: '🇹🇩' },
  { code: '+56', name: 'Chile', flag: '🇨🇱' },
  { code: '+86', name: 'China', flag: '🇨🇳' },
  { code: '+57', name: 'Colombia', flag: '🇨🇴' },
  { code: '+269', name: 'Comoros', flag: '🇰🇲' },
  { code: '+242', name: 'Congo', flag: '🇨🇬' },
  { code: '+243', name: 'Congo, Democratic Republic', flag: '🇨🇩' },
  { code: '+506', name: 'Costa Rica', flag: '🇨🇷' },
  { code: '+225', name: 'Cote d\'Ivoire', flag: '🇨🇮' },
  { code: '+385', name: 'Croatia', flag: '🇭🇷' },
  { code: '+53', name: 'Cuba', flag: '🇨🇺' },
  { code: '+357', name: 'Cyprus', flag: '🇨🇾' },
  { code: '+420', name: 'Czech Republic', flag: '🇨🇿' },
  { code: '+45', name: 'Denmark', flag: '🇩🇰' },
  { code: '+253', name: 'Djibouti', flag: '🇩🇯' },
  { code: '+1767', name: 'Dominica', flag: '🇩🇲' },
  { code: '+1809', name: 'Dominican Republic', flag: '🇩🇴' },
  { code: '+593', name: 'Ecuador', flag: '🇪🇨' },
  { code: '+20', name: 'Egypt', flag: '🇪🇬' },
  { code: '+503', name: 'El Salvador', flag: '🇸🇻' },
  { code: '+240', name: 'Equatorial Guinea', flag: '🇬🇶' },
  { code: '+291', name: 'Eritrea', flag: '🇪🇷' },
  { code: '+372', name: 'Estonia', flag: '🇪🇪' },
  { code: '+268', name: 'Eswatini', flag: '🇸🇿' },
  { code: '+251', name: 'Ethiopia', flag: '🇪🇹' },
  { code: '+679', name: 'Fiji', flag: '🇫🇯' },
  { code: '+358', name: 'Finland', flag: '🇫🇮' },
  { code: '+33', name: 'France', flag: '🇫🇷' },
  { code: '+241', name: 'Gabon', flag: '🇬🇦' },
  { code: '+220', name: 'Gambia', flag: '🇬🇲' },
  { code: '+995', name: 'Georgia', flag: '🇬🇪' },
  { code: '+49', name: 'Germany', flag: '🇩🇪' },
  { code: '+233', name: 'Ghana', flag: '🇬🇭' },
  { code: '+30', name: 'Greece', flag: '🇬🇷' },
  { code: '+1473', name: 'Grenada', flag: '🇬🇩' },
  { code: '+502', name: 'Guatemala', flag: '🇬🇹' },
  { code: '+224', name: 'Guinea', flag: '🇬🇳' },
  { code: '+245', name: 'Guinea-Bissau', flag: '🇬🇼' },
  { code: '+592', name: 'Guyana', flag: '🇬🇾' },
  { code: '+509', name: 'Haiti', flag: '🇭🇹' },
  { code: '+504', name: 'Honduras', flag: '🇭🇳' },
  { code: '+852', name: 'Hong Kong', flag: '🇭🇰' },
  { code: '+36', name: 'Hungary', flag: '🇭🇺' },
  { code: '+354', name: 'Iceland', flag: '🇮🇸' },
  { code: '+62', name: 'Indonesia', flag: '🇮🇩' },
  { code: '+98', name: 'Iran', flag: '🇮🇷' },
  { code: '+964', name: 'Iraq', flag: '🇮🇶' },
  { code: '+353', name: 'Ireland', flag: '🇮🇪' },
  { code: '+972', name: 'Israel', flag: '🇮🇱' },
  { code: '+39', name: 'Italy', flag: '🇮🇹' },
  { code: '+1876', name: 'Jamaica', flag: '🇯🇲' },
  { code: '+81', name: 'Japan', flag: '🇯🇵' },
  { code: '+962', name: 'Jordan', flag: '🇯🇴' },
  { code: '+7', name: 'Kazakhstan', flag: '🇰🇿' },
  { code: '+254', name: 'Kenya', flag: '🇰🇪' },
  { code: '+686', name: 'Kiribati', flag: '🇰🇮' },
  { code: '+850', name: 'Korea, North', flag: '🇰🇵' },
  { code: '+82', name: 'Korea, South', flag: '🇰🇷' },
  { code: '+965', name: 'Kuwait', flag: '🇰🇼' },
  { code: '+996', name: 'Kyrgyzstan', flag: '🇰🇬' },
  { code: '+856', name: 'Laos', flag: '🇱🇦' },
  { code: '+371', name: 'Latvia', flag: '🇱🇻' },
  { code: '+961', name: 'Lebanon', flag: '🇱🇧' },
  { code: '+266', name: 'Lesotho', flag: '🇱🇸' },
  { code: '+231', name: 'Liberia', flag: '🇱🇷' },
  { code: '+218', name: 'Libya', flag: '🇱🇾' },
  { code: '+423', name: 'Liechtenstein', flag: '🇱🇮' },
  { code: '+370', name: 'Lithuania', flag: '🇱🇹' },
  { code: '+352', name: 'Luxembourg', flag: '🇱🇺' },
  { code: '+853', name: 'Macau', flag: '🇲🇴' },
  { code: '+389', name: 'Madagascar', flag: '🇲🇬' },
  { code: '+265', name: 'Malawi', flag: '🇲🇼' },
  { code: '+60', name: 'Malaysia', flag: '🇲🇾' },
  { code: '+960', name: 'Maldives', flag: '🇲🇻' },
  { code: '+223', name: 'Mali', flag: '🇲🇱' },
  { code: '+356', name: 'Malta', flag: '🇲🇹' },
  { code: '+692', name: 'Marshall Islands', flag: '🇲🇭' },
  { code: '+222', name: 'Mauritania', flag: '🇲🇷' },
  { code: '+230', name: 'Mauritius', flag: '🇲🇺' },
  { code: '+52', name: 'Mexico', flag: '🇲🇽' },
  { code: '+691', name: 'Micronesia', flag: '🇫🇲' },
  { code: '+373', name: 'Moldova', flag: '🇲🇩' },
  { code: '+377', name: 'Monaco', flag: '🇲🇨' },
  { code: '+976', name: 'Mongolia', flag: '🇲🇳' },
  { code: '+382', name: 'Montenegro', flag: '🇲🇪' },
  { code: '+212', name: 'Morocco', flag: '🇲🇦' },
  { code: '+258', name: 'Mozambique', flag: '🇲🇿' },
  { code: '+95', name: 'Myanmar', flag: '🇲🇲' },
  { code: '+264', name: 'Namibia', flag: '🇳🇦' },
  { code: '+674', name: 'Nauru', flag: '🇳🇷' },
  { code: '+977', name: 'Nepal', flag: '🇳🇵' },
  { code: '+31', name: 'Netherlands', flag: '🇳🇱' },
  { code: '+64', name: 'New Zealand', flag: '🇳🇿' },
  { code: '+505', name: 'Nicaragua', flag: '🇳🇮' },
  { code: '+227', name: 'Niger', flag: '🇳🇪' },
  { code: '+234', name: 'Nigeria', flag: '🇳🇬' },
  { code: '+30', name: 'North Macedonia', flag: '🇲🇰' },
  { code: '+47', name: 'Norway', flag: '🇳🇴' },
  { code: '+968', name: 'Oman', flag: '🇴🇲' },
  { code: '+680', name: 'Palau', flag: '🇵🇼' },
  { code: '+970', name: 'Palestine', flag: '🇵🇸' },
  { code: '+507', name: 'Panama', flag: '🇵🇦' },
  { code: '+675', name: 'Papua New Guinea', flag: '🇵🇬' },
  { code: '+595', name: 'Paraguay', flag: '🇵🇾' },
  { code: '+51', name: 'Peru', flag: '🇵🇪' },
  { code: '+63', name: 'Philippines', flag: '🇵🇭' },
  { code: '+48', name: 'Poland', flag: '🇵🇱' },
  { code: '+351', name: 'Portugal', flag: '🇵🇹' },
  { code: '+974', name: 'Qatar', flag: '🇶🇦' },
  { code: '+40', name: 'Romania', flag: '🇷🇴' },
  { code: '+7', name: 'Russia', flag: '🇷🇺' },
  { code: '+250', name: 'Rwanda', flag: '🇷🇼' },
  { code: '+1869', name: 'Saint Kitts and Nevis', flag: '🇰🇳' },
  { code: '+1758', name: 'Saint Lucia', flag: '🇱🇨' },
  { code: '+1784', name: 'Saint Vincent', flag: '🇻🇨' },
  { code: '+685', name: 'Samoa', flag: '🇼🇸' },
  { code: '+378', name: 'San Marino', flag: '🇸🇲' },
  { code: '+239', name: 'Sao Tome and Principe', flag: '🇸🇹' },
  { code: '+221', name: 'Senegal', flag: '🇸🇳' },
  { code: '+381', name: 'Serbia', flag: '🇷🇸' },
  { code: '+248', name: 'Seychelles', flag: '🇸🇨' },
  { code: '+232', name: 'Sierra Leone', flag: '🇸🇱' },
  { code: '+65', name: 'Singapore', flag: '🇸🇬' },
  { code: '+421', name: 'Slovakia', flag: '🇸🇰' },
  { code: '+386', name: 'Slovenia', flag: '🇸🇮' },
  { code: '+677', name: 'Solomon Islands', flag: '🇸🇧' },
  { code: '+252', name: 'Somalia', flag: '🇸🇴' },
  { code: '+27', name: 'South Africa', flag: '🇿🇦' },
  { code: '+211', name: 'South Sudan', flag: '🇸🇸' },
  { code: '+34', name: 'Spain', flag: '🇪🇸' },
  { code: '+94', name: 'Sri Lanka', flag: '🇱🇰' },
  { code: '+249', name: 'Sudan', flag: '🇸🇩' },
  { code: '+597', name: 'Suriname', flag: '🇸🇷' },
  { code: '+46', name: 'Sweden', flag: '🇸🇪' },
  { code: '+41', name: 'Switzerland', flag: '🇨🇭' },
  { code: '+963', name: 'Syria', flag: '🇸🇾' },
  { code: '+886', name: 'Taiwan', flag: '🇹🇼' },
  { code: '+992', name: 'Tajikistan', flag: '🇹🇯' },
  { code: '+255', name: 'Tanzania', flag: '🇹🇿' },
  { code: '+66', name: 'Thailand', flag: '🇹🇭' },
  { code: '+228', name: 'Togo', flag: '🇹🇬' },
  { code: '+676', name: 'Tonga', flag: '🇹🇴' },
  { code: '+1868', name: 'Trinidad and Tobago', flag: '🇹🇹' },
  { code: '+216', name: 'Tunisia', flag: '🇹🇳' },
  { code: '+90', name: 'Turkey', flag: '🇹🇷' },
  { code: '+993', name: 'Turkmenistan', flag: '🇹🇲' },
  { code: '+688', name: 'Tuvalu', flag: '🇹🇻' },
  { code: '+256', name: 'Uganda', flag: '🇺🇬' },
  { code: '+380', name: 'Ukraine', flag: '🇺🇦' },
  { code: '+598', name: 'Uruguay', flag: '🇺🇾' },
  { code: '+998', name: 'Uzbekistan', flag: '🇺🇿' },
  { code: '+678', name: 'Vanuatu', flag: '🇻🇺' },
  { code: '+39', name: 'Vatican City', flag: '🇻🇦' },
  { code: '+58', name: 'Venezuela', flag: '🇻🇪' },
  { code: '+84', name: 'Vietnam', flag: '🇻🇳' },
  { code: '+967', name: 'Yemen', flag: '🇾🇪' },
  { code: '+260', name: 'Zambia', flag: '🇿🇲' },
  { code: '+263', name: 'Zimbabwe', flag: '🇿🇼' }
];

export default function SignupPage() {
  const { signup, oauthSimulateLogin } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+92');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [regEmail, setRegEmail] = useState('');
  const [regUser, setRegUser] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [brandLogo, setBrandLogo] = useState<string>('');
  const [bName, setBName] = useState('Solid Strategy');
  const [bSub, setBSub] = useState('The Market Hood');

  // Simulated OAuth states
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simProvider, setSimProvider] = useState<'google' | 'facebook'>('google');
  const [simEmail, setSimEmail] = useState('');
  const [simName, setSimName] = useState('');
  const [simError, setSimError] = useState('');
  const [simLoading, setSimLoading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  // Load branding logo + text: localStorage (instant) + public API (authoritative)
  useEffect(() => {
    setMounted(true);
    try {
      const l = localStorage.getItem('ss_logo_data'); if (l) setBrandLogo(l);
      const bn = localStorage.getItem('ss_brand_name'); if (bn) setBName(bn);
      const bs = localStorage.getItem('ss_brand_subtitle'); if (bs) setBSub(bs);
    } catch { }
    fetch('/api/v1/settings/branding')
      .then(r => r.json())
      .then(data => {
        const logo = data?.branding?.logoData || data?.branding?.logo_data || '';
        if (logo) {
          setBrandLogo(logo);
          try { localStorage.setItem('ss_logo_data', logo); } catch { }
        }
        const name = data?.branding?.brandName;
        if (name) {
          setBName(name);
          try { localStorage.setItem('ss_brand_name', name); } catch { }
        }
        const sub = data?.branding?.brandSubtitle;
        if (sub) {
          setBSub(sub);
          try { localStorage.setItem('ss_brand_subtitle', sub); } catch { }
        }
      })
      .catch(() => { });
  }, []);

  // ── Particle network background ─────────────────────────────────────────────
  const drawParticles = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.offsetWidth, H = canvas.offsetHeight;

    // Lazy-init particles
    if (!(canvas as any).__particles) {
      (canvas as any).__particles = Array.from({ length: 55 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35,
        r: Math.random() * 1.8 + .5,
        c: Math.random() > .55 ? '#7c3aed' : '#6366f1',
      }));
    }
    const pts = (canvas as any).__particles as { x: number; y: number; vx: number; vy: number; r: number; c: string }[];

    ctx.clearRect(0, 0, W, H);

    // Deep BG
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#030710'); bg.addColorStop(1, '#070d1c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = 'rgba(124,58,237,.04)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 52) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 52) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Move + draw particles
    pts.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.c + '99'; ctx.fill();
    });

    // Connections
    pts.forEach((a, i) => pts.slice(i + 1).forEach(b => {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 95) {
        ctx.beginPath(); ctx.strokeStyle = `rgba(99,102,241,${.1 * (1 - d / 95)})`; ctx.lineWidth = .5;
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }));

    // Center glow
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.min(W, H) * .55);
    g.addColorStop(0, 'rgba(124,58,237,.07)'); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    animRef.current = requestAnimationFrame(drawParticles);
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
      delete (canvas as any).__particles;
    };
    resize(); window.addEventListener('resize', resize);
    animRef.current = requestAnimationFrame(drawParticles);
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener('resize', resize); };
  }, [drawParticles]);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const emailVal = email.trim();
      if (!emailVal) {
        throw new Error('Please enter a valid email address');
      }

      const phoneVal = null;

      const data = await signup(emailVal, phoneVal, username, password, inviteCode);
      if (data?.status === 'pending_verification') {
        router.push(`/auth/verify-email?email=${encodeURIComponent(emailVal)}`);
      } else if (data?.status === 'pending_approval') {
        setRegEmail(emailVal); setRegUser(username); setIsPending(true);
      } else { router.push('/dashboard'); }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Signup failed';
      if (message.includes('OTP delivery failed')) {
        router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
      } else {
        setError(message);
      }
    }
    finally { setLoading(false); }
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
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; overflow: hidden; }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow    { 0%,100%{box-shadow:0 0 24px rgba(124,58,237,.35),0 0 48px rgba(124,58,237,.12)} 50%{box-shadow:0 0 40px rgba(124,58,237,.6),0 0 80px rgba(124,58,237,.25)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:translateX(0)} }
        @keyframes popIn   { from{opacity:0;transform:scale(.8)} to{opacity:1;transform:scale(1)} }
        .su-input {
          width:100%; padding:10px 14px; border-radius:8px;
          background:rgba(255,255,255,.04); border:1.5px solid rgba(255,255,255,.08);
          color:#f0f4ff; font-size:13.5px; outline:none; font-family:'Inter',sans-serif;
          transition:border-color .2s, background .2s, box-shadow .2s;
        }
        .su-input:focus { border-color:rgba(124,58,237,.65); background:rgba(124,58,237,.07); box-shadow:0 0 0 3px rgba(124,58,237,.15); }
        .su-input::placeholder { color:rgba(255,255,255,.2); }
        .su-btn {
          width:100%; padding:11px; border-radius:8px; border:none; cursor:pointer;
          background:linear-gradient(135deg,#7c3aed 0%,#6366f1 100%);
          color:#fff; font-size:14.5px; font-weight:700; letter-spacing:.02em; font-family:'Inter',sans-serif;
          transition:all .25s; position:relative; overflow:hidden;
        }
        .su-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 10px 28px rgba(124,58,237,.5); }
        .su-btn:disabled { opacity:.55; cursor:not-allowed; }
        .eye-btn { position:absolute; right:12px; top:50%; transform:translateY(-50%); background:none; border:none; cursor:pointer; color:rgba(255,255,255,.28); padding:4px; transition:color .2s; }
        .eye-btn:hover { color:rgba(255,255,255,.7); }
        .ghost-btn { width:100%; padding:11px; border-radius:8px; background:rgba(255,255,255,.03); border:1.5px solid rgba(255,255,255,.07); color:rgba(255,255,255,.6); font-size:13.5px; font-weight:600; font-family:'Inter',sans-serif; cursor:pointer; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:8px; transition:all .25s; }
        .ghost-btn:hover { border-color:rgba(124,58,237,.4); color:#fff; background:rgba(124,58,237,.07); }
        .feat-row { display:flex; align-items:center; gap:11px; padding:11px 14px; border-radius:10px; background:rgba(255,255,255,.03); border:1px solid rgba(255,255,255,.05); }
        .su-scroll {
          overflow-y: auto;
          max-height: calc(100vh - 48px);
          padding-right: 6px;
        }
        .su-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .su-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.01);
          border-radius: 10px;
        }
        .su-scroll::-webkit-scrollbar-thumb {
          background: rgba(124, 58, 237, 0.25);
          border-radius: 10px;
        }
        .su-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(124, 58, 237, 0.45);
        }
        select option { background: #080f20; color: #fff; }
      `}</style>

      <div style={{
        position: 'fixed', inset: 0,
        display: 'flex', fontFamily: "'Inter', sans-serif",
        background: '#030710', overflow: 'hidden',
      }}>
        {/* ══ LEFT — Info Panel ════════════════════════════════════════════════ */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

          {/* Logo top-left */}
          <div style={{ position: 'relative', zIndex: 10, padding: '22px 32px', display: 'flex', alignItems: 'center', gap: 12 }}>
            {brandLogo ? (
              <img src={brandLogo} alt="Logo" style={{
                height: 38, width: 'auto', maxWidth: 52,
                objectFit: 'contain', flexShrink: 0,
                filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.5))',
              }} />
            ) : (
              <div style={{ width: 38, height: 38, borderRadius: 10, background: 'linear-gradient(135deg,#7c3aed,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: 'glow 3s ease-in-out infinite' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 17l4-8 4 4 4-6 4 10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
            )}
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fff', letterSpacing: '-.01em', lineHeight: 1.25 }}>{bName}</div>
              <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,.4)', fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase' }}>{bSub}</div>
            </div>
          </div>

          {/* Hero content */}
          <div style={{
            flex: 1, position: 'relative', zIndex: 10,
            display: 'flex', flexDirection: 'column', justifyContent: 'center',
            padding: '0 52px 40px',
            opacity: mounted ? 1 : 0, transition: 'opacity .7s ease',
          }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(167,139,250,.85)', letterSpacing: '.13em', textTransform: 'uppercase', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 1.5, background: 'rgba(167,139,250,.7)', display: 'inline-block' }} />
              Join The Elite Traders
            </div>

            <h1 style={{ fontSize: 'clamp(30px,3.5vw,50px)', fontWeight: 900, color: '#fff', lineHeight: 1.1, letterSpacing: '-.03em', marginBottom: 16 }}>
              Your Edge in<br />
              <span style={{ background: 'linear-gradient(90deg,#a855f7,#6366f1,#22c55e)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Every Market.
              </span>
            </h1>

            <p style={{ fontSize: 14.5, color: 'rgba(255,255,255,.38)', maxWidth: 380, lineHeight: 1.75, marginBottom: 36, fontWeight: 400 }}>
              Access the world&apos;s most advanced SMC-based automated trading platform with institutional precision.
            </p>

            {/* Feature list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9, maxWidth: 370 }}>
              {[
                { icon: '⚡', text: 'Real-time SMC signal detection & auto-execution', c: '#f59e0b' },
                { icon: '🛡️', text: 'Multi-layer risk management & drawdown control', c: '#22c55e' },
                { icon: '📊', text: 'Live portfolio analytics & P&L tracking', c: '#6366f1' },
                { icon: '🤖', text: 'Bot deployment on 10+ major exchanges', c: '#a855f7' },
              ].map((f, i) => (
                <div key={i} className="feat-row" style={{ animation: mounted ? `fadeIn .4s ease ${i * .08}s both` : 'none' }}>
                  <span style={{ fontSize: 17 }}>{f.icon}</span>
                  <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,.6)', fontWeight: 500 }}>{f.text}</span>
                </div>
              ))}
            </div>

            {/* Social proof */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 13, marginTop: 30,
              padding: '13px 18px', borderRadius: 13,
              background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.06)',
              maxWidth: 350, animation: mounted ? 'fadeIn .5s ease .35s both' : 'none',
            }}>
              <div style={{ display: 'flex' }}>
                {['#6366f1', '#22c55e', '#f59e0b', '#a855f7'].map((c, i) => (
                  <div key={i} style={{
                    width: 26, height: 26, borderRadius: '50%', background: c,
                    border: '2px solid #030710', marginLeft: i ? -8 : 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 9, fontWeight: 800, color: '#fff',
                  }}>{['A', 'B', 'C', 'D'][i]}</div>
                ))}
              </div>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fff' }}>1,200+ Active Traders</div>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,.3)', marginTop: 1 }}>Trusted by professionals worldwide</div>
              </div>
            </div>
          </div>
        </div>

        {/* ══ RIGHT — Signup Card ══════════════════════════════════════════════ */}
        <div style={{
          width: 'clamp(380px, 28vw, 460px)', flexShrink: 0,
          background: 'linear-gradient(170deg,#080f20 0%,#050a17 100%)',
          borderLeft: '1px solid rgba(255,255,255,.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '24px 40px', position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -120, right: -120, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(124,58,237,.14) 0%,transparent 70%)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -120, left: -120, width: 280, height: 280, borderRadius: '50%', background: 'radial-gradient(circle,rgba(99,102,241,.09) 0%,transparent 70%)', pointerEvents: 'none' }} />

          <div className="su-scroll" style={{
            width: '100%', position: 'relative',
            animation: mounted ? 'slideIn .5s ease both' : 'none',
          }}>

            {isPending ? (
              /* ── Verification State ── */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '8px 0', animation: 'popIn .4s ease both' }}>
                <div style={{ textAlign: 'center', padding: '28px 20px', borderRadius: 18, background: 'rgba(34,197,94,.05)', border: '1px solid rgba(34,197,94,.2)' }}>
                  <div style={{ fontSize: 48, marginBottom: 14 }}>✓</div>
                  <h2 style={{ fontSize: 19, fontWeight: 900, color: '#22c55e', margin: '0 0 8px', letterSpacing: '-.01em' }}>Account Created</h2>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.5)', lineHeight: 1.6 }}>Your OTP is ready. Verify it now to activate your account instantly.</p>
                </div>

                {[['Username', regUser], ['Contact', regEmail], ['Status', 'OTP verification required']].map(([l, v]) => (
                  <div key={l} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.06)' }}>
                    <span style={{ fontSize: 10, color: 'rgba(255,255,255,.3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.07em' }}>{l}</span>
                    <span style={{ fontSize: 12, color: l === 'Status' ? '#22c55e' : 'rgba(255,255,255,.7)', fontWeight: 600 }}>{v}</span>
                  </div>
                ))}

                <div style={{ padding: '11px 15px', borderRadius: 10, background: 'rgba(34,197,94,.06)', border: '1px solid rgba(34,197,94,.15)', fontSize: 12, color: 'rgba(134,239,172,.85)', lineHeight: 1.65 }}>
                  No founder approval is needed. Enter the OTP and your account will be active right away.
                </div>

                <Link href={`/auth/verify-email?email=${encodeURIComponent(regEmail)}`} className="su-btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none', boxShadow: '0 8px 24px rgba(124,58,237,.4)' }}>
                  Verify OTP →
                </Link>
              </div>
            ) : (
              /* ── Signup Form ── */
              <>
                <div style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
                  <h1 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-.02em', marginBottom: 6 }}>Create Account</h1>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,.38)', fontWeight: 400 }}>Join the platform today</p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Email Address */}
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.35)', display: 'block', marginBottom: 6, letterSpacing: '.08em', textTransform: 'uppercase' }}>Email Address</label>
                    <input id="signup-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" className="su-input" />
                  </div>

                  {/* Phone Number (Hidden for now) */}
                  {false && (
                    <div>
                      <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.35)', display: 'block', marginBottom: 6, letterSpacing: '.08em', textTransform: 'uppercase' }}>Phone Number</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <select
                          value={countryCode}
                          onChange={e => setCountryCode(e.target.value)}
                          className="su-input"
                          style={{ width: 115, paddingRight: 8, cursor: 'pointer', textAlign: 'center' }}
                        >
                          {COUNTRY_CODES.map((c, i) => (
                            <option key={i} value={c.code} style={{ background: '#080f20', color: '#fff' }}>
                              {c.flag} {c.code} - {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          id="signup-phone"
                          type="tel"
                          value={phone}
                          onChange={e => setPhone(e.target.value)}
                          required
                          placeholder="3001234567"
                          className="su-input"
                          style={{ flex: 1 }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Username */}
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.35)', display: 'block', marginBottom: 6, letterSpacing: '.08em', textTransform: 'uppercase' }}>Username</label>
                    <input id="signup-username" type="text" value={username} onChange={e => setUsername(e.target.value)} required placeholder="tradingpro" className="su-input" />
                  </div>

                  {/* Password */}
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.35)', display: 'block', marginBottom: 6, letterSpacing: '.08em', textTransform: 'uppercase' }}>Password</label>
                    <div style={{ position: 'relative' }}>
                      <input id="signup-password" type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={8} placeholder="Minimum 8 characters" className="su-input" style={{ paddingRight: 44 }} />
                      <button type="button" className="eye-btn" onClick={() => setShowPass(!showPass)}>
                        {showPass
                          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" /><circle cx="12" cy="12" r="3" /></svg>
                        }
                      </button>
                    </div>
                  </div>

                  {/* Invite Code */}
                  <div>
                    <label style={{ fontSize: 10.5, fontWeight: 700, color: 'rgba(255,255,255,.35)', display: 'block', marginBottom: 6, letterSpacing: '.08em', textTransform: 'uppercase' }}>
                      Invite Code <span style={{ color: 'rgba(255,255,255,.18)', fontWeight: 500, fontSize: 10, textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
                    </label>
                    <input id="signup-invite" type="text" value={inviteCode} onChange={e => setInviteCode(e.target.value)} placeholder="e.g. VIP-CODE-2025" className="su-input" />
                  </div>

                  {error && (
                    <div style={{ padding: '10px 14px', borderRadius: 9, background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.22)', color: '#fca5a5', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                      {error}
                    </div>
                  )}

                  <button id="signup-submit-btn" type="submit" disabled={loading} className="su-btn" style={{ marginTop: 4 }}>
                    {loading
                      ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                        <svg style={{ animation: 'spin .8s linear infinite' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 11-6.219-8.56" /></svg>
                        Creating Account…
                      </span>
                      : 'Create Account →'
                    }
                  </button>
                </form>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,.16)', fontWeight: 700, letterSpacing: '.07em' }}>OR SIGN UP WITH</span>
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
                      e.currentTarget.style.borderColor = 'rgba(124, 58, 237, 0.4)';
                      e.currentTarget.style.background = 'rgba(124, 58, 237, 0.05)';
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
                      e.currentTarget.style.borderColor = 'rgba(124, 58, 237, 0.4)';
                      e.currentTarget.style.background = 'rgba(124, 58, 237, 0.05)';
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

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,.16)', fontWeight: 700, letterSpacing: '.07em' }}>ALREADY A MEMBER?</span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.06)' }} />
                </div>

                <Link href="/auth/login" className="ghost-btn">
                  Sign In to Existing Account
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" /></svg>
                </Link>

                <p style={{ textAlign: 'center', fontSize: 10.5, color: 'rgba(255,255,255,.12)', marginTop: 18, lineHeight: 1.7 }}>
                  © 2025 Solid Strategy · The Market Hood<br />
                  <span style={{ color: 'rgba(124,58,237,.4)' }}>Terms of Service</span> · <span style={{ color: 'rgba(124,58,237,.4)' }}>Privacy Policy</span>
                </p>
              </>
            )}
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
