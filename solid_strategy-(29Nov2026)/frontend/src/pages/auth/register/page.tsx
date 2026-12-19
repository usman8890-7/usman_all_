import { useState, useEffect, useRef, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { registerUser, getOAuthScopes } from '@/hooks/useUserPlan';
import type { PlanId } from '@/hooks/useUserPlan';
import apiClient from '@/services/api/apiClient';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import supabase from '@/lib/supabase';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--accent-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--primary-500)/0.03)' }} />
      <div className="absolute top-[50%] left-[50%] w-[300px] h-[300px] rounded-full blur-[100px] pointer-events-none animate-float-line-3"
        style={{ background: 'oklch(var(--secondary-500)/0.03)' }} />
    </>
  );
}

// Perks list with distinct feature colors for icon & icon-border hover
const perks = [
  { icon: 'ri-robot-2-line', title: '10 Active Bots', desc: 'Run up to 10 strategies simultaneously', color: '#006ae8' },
  { icon: 'ri-brain-line', title: 'AI Strategy Builder', desc: 'Generate strategies from natural language', color: '#009910' },
  { icon: 'ri-bar-chart-grouped-line', title: '5-Year Backtesting', desc: 'Test against historical market data', color: '#e08e00' },
  { icon: 'ri-shield-check-line', title: 'SOC2 Security', desc: 'Enterprise-grade encryption & compliance', color: '#EF4444' },
  { icon: 'ri-global-line', title: 'Multi-Exchange Sync', desc: 'Connect Binance, Bybit, Coinbase & more', color: '#8B5CF6' },
  { icon: 'ri-shield-flash-line', title: 'Smart Risk Controls', desc: 'Automated stop-loss, take-profit & drawdown limits', color: '#F97316' },
  { icon: 'ri-flashlight-line', title: 'Zero-Latency Execution', desc: 'Sub-millisecond trade execution via direct API', color: '#02a1bd' },
];

function PerkCard({ perk }: { perk: typeof perks[0] }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="flex items-start gap-3 p-3 rounded-2xl transition-colors duration-200"
      style={{
        background: 'oklch(var(--background-100)/0.6)',
        border: '1px solid oklch(var(--background-200)/0.3)',
      }}
    >
      {/* Icon badge matching exact smooth squircle radius from landing page StatsSection */}
      <div
        className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 transition-colors duration-200"
        style={{
          background: 'oklch(var(--background-200)/0.4)',
          border: `1px solid ${hovered ? perk.color : 'oklch(var(--background-200)/0.6)'}`,
        }}
      >
        <i
          className={`${perk.icon} text-base transition-colors duration-200`}
          style={{ color: hovered ? perk.color : 'oklch(var(--foreground-300))' }}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div
          className="text-[12.5px] font-semibold transition-colors duration-200"
          style={{ color: hovered ? 'oklch(var(--foreground-50))' : 'oklch(var(--foreground-200))' }}
        >
          {perk.title}
        </div>
        <div className="text-[11px] text-foreground-500 mt-0.5">{perk.desc}</div>
      </div>
      <i
        className="ri-arrow-right-line text-xs mt-1.5 transition-colors duration-200"
        style={{ color: hovered ? perk.color : 'oklch(var(--foreground-600))' }}
      />
    </div>
  );
}

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org',
  'throwaway.email', 'sharklasers.com', 'trashmail.com', 'fakeinbox.com', 'getnada.com', 'tempinbox.com',
  'dispostable.com', 'maildrop.cc', 'harakirimail.com', 'mintemail.com', 'spam4.me', 'guerrillamail.info',
  'guerrillamail.biz', 'guerrillamail.org', 'guerrillamail.net', 'guerrillamail.de', 'grr.la', 'pokemail.net',
  'spam.la', 'tmpmail.org', 'tmpx.sa.com', 'moakt.co', 'moakt.cc',
]);

function isDisposableEmail(email: string): boolean {
  const domain = email.split('@')[1]?.toLowerCase();
  return domain ? DISPOSABLE_DOMAINS.has(domain) : false;
}

