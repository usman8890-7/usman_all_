import { useState, useEffect, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import AuthThemeToggle from '@/components/auth/AuthThemeToggle';
import { useTheme } from '@/hooks/useTheme';
import { plans } from '@/pages/app/subscription/data';
import { getUserPlanState, activatePlan } from '@/hooks/useUserPlan';


function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
    </>
  );
}

interface DurationOption {
  readonly key: '1m' | '3m' | '6m' | '1y' | '2y';
  readonly label: string;
  readonly shortLabel: string;
  readonly multiplier: number;
  readonly discountBadge?: string;
  readonly billingText: string;
  readonly months: number;
}

const DURATIONS: readonly DurationOption[] = [
  { key: '1m', label: 'Monthly', shortLabel: '1M', multiplier: 1.0, billingText: 'Billed monthly', months: 1 },
  { key: '3m', label: '3 Months', shortLabel: '3M', multiplier: 0.9, discountBadge: '10% OFF', billingText: 'Billed quarterly', months: 3 },
  { key: '6m', label: '6 Months', shortLabel: '6M', multiplier: 0.8, discountBadge: '20% OFF', billingText: 'Billed biannually', months: 6 },
  { key: '1y', label: '1 Year', shortLabel: '1Y', multiplier: 0.7, discountBadge: '30% OFF', billingText: 'Billed annually', months: 12 },
  { key: '2y', label: '2 Years', shortLabel: '2Y', multiplier: 0.55, discountBadge: '45% OFF', billingText: 'Billed biennially', months: 24 },
];

type DurationKey = typeof DURATIONS[number]['key'];

const currencies = {
  USD: { symbol: '$', rate: 1.0, label: 'USD ($) — US Dollar' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€) — Euro' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£) — British Pound' },
  PKR: { symbol: 'Rs ', rate: 278.50, label: 'PKR (Rs) — Pakistani Rupee' },
  INR: { symbol: '₹', rate: 83.50, label: 'INR (₹) — Indian Rupee' },
  AED: { symbol: 'AED ', rate: 3.67, label: 'AED — UAE Dirham' },
  SAR: { symbol: 'SAR ', rate: 3.75, label: 'SAR — Saudi Riyal' },
  CAD: { symbol: 'C$', rate: 1.37, label: 'CAD (C$) — Canadian Dollar' },
  AUD: { symbol: 'A$', rate: 1.51, label: 'AUD (A$) — Australian Dollar' },
  SGD: { symbol: 'S$', rate: 1.34, label: 'SGD (S$) — Singapore Dollar' },
  QAR: { symbol: 'QAR ', rate: 3.64, label: 'QAR — Qatari Riyal' },
  KWD: { symbol: 'KWD ', rate: 0.31, label: 'KWD — Kuwaiti Dinar' },
  OMR: { symbol: 'OMR ', rate: 0.38, label: 'OMR — Omani Rial' },
  BHD: { symbol: 'BHD ', rate: 0.38, label: 'BHD — Bahraini Dinar' },
  JPY: { symbol: '¥', rate: 155.0, label: 'JPY (¥) — Japanese Yen' },
  CNY: { symbol: '¥', rate: 7.25, label: 'CNY (¥) — Chinese Yuan' },
  CHF: { symbol: 'CHF ', rate: 0.90, label: 'CHF — Swiss Franc' },
  TRY: { symbol: '₺', rate: 32.50, label: 'TRY (₺) — Turkish Lira' },
  NZD: { symbol: 'NZ$', rate: 1.63, label: 'NZD — New Zealand Dollar' },
  ZAR: { symbol: 'R ', rate: 18.40, label: 'ZAR (R) — South African Rand' },
};

type CurrencyKey = keyof typeof currencies;

