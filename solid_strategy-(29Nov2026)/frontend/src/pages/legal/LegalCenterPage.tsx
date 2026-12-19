import { useState } from 'react';
import { Link } from 'react-router-dom';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import LegalNavHeader from './components/LegalNavHeader';

const LEGAL_CATEGORIES = [
  {
    category: 'Universal Agreements',
    items: [
      {
        title: 'Terms of Service',
        desc: 'The master contract governing subscription plans, non-custodial bot execution, and platform usage rules.',
        href: '/legal/terms',
        icon: 'ri-file-text-line',
        gradient: 'from-primary-500/20 to-primary-500/5',
        delay: '0s',
      },
      {
        title: 'Privacy Policy',
        desc: 'How we collect, encrypt, process, and protect your personal data, account information, and exchange secrets.',
        href: '/legal/privacy',
        icon: 'ri-shield-user-line',
        gradient: 'from-accent-500/20 to-accent-500/5',
        delay: '0.06s',
      },
      {
        title: 'Cookie Policy',
        desc: 'Transparent inventory of essential authentication tokens, preference cookies, and browser control options.',
        href: '/legal/cookies',
        icon: 'ri-settings-4-line',
        gradient: 'from-secondary-500/20 to-secondary-500/5',
        delay: '0.12s',
      },
    ],
  },
  {
    category: 'Security & Disclosures',
    items: [
      {
        title: 'Risk Disclaimer',
        desc: 'Statutory warnings concerning crypto market volatility, backtest vs live order gaps, slippage, and leverage risks.',
        href: '/legal/risk',
        icon: 'ri-error-warning-line',
        gradient: 'from-red-500/20 to-red-500/5',
        delay: '0.18s',
      },
      {
        title: 'Security Policy',
        desc: 'Technical breakdown of AES-256-GCM key vault encryption, Cloudflare DDoS shielding, and Bug Bounty SLA.',
        href: '/legal/security',
        icon: 'ri-lock-password-line',
        gradient: 'from-primary-500/20 to-accent-500/5',
        delay: '0.24s',
      },
      {
        title: 'Non-Custodial Guarantee',
        desc: 'Zero-withdrawal API enforcement rules and capital isolation architecture ensuring we never hold user funds.',
        href: '/legal/non-custodial',
        icon: 'ri-safe-2-line',
        gradient: 'from-accent-500/20 to-secondary-500/5',
        delay: '0.30s',
      },
    ],
  },
  {
    category: 'Trading Engine & AI',
    items: [
      {
        title: 'AI Strategy Builder Terms',
        desc: '100% private strategy logic guarantee — we never train public AI models on your proprietary trading strategies.',
        href: '/legal/ai-terms',
        icon: 'ri-cpu-line',
        gradient: 'from-secondary-500/20 to-secondary-500/5',
        delay: '0.36s',
      },
      {
        title: 'Automated Execution SLA',
        desc: 'Order dispatch protocols, node latency specifications, and emergency auto-pause safety triggers for live bots.',
        href: '/legal/execution-sla',
        icon: 'ri-rocket-2-line',
        gradient: 'from-primary-500/20 to-primary-500/5',
        delay: '0.42s',
      },
      {
        title: 'Backtest Engine Limits',
        desc: 'Historical modeling disclaimers, slippage simulation methodology, and order book fee parameter specifications.',
        href: '/legal/backtest-limits',
        icon: 'ri-line-chart-line',
        gradient: 'from-accent-500/20 to-accent-500/5',
        delay: '0.48s',
      },
    ],
  },
  {
    category: 'Community & Marketplace',
    items: [
      {
        title: 'Marketplace Agreement',
        desc: 'Rules for listing quantitative strategy templates, platform commission structures, and intellectual property representations.',
        href: '/legal/marketplace-agreement',
        icon: 'ri-store-2-line',
        gradient: 'from-accent-500/20 to-primary-500/5',
        delay: '0.54s',
      },
      {
        title: 'Copy-Trading Terms',
        desc: 'Risk allocations, signal provider liability notices, and lag disclosures for automated copy-trading subscribers.',
        href: '/legal/copy-trading-terms',
        icon: 'ri-user-shared-line',
        gradient: 'from-secondary-500/20 to-accent-500/5',
        delay: '0.60s',
      },
      {
        title: 'Affiliate & Referral Rules',
        desc: 'Partner tracking attribution parameters, referral commission structures, and payout eligibility policies.',
        href: '/legal/affiliate-rules',
        icon: 'ri-links-line',
        gradient: 'from-primary-500/20 to-secondary-500/5',
        delay: '0.66s',
      },
    ],
  },
];

