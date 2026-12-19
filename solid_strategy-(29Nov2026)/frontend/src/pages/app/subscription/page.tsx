import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import { useTheme } from '@/hooks/useTheme';
import { getUserPlanState, activatePlan, type PlanId } from '@/hooks/useUserPlan';
import SolidSpinner from '@/components/common/SolidSpinner';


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

const plans = {
  basic: {
    id: 'basic',
    name: 'Basic Plan',
    desc: 'For beginner algorithmic traders',
    price: { monthly: 19, annual: 11 },
    bots: '3 Active Bots',
    backtest: '6-Month Historical',
    exchanges: '2 Exchanges',
    popular: false,
    features: ['3 Active Bots', 'Crypto Spot & Futures', '10 Strategies', '6-Month Backtesting', 'Email Support'],
  },
  pro: {
    id: 'pro',
    name: 'Pro Trader Plan',
    desc: 'For serious traders who want to scale',
    price: { monthly: 49, annual: 39 },
    bots: '10 Active Bots',
    backtest: '5-Year Full Historical',
    exchanges: 'All Exchanges',
    popular: true,
    features: ['10 Active Trading Bots', 'Live Exchange API Connection', 'Unlimited AI Strategies', 'Full 5-Year Backtesting', 'Copy Trading & Marketplace', 'Priority Support (4h SLA)'],
  },
  business: {
    id: 'business',
    name: 'Business Plan',
    desc: 'For quant teams & high-volume funds',
    price: { monthly: 129, annual: 99 },
    bots: '25 Active Bots',
    backtest: 'Unlimited Historical',
    exchanges: 'Multi-Exchange Arbitrage',
    popular: false,
    features: ['25 Active Trading Bots', 'Multi-Exchange Arbitrage Engine', 'Team Workspace (5 Seats)', 'API Access (500 req/min)', 'Custom AI Model Training', 'Dedicated Slack Support'],
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise Plan',
    desc: 'Custom infrastructure & dedicated server',
    price: { monthly: 299, annual: 239 },
    bots: '50+ Active Bots',
    backtest: 'Unlimited High-Freq Data',
    exchanges: 'Custom FIX & REST APIs',
    popular: false,
    features: ['Unlimited Active Bots', 'Dedicated Account Manager', 'SSO & Audit Logs', 'Custom API Integration', '99.99% Uptime SLA', 'On-Premise Deployment'],
  },
};

type PlanKey = keyof typeof plans;

const currencies = {
  USD: { symbol: '$', rate: 1.0, label: 'USD ($) — US Dollar' },
  PKR: { symbol: 'Rs ', rate: 280.0, label: 'PKR (Rs) — Pakistani Rupee' },
  AED: { symbol: 'AED ', rate: 3.67, label: 'AED — UAE Dirham' },
  SAR: { symbol: 'SAR ', rate: 3.75, label: 'SAR — Saudi Riyal' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€) — Euro' },
  GBP: { symbol: '£', rate: 0.79, label: 'GBP (£) — British Pound' },
  INR: { symbol: '₹', rate: 83.0, label: 'INR (₹) — Indian Rupee' },
};

type CurrencyKey = keyof typeof currencies;

const invoicesList = [
  { id: 'INV-2026-8942', date: 'Aug 02, 2026', plan: 'Pro Trader Plan (Monthly)', amountUsd: 49.00, status: 'Paid' },
  { id: 'INV-2026-7812', date: 'Jul 02, 2026', plan: 'Pro Trader Plan (Monthly)', amountUsd: 49.00, status: 'Paid' },
  { id: 'INV-2026-6701', date: 'Jun 02, 2026', plan: 'Pro Trader Plan (Monthly)', amountUsd: 49.00, status: 'Paid' },
];