const cryptoWallets = {
  usdt_trc20: { name: 'USDT (TRC20)', address: 'TYqS8mK4B5H2vN9xL1pW3qZ7rT5Y8uV2xP', network: 'TRON (TRC20)' },
  usdt_erc20: { name: 'USDT (ERC20)', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', network: 'Ethereum (ERC20)' },
  btc: { name: 'Bitcoin (BTC)', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', network: 'Bitcoin Network' },
};

const countryMetadata: Record<string, { currency: CurrencyKey; taxRate: number }> = {
  'United States': { currency: 'USD', taxRate: 0.08 },
  'Germany': { currency: 'EUR', taxRate: 0.19 },
  'France': { currency: 'EUR', taxRate: 0.20 },
  'United Kingdom': { currency: 'GBP', taxRate: 0.20 },
  'Pakistan': { currency: 'PKR', taxRate: 0.16 },
  'India': { currency: 'INR', taxRate: 0.18 },
  'United Arab Emirates': { currency: 'AED', taxRate: 0.05 },
  'Saudi Arabia': { currency: 'SAR', taxRate: 0.15 },
  'Canada': { currency: 'CAD', taxRate: 0.13 },
  'Australia': { currency: 'AUD', taxRate: 0.10 },
  'Singapore': { currency: 'SGD', taxRate: 0.09 },
  'Qatar': { currency: 'QAR', taxRate: 0.05 },
  'Kuwait': { currency: 'KWD', taxRate: 0.05 },
  'Oman': { currency: 'OMR', taxRate: 0.05 },
  'Bahrain': { currency: 'BHD', taxRate: 0.05 },
  'Japan': { currency: 'JPY', taxRate: 0.10 },
  'China': { currency: 'CNY', taxRate: 0.13 },
  'Switzerland': { currency: 'CHF', taxRate: 0.077 },
  'Turkey': { currency: 'TRY', taxRate: 0.20 },
  'New Zealand': { currency: 'NZD', taxRate: 0.15 },
  'South Africa': { currency: 'ZAR', taxRate: 0.15 },
};

const countriesList = Object.keys(countryMetadata);

const detectRegion = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz.includes('Karachi')) return { country: 'Pakistan', currency: 'PKR' as CurrencyKey };
    if (tz.includes('Dubai') || tz.includes('Abu_Dhabi')) return { country: 'United Arab Emirates', currency: 'AED' as CurrencyKey };
    if (tz.includes('Riyadh')) return { country: 'Saudi Arabia', currency: 'SAR' as CurrencyKey };
    if (tz.includes('London')) return { country: 'United Kingdom', currency: 'GBP' as CurrencyKey };
    if (tz.includes('Calcutta') || tz.includes('Kolkata')) return { country: 'India', currency: 'INR' as CurrencyKey };
    if (tz.includes('Sydney') || tz.includes('Melbourne')) return { country: 'Australia', currency: 'AUD' as CurrencyKey };
    if (tz.includes('Singapore')) return { country: 'Singapore', currency: 'SGD' as CurrencyKey };
    if (tz.includes('Qatar') || tz.includes('Doha')) return { country: 'Qatar', currency: 'QAR' as CurrencyKey };
    if (tz.includes('Kuwait')) return { country: 'Kuwait', currency: 'KWD' as CurrencyKey };
    if (tz.includes('Muscat')) return { country: 'Oman', currency: 'OMR' as CurrencyKey };
    if (tz.includes('Bahrain')) return { country: 'Bahrain', currency: 'BHD' as CurrencyKey };
    if (tz.includes('Tokyo')) return { country: 'Japan', currency: 'JPY' as CurrencyKey };
    if (tz.includes('Shanghai') || tz.includes('Urumqi')) return { country: 'China', currency: 'CNY' as CurrencyKey };
    if (tz.includes('Zurich')) return { country: 'Switzerland', currency: 'CHF' as CurrencyKey };
    if (tz.includes('Istanbul')) return { country: 'Turkey', currency: 'TRY' as CurrencyKey };
    if (tz.includes('Auckland')) return { country: 'New Zealand', currency: 'NZD' as CurrencyKey };
    if (tz.includes('Johannesburg')) return { country: 'South Africa', currency: 'ZAR' as CurrencyKey };
    if (tz.includes('Berlin') || tz.includes('Paris') || tz.includes('Rome') || tz.includes('Madrid') || tz.includes('Amsterdam') || tz.includes('Brussels') || tz.includes('Vienna')) return { country: 'Germany', currency: 'EUR' as CurrencyKey };
    if (tz.includes('Toronto') || tz.includes('Vancouver')) return { country: 'Canada', currency: 'CAD' as CurrencyKey };
  } catch (e) {
    // Ignore error
  }
  return { country: 'United States', currency: 'USD' as CurrencyKey };
};

