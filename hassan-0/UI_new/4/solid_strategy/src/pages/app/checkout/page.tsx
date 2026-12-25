import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import supabase from '@/lib/supabase';

declare const __BASE_PATH__: string;

const plans = {
  basic: {
    name: 'Basic',
    price: { monthly: 19, annual: 11 },
    features: [
      '3 Active Bots',
      'Live Trading (2 Exchanges)',
      '10 Strategies',
      'Basic Backtesting (6mo)',
      'Standard Analytics',
      'Email Support (48h)',
    ],
  },
  starter: {
    name: 'Starter',
    price: { monthly: 39, annual: 23 },
    features: [
      '5 Active Bots',
      'Live Trading (5 Exchanges)',
      '20 Strategies',
      'AI Builder (Basic)',
      'Full Backtesting (1yr)',
      'Priority Support (24h)',
    ],
  },
  pro: {
    name: 'Pro',
    price: { monthly: 79, annual: 47 },
    features: [
      '10 Active Bots',
      'Live Trading — All Exchanges',
      'Unlimited Strategies',
      'AI Strategy Builder',
      'Full Backtesting (5yr)',
      'Advanced Analytics Suite',
      'Copy Trading & Marketplace',
      'Priority Support (4h SLA)',
      'Affiliate & Referral Rewards',
      'API Access (100 req/min)',
    ],
  },
  business: {
    name: 'Business',
    price: { monthly: 129, annual: 77 },
    features: [
      '25 Active Bots',
      'Everything in Pro',
      'Team Workspace (5 seats)',
      'Custom AI Model Training',
      'Advanced Risk Management',
      'Multi-Exchange Arbitrage',
      'API Access (500 req/min)',
      'Dedicated Slack Support',
      'White-label Reports',
      'SLA 99.5% Uptime',
    ],
  },
  elite: {
    name: 'Elite',
    price: { monthly: 199, annual: 119 },
    features: [
      '50 Active Bots',
      'Everything in Business',
      'Team Workspace (10 seats)',
      'Multi-Exchange Arbitrage',
      'Custom API Integration',
      'API Access (2000 req/min)',
      'Dedicated Account Manager',
      'SSO & Advanced Security',
      'SLA 99.9% Uptime',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    price: { monthly: 299, annual: 179 },
    features: [
      'Unlimited Active Bots',
      'Everything in Elite',
      'Team Workspace (20 seats)',
      'Dedicated Account Manager',
      'Custom API Integration',
      'SLA 99.99% Uptime',
      'Audit Logs & Compliance',
      'SSO & Advanced Security',
      'On-Premise Deployment',
      'Volume-based Pricing',
    ],
  },
};

type PlanKey = keyof typeof plans;

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlPlan = searchParams.get('plan') as PlanKey | null;
  const urlCycle = searchParams.get('cycle');

  const validPlan = urlPlan && plans[urlPlan] ? urlPlan : 'pro';
  const validCycle = urlCycle === 'annual' || urlCycle === 'monthly' ? urlCycle : 'monthly';

  const [selectedPlan, setSelectedPlan] = useState<PlanKey>(validPlan);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(validCycle);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'crypto'>('card');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const plan = plans[selectedPlan];
  const price = billingCycle === 'annual' ? plan.price.annual : plan.price.monthly;
  const subtotal = price;
  const tax = Math.round(subtotal * 0.08 * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  const handlePay = async () => {
    if (paymentMethod === 'crypto') {
      setErrorMsg('Crypto payments (USDT/BTC) are coming soon. Please use card payment for now.');
      return;
    }

    setProcessing(true);
    setErrorMsg('');

    try {
      const basePath = __BASE_PATH__.split('/').filter(Boolean).join('/');

      const { data, error } = await supabase.functions.invoke('create-stripe-checkout', {
        body: { plan: selectedPlan, billingCycle, basePath },
      });

      if (error) throw error;

      if (!data?.url) {
        throw new Error('No checkout URL received from server');
      }

      window.location.href = data.url;
    } catch (err) {
      console.error('Checkout error:', err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      );
      setProcessing(false);
    }
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link
            to="/app/settings/billing"
            className="w-8 h-8 rounded-lg bg-background-200/40 border border-background-200/60 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer"
          >
            <i className="ri-arrow-left-line" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Checkout</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Review your plan and complete payment</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Main — Plan + Payment */}
          <div className="lg:col-span-3 space-y-5">
            {/* Step 1: Plan Selection */}
            <div className="bg-background-100 rounded-2xl p-5 border border-background-200/40">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-6 h-6 rounded-full bg-primary-500/15 text-primary-400 text-xs font-bold flex items-center justify-center">1</span>
                <h3 className="text-sm font-semibold text-foreground-200">Select Plan</h3>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-4">
                {(Object.keys(plans) as PlanKey[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => { setSelectedPlan(key); setErrorMsg(''); }}
                    className={`p-3 rounded-xl text-center transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      selectedPlan === key
                        ? 'bg-primary-500/10 border border-primary-500/20'
                        : 'bg-background-200/30 border border-transparent hover:bg-background-200/50'
                    }`}
                  >
                    <p className={`text-xs font-bold ${selectedPlan === key ? 'text-primary-400' : 'text-foreground-300'}`}>
                      {plans[key].name}
                    </p>
                    <p className={`text-lg font-bold mt-0.5 ${selectedPlan === key ? 'text-foreground-50' : 'text-foreground-400'}`}>
                      ${billingCycle === 'annual' ? plans[key].price.annual : plans[key].price.monthly}
                    </p>
                    <p className="text-[10px] text-foreground-500">/month</p>
                  </button>
                ))}
              </div>

              {/* Billing toggle */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-foreground-400">Billing cycle:</span>
                <div className="flex items-center bg-background-200/40 rounded-lg p-0.5">
                  <button
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      billingCycle === 'monthly' ? 'bg-background-50 text-foreground-200' : 'text-foreground-500'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBillingCycle('annual')}
                    className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      billingCycle === 'annual' ? 'bg-background-50 text-foreground-200' : 'text-foreground-500'
                    }`}
                  >
                    Annual <span className="text-[9px] text-primary-400">-20%</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="bg-background-100 rounded-2xl p-5 border border-background-200/40">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-6 h-6 rounded-full bg-primary-500/15 text-primary-400 text-xs font-bold flex items-center justify-center">2</span>
                <h3 className="text-sm font-semibold text-foreground-200">Payment Method</h3>
              </div>

              <div className="flex gap-2 mb-5">
                <button
                  onClick={() => { setPaymentMethod('card'); setErrorMsg(''); }}
                  className={`flex-1 flex items-center gap-2 p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                    paymentMethod === 'card'
                      ? 'bg-primary-500/10 border-primary-500/20'
                      : 'bg-background-200/20 border-transparent hover:bg-background-200/40'
                  }`}
                >
                  <i className={`ri-bank-card-line text-lg ${paymentMethod === 'card' ? 'text-primary-400' : 'text-foreground-400'}`} />
                  <span className={`text-xs font-semibold ${paymentMethod === 'card' ? 'text-foreground-200' : 'text-foreground-400'}`}>Card / Bank</span>
                </button>
                <button
                  onClick={() => { setPaymentMethod('crypto'); setErrorMsg(''); }}
                  className={`flex-1 flex items-center gap-2 p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                    paymentMethod === 'crypto'
                      ? 'bg-secondary-500/10 border-secondary-500/20'
                      : 'bg-background-200/20 border-transparent hover:bg-background-200/40'
                  }`}
                >
                  <i className={`ri-bit-coin-line text-lg ${paymentMethod === 'crypto' ? 'text-secondary-400' : 'text-foreground-400'}`} />
                  <span className={`text-xs font-semibold ${paymentMethod === 'crypto' ? 'text-foreground-200' : 'text-foreground-400'}`}>Crypto</span>
                </button>
              </div>

              {paymentMethod === 'card' ? (
                <div className="space-y-4">
                  {/* Supported payment methods — Stripe handles all of them */}
                  <div className="bg-background-200/20 rounded-xl p-4">
                    <p className="text-[11px] font-semibold text-foreground-300 mb-3">Accepted Payment Methods</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-visa-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Visa</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-mastercard-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Mastercard</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <span className="text-[10px] text-foreground-400 font-bold">Amex</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-bank-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Bank</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-google-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Google Pay</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-apple-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Apple Pay</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-link text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">Link</span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-background-200/30 rounded-lg px-2.5 py-2">
                        <i className="ri-bank-card-2-line text-base text-foreground-300" />
                        <span className="text-[10px] text-foreground-400 font-medium">ACH</span>
                      </div>
                    </div>
                  </div>

                  {/* Security note */}
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-background-200/20">
                    <i className="ri-shield-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-[11px] font-semibold text-foreground-300">Secure Stripe Checkout</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">
                        You&apos;ll be redirected to Stripe&apos;s secure payment page. We never store your card details. All major cards, bank transfers, Google Pay, Apple Pay, and Link are supported.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-background-200/20 rounded-xl p-4 text-center">
                  <i className="ri-bit-coin-line text-2xl text-secondary-400 mb-2" />
                  <p className="text-xs text-foreground-300 font-semibold mb-1">Crypto Payments — Coming Soon</p>
                  <p className="text-[11px] text-foreground-500">
                    USDT (ERC-20, TRC-20) and BTC support will be available soon via our crypto payment partner.
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-2">
                    For now, please use Card / Bank payment to get started immediately.
                  </p>
                </div>
              )}
            </div>

            {/* Step 3: Billing Address */}
            <div className="bg-background-100 rounded-2xl p-5 border border-background-200/40">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-6 h-6 rounded-full bg-primary-500/15 text-primary-400 text-xs font-bold flex items-center justify-center">3</span>
                <h3 className="text-sm font-semibold text-foreground-200">Billing Address</h3>
                <span className="text-[10px] text-foreground-500">(collected by Stripe)</span>
              </div>

              <div className="bg-background-200/20 rounded-xl p-4 text-center">
                <i className="ri-information-line text-lg text-foreground-400 mb-1" />
                <p className="text-xs text-foreground-400">
                  Billing address and card details are collected securely on Stripe&apos;s checkout page.
                </p>
                <p className="text-[10px] text-foreground-500 mt-0.5">
                  No sensitive payment information ever touches our servers.
                </p>
              </div>
            </div>
          </div>

          {/* Sidebar — Order Summary */}
          <div className="lg:col-span-2">
            <div className="bg-background-100 rounded-2xl p-5 border border-background-200/40 sticky top-20">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Order Summary</h3>

              {/* Plan summary */}
              <div className="bg-background-200/20 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                    <i className="ri-vip-crown-line text-lg text-primary-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground-200">{plan.name} Plan</p>
                    <p className="text-[11px] text-foreground-500">{billingCycle === 'annual' ? 'Annual' : 'Monthly'} billing</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {plan.features.slice(0, 6).map((f) => (
                    <div key={f} className="flex items-center gap-1.5 text-[11px] text-foreground-400">
                      <i className="ri-check-line text-accent-400 text-[10px]" />
                      {f}
                    </div>
                  ))}
                  {plan.features.length > 6 && (
                    <p className="text-[10px] text-foreground-500 pl-4">
                      +{plan.features.length - 6} more features
                    </p>
                  )}
                </div>
              </div>

              {/* Price breakdown */}
              <div className="space-y-2 mb-5">
                <div className="flex justify-between text-xs">
                  <span className="text-foreground-400">Subtotal</span>
                  <span className="text-foreground-300">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-foreground-400">Tax (8%)</span>
                  <span className="text-foreground-300">${tax.toFixed(2)}</span>
                </div>
                {billingCycle === 'annual' && (
                  <div className="flex justify-between text-xs">
                    <span className="text-accent-400">Annual Discount</span>
                    <span className="text-accent-400">-${(plan.price.monthly * 12 - plan.price.annual * 12).toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-background-200/60 pt-2 flex justify-between">
                  <span className="text-sm font-semibold text-foreground-200">Total</span>
                  <div className="text-right">
                    <span className="text-lg font-bold text-foreground-50">${total.toFixed(2)}</span>
                    <p className="text-[10px] text-foreground-500">
                      {billingCycle === 'annual' ? 'Billed annually' : 'Billed monthly'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Error message */}
              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 flex items-start gap-2">
                  <i className="ri-error-warning-line text-sm text-danger-400 mt-0.5 flex-shrink-0" />
                  <p className="text-[11px] text-danger-400">{errorMsg}</p>
                </div>
              )}

              {/* Pay button */}
              <button
                onClick={handlePay}
                disabled={processing}
                className={`w-full py-3 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 ${
                  processing
                    ? 'bg-primary-500/50 text-white/50 cursor-not-allowed'
                    : 'bg-primary-500 text-white hover:bg-primary-600'
                }`}
              >
                {processing ? (
                  <>
                    <i className="ri-loader-4-line animate-spin" />
                    Redirecting to Stripe...
                  </>
                ) : (
                  <>
                    <i className="ri-secure-payment-line text-base" />
                    {paymentMethod === 'crypto' ? 'Coming Soon' : `Pay $${total.toFixed(2)} with Stripe`}
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1 mt-3">
                <i className="ri-shield-check-line text-[10px] text-foreground-500" />
                <span className="text-[10px] text-foreground-500">Payments secured by Stripe</span>
              </div>

              <div className="flex items-center justify-center gap-2 mt-2">
                <span className="text-[9px] text-foreground-500">Powered by:</span>
                <span className="text-[10px] text-foreground-400 font-bold">Stripe</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}