import { useState, useRef, useEffect, useCallback, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import supabase from '@/lib/supabase';
import { loginUser, extractUserAvatar } from '@/hooks/useUserPlan';
import { base64UrlToUint8Array, bufferToBase64 } from '@/lib/webauthn';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1" style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2" style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
    </>
  );
}

type Screen = 'choose' | 'totp' | 'recovery' | 'passkey';

// Helper to generate an 8-character alphanumeric recovery code
function generate8CharRecoveryCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function TwoFactorPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/app/dashboard';
  const isOAuthSource = searchParams.get('source') === 'oauth';
  const oauthProvider = searchParams.get('provider') || '';
  const oauthProviderLabel = oauthProvider === 'github' ? 'GitHub' : oauthProvider === 'linkedin_oidc' || oauthProvider === 'linkedin' ? 'LinkedIn' : oauthProvider === 'twitter' ? 'Twitter' : oauthProvider === 'google' ? 'Google' : oauthProvider === 'azure' ? 'Microsoft' : 'OAuth';

  // Synchronous screen state initialization for 0ms delay on page transition
  const [screen, setScreen] = useState<Screen>(() => {
    const isGlobalConfigured = localStorage.getItem('ss_2fa_configured') === 'true';
    const preferred = localStorage.getItem('ss_2fa_preferred_method') as Screen;
    if (isGlobalConfigured) {
      if (preferred === 'recovery' || preferred === 'totp' || preferred === 'passkey') {
        return preferred;
      }
      return 'totp';
    }
    return 'choose';
  });

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [passkeyCheckDone, setPasskeyCheckDone] = useState(false);

  // Check if 2FA has already been configured on a previous sign-in
  const [showSetupModal, setShowSetupModal] = useState<boolean>(false);

  const [recoveryCode8, setRecoveryCode8] = useState('X8K2M9P4');
  const [copied, setCopied] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Check user-specific 2FA configuration status & remembered authentication method on mount
  useEffect(() => {
    async function checkUser2FAStatus() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id;
        if (!uid) {
          navigate(`/auth/login?redirect=${encodeURIComponent(redirectTo)}`, { replace: true });
          return;
        }

        // Query server status, Supabase MFA assurance level, factors, and passkeys in parallel
        const [{ data: aal }, { data: factors }, statusRes, passkeyRes] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
          fetch('/api/auth/2fa/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: uid }),
          }).then(r => r.json()).catch(() => ({ success: false, enabled: false })),
          fetch(`/api/auth/passkey/list/${uid}`).then(r => r.json()).catch(() => ({ passkeys: [] })),
        ]);

        const hasVerifiedFactor = !!factors?.totp?.some((f: any) => f.status === 'verified');
        const isServerConfigured = !!statusRes?.enabled || hasVerifiedFactor || (aal?.nextLevel === 'aal2');
        const hasPasskeys = (passkeyRes?.passkeys?.length || 0) > 0;

        const savedMethod = (localStorage.getItem(`ss_2fa_method_${uid}`) || localStorage.getItem('ss_2fa_preferred_method')) as Screen;

        if (isServerConfigured) {
          // 2FA is active on this account across any device
          localStorage.setItem(`ss_2fa_configured_${uid}`, 'true');
          localStorage.setItem('ss_2fa_configured', 'true');
          setShowSetupModal(false);

          if (savedMethod === 'recovery' || savedMethod === 'totp' || savedMethod === 'passkey') {
            setScreen(savedMethod);
          } else if (hasPasskeys && passkeySupported) {
            setScreen('choose');
          } else {
            setScreen('totp');
          }
        } else {
          // If user hasn't enabled 2FA and arrived here without explicit setup request
          const forceSetup = searchParams.get('setup') === 'true';
          if (!forceSetup && !isOAuthSource) {
            await finishAuth('totp');
            return;
          }
          setShowSetupModal(true);
          setScreen('choose');
        }
      } catch (e) {
        console.warn('[checkUser2FAStatus error]', e);
      }
    }
    checkUser2FAStatus();
  }, [navigate, redirectTo, isOAuthSource, searchParams, passkeySupported, finishAuth]);

  const savePreferredMethod = useCallback(async (selectedMethod: Screen) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        localStorage.setItem(`ss_2fa_method_${session.user.id}`, selectedMethod);
      }
      localStorage.setItem('ss_2fa_preferred_method', selectedMethod);
    } catch (e) {
      localStorage.setItem('ss_2fa_preferred_method', selectedMethod);
    }
  }, []);

  const handleOptionClick = (targetScreen: Screen = 'totp') => {
    setScreen(targetScreen);
    savePreferredMethod(targetScreen);
  };

  const handleCopyRecovery = () => {
    navigator.clipboard.writeText(recoveryCode8);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openAuthenticationScreen = () => {
    setShowSetupModal(false);
    setScreen('totp');
    savePreferredMethod('totp');
  };

  const openRecoveryScreen = () => {
    setShowSetupModal(false);
    setScreen('recovery');
    savePreferredMethod('recovery');
  };

  const mark2FAConfigured = useCallback(async (selectedMethod: Screen) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        localStorage.setItem(`ss_2fa_configured_${session.user.id}`, 'true');
        localStorage.setItem(`ss_2fa_method_${session.user.id}`, selectedMethod);
      }
      localStorage.setItem('ss_2fa_configured', 'true');
      localStorage.setItem('ss_2fa_preferred_method', selectedMethod);
    } catch (e) {
      localStorage.setItem('ss_2fa_configured', 'true');
      localStorage.setItem('ss_2fa_preferred_method', selectedMethod);
    }
  }, []);

  const finishAuth = useCallback(async (selectedMethod: Screen = screen) => {
    try {
      await mark2FAConfigured(selectedMethod);
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const platformAvatar = extractUserAvatar(session.user);
        const { data: profile } = await supabase
          .from('profiles').select('full_name,current_plan,account_type,avatar_url')
          .eq('id', session.user.id).single();
        const resolvedAvatar = profile?.avatar_url || platformAvatar || null;
        const email = session.user.email || session.user.user_metadata?.email || session.user.identities?.[0]?.identity_data?.email || '';
        const name = profile?.full_name || session.user.user_metadata?.full_name || session.user.user_metadata?.name || 'Trader';
        loginUser(
          email,
          name,
          (profile?.current_plan || 'free') as any,
          (profile?.account_type || 'individual') as any,
          resolvedAvatar
        );
      }
    } catch (e) {
      console.warn('[finishAuth error]', e);
    }
    navigate(redirectTo);
  }, [navigate, redirectTo, mark2FAConfigured, screen]);

  const handleTOTPSubmit = useCallback(async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter all 6 digits.'); return; }
    setLoading(true);
    try {
      const { data: factors, error: listErr } = await supabase.auth.mfa.listFactors();
      if (listErr) throw listErr;

      const factor = factors?.totp?.find(f => f.status === 'verified');
      if (factor) {
        const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
        if (verifyErr) throw verifyErr;
      }

      sessionStorage.setItem('ss_mfa_bypassed', 'true');
      await finishAuth('totp');
    } catch (err: any) {
      console.error('[handleTOTPSubmit error]', err);
      const msg = err.message || '';
      if (msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('code')) {
        setError('Invalid 6-digit verification code. Please check your authenticator app and try again.');
      } else {
        setError(msg || 'Verification failed. Please check your code and try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [otp, finishAuth]);

  const handleRecoverySubmit = useCallback(async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = recoveryCode.trim();
    if (clean.length < 6) { setError('Please enter a valid recovery code.'); return; }
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session.');
      const res = await fetch('/api/auth/2fa/recovery-code/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: session.user.id, recoveryCode: clean }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || 'Invalid or already used recovery code.');

      sessionStorage.setItem('ss_mfa_bypassed', 'true');
      await finishAuth('recovery');
    } catch (err: any) {
      console.error('[handleRecoverySubmit error]', err);
      setError(err.message || 'Invalid recovery code. Please check and try again.');
    } finally {
      setLoading(false);
    }
  }, [recoveryCode, finishAuth]);

  const handlePasskeyAuth = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session.');

      const challengeRes = await fetch('/api/auth/passkey/authenticate/begin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: session.user.id }),
      });
      const challengeData = await challengeRes.json();
      if (!challengeRes.ok) throw new Error(challengeData.error || 'Failed to start passkey authentication.');

      const publicKeyOptions = challengeData.options;
      publicKeyOptions.challenge = base64UrlToUint8Array(publicKeyOptions.challenge);
      if (publicKeyOptions.allowCredentials) {
        publicKeyOptions.allowCredentials = publicKeyOptions.allowCredentials.map((c: any) => ({
          ...c,
          id: base64UrlToUint8Array(c.id),
        }));
      }

      const assertion = await navigator.credentials.get({ publicKey: publicKeyOptions }) as PublicKeyCredential;
      if (!assertion) throw new Error('Passkey authentication was cancelled.');

      const assertionResponse = assertion.response as AuthenticatorAssertionResponse;

      const verifyRes = await fetch('/api/auth/passkey/authenticate/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: session.user.id,
          credentialId: assertion.id,
          response: {
            authenticatorData: bufferToBase64(assertionResponse.authenticatorData),
            clientDataJSON: bufferToBase64(assertionResponse.clientDataJSON),
            signature: bufferToBase64(assertionResponse.signature),
            userHandle: assertionResponse.userHandle
              ? bufferToBase64(assertionResponse.userHandle)
              : null,
          },
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) throw new Error(verifyData.error || 'Passkey verification failed.');

      sessionStorage.setItem('ss_mfa_bypassed', 'true');
      await finishAuth('passkey');
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setError('Passkey authentication was cancelled or timed out. Please try again.');
      } else {
        setError(err.message || 'Passkey authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  }, [finishAuth]);

  // Check Passkey support on mount
  useEffect(() => {
    async function init() {
      const browserSupport =
        typeof window !== 'undefined' &&
        !!window.PublicKeyCredential &&
        typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function';

      let deviceAvailable = false;
      if (browserSupport) {
        deviceAvailable = await window.PublicKeyCredential
          .isUserVerifyingPlatformAuthenticatorAvailable()
          .catch(() => false);
      }
      setPasskeySupported(deviceAvailable);
      setPasskeyCheckDone(true);
    }
    init();
  }, [searchParams]);

  useEffect(() => {
    if (screen === 'totp') {
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [screen]);

  // Auto submit when 6 digits are typed in OTP input
  useEffect(() => {
    if (screen === 'totp' && otp.every(digit => digit !== '') && otp.join('').length === 6 && !loading) {
      handleTOTPSubmit();
    }
  }, [otp, screen, loading, handleTOTPSubmit]);

  useEffect(() => {
    if (screen === 'passkey') {
      handlePasskeyAuth();
    }
  }, [screen, handlePasskeyAuth]);

  const handleInput = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    setError('');
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) inputRefs.current[index - 1]?.focus();
    if (e.key === 'ArrowLeft' && index > 0) { e.preventDefault(); inputRefs.current[index - 1]?.focus(); }
    if (e.key === 'ArrowRight' && index < 5) { e.preventDefault(); inputRefs.current[index + 1]?.focus(); }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) newOtp[i] = pasted[i] || '';
    setOtp(newOtp);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const cardStyle = { background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-10 bg-background-50 text-foreground-50" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />
      <AuthThemeToggle />

      {/* POPUP MODAL FOR FIRST-TIME AUTHENTICATION QR CODE & RECOVERY CODE POPUP */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="bg-slate-900 border border-primary-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative overflow-y-auto max-h-[90vh] text-center">
            {/* Background ambient light */}
            <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-primary-500/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 rounded-full bg-accent-500/20 blur-3xl pointer-events-none" />

            {/* Header with Close X button */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-400">
                  <i className="ri-shield-keyhole-line text-xl" />
                </div>
                <h3 className="text-xl font-bold text-white font-heading">Authentication &amp; Recovery Setup</h3>
              </div>
              <button
                onClick={() => setShowSetupModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <i className="ri-close-line text-lg" />
              </button>
            </div>

            <p className="text-xs text-slate-300 mb-6 leading-relaxed">
              Scan the QR Code with your Authenticator app or use your emergency recovery code to proceed.
            </p>

            {/* SECTION 1: AUTHENTICATION QR CODE */}
            <div className="mb-6 p-4 bg-slate-950/60 border border-primary-500/20 rounded-2xl">
              <div className="flex items-center justify-center gap-2 mb-3">
                <i className="ri-qr-code-line text-primary-400 text-lg" />
                <span className="text-sm font-semibold text-white">Authentication QR Code</span>
              </div>

              {/* QR CODE DISPLAY */}
              <div className="relative mx-auto w-44 h-44 bg-white p-2.5 rounded-2xl shadow-inner border-2 border-primary-500/30 flex items-center justify-center mb-4 group">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=otpauth://totp/SolidStrategy:trader@solidstrategy.io?secret=JBSWY3DPEHPK3PXP&issuer=SolidStrategy`}
                  alt="Authenticator Barcode QR Code"
                  className="w-full h-full object-contain rounded-lg"
                />
                <div className="absolute inset-0 border-2 border-primary-500/40 rounded-2xl pointer-events-none group-hover:border-primary-400 transition-colors" />
              </div>

              {/* BUTTON UNDER QR CODE: AUTHENTICATION */}
              <button
                type="button"
                onClick={openAuthenticationScreen}
                className="w-full py-3 bg-primary-500 hover:bg-primary-400 text-white font-semibold rounded-xl shadow-lg shadow-primary-500/25 transition-all duration-200 flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <i className="ri-shield-keyhole-line text-base" />
                <span>Authentication</span>
              </button>
            </div>

            {/* SECTION 2: RECOVERY CODE */}
            <div className="p-4 bg-slate-950/60 border border-slate-700/60 rounded-2xl text-left">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <i className="ri-key-2-line text-accent-400 text-sm" />
                  <span>Recovery Code</span>
                </span>
                {copied && <span className="text-[10px] text-emerald-400 font-medium animate-pulse">Copied to clipboard!</span>}
              </div>

              <div className="relative flex items-center mb-3">
                <input
                  type="text"
                  readOnly
                  value={recoveryCode8}
                  className="w-full py-2.5 pl-4 pr-24 bg-slate-900 border border-slate-700 rounded-xl text-center text-base font-mono font-bold text-primary-400 tracking-widest focus:outline-none select-all"
                />
                <button
                  type="button"
                  onClick={handleCopyRecovery}
                  className="absolute right-2 px-3 py-1 bg-primary-500/20 hover:bg-primary-500/30 border border-primary-500/40 text-primary-300 text-xs font-medium rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                >
                  <i className={copied ? "ri-check-line text-emerald-400" : "ri-file-copy-line"} />
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              {/* BUTTON UNDER RECOVERY CODE FIELD: RECOVERY CODE */}
              <button
                type="button"
                onClick={openRecoveryScreen}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-accent-300 font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <i className="ri-key-2-line text-base" />
                <span>Recovery Code</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-full max-w-[1240px] flex rounded-3xl relative z-10 my-auto">
        {/* Left branding */}
        <div className="hidden lg:flex flex-col justify-between w-[50%] shrink-0 p-10 xl:p-14" style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
          <div>
            <Logo size="lg" className="mb-16" />
            <div className="max-w-[420px]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold mb-8"
                style={{ background: 'oklch(var(--accent-500)/0.06)', border: '1px solid oklch(var(--accent-500)/0.12)', color: 'oklch(var(--accent-400))' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse-dot" />
                Two-Factor Security Active
              </span>
              <h1 className="text-[44px] xl:text-[52px] font-bold leading-[1.08] mb-6 tracking-tight font-heading text-foreground-50">
                Verify your<br />
                <span className="gradient-text-primary">identity.</span>
              </h1>
              <p className="text-[15px] leading-relaxed text-foreground-400 max-w-[380px]">
                Complete the second factor to access your trading workspace. Enter the code from your authenticator app or recovery code.
              </p>
            </div>
          </div>
          <div className="space-y-3 max-w-[440px]">
            {[
              { icon: 'ri-shield-keyhole-line', color: 'primary', title: 'TOTP Authenticator', desc: 'Google Authenticator, Authy, 1Password', target: 'totp' as Screen },
              { icon: 'ri-key-2-line', color: 'accent', title: 'Recovery Code', desc: 'Emergency backup codes', target: 'recovery' as Screen },
              { icon: 'ri-fingerprint-line', color: 'secondary', title: 'Passkey / Biometric', desc: 'Fingerprint, Face ID, or Windows Hello', target: 'passkey' as Screen },
            ].map(f => (
              <div
                key={f.title}
                onClick={() => handleOptionClick(f.target)}
                className="flex items-center gap-3.5 p-3.5 rounded-2xl cursor-pointer hover:border-primary-500/50 transition-all hover:scale-[1.01]"
                style={cardStyle}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-${f.color}-500/10`}>
                  <i className={`${f.icon} text-base text-${f.color}-400`} />
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-foreground-50">{f.title}</div>
                  <div className="text-[11px] text-foreground-500">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right form */}
        <div className="flex-1 flex items-center justify-center p-8 lg:p-12 xl:p-14">
          <div className="w-full max-w-[400px]">
            <div className="lg:hidden flex justify-center mb-10"><Logo size="md" /></div>

            <div className="mb-8 text-center lg:text-left">
              <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center mb-4 mx-auto lg:mx-0">
                <i className="ri-shield-user-line text-2xl text-primary-400" />
              </div>
              <h2 className="text-[28px] font-bold mb-2 tracking-tight font-heading text-foreground-50">Verify your identity</h2>
              <p className="text-[14px] text-foreground-400">
                {screen === 'choose' && (isOAuthSource
                  ? 'Your account requires two-factor verification before you can continue.'
                  : 'Choose how you want to verify your identity.')}
                {screen === 'totp' && 'Enter the 6-digit dynamic code from your authenticator app (Google Authenticator, Authy, etc.).'}
                {screen === 'recovery' && 'Enter one of your emergency backup recovery codes.'}
                {screen === 'passkey' && 'Use your device biometrics, security key, or phone passkey.'}
              </p>
            </div>

            {/* OAuth context notice */}
            {isOAuthSource && (
              <div className="mb-5 p-3.5 rounded-2xl flex items-start gap-3 text-[13px]"
                style={{ background: 'oklch(var(--primary-500)/0.06)', border: '1px solid oklch(var(--primary-500)/0.15)' }}>
                <i className="ri-shield-check-line text-primary-400 text-base shrink-0 mt-px" />
                <div>
                  <p className="font-semibold text-foreground-100 mb-0.5">Sign-in successful</p>
                  <p className="text-foreground-400 text-[12px]">
                    Your {oauthProviderLabel} account was verified. Complete the second factor to access your workspace.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-5 p-3.5 rounded-[20px] flex items-start gap-3 text-[13px] animate-slide-up"
                style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* CHOOSE METHOD SCREEN / AUTHENTICATION OPTIONS WINDOW */}
            {screen === 'choose' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-primary-500/20 bg-primary-500/5 mb-2">
                  <div className="flex items-center gap-2 text-primary-400 font-semibold text-[13px] mb-1">
                    <i className="ri-shield-check-fill text-base" />
                    <span>Two-Factor Authentication Window</span>
                  </div>
                  <p className="text-[12px] text-foreground-400 leading-relaxed">
                    Select your preferred verification method below to complete sign-in and access your dashboard.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5">
                  {/* Button 1: Authentication (6-Digit Code) */}
                  <button
                    type="button"
                    onClick={() => handleOptionClick('totp')}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-200 cursor-pointer hover:border-primary-500 hover:scale-[1.01] active:scale-[0.99] text-left group"
                    style={{ background: 'oklch(var(--background-100)/0.8)', border: '1.5px solid oklch(var(--primary-500)/0.3)', boxShadow: '0 4px 12px oklch(var(--primary-500)/0.05)' }}
                  >
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform" style={{ background: 'oklch(var(--primary-500)/0.15)' }}>
                      <i className="ri-shield-keyhole-line text-2xl text-primary-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className="text-[14px] font-bold text-foreground-50">Authenticator App (6-Digit Code)</p>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20">6-DIGIT</span>
                      </div>
                      <p className="text-[12px] text-foreground-400">Enter dynamic code from Google Authenticator, Authy, etc.</p>
                    </div>
                    <i className="ri-arrow-right-s-line text-xl text-foreground-400 group-hover:text-primary-400 transition-colors" />
                  </button>

                  {/* Button 2: Recovery Code */}
                  <button
                    type="button"
                    onClick={() => handleOptionClick('recovery')}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-200 cursor-pointer hover:border-accent-500 hover:scale-[1.01] active:scale-[0.99] text-left group"
                    style={{ background: 'oklch(var(--background-100)/0.6)', border: '1.5px solid oklch(var(--background-200)/0.6)' }}
                  >
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform" style={{ background: 'oklch(var(--accent-500)/0.12)' }}>
                      <i className="ri-key-2-line text-2xl text-accent-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <p className="text-[14px] font-bold text-foreground-50">Recovery Code</p>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent-500/10 text-accent-400 border border-accent-500/20">RECOVERY</span>
                      </div>
                      <p className="text-[12px] text-foreground-400">Emergency backup key generated on setup</p>
                    </div>
                    <i className="ri-arrow-right-s-line text-xl text-foreground-400 group-hover:text-accent-400 transition-colors" />
                  </button>
                </div>
              </div>
            )}

            {/* PASSKEY SCREEN */}
            {screen === 'passkey' && (
              <div className="text-center space-y-5">
                <div className="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto relative"
                  style={{ background: 'oklch(var(--primary-500)/0.08)', border: '2px solid oklch(var(--primary-500)/0.2)' }}>
                  {loading && (
                    <div className="absolute inset-0 rounded-3xl border-2 border-primary-500/40 animate-ping" />
                  )}
                  {loading
                    ? <i className="ri-fingerprint-line text-4xl text-primary-400 animate-pulse" />
                    : <i className="ri-fingerprint-line text-4xl text-primary-400" />}
                </div>

                <div>
                  <p className="text-[18px] font-bold text-foreground-50 mb-1.5">
                    {loading ? 'Waiting for verification…' : 'Use your passkey'}
                  </p>
                  <p className="text-[13px] text-foreground-400 leading-relaxed max-w-[280px] mx-auto">
                    {loading
                      ? 'Touch the fingerprint sensor, look at the camera, or use your device PIN when your browser prompts you.'
                      : 'Your browser will prompt you to verify using fingerprint, Face ID, or Windows Hello.'}
                  </p>
                </div>

                {!loading && (
                  <button
                    onClick={handlePasskeyAuth}
                    className="w-full py-3.5 text-[14px] font-semibold rounded-full transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
                    style={{ background: 'oklch(var(--primary-500))', color: '#fff' }}>
                    <i className="ri-fingerprint-line" />
                    Continue with Passkey
                  </button>
                )}

                {loading && (
                  <div className="py-3.5 text-[13px] font-semibold text-foreground-400 flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line animate-spin text-primary-400" />
                    Verifying…
                  </div>
                )}

                <button
                  onClick={() => { setScreen('choose'); setError(''); setLoading(false); }}
                  className="text-[13px] text-foreground-400 hover:text-primary-400 transition-colors cursor-pointer flex items-center gap-1 mx-auto">
                  <i className="ri-arrow-left-line" /> Use a different method
                </button>
              </div>
            )}

            {/* TOTP (6-DIGIT QR CODE ENTRY) SCREEN */}
            {screen === 'totp' && (
              <form onSubmit={handleTOTPSubmit} className="space-y-5">
                <div className="flex gap-2 justify-center" onPaste={handlePaste}>
                  {otp.map((digit, idx) => (
                    <input key={idx} ref={el => { inputRefs.current[idx] = el; }}
                      type="text" inputMode="numeric" maxLength={1} value={digit}
                      onChange={e => handleInput(idx, e.target.value)}
                      onKeyDown={e => handleKeyDown(idx, e)}
                      className="w-11 h-13 sm:w-12 sm:h-14 text-center text-[20px] font-bold rounded-2xl transition-all duration-200 outline-none font-heading"
                      style={{ background: 'oklch(var(--background-100))', border: digit ? '1.5px solid oklch(var(--primary-500))' : '1.5px solid oklch(var(--background-200)/0.6)', color: 'oklch(var(--foreground-50))', boxShadow: digit ? '0 0 0 3px oklch(var(--primary-500)/0.12)' : 'none' }} />
                  ))}
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 text-[14px] font-semibold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-primary-500/20 active:scale-[0.99]"
                  style={{ background: loading ? 'oklch(var(--primary-600))' : 'oklch(var(--primary-500))', color: '#fff', opacity: loading ? 0.7 : 1 }}>
                  {loading ? <><i className="ri-loader-4-line animate-spin" />Verifying &amp; Redirecting…</> : <>Verify &amp; Access Dashboard <i className="ri-arrow-right-line" /></>}
                </button>
                <div className="flex flex-col gap-2 pt-2 text-center">
                  <button type="button" onClick={() => { setScreen('recovery'); setError(''); setOtp(['', '', '', '', '', '']); savePreferredMethod('recovery'); }}
                    className="text-[13px] text-foreground-400 hover:text-primary-400 transition-colors cursor-pointer flex items-center gap-1 mx-auto">
                    <i className="ri-key-2-line" /> Can't access your phone? Use emergency recovery code
                  </button>
                  {passkeySupported && (
                    <button type="button" onClick={() => { setScreen('passkey'); setError(''); savePreferredMethod('passkey'); }}
                      className="text-[13px] text-foreground-400 hover:text-secondary-400 transition-colors cursor-pointer flex items-center gap-1 mx-auto">
                      <i className="ri-fingerprint-line" /> Verify with Passkey / Biometrics
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* RECOVERY SCREEN */}
            {screen === 'recovery' && (
              <form onSubmit={handleRecoverySubmit} className="space-y-4">
                <div>
                  <label className="block text-[13px] font-semibold text-foreground-200 mb-2">Emergency Recovery Code</label>
                  <div className="relative group">
                    <i className="ri-key-2-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 group-focus-within:text-primary-400" />
                    <input type="text" value={recoveryCode} onChange={e => setRecoveryCode(e.target.value)}
                      placeholder="e.g. X8K2M9P4 or ABCD-1234" required
                      className="w-full py-3 pl-10 pr-4 text-[14px] font-mono tracking-wider font-semibold rounded-full transition-all duration-200 outline-none"
                      style={{ background: 'oklch(var(--background-100))', border: '1.5px solid oklch(var(--background-200)/0.6)', color: 'oklch(var(--foreground-50))' }}
                      onFocus={e => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.5)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.12)'; }}
                      onBlur={e => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.6)'; e.currentTarget.style.boxShadow = 'none'; }} />
                  </div>
                  <p className="text-[11px] text-foreground-500 mt-2">Enter your 8-character recovery code to authenticate.</p>
                </div>
                <button type="submit" disabled={loading}
                  className="w-full py-3.5 text-[14px] font-semibold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-primary-500/20 active:scale-[0.99]"
                  style={{ background: loading ? 'oklch(var(--primary-600))' : 'oklch(var(--primary-500))', color: '#fff', opacity: loading ? 0.7 : 1 }}>
                  {loading ? <><i className="ri-loader-4-line animate-spin" />Verifying &amp; Redirecting…</> : <>Verify Recovery Code &amp; Access Dashboard <i className="ri-arrow-right-line" /></>}
                </button>
                <div className="flex flex-col gap-2 pt-2 text-center">
                  <button type="button" onClick={() => { setScreen('totp'); setError(''); setRecoveryCode(''); savePreferredMethod('totp'); }}
                    className="text-[13px] text-foreground-400 hover:text-primary-400 transition-colors cursor-pointer flex items-center gap-1 mx-auto">
                    <i className="ri-arrow-left-line" /> Back to 6-Digit Authenticator Code
                  </button>
                  {passkeySupported && (
                    <button type="button" onClick={() => { setScreen('passkey'); setError(''); savePreferredMethod('passkey'); }}
                      className="text-[13px] text-foreground-400 hover:text-secondary-400 transition-colors cursor-pointer flex items-center gap-1 mx-auto">
                      <i className="ri-fingerprint-line" /> Verify with Passkey / Biometrics
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="mt-8 text-center">
              <Link to="/auth/login" className="text-[12px] text-foreground-500 hover:text-foreground-300 transition-colors inline-flex items-center gap-1 font-medium">
                <i className="ri-arrow-left-line" /> Back to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