export default function LegalCenterPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const allItems = LEGAL_CATEGORIES.flatMap((c) => c.items);
  const isFiltering = searchQuery.trim().length > 0;

  const filteredItems = isFiltering
    ? allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.desc.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-background-50 text-foreground-100 font-body selection:bg-primary-500/30 transition-colors duration-300">
      <LandingNavbar />

      <div className="pt-18 flex-1">
        <LegalNavHeader />

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-16 md:py-20 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <div className="max-w-2xl">
              <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-4">
                Solid Strategy Legal
              </h1>
              <p className="text-base md:text-lg text-foreground-400 leading-relaxed mb-8">
                Here you will find the documentation regarding terms of use, privacy policy, risk disclaimers, security policies, and product agreements. If you have any further questions, please contact us.
              </p>

              {/* Search */}
              <div className="relative max-w-md mb-8">
                <i className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-foreground-400" />
                <input
                  type="text"
                  placeholder="Search agreements, GDPR, API keys..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-9 py-3 text-sm rounded-xl bg-background-100/50 border border-background-200/40 text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-foreground-400 transition-colors"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-foreground-400 hover:text-foreground-200 cursor-pointer">
                    <i className="ri-close-circle-line" />
                  </button>
                )}
              </div>

              {/* Contact Actions */}
              <div className="flex flex-wrap gap-3">
                <a
                  href="mailto:legal@solid-strategy.com"
                  className="px-5 py-2.5 rounded-xl bg-primary-500 text-white text-xs font-semibold hover:bg-primary-600 transition-all shadow-md shadow-primary-500/20 cursor-pointer"
                >
                  Contact Legal Team
                </a>
                <a
                  href="mailto:dpo@solid-strategy.com"
                  className="px-5 py-2.5 rounded-xl bg-background-100/50 border border-background-200/40 text-foreground-200 text-xs font-medium hover:text-foreground-50 hover:bg-background-200/40 transition-all cursor-pointer"
                >
                  Contact Data Protection Officer
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Document Grid */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-16">
          {isFiltering ? (
            filteredItems.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <p className="text-foreground-400 text-sm">No results for "{searchQuery}"</p>
                <button onClick={() => setSearchQuery('')} className="text-xs text-primary-400 underline underline-offset-2 cursor-pointer">
                  Clear search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredItems.map((item) => (
                  <Link
                    key={item.title}
                    to={item.href}
                    className="group relative p-6 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 hover:-translate-y-1 block"
                  >
                    <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${item.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
                    <div className="relative">
                      <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-4 group-hover:border-primary-500/40 transition-colors">
                        <i className={`${item.icon} text-xl text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                      </div>
                      <h3 className="text-base font-semibold text-foreground-100 font-heading mb-2">{item.title}</h3>
                      <p className="text-sm text-foreground-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-14">
              {LEGAL_CATEGORIES.map((col) => (
                <div key={col.category}>
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground-500 mb-6 pb-3 border-b border-background-200/40">
                    {col.category}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {col.items.map((item) => (
                      <Link
                        key={item.title}
                        to={item.href}
                        className="group relative p-6 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 hover:-translate-y-1 animate-slide-up block"
                        style={{ animationDelay: item.delay }}
                      >
                        {/* Per-card colored hover gradient — same as FeaturesSection */}
                        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${item.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
                        <div className="relative">
                          <div className="w-11 h-11 rounded-3xl bg-background-200/50 border border-background-300/30 flex items-center justify-center mb-4 group-hover:border-primary-500/40 transition-colors">
                            <i className={`${item.icon} text-xl text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                          </div>
                          <h3 className="text-base font-semibold text-foreground-100 font-heading mb-2">
                            {item.title}
                          </h3>
                          <p className="text-sm text-foreground-500 leading-relaxed">
                            {item.desc}
                          </p>
                          <div className="mt-4 flex items-center gap-1 text-xs text-foreground-500 group-hover:text-primary-400 transition-colors">
                            <span>Read document</span>
                            <i className="ri-arrow-right-line text-sm group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer note */}
        <section className="border-t border-background-200/40 py-10 px-6 md:px-12 lg:px-16 text-center text-xs text-foreground-500">
          <div className="max-w-2xl mx-auto space-y-1.5">
            <p className="text-foreground-300 font-medium">
              &copy; {new Date().getFullYear()} Solid Strategy Technologies. All rights reserved.
            </p>
            <p>
              Solid Strategy provides non-custodial software tools for automated algorithmic trading. We do not provide financial, investment, or legal advice.
            </p>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
