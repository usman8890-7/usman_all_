import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

const plans = [
  { name: 'Starter', price: { monthly: 0, annual: 0 }, period: '/month', features: ['1 Active Bot', 'Paper Trading', '3 Strategies', 'Basic Backtesting (1yr)', 'Community Access', 'Basic Analytics'], color: 'bg-foreground-600/20', textColor: 'text-foreground-400', current: false, popular: false, cta: 'Downgrade' },
  { name: 'Pro', price: { monthly: 49, annual: 39 }, period: '/month', features: ['10 Active Bots', 'Live Trading — All Exchanges', 'Unlimited Strategies', 'AI Strategy Builder', 'Full Backtesting (5yr)', 'Advanced Analytics Suite', 'Copy Trading & Marketplace', 'Priority Support (4h SLA)', 'Affiliate & Referral Rewards', 'API Access (100 req/min)'], color: 'bg-primary-500', textColor: 'text-primary-400', current: true, popular: true, cta: 'Current Plan' },
  { name: 'Business', price: { monthly: 99, annual: 79 }, period: '/month', features: ['30 Active Bots', 'Everything in Pro', 'Team Workspace (5 seats)', 'Custom AI Model Training', 'Advanced Risk Management', 'Multi-Exchange Arbitrage', 'API Access (1000 req/min)', 'Dedicated Slack Support', 'White-label Reports', 'SLA 99.5% Uptime'], color: 'bg-secondary-500/20', textColor: 'text-secondary-400', current: false, popular: false, cta: 'Upgrade' },
  { name: 'Enterprise', price: { monthly: 299, annual: 239 }, period: '/month', features: ['Unlimited Active Bots', 'Everything in Business', 'Team Workspace (20 seats)', 'Dedicated Account Manager', 'Custom API Integration', 'SLA 99.99% Uptime', 'Audit Logs & Compliance', 'SSO & Advanced Security', 'On-Premise Deployment', 'Volume-based Pricing'], color: 'bg-accent-500/20', textColor: 'text-accent-400', current: false, popular: false, cta: 'Contact Sales' },
];

