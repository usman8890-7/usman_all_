import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const FORUM_SECTIONS = [
  {
    id: 'strategy-builder',
    title: 'AI Strategy Builder',
    icon: 'ri-brain-line',
    color: 'text-primary-400',
    bgColor: 'bg-primary-500/5',
    borderColor: 'border-primary-500/20',
    desc: 'Share prompt examples, discuss indicator combinations, and get help compiling strategies into nodes.',
    threads: 847,
    posts: 4210,
    pinned: [
      { title: 'Megathread: Best Natural Language Prompt Structures for Multi-Indicator Strategies', replies: 284 },
      { title: 'Common Compilation Errors & How to Fix Them', replies: 156 },
    ],
    categories: ['Prompt Help', 'Node Debugging', 'Indicator Logic', 'Backtesting Results'],
  },
  {
    id: 'strategy-marketplace',
    title: 'Strategy Marketplace',
    icon: 'ri-store-3-line',
    color: 'text-secondary-400',
    bgColor: 'bg-secondary-500/5',
    borderColor: 'border-secondary-500/20',
    desc: 'Discuss strategy listing practices, buyer reviews, pricing models, and creator revenue strategies.',
    threads: 312,
    posts: 1890,
    pinned: [
      { title: '[Official] Marketplace Beta Launch Guide — How to List Your First Strategy', replies: 203 },
      { title: 'Strategy Performance Presentation Best Practices', replies: 98 },
    ],
    categories: ['Creator Tips', 'Buyer Reviews', 'Pricing Discussion', 'IP Protection'],
  },
  {
    id: 'shariah-trading',
    title: 'Shariah-Compliant Trading',
    icon: 'ri-scales-3-line',
    color: 'text-secondary-400',
    bgColor: 'bg-secondary-500/5',
    borderColor: 'border-secondary-500/20',
    desc: 'Dedicated space for discussing Islamic finance principles as applied to algorithmic trading, halal instruments, and Shariah compliance questions.',
    threads: 203,
    posts: 1104,
    pinned: [
      { title: '[Pinned] Understanding Riba-Free Algorithmic Trading — Community Resource Thread', replies: 312 },
      { title: 'Halal Stock Screening Criteria — AAOIFI vs DJIM Standards Compared', replies: 187 },
    ],
    categories: ['Halal Instruments', 'Shariah Screening', 'Islamic Finance', 'Fatwa Discussions'],
  },
  {
    id: 'quant-research',
    title: 'Quantitative Research',
    icon: 'ri-bar-chart-line',
    color: 'text-accent-400',
    bgColor: 'bg-accent-500/5',
    borderColor: 'border-accent-500/20',
    desc: 'Academic-level discussion of backtesting physics, statistical methods, strategy mathematics, and quantitative finance research.',
    threads: 541,
    posts: 2987,
    pinned: [
      { title: 'Monte Carlo Simulation Best Practices — Community Research Reference', replies: 174 },
      { title: 'Position Sizing Mathematics: Kelly Criterion vs Fixed-Fractional Comparison', replies: 209 },
    ],
    categories: ['Backtesting', 'Risk Management', 'Statistical Analysis', 'Strategy Research'],
  },
  {
    id: 'exchange-setup',
    title: 'Exchange Setup & API Keys',
    icon: 'ri-link-m',
    color: 'text-foreground-300',
    bgColor: 'bg-background-100/50',
    borderColor: 'border-background-200/50',
    desc: 'Step-by-step help for API key creation, permission configuration, and troubleshooting exchange connectivity issues.',
    threads: 729,
    posts: 3521,
    pinned: [
      { title: '[Pinned] Complete API Setup Guide for Binance, Bybit, OKX, KuCoin, Kraken & Coinbase', replies: 441 },
      { title: 'IP Whitelist Configuration — Why and How', replies: 167 },
    ],
    categories: ['Binance', 'Bybit', 'OKX', 'KuCoin', 'Kraken', 'Coinbase'],
  },
  {
    id: 'global-markets',
    title: 'Global Stocks & Forex (Coming 2027)',
    icon: 'ri-global-line',
    color: 'text-accent-300',
    bgColor: 'bg-accent-500/5',
    borderColor: 'border-accent-500/20',
    desc: 'Discuss the upcoming global stocks and halal Forex integration — share wishlist markets, broker preferences, and strategy ideas.',
    threads: 189,
    posts: 876,
    pinned: [
      { title: '[Official] Global Markets Expansion — Share Your Target Exchanges & Markets', replies: 287 },
      { title: 'Halal Forex: Rolling Spot vs Islamic Swap-Free Accounts — What\'s the Difference?', replies: 134 },
    ],
    categories: ['GCC Markets', 'PSX Pakistan', 'US Stocks', 'Halal Forex', 'Broker Requests'],
  },
  {
    id: 'security',
    title: 'Security & Non-Custodial Architecture',
    icon: 'ri-shield-keyhole-line',
    color: 'text-primary-400',
    bgColor: 'bg-primary-500/5',
    borderColor: 'border-primary-500/20',
    desc: 'Technical discussions on platform security architecture, HSM vault design, API permission best practices, and zero-custody guarantees.',
    threads: 97,
    posts: 512,
    pinned: [
      { title: 'Understanding HSM Key Vaults — Community Educational Thread', replies: 89 },
      { title: 'Zero-Withdrawal Guarantee — FAQ for Skeptics', replies: 156 },
    ],
    categories: ['HSM Vaults', 'API Security', 'Non-Custodial', 'Best Practices'],
  },
  {
    id: 'general',
    title: 'General Discussion',
    icon: 'ri-chat-3-line',
    color: 'text-foreground-400',
    bgColor: 'bg-background-100/50',
    borderColor: 'border-background-200/50',
    desc: 'Platform feedback, feature requests, introductions, off-topic trading discussion, and community events.',
    threads: 1203,
    posts: 5847,
    pinned: [
      { title: '[Megathread] Feature Requests — Vote for What\'s Built Next', replies: 892 },
      { title: 'Introduce Yourself — New Members Thread', replies: 534 },
    ],
    categories: ['Introductions', 'Feature Requests', 'Platform Feedback', 'Off-Topic'],
  },
];

