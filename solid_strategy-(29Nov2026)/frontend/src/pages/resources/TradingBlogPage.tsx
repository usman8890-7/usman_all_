import { useState } from 'react';
import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const FEATURED_ARTICLE = {
  id: 0,
  title: 'Introducing Solid Strategy Marketplace: Sell, Buy & Monetize Trading Strategies Globally',
  category: 'Platform Announcement',
  date: 'August 7, 2026',
  author: 'Solid Strategy Product Team',
  readTime: '6 min read',
  excerpt:
    'Our upcoming Strategy Marketplace will allow quantitative traders worldwide to list, license, and monetize their automated trading strategies — a first-of-its-kind non-custodial, Shariah-aware algo marketplace built on institutional infrastructure.',
  tags: ['Marketplace', 'Strategy Monetization', 'Shariah', 'Platform News'],
};

const BLOG_ARTICLES = [
  {
    id: 1,
    title: 'Building Non-Custodial Trading Architecture: HSM Key Vault Security & Enclave Payload Dispatch',
    category: 'Engineering',
    date: 'August 4, 2026',
    author: 'Chief Security Officer',
    readTime: '8 min read',
    excerpt:
      'An in-depth technical examination of envelope key encryption using Hardware Security Modules (AES-256-GCM), zero-withdrawal API validation, and sub-15ms WebSocket execution bridges that form the security backbone of Solid Strategy.',
    tags: ['Security', 'HSM', 'Non-Custodial', 'Cryptography'],
  },
  {
    id: 2,
    title: 'How AI Compiler Engines Translate Natural Language Prompts into Deterministic Quant Nodes',
    category: 'AI & Machine Learning',
    date: 'August 1, 2026',
    author: 'Head of AI Research',
    readTime: '10 min read',
    excerpt:
      'Exploring how our natural language compiler parses complex trading prompts into boolean logic graphs and backtest execution schemas — without alpha leakage or sharing with public LLM models.',
    tags: ['AI Strategy', 'NLP Compiler', 'Quant', 'Machine Learning'],
  },
  {
    id: 3,
    title: 'Avoiding Overfitting in Crypto Backtesting: Monte Carlo Simulation & Out-of-Sample Validation',
    category: 'Quantitative Research',
    date: 'July 28, 2026',
    author: 'Lead Quant Strategist',
    readTime: '12 min read',
    excerpt:
      'Why high backtest win rates can be misleading — and how to use 1,000-run Monte Carlo order variations to evaluate drawdown probabilities and achieve out-of-sample robustness before live deployment.',
    tags: ['Backtesting', 'Monte Carlo', 'Sharpe Ratio', 'Risk Management'],
  },
  {
    id: 4,
    title: 'Understanding Exchange API Rate Limits: Tokens, Sockets & Gateway Circuit Breakers',
    category: 'Infrastructure',
    date: 'July 22, 2026',
    author: 'DevOps Lead',
    readTime: '7 min read',
    excerpt:
      'How Solid Strategy prevents HTTP 429 rate limit penalties across Binance, Bybit, and OKX REST endpoints using adaptive token bucket algorithms, WebSocket multiplexing, and intelligent retry backoff policies.',
    tags: ['DevOps', 'API', 'Rate Limiting', 'Circuit Breaker'],
  },
  {
    id: 5,
    title: 'Shariah-Compliant Algorithmic Trading: What It Means, Why It Matters & How We Are Building For It',
    category: 'Shariah Finance',
    date: 'July 18, 2026',
    author: 'Shariah Advisory Team',
    readTime: '11 min read',
    excerpt:
      'A comprehensive breakdown of what makes trading halal — avoiding riba (interest), gharar (excessive uncertainty), and maysir (speculation) — and how Solid Strategy is architecting its platform to achieve 100% Shariah certification as a long-term goal.',
    tags: ['Shariah', 'Halal Trading', 'Islamic Finance', 'Compliance'],
  },
  {
    id: 6,
    title: 'Voice-Driven Strategy Creation: Inside Our Upcoming AI Voice Strategy Builder',
    category: 'AI & Machine Learning',
    date: 'July 14, 2026',
    author: 'Head of AI Research',
    readTime: '9 min read',
    excerpt:
      'Our next-generation AI builder will let traders speak their strategy aloud — the AI draws the chart, sequences the logic nodes, and compiles into executable Pine Script or Python in real time. Here is how it works under the hood.',
    tags: ['Voice AI', 'AI Strategy Builder', 'Pine Script', 'Python'],
  },
  {
    id: 7,
    title: 'Converting Pine Script v5 to Executable Python Algo Bots: Architecture & Code Structure',
    category: 'Engineering',
    date: 'July 10, 2026',
    author: 'Core Engineering Team',
    readTime: '14 min read',
    excerpt:
      'A technical deep-dive into how our platform will convert TradingView Pine Script v5 strategies into structured Python algo bots — with full backtesting, live execution, and broker API connectivity — using our internal AST parser and code generator.',
    tags: ['Pine Script', 'Python', 'Code Generation', 'Algo Bot'],
  },
  {
    id: 8,
    title: "Global Stocks Algorithmic Trading: Connecting Every Country's Markets Through One Platform",
    category: 'Global Markets',
    date: 'July 6, 2026',
    author: 'Global Markets Division',
    readTime: '10 min read',
    excerpt:
      "Solid Strategy's 2027 roadmap includes connecting to global stock markets across US, UK, EU, Pakistan, Saudi Arabia, UAE, India, and beyond — allowing traders to build and deploy automated stock trading bots with institutional-grade infrastructure.",
    tags: ['Global Stocks', 'Equities', 'International Markets', 'Roadmap'],
  },
  {
    id: 9,
    title: 'Strategy Marketplace Economics: How Creators Earn, Buyers Save & the Platform Stays Fair',
    category: 'Marketplace',
    date: 'July 2, 2026',
    author: 'Marketplace Product Team',
    readTime: '8 min read',
    excerpt:
      'Deep analysis of the revenue model for our strategy marketplace — how strategy creators list, price, and license their algos; how buyers evaluate performance metrics; and how the platform ensures transparency without exposing proprietary code.',
    tags: ['Marketplace', 'Strategy Licensing', 'Creator Economy', 'Revenue'],
  },
  {
    id: 10,
    title: 'Forex Without Futures: Building Halal Currency Trading Infrastructure on Solid Strategy',
    category: 'Shariah Finance',
    date: 'June 27, 2026',
    author: 'Shariah Advisory Team',
    readTime: '9 min read',
    excerpt:
      'Rolling spot Forex contracts (T+2 physical settlement) avoid the futures element that many scholars consider non-compliant. We examine broker APIs, settlement structures, and how our system will route halal Forex trades without leverage-based overnight interest.',
    tags: ['Forex', 'Halal Forex', 'Shariah', 'Currency Trading'],
  },
  {
    id: 11,
    title: 'Building Our Own LLM: Why Generic AI Models Fail for Quantitative Trading & What We Are Doing About It',
    category: 'AI & Machine Learning',
    date: 'June 22, 2026',
    author: 'Head of AI Research',
    readTime: '13 min read',
    excerpt:
      'ChatGPT and generic LLMs lack domain-specific quantitative knowledge — they hallucinate indicator parameters, misunderstand execution semantics, and cannot produce structured trading schemas. We explain why building a purpose-trained trading LLM is the only correct path.',
    tags: ['LLM', 'Large Language Model', 'Quantitative AI', 'Research'],
  },
  {
    id: 12,
    title: 'Position Sizing Mathematics: Kelly Criterion, ATR Volatility Stops & Fixed-Fractional Risk',
    category: 'Quantitative Research',
    date: 'June 17, 2026',
    author: 'Lead Quant Strategist',
    readTime: '11 min read',
    excerpt:
      "A rigorous mathematical guide comparing Kelly Criterion position sizing, ATR-based dynamic stop-losses, and fixed-fractional risk models — with code examples showing how Solid Strategy's node system implements each across multiple timeframes.",
    tags: ['Position Sizing', 'Kelly Criterion', 'ATR', 'Risk Management'],
  },
  {
    id: 13,
    title: 'Zero-Knowledge Proof Authentication: How We Plan to Achieve Complete Anonymity for Strategy Creators',
    category: 'Engineering',
    date: 'June 12, 2026',
    author: 'Chief Security Officer',
    readTime: '10 min read',
    excerpt:
      'Our roadmap includes zk-SNARK proof-of-strategy-ownership for marketplace creators who want to monetize algos without revealing their identity — cryptographically provable authorship with full personal privacy preservation.',
    tags: ['Zero-Knowledge', 'zk-SNARK', 'Privacy', 'Marketplace'],
  },
  {
    id: 14,
    title: 'WebSocket Order Book Depth Feed Integration: Low-Latency Tick Data for Real-Time Execution',
    category: 'Infrastructure',
    date: 'June 7, 2026',
    author: 'DevOps Lead',
    readTime: '7 min read',
    excerpt:
      'How Solid Strategy ingests Level 2 order book depth feeds from Binance, Bybit, OKX, and KuCoin via multiplexed WebSocket channels — and how this raw market data is normalized into our unified tick-event schema for strategy execution.',
    tags: ['WebSocket', 'Order Book', 'Tick Data', 'Latency'],
  },
  {
    id: 15,
    title: 'Halal Stock Screening: Automating Shariah-Compliant Equity Selection with Financial Ratio Filters',
    category: 'Shariah Finance',
    date: 'June 2, 2026',
    author: 'Shariah Advisory Team',
    readTime: '12 min read',
    excerpt:
      'Automated Shariah stock screening using AAOIFI and DJIM standard financial ratios — debt-to-assets below 33%, non-halal revenue below 5%, and exclusion of forbidden sectors. We outline how our upcoming equities module will integrate real-time screening APIs.',
    tags: ['Stock Screening', 'AAOIFI', 'Shariah', 'Equities', 'Halal'],
  },
];

