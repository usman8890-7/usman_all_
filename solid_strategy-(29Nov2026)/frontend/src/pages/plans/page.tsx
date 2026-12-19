import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { plans, comparisonRows, faqItems, paymentMethods } from '../app/subscription/data';
import { getUserPlanState } from '@/hooks/useUserPlan';

type DurationKey = '1m' | '3m' | '6m' | '1y' | '2y';

interface DurationOption {
  key: DurationKey;
  label: string;
  shortLabel: string;
  multiplier: number;
  discountBadge?: string;
  badgeType?: 'default' | 'popular' | 'best';
  billingText: string;
  months: number;
}

const DURATIONS: DurationOption[] = [
  { key: '1m', label: 'Monthly', shortLabel: '1M', multiplier: 1.0, billingText: 'Billed monthly', months: 1 },
  { key: '3m', label: '3 Months', shortLabel: '3M', multiplier: 0.9, discountBadge: '10% OFF', billingText: 'Billed quarterly', months: 3 },
  { key: '6m', label: '6 Months', shortLabel: '6M', multiplier: 0.8, discountBadge: '20% OFF', billingText: 'Billed biannually', months: 6 },
  { key: '1y', label: '1 Year', shortLabel: '1Y', multiplier: 0.7, discountBadge: '30% OFF', badgeType: 'popular', billingText: 'Billed annually', months: 12 },
  { key: '2y', label: '2 Years', shortLabel: '2Y', multiplier: 0.55, discountBadge: '45% OFF', badgeType: 'best', billingText: 'Billed biennially', months: 24 },
];

function calculatePrice(baseMonthly: number, multiplier: number): number {
  if (baseMonthly === 0) return 0;
  const val = baseMonthly * multiplier;
  return Math.round(val * 100) / 100;
}

function formatDisplayPrice(price: number): string {
  if (price === 0) return '0';
  return price % 1 === 0 ? String(price) : price.toFixed(2);
}