const invoices = [
  { id: 'INV-2026-0701', date: 'Jul 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
  { id: 'INV-2026-0601', date: 'Jun 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
  { id: 'INV-2026-0501', date: 'May 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
  { id: 'INV-2026-0401', date: 'Apr 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
  { id: 'INV-2026-0301', date: 'Mar 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
  { id: 'INV-2026-0201', date: 'Feb 1, 2026', amount: '$49.00', plan: 'Pro Plan — Monthly', status: 'Paid', method: 'Visa •••• 4242' },
];

const usageMetrics = [
  { label: 'Active Bots', used: 6, limit: 10, unit: 'bots', icon: 'ri-robot-2-line', color: 'text-primary-400', bg: 'bg-primary-500', gradient: 'from-primary-500 to-primary-400' },
  { label: 'API Calls Today', used: 4234, limit: 10000, unit: 'calls', icon: 'ri-code-s-slash-line', color: 'text-accent-400', bg: 'bg-accent-500', gradient: 'from-accent-500 to-accent-400' },
  { label: 'Connected Exchanges', used: 3, limit: 5, unit: 'exchanges', icon: 'ri-plug-line', color: 'text-secondary-400', bg: 'bg-secondary-500', gradient: 'from-secondary-500 to-secondary-400' },
  { label: 'Strategies Created', used: 12, limit: -1, unit: '', icon: 'ri-puzzle-line', color: 'text-foreground-400', bg: 'bg-foreground-500', gradient: 'from-foreground-400 to-foreground-300' },
];

export default function BillingPage() {
  const [annual, setAnnual] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Billing & Plan</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Manage your subscription, payment methods, and invoices</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />
              Pro Plan — Active
            </span>
          </div>
        </div>

        {/* Current Plan Summary */}
        <div className="relative overflow-hidden rounded-2xl p-6 md:p-8"
          style={{
            background: 'linear-gradient(160deg, oklch(var(--primary-500) / 0.06), oklch(var(--accent-500) / 0.02), oklch(var(--secondary-500) / 0.02))',
            border: '1px solid oklch(var(--primary-500) / 0.2)',
          }}
        >
          {/* Glow */}
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, oklch(var(--primary-500) / 0.1), transparent 60%)', filter: 'blur(60px)' }} />

          <div className="relative z-10">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 mb-8">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-foreground-500 mb-2">Current Plan</p>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-2xl md:text-3xl font-bold text-foreground-50">Pro Plan</h2>
                  <span className="px-2.5 py-1 rounded-lg bg-primary-500/15 text-primary-400 text-[10px] font-bold">Active</span>
                </div>
                <p className="text-xs text-foreground-500">
                  Next billing: <strong className="text-foreground-300">Aug 1, 2026</strong> · $49.00
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Link to="/app/checkout?plan=business"
                  className="px-5 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2">
                  <i className="ri-arrow-up-circle-line text-sm" />
                  Upgrade to Business
                </Link>
                <button
                  onClick={() => setCancelling(true)}
                  className="px-5 py-2.5 rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-400 text-xs font-medium hover:text-danger-400 hover:border-danger-500/30 transition-all cursor-pointer whitespace-nowrap"
                >
                  Cancel Plan
                </button>
              </div>
            </div>

            {/* Usage Bars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {usageMetrics.map((m) => {
                const pct = m.limit > 0 ? Math.min((m.used / m.limit) * 100, 100) : 100;
                const isUnlimited = m.limit === -1;
                return (
                  <div key={m.label} className="bg-background-50/50 rounded-xl p-4 hover:bg-background-50 transition-all group">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                          style={{ background: `oklch(var(${m.gradient.split(' ')[0].replace('from-', '--')}) / 0.12)` }}>
                          <i className={`${m.icon} text-[11px] ${m.color}`} />
                        </div>
                        <span className="text-[11px] font-medium text-foreground-500">{m.label}</span>
                      </div>
                    </div>
                    <p className="text-lg font-bold text-foreground-100 mb-1.5">
                      {isUnlimited ? 'Unlimited' : `${m.used.toLocaleString()} / ${m.limit.toLocaleString()}`}
                    </p>
                    {!isUnlimited && (
                      <div className="h-1.5 rounded-full bg-background-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${m.gradient} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                    {!isUnlimited && (
                      <p className="text-[9px] text-foreground-500 mt-1.5">{pct.toFixed(0)}% used</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Plan Cards */}
        <div>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <h3 className="text-sm font-semibold text-foreground-200">Available Plans</h3>
            <div className="flex items-center gap-2">
              <Link
                to="/app/subscription"
                className="text-[11px] font-semibold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
              >
                View All 7 Plans
                <i className="ri-arrow-right-line text-xs" />
              </Link>
              <div className="flex items-center gap-2 bg-background-100 rounded-xl p-1 border border-background-200/50">
                <button
                  onClick={() => setAnnual(false)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    !annual ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-300'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setAnnual(true)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    annual ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-300'
                  }`}
                >
                  Annual
                  <span className="text-[9px] opacity-70">Save 20%</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-5 flex flex-col transition-all duration-300 hover:-translate-y-1 ${
                  plan.current
                    ? 'bg-background-100 border border-primary-500/20 relative'
                    : 'bg-background-100 border border-background-200/40'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary-500 text-[9px] font-bold text-white uppercase tracking-wider whitespace-nowrap">
                    Most Popular
                  </div>
                )}

                <div className="flex items-center gap-1.5 mb-3">
                  <div className={`w-2 h-2 rounded-full ${plan.color}`} />
                  <h4 className="text-sm font-bold text-foreground-200">{plan.name}</h4>
                </div>

                <div className="mb-4">
                  <span className="text-3xl font-bold text-foreground-50">
                    ${annual ? plan.price.annual : plan.price.monthly}
                  </span>
                  <span className="text-xs text-foreground-500">{plan.period}</span>
                  {annual && plan.price.monthly > 0 && (
                    <p className="text-[10px] text-foreground-500 mt-0.5">Billed annually</p>
                  )}
                </div>

                <ul className="space-y-2 flex-1 mb-5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[11px] text-foreground-400">
                      <i className="ri-check-line text-accent-400 text-xs mt-px shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>

                <Link
                  to={plan.name === 'Enterprise' ? '/app/checkout?plan=enterprise' : plan.name === 'Business' ? '/app/checkout?plan=business' : '/app/checkout'}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap text-center block ${
                    plan.current
                      ? 'bg-primary-500/10 text-primary-400 cursor-default pointer-events-none'
                      : plan.name === 'Enterprise'
                        ? 'bg-accent-500/10 text-accent-400 hover:bg-accent-500/20 border border-accent-500/20'
                        : plan.name === 'Starter'
                          ? 'bg-background-200/60 text-foreground-400 hover:bg-background-200/80 border border-background-200/50'
                          : 'bg-primary-500 text-white hover:bg-primary-600'
                  }`}
                >
                  {plan.current ? 'Current Plan' : plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Method + Invoices */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Payment Methods */}
          <div className="bg-background-100 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground-200">Payment Methods</h3>
              <Link to="/app/checkout" className="text-[11px] font-semibold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1">
                <i className="ri-add-line text-sm" />
                Add Method
              </Link>
            </div>

            <div className="space-y-3">
              {/* Card */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all group cursor-pointer">
                <div className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                  <i className="ri-bank-card-line text-lg text-primary-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground-200">Visa ending in 4242</p>
                  <p className="text-[11px] text-foreground-500">Expires 12/2028</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-semibold">Default</span>
                  <i className="ri-more-2-line text-foreground-500 text-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" />
                </div>
              </div>

              {/* Crypto */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all group cursor-pointer">
                <div className="w-10 h-10 rounded-xl bg-secondary-500/10 flex items-center justify-center flex-shrink-0">
                  <i className="ri-bit-coin-line text-lg text-secondary-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground-200">Crypto Wallet (USDT)</p>
                  <p className="text-[11px] text-foreground-500">0x7F3a...98C2</p>
                </div>
                <i className="ri-more-2-line text-foreground-500 text-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" />
              </div>
            </div>

            {/* Billing Address */}
            <div className="mt-5 pt-5 border-t border-background-200/40">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold text-foreground-300">Billing Address</h4>
                <button className="text-[10px] text-primary-400 hover:text-primary-300 cursor-pointer">Edit</button>
              </div>
              <div className="space-y-0.5">
                <p className="text-[11px] text-foreground-400">Alex Martinez</p>
                <p className="text-[11px] text-foreground-500">3500 South DuPont Highway</p>
                <p className="text-[11px] text-foreground-500">Dover, DE 19901 · United States</p>
                <p className="text-[11px] text-foreground-500">VAT: DE123456789</p>
              </div>
            </div>
          </div>

          {/* Invoice History */}
          <div className="bg-background-100 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground-200">Invoice History</h3>
              <span className="text-[10px] text-foreground-500">{invoices.length} invoices</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-background-200/50">
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Invoice</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Date</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Plan</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Amount</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500 pr-4">Status</th>
                    <th className="pb-2.5 text-left font-medium text-foreground-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-200/30">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-background-200/20 transition-colors">
                      <td className="py-2.5 pr-4">
                        <span className="font-mono text-[11px] text-foreground-300">{inv.id}</span>
                      </td>
                      <td className="py-2.5 pr-4 text-foreground-400">{inv.date}</td>
                      <td className="py-2.5 pr-4 text-foreground-400">{inv.plan}</td>
                      <td className="py-2.5 pr-4 font-semibold text-foreground-200">{inv.amount}</td>
                      <td className="py-2.5 pr-4">
                        <span className="px-2 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-semibold">{inv.status}</span>
                      </td>
                      <td className="py-2.5">
                        <button className="flex items-center gap-1 text-[10px] text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap">
                          <i className="ri-download-line text-xs" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Cancel Confirmation Modal */}
        {cancelling && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="text-center mb-5">
                <div className="w-14 h-14 rounded-2xl bg-danger-500/10 flex items-center justify-center mx-auto mb-3">
                  <i className="ri-error-warning-line text-2xl text-danger-400" />
                </div>
                <h3 className="text-base font-bold text-foreground-50">Cancel Subscription?</h3>
                <p className="text-xs text-foreground-500 mt-2 max-w-[320px] mx-auto">
                  Your bots will continue running until Aug 1, 2026. After that, they&apos;ll be paused and you&apos;ll lose access to Pro features.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setCancelling(false)}
                  className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm font-medium hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Keep Plan
                </button>
                <button
                  onClick={() => setCancelling(false)}
                  className="flex-1 py-2.5 rounded-xl bg-danger-500 text-white text-sm font-bold hover:bg-danger-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Yes, Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}