const CATEGORIES = [
  'All',
  'Engineering',
  'AI & Machine Learning',
  'Quantitative Research',
  'Infrastructure',
  'Shariah Finance',
  'Global Markets',
  'Marketplace',
];

const CATEGORY_ICONS: Record<string, string> = {
  'All': 'ri-apps-line',
  'Engineering': 'ri-code-box-line',
  'AI & Machine Learning': 'ri-brain-line',
  'Quantitative Research': 'ri-bar-chart-line',
  'Infrastructure': 'ri-server-line',
  'Shariah Finance': 'ri-scales-3-line',
  'Global Markets': 'ri-global-line',
  'Marketplace': 'ri-store-3-line',
};

export default function TradingBlogPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const filteredArticles =
    selectedCategory === 'All'
      ? BLOG_ARTICLES
      : BLOG_ARTICLES.filter((a) => a.category === selectedCategory);

  return (
    <div className="min-h-screen flex flex-col bg-background-50 text-foreground-100 font-body selection:bg-primary-500/30 transition-colors duration-300">
      <LandingNavbar />

      <div className="pt-20 flex-1">
        {/* Breadcrumb Bar */}
        <div className="border-b border-background-200/40 bg-background-100/50 py-3 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-foreground-400">
              <Link to="/" className="hover:text-foreground-100 transition-colors">Home</Link>
              <i className="ri-arrow-right-s-line text-foreground-600" />
              <span className="text-foreground-100 font-semibold">Trading Blog</span>
            </div>
            <Link to="/resources/docs" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              Documentation <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-16 px-6 md:px-12 lg:px-16 overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-primary-500/5 blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-80 h-80 rounded-full bg-accent-500/4 blur-3xl" />
          </div>
          <div className="max-w-[1440px] mx-auto relative">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold mb-4 bg-primary-500/10 text-primary-400 border border-primary-500/20">
                <i className="ri-article-line text-xs" />
                Quantitative Insights, Engineering Journal & Shariah Finance Research
              </span>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-4">
                Solid Strategy{' '}
                <span className="gradient-text-primary">Research &</span>{' '}
                Engineering
              </h1>
              <p className="text-base text-foreground-400 leading-relaxed max-w-2xl">
                Deep-dive technical articles, quantitative research papers, Shariah finance analysis, AI strategy engineering logs, and platform roadmap updates — written by the Solid Strategy team and our advisory network.
              </p>
              <div className="flex items-center gap-4 mt-6 text-xs text-foreground-500">
                <span className="flex items-center gap-1.5"><i className="ri-file-text-line text-primary-400" /> {BLOG_ARTICLES.length + 1} Articles Published</span>
                <span className="flex items-center gap-1.5"><i className="ri-team-line text-accent-400" /> 8 Expert Authors</span>
                <span className="flex items-center gap-1.5"><i className="ri-scales-3-line text-secondary-400" /> Shariah Research Series</span>
              </div>
            </div>
          </div>
        </section>

        {/* Featured Article */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 pt-10 pb-4">
          <div className="flex items-center gap-2 mb-5">
            <i className="ri-star-fill text-secondary-400 text-sm" />
            <span className="text-xs font-bold uppercase tracking-wider text-secondary-400">Featured Post</span>
          </div>
          <div className="group p-8 rounded-2xl border border-secondary-500/30 bg-gradient-to-br from-background-100/80 to-background-100/40 hover:border-secondary-400/50 transition-all duration-300 hover:-translate-y-1 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-secondary-500/5 blur-3xl pointer-events-none" />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="px-3 py-1 rounded-full bg-secondary-500/15 text-secondary-400 font-bold text-[11px] border border-secondary-500/25 uppercase tracking-wider">
                  {FEATURED_ARTICLE.category}
                </span>
                <span className="text-xs text-foreground-500 font-mono">{FEATURED_ARTICLE.date}</span>
                <span className="text-xs text-foreground-500">{FEATURED_ARTICLE.readTime}</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground-50 font-heading leading-snug mb-3 group-hover:text-secondary-300 transition-colors max-w-3xl">
                {FEATURED_ARTICLE.title}
              </h2>
              <p className="text-sm text-foreground-400 leading-relaxed max-w-2xl mb-5">
                {FEATURED_ARTICLE.excerpt}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-1.5">
                  {FEATURED_ARTICLE.tags.map((t) => (
                    <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/60 text-foreground-300 border border-background-200/40">
                      #{t}
                    </span>
                  ))}
                </div>
                <span className="text-sm font-bold text-secondary-400 group-hover:translate-x-1 transition-transform flex items-center gap-1.5">
                  By {FEATURED_ARTICLE.author} <i className="ri-arrow-right-line" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Category Filter Bar */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-6 border-b border-background-200/40">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-primary-500/10 text-primary-400 font-semibold border border-primary-500/20 shadow-sm'
                    : 'text-foreground-400 hover:text-foreground-100 hover:bg-background-100/60 border border-transparent'
                }`}
              >
                <i className={`${CATEGORY_ICONS[cat] || 'ri-tag-line'} text-xs`} />
                {cat}
              </button>
            ))}
          </div>
          <div className="mt-3 text-xs text-foreground-500">
            Showing <span className="text-foreground-200 font-semibold">{filteredArticles.length}</span> article{filteredArticles.length !== 1 ? 's' : ''}{selectedCategory !== 'All' ? ` in "${selectedCategory}"` : ''}
          </div>
        </section>

        {/* Articles Grid */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredArticles.map((article) => (
              <div
                key={article.id}
                className="group p-6 rounded-2xl border border-background-200/50 bg-background-100/50 hover:border-primary-500/30 hover:bg-background-100/70 transition-all duration-300 hover:-translate-y-1 flex flex-col gap-4 shadow-lg hover:shadow-xl cursor-pointer"
              >
                {/* Meta Row */}
                <div className="flex items-center justify-between text-xs text-foreground-400">
                  <span className="px-2.5 py-0.5 rounded-md bg-primary-500/10 text-primary-400 font-semibold border border-primary-500/20 flex items-center gap-1">
                    <i className={`${CATEGORY_ICONS[article.category] || 'ri-tag-line'} text-[10px]`} />
                    {article.category}
                  </span>
                  <span className="font-mono text-foreground-500">{article.readTime}</span>
                </div>

                {/* Content */}
                <div className="flex-1 space-y-2">
                  <h2 className="text-base font-bold text-foreground-50 font-heading group-hover:text-primary-400 transition-colors leading-snug">
                    {article.title}
                  </h2>
                  <p className="text-xs text-foreground-400 leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5">
                  {article.tags.map((t) => (
                    <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/50 text-foreground-400 border border-background-200/30">
                      #{t}
                    </span>
                  ))}
                </div>

                {/* Footer */}
                <div className="pt-3 border-t border-background-200/40 flex items-center justify-between text-xs text-foreground-500">
                  <span className="flex items-center gap-1.5">
                    <i className="ri-user-line text-foreground-600" />
                    {article.author} · {article.date}
                  </span>
                  <span className="text-primary-400 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    Read <i className="ri-arrow-right-line" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Load More Placeholder */}
          <div className="mt-12 text-center">
            <button className="px-8 py-3 rounded-xl border border-background-200/50 text-sm font-semibold text-foreground-300 hover:text-foreground-100 hover:border-primary-500/30 hover:bg-background-100/50 transition-all duration-200 cursor-pointer inline-flex items-center gap-2">
              <i className="ri-loader-4-line" />
              Load More Articles
            </button>
          </div>
        </section>

        {/* Newsletter Strip */}
        <section className="border-t border-background-200/40 bg-background-100/40 py-16 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <div className="max-w-2xl mx-auto text-center space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-accent-500/10 text-accent-400 border border-accent-500/20">
                <i className="ri-mail-check-line text-xs" />
                Research Newsletter
              </span>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground-50 font-heading leading-tight">
                Stay Ahead of the{' '}
                <span className="gradient-text-accent">Market</span>
              </h2>
              <p className="text-sm text-foreground-400 leading-relaxed">
                Get our latest quantitative research papers, AI strategy engineering updates, Shariah finance analysis, and platform roadmap news delivered directly to your inbox. No spam — ever.
              </p>
              {subscribed ? (
                <div className="flex items-center justify-center gap-2 py-4 px-6 rounded-xl bg-accent-500/10 border border-accent-500/20 text-accent-400 text-sm font-semibold">
                  <i className="ri-checkbox-circle-fill" />
                  You're subscribed! Welcome to the Solid Strategy research community.
                </div>
              ) : (
                <form
                  onSubmit={(e) => { e.preventDefault(); if (email) setSubscribed(true); }}
                  className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
                >
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="flex-1 px-4 py-3 rounded-xl bg-background-200/40 border border-background-200/60 text-sm text-foreground-100 outline-none focus:border-primary-500/50 focus:ring-2 focus:ring-primary-500/10 transition-all placeholder:text-foreground-600"
                  />
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-primary-500 text-white font-semibold text-sm hover:bg-primary-600 transition-all hover:scale-[1.02] cursor-pointer whitespace-nowrap inline-flex items-center gap-2 shadow-lg"
                  >
                    <i className="ri-send-plane-line" />
                    Subscribe Free
                  </button>
                </form>
              )}
              <p className="text-[11px] text-foreground-600">
                By subscribing you agree to our{' '}
                <Link to="/legal/privacy" className="text-primary-400 hover:underline">Privacy Policy</Link>.
                Unsubscribe anytime.
              </p>
            </div>
          </div>
        </section>

        {/* Author Directory Strip */}
        <section className="border-t border-background-200/40 py-10 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground-400 mb-6 flex items-center gap-2">
              <i className="ri-team-line text-primary-400" />
              Contributing Authors & Research Advisors
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[
                { role: 'Chief Security Officer', icon: 'ri-shield-keyhole-line', color: 'text-danger-400' },
                { role: 'Head of AI Research', icon: 'ri-brain-line', color: 'text-primary-400' },
                { role: 'Lead Quant Strategist', icon: 'ri-bar-chart-line', color: 'text-accent-400' },
                { role: 'DevOps Lead', icon: 'ri-server-line', color: 'text-foreground-300' },
                { role: 'Shariah Advisory Team', icon: 'ri-scales-3-line', color: 'text-secondary-400' },
                { role: 'Marketplace Product Team', icon: 'ri-store-3-line', color: 'text-accent-300' },
              ].map((a) => (
                <div key={a.role} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-center space-y-2 hover:border-primary-500/20 transition-all">
                  <i className={`${a.icon} ${a.color} text-xl`} />
                  <p className="text-[11px] font-semibold text-foreground-300 leading-tight">{a.role}</p>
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