export default function StandalonePlansPage() {
  const [selectedDuration, setSelectedDuration] = useState<DurationKey>('1y');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const navigate = useNavigate();

  const currentDuration = DURATIONS.find((d) => d.key === selectedDuration) || DURATIONS[3];
  const userState = getUserPlanState();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleBackToPricing = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/#pricing');
  };

  /**
   * Smart CTA routing — the core logic of the whole flow.
   * No loopholes: login required for all paid routes.
   */
  const handlePlanClick = (planId: string) => {
    const { isLoggedIn, currentPlan, trialUsed } = userState;

    // Enterprise → Contact Sales
    if (planId === 'enterprise') {
      window.location.href = 'mailto:sales@solidstrategy.ai';
      return;
    }

    // FREE PLAN
    if (planId === 'free') {
      if (isLoggedIn) {
        // Already logged in — go to dashboard
        navigate('/app/dashboard');
      } else {
        // New user — go to register with plan=free tag
        navigate('/auth/register?plan=free');
      }
      return;
    }

    // PRO PLAN (Trial)
    if (planId === 'pro') {
      if (!isLoggedIn) {
        // New user — check if any trial used by email? We can't know email yet, so send to trial page
        // Trial page will check after user enters email
        navigate('/auth/trial');
        return;
      }
      // Logged in user
      if (currentPlan === 'pro' || currentPlan === 'trial') {
        // Already on pro/trial — go to dashboard
        navigate('/app/dashboard');
        return;
      }
      if (trialUsed) {
        // Trial already used — go directly to paid checkout
        navigate(`/app/checkout?plan=pro&cycle=${selectedDuration}`);
      } else {
        // Trial available — go to trial page
        navigate('/auth/trial');
      }
      return;
    }

    // ALL OTHER PAID PLANS (basic, starter, plus, business, elite)
    if (!isLoggedIn) {
      // Must login first, then redirect back to checkout
      const redirectUrl = `/app/checkout?plan=${planId}&cycle=${selectedDuration}`;
      navigate(`/auth/login?redirect=${encodeURIComponent(redirectUrl)}`);
      return;
    }

    // Logged in → go to checkout with plan + cycle pre-selected
    navigate(`/app/checkout?plan=${planId}&cycle=${selectedDuration}`);
  };

  /** Get CTA label based on plan and user state */
  const getCtaLabel = (planId: string): string => {
    const { isLoggedIn, currentPlan, trialUsed } = userState;

    if (planId === 'enterprise') return 'Contact Sales';
    if (planId === 'free') {
      if (isLoggedIn && currentPlan === 'free') return 'Current Plan';
      if (isLoggedIn) return 'Switch to Free';
      return 'Start Free';
    }
    if (planId === 'pro') {
      if (isLoggedIn && (currentPlan === 'pro' || currentPlan === 'trial')) return 'Current Plan';
      if (trialUsed) return 'Get Pro';
      return 'Start 14-Day Trial';
    }
    if (isLoggedIn && currentPlan === planId) return 'Current Plan';
    return plans.find((p) => p.id === planId)?.cta || 'Get Started';
  };

  /** Whether this CTA should be disabled (current active plan) */
  const isCurrentPlan = (planId: string): boolean => {
    const { isLoggedIn, currentPlan } = userState;
    if (!isLoggedIn) return false;
    if (planId === 'pro' && (currentPlan === 'trial' || currentPlan === 'pro')) return true;
    return currentPlan === planId;
  };

  return (
    <div className="min-h-screen bg-background-50 text-foreground-50 flex flex-col selection:bg-primary-500/25">
      {/* Top Navbar */}
      <LandingNavbar />

      <main className="flex-1 pt-24 pb-20">
        <div className="max-w-[1400px] mx-auto px-6 md:px-12 lg:px-16">
          {/* Ultra Sleek Back to Pricing Button */}
          <div className="mb-6">
            <button
              type="button"
              onClick={handleBackToPricing}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold text-foreground-400 hover:text-foreground-50 bg-background-100/60 hover:bg-background-200/80 border border-background-200/50 hover:border-primary-500/40 transition-all cursor-pointer shadow-sm active:scale-95 group"
            >
              <i className="ri-arrow-left-line text-xs transition-transform duration-200 group-hover:-translate-x-1" />
              <span>Back to Pricing</span>
            </button>
          </div>

          {/* Header Section */}
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-widest bg-secondary-500/10 border border-secondary-500/20 text-secondary-400 mb-4 whitespace-nowrap shadow-sm">
              <i className="ri-sparkling-fill text-xs text-secondary-400" />
              All Trading Plans
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold font-heading tracking-tight mb-3 text-foreground-50">
              Choose Your Perfect <br className="hidden sm:inline" />
              <span className="bg-gradient-to-r from-primary-400 via-primary-500 to-accent-400 bg-clip-text text-transparent">
                Trading Plan
              </span>
            </h1>
            <p className="text-sm md:text-base text-foreground-400 max-w-[580px] mx-auto leading-relaxed mb-8">
              Explore all plans designed for every stage of your trading journey — from beginners to institutional algorithmic desks.
            </p>

            {/* MULTI-DURATION BILLING TAB BAR */}
            <div className="inline-flex items-center p-1 sm:p-1.5 rounded-full bg-background-100 max-w-full overflow-x-auto select-none gap-1 sm:gap-1.5">
              {DURATIONS.map((dur) => {
                const isActive = selectedDuration === dur.key;
                return (
                  <button
                    key={dur.key}
                    type="button"
                    onClick={() => setSelectedDuration(dur.key)}
                    className={`px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-[13px] font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2 select-none ${
                      isActive
                        ? 'bg-background-50 text-foreground-50 font-bold shadow-xs'
                        : 'text-foreground-500 hover:text-foreground-200'
                    }`}
                  >
                    <span>{dur.label}</span>
                    {dur.discountBadge && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all duration-200 ${
                          isActive
                            ? 'bg-accent-500/15 text-accent-400'
                            : 'bg-accent-500/10 text-accent-500/80'
                        }`}
                      >
                        {dur.discountBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* All Plans Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-16">
            {plans.map((plan) => {
              const priceVal = calculatePrice(plan.price.monthly, currentDuration.multiplier);
              const isPro = plan.highlight;
              const isCurrent = isCurrentPlan(plan.id);
              const ctaLabel = getCtaLabel(plan.id);

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-3xl p-6 flex flex-col transition-all duration-300 ${
                    isPro
                      ? 'border-2 border-primary-500/50 bg-primary-500/5 shadow-xl shadow-primary-500/10'
                      : 'border border-background-200/50 bg-background-100/40 hover:border-background-300'
                  }`}
                >
                  {plan.badge && (
                    <div
                      className={`absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-white shadow-sm whitespace-nowrap ${
                        plan.id === 'plus'
                          ? 'bg-accent-500'
                          : plan.id === 'enterprise'
                          ? 'bg-secondary-500'
                          : 'bg-primary-500'
                      }`}
                    >
                      {plan.badge}
                    </div>
                  )}

                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-foreground-50 font-heading">{plan.name}</h3>
                    <p className="text-xs text-foreground-500 mt-0.5">{plan.tagline}</p>
                  </div>

                  <div className="mb-5">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-foreground-50 font-heading">
                        ${formatDisplayPrice(priceVal)}
                      </span>
                      {priceVal > 0 && <span className="text-xs text-foreground-500">/month</span>}
                    </div>
                    {priceVal > 0 && (
                      <p className="text-[10px] text-foreground-500 mt-1 font-medium">
                        {currentDuration.billingText} (${formatDisplayPrice(priceVal * currentDuration.months)} total)
                      </p>
                    )}
                    {priceVal === 0 && plan.id !== 'free' && (
                      <p className="text-[10px] text-foreground-500 mt-1 font-medium">No charge for 14 days</p>
                    )}
                  </div>

                  <ul className="space-y-2.5 mb-6 flex-1 text-xs">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-foreground-300">
                        <i className="ri-check-line text-sm text-accent-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                    {plan.missing?.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-foreground-600 opacity-40">
                        <i className="ri-close-line text-sm shrink-0 mt-0.5" />
                        <span className="line-through">{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handlePlanClick(plan.id)}
                    disabled={isCurrent}
                    className={`w-full py-3 rounded-full text-xs font-semibold text-center transition-all cursor-pointer whitespace-nowrap active:scale-98 disabled:opacity-60 disabled:cursor-not-allowed ${
                      isCurrent
                        ? 'bg-background-200/60 border border-background-300/40 text-foreground-400'
                        : isPro
                        ? 'bg-primary-500 text-white hover:bg-primary-600 shadow-md hover:shadow-primary-500/25'
                        : plan.id === 'enterprise'
                        ? 'bg-secondary-500/10 border border-secondary-500/30 text-secondary-300 hover:bg-secondary-500/20'
                        : 'bg-background-200/60 border border-background-300/40 text-foreground-300 hover:text-foreground-50 hover:border-primary-500/40'
                    }`}
                  >
                    {isCurrent && <i className="ri-checkbox-circle-fill mr-1.5 text-accent-400" />}
                    {ctaLabel}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Feature Comparison Table */}
          <div className="mb-20">
            <div className="text-center mb-8">
              <h2 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50 mb-2">
                Detailed Feature Comparison
              </h2>
              <p className="text-xs md:text-sm text-foreground-400">
                Compare side-by-side specs across all plans to find the right fit for your trading desk.
              </p>
            </div>

            <div className="rounded-3xl overflow-hidden border border-background-200/50 bg-background-100/40 backdrop-blur-sm shadow-lg">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-background-200/50 bg-background-200/30">
                      <th className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-foreground-400">Feature</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Free</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Basic</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Starter</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-accent-400 text-center bg-accent-500/5">Plus</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-primary-400 text-center bg-primary-500/10">Pro</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Business</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Elite</th>
                      <th className="py-4 px-3 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Enterprise</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-200/30 text-xs">
                    {comparisonRows.map((row) => (
                      <tr key={row.feature} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-3.5 px-5 font-semibold text-foreground-200">{row.feature}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-500">{row.free}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-400">{row.basic}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-400">{row.starter}</td>
                        <td className="py-3.5 px-3 text-center font-semibold text-foreground-200 bg-accent-500/5">{row.plus}</td>
                        <td className="py-3.5 px-3 text-center font-bold text-foreground-100 bg-primary-500/5">{row.pro}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-400">{row.business}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-400">{row.elite}</td>
                        <td className="py-3.5 px-3 text-center text-foreground-400">{row.enterprise}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="mb-16 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-foreground-500 mb-4">
              Accepted Payment Methods
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {paymentMethods.map((pm) => (
                <div
                  key={pm.name}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-background-100/60 border border-background-200/50 text-xs text-foreground-400"
                >
                  <i className={`${pm.icon} text-sm text-primary-400`} />
                  <span>{pm.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="max-w-[800px] mx-auto mb-16">
            <div className="text-center mb-10">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-xs font-medium text-accent-400 mb-4 whitespace-nowrap">
                FAQ
              </span>
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1] mb-2">
                Frequently Asked Questions
              </h2>
              <p className="text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed">
                Everything you need to know about our plans and billing.
              </p>
            </div>

            <div className="space-y-3">
              {faqItems.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.question}
                    className="rounded-2xl border border-background-200/40 bg-background-100/40 overflow-hidden transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between p-5 text-left cursor-pointer group"
                    >
                      <span className="text-sm font-semibold text-foreground-200 font-heading pr-4 group-hover:text-foreground-100 transition-colors">
                        {item.question}
                      </span>
                      <i
                        className={`text-sm text-foreground-500 transition-transform flex-shrink-0 ${
                          isOpen ? 'ri-subtract-line' : 'ri-add-line'
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-0 text-sm text-foreground-500 leading-relaxed border-t border-background-200/30 mt-1">
                        <p className="pt-3">{item.answer}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* CTA Banner */}
          <div className="text-center py-12 px-6 rounded-3xl bg-gradient-to-br from-primary-500/10 via-background-100/40 to-accent-500/10 border border-primary-500/20 mb-8">
            <h2 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50 mb-3">
              Ready to start trading smarter?
            </h2>
            <p className="text-sm text-foreground-400 mb-6 max-w-[480px] mx-auto">
              Join 50,000+ algorithmic traders. Start free, upgrade anytime.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => handlePlanClick('free')}
                className="px-6 py-3 rounded-full border border-background-300/60 text-sm font-semibold text-foreground-200 hover:text-foreground-50 hover:border-primary-500/40 transition-all cursor-pointer"
              >
                Start Free
              </button>
              <button
                type="button"
                onClick={() => handlePlanClick('pro')}
                className="px-6 py-3 rounded-full bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-all cursor-pointer shadow-md hover:shadow-primary-500/25"
              >
                Start 14-Day Trial <i className="ri-arrow-right-line ml-1" />
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
