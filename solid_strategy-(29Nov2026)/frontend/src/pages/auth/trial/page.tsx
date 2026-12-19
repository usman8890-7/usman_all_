import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getUserPlanState, hasEmailUsedTrial, activatePlan, markTrialUsedForEmail } from '@/hooks/useUserPlan';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import {
  VisaLogo,
  MastercardLogo,
  AmexLogo,
  DiscoverLogo,
  JcbLogo,
  UnionPayLogo,
  GooglePayTabLogo,
  PayPalTabLogo,
  CryptoTabLogo,
} from '@/components/common/PaymentLogos';

function FloatingOrbs() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
    </div>
  );
}

const trialPerks = [
  '10 Active Crypto Trading Bots 24/7',
  'Unlimited AI Strategy Generation',
  '$100,000 Virtual Crypto Paper Balance',
  'Binance, Bybit, OKX & KuCoin API Integration',
  '5-Year Historical Crypto Data Backtesting',
  'Instant Telegram & Email Trade Alerts',
];

const cryptoMarketsList = [
  'Crypto Spot (Binance, Bybit, OKX)',
  'Crypto Futures & Derivatives',
  'DeFi & DEX Protocols',
];

// Region logic: Gulf & Europe/Americas = No Card Required; Asia & Africa = Card Verification Required
const gulfEuropeCountries = [
  'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Kuwait', 'Oman', 'Bahrain',
  'United Kingdom', 'United States', 'Canada', 'Germany', 'France', 'Italy',
  'Spain', 'Australia', 'Netherlands', 'Switzerland', 'Sweden', 'Norway', 'Singapore', 'Japan'
];

const asianAfricanCountries = [
  'Pakistan', 'India', 'Bangladesh', 'Nigeria', 'Kenya', 'Egypt', 'Ghana',
  'Philippines', 'Indonesia', 'Vietnam', 'South Africa', 'Sri Lanka', 'Nepal', 'Morocco'
];

const allCountries = [
  'Afghanistan', 'Albania', 'Algeria', 'Andorra', 'Angola', 'Antigua and Barbuda', 'Argentina', 'Armenia', 'Australia', 'Austria',
  'Azerbaijan', 'Bahamas', 'Bahrain', 'Bangladesh', 'Barbados', 'Belarus', 'Belgium', 'Belize', 'Benin', 'Bhutan',
  'Bolivia', 'Bosnia and Herzegovina', 'Botswana', 'Brazil', 'Brunei', 'Bulgaria', 'Burkina Faso', 'Burundi', 'Cambodia', 'Cameroon',
  'Canada', 'Cape Verde', 'Central African Republic', 'Chad', 'Chile', 'China', 'Colombia', 'Comoros', 'Congo', 'Costa Rica',
  'Croatia', 'Cuba', 'Cyprus', 'Czech Republic', 'Denmark', 'Djibouti', 'Dominica', 'Dominican Republic', 'Ecuador', 'Egypt',
  'El Salvador', 'Equatorial Guinea', 'Eritrea', 'Estonia', 'Eswatini', 'Ethiopia', 'Fiji', 'Finland', 'France', 'Gabon',
  'Gambia', 'Georgia', 'Germany', 'Ghana', 'Greece', 'Grenada', 'Guatemala', 'Guinea', 'Guyana', 'Haiti',
  'Honduras', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy',
  'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kiribati', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Latvia',
  'Lebanon', 'Lesotho', 'Liberia', 'Libya', 'Liechtenstein', 'Lithuania', 'Luxembourg', 'Madagascar', 'Malawi', 'Malaysia',
  'Maldives', 'Mali', 'Malta', 'Marshall Islands', 'Mauritania', 'Mauritius', 'Mexico', 'Micronesia', 'Moldova', 'Monaco',
  'Mongolia', 'Montenegro', 'Morocco', 'Mozambique', 'Myanmar', 'Namibia', 'Nauru', 'Nepal', 'Netherlands', 'New Zealand',
  'Nicaragua', 'Niger', 'Nigeria', 'North Macedonia', 'Norway', 'Oman', 'Pakistan', 'Palau', 'Palestine', 'Panama',
  'Papua New Guinea', 'Paraguay', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Romania', 'Russia', 'Rwanda',
  'Saint Kitts and Nevis', 'Saint Lucia', 'Saint Vincent and the Grenadines', 'Samoa', 'San Marino', 'Saudi Arabia', 'Senegal', 'Serbia', 'Seychelles', 'Sierra Leone',
  'Singapore', 'Slovakia', 'Slovenia', 'Solomon Islands', 'Somalia', 'South Africa', 'South Korea', 'South Sudan', 'Spain', 'Sri Lanka',
  'Sudan', 'Suriname', 'Sweden', 'Switzerland', 'Syria', 'Taiwan', 'Tajikistan', 'Tanzania', 'Thailand', 'Timor-Leste',
  'Togo', 'Tonga', 'Trinidad and Tobago', 'Tunisia', 'Turkey', 'Turkmenistan', 'Tuvalu', 'Uganda', 'Ukraine', 'United Arab Emirates',
  'United Kingdom', 'United States', 'Uruguay', 'Uzbekistan', 'Vanuatu', 'Vatican City', 'Venezuela', 'Vietnam', 'Yemen', 'Zambia', 'Zimbabwe'
];