function BrandLogo({
  brandColor,
  label,
  title,
  children,
  src,
}: {
  brandColor: string;
  darkBrandColor?: string;
  label?: string;
  title?: string;
  children?: React.ReactNode | ((hovered: boolean) => React.ReactNode);
  src?: string;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={title || label || 'Exchange'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: src ? '0' : '5px',
        cursor: 'pointer',
        opacity: hovered ? 1 : 0.45,
        color: hovered ? brandColor : '#737373',
        transform: hovered ? 'scale(1.06)' : 'scale(1)',
        transition: 'all 250ms ease',
        userSelect: 'none',
        flexShrink: 0,
      }}
    >
      {src ? (
        <img
          src={src}
          alt={label}
          style={{
            height: '15px',
            width: 'auto',
            display: 'block',
            filter: hovered
              ? 'none'
              : 'grayscale(1) brightness(0.5)',
            transition: 'filter 250ms ease',
          }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      ) : (
        <>
          {typeof children === 'function' ? children(hovered) : children}
          {label && (
            <span
              style={{
                fontFamily: 'Inter, sans-serif',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                color: 'inherit',
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </span>
          )}
        </>
      )}
    </div>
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

type AccountType = 'individual' | 'institution';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Read ?plan= param — passed from /plans page when user clicks Free or paid plan
  const planFromUrl = (searchParams.get('plan') as PlanId) || 'free';

  const [accountType, setAccountType] = useState<AccountType>('individual');

  // Individual states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');

  // Institution states
  const [companyName, setCompanyName] = useState('');
  const [repName, setRepName] = useState('');
  const [taxId, setTaxId] = useState('');

  // Common states
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [showReferral, setShowReferral] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState('');
  const [error, setError] = useState('');
  const [emailWarning, setEmailWarning] = useState('');
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [usernameWarning, setUsernameWarning] = useState('');
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [suggestedPassword, setSuggestedPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [usernameFocused, setUsernameFocused] = useState(false);
  const [suggestionApplied, setSuggestionApplied] = useState(false);
  const usernameSuggestionApplied = useRef(false);

  const generateUsernameSuggestions = (first: string, last: string) => {
    const cleanFirst = first.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanLast = last.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanFirst || !cleanLast) return [];
    
    const formats = [
      `${cleanFirst}.${cleanLast}`,
      `${cleanFirst}_${cleanLast}`,
      `${cleanFirst}${cleanLast}`
    ];
    
    const suggestions: string[] = [];
    const usedNumbers = new Set<number>();
    while (suggestions.length < 3) {
      const randomNum = Math.floor(10 + Math.random() * 90);
      if (!usedNumbers.has(randomNum)) {
        usedNumbers.add(randomNum);
        const baseFormat = formats[suggestions.length % formats.length];
        suggestions.push(`${baseFormat}${randomNum}`);
      }
    }
    return suggestions;
  };

  const generateStrongPassword = () => {
    const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const special = '!@#$%^&*';
    
    let pw = '';
    pw += uppercase[Math.floor(Math.random() * uppercase.length)];
    pw += lowercase[Math.floor(Math.random() * lowercase.length)];
    pw += numbers[Math.floor(Math.random() * numbers.length)];
    pw += special[Math.floor(Math.random() * special.length)];
    
    const all = uppercase + lowercase + numbers + special;
    for (let i = 0; i < 8; i++) {
      pw += all[Math.floor(Math.random() * all.length)];
    }
    
    return pw.split('').sort(() => 0.5 - Math.random()).join('');
  };

  useEffect(() => {
    setSuggestedPassword(generateStrongPassword());
  }, []);

  const handleContactChange = (val: string) => {
    setContact(val);
    if (val.includes('@') && isDisposableEmail(val)) {
      setEmailWarning('Temporary/disposable emails are not allowed. Please use a real business or personal email.');
    } else {
      setEmailWarning('');
    }
  };

  const checkUsernameAvailability = async (val: string) => {
    const cleanVal = val.trim();
    if (!cleanVal || cleanVal.length < 3) {
      setUsernameWarning('');
      setUsernameSuggestions([]);
      return;
    }
    setCheckingUsername(true);
    try {
      const res = await apiClient('/auth/check-username', {
        method: 'POST',
        body: JSON.stringify({
          username: cleanVal,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        }),
      });
      if (res.exists) {
        setUsernameWarning('Username is already taken.');
        if (res.suggestions && res.suggestions.length > 0) {
          setUsernameSuggestions(res.suggestions);
        } else {
          setUsernameSuggestions([]);
        }
      } else {
        setUsernameWarning('');
        setUsernameSuggestions([]);
      }
    } catch (err) {
      console.error('Failed to check username availability:', err);
    } finally {
      setCheckingUsername(false);
    }
  };

  const applyUsernameSuggestion = (suggestion: string) => {
    usernameSuggestionApplied.current = true;
    setUsername(suggestion);
    setUsernameWarning('');
    setUsernameSuggestions([]);
  };

  const checkEmailAvailability = async (val: string) => {
    const cleanVal = val.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanVal || !emailRegex.test(cleanVal)) {
      return;
    }
    setCheckingEmail(true);
    try {
      const res = await apiClient('/auth/check-email', {
        method: 'POST',
        body: JSON.stringify({ email: cleanVal }),
      });
      if (res.exists) {
        setEmailWarning('An account with this email address already exists. Please log in instead.');
      } else {
        setEmailWarning('');
      }
    } catch (err) {
      console.error('Failed to check email availability:', err);
    } finally {
      setCheckingEmail(false);
    }
  };

  // Debounced check for username
  useEffect(() => {
    if (accountType !== 'individual') {
      setUsernameWarning('');
      setUsernameSuggestions([]);
      return;
    }
    const cleanVal = username.trim();
    if (!cleanVal) {
      setUsernameWarning('');
      setUsernameSuggestions([]);
      return;
    }
    if (usernameSuggestionApplied.current) {
      usernameSuggestionApplied.current = false;
      return;
    }
    if (cleanVal.length < 3) {
      setUsernameWarning('Username must be at least 3 characters.');
      setUsernameSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      checkUsernameAvailability(username);
    }, 500);
    return () => clearTimeout(timer);
  }, [username, accountType, firstName, lastName]);

  useEffect(() => {
    if (firstName.trim() && lastName.trim() && usernameFocused && username.trim() === '') {
      setUsernameSuggestions(generateUsernameSuggestions(firstName, lastName));
    }
  }, [firstName, lastName, usernameFocused, username]);

  // Debounced check for email
  useEffect(() => {
    const cleanVal = contact.trim();
    if (!cleanVal) {
      setEmailWarning('');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanVal)) {
      setEmailWarning('Please enter a valid email address.');
      return;
    }
    if (isDisposableEmail(cleanVal)) {
      setEmailWarning('Temporary/disposable emails are not allowed.');
      return;
    }
    const timer = setTimeout(() => {
      checkEmailAvailability(cleanVal);
    }, 600);
    return () => clearTimeout(timer);
  }, [contact]);

  const passwordRules = [
    { id: 'length', label: 'At least 8 characters', valid: password.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A-Z)', valid: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter (a-z)', valid: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0-9)', valid: /[0-9]/.test(password) },
    { id: 'special', label: 'One special character (!@#$%^&*)', valid: /[!@#$%^&*]/.test(password) },
  ];

  const validCount = passwordRules.filter((r) => r.valid).length;
  const strengthColors = ['#ed2f2f', '#ed2f2f', '#eb7623', '#e89200', '#039e5b', '#039e5b'];
  const strengthLabels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'];

  const isFormValid = (() => {
    const hasEmail = contact.trim().length > 0;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isEmailValid = emailRegex.test(contact) && !isDisposableEmail(contact) && !emailWarning;

    const isPasswordValid = password.length >= 8 && validCount >= 3;
    const isConfirmPasswordValid = confirmPassword === password;

    if (!agreed || !hasEmail || !isEmailValid || !isPasswordValid || !isConfirmPasswordValid) {
      return false;
    }

    if (accountType === 'individual') {
      const hasFirstName = firstName.trim().length > 0;
      const hasLastName = lastName.trim().length > 0;
      const isUsernameValid = username.trim().length >= 3 && !usernameWarning;
      return hasFirstName && hasLastName && isUsernameValid;
    } else {
      const hasCompanyName = companyName.trim().length > 0;
      const hasRepName = repName.trim().length > 0;
      return hasCompanyName && hasRepName;
    }
  })();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setError('');
    setLoading(true);

    try {
      // 1. Check username availability if individual
      if (accountType === 'individual') {
        const checkUserRes = await apiClient('/auth/check-username', {
          method: 'POST',
          body: JSON.stringify({
            username: username.trim(),
            firstName: firstName.trim(),
            lastName: lastName.trim(),
          }),
        });
        if (checkUserRes.exists) {
          setUsernameWarning('Username is already taken.');
          if (checkUserRes.suggestions && checkUserRes.suggestions.length > 0) {
            setUsernameSuggestions(checkUserRes.suggestions);
          } else {
            setUsernameSuggestions([]);
          }
          setLoading(false);
          return;
        }
      }

      // 2. Check email availability
      const checkEmailRes = await apiClient('/auth/check-email', {
        method: 'POST',
        body: JSON.stringify({ email: contact.trim() }),
      });
      if (checkEmailRes.exists) {
        setEmailWarning('An account with this email address already exists. Please log in instead.');
        setLoading(false);
        return;
      }

      const name = accountType === 'individual'
        ? `${firstName.trim()} ${lastName.trim()}`
        : companyName.trim();

      // Generate a 6-digit OTP locally
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Save pending registration details and code in sessionStorage
      sessionStorage.setItem('ss_otp_code', code);
      sessionStorage.setItem('ss_pending_signup', JSON.stringify({
        email: contact.trim(),
        password,
        name,
        username,
        accountType,
        plan: planFromUrl,
      }));

      // Call our backend API endpoint (which uses Spacemail SMTP via noreply@solid-strategy.com)
      await apiClient('/auth/otp', {
        method: 'POST',
        body: JSON.stringify({
          email: contact.trim(),
          code,
          type: 'signup',
        }),
      });

      setLoading(false);
      const postVerifyRedirect = planFromUrl === 'free' || !planFromUrl
        ? '/auth/trial'
        : planFromUrl === 'trial'
        ? '/auth/trial'
        : `/app/checkout?plan=${planFromUrl}`;

      // Redirect to custom OTP verification screen
      navigate(`/auth/otp?destination=${encodeURIComponent(contact.trim())}&mode=verify&method=email&redirect=${encodeURIComponent(postVerifyRedirect)}`);
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code. Please try again.');
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: string) => {
    setSocialLoading(provider);
    setError('');
    const providerObj = socialProviders.find(s => s.id === provider);
    const providerLabel = providerObj ? providerObj.label : provider;
    try {
      const providersToTry = provider === 'linkedin'
        ? ['linkedin_oidc', 'linkedin']
        : [provider];

      const redirectDest = planFromUrl === 'trial' ? '/auth/trial' : `/app/dashboard${planFromUrl ? `?plan=${planFromUrl}` : ''}`;
      const callbackUrl = `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectDest)}`;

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
      setSocialLoading('');
    } catch (err: any) {
      setError(err.message || 'Social login initialization failed.');
      setSocialLoading('');
    }
  };

  const commonInputStyles = {
    background: 'oklch(var(--background-100))',
    border: '1.5px solid oklch(var(--background-200)/0.5)',
    color: 'oklch(var(--foreground-50))',
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-10" style={{ background: 'oklch(var(--background-50))' }}>
      <style>{`
        input[type="search"]::-webkit-search-decoration,
        input[type="search"]::-webkit-search-cancel-button,
        input[type="search"]::-webkit-search-results-button,
        input[type="search"]::-webkit-search-results-decoration {
          display: none !important;
          -webkit-appearance: none !important;
        }
      `}</style>
      <FloatingOrbs />
      <AuthThemeToggle />

      {/* Centered Card Wrapper matching LoginPage for all screen sizes */}
      <div className="w-full max-w-[1280px] flex rounded-3xl relative z-10 my-auto">

        {/* Left: Branding */}
        <div className="hidden lg:flex flex-col justify-between w-[50%] shrink-0 p-10 xl:p-14"
          style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
          <div>
            <Logo size="lg" className="mb-10" />

            <div className="max-w-[460px]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold mb-6"
                style={{ background: 'oklch(var(--accent-500)/0.06)', border: '1px solid oklch(var(--accent-500)/0.12)', color: 'oklch(var(--accent-400))' }}>
                <i className="ri-sparkling-2-line text-xs" />
                14-day free trial · No credit card required
              </span>

              <h1 className="text-[42px] xl:text-[48px] font-bold leading-[1.08] mb-4 tracking-tight font-heading text-foreground-50">
                Start trading<br />
                <span className="gradient-text-accent">smarter.</span>
              </h1>
              <p className="text-[14px] leading-relaxed text-foreground-400 max-w-[420px] mb-6">
                Join 50,000+ traders & institutions using AI to automate strategies and generate consistent returns.
              </p>
            </div>

            {/* Platform Features Grid */}
            <div className="grid grid-cols-1 gap-2.5 max-w-[460px]">
              {perks.map((p) => (
                <PerkCard key={p.title} perk={p} />
              ))}
            </div>
          </div>

          {/* Bottom Stats, Testimonial & Trusted By Section */}
          <div className="space-y-4 pt-6 max-w-[460px]">
            {/* Stat Cards */}
            <div className="flex gap-3">
              {[
                { value: '50K+', label: 'Active Traders' },
                { value: '$2.8B', label: 'Monthly Volume' },
                { value: '68.4%', label: 'Avg. Win Rate' },
              ].map((s) => (
                <div key={s.label} className="flex-1 p-3 rounded-2xl"
                  style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
                  <div className="text-[20px] font-bold font-heading text-foreground-50 mb-0.5">{s.value}</div>
                  <div className="text-[10.5px] text-foreground-500 font-medium whitespace-nowrap">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Testimonial Quote Card */}
            <div className="flex items-center gap-3 p-3.5 rounded-2xl"
              style={{ background: 'oklch(var(--background-100)/0.6)', border: '1px solid oklch(var(--background-200)/0.3)' }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0"
                style={{ background: 'oklch(var(--primary-500)/0.15)', color: 'oklch(var(--primary-400))' }}>
                JD
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11.5px] italic text-foreground-300 leading-snug">
                  &ldquo;Solid Strategy helped our fund achieve 312% returns in 8 months with zero manual intervention.&rdquo;
                </p>
                <div className="flex items-center gap-1 mt-1 text-[10px] text-[#FFC107]">
                  <i className="ri-star-fill" />
                  <i className="ri-star-fill" />
                  <i className="ri-star-fill" />
                  <i className="ri-star-fill" />
                  <i className="ri-star-fill" />
                </div>
              </div>
            </div>

            {/* Exchange Logos — Trusted By */}
            <div className="pt-2">
              <p style={{
                fontFamily: 'Inter, sans-serif',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'oklch(var(--foreground-600))',
                marginBottom: '14px',
              }}>
                Trusted by professional traders worldwide
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'nowrap', width: '100%' }}>
                <BrandLogo brandColor="#F3BA2F" label="Binance">
                  <svg height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="M16.624 13.9202l2.7175 2.7154-7.353 7.353-7.353-7.352 2.7175-2.7164 4.6355 4.6595 4.6356-4.6595zm4.6366-4.6366L24 12l-2.7154 2.7164L18.5682 12l2.6924-2.7164zm-9.272.001l2.7163 2.6914-2.7164 2.7174v-.001L9.2721 12l2.7164-2.7154zm-9.2722-.001L5.4088 12l-2.6914 2.6924L0 12l2.7164-2.7164zM11.9885.0115l7.353 7.329-2.7174 2.7154-4.6356-4.6356-4.6355 4.6595-2.7174-2.7154 7.353-7.353z"/>
                  </svg>
                </BrandLogo>

                <BrandLogo brandColor="oklch(var(--foreground-50))" label="" title="Bybit">
                  {(hovered) => (
                    <svg height="13" viewBox="0 0 52 16" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
                      <text x="0" y="13.5" fontFamily="Inter, system-ui, -apple-system, sans-serif" fontWeight="800" fontSize="14" letterSpacing="0.02em" fill="currentColor">BYB</text>
                      <rect x="34" y="0" width="3" height="13.8" rx="1.2" fill={hovered ? '#F7A600' : 'currentColor'} />
                      <text x="39.5" y="13.5" fontFamily="Inter, system-ui, -apple-system, sans-serif" fontWeight="800" fontSize="14" fill="currentColor">T</text>
                    </svg>
                  )}
                </BrandLogo>

                <BrandLogo brandColor="oklch(var(--foreground-50))" label="" title="OKX">
                  <svg height="13" viewBox="0 0 37 11" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <rect x="0" y="0" width="3" height="3"/>
                    <rect x="4" y="0" width="3" height="3"/>
                    <rect x="8" y="0" width="3" height="3"/>
                    <rect x="0" y="4" width="3" height="3"/>
                    <rect x="8" y="4" width="3" height="3"/>
                    <rect x="0" y="8" width="3" height="3"/>
                    <rect x="4" y="8" width="3" height="3"/>
                    <rect x="8" y="8" width="3" height="3"/>
                    <rect x="13" y="0" width="3" height="3"/>
                    <rect x="21" y="0" width="3" height="3"/>
                    <rect x="13" y="4" width="3" height="3"/>
                    <rect x="17" y="4" width="3" height="3"/>
                    <rect x="13" y="8" width="3" height="3"/>
                    <rect x="21" y="8" width="3" height="3"/>
                    <rect x="26" y="0" width="3" height="3"/>
                    <rect x="34" y="0" width="3" height="3"/>
                    <rect x="30" y="4" width="3" height="3"/>
                    <rect x="26" y="8" width="3" height="3"/>
                    <rect x="34" y="8" width="3" height="3"/>
                  </svg>
                </BrandLogo>

                <BrandLogo brandColor="#23AF91" label="KuCoin">
                  <svg height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="m7.928 11.996 7.122 7.122 4.49-4.49a2.004 2.004 0 0 1 2.865 0 2.004 2.004 0 0 1 0 2.865l-5.918 5.918a2.058 2.058 0 0 1-2.883 0l-8.541-8.542v5.07a2.034 2.034 0 1 1-4.07 0V4.043a2.034 2.034 0 1 1 4.07 0v5.088L13.604.589a2.058 2.058 0 0 1 2.883 0l5.918 5.918c.785.803.785 2.088 0 2.865-.804.785-2.089.785-2.865 0l-4.49-4.49zM15.05 9.96a2.038 2.038 0 0 0-2.053 2.035c0 1.133.902 2.052 2.035 2.052a2.038 2.038 0 0 0 2.053-2.035v-.018a2.07 2.07 0 0 0-2.035-2.034z"/>
                  </svg>
                </BrandLogo>

                <BrandLogo brandColor="#5741D9" label="kraken">
                  <svg height="12" viewBox="0 0 56 44" fill="currentColor" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
                    <path fillRule="evenodd" d="
                      M0 44 C0 0 56 0 56 44 Z
                      M7 44 C8 20 18 20 19 44 Z
                      M24 44 C25 20 33 20 34 44 Z
                      M39 44 C40 20 50 20 51 44 Z
                    "/>
                  </svg>
                </BrandLogo>

                <BrandLogo brandColor="#0052FF" label="coinbase">
                  <svg height="14" viewBox="0 0 100 100" fill="currentColor" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
                    <path fillRule="evenodd" d="
                      M 50 0 
                      A 50 50 0 1 1 50 100 
                      A 50 50 0 1 1 50 0 
                      Z 
                      M 81.177 32 
                      A 36 36 0 1 0 81.177 68 
                      L 67.32 60 
                      A 20 20 0 1 1 67.32 40 
                      Z
                    " />
                  </svg>
                </BrandLogo>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Form */}
        <div className="flex-1 flex items-center justify-center p-8 lg:p-12 xl:p-14">
          <div className="w-full max-w-[420px]">
            <div className="lg:hidden text-center mb-8 flex justify-center">
              <Logo size="md" className="mb-6" />
            </div>

            <div className="mb-6">
              <h2 className="text-[32px] font-bold mb-1.5 tracking-tight font-heading text-foreground-50">Create account</h2>
              <p className="text-[14px] text-foreground-400">Free forever to start. No credit card required.</p>
            </div>

            {/* Account Type Selector (Individual vs Institution / Business) */}
            <div className="flex p-1 bg-background-100/80 rounded-full border border-background-200/50 mb-6">
              <button
                type="button"
                onClick={() => { setAccountType('individual'); setError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
                  accountType === 'individual'
                    ? 'bg-primary-500 text-white shadow-xs'
                    : 'text-foreground-400 hover:text-foreground-200'
                }`}
              >
                <i className="ri-user-line text-sm" />
                Individual
              </button>
              <button
                type="button"
                onClick={() => { setAccountType('institution'); setError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-[12px] font-semibold transition-all duration-200 cursor-pointer ${
                  accountType === 'institution'
                    ? 'bg-primary-500 text-white shadow-xs'
                    : 'text-foreground-400 hover:text-foreground-200'
                }`}
              >
                <i className="ri-building-4-line text-sm" />
                Institution / Business
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-5">
              {socialProviders.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSocialLogin(s.id)}
                  disabled={socialLoading !== ''}
                  className="relative flex items-center justify-center gap-2.5 w-full py-2.5 px-3 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer border border-background-200/60 hover:border-primary-500/40 hover:bg-background-100/90 active:scale-[0.98] shadow-xs group disabled:opacity-60"
                  style={{
                    background: 'oklch(var(--background-100)/0.7)',
                    color: 'oklch(var(--foreground-100))',
                  }}
                >
                  {socialLoading === s.id ? (
                    <i className="ri-loader-4-line animate-spin text-sm text-primary-400" />
                  ) : (
                    s.icon
                  )}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>

            <div className="relative flex items-center justify-center my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-background-200/50" />
              </div>
              <div className="relative px-3 text-[11px] font-semibold uppercase tracking-wider text-foreground-500 bg-background-50">
                or sign up with
              </div>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-[20px] flex items-start gap-3 text-[13px] animate-slide-up"
                style={{ background: 'oklch(var(--danger-500)/0.06)', border: '1px solid oklch(var(--danger-500)/0.12)', color: 'oklch(var(--danger-400))' }}>
                <i className="ri-error-warning-line text-base shrink-0 mt-px" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="on">
              {/* INDIVIDUAL ACCOUNT FORM FIELDS */}
              {accountType === 'individual' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">First name</label>
                      <div className="relative group">
                        <i className="ri-user-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                        <input
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="e.g. John"
                          autoComplete="given-name"
                          required
                          className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                          style={commonInputStyles}
                          onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                          onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">Last name</label>
                      <div className="relative group">
                        <i className="ri-user-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                        <input
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="e.g. Doe"
                          autoComplete="family-name"
                          required
                          className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                          style={commonInputStyles}
                          onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                          onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">
                      User<span style={{ display: 'none' }}>-bypass-autofill-</span>name
                    </label>
                    <div className="relative group">
                      <i className="ri-at-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                      <input
                        type="search"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                        placeholder="e.g. johndoe"
                        autoComplete="off"
                        name="ss-user-profile-handle"
                        required
                        className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                        style={{
                          ...commonInputStyles,
                          border: `1.5px solid ${usernameWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)'}`,
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)';
                          e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)';
                          setUsernameFocused(true);
                          if (firstName.trim() && lastName.trim() && usernameSuggestions.length === 0) {
                            setUsernameSuggestions(generateUsernameSuggestions(firstName, lastName));
                          }
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = usernameWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)';
                          e.currentTarget.style.boxShadow = 'none';
                          setTimeout(() => setUsernameFocused(false), 250);
                        }}
                      />
                    </div>
                    {usernameWarning ? (
                      <p className="text-[11px] font-medium mt-1.5 text-danger-400 flex items-center gap-1.5 animate-slide-up">
                        <i className="ri-error-warning-line text-xs" />
                        {usernameWarning}
                      </p>
                    ) : checkingUsername ? (
                      <p className="text-[11px] font-medium mt-1.5 text-foreground-500 flex items-center gap-1">
                        <i className="ri-loader-4-line animate-spin text-xs" />
                        Checking availability...
                      </p>
                    ) : (
                      <p className="text-[10px] text-foreground-500 mt-1.5">
                        Your unique username (lowercase, no spaces)
                      </p>
                    )}

                    {firstName.trim() !== '' && lastName.trim() !== '' && usernameFocused && usernameSuggestions.length > 0 && (
                      <div className="mt-2.5 p-3 rounded-2xl border border-background-200/30 bg-background-100/30 space-y-2 animate-slide-up">
                        <p className="text-[12px] font-semibold text-foreground-500/75 flex items-center gap-1.5">
                          <i className="ri-lightbulb-line text-primary-400 text-sm" />
                          Try suggestions:
                        </p>
                        <div className="flex flex-col gap-1.5 pt-0.5">
                          {usernameSuggestions.map((sug) => (
                            <div key={sug} className="flex items-center justify-between text-[11.5px] font-medium text-foreground-400 bg-background-200/20 border border-background-300/10 py-1.5 px-3 rounded-xl hover:border-primary-500/20 transition-all duration-200">
                              <span className="flex items-center gap-1.5">
                                <i className="ri-user-follow-line text-primary-400 text-xs" />
                                <span className="font-mono text-primary-300 font-semibold select-all text-[12px]">{sug}</span>
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(sug);
                                  applyUsernameSuggestion(sug);
                                }}
                                className="text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1 cursor-pointer focus:outline-none font-semibold"
                                title="Copy and apply username"
                              >
                                <i className="ri-file-copy-line text-xs" />
                                <span>Apply</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* INSTITUTION / BUSINESS ACCOUNT FORM FIELDS */}
              {accountType === 'institution' && (
                <>
                  <div>
                    <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">Company / Institution name</label>
                    <div className="relative group">
                      <i className="ri-building-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. Apex Capital Management"
                        autoComplete="organization"
                        required
                        className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                        style={commonInputStyles}
                        onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                        onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">Contact person / Representative</label>
                    <div className="relative group">
                      <i className="ri-user-star-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                      <input
                        type="text"
                        value={repName}
                        onChange={(e) => setRepName(e.target.value)}
                        placeholder="e.g. Sarah Jenkins (Managing Director)"
                        autoComplete="name"
                        required
                        className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                        style={commonInputStyles}
                        onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                        onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">
                      Tax ID / Registration number <span className="text-foreground-500 text-[11px] font-normal">(Optional)</span>
                    </label>
                    <div className="relative group">
                      <i className="ri-file-text-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                      <input
                        type="text"
                        value={taxId}
                        onChange={(e) => setTaxId(e.target.value)}
                        placeholder="e.g. US-987654321"
                        autoComplete="off"
                        className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                        style={commonInputStyles}
                        onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                        onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* COMMON CONTACT FIELD: EMAIL OR PHONE NUMBER */}
              <div>
                <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">
                  {accountType === 'institution' ? 'Business Email or Phone number' : 'Email or Phone number'}
                </label>
                <div className="relative group">
                  <i className={`${contact.includes('@') ? 'ri-mail-line' : (/\d/.test(contact) ? 'ri-smartphone-line' : 'ri-mail-line')} absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400`} />
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => handleContactChange(e.target.value)}
                    placeholder={accountType === 'institution' ? 'e.g. desk@company.com or +1 555 000 0000' : 'e.g. john@example.com or +1 555 000 0000'}
                    autoComplete="email"
                    name="email"
                    required
                    className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                    style={{
                      ...commonInputStyles,
                      border: `1.5px solid ${emailWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)'}`,
                    }}
                    onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                    onBlur={(e) => { e.currentTarget.style.borderColor = emailWarning ? 'oklch(var(--danger-500)/0.5)' : 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                  />
                </div>
                {emailWarning ? (
                  <p className="text-[11px] font-medium mt-1.5 text-danger-400 flex items-center gap-1">
                    <i className="ri-error-warning-line text-xs" />
                    {emailWarning}
                  </p>
                ) : checkingEmail ? (
                  <p className="text-[11px] font-medium mt-1.5 text-foreground-500 flex items-center gap-1">
                    <i className="ri-loader-4-line animate-spin text-xs" />
                    Checking availability...
                  </p>
                ) : (
                  <p className="text-[10px] text-foreground-500 mt-1.5">
                    {accountType === 'institution'
                      ? 'Use your business email or official contact number'
                      : 'Sign up using your email address or mobile phone number'}
                  </p>
                )}
              </div>

              {/* PASSWORD FIELD */}
              <div>
                <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">Password</label>
                <div className="relative group">
                  <i className="ri-lock-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPassword(val);
                      if (val.length === 0) {
                        setSuggestionApplied(false);
                        setSuggestedPassword(generateStrongPassword());
                      } else {
                        setSuggestionApplied(false);
                      }
                    }}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    name="ss-user-password"
                    required
                    className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                    style={{
                      ...commonInputStyles,
                    } as React.CSSProperties}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)';
                      e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)';
                      setPasswordFocused(true);
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)';
                      e.currentTarget.style.boxShadow = 'none';
                      setTimeout(() => setPasswordFocused(false), 250);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    <i className={`${showPassword ? 'ri-eye-line' : 'ri-eye-off-line'} text-base`} />
                  </button>
                </div>

                {/* Suggested strong password */}
                {passwordFocused && suggestedPassword && (
                  <div className="mt-1.5 flex items-center justify-between text-[11.5px] font-medium text-foreground-400 bg-background-100/30 border border-background-200/20 py-1.5 px-3 rounded-xl animate-slide-up">
                    <span className="flex items-center gap-1.5">
                      <i className="ri-key-2-line text-primary-400 text-xs" />
                      Suggested: <span className="font-mono text-primary-300 font-semibold select-all">{suggestedPassword}</span>
                      <button
                        type="button"
                        onClick={() => setSuggestedPassword(generateStrongPassword())}
                        className="text-foreground-500 hover:text-foreground-300 transition-colors focus:outline-none cursor-pointer"
                        title="Generate another password suggestion"
                      >
                        <i className="ri-refresh-line text-[10px]" />
                      </button>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(suggestedPassword);
                        setPassword(suggestedPassword);
                        setConfirmPassword(suggestedPassword);
                        setSuggestionApplied(true);
                        setCopied(true);
                        setSuggestedPassword('');
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1.5 cursor-pointer focus:outline-none"
                      title="Copy and apply password"
                    >
                      <i className={copied ? "ri-check-line text-xs text-green-400" : "ri-file-copy-line text-xs"} />
                      <span>{copied ? "Applied!" : "Apply"}</span>
                    </button>
                  </div>
                )}

                {/* Password strength & rules - shown when typing */}
                {password.length > 0 && !suggestionApplied && (
                  <div className="mt-2.5 p-3 rounded-2xl border border-background-200/40 bg-background-100/40 space-y-2.5 animate-slide-up">
                    <div>
                      <div className="flex gap-1.5 mb-1.5">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <div
                            key={i}
                            className="flex-1 h-1 rounded-full transition-all duration-300"
                            style={{
                              background: i <= validCount ? strengthColors[validCount] : 'oklch(var(--background-300))',
                              boxShadow: i <= validCount ? `0 0 6px ${strengthColors[validCount]}40` : 'none',
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-foreground-500">Password strength:</span>
                        <span className="font-semibold" style={{ color: strengthColors[validCount] }}>
                          {strengthLabels[validCount]}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-background-200/30">
                      {passwordRules.map((rule) => (
                        <div key={rule.id} className="flex items-center gap-1.5 text-[11px]">
                          <i className={`${rule.valid ? 'ri-checkbox-circle-fill text-[#018a48]' : 'ri-close-circle-line text-foreground-500'} text-xs shrink-0`} />
                          <span className={rule.valid ? 'text-foreground-200 font-medium' : 'text-foreground-500'}>
                            {rule.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CONFIRM / RETRY PASSWORD FIELD - HIDDEN by default, UNHIDDEN when user types password */}
              {password.length > 0 && (
                <div className="animate-slide-up">
                  <label className="block text-[13px] font-medium mb-1.5 text-foreground-300">Confirm password</label>
                  <div className="relative group">
                    <i className="ri-lock-check-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      name="ss-user-confirm-password"
                      required
                      className="w-full py-2.5 pl-10 pr-12 text-[14px] font-medium rounded-[20px] transition-all duration-200 outline-none placeholder:text-foreground-500/40"
                      style={{
                        ...commonInputStyles,
                        border: `1.5px solid ${
                          confirmPassword.length > 0
                            ? confirmPassword === password
                              ? '#00a856'
                              : 'oklch(var(--danger-500)/0.5)'
                            : 'oklch(var(--background-200)/0.5)'
                        }`,
                      } as React.CSSProperties}
                      onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor =
                          confirmPassword.length > 0
                            ? confirmPassword === password
                              ? '#00a856'
                              : 'oklch(var(--danger-500)/0.5)'
                            : 'oklch(var(--background-200)/0.5)';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors text-foreground-500 hover:text-foreground-300"
                      title={showConfirmPassword ? "Hide password" : "Show password"}
                    >
                      <i className={`${showConfirmPassword ? 'ri-eye-line' : 'ri-eye-off-line'} text-base`} />
                    </button>
                  </div>
                  {confirmPassword.length > 0 && (
                    <p className={`text-[11px] font-medium mt-1.5 flex items-center gap-1 ${confirmPassword === password ? 'text-[#00974e]' : 'text-danger-400'}`}>
                      <i className={`${confirmPassword === password ? 'ri-checkbox-circle-fill' : 'ri-error-warning-line'} text-xs`} />
                      {confirmPassword === password ? 'Passwords match' : 'Passwords do not match'}
                    </p>
                  )}
                </div>
              )}

              {/* Referral Code (Optional) */}
              <div className="pt-1">
                {!showReferral ? (
                  <button
                    type="button"
                    onClick={() => setShowReferral(true)}
                    className="text-[12px] font-medium text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <i className="ri-ticket-2-line text-sm" />
                    Have a referral code? <span className="text-foreground-500 font-normal">(Optional)</span>
                  </button>
                ) : (
                  <div className="animate-slide-up space-y-1.5">
                    <div className="flex justify-between items-center text-[12px]">
                      <label className="font-medium text-foreground-300">Referral code <span className="text-foreground-500 font-normal">(Optional)</span></label>
                      <button type="button" onClick={() => { setShowReferral(false); setReferralCode(''); }} className="text-foreground-500 hover:text-foreground-300 text-[11px] cursor-pointer">Remove</button>
                    </div>
                    <div className="relative group">
                      <i className="ri-ticket-2-line absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-foreground-500 transition-colors duration-200 group-focus-within:text-primary-400" />
                      <input
                        type="text"
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                        placeholder="e.g. SOLID2026"
                        autoComplete="off"
                        className="w-full py-2.5 pl-10 pr-4 text-[14px] font-medium rounded-full transition-all duration-200 outline-none placeholder:text-foreground-500/40 uppercase tracking-wider"
                        style={commonInputStyles}
                        onFocus={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--primary-500)/0.4)'; e.currentTarget.style.boxShadow = '0 0 0 3px oklch(var(--primary-500)/0.08)'; }}
                        onBlur={(e) => { e.currentTarget.style.borderColor = 'oklch(var(--background-200)/0.5)'; e.currentTarget.style.boxShadow = 'none'; }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2.5 pt-1">
                <button type="button" onClick={() => setAgreed(!agreed)}
                  className="relative w-[18px] h-[18px] rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 cursor-pointer mt-0.5"
                  style={{
                    background: agreed ? 'oklch(var(--primary-500))' : 'transparent',
                    border: `1.5px solid ${agreed ? 'oklch(var(--primary-500))' : 'oklch(var(--background-300))'}`,
                  }}>
                  {agreed && (
                    <svg className="w-3 h-3 text-white" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="2.5 7 5.5 10 11.5 3.5" />
                    </svg>
                  )}
                </button>
                <span className="text-[12px] leading-relaxed text-foreground-500 select-none cursor-pointer" onClick={() => setAgreed(!agreed)}>
                  I agree to the{' '}
                  <Link to="/legal/terms" className="text-foreground-300 hover:text-foreground-200 underline underline-offset-2 transition-colors">Terms of Service</Link>
                  {' & '}
                  <Link to="/legal/privacy" className="text-foreground-300 hover:text-foreground-200 underline underline-offset-2 transition-colors">Privacy Policy</Link>
                </span>
              </div>

               <button type="submit" disabled={!isFormValid || loading}
                 className="w-full py-3 text-[14px] font-semibold rounded-full transition-all duration-300 flex items-center justify-center gap-2 whitespace-nowrap"
                 style={{
                   background: (!isFormValid || loading) ? 'oklch(var(--background-300)/0.5)' : 'oklch(var(--accent-500))',
                   color: (!isFormValid || loading) ? 'oklch(var(--foreground-500))' : '#000',
                   opacity: loading ? 0.7 : (!isFormValid ? 0.5 : 1),
                   cursor: (!isFormValid || loading) ? 'not-allowed' : 'pointer',
                   border: (!isFormValid || loading) ? '1px solid oklch(var(--background-300)/0.8)' : 'none',
                 }}
                 onMouseEnter={(e) => { if (isFormValid && !loading) e.currentTarget.style.background = 'oklch(var(--accent-600))'; }}
                 onMouseLeave={(e) => { if (isFormValid && !loading) e.currentTarget.style.background = 'oklch(var(--accent-500))'; }}>
                 {loading ? (
                   <><i className="ri-loader-4-line animate-spin" />Creating account...</>
                 ) : (
                   <>{accountType === 'institution' ? 'Create Institution Account' : 'Get started free'} <i className="ri-arrow-right-line" /></>
                 )}
               </button>
            </form>

            <p className="text-center text-[13px] mt-8 text-foreground-500">
              Already have an account?{' '}
              <Link to="/auth/login" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors">
                Sign in <i className="ri-arrow-right-up-line text-[11px]" />
              </Link>
            </p>

            <div className="mt-5 pt-3 border-t border-background-200/30 flex items-center justify-center gap-3 text-[11px] text-foreground-500">
              <Link to="/legal" className="hover:text-foreground-300 transition-colors">Legal Center</Link>
              <span>&bull;</span>
              <Link to="/legal/risk" className="hover:text-foreground-300 transition-colors">Risk Disclaimer</Link>
              <span>&bull;</span>
              <Link to="/legal/security" className="hover:text-foreground-300 transition-colors">Security Policy</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}