export default function StandaloneSubscribePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { theme, setTheme } = useTheme();

  const urlPlan = searchParams.get('plan');
  const urlCycle = searchParams.get('cycle');

  // Filter out enterprise from the paid checkout page
  const validPaidPlans = plans.filter(p => p.id !== 'enterprise');
  const initialPlan = urlPlan && validPaidPlans.some(p => p.id === urlPlan) ? urlPlan : 'pro';
  const initialCycle = urlCycle && DURATIONS.some(d => d.key === urlCycle) ? (urlCycle as DurationKey) : '1y';

  // 🔐 LOGIN GUARD: If user is not logged in, redirect to login with return URL
  useEffect(() => {
    const state = getUserPlanState();
    if (!state.isLoggedIn) {
      const currentUrl = window.location.pathname + window.location.search;
      navigate(`/auth/login?redirect=${encodeURIComponent(currentUrl)}`, { replace: true });
    }
    // Enterprise plan bypass — redirect to contact sales
    if (urlPlan === 'enterprise') {
      window.location.href = 'mailto:sales@solidstrategy.ai';
    }
  }, [navigate, urlPlan]);

  const userState = getUserPlanState();

  // Multi-step state (1: Plan, 2: Customer Identity, 3: Payment Method)
  const [step, setStep] = useState<1 | 2 | 3>(urlPlan ? 3 : 1);
  const [selectedPlan, setSelectedPlan] = useState<string>(initialPlan);
  const [billingCycle, setBillingCycle] = useState<DurationKey>(initialCycle);

  const detected = detectRegion();
  const [country, setCountry] = useState(detected.country);
  const [currency, setCurrency] = useState<CurrencyKey>(detected.currency);

  // Customer Details
  const [fullName, setFullName] = useState(userState.userName || '');
  const [fatherName, setFatherName] = useState('');
  const [email, setEmail] = useState(userState.userEmail || '');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState('');

  // Payment Method
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'crypto' | 'local'>('card');
  const [cardHolder, setCardHolder] = useState(userState.userName || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const [selectedCrypto, setSelectedCrypto] = useState<keyof typeof cryptoWallets>('usdt_trc20');
  const [txHash, setTxHash] = useState('');
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Promo code
  const [promoCode, setPromoCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [promoMsg, setPromoMsg] = useState('');

  // Processing state
  const [processing, setProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(1);
  const [error, setError] = useState('');

  // Resolve active plan and duration details
  const plan = plans.find(p => p.id === selectedPlan) || plans.find(p => p.id === 'pro') || plans[0];
  const curr = currencies[currency];
  const durationDetails = DURATIONS.find(d => d.key === billingCycle) || DURATIONS[3];

  // Geolocation auto-detection
  useEffect(() => {
    let isMounted = true;
    const fetchGeo = async () => {
      try {
        const res = await fetch('https://freeipapi.com/api/json');
        const data = await res.json();
        if (!isMounted) return;
        if (data && data.countryName) {
          const matchedCountry = countriesList.find(
            (c) => c.toLowerCase() === data.countryName.toLowerCase()
          );
          if (matchedCountry) {
            setCountry(matchedCountry);
            setCurrency(countryMetadata[matchedCountry].currency);
          } else if (data.currencyCode && currencies[data.currencyCode as CurrencyKey]) {
            setCurrency(data.currencyCode as CurrencyKey);
          }
        }
      } catch (err) {
        // Try backup GeoIP
        try {
          const res = await fetch('https://ipapi.co/json/');
          const data = await res.json();
          if (!isMounted) return;
          if (data && data.country_name) {
            const matchedCountry = countriesList.find(
              (c) => c.toLowerCase() === data.country_name.toLowerCase()
            );
            if (matchedCountry) {
              setCountry(matchedCountry);
              setCurrency(countryMetadata[matchedCountry].currency);
            } else if (data.currency && currencies[data.currency as CurrencyKey]) {
              setCurrency(data.currency as CurrencyKey);
            }
          }
        } catch (err2) {
          console.error('GeoIP detection failed, using default timezone fallback', err2);
        }
      }
    };
    fetchGeo();
    return () => {
      isMounted = false;
    };
  }, []);

  // Pricing calculations (done in USD first)
  const monthlyPriceUsd = selectedPlan === 'free' ? 0 : plan.price.monthly * durationDetails.multiplier;
  const cyclePriceUsd = monthlyPriceUsd * durationDetails.months;

  const discountAmountUsd = (cyclePriceUsd * discountPercent) / 100;
  const subtotalAfterDiscountUsd = cyclePriceUsd - discountAmountUsd;

  const countryTaxRate = countryMetadata[country]?.taxRate ?? 0.05;
  const taxUsd = selectedPlan === 'free' ? 0 : subtotalAfterDiscountUsd * countryTaxRate;

  const totalUsd = subtotalAfterDiscountUsd + taxUsd;
  const totalLocal = totalUsd * curr.rate;

  const formatMoney = (usdAmount: number) => {
    if (usdAmount === 0) return `${curr.symbol}0.00`;
    const val = usdAmount * curr.rate;
    if (currency === 'PKR' || currency === 'INR') {
      return `${curr.symbol}${Math.round(val).toLocaleString()}`;
    }
    return `${curr.symbol}${val.toFixed(2)}`;
  };

  const handleApplyPromo = () => {
    const clean = promoCode.trim().toUpperCase();
    if (clean === 'SOLID20' || clean === 'WELCOME20' || clean === 'PROMO20') {
      setDiscountPercent(20);
      setPromoMsg('✓ 20% Discount Code Applied!');
    } else if (clean === 'HALF50') {
      setDiscountPercent(50);
      setPromoMsg('✓ 50% Special Discount Applied!');
    } else if (clean) {
      setDiscountPercent(0);
      setPromoMsg('Invalid promo code. Try SOLID20');
    }
  };

  const handleCopyWallet = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedWallet(true);
    setTimeout(() => setCopiedWallet(false), 2000);
  };

  const handleStep1Next = () => {
    setStep(2);
  };

  const handleStep2Next = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) { setError('Please enter your Full Name.'); return; }
    if (!email.trim() || !email.includes('@')) { setError('Please enter a valid Email Address.'); return; }
    if (!phone.trim()) { setError('Please enter Mobile Number.'); return; }

    if (selectedPlan === 'free') {
      // Free plan directly activates
      setProcessing(true);
      setTimeout(() => {
        setProcessing(false);
        navigate(`/auth/subscribe/success?plan=free&cycle=${billingCycle}&amount=0.00&currency=${currency}&tx=FREE-TRIAL`);
      }, 1200);
      return;
    }

    setStep(3);
  };

  const handleStep3Submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (paymentMethod === 'card') {
      if (!cardHolder.trim()) { setError('Please enter Cardholder Name.'); return; }
      if (!cardNumber.trim() || cardNumber.replace(/\s/g, '').length < 15) { setError('Please enter a valid Card Number.'); return; }
      if (!cardExpiry.trim()) { setError('Please enter Card Expiry MM/YY.'); return; }
      if (!cardCvc.trim() || cardCvc.length < 3) { setError('Please enter CVC code.'); return; }
    } else if (paymentMethod === 'crypto' || paymentMethod === 'local') {
      if (!txHash.trim()) { setError('Please enter your TxID / Reference Number after sending payment.'); return; }
    }

    setProcessing(true);
    setProcessStep(1);

    setTimeout(() => {
      setProcessStep(2);
      setTimeout(() => {
        setProcessStep(3);
        setTimeout(() => {
          setProcessing(false);
          // 🎉 Activate the plan in user state — persists across sessions
          activatePlan(selectedPlan as import('@/hooks/useUserPlan').PlanId);
          localStorage.setItem('ss_checkout_completed', 'true');
          localStorage.setItem('ss_subscribed_plan_id', selectedPlan);
          localStorage.setItem('ss_show_activation_notification_until', String(Date.now() + 5000));
          const txnId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
          navigate(`/auth/subscribe/success?plan=${selectedPlan}&cycle=${billingCycle}&amount=${totalLocal.toFixed(2)}&currency=${currency}&tx=${txnId}`);
        }, 1200);
      }, 1200);
    }, 1200);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-10" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />
      <AuthThemeToggle />

      {/* Processing Security Overlay Modal */}
      {processing && (
        <div className="fixed inset-0 z-50 bg-background-50/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200/60 p-8 rounded-3xl max-w-md w-full text-center space-y-5 animate-scale-in shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-primary-500/10 border border-primary-500/30 flex items-center justify-center mx-auto">
              <i className="ri-loader-4-line text-3xl text-primary-400 animate-spin" />
            </div>

            <div>
              <h3 className="text-xl font-bold font-heading text-foreground-50">Authorizing Subscription</h3>
              <p className="text-xs text-foreground-400 mt-1">256-Bit SSL Encrypted Payment Gateway</p>
            </div>

            <div className="space-y-2 text-left bg-background-50 p-4 rounded-2xl border border-background-200/50 text-xs">
              <div className="flex items-center gap-2">
                <i className={`ri-${processStep >= 1 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                <span className={processStep >= 1 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                  1. Verifying Customer Identity & Country Policy
                </span>
              </div>
              <div className="flex items-center gap-2">
                <i className={`ri-${processStep >= 2 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                <span className={processStep >= 2 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                  2. Processing Payment Transaction ({currency})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <i className={`ri-${processStep >= 3 ? 'checkbox-circle-fill text-accent-400' : 'checkbox-blank-circle-line text-foreground-500'}`} />
                <span className={processStep >= 3 ? 'text-foreground-100 font-semibold' : 'text-foreground-500'}>
                  3. Unlocking {plan.name} Pro Trading Engine
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Standalone Centered Card (NO Dashboard Sidebar) */}
      <div className="w-full max-w-[1240px] flex rounded-3xl relative z-10 my-auto">

        {/* Left Side: Branding & Order Summary Panel */}
        <div className="hidden lg:flex flex-col justify-between w-[44%] shrink-0 p-10 xl:p-14"
          style={{ borderRight: '1px solid oklch(var(--background-200)/0.3)' }}>
          <div>
            <div className="flex items-center justify-between mb-12">
              <Logo size="lg" />
              {/* Theme Switcher */}
              <div className="flex items-center gap-0.5 p-1 rounded-full bg-background-100 border border-background-200/60">
                <button onClick={() => setTheme('light')} className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${theme === 'light' ? 'bg-background-50 text-primary-400' : 'text-foreground-500'}`}><i className="ri-sun-line" /></button>
                <button onClick={() => setTheme('dark')} className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${theme === 'dark' ? 'bg-background-50 text-primary-400' : 'text-foreground-500'}`}><i className="ri-moon-line" /></button>
                <button onClick={() => setTheme('amoled')} className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${theme === 'amoled' ? 'bg-background-50 text-primary-400' : 'text-foreground-500'}`}><i className="ri-contrast-drop-2-line" /></button>
              </div>
            </div>

            {/* Stepper Progress Indicator */}
            <div className="flex items-center gap-2 mb-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-2 flex-1">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      step === i
                        ? 'bg-primary-500 text-white shadow-md shadow-primary-500/25 scale-110'
                        : step > i
                        ? 'bg-accent-500/20 text-accent-400 border border-accent-500/30'
                        : 'bg-background-100 text-foreground-500 border border-background-200/50'
                    }`}
                  >
                    {step > i ? <i className="ri-check-line text-sm" /> : i}
                  </div>
                  {i < 3 && (
                    <div className={`h-1 flex-1 rounded-full transition-all ${step > i ? 'bg-accent-500/40' : 'bg-background-200/40'}`} />
                  )}
                </div>
              ))}
            </div>

            <div className="max-w-[420px]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold mb-5"
                style={{ background: 'oklch(var(--primary-500)/0.06)', border: '1px solid oklch(var(--primary-500)/0.12)', color: 'oklch(var(--primary-400))' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-primary-500 animate-pulse-dot" />
                256-Bit SSL Encrypted Subscription Hub
              </span>

              <h1 className="text-[34px] xl:text-[42px] font-bold leading-[1.1] mb-4 tracking-tight font-heading text-foreground-50">
                {step === 1 && <>Select your<br /><span className="gradient-text-primary">Subscription Plan.</span></>}
                {step === 2 && <>Customer Identity<br /><span className="gradient-text-primary">& Billing Info.</span></>}
                {step === 3 && <>Secure Payment<br /><span className="gradient-text-primary">Gateway Authorization.</span></>}
              </h1>

              <p className="text-[13px] leading-relaxed text-foreground-400">
                {step === 1 && 'Choose the plan that fits your trading scale. Switch or cancel anytime.'}
                {step === 2 && 'Enter identity details for user compliance and tax receipt generation.'}
                {step === 3 && 'Select your preferred payment gateway method in your local currency.'}
              </p>
            </div>
          </div>

          {/* Live Order Summary Box on Left Panel */}
          <div className="p-4 rounded-2xl bg-background-100 border border-background-200/50 space-y-2 text-xs">
            <div className="flex justify-between items-center border-b border-background-200/40 pb-2">
              <span className="font-bold text-foreground-50">{plan.name} Plan</span>
              <span className="font-bold text-primary-400 font-heading">{formatMoney(monthlyPriceUsd)}/mo</span>
            </div>

            <div className="flex justify-between text-[11px] text-foreground-400">
              <span>Billing Cycle:</span>
              <span className="font-semibold text-foreground-200 capitalize">
                {durationDetails.label} ({durationDetails.billingText.toLowerCase()})
              </span>
            </div>

            <div className="flex justify-between text-[11px] text-foreground-400">
              <span>Subtotal ({durationDetails.months} {durationDetails.months === 1 ? 'month' : 'months'}):</span>
              <span className="font-semibold text-foreground-200">{formatMoney(cyclePriceUsd)}</span>
            </div>

            {discountPercent > 0 && (
              <div className="flex justify-between text-[11px] text-accent-400">
                <span>Discount ({discountPercent}%):</span>
                <span className="font-bold">-{formatMoney(discountAmountUsd)}</span>
              </div>
            )}

            <div className="flex justify-between text-[11px] text-foreground-400">
              <span>Estimated Tax ({(countryTaxRate * 100).toFixed(0)}%):</span>
              <span className="font-semibold text-foreground-200">{formatMoney(taxUsd)}</span>
            </div>

            <div className="pt-2 border-t border-background-200/40 flex justify-between items-baseline">
              <span className="font-bold text-foreground-50">Total Due ({currency})</span>
              <span className="text-lg font-bold text-primary-400 font-heading">{formatMoney(totalUsd)}</span>
            </div>
          </div>
        </div>

        {/* Right Side: Step Content (NO Dashboard Sidebar) */}
        <div className="flex-1 flex items-center justify-center p-6 lg:p-10 xl:p-12">
          <div className="w-full max-w-[480px]">

            {/* Top Bar for Mobile & Back Navigation */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-background-200/40">
              <div className="flex items-center gap-2">
                <Link to="/auth/login" className="text-xs text-foreground-400 hover:text-foreground-100 flex items-center gap-1 font-medium">
                  <i className="ri-arrow-left-line" /> Sign In
                </Link>
              </div>

              {/* Currency Selector Dropdown */}
              <div className="flex items-center gap-1.5 bg-background-100 px-3 py-1.5 rounded-full border border-background-200/60">
                <i className="ri-global-line text-primary-400 text-xs" />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyKey)}
                  className="bg-transparent text-xs font-bold text-foreground-50 outline-none cursor-pointer"
                >
                  {Object.entries(currencies).map(([code, item]) => (
                    <option key={code} value={code} className="bg-background-50 text-foreground-50">
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* STEP 1: Plan Selection & Billing Switcher */}
            {step === 1 && (
              <div className="animate-fade-in space-y-5">
                <div>
                  <h2 className="text-[24px] font-bold mb-1 tracking-tight font-heading text-foreground-50">
                    Select Subscription Plan
                  </h2>
                  <p className="text-[13px] text-foreground-400">
                    Choose from 14-day free trial or pro trading plans.
                  </p>
                </div>

                 {/* Billing Cycle Switcher (5 tabs matching plans page) */}
                <div className="flex items-center p-1 rounded-2xl bg-background-100 max-w-full overflow-x-auto select-none gap-1 scrollbar-none">
                  {DURATIONS.map((dur) => {
                    const isActive = billingCycle === dur.key;
                    return (
                      <button
                        type="button"
                        key={dur.key}
                        onClick={() => setBillingCycle(dur.key)}
                        className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-semibold transition-all duration-200 flex items-center justify-center gap-0.5 cursor-pointer border select-none whitespace-nowrap ${
                          isActive
                            ? 'shadow-sm font-bold border-background-200 bg-background-50 text-foreground-50'
                            : 'text-foreground-400 hover:text-foreground-100 border-transparent bg-transparent'
                        }`}
                      >
                        <span>{dur.shortLabel}</span>
                        {dur.discountBadge && (
                          <span className="px-1 py-0.5 rounded text-[8px] bg-accent-500/10 text-accent-400 font-bold border border-accent-500/20 shrink-0 scale-90">
                            {dur.discountBadge.replace(' OFF', '')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Plan List Options — paid plans only (free & enterprise are not selectable here) */}
                <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1 scrollbar-none">
                  {validPaidPlans.map((p) => {
                    const isSelected = selectedPlan === p.id;
                    const pPriceVal = p.price.monthly * durationDetails.multiplier;

                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPlan(p.id)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'border-primary-500 bg-primary-500/5 shadow-xs'
                            : 'border-background-200/50 bg-background-100 hover:border-background-300'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-primary-500 bg-primary-500 text-white' : 'border-background-300'
                          }`}>
                            {isSelected && <i className="ri-check-line text-xs font-bold" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] font-bold text-foreground-50 truncate">{p.name} Plan</span>
                              {p.badge && (
                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase shrink-0 ${
                                  p.highlight
                                    ? 'bg-primary-500 text-white'
                                    : 'bg-background-300 text-foreground-400'
                                }`}>
                                  {p.badge}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-foreground-500 block truncate">{p.tagline}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold text-primary-400 font-heading">
                            {formatMoney(pPriceVal)}
                          </span>
                          <span className="text-[10px] text-foreground-500 block">/mo</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Promo Code Input */}
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Have a Promo / Discount Code?</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Try SOLID20"
                      className="flex-1 py-2 px-3 text-xs font-mono rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 py-2 rounded-full bg-primary-500/10 text-primary-400 hover:bg-primary-500/20 text-xs font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {promoMsg && (
                    <p className={`text-[11px] mt-1 font-medium ${discountPercent > 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                      {promoMsg}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleStep1Next}
                  className="w-full py-3.5 text-[14px] font-semibold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <span>Next: Customer Details</span>
                  <i className="ri-arrow-right-line" />
                </button>
              </div>
            )}

            {/* STEP 2: Customer Identity & Billing Info */}
            {step === 2 && (
              <form onSubmit={handleStep2Next} className="animate-fade-in space-y-4">
                <div>
                  <h2 className="text-[24px] font-bold mb-1 tracking-tight font-heading text-foreground-50">
                    Customer Information
                  </h2>
                  <p className="text-[13px] text-foreground-400">
                    Enter details for account setup and compliance receipts.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-2xl text-[12px] bg-danger-500/10 border border-danger-500/20 text-danger-400 flex items-center gap-2">
                    <i className="ri-error-warning-line text-base shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Full Name *</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Hassan Ali"
                      required
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Father Name</label>
                    <input
                      type="text"
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      placeholder="e.g. Muhammad Ali"
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Email Address *</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="hasnai3001@gmail.com"
                      required
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Mobile Phone *</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+971 50 123 4567"
                      required
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Country *</label>
                    <select
                      value={country}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCountry(val);
                        const meta = countryMetadata[val];
                        if (meta) {
                          setCurrency(meta.currency);
                        }
                      }}
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none cursor-pointer"
                    >
                      {countriesList.map((c) => (
                        <option key={c} value={c} className="bg-background-50 text-foreground-50">{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-foreground-300 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full py-2.5 px-3.5 text-[13px] font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="py-3 px-5 rounded-full border border-background-200/60 text-[13px] font-medium text-foreground-400 hover:text-foreground-200 transition-all cursor-pointer"
                  >
                    Back
                  </button>

                  <button
                    type="submit"
                    className="flex-1 py-3.5 text-[14px] font-semibold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <span>{selectedPlan === 'free' ? 'Activate Free Trial' : 'Next: Payment Gateway'}</span>
                    <i className="ri-arrow-right-line" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: Payment Gateway & Method */}
            {step === 3 && (
              <form onSubmit={handleStep3Submit} className="animate-fade-in space-y-4">
                <div>
                  <h2 className="text-[24px] font-bold mb-1 tracking-tight font-heading text-foreground-50">
                    Payment Gateway
                  </h2>
                  <p className="text-[13px] text-foreground-400">
                    Select payment method in <strong className="text-foreground-100">{currency}</strong>.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-2xl text-[12px] bg-danger-500/10 border border-danger-500/20 text-danger-400 flex items-center gap-2">
                    <i className="ri-error-warning-line text-base shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Gateway Switcher Tabs */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`py-2.5 px-2 rounded-2xl text-[11px] font-bold transition-all flex flex-col items-center gap-1 cursor-pointer border ${
                      paymentMethod === 'card'
                        ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                        : 'bg-background-100 border-background-200/60 text-foreground-400'
                    }`}
                  >
                    <i className="ri-bank-card-line text-base" />
                    <span>Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('crypto')}
                    className={`py-2.5 px-2 rounded-2xl text-[11px] font-bold transition-all flex flex-col items-center gap-1 cursor-pointer border ${
                      paymentMethod === 'crypto'
                        ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                        : 'bg-background-100 border-background-200/60 text-foreground-400'
                    }`}
                  >
                    <i className="ri-bit-coin-line text-base text-secondary-400" />
                    <span>Crypto</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('local')}
                    className={`py-2.5 px-2 rounded-2xl text-[11px] font-bold transition-all flex flex-col items-center gap-1 cursor-pointer border ${
                      paymentMethod === 'local'
                        ? 'bg-primary-500/10 border-primary-500 text-primary-400 shadow-xs'
                        : 'bg-background-100 border-background-200/60 text-foreground-400'
                    }`}
                  >
                    <i className="ri-government-line text-base text-accent-400" />
                    <span>Bank Transfer</span>
                  </button>
                </div>

                {/* Card Fields */}
                {paymentMethod === 'card' && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Cardholder Name</label>
                      <input
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        placeholder="Name on card"
                        required
                        className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Card Number</label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 •••• •••• 4242"
                        maxLength={19}
                        required
                        className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Expiry (MM/YY)</label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="12/28"
                          maxLength={5}
                          required
                          className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-foreground-300 mb-1">CVC / CVV</label>
                        <input
                          type="password"
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value)}
                          placeholder="123"
                          maxLength={4}
                          required
                          className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Crypto Fields */}
                {paymentMethod === 'crypto' && (
                  <div className="space-y-3 pt-1">
                    <div className="flex gap-2">
                      {(Object.keys(cryptoWallets) as Array<keyof typeof cryptoWallets>).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSelectedCrypto(k)}
                          className={`py-1 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer border ${
                            selectedCrypto === k
                              ? 'bg-secondary-500/10 border-secondary-500 text-secondary-400'
                              : 'bg-background-100 border-background-200/60 text-foreground-400'
                          }`}
                        >
                          {cryptoWallets[k].name}
                        </button>
                      ))}
                    </div>

                    <div className="p-3 rounded-2xl bg-background-100 border border-background-200/50 space-y-1.5 text-xs font-mono">
                      <div className="text-[10px] font-sans text-foreground-400">Deposit Address ({cryptoWallets[selectedCrypto].network}):</div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="truncate max-w-[240px] text-foreground-50">{cryptoWallets[selectedCrypto].address}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyWallet(cryptoWallets[selectedCrypto].address)}
                          className="px-2 py-0.5 rounded bg-primary-500/10 text-primary-400 text-[10px] font-sans font-bold cursor-pointer"
                        >
                          {copiedWallet ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Transaction TxID Hash *</label>
                      <input
                        type="text"
                        value={txHash}
                        onChange={(e) => setTxHash(e.target.value)}
                        placeholder="Paste transaction hash here"
                        required
                        className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Local Transfer Fields */}
                {paymentMethod === 'local' && (
                  <div className="space-y-3 pt-1">
                    <div className="p-3 rounded-2xl bg-background-100 border border-background-200/50 text-xs space-y-1">
                      <div className="font-bold text-foreground-50">Official Bank Account:</div>
                      <div className="text-[11px] text-foreground-400">Meezan / Standard Chartered Bank</div>
                      <div className="font-mono text-[11px] font-bold text-accent-400">IBAN: PK89 MEZN 0001 0982 4589 01</div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-foreground-300 mb-1">Bank TxID / Reference Number *</label>
                      <input
                        type="text"
                        value={txHash}
                        onChange={(e) => setTxHash(e.target.value)}
                        placeholder="Reference number"
                        required
                        className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-100 border border-background-200/60 text-foreground-50 outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="py-3 px-5 rounded-full border border-background-200/60 text-[13px] font-medium text-foreground-400 hover:text-foreground-200 transition-all cursor-pointer"
                  >
                    Back
                  </button>

                  <button
                    type="submit"
                    className="flex-1 py-3.5 text-[14px] font-semibold rounded-full bg-primary-500 text-white hover:bg-primary-600 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <span>Pay {formatMoney(totalUsd)} & Complete</span>
                    <i className="ri-shield-flash-line" />
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