const COMMUNITY_STATS = [
  { label: 'Community Members', value: '14,200+', icon: 'ri-team-line', color: 'text-primary-400' },
  { label: 'Forum Threads', value: '4,121', icon: 'ri-chat-4-line', color: 'text-accent-400' },
  { label: 'Total Posts', value: '20,947', icon: 'ri-message-3-line', color: 'text-foreground-300' },
  { label: 'Shariah Discussions', value: '203 Threads', icon: 'ri-scales-3-line', color: 'text-secondary-400' },
];

export default function CommunityForumPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background-50 text-foreground-100 font-body selection:bg-primary-500/30 transition-colors duration-300">
      <LandingNavbar />

      <div className="pt-20 flex-1">
        {/* Breadcrumb */}
        <div className="border-b border-background-200/40 bg-background-100/50 py-3 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-foreground-400">
              <Link to="/" className="hover:text-foreground-100 transition-colors">Home</Link>
              <i className="ri-arrow-right-s-line text-foreground-600" />
              <span className="text-foreground-100 font-semibold">Community Forum</span>
            </div>
            <Link to="/resources/help-center" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              Help Center <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-16 px-6 md:px-12 lg:px-16 overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 right-1/3 w-96 h-96 rounded-full bg-primary-500/5 blur-3xl" />
            <div className="absolute bottom-0 left-1/4 w-72 h-72 rounded-full bg-accent-500/4 blur-3xl" />
          </div>
          <div className="max-w-[1440px] mx-auto relative">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold mb-4 bg-primary-500/10 text-primary-400 border border-primary-500/20">
                <i className="ri-community-line text-xs" />
                Community Forum — Algo Traders, Quant Researchers & Shariah Finance Enthusiasts
              </span>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-4">
                Solid Strategy{' '}
                <span className="gradient-text-primary">Community</span>
              </h1>
              <p className="text-base text-foreground-400 leading-relaxed max-w-2xl mb-6">
                Join 14,000+ algo traders, quantitative researchers, strategy creators, and Islamic finance enthusiasts discussing AI strategy building, Shariah-compliant trading, exchange setups, quant research, and the future of global market automation.
              </p>

              {/* Community Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {COMMUNITY_STATS.map((s) => (
                  <div key={s.label} className="p-3 rounded-xl border border-background-200/40 bg-background-100/50 text-center space-y-1">
                    <i className={`${s.icon} ${s.color} text-lg`} />
                    <p className="text-sm font-bold text-foreground-50 font-heading">{s.value}</p>
                    <p className="text-[10px] text-foreground-500">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Forum Sections */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-lg font-bold text-foreground-50 font-heading flex items-center gap-2">
              <i className="ri-layout-grid-line text-primary-400" />
              Forum Sections
            </h2>
            <span className="text-xs text-foreground-500">
              {FORUM_SECTIONS.length} sections · {FORUM_SECTIONS.reduce((a, s) => a + s.threads, 0).toLocaleString()} threads
            </span>
          </div>

          <div className="space-y-4">
            {FORUM_SECTIONS.map((section) => (
              <div
                key={section.id}
                className={`p-6 rounded-2xl border ${section.borderColor} ${section.bgColor} hover:border-opacity-60 transition-all duration-200 cursor-pointer group`}
              >
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  {/* Icon + Title */}
                  <div className="flex items-start gap-4 flex-1">
                    <div className={`p-2.5 rounded-xl border ${section.borderColor} ${section.bgColor} shrink-0`}>
                      <i className={`${section.icon} ${section.color} text-xl`} />
                    </div>
                    <div className="flex-1 space-y-2">
                      <h3 className="text-base font-bold text-foreground-50 font-heading group-hover:text-primary-400 transition-colors">
                        {section.title}
                      </h3>
                      <p className="text-xs text-foreground-400 leading-relaxed">{section.desc}</p>
                      {/* Category Tags */}
                      <div className="flex flex-wrap gap-1.5">
                        {section.categories.map((cat) => (
                          <span key={cat} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/50 text-foreground-400 border border-background-200/30 hover:border-primary-500/20 hover:text-foreground-200 transition-colors cursor-pointer">
                            {cat}
                          </span>
                        ))}
                      </div>
                      {/* Pinned Threads */}
                      <div className="space-y-1.5 pt-1">
                        {section.pinned.map((pin) => (
                          <div key={pin.title} className="flex items-start gap-2 text-xs">
                            <i className="ri-pushpin-fill text-secondary-400 text-[11px] shrink-0 mt-0.5" />
                            <span className="text-foreground-400 hover:text-foreground-100 transition-colors cursor-pointer leading-snug">
                              {pin.title}
                            </span>
                            <span className="ml-auto text-foreground-500 font-mono shrink-0">{pin.replies} replies</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="flex md:flex-col items-center md:items-end gap-4 md:gap-2 shrink-0 text-right">
                    <div className="text-center md:text-right">
                      <p className="text-base font-bold text-foreground-100 font-heading">{section.threads.toLocaleString()}</p>
                      <p className="text-[10px] text-foreground-500">Threads</p>
                    </div>
                    <div className="text-center md:text-right">
                      <p className="text-base font-bold text-foreground-100 font-heading">{section.posts.toLocaleString()}</p>
                      <p className="text-[10px] text-foreground-500">Posts</p>
                    </div>
                    <button className="mt-1 px-4 py-1.5 rounded-lg bg-primary-500/10 text-primary-400 text-xs font-semibold border border-primary-500/20 hover:bg-primary-500/20 transition-all cursor-pointer whitespace-nowrap hidden md:block">
                      Browse <i className="ri-arrow-right-line" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Community Channels Strip */}
        <section className="border-t border-background-200/40 bg-background-100/30 py-12 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <h2 className="text-lg font-bold text-foreground-50 font-heading mb-6 flex items-center gap-2">
              <i className="ri-links-line text-primary-400" />
              Join Our Community Channels
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: 'ri-telegram-line', name: 'Telegram', desc: 'Official announcements & support group', handle: '@SolidStrategy', color: 'text-primary-400', bg: 'bg-primary-500/10', border: 'border-primary-500/20' },
                { icon: 'ri-discord-line', name: 'Discord', desc: 'Voice channels, research rooms & #halal-trading', handle: 'Join Discord', color: 'text-foreground-300', bg: 'bg-background-200/40', border: 'border-background-200/50' },
                { icon: 'ri-twitter-x-line', name: 'X (Twitter)', desc: 'Quick updates & market commentary', handle: '@SolidStrategy', color: 'text-foreground-400', bg: 'bg-background-200/40', border: 'border-background-200/50' },
                { icon: 'ri-youtube-line', name: 'YouTube', desc: 'Webinar recordings & tutorial videos', handle: 'Solid Strategy', color: 'text-danger-400', bg: 'bg-danger-500/10', border: 'border-danger-500/20' },
              ].map((c) => (
                <div key={c.name} className={`p-5 rounded-2xl border ${c.border} ${c.bg} space-y-2 text-center hover:scale-[1.02] transition-all cursor-pointer`}>
                  <i className={`${c.icon} ${c.color} text-2xl`} />
                  <h3 className="text-sm font-bold text-foreground-50 font-heading">{c.name}</h3>
                  <p className="text-xs text-foreground-400 leading-relaxed">{c.desc}</p>
                  <p className="text-xs font-mono text-primary-400">{c.handle}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-background-200/40 py-12 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto text-center space-y-4">
            <h2 className="text-2xl font-bold text-foreground-50 font-heading">
              Ready to Join the Conversation?
            </h2>
            <p className="text-sm text-foreground-400 max-w-xl mx-auto leading-relaxed">
              Create your free Solid Strategy account to access the full community forum, post threads, and connect with traders worldwide.
            </p>
            <Link
              to="/auth/register"
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-primary-500 text-white font-semibold text-sm hover:bg-primary-600 transition-all hover:scale-[1.02] shadow-lg"
            >
              <i className="ri-community-line" />
              Join the Community — Free
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