export default function StandaloneSubscriptionPage() {
  const { theme, setTheme } = useTheme();
  const userState = getUserPlanState();

  // Normalize user's current plan to match local plans key or default
  const getInitialActivePlan = (): PlanKey => {
    const p = userState.currentPlan;
    if (p === 'basic' || p === 'pro' || p === 'business' || p === 'enterprise') {
      return p;
    }
    if (p === 'trial') return 'pro';
    return 'pro';
  };

  const [activePlan, setActivePlan] = useState<PlanKey>(getInitialActivePlan());
  const [annual, setAnnual] = useState(false);
  const [currency, setCurrency] = useState<CurrencyKey>('USD');

  // Sync user state name if available
  const userCardName = userState.userName || 'Hassan Ali';

  // Modals state
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [targetPlan, setTargetPlan] = useState<PlanKey>('business');

  const [showCardModal, setShowCardModal] = useState(false);
  const [cardHolder, setCardHolder] = useState(userCardName);
  const [cardNumber, setCardNumber] = useState('•••• •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('too_expensive');

  const [actionSuccessMsg, setActionSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const curr = currencies[currency];

  const formatMoney = (usdAmount: number) => {
    const val = usdAmount * curr.rate;
    if (currency === 'PKR' || currency === 'INR') {
      return `${curr.symbol}${Math.round(val).toLocaleString()}`;
    }
    return `${curr.symbol}${val.toFixed(2)}`;
  };

  const handleConfirmUpgrade = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setActivePlan(targetPlan);
      activatePlan(targetPlan as PlanId);
      setShowUpgradeModal(false);
      setActionSuccessMsg(`Successfully changed subscription to ${plans[targetPlan].name}!`);
      setTimeout(() => setActionSuccessMsg(''), 4000);
    }, 1200);
  };

  const handleSaveCard = (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setShowCardModal(false);
      setActionSuccessMsg('Payment card updated successfully!');
      setTimeout(() => setActionSuccessMsg(''), 4000);
    }, 1000);
  };

  const handleConfirmCancel = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setShowCancelModal(false);
      setActionSuccessMsg('Auto-renewal paused. Your plan will remain active until Aug 30, 2026.');
      setTimeout(() => setActionSuccessMsg(''), 5000);
    }, 1200);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-background-50 text-foreground-50 pb-20">
      <FloatingOrbs />

      {/* Standalone Page Header Navigation */}
      <header className="sticky top-0 z-40 bg-background-50/90 backdrop-blur-md border-b border-background-200/50">
        <div className="max-w-[1400px] mx-auto h-20 px-6 md:px-12 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Logo size="md" />
            <div className="hidden sm:flex items-center gap-2 text-xs text-foreground-400">
              <span>Workspace</span>
              <span>/</span>
              <span className="text-foreground-100 font-semibold">Subscription & Billing Hub</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Theme Selector */}
            <div className="flex items-center gap-0.5 p-1 rounded-full bg-background-100 border border-background-200/60">
              <button
                onClick={() => setTheme('light')}
                className={`w-7 h-7 rounded-full text-xs flex items-center justify-center transition-all ${
                  theme === 'light' ? 'bg-background-50 text-primary-400 shadow-xs' : 'text-foreground-500'
                }`}
                title="Light Mode"
              >
                <i className="ri-sun-line" />
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`w-7 h-7 rounded-full text-xs flex items-center justify-center transition-all ${
                  theme === 'dark' ? 'bg-background-50 text-primary-400 shadow-xs' : 'text-foreground-500'
                }`}
                title="Dark Mode"
              >
                <i className="ri-moon-line" />
              </button>
              <button
                onClick={() => setTheme('amoled')}
                className={`w-7 h-7 rounded-full text-xs flex items-center justify-center transition-all ${
                  theme === 'amoled' ? 'bg-background-50 text-primary-400 shadow-xs' : 'text-foreground-500'
                }`}
                title="AMOLED Mode"
              >
                <i className="ri-contrast-drop-2-line" />
              </button>
            </div>

            <Link
              to="/app/dashboard"
              className="px-4 py-2 rounded-full bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 whitespace-nowrap"
            >
              <i className="ri-arrow-left-line" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-[1300px] mx-auto px-6 md:px-10 mt-8 space-y-10 relative z-10">

        {/* Global Toast Success Message */}
        {actionSuccessMsg && (
          <div className="p-4 rounded-2xl bg-accent-500/10 border border-accent-500/30 text-accent-400 text-xs font-semibold flex items-center justify-between animate-slide-up shadow-md">
            <div className="flex items-center gap-2">
              <i className="ri-checkbox-circle-fill text-lg" />
              <span>{actionSuccessMsg}</span>
            </div>
            <button onClick={() => setActionSuccessMsg('')} className="text-foreground-400 hover:text-foreground-100">
              <i className="ri-close-line text-lg" />
            </button>
          </div>
        )}

        {/* SECTION 1: Active Plan Summary & Resource Usage */}
        <section className="bg-background-100 rounded-3xl border border-background-200/50 p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-background-200/40 pb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-accent-500/10 text-accent-400 border border-accent-500/20">
                  <i className="ri-checkbox-circle-fill mr-1" /> Active Subscription
                </span>
                <span className="text-xs text-foreground-500 font-mono">Auto-Renew: ON</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50">
                {plans[activePlan].name}
              </h2>
              <p className="text-xs text-foreground-400 mt-1">
                Next billing date: <strong className="text-foreground-200">August 30, 2026</strong> • Billed {annual ? 'annually' : 'monthly'} at {formatMoney(annual ? plans[activePlan].price.annual : plans[activePlan].price.monthly)}/mo.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowCardModal(true)}
                className="px-4 py-2.5 rounded-full bg-background-50 border border-background-200/80 text-xs font-semibold text-foreground-200 hover:text-foreground-50 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <i className="ri-bank-card-line" />
                <span>Card on File</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-4 py-2.5 rounded-full bg-danger-500/10 border border-danger-500/20 text-xs font-semibold text-danger-400 hover:bg-danger-500/20 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <i className="ri-pause-circle-line" />
                <span>Cancel / Pause</span>
              </button>
            </div>
          </div>

          {/* Resource Usage Progress Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-background-50 border border-background-200/40 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-foreground-400 font-medium">Active Bots</span>
                <span className="font-bold text-foreground-50">7 / 10 Used</span>
              </div>
              <div className="w-full h-2 rounded-full bg-background-200 overflow-hidden">
                <div className="h-full bg-primary-500 rounded-full" style={{ width: '70%' }} />
              </div>
              <span className="text-[10px] text-foreground-500 block">3 bot slots remaining</span>
            </div>

            <div className="p-4 rounded-2xl bg-background-50 border border-background-200/40 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-foreground-400 font-medium">Monthly Volume</span>
                <span className="font-bold text-foreground-50">$1.8M / $5.0M</span>
              </div>
              <div className="w-full h-2 rounded-full bg-background-200 overflow-hidden">
                <div className="h-full bg-accent-400 rounded-full" style={{ width: '36%' }} />
              </div>
              <span className="text-[10px] text-foreground-500 block">36% of monthly quota</span>
            </div>

            <div className="p-4 rounded-2xl bg-background-50 border border-background-200/40 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-foreground-400 font-medium">AI Builder Quota</span>
                <span className="font-bold text-accent-400">Unlimited</span>
              </div>
              <div className="w-full h-2 rounded-full bg-accent-500/20 overflow-hidden">
                <div className="h-full bg-accent-400 rounded-full" style={{ width: '100%' }} />
              </div>
              <span className="text-[10px] text-accent-400 font-semibold block">Full Pro Access Unlocked</span>
            </div>

            <div className="p-4 rounded-2xl bg-background-50 border border-background-200/40 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-foreground-400 font-medium">Backtest Data</span>
                <span className="font-bold text-foreground-50">5-Year Full</span>
              </div>
              <div className="w-full h-2 rounded-full bg-background-200 overflow-hidden">
                <div className="h-full bg-secondary-400 rounded-full" style={{ width: '100%' }} />
              </div>
              <span className="text-[10px] text-foreground-500 block">Tick-level accuracy data</span>
            </div>
          </div>
        </section>

        {/* SECTION 2: Multi-Currency Plan Upgrade Comparison */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-500/10 text-primary-400 border border-primary-500/20 mb-2 inline-block">
                Upgrade & Change Plan
              </span>
              <h2 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50">
                Available Subscription Tiers
              </h2>
            </div>

            {/* Currency & Billing Controls */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Currency Selector */}
              <div className="flex items-center gap-2 bg-background-100 p-2 rounded-full border border-background-200/60">
                <i className="ri-global-line text-primary-400 text-sm ml-2" />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyKey)}
                  className="bg-transparent text-xs font-bold text-foreground-50 outline-none cursor-pointer pr-3"
                >
                  {Object.entries(currencies).map(([code, item]) => (
                    <option key={code} value={code} className="bg-background-50 text-foreground-50">
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Billing Switcher */}
              <div className="flex p-1 rounded-full bg-background-100 border border-background-200/60">
                <button
                  onClick={() => setAnnual(false)}
                  className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    !annual ? 'bg-background-50 text-foreground-50 shadow-xs' : 'text-foreground-400'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setAnnual(true)}
                  className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                    annual ? 'bg-background-50 text-foreground-50 shadow-xs' : 'text-foreground-400'
                  }`}
                >
                  <span>Annual</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-accent-500/10 text-accent-400 border border-accent-500/20">
                    -20%
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Tier Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(Object.keys(plans) as PlanKey[]).map((key) => {
              const p = plans[key];
              const isCurrent = activePlan === key;
              const priceUsd = annual ? p.price.annual : p.price.monthly;

              return (
                <div
                  key={key}
                  className={`rounded-3xl p-6 border flex flex-col justify-between relative transition-all duration-300 ${
                    isCurrent
                      ? 'border-2 border-accent-500 bg-accent-500/5 shadow-xl'
                      : p.popular
                      ? 'border-primary-500/40 bg-background-100 shadow-md hover:border-primary-500/70'
                      : 'border-background-200/50 bg-background-100 hover:border-background-300'
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-accent-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                      Current Plan
                    </div>
                  )}

                  {!isCurrent && p.popular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-primary-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                      Most Popular
                    </div>
                  )}

                  <div>
                    <h3 className="text-lg font-bold font-heading text-foreground-50 mb-1">{p.name}</h3>
                    <p className="text-[11px] text-foreground-400 mb-4">{p.desc}</p>

                    <div className="mb-5 pb-4 border-b border-background-200/40">
                      <span className="text-3xl font-bold font-heading text-primary-400">
                        {formatMoney(priceUsd)}
                      </span>
                      <span className="text-xs text-foreground-500">/month</span>
                      <span className="block text-[10px] text-foreground-500 mt-0.5">
                        {annual ? 'Billed annually' : 'Billed monthly'}
                      </span>
                    </div>

                    <ul className="space-y-2.5 mb-6 text-xs text-foreground-300">
                      {p.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <i className="ri-check-line text-accent-400 font-bold mt-0.5 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    {isCurrent ? (
                      <button
                        disabled
                        className="w-full py-3 rounded-full bg-accent-500/10 border border-accent-500/20 text-accent-400 text-xs font-bold text-center opacity-80 cursor-default"
                      >
                        ✓ Active Plan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setTargetPlan(key);
                          setShowUpgradeModal(true);
                        }}
                        className={`w-full py-3 rounded-full text-xs font-bold transition-all shadow-sm cursor-pointer ${
                          p.popular
                            ? 'bg-primary-500 hover:bg-primary-600 text-white shadow-primary-500/25'
                            : 'bg-background-50 border border-background-200/80 text-foreground-100 hover:border-primary-500/40 hover:text-primary-400'
                        }`}
                      >
                        Switch to {p.name}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: Payment Method Management */}
        <section className="bg-background-100 rounded-3xl border border-background-200/50 p-6 md:p-8 space-y-5">
          <div className="flex items-center justify-between border-b border-background-200/40 pb-4">
            <div>
              <h2 className="text-lg font-bold font-heading text-foreground-50">Payment Method on File</h2>
              <p className="text-xs text-foreground-400">Used for automatic renewal and plan upgrades.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCardModal(true)}
              className="px-4 py-2 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-400 text-xs font-bold hover:bg-primary-500/20 transition-colors cursor-pointer"
            >
              + Update Card
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-background-50 border border-background-200/40">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 text-xl">
                <i className="ri-visa-line" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground-50">{cardNumber}</div>
                <div className="text-[11px] text-foreground-500">Expires {cardExpiry} • {cardHolder}</div>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-accent-500/10 text-accent-400 text-[10px] font-bold border border-accent-500/20">
              Default Card
            </span>
          </div>
        </section>

        {/* SECTION 4: Billing History & Invoices */}
        <section className="bg-background-100 rounded-3xl border border-background-200/50 p-6 md:p-8 space-y-5">
          <div className="border-b border-background-200/40 pb-4">
            <h2 className="text-lg font-bold font-heading text-foreground-50">Billing History & Tax Receipts</h2>
            <p className="text-xs text-foreground-400">Download printable invoices for tax and accounting.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-background-200/40 text-foreground-400 uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Invoice ID</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Amount ({currency})</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30 font-medium">
                {invoicesList.map((inv) => (
                  <tr key={inv.id} className="hover:bg-background-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-foreground-100">{inv.id}</td>
                    <td className="py-3.5 px-4 text-foreground-400">{inv.date}</td>
                    <td className="py-3.5 px-4 text-foreground-200">{inv.plan}</td>
                    <td className="py-3.5 px-4 font-bold text-foreground-50">{formatMoney(inv.amountUsd)}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-accent-500/10 text-accent-400 text-[10px] font-bold border border-accent-500/20">
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/app/checkout/success?plan=pro&amount=${inv.amountUsd}&currency=${currency}&tx=${inv.id}`}
                        className="px-3 py-1.5 rounded-full bg-background-50 border border-background-200/60 text-primary-400 hover:text-primary-300 text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                      >
                        <i className="ri-file-download-line" />
                        <span>Receipt</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* MODAL 1: Upgrade Confirmation */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 bg-background-50/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200/60 p-6 md:p-8 rounded-3xl max-w-md w-full space-y-5 animate-scale-in shadow-2xl">
            <div className="flex items-center justify-between border-b border-background-200/40 pb-3">
              <h3 className="text-lg font-bold font-heading text-foreground-50">Confirm Subscription Change</h3>
              <button onClick={() => setShowUpgradeModal(false)} className="text-foreground-400 hover:text-foreground-100">
                <i className="ri-close-line text-xl" />
              </button>
            </div>

            <p className="text-xs text-foreground-400 leading-relaxed">
              You are switching from <strong className="text-foreground-200">{plans[activePlan].name}</strong> to <strong className="text-primary-400">{plans[targetPlan].name}</strong>.
            </p>

            <div className="p-4 rounded-2xl bg-background-50 border border-background-200/50 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-foreground-500">New Plan Rate:</span>
                <span className="font-bold text-foreground-50 font-heading">
                  {formatMoney(annual ? plans[targetPlan].price.annual : plans[targetPlan].price.monthly)} / month
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground-500">Prorated Charge Today:</span>
                <span className="font-bold text-accent-400">$0.00 (Adjusted at next cycle)</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="py-3 px-4 rounded-full border border-background-200/60 text-xs font-semibold text-foreground-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUpgrade}
                disabled={loading}
                className="flex-1 py-3 rounded-full bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all flex items-center justify-center gap-2"
              >
                {loading ? <SolidSpinner size="xs" /> : <span>Confirm & Switch Plan</span>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Card Edit */}
      {showCardModal && (
        <div className="fixed inset-0 z-50 bg-background-50/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveCard} className="bg-background-100 border border-background-200/60 p-6 md:p-8 rounded-3xl max-w-md w-full space-y-4 animate-scale-in shadow-2xl">
            <div className="flex items-center justify-between border-b border-background-200/40 pb-3">
              <h3 className="text-lg font-bold font-heading text-foreground-50">Update Payment Card</h3>
              <button type="button" onClick={() => setShowCardModal(false)} className="text-foreground-400 hover:text-foreground-100">
                <i className="ri-close-line text-xl" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-300 mb-1">Cardholder Name</label>
              <input
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                required
                className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground-300 mb-1">Card Number</label>
              <input
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                required
                className="w-full py-2.5 px-3.5 text-xs font-mono rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground-300 mb-1">Expiry (MM/YY)</label>
                <input
                  type="text"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  required
                  className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground-300 mb-1">CVC Code</label>
                <input
                  type="password"
                  placeholder="•••"
                  maxLength={4}
                  required
                  className="w-full py-2.5 px-3.5 text-xs font-mono text-center rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3">
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                className="py-3 px-4 rounded-full border border-background-200/60 text-xs font-semibold text-foreground-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 rounded-full bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all flex items-center justify-center gap-2"
              >
                {loading ? <SolidSpinner size="xs" /> : <span>Save Card Details</span>}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Cancel / Pause Subscription */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-background-50/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-background-100 border border-background-200/60 p-6 md:p-8 rounded-3xl max-w-md w-full space-y-5 animate-scale-in shadow-2xl">
            <div className="flex items-center justify-between border-b border-background-200/40 pb-3">
              <h3 className="text-lg font-bold font-heading text-foreground-50">Pause or Cancel Subscription</h3>
              <button onClick={() => setShowCancelModal(false)} className="text-foreground-400 hover:text-foreground-100">
                <i className="ri-close-line text-xl" />
              </button>
            </div>

            <p className="text-xs text-foreground-400 leading-relaxed">
              We hate to see you go! Before canceling, consider pausing your plan for 30 days at $0 charge to keep all your AI bot configurations intact.
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-foreground-300">Reason for cancellation:</label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full py-2.5 px-3.5 text-xs font-medium rounded-full bg-background-50 border border-background-200/60 text-foreground-50 outline-none cursor-pointer"
              >
                <option value="too_expensive" className="bg-background-50">Price is too high</option>
                <option value="missing_features" className="bg-background-50">Missing certain exchange features</option>
                <option value="pause" className="bg-background-50">Taking a temporary break from trading</option>
                <option value="other" className="bg-background-50">Other reason</option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={loading}
                className="flex-1 py-3 rounded-full bg-danger-500/10 border border-danger-500/20 text-danger-400 hover:bg-danger-500/20 text-xs font-bold transition-all flex items-center justify-center gap-2"
              >
                {loading ? <SolidSpinner size="xs" /> : <span>Confirm Pause / Cancel</span>}
              </button>

              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="py-3 px-5 rounded-full bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all"
              >
                Keep Active
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}