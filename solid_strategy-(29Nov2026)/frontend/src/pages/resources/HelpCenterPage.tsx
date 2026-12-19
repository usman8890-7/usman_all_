import { useState } from 'react';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const HELP_CATEGORIES = [
  {
    title: 'Account Security & API Key Setup',
    icon: 'ri-shield-keyhole-line',
    color: 'text-primary-400',
    faqs: [
      {
        q: 'Is Solid Strategy non-custodial? Do you ever hold my funds?',
        a: 'Yes — 100% non-custodial. Solid Strategy never holds, touches, or deposits customer funds under any circumstances. Your capital remains inside your personal exchange account at all times. We connect only via API keys with Read + Trade permissions. We do not maintain any wallets, deposit addresses, or clearing accounts.',
      },
      {
        q: 'What happens if my API key has withdrawal permissions enabled?',
        a: 'Our API gateway introspection system automatically validates permission scopes upon connection. Any API key that carries withdrawal, transfer, or sub-account management rights is automatically rejected and unlinked. You will receive an immediate notification to create a restricted key.',
      },
      {
        q: 'How are my API secrets protected at rest?',
        a: 'API keys are stored inside isolated Hardware Security Modules (HSMs) encrypted with AES-256-GCM envelope encryption at rest. Per-user PBKDF2 key derivation functions generate unique encryption keys per account. Decryption occurs strictly in ephemeral enclave RAM during sub-15ms order payload signing cycles — the plaintext key never touches disk storage.',
      },
      {
        q: 'Should I enable IP restriction on my API key?',
        a: 'Yes — we strongly recommend enabling IP whitelist restriction. Bind your API key to Solid Strategy\'s published static egress IP pool. This ensures that even if your API credentials were somehow exposed, they could not be used from any other IP address.',
      },
      {
        q: 'What two-factor authentication methods are supported?',
        a: 'Solid Strategy supports Google Authenticator (TOTP), hardware security keys (YubiKey / FIDO2 WebAuthn), and SMS-based OTP as a fallback. We recommend hardware keys or authenticator apps for the highest security level.',
      },
    ],
  },
  {
    title: 'AI Strategy Builder & Backtesting',
    icon: 'ri-brain-line',
    color: 'text-primary-400',
    faqs: [
      {
        q: 'Are my strategy prompts used to train public AI models?',
        a: 'Absolutely not. All strategy prompts, compiled schemas, and trading logic are strictly encrypted inside isolated vault microservices. They are never shared with third parties, never used to train public LLMs, and never exposed beyond your private account environment. Your trading edge is your trade secret.',
      },
      {
        q: 'Can I backtest AI strategies before running live bots?',
        a: 'Yes. Every compiled strategy can be backtested against 5+ years of historical tick candlestick data. The engine models exact maker/taker fee tiers, dynamic order book slippage for large orders, and runs 1,000-iteration Monte Carlo order variations to evaluate drawdown probabilities at statistical confidence levels.',
      },
      {
        q: 'How does slippage modeling work in backtesting?',
        a: 'Our backtest engine calculates market depth liquidity impact for orders that exceed the top-of-book volume at each tick. Large position sizes are realistically split across order book levels, simulating real-world execution quality without inflating performance results.',
      },
      {
        q: 'What indicators does the AI Strategy Builder support?',
        a: 'The builder supports 50+ technical indicators including RSI, MACD, EMA, SMA, Bollinger Bands, ATR, Supertrend, VWAP, Donchian Channels, Stochastic Oscillator, Ichimoku Cloud, Volume Profile, OBV, ADX, Parabolic SAR, and custom mathematical expressions. New indicators are added in every release.',
      },
      {
        q: 'Will I be able to convert strategies to Pine Script or Python code?',
        a: 'Yes — this is on our Q1 2027 roadmap. Our AI compiler will generate production-ready Pine Script v5 and Python algo bot code from any compiled strategy schema — complete with structured folder layouts, backtesting scripts, live execution loops, and exchange API connectors.',
      },
      {
        q: 'Is there a voice input mode for strategy creation?',
        a: 'Our Voice AI Strategy Builder is planned for Q4 2026. You will be able to speak your strategy rules aloud while the AI simultaneously draws logic nodes on a live canvas and compiles the execution schema in real time — fully hands-free strategy creation.',
      },
    ],
  },
  {
    title: 'Automated Bot Execution & Safety Circuits',
    icon: 'ri-rocket-line',
    color: 'text-accent-400',
    faqs: [
      {
        q: 'How fast is trade signal dispatch latency?',
        a: 'Internal signal dispatch processing is sub-15ms, hosted in AWS data centers co-located near exchange matching engines — Tokyo (Binance/Bybit), Frankfurt (OKX/KuCoin), and US-East (Coinbase/Kraken). WebSocket persistent connections eliminate REST connection overhead.',
      },
      {
        q: 'What is Safety Auto-Pause mode?',
        a: 'Bots automatically pause execution if an exchange returns 5 consecutive HTTP 5xx error responses (exchange downtime), if the user-configured daily maximum drawdown limit is breached, if WebSocket connection health checks fail, or if the rate limit token bucket is exhausted. You receive an immediate push notification on all configured channels.',
      },
      {
        q: 'How does the Emergency Master Kill-Switch work?',
        a: 'Clicking the Master Kill-Switch in your dashboard instantly dispatches cancellation orders for all open exchange orders across all connected bots simultaneously. The system prioritizes kill-switch dispatch above all other pending signals. Expect full cancel confirmation within 1–3 seconds under normal exchange conditions.',
      },
      {
        q: 'Can I run multiple bots on different exchanges at the same time?',
        a: 'Yes. You can simultaneously run automated bots across Binance, Bybit, OKX, KuCoin, Kraken, and Coinbase with independent strategy configurations, position sizes, risk parameters, and drawdown limits per bot. Each bot operates in an isolated execution thread.',
      },
      {
        q: 'What happens if my internet connection drops during live trading?',
        a: 'Bots run server-side on Solid Strategy\'s infrastructure — not on your local machine. Your internet connection going offline has no impact on running bots. Strategy execution, order dispatch, and safety circuit monitoring all continue uninterrupted in our cloud infrastructure.',
      },
    ],
  },
  {
    title: 'Strategy Marketplace',
    icon: 'ri-store-3-line',
    color: 'text-secondary-400',
    faqs: [
      {
        q: 'What is the Solid Strategy Marketplace?',
        a: 'The Marketplace (launching Q3 2026) is a platform where quantitative traders can list, license, and monetize their compiled trading strategies. Buyers can evaluate verified live performance metrics — Sharpe ratio, max drawdown, CAGR, monthly returns — before purchasing a license.',
      },
      {
        q: 'Will buyers see my strategy source code when they purchase?',
        a: 'No. Strategy licensing is designed to protect intellectual property. Buyers receive a licensed executable copy of your strategy that runs inside their bot environment — without access to the underlying prompt, node schema, or source code. Your alpha is always protected.',
      },
      {
        q: 'How do creators get paid on the Marketplace?',
        a: 'Creators set their own pricing (one-time license or monthly subscription). Revenue is collected by Solid Strategy and distributed to creator accounts on a monthly settlement cycle, minus a platform commission fee (announced at Marketplace launch).',
      },
      {
        q: 'Will there be a strategy performance leaderboard?',
        a: 'Yes — a public leaderboard is planned for Q4 2026, ranking strategy creators by verified live performance including Sharpe ratio, CAGR, maximum drawdown, and consecutive profitable months. Rankings are based on audited execution data, not self-reported metrics.',
      },
    ],
  },
  {
    title: 'Shariah Compliance & Halal Trading',
    icon: 'ri-scales-3-line',
    color: 'text-secondary-400',
    faqs: [
      {
        q: 'Is Solid Strategy a Shariah-certified platform right now?',
        a: 'Not yet — achieving 100% Shariah certification is our long-term ultimate goal, planned for 2028 and beyond. We are actively building all features with Shariah principles as a core design requirement. Until formal certification is obtained, users should consult their own Islamic finance advisors regarding specific trading activities.',
      },
      {
        q: 'Does Solid Strategy charge or enable swap/overnight interest?',
        a: 'Solid Strategy is a software automation platform — we do not charge swap rates or overnight interest ourselves. Whether your connected exchange account has swap fees depends on your exchange settings and account type. We are working with Shariah-certified brokers and exchanges for our upcoming halal trading service layer.',
      },
      {
        q: 'Will Solid Strategy offer halal Forex trading?',
        a: 'Yes — halal Forex (rolling spot without futures elements, zero overnight interest) is on our Q3–Q4 2027 roadmap. We will partner with Shariah-certified Forex brokers and integrate their APIs to provide fully halal currency trading automation.',
      },
      {
        q: 'Will Solid Strategy support halal stock trading?',
        a: 'Yes — global halal equity trading is planned for Q2–Q4 2027. Our Shariah Stock Screening Engine will automatically filter equities using AAOIFI and DJIM financial ratio standards — debt ratios, non-halal revenue thresholds, and forbidden sector exclusions — enabling fully halal stock portfolios.',
      },
      {
        q: 'How can I stay updated on Shariah compliance developments?',
        a: 'Follow our Trading Blog\'s Shariah Finance category and subscribe to our research newsletter. We publish regular articles on Islamic finance principles as they apply to algorithmic trading, and we will announce all Shariah certification milestones as they are achieved.',
      },
    ],
  },
  {
    title: 'Global Stocks & Forex (Coming Soon)',
    icon: 'ri-global-line',
    color: 'text-accent-400',
    faqs: [
      {
        q: 'Which stock markets will Solid Strategy support?',
        a: 'Our 2027 roadmap targets NYSE, NASDAQ, LSE (London), Tadawul (Saudi Arabia), PSX (Pakistan), NSE (India), DFM (Dubai), TSX (Canada), ASX (Australia), Euronext, and 25+ additional exchanges. The goal is to support algo trading across every major global equity market through a single platform.',
      },
      {
        q: 'Which brokers will be supported for stock trading?',
        a: 'We are building a Universal Broker Connector supporting Interactive Brokers (IBKR), Alpaca Markets, TD Ameritrade/Schwab, Saxo Bank, eToro, and others. The standardized adapter layer will allow any regulated global broker to be integrated with minimal setup.',
      },
      {
        q: 'Will I need a separate account for stocks vs crypto?',
        a: 'No. The vision is a single unified Solid Strategy account where you manage crypto, stocks, and Forex bots from one dashboard — with separate bot configurations, risk settings, and capital allocations per market type.',
      },
    ],
  },
];

