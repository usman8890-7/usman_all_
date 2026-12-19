import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';

const customPlanFeatures = [
  {
    icon: 'ri-stack-line',
    title: 'Unlimited Everything',
    desc: 'Bots, strategies, exchanges, API calls — no limits, no throttling.',
    colorVar: '--primary-500',
  },
  {
    icon: 'ri-brain-2-line',
    title: 'Custom AI Models',
    desc: 'Proprietary ML models trained exclusively on your trading data and patterns.',
    colorVar: '--accent-500',
  },
  {
    icon: 'ri-team-line',
    title: 'Unlimited Team Seats',
    desc: 'Role-based access control with SSO, SAML, and audit trails for compliance.',
    colorVar: '--secondary-500',
  },
  {
    icon: 'ri-global-line',
    title: 'White-Label Platform',
    desc: 'Your branding, custom domain, and fully customized interface for your clients.',
    colorVar: '--accent-500',
  },
  {
    icon: 'ri-server-line',
    title: 'Dedicated Infrastructure',
    desc: 'Isolated private cloud or on-premise deployment with your security policies.',
    colorVar: '--primary-500',
  },
  {
    icon: 'ri-customer-service-2-line',
    title: '24/7 Dedicated Support',
    desc: '5-minute response SLA with a named support team that knows your setup.',
    colorVar: '--secondary-500',
  },
  {
    icon: 'ri-plug-2-line',
    title: 'Custom Integrations',
    desc: 'Direct integration with your existing trading systems, data feeds, and tools.',
    colorVar: '--accent-500',
  },
  {
    icon: 'ri-line-chart-line',
    title: 'Quarterly Business Reviews',
    desc: 'Strategy optimization sessions with our quant team to maximize your ROI.',
    colorVar: '--primary-500',
  },
];

const comparisonRows = [
  { feature: 'Active Bots', starter: '1', pro: '10', business: '30', enterprise: 'Unlimited' },
  { feature: 'Live Trading', starter: '—', pro: '✓', business: '✓', enterprise: '✓' },
  { feature: 'AI Strategy Builder', starter: '—', pro: '✓', business: '✓', enterprise: '✓' },
  { feature: 'Backtesting Range', starter: '1 Year', pro: '5 Years', business: '10 Years', enterprise: 'Full History' },
  { feature: 'Team Seats', starter: '1', pro: '1', business: '5', enterprise: '20' },
  { feature: 'API Access', starter: '—', pro: '100/min', business: '1000/min', enterprise: 'Unlimited' },
  { feature: 'Copy Trading', starter: '—', pro: '✓', business: '✓', enterprise: '✓' },
  { feature: 'Support SLA', starter: '48h Email', pro: '4h Priority', business: '2h Slack', enterprise: '15min Phone' },
  { feature: 'Custom AI Models', starter: '—', pro: '—', business: '✓', enterprise: '✓' },
  { feature: 'SSO / SAML', starter: '—', pro: '—', business: '—', enterprise: '✓' },
  { feature: 'Uptime SLA', starter: '99%', pro: '99.5%', business: '99.9%', enterprise: '99.99%' },
  { feature: 'Audit Logs', starter: '—', pro: '—', business: '—', enterprise: '✓' },
];