export default function TrialPage() {
  const navigate = useNavigate();

  // Anti-bypass: if user has already consumed a trial in the past and is not in onboarding
  useEffect(() => {
    const state = getUserPlanState();
    if (state.isLoggedIn && state.trialUsed && state.currentPlan !== 'trial') {
      navigate('/app/checkout?plan=pro&cycle=1y', { replace: true });
      return;
    }
  }, [navigate]);

  // Prefill user details from signup session
  useEffect(() => {
    const trialInfoStr = sessionStorage.getItem('ss_trial_user_info');
    if (trialInfoStr) {
      try {
        const info = JSON.parse(trialInfoStr);
        if (info.name) setFullName(info.name);
        if (info.email) setEmail(info.email);
      } catch (e) {}
    } else {
      const savedEmail = sessionStorage.getItem('ss_login_prefill_email');
      if (savedEmail) setEmail(savedEmail);
    }
  }, []);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  // Personal Identity & Billing Info
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('United Arab Emirates');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateProvince, setStateProvince] = useState('');
  const [zipCode, setZipCode] = useState('');

  // Preferences & Environment
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(['Crypto Spot (Binance, Bybit, OKX)', 'Crypto Futures & Derivatives']);
  const [environment, setEnvironment] = useState<'paper' | 'live'>('paper');

  // Payment Method selection: 'paypal' | 'card' | 'gpay' | 'crypto'
  const [paymentMethod, setPaymentMethod] = useState<'paypal' | 'card' | 'gpay' | 'crypto'>('card');
  const [billingZip, setBillingZip] = useState('');

  // Card verification details (for Asia/Africa region required verification)
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Determine if card verification is required based on selected country
  const requiresCardVerification = asianAfricanCountries.includes(country);

  const toggleMarket = (m: string) => {
    setSelectedMarkets((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const handleStep1Submit = (e: FormEvent) => {
    e.preventDefault();
    setStep(2);
  };

  const handleSkipStep2 = () => {
    if (zipCode.trim()) {
      setBillingZip(zipCode.trim());
    }
    setStep(3);
  };

  const handleStep2Submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) { setError('Please enter your Full Name.'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Please enter a valid Email Address.'); return; }
    if (!phone.trim()) { setError('Please enter Mobile Phone Number.'); return; }
    if (!dob) { setError('Please enter Date of Birth.'); return; }
    if (!addressLine1.trim()) { setError('Please enter Street Address (Line 1).'); return; }
    if (!city.trim()) { setError('Please enter City.'); return; }
    if (!stateProvince.trim()) { setError('Please enter State / Province.'); return; }
    if (!zipCode.trim()) { setError('Please enter ZIP / Postal Code.'); return; }

    // Check if this email has already used trial
    if (email.trim() && hasEmailUsedTrial(email.trim())) {
      setError('This email has already been used for a free trial. Please proceed to paid checkout.');
      setTimeout(() => navigate('/app/checkout?plan=pro&cycle=1y'), 3000);
      return;
    }

    setBillingZip(zipCode.trim());
    setStep(3);
  };

  const handleCardNumberChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
    setCardNumber(formatted);
  };

  const handleExpiryChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  const detectCardBrand = (num: string) => {
    const clean = num.replace(/\s/g, '');
    if (clean.startsWith('4')) return 'VISA';
    if (clean.startsWith('5') || clean.startsWith('2')) return 'MASTERCARD';
    if (clean.startsWith('62')) return 'UNIONPAY';
    if (clean.startsWith('34') || clean.startsWith('37')) return 'AMEX';
    return 'CARD';
  };

  const handleStep3Submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    // Trial = $0, no card required. But if user chose card payment, validate it.
    if (paymentMethod === 'card' && requiresCardVerification) {
      if (!cardName.trim()) {
        setError('Please enter Cardholder Name.');
        return;
      }
      if (!cardNumber.trim() || cardNumber.replace(/\s/g, '').length < 15) {
        setError('Please enter a valid Credit or Debit card number.');
        return;
      }
      if (!cardExpiry.trim() || cardExpiry.length < 5) {
        setError('Please enter Card Expiry Date (MM/YY).');
        return;
      }
      if (!cardCvc.trim() || cardCvc.length < 3) {
        setError('Please enter 3-digit CVC code.');
        return;
      }
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      // Activate trial plan in state (anti-reuse)
      activatePlan('trial');
      if (email.trim()) markTrialUsedForEmail(email.trim());
      setStep(4);
    }, 1500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative p-4 sm:p-6 lg:p-10" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />
      <AuthThemeToggle />

        {/* Centered Page Layout Container without Outer Card Box Styling */}
        <div className="w-full max-w-[1240px] flex relative z-10 my-auto">

          {/* Left Side: Onboarding Progress & Trial Benefits */}
          <div className="hidden lg:flex flex-col justify-between w-[46%] shrink-0 p-10 xl:p-14"
            style={{ borderRight: '1px solid oklch(var(--background-200)/0.4)' }}>
            <div>
              <Logo size="lg" className="mb-12" />

              {/* Stepper Indicator */}
              <div className="flex items-center gap-2 mb-8">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-2 flex-1">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                        step === i
                          ? 'bg-primary-500 text-white shadow-md shadow-primary-500/25 scale-110'
                          : step > i
                          ? 'bg-accent-500 text-white shadow-md shadow-accent-500/20'
                          : 'bg-background-100 text-foreground-500 border border-background-200/50'
                      }`}
                    >
                      {step > i ? (
                        <i className="ri-check-line text-sm font-bold text-white" />
                      ) : i}
                    </div>
                    {i < 4 && (
                      <div className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                        step > i ? 'bg-accent-500' : 'bg-background-200/40'
                      }`} />
                    )}
                  </div>
                ))}
              </div>

              <div className="max-w-[420px]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold mb-5"
                  style={{ background: 'oklch(var(--primary-500)/0.06)', border: '1px solid oklch(var(--primary-500)/0.12)', color: 'oklch(var(--primary-400))' }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-500 animate-pulse-dot" />
                  14-Day Free Crypto Pro Trial
                </span>

                <h1 className="text-[36px] xl:text-[44px] font-bold leading-[1.1] mb-4 tracking-tight font-heading text-foreground-50">
                  {step === 1 && <>Activate your<br /><span className="gradient-text-primary">Crypto Pro Trial.</span></>}
                  {step === 2 && <>Personal & Identity<br /><span className="gradient-text-primary">Verification.</span></>}
                  {step === 3 && <>Complete your<br /><span className="gradient-text-primary">Checkout.</span></>}
                  {step === 4 && <>Your Pro Account is<br /><span className="gradient-text-primary">Now Active!</span></>}
                </h1>

                <p className="text-[14px] leading-relaxed text-foreground-400">
                  {step === 1 && '$0 due today. Access 10 crypto trading bots, AI backtesting, and paper trading.'}
                  {step === 2 && 'Enter user identity details for compliance and account verification.'}
                  {step === 3 && 'Select a payment method and complete checkout. $0.00 due today.'}
                  {step === 4 && 'All Pro features unlocked! Start building and testing AI crypto strategies.'}
                </p>
              </div>
            </div>

            {/* Included Features List */}
            <div className="space-y-2 max-w-[440px] mt-6">
              {trialPerks.map((perk, idx) => (
                <div key={idx} className="flex items-center gap-3 p-2.5 rounded-xl transition-all"
                  style={{ background: 'oklch(var(--background-100)/0.5)', border: '1px solid oklch(var(--background-200)/0.25)' }}>
                  <i className="ri-check-line text-base font-bold text-accent-400 shrink-0" />
                  <span className="text-[12px] font-medium text-foreground-200">{perk}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Side: Step Form Content */}
          <div className="flex-1 flex items-center justify-center p-6 lg:p-10 xl:p-12">
            <div className={`w-full ${step === 3 ? 'max-w-[850px]' : 'max-w-[500px]'}`}>

              {/* STEP 1: Plan Selection & Checkout Direct Option */}
              {step === 1 && (
                <form onSubmit={handleStep1Submit} className="animate-fade-in space-y-6">
                  <div>
                    <h2 className="text-[26px] font-bold mb-1 tracking-tight font-heading text-foreground-50">
                      Select 14-Day Free Trial
                    </h2>
                    <p className="text-[13px] text-foreground-400">
                      $0 due today. Full Pro access to AI crypto trading bots.
                    </p>
                  </div>

                  {/* Billing Cycle Switcher */}
                  <div className="flex p-1.5 rounded-full bg-background-100 border border-background-200/80 shadow-3xs">
                    <button
                      type="button"
                      onClick={() => setBillingCycle('monthly')}
                      className={`flex-1 py-2 px-3 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer border ${
                        billingCycle === 'monthly'
                          ? 'shadow-sm font-bold'
                          : 'text-foreground-400 hover:text-foreground-100 border-transparent'
                      }`}
                      style={
                        billingCycle === 'monthly'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              color: 'oklch(var(--foreground-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)',
                            }
                          : undefined
                      }
                    >
                      Monthly Billing
                    </button>

                    <button
                      type="button"
                      onClick={() => setBillingCycle('annual')}
                      className={`flex-1 py-2 px-3 rounded-full text-[13px] font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer border ${
                        billingCycle === 'annual'
                          ? 'shadow-sm font-bold'
                          : 'text-foreground-400 hover:text-foreground-100 border-transparent'
                      }`}
                      style={
                        billingCycle === 'annual'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              color: 'oklch(var(--foreground-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)',
                            }
                          : undefined
                      }
                    >
                      <span>Annual Billing</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-accent-500/10 text-accent-400 font-bold border border-accent-500/20">
                        Save 20%
                      </span>
                    </button>
                  </div>

                  {/* Featured Trial Card */}
                  <div className="p-5 rounded-3xl border-2 border-primary-500/40 relative"
                    style={{ background: 'oklch(var(--background-100))' }}>
                    <div className="absolute -top-3 right-6 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary-500 text-white shadow-xs">
                      Most Popular
                    </div>

                    <div className="flex items-baseline justify-between mb-3">
                      <div>
                        <h3 className="text-lg font-bold text-foreground-50 font-heading">Pro Crypto Trader</h3>
                        <p className="text-[12px] text-foreground-400">14-Day Free Trial</p>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-bold text-primary-400 font-heading">$0.00</span>
                        <span className="text-[11px] text-foreground-500 block">for 14 days</span>
                      </div>
                    </div>

                    <div className="py-2.5 px-3 rounded-2xl bg-background-50/80 border border-background-200/40 text-[12px] text-foreground-300 flex items-center justify-between mb-3">
                      <span>After 14 days:</span>
                      <span className="font-semibold text-foreground-50">
                        {billingCycle === 'annual' ? '$39/mo (billed annually)' : '$49/mo'}
                      </span>
                    </div>
                  </div>



                  {/* Direct Subscription Purchase Option */}
                  <div className="p-3.5 rounded-2xl bg-background-100 border border-background-200/50 flex items-center justify-between">
                    <div>
                      <div className="text-[13px] font-semibold text-foreground-100">Want to buy directly?</div>
                      <div className="text-[11px] text-foreground-500">Skip trial & proceed to Checkout</div>
                    </div>
                    <Link
                      to="/app/checkout?plan=pro"
                      className="px-4 py-2 rounded-full bg-background-50 border border-background-200/80 text-[12px] font-semibold text-primary-400 hover:text-primary-300 transition-colors whitespace-nowrap"
                    >
                      Go to Checkout <i className="ri-arrow-right-line" />
                    </Link>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 text-[14px] font-semibold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <span>Continue to Identity Verification</span>
                    <i className="ri-arrow-right-line" />
                  </button>
                </form>
              )}

              {/* STEP 2: Personal Identity Verification Details */}
              {step === 2 && (
                <form onSubmit={handleStep2Submit} className="animate-fade-in space-y-4 pr-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-[24px] font-bold mb-1 tracking-tight font-heading text-foreground-50">
                        Personal Details & Identity
                      </h2>
                      <p className="text-[13px] text-foreground-400">
                        Please provide complete details for user verification and compliance.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSkipStep2}
                      className="px-3.5 py-1.5 rounded-full border border-background-200/80 hover:border-primary-500/30 text-[12px] font-bold text-foreground-400 hover:text-primary-500 hover:bg-primary-500/5 dark:hover:bg-primary-500/10 transition-all cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <span>Skip</span>
                      <i className="ri-skip-right-line text-[13px]" />
                    </button>
                  </div>

                  {error && (
                    <div className="p-3 rounded-2xl text-[12px] bg-danger-500/10 border border-danger-500/20 text-danger-400 flex items-center gap-2">
                      <i className="ri-error-warning-line text-base shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* 1. Contact & Identity Information */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full legal name"
                          required
                          className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@company.com"
                          required
                          className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Mobile Phone Number *
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+1 (555) 000-0000"
                          required
                          className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Date of Birth *
                        </label>
                        <input
                          type="date"
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          required
                          className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Country of Residence *
                        </label>
                        <div className="relative">
                          <select
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            className="w-full py-2.5 pl-3.5 pr-10 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20 appearance-none cursor-pointer"
                          >
                            {allCountries.map((c) => (
                              <option key={c} value={c} className="bg-background-50 text-foreground-50">
                                {c}
                              </option>
                            ))}
                          </select>
                          <i className="ri-arrow-down-s-line text-foreground-400 text-base absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          Father / Guardian Name <span className="text-foreground-500 font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder="Enter father or guardian name"
                          className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Billing & Residential Address Group */}
                  <div className="pt-2 border-t border-background-200/40 space-y-3">
                    <span className="block text-[11px] font-bold text-foreground-400 uppercase tracking-wider">
                      Residential & Billing Address
                    </span>

                    <div>
                      <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                        Street Address (Line 1) *
                      </label>
                      <input
                        type="text"
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        placeholder="100 Financial Plaza, Suite 400"
                        required
                        className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                        Address Line 2 <span className="text-foreground-500 font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={addressLine2}
                        onChange={(e) => setAddressLine2(e.target.value)}
                        placeholder="Apartment, suite, unit, floor (optional)"
                        className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          City *
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g. New York"
                          required
                          className="w-full py-2.5 px-3 text-[12px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          State / Region *
                        </label>
                        <input
                          type="text"
                          value={stateProvince}
                          onChange={(e) => setStateProvince(e.target.value)}
                          placeholder="e.g. NY / State"
                          required
                          className="w-full py-2.5 px-3 text-[12px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-foreground-300 mb-1">
                          ZIP / Postal *
                        </label>
                        <input
                          type="text"
                          value={zipCode}
                          onChange={(e) => setZipCode(e.target.value)}
                          placeholder="ZIP / Postal code"
                          required
                          className="w-full py-2.5 px-3 text-[12px] font-medium rounded-[20px] bg-background-50 border border-background-200/80 text-foreground-50 placeholder:text-foreground-500/60 outline-none focus:border-primary-500/80 focus:ring-2 focus:ring-primary-500/20"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="py-3.5 px-6 rounded-full border border-background-200/80 text-[14px] font-bold text-foreground-400 hover:text-foreground-200 transition-all cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3.5 text-[14px] font-bold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-primary-500/20"
                    >
                      <span>Next: Setup Environment</span>
                      <i className="ri-arrow-right-line" />
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: Surfshark-Style Accordion Payment Method Redesign */}
              {step === 3 && (
                <form onSubmit={handleStep3Submit} className="animate-fade-in space-y-5">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight font-heading text-foreground-50 mb-1">
                        Choose a payment method
                      </h2>
                      <p className="text-[13px] text-foreground-300 leading-relaxed">
                        Select your preferred payment method. $0.00 due today for 14-day free trial.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="px-3.5 py-1.5 rounded-full border border-background-200/80 hover:border-primary-500/30 text-[12px] font-bold text-foreground-400 hover:text-primary-500 hover:bg-primary-500/5 dark:hover:bg-primary-500/10 transition-all cursor-pointer flex items-center gap-1 shrink-0"
                    >
                      <span>Skip</span>
                      <i className="ri-skip-right-line text-[13px]" />
                    </button>
                  </div>

                  {error && (
                    <div className="p-3.5 rounded-2xl text-[12px] bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2.5 animate-shake">
                      <i className="ri-error-warning-fill text-base shrink-0" />
                      <span className="font-medium">{error}</span>
                    </div>
                  )}

                  {/* Executive Payment Gateway Selector Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-2xl sm:rounded-full bg-background-100/90 dark:bg-background-100 border border-background-200/80 shadow-xs mb-6">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`h-11 sm:h-12 px-3 sm:px-4 rounded-xl sm:rounded-full text-[13.5px] sm:text-[14px] font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer border ${
                        paymentMethod === 'card'
                          ? 'shadow-sm text-foreground-50'
                          : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-50/50 dark:hover:bg-background-200/50 border-transparent'
                      }`}
                      style={
                        paymentMethod === 'card'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              color: 'oklch(var(--foreground-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)'
                            }
                          : undefined
                      }
                    >
                      <i className={`ri-bank-card-fill text-base sm:text-lg ${paymentMethod === 'card' ? 'text-primary-500 dark:text-primary-400' : 'text-foreground-400'}`} />
                      <span>Card</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('gpay')}
                      className={`h-11 sm:h-12 px-3 sm:px-4 rounded-xl sm:rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer border ${
                        paymentMethod === 'gpay'
                          ? 'shadow-sm'
                          : 'opacity-85 hover:opacity-100 hover:bg-background-50/50 dark:hover:bg-background-200/50 border-transparent'
                      }`}
                      style={
                        paymentMethod === 'gpay'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)'
                            }
                          : undefined
                      }
                    >
                      <GooglePayTabLogo />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('paypal')}
                      className={`h-11 sm:h-12 px-3 sm:px-4 rounded-xl sm:rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer border ${
                        paymentMethod === 'paypal'
                          ? 'shadow-sm'
                          : 'opacity-85 hover:opacity-100 hover:bg-background-50/50 dark:hover:bg-background-200/50 border-transparent'
                      }`}
                      style={
                        paymentMethod === 'paypal'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)'
                            }
                          : undefined
                      }
                    >
                      <PayPalTabLogo />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('crypto')}
                      className={`h-11 sm:h-12 px-3 sm:px-4 rounded-xl sm:rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer border ${
                        paymentMethod === 'crypto'
                          ? 'shadow-sm'
                          : 'opacity-85 hover:opacity-100 hover:bg-background-50/50 dark:hover:bg-background-200/50 border-transparent'
                      }`}
                      style={
                        paymentMethod === 'crypto'
                          ? {
                              backgroundColor: 'oklch(var(--background-50))',
                              borderColor: 'oklch(var(--background-200)/0.6)'
                            }
                          : undefined
                      }
                    >
                      <CryptoTabLogo />
                    </button>
                  </div>

                  {/* Active Payment Form Box */}
                  <div className="p-5 sm:p-6 rounded-3xl bg-background-100 border border-background-200/80 space-y-5 shadow-xs mb-5">

                    {/* 1. CREDIT OR DEBIT CARD FORM */}
                    {paymentMethod === 'card' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-background-200 pb-4 gap-3">
                          <span className="text-[15px] font-bold text-foreground-50 font-heading">
                            Credit or debit card
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <VisaLogo />
                            <MastercardLogo />
                            <AmexLogo />
                            <DiscoverLogo />
                            <JcbLogo />
                            <UnionPayLogo />
                          </div>
                        </div>

                        <div className="space-y-4">
                          {/* Row 1: Name and Card Number */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <div className="flex items-center gap-1.5 mb-1.5 h-5">
                                <label className="text-[12px] font-semibold text-foreground-200">
                                  Cardholder name
                                </label>
                              </div>
                              <input
                                type="text"
                                value={cardName}
                                onChange={(e) => setCardName(e.target.value)}
                                placeholder="Full name as printed on card"
                                required
                                className="w-full py-3 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 dark:bg-background-200/60 border border-background-200 dark:border-background-300 text-foreground-50 placeholder:text-foreground-400/60 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all shadow-3xs"
                              />
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5 mb-1.5 h-5">
                                <label className="text-[12px] font-semibold text-foreground-200">
                                  Card number
                                </label>
                                <i className="ri-information-line text-foreground-400 text-[13px] cursor-help" title="Input your 15-digit or 16-digit card number" />
                              </div>
                              <input
                                type="text"
                                value={cardNumber}
                                onChange={(e) => handleCardNumberChange(e.target.value)}
                                placeholder="0000 0000 0000 0000"
                                maxLength={19}
                                required
                                className="w-full py-3 px-3.5 text-[13px] font-mono font-medium rounded-[20px] bg-background-50 dark:bg-background-200/60 border border-background-200 dark:border-background-300 text-foreground-50 placeholder:text-foreground-400/60 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all tracking-wider shadow-3xs"
                              />
                            </div>
                          </div>

                          {/* Row 2: Expiry, CVC, Postal Code */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                              <div className="flex items-center gap-1.5 mb-1.5 h-5">
                                <label className="text-[12px] font-semibold text-foreground-200">
                                  Expiration date
                                </label>
                              </div>
                              <input
                                type="text"
                                value={cardExpiry}
                                onChange={(e) => handleExpiryChange(e.target.value)}
                                placeholder="MM/YY"
                                maxLength={5}
                                required
                                className="w-full py-3 px-3.5 text-[13px] font-mono font-medium rounded-[20px] bg-background-50 dark:bg-background-200/60 border border-background-200 dark:border-background-300 text-foreground-50 placeholder:text-foreground-400/60 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all text-center shadow-3xs"
                              />
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5 mb-1.5 h-5">
                                <label className="text-[12px] font-semibold text-foreground-200">
                                  CVV/CVC
                                </label>
                                <i className="ri-information-line text-foreground-400 text-[13px] cursor-help" title="3-digit or 4-digit security code on the back/front of your card" />
                              </div>
                              <input
                                type="text"
                                value={cardCvc}
                                onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                placeholder="000"
                                maxLength={4}
                                required
                                className="w-full py-3 px-3.5 text-[13px] font-mono font-medium rounded-[20px] bg-background-50 dark:bg-background-200/60 border border-background-200 dark:border-background-300 text-foreground-50 placeholder:text-foreground-400/60 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all text-center shadow-3xs"
                              />
                            </div>

                            <div>
                              <div className="flex items-center gap-1.5 mb-1.5 h-5">
                                <label className="text-[12px] font-semibold text-foreground-200">
                                  Postal code <span className="text-foreground-400 font-normal">(optional)</span>
                                </label>
                              </div>
                              <input
                                type="text"
                                value={billingZip}
                                onChange={(e) => setBillingZip(e.target.value)}
                                placeholder=""
                                className="w-full py-3 px-3.5 text-[13px] font-medium rounded-[20px] bg-background-50 dark:bg-background-200/60 border border-background-200 dark:border-background-300 text-foreground-50 placeholder:text-foreground-400/60 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all shadow-3xs"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Legal Notice */}
                        <div className="text-[11.5px] text-foreground-300 leading-relaxed pt-3 border-t border-background-200 space-y-2">
                          <p>
                            Services are subscription based and will automatically renew annually for an additional 1-year term after the first 2 years, <span className="font-semibold text-foreground-50">unless canceled</span>. You can cancel auto-renewal anytime by following the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">instructions</span> in your account settings. The renewal price is $219.48/year, VAT may apply. The price is subject to change, but we will notify you of any adjustments before charging. Payments are in USD and may include provider fees.
                          </p>
                          <p className="text-[11px] text-foreground-400">
                            By purchasing, you agree to the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">terms of service</span>, <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">auto-renewal terms</span>, to receive electronic documents, and acknowledge our <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">privacy policy</span>.
                          </p>
                        </div>

                        {/* Action Row */}
                        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-background-200">
                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-[200px] py-3.5 text-[14px] font-bold rounded-[20px] bg-primary-500 hover:bg-primary-600 text-white transition-all flex items-center justify-center gap-2 shadow-md shadow-primary-500/20 cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {loading ? (
                              <>
                                <i className="ri-loader-4-line text-lg animate-spin" />
                                <span>Processing...</span>
                              </>
                            ) : (
                              <span>Complete purchase</span>
                            )}
                          </button>

                          <div className="flex items-center gap-2.5 p-3.5 rounded-[20px] bg-background-50 dark:bg-background-200/50 border border-background-200/80 dark:border-background-300/60 flex-1 w-full">
                            <div className="w-7 h-7 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                              <i className="ri-shield-check-fill text-emerald-500 dark:text-emerald-400 text-base" />
                            </div>
                            <span className="text-[11.5px] text-foreground-200 font-medium leading-tight">
                              You're 100% backed by our 30-day money-back guarantee.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 2. GOOGLE PAY FORM */}
                    {paymentMethod === 'gpay' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="border-b border-background-200 pb-4 mb-2">
                          <span className="text-[15px] font-bold text-foreground-50 font-heading">
                            Google Pay
                          </span>
                        </div>
                        
                        {/* Legal Notice */}
                        <div className="text-[11.5px] text-foreground-300 leading-relaxed space-y-2">
                          <p>
                            Services are subscription based and will automatically renew annually for an additional 1-year term after the first 2 years, <span className="font-semibold text-foreground-50">unless canceled</span>. You can cancel auto-renewal anytime by following the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">instructions</span> in your account settings. The renewal price is $219.48/year, VAT may apply. The price is subject to change, but we will notify you of any adjustments before charging. Payments are in USD and may include provider fees.
                          </p>
                          <p className="text-[11px] text-foreground-400">
                            By purchasing, you agree to the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">terms of service</span>, <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">auto-renewal terms</span>, to receive electronic documents, and acknowledge our <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">privacy policy</span>.
                          </p>
                        </div>

                        {/* Action Row */}
                        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-background-200">
                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-[200px] py-3.5 text-[14px] font-bold rounded-[20px] bg-foreground-50 text-background-50 hover:opacity-90 transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer shrink-0 disabled:opacity-50 border border-background-200/50"
                          >
                            <span>Buy with</span>
                            <div className="flex items-center gap-1 select-none">
                              <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 shrink-0">
                                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                              </svg>
                              <span className="font-semibold text-current text-[14.5px] tracking-tight leading-none">Pay</span>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 p-3.5 rounded-[20px] bg-background-50 dark:bg-background-200/50 border border-background-200/80 dark:border-background-300/60 flex-1 w-full group hover:shadow-xs transition-all duration-300">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-all duration-300">
                              <i className="ri-shield-check-fill text-[15px]" />
                            </div>
                            <span className="text-[11.5px] text-foreground-200 font-semibold leading-tight select-none">
                              You're 100% backed by our 30-day money-back guarantee.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. PAYPAL FORM */}
                    {paymentMethod === 'paypal' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="border-b border-background-200 pb-4 mb-2">
                          <span className="text-[15px] font-bold text-foreground-50 font-heading">
                            PayPal
                          </span>
                        </div>

                        {/* Legal Notice */}
                        <div className="text-[11.5px] text-foreground-300 leading-relaxed space-y-2">
                          <p>
                            Services are subscription based and will automatically renew annually for an additional 1-year term after the first 2 years, <span className="font-semibold text-foreground-50">unless canceled</span>. You can cancel auto-renewal anytime by following the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">instructions</span> in your account settings. The renewal price is $219.48/year, VAT may apply. The price is subject to change, but we will notify you of any adjustments before charging. Payments are in USD and may include provider fees.
                          </p>
                          <p className="text-[11px] text-foreground-400">
                            By purchasing, you agree to the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">terms of service</span>, <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">auto-renewal terms</span>, to receive electronic documents, and acknowledge our <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">privacy policy</span>.
                          </p>
                        </div>

                        {/* Action Row */}
                        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-background-200">
                           <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-[200px] py-3.5 text-[14px] font-bold rounded-[20px] bg-[#ffc439] hover:bg-[#f2b92e] text-[#003087] transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            <span className="text-[#003087] font-semibold">Buy with</span>
                            <div className="flex items-center justify-center gap-1 select-none">
                              <svg viewBox="370 140 260 320" width="14" height="18" className="shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path fill="#001C64" d="M624.1 285.97c-7.23 41.2-40.84 72.34-84.95 72.34h-28c-5.71 0-11.46 5.29-12.37 11.13l-12.26 77.84c-.71 4.43-2.79 5.9-7.28 5.9H434.2c-4.55 0-5.63-1.52-4.95-6.02l5.17-53.82-54.06-2.79c-4.55 0-6.19-2.48-5.55-7.02l36.89-233.89c.71-4.43 3.47-6.33 7.94-6.33h93.55c45.04 0 73.52 30.31 77.01 69.62 26.79 18.1 39.32 42.18 33.9 73.04z"/>
                                <path fill="#0070E0" d="M448.13 306.19l-13.7 87.16-8.67 54.68c-.05.36-.08.74-.08 1.12 0 4.08 3.3 7.4 7.39 7.42l47.56.01a9.142 9.142 0 009.01-7.71l12.52-79.44c.7-4.43 4.51-7.69 9-7.7l27.99.01c44.09-.06 81.57-32.21 88.33-75.76 4.85-30.94-10.72-59.1-37.36-73.02a70.51 70.51 0 01-.86 9.83c-6.79 43.53-44.27 75.67-88.32 75.72h-43.82c-4.48 0-8.29 3.26-8.99 7.68z"/>
                                <path fill="#003087" d="M434.42 393.35h-55.39c-4.09-.02-7.39-3.35-7.39-7.44 0-.38.03-.75.08-1.12l37.32-236.65c.7-4.43 4.52-7.7 9-7.7h95.1c45.04 0 77.78 32.77 77.01 72.47a83.299 83.299 0 00-38.1-9.24h-79.97c-4.49 0-8.31 3.26-9.01 7.69l-14.94 94.83-13.7 87.16h-.01z"/>
                              </svg>
                              <span className="font-extrabold italic text-[#003087] text-[15px] tracking-tight leading-none font-sans">
                                Pay<span className="text-[#0079C1]">Pal</span>
                              </span>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 p-3.5 rounded-[20px] bg-background-50 dark:bg-background-200/50 border border-background-200/80 dark:border-background-300/60 flex-1 w-full group hover:shadow-xs transition-all duration-300">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-all duration-300">
                              <i className="ri-shield-check-fill text-[15px]" />
                            </div>
                            <span className="text-[11.5px] text-foreground-200 font-semibold leading-tight select-none">
                              You're 100% backed by our 30-day money-back guarantee.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4. CRYPTOCURRENCY FORM */}
                    {paymentMethod === 'crypto' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="border-b border-background-200 pb-4 mb-2">
                          <span className="text-[15px] font-bold text-foreground-50 font-heading">
                            Crypto Currencies
                          </span>
                        </div>

                        <p className="text-[12.5px] text-foreground-300 leading-relaxed">
                          This payment provider doesn't support automatic recurring payments, so your service will not renew. Payments are in USD and may include provider fees. You will be redirected to CoinGate to complete your purchase securely. Please read the CoinGate disclaimer for purchasers beforehand. It may take up to 24 hours to process your payment. You will get an email notification as soon as the service is active.
                        </p>

                        <p className="text-[11px] text-foreground-400">
                          By purchasing, you agree to the <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">terms of service</span>, <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">auto-renewal terms</span>, to receive electronic documents, and acknowledge our <span className="text-primary-500 dark:text-primary-400 underline hover:no-underline cursor-pointer">privacy policy</span>.
                        </p>

                        {/* Action Row */}
                        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4 border-t border-background-200">
                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-[200px] py-3.5 text-[14px] font-bold rounded-[20px] bg-primary-500 hover:bg-primary-600 text-white transition-all flex items-center justify-center gap-2 shadow-md shadow-primary-500/20 cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            {loading ? (
                              <>
                                <i className="ri-loader-4-line text-lg animate-spin" />
                                <span>Verifying...</span>
                              </>
                            ) : (
                              <span>Buy with CoinGate</span>
                            )}
                          </button>

                          <div className="flex items-center gap-3 p-3.5 rounded-[20px] bg-background-50 dark:bg-background-200/50 border border-background-200/80 dark:border-background-300/60 flex-1 w-full group hover:shadow-xs transition-all duration-300">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-all duration-300">
                              <i className="ri-shield-check-fill text-[15px]" />
                            </div>
                            <span className="text-[11.5px] text-foreground-200 font-semibold leading-tight select-none">
                              You're 100% backed by our 30-day money-back guarantee.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions & Security Guarantee */}
                  <div className="pt-3 flex items-center justify-between text-[11px] border-t border-background-200">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-4 py-1.5 rounded-full border border-background-200/80 text-[12px] font-semibold text-foreground-300 hover:text-foreground-100 hover:bg-background-50/50 dark:hover:bg-background-200/30 transition-all cursor-pointer flex items-center gap-1"
                    >
                      <i className="ri-arrow-left-s-line text-[14px]" />
                      <span>Back</span>
                    </button>
                    <div className="flex items-center gap-1.25 text-foreground-400 dark:text-foreground-300 font-medium select-none text-[11.5px] tracking-tight">
                      <i className="ri-lock-fill text-[13px] text-foreground-400/80 dark:text-foreground-500" />
                      <span>256-bit SSL Encryption</span>
                    </div>
                  </div>
                </form>
              )}

            {/* STEP 4: Success & Quick Launchpad */}
            {step === 4 && (
              <div className="animate-scale-in space-y-6 text-center">
                <div className="w-16 h-16 rounded-full bg-accent-500/10 border-2 border-accent-500/30 flex items-center justify-center mx-auto">
                  <i className="ri-checkbox-circle-fill text-3xl text-accent-400" />
                </div>

                <div>
                  <h2 className="text-[28px] font-bold mb-2 tracking-tight font-heading text-foreground-50">
                    Trial Verified & Activated!
                  </h2>
                  <p className="text-[13px] text-foreground-400 leading-relaxed">
                    Welcome <strong className="text-foreground-100">{fullName}</strong>! Your 14-Day Pro Crypto Trial is active.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-background-100 border border-background-200/50 text-left space-y-2 text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Verified User:</span>
                    <span className="font-semibold text-foreground-50">{fullName} ({fatherName})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Country & Region:</span>
                    <span className="font-semibold text-foreground-50">{country}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Card Verification:</span>
                    <span className="font-semibold text-accent-400">
                      {requiresCardVerification ? 'Card Verified ($0.00)' : 'Exempt (Gulf/Europe Policy)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-foreground-500">Amount Charged Today:</span>
                    <span className="font-bold text-accent-400">$0.00</span>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/app/ai/strategy-builder')}
                    className="w-full py-3.5 text-[14px] font-semibold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <i className="ri-brain-line text-lg" />
                    <span>Launch AI Strategy Builder</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/app/community/marketplace')}
                    className="w-full py-3 text-[13px] font-semibold rounded-full bg-background-100 border border-background-200/60 text-foreground-200 hover:text-foreground-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <i className="ri-store-2-line text-lg text-primary-400" />
                    <span>Explore Pre-Built Marketplace Bots</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/app/dashboard')}
                    className="w-full py-3 text-[13px] font-medium text-foreground-400 hover:text-foreground-200 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>Go to Trading Dashboard</span>
                    <i className="ri-arrow-right-line" />
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