export default function HelpCenterPage() {
  const [search, setSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filteredCategories = HELP_CATEGORIES.map((cat) => ({
    ...cat,
    faqs: cat.faqs.filter(
      (faq) =>
        search === '' ||
        faq.q.toLowerCase().includes(search.toLowerCase()) ||
        faq.a.toLowerCase().includes(search.toLowerCase()),
    ),
  })).filter(
    (cat) =>
      (activeCategory === null || cat.title === activeCategory) &&
      cat.faqs.length > 0,
  );

  const totalFaqs = HELP_CATEGORIES.reduce((acc, cat) => acc + cat.faqs.length, 0);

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
              <span className="text-foreground-100 font-semibold">Help Center</span>
            </div>
            <Link to="/resources/docs" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              Documentation <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero with Search */}
        <section className="relative border-b border-background-200/40 py-16 px-6 md:px-12 lg:px-16 overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/2 w-96 h-96 rounded-full bg-primary-500/5 blur-3xl -translate-x-1/2" />
          </div>
          <div className="max-w-[1440px] mx-auto text-center relative">
            <div className="max-w-2xl mx-auto space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-primary-500/10 text-primary-400 border border-primary-500/20">
                <i className="ri-customer-service-2-line text-xs" />
                Customer Support & Knowledge Base — {totalFaqs} Answered Questions
              </span>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading">
                How Can We{' '}
                <span className="gradient-text-primary">Help You?</span>
              </h1>
              <p className="text-base text-foreground-400 leading-relaxed">
                Search our knowledge base for API setup guides, backtesting parameters, AI compiler syntax, Shariah compliance guidance, bot troubleshooting, and more.
              </p>

              {/* Search Bar */}
              <div className="relative max-w-lg mx-auto pt-2">
                <i className="ri-search-line absolute left-4 top-1/2 -translate-y-1/2 text-foreground-400 text-sm" />
                <input
                  type="text"
                  placeholder="Search questions, topics, features..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-background-100 border border-background-200/60 text-sm text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all shadow-inner placeholder:text-foreground-600"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-foreground-500 hover:text-foreground-200 transition-colors"
                  >
                    <i className="ri-close-line" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Category Filter */}
        <section className="border-b border-background-200/40 bg-background-100/30 py-4 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveCategory(null)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeCategory === null
                  ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20'
                  : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-200/40 border border-transparent'
              }`}
            >
              <i className="ri-apps-line text-[10px]" />
              All Topics
            </button>
            {HELP_CATEGORIES.map((cat) => (
              <button
                key={cat.title}
                onClick={() => setActiveCategory(activeCategory === cat.title ? null : cat.title)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeCategory === cat.title
                    ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20'
                    : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-200/40 border border-transparent'
                }`}
              >
                <i className={`${cat.icon} text-[10px]`} />
                {cat.title.split('&')[0].trim()}
              </button>
            ))}
          </div>
        </section>

        {/* FAQ Sections */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12">
          {filteredCategories.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <i className="ri-search-eye-line text-4xl text-foreground-600" />
              <p className="text-sm text-foreground-400">No matching questions found. Try different search terms.</p>
              <button
                onClick={() => setSearch('')}
                className="text-xs text-primary-400 hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-12">
              {filteredCategories.map((cat) => (
                <div key={cat.title} className="space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-background-200/40">
                    <i className={`${cat.icon} ${cat.color} text-xl`} />
                    <h2 className="text-lg font-bold text-foreground-50 font-heading">{cat.title}</h2>
                    <span className="ml-auto text-[10px] font-mono text-foreground-500 bg-background-200/40 px-2 py-0.5 rounded">
                      {cat.faqs.length} questions
                    </span>
                  </div>
                  <div className="space-y-3">
                    {cat.faqs.map((faq) => {
                      const key = `${cat.title}:${faq.q}`;
                      const isOpen = openFaq === key;
                      return (
                        <div
                          key={faq.q}
                          className={`rounded-2xl border transition-all duration-200 cursor-pointer ${
                            isOpen
                              ? 'border-primary-500/30 bg-background-100/70 shadow-lg'
                              : 'border-background-200/50 bg-background-100/50 hover:border-primary-500/20 shadow-md'
                          }`}
                          onClick={() => setOpenFaq(isOpen ? null : key)}
                        >
                          <div className="p-5 flex items-start justify-between gap-4">
                            <h3 className={`text-sm font-bold font-heading leading-snug transition-colors ${isOpen ? 'text-primary-400' : 'text-foreground-100'}`}>
                              {faq.q}
                            </h3>
                            <i className={`ri-arrow-${isOpen ? 'up' : 'down'}-s-line text-foreground-400 shrink-0 text-lg transition-transform`} />
                          </div>
                          {isOpen && (
                            <div className="px-5 pb-5 pt-0">
                              <div className="pt-3 border-t border-background-200/40">
                                <p className="text-xs text-foreground-400 leading-relaxed">{faq.a}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Still Need Help CTA */}
        <section className="border-t border-background-200/40 bg-background-100/30 py-12 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  icon: 'ri-mail-send-line',
                  color: 'text-primary-400',
                  title: 'Email Support',
                  desc: 'Technical questions, account issues, and API setup guidance.',
                  action: 'support@solid-strategy.com',
                  href: 'mailto:support@solid-strategy.com',
                  badge: 'Sub-12 Hour Response',
                },
                {
                  icon: 'ri-book-open-line',
                  color: 'text-accent-400',
                  title: 'Full Documentation',
                  desc: 'Detailed platform guides, API reference, and strategy tutorials.',
                  action: 'Browse Documentation',
                  href: '/resources/docs',
                  badge: 'Self-Service',
                },
                {
                  icon: 'ri-community-line',
                  color: 'text-secondary-400',
                  title: 'Community Forum',
                  desc: 'Ask questions and get answers from the Solid Strategy community.',
                  action: 'Join the Community',
                  href: '/resources/community',
                  badge: 'Community Powered',
                },
              ].map((item) => (
                <div key={item.title} className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-3 hover:border-primary-500/20 transition-all">
                  <div className="flex items-center justify-between">
                    <i className={`${item.icon} ${item.color} text-2xl`} />
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-background-200/60 text-foreground-400 border border-background-200">{item.badge}</span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground-50 font-heading">{item.title}</h3>
                  <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
                  <a href={item.href} className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
                    {item.action} <i className="ri-arrow-right-line" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