export default function PricingSection() {
  const [annual, setAnnual] = useState(false);
  const [visible, setVisible] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [customExpanded, setCustomExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.05 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="pricing" ref={sectionRef} className="relative py-20 md:py-28">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-14">
        {/* Section Header */}
        <div className="text-center mb-10">
          <span className="inline-block px-3.5 py-1.5 rounded-full bg-secondary-500/10 border border-secondary-500/20 text-xs font-medium text-secondary-400 mb-4 whitespace-nowrap">
            Pricing
          </span>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground-50 font-heading tracking-tight leading-[1.1]">
            Simple, Transparent
            <br />
            <span className="bg-gradient-to-r from-foreground-300 to-foreground-200 bg-clip-text text-transparent">
              Pricing for Everyone
            </span>
          </h2>
          <p className="mt-4 text-base md:text-lg text-foreground-400 max-w-[620px] mx-auto leading-relaxed">
            Start free and scale as you grow. No hidden fees, no surprises. Cancel anytime.
          </p>
        </div>

        {/* Explore All Plans Button -> Opens standalone public landing page */}
        <div className="flex justify-center mb-8">
          <Link
            to="/plans"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider text-foreground-300 bg-background-100/80 border border-background-200/60 hover:border-primary-500/40 hover:text-primary-400 transition-all cursor-pointer shadow-sm active:scale-95 group"
          >
            Explore All Plans <i className="ri-arrow-right-line text-sm transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        {/* Toggle Switch (Monthly / Annual) */}
        <div className="flex items-center justify-center gap-3 mb-12 select-none">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`text-sm font-medium transition-colors cursor-pointer ${
              !annual ? 'text-foreground-50 font-semibold' : 'text-foreground-500 hover:text-foreground-300'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={annual}
            onClick={() => setAnnual(!annual)}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              annual ? 'bg-primary-500 shadow-[0_0_12px_rgba(79,124,255,0.4)]' : 'bg-background-300/80'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                annual ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`text-sm font-medium transition-colors cursor-pointer flex items-center gap-2 ${
              annual ? 'text-foreground-50 font-semibold' : 'text-foreground-500 hover:text-foreground-300'
            }`}
          >
            <span>Annual</span>
            <span className="px-2 py-0.5 text-[10px] font-bold text-accent-400 bg-accent-500/10 border border-accent-500/20 rounded-full whitespace-nowrap">
              Save 20%
            </span>
          </button>
        </div>

        {/* 3 Main Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[960px] mx-auto mb-10">
          {/* Starter */}
          <div
            className="relative rounded-3xl border p-7 flex flex-col border-background-200/40 bg-background-100/40 animate-slide-up"
            style={{ animationDelay: '0s' }}
          >
            <div className="mb-5">
              <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-3">
                <i className="ri-rocket-line text-lg text-foreground-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Starter</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">Free</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">Perfect for learning and testing the waters.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">1 Active Bot</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">5 Backtests / Month</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Basic Indicators</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Paper Trading</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">1 Exchange Connection</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Community Support</span>
              </li>
            </ul>
            <Link
              to="/auth/register"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-background-200/60 border border-background-300/40 text-foreground-300 hover:text-foreground-100 hover:border-primary-500/40 block active:scale-98"
            >
              Get Started
            </Link>
          </div>

          {/* Pro */}
          <div
            className="relative rounded-3xl border p-7 flex flex-col border-primary-500/30 bg-primary-500/5 backdrop-blur-sm shadow-xl hover:border-primary-500/50 transition-all duration-300 animate-slide-up"
            style={{ animationDelay: '0.1s' }}
          >
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary-500 text-[11px] font-bold text-white uppercase tracking-wider whitespace-nowrap shadow-md">
              Most Popular
            </div>
            <div className="mb-5">
              <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-3">
                <i className="ri-flashlight-line text-lg text-foreground-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Pro</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">
                  ${annual ? '39' : '49'}
                </span>
                <span className="text-sm text-foreground-500">/month</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">For serious traders who want to scale.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">10 Active Bots</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Backtests</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">All Indicators &amp; Strategies</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">AI Strategy Builder</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">5 Exchange Connections</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Priority Support</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Advanced Risk Tools</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Real-time Alerts</span>
              </li>
            </ul>
            <Link
              to="/auth/trial"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-primary-500 text-white hover:bg-primary-600 shadow-lg hover:shadow-primary-500/25 block active:scale-98"
            >
              Start Pro Trial
            </Link>
          </div>

          {/* Enterprise */}
          <div
            className="relative rounded-3xl border p-7 flex flex-col border-background-200/60 bg-background-100/50 backdrop-blur-sm shadow-xl hover:border-primary-500/30 transition-all duration-300 animate-slide-up"
            style={{ animationDelay: '0.2s' }}
          >
            <div className="mb-5">
              <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-3">
                <i className="ri-building-line text-lg text-foreground-400" />
              </div>
              <h3 className="text-lg font-semibold text-foreground-100 font-heading whitespace-nowrap">Enterprise</h3>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground-50 font-heading">
                  ${annual ? '159' : '199'}
                </span>
                <span className="text-sm text-foreground-500">/month</span>
              </div>
              <p className="text-xs text-foreground-600 mt-2">For professional trading desks and teams.</p>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Bots</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Everything</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Custom AI Models</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Team Collaboration</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Unlimited Exchanges</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Dedicated Support</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">API Access</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">Custom Integrations</span>
              </li>
              <li className="flex items-start gap-2.5">
                <i className="ri-check-line text-sm text-accent-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground-400">SLA Guarantee</span>
              </li>
            </ul>
            <Link
              to="/auth/register"
              className="w-full py-3.5 rounded-full text-sm font-semibold text-center transition-all cursor-pointer whitespace-nowrap bg-background-200/60 border border-background-300/40 text-foreground-300 hover:text-foreground-100 hover:border-primary-500/40 block active:scale-98"
            >
              Contact Sales
            </Link>
          </div>
        </div>

        {/* === TAILOR-MADE CUSTOM PLAN === */}
        <div className="max-w-[960px] mx-auto">
          <div
            className="relative rounded-[42px] overflow-hidden transition-all duration-500"
            style={{
              background: 'linear-gradient(160deg, oklch(var(--primary-500) / 0.04), oklch(var(--accent-500) / 0.02), oklch(var(--secondary-500) / 0.01))',
              border: '1.5px solid oklch(var(--primary-500) / 0.15)',
            }}
          >
            {/* Background Ambient Glow Orbs */}
            <div
              className="absolute top-0 right-0 w-80 h-80 rounded-full pointer-events-none"
              style={{
                background: 'radial-gradient(circle, oklch(var(--primary-500) / 0.06), transparent 65%)',
                filter: 'blur(60px)',
                transform: 'translate(15%, -25%)',
              }}
            />
            <div
              className="absolute bottom-0 left-0 w-64 h-64 rounded-full pointer-events-none"
              style={{
                background: 'radial-gradient(circle, oklch(var(--accent-500) / 0.05), transparent 65%)',
                filter: 'blur(60px)',
                transform: 'translate(-15%, 25%)',
              }}
            />

            {/* Header Row */}
            <div className="relative z-10 py-4 px-6 md:py-5 md:px-8">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8">
                {/* Left — Info */}
                <div className="lg:w-[35%]">
                  <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-accent-500/10 border border-accent-500/20 text-accent-400 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    <i className="ri-sparkling-2-line text-xs" />
                    CUSTOM
                  </div>
                  <h3 className="text-xl font-bold text-foreground-50 font-heading">
                    Tailor-Made Plan
                  </h3>
                  <p className="text-xs leading-relaxed text-foreground-400 max-w-[380px] mt-1.5">
                    For high-volume trading desks, hedge funds, and enterprises with custom requirements. We build a plan around <strong className="text-foreground-300">your exact needs</strong> — not the other way around.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCustomExpanded(!customExpanded)}
                    className="inline-flex items-center gap-1.5 mt-2 text-[11px] font-semibold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer"
                  >
                    {customExpanded ? 'Show less' : "See what's included"}
                    <i className={customExpanded ? 'ri-arrow-up-s-line text-xs' : 'ri-arrow-down-s-line text-xs'} />
                  </button>
                </div>

                {/* Middle — Key Features */}
                <div className="lg:w-[40%]">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-500 mb-3">
                    <i className="ri-vip-crown-line text-sm text-secondary-500" />
                    Everything from all plans, plus:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                    {customPlanFeatures.slice(0, 4).map((f) => (
                      <div key={f.title} className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: `oklch(var(${f.colorVar}) / 0.12)` }}
                        >
                          <i className={`${f.icon} text-[8px]`} style={{ color: `oklch(var(${f.colorVar}))` }} />
                        </span>
                        <span className="truncate text-foreground-300">{f.title}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right — CTA */}
                <div className="lg:w-[25%] flex lg:justify-end">
                  <a
                    href="mailto:sales@solidstrategy.ai"
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full text-xs font-bold uppercase tracking-[0.06em] text-white transition-all duration-300 hover:bg-primary-600 whitespace-nowrap shadow-md cursor-pointer active:scale-98"
                    style={{ background: 'oklch(var(--primary-500))' }}
                  >
                    Talk to Sales
                    <i className="ri-arrow-right-line text-sm" />
                  </a>
                </div>
              </div>

              {/* Expanded Features */}
              {customExpanded && (
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-5 mt-6 animate-slide-up"
                  style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}
                >
                  {customPlanFeatures.map((f) => (
                    <div key={f.title} className="flex items-start gap-2.5">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: `oklch(var(${f.colorVar}) / 0.08)` }}
                      >
                        <i className={`${f.icon} text-xs`} style={{ color: `oklch(var(${f.colorVar}))` }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold mb-0.5 text-foreground-200">{f.title}</p>
                        <p className="text-[10px] leading-relaxed text-foreground-500">{f.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Compare All Features Button */}
        <div className="text-center mt-10">
          <button
            type="button"
            onClick={() => setShowComparison(!showComparison)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-semibold uppercase tracking-wider text-foreground-300 bg-background-100/80 border border-background-200/60 hover:border-background-300 hover:text-foreground-100 transition-all cursor-pointer active:scale-95 shadow-sm"
          >
            <i className={`ri-arrow-${showComparison ? 'up' : 'down'}-s-line text-sm`} />
            {showComparison ? 'Hide Feature Comparison' : 'Compare All Features'}
          </button>
        </div>

        {/* Comparison Table */}
        {showComparison && (
          <div className="mt-6 max-w-[960px] mx-auto rounded-3xl overflow-hidden border border-background-200/40 bg-background-100/40 backdrop-blur-sm animate-slide-up">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-background-200/40 bg-background-200/20">
                    <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-foreground-400">Feature</th>
                    <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Starter</th>
                    <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-primary-400 text-center bg-primary-500/5">Pro</th>
                    <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Business</th>
                    <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-foreground-400 text-center">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-200/30">
                  {comparisonRows.map((row) => (
                    <tr key={row.feature} className="hover:bg-background-200/20 transition-colors">
                      <td className="py-3.5 px-6 text-xs font-medium text-foreground-300">{row.feature}</td>
                      <td className="py-3.5 px-6 text-center text-xs text-foreground-500">{row.starter}</td>
                      <td className="py-3.5 px-6 text-center text-xs font-semibold text-foreground-200 bg-primary-500/5">{row.pro}</td>
                      <td className="py-3.5 px-6 text-center text-xs text-foreground-400">{row.business}</td>
                      <td className="py-3.5 px-6 text-center text-xs text-foreground-400">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Trust Guarantees Bar */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-4 md:gap-8 text-xs text-foreground-500">
          <div className="flex items-center gap-2">
            <i className="ri-shield-check-line text-sm text-accent-500" />
            30-day money-back guarantee
          </div>
          <span className="hidden sm:inline text-foreground-700">|</span>
          <div className="flex items-center gap-2">
            <i className="ri-lock-line text-sm text-accent-500" />
            SOC 2 Type II Certified
          </div>
          <span className="hidden sm:inline text-foreground-700">|</span>
          <div className="flex items-center gap-2">
            <i className="ri-bank-card-line text-sm text-accent-500" />
            All major cards accepted
          </div>
          <span className="hidden sm:inline text-foreground-700">|</span>
          <div className="flex items-center gap-2">
            <i className="ri-arrow-go-back-line text-sm text-accent-500" />
            Cancel anytime
          </div>
        </div>
      </div>
    </section>
  );
}