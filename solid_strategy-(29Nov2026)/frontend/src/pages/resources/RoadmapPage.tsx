import LandingNavbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Link } from 'react-router-dom';

const PHASES = [
  {
    phase: 'Phase 1',
    period: 'Q3 2026',
    label: 'IN PROGRESS',
    labelColor: 'bg-primary-500/15 text-primary-400 border-primary-500/30',
    borderColor: 'border-primary-500/30',
    bgColor: 'bg-primary-500/5',
    dotColor: 'bg-primary-400',
    items: [
      {
        title: 'AI Strategy Builder (PRO) — Natural Language Compiler Engine',
        desc: 'Type your trading rules in plain English. Our compiler parses them into deterministic visual node graphs and JSON execution schemas. Supports 50+ indicators including RSI, MACD, EMA, ATR, Bollinger Bands, Supertrend, VWAP, and custom expressions.',
        tags: ['AI', 'NLP', 'Strategy Builder'],
      },
      {
        title: 'Strategy Marketplace Beta — Buy, Sell & License Algo Strategies',
        desc: 'Launch of our public Marketplace where quantitative creators can list and monetize their trading strategies. Buyers can evaluate live performance metrics, Sharpe ratios, max drawdown stats, and monthly return charts before purchasing.',
        tags: ['Marketplace', 'Monetization'],
      },
      {
        title: 'Bybit V5 UTA Multi-Account Routing',
        desc: 'Dispatch trade signals seamlessly across multiple sub-accounts within Bybit Unified Trading Accounts (UTA). Supports dynamic position sizing per sub-account.',
        tags: ['Bybit', 'Multi-Account'],
      },
      {
        title: 'Visual Node Execution Debugger',
        desc: 'Real-time step-by-step visual logic node execution stepping during paper-trading and live run modes. Each node highlights as it evaluates — ideal for debugging complex multi-condition strategies.',
        tags: ['Debugging', 'Visual Builder'],
      },
    ],
  },
  {
    phase: 'Phase 2',
    period: 'Q4 2026',
    label: 'PLANNED',
    labelColor: 'bg-background-200/60 text-foreground-300 border-background-200',
    borderColor: 'border-background-200/40',
    bgColor: 'bg-background-100/50',
    dotColor: 'bg-foreground-500',
    items: [
      {
        title: 'Voice Strategy Input — Speak Your Strategy, AI Draws It Live',
        desc: "Our Voice AI Builder allows traders to describe strategies in natural language via microphone. As you speak, the AI simultaneously draws logic nodes on a live canvas, sequences conditions, and compiles the schema — hands-free.",
        tags: ['Voice AI', 'Real-time Canvas'],
      },
      {
        title: 'AI Chart Drawing & Strategy Annotation',
        desc: 'Draw directly on candlestick charts — annotate support/resistance, trend lines, and entry zones. The AI reads your annotations and generates corresponding condition nodes automatically.',
        tags: ['Chart AI', 'Annotation'],
      },
      {
        title: 'Pine Script v5 Direct Importer',
        desc: 'Convert raw TradingView Pine Script v5 code directly into Solid Strategy visual nodes and JSON schemas. Reverse-engineer existing strategies without rewriting from scratch.',
        tags: ['Pine Script', 'Code Import'],
      },
      {
        title: 'Strategy Performance Leaderboard',
        desc: 'Public leaderboard ranking Marketplace strategy creators by verified live performance — Sharpe ratio, CAGR, max drawdown, and consecutive profitable months.',
        tags: ['Leaderboard', 'Marketplace'],
      },
    ],
  },
  {
    phase: 'Phase 3',
    period: 'Q1 2027',
    label: 'PLANNED',
    labelColor: 'bg-background-200/60 text-foreground-300 border-background-200',
    borderColor: 'border-background-200/40',
    bgColor: 'bg-background-100/50',
    dotColor: 'bg-foreground-500',
    items: [
      {
        title: 'Solid Strategy Own LLM — Domain-Specific Quantitative Trading AI',
        desc: 'Our proprietary Large Language Model trained exclusively on quantitative finance data, exchange API specs, Pine Script syntax, Python algo architecture, Shariah finance principles, and our own strategy schema format — delivering zero hallucinations on trading logic.',
        tags: ['LLM', 'Proprietary AI', 'Quant Finance'],
      },
      {
        title: 'Pine Script → Python Algo Bot Generator',
        desc: 'Full AST-level compiler converting any Pine Script or AI-generated strategy into production-ready, structured Python algo bot code — with folder structure, backtesting scripts, live execution loops, and broker API connector modules.',
        tags: ['Python', 'Code Generation', 'Pine Script'],
      },
      {
        title: 'Live + Backtest Full Trading Bot System from AI',
        desc: 'Users describe a strategy in any format (text, voice, chart annotation). The LLM compiles, structures, and packages a complete algo trading bot system — ready for immediate backtesting or live deployment without manual coding.',
        tags: ['Full Bot System', 'AI Compiler'],
      },
      {
        title: 'AI ChatGPT-Style Strategy Builder Interface',
        desc: 'Conversational AI interface where users chat with the AI to iteratively build, refine, backtest, and deploy strategies — exactly like ChatGPT but for trading. Create an algo, test it, optimize risk params, and deploy — all in one chat thread.',
        tags: ['Chat Interface', 'AI', 'Conversational'],
      },
    ],
  },
  {
    phase: 'Phase 4',
    period: 'Q2 2027',
    label: 'ROADMAP',
    labelColor: 'bg-secondary-500/10 text-secondary-400 border-secondary-500/20',
    borderColor: 'border-background-200/40',
    bgColor: 'bg-background-100/40',
    dotColor: 'bg-secondary-400',
    items: [
      {
        title: 'Global Stocks Market Integration — Every Country, One Platform',
        desc: "Connect to equity markets worldwide: NYSE, NASDAQ, LSE, Tadawul (Saudi Arabia), PSX (Pakistan), NSE India, DFM UAE, TSX Canada, ASX Australia, and 30+ more. Build and deploy automated stock trading bots across any market.",
        tags: ['Global Stocks', 'Equities', 'International'],
      },
      {
        title: 'Universal Broker Connector — Any Broker, Full Automation',
        desc: 'Connect any regulated global broker (IBKR, Alpaca, TD Ameritrade, Saxo Bank, eToro, and more) via our standardized broker adapter layer — enabling fully automated stock algo trading through Solid Strategy.',
        tags: ['Broker API', 'Universal Connector'],
      },
      {
        title: 'Shariah Stock Screening Engine',
        desc: 'Real-time automated Shariah stock screening using AAOIFI and DJIM standards — debt ratios, non-halal revenue filters, forbidden sector exclusions — so traders can build halal-only equity portfolios with full automation.',
        tags: ['Shariah', 'Stock Screening', 'AAOIFI'],
      },
      {
        title: 'Mobile iOS & Android Companion App',
        desc: 'Push notifications for kill-switch triggers, order fills, daily P&L summaries, bot health alerts, and live portfolio risk tracking from anywhere in the world.',
        tags: ['Mobile App', 'iOS', 'Android'],
      },
    ],
  },
  {
    phase: 'Phase 5',
    period: 'Q3–Q4 2027',
    label: 'ROADMAP',
    labelColor: 'bg-secondary-500/10 text-secondary-400 border-secondary-500/20',
    borderColor: 'border-background-200/40',
    bgColor: 'bg-background-100/40',
    dotColor: 'bg-secondary-400',
    items: [
      {
        title: 'Halal Forex Trading — Rolling Spot Without Futures or Interest',
        desc: 'Spot Forex trading (T+2 physical settlement basis) to avoid futures elements. Zero overnight swap/interest charges. Partnering with Shariah-certified Forex brokers. Full automation through Solid Strategy bots for currency pairs — fully halal.',
        tags: ['Forex', 'Halal', 'Spot Trading'],
      },
      {
        title: 'Halal Stocks Without Futures — Pure Equity Automation',
        desc: 'Equity trading without futures contracts, options, or leveraged derivatives. Long-only or long-short equity strategies strictly within spot market mechanics — avoiding all prohibited financial instruments under Shariah principles.',
        tags: ['Stocks', 'Halal', 'No Futures'],
      },
      {
        title: 'Multi-Exchange Arbitrage Engine',
        desc: 'Detect and capture order book spread discrepancies between Binance, Bybit, OKX, and KuCoin using our low-latency gateway — executing simultaneous hedged positions within millisecond windows.',
        tags: ['Arbitrage', 'Multi-Exchange'],
      },
      {
        title: 'Global Institutional API Suite',
        desc: 'Enterprise API suite for institutional asset managers, hedge funds, and quantitative research firms seeking automated execution infrastructure across crypto, equities, and Forex markets at scale.',
        tags: ['Institutional', 'Enterprise API'],
      },
    ],
  },
  {
    phase: 'Phase 6',
    period: '2028 & Beyond',
    label: 'VISION',
    labelColor: 'bg-accent-500/10 text-accent-400 border-accent-500/20',
    borderColor: 'border-accent-500/20',
    bgColor: 'bg-accent-500/3',
    dotColor: 'bg-accent-400',
    items: [
      {
        title: '100% Shariah-Certified Platform — Full AAOIFI Compliance Certification',
        desc: 'Our ultimate long-term mission: achieving official Shariah certification from a recognized Islamic finance authority (AAOIFI or OIC Fiqh Academy). Every product, feature, and partner on the platform will meet full Shariah compliance standards — making Solid Strategy the world\'s first fully halal institutional algo trading platform.',
        tags: ['Shariah Certification', 'AAOIFI', 'Halal', 'Ultimate Goal'],
      },
      {
        title: 'Decentralized Strategy Marketplace (On-Chain)',
        desc: 'Blockchain-based marketplace with zero-knowledge proof of strategy authorship — creators earn royalties automatically via smart contracts without revealing identity. Strategy performance records immutably stored on-chain.',
        tags: ['Blockchain', 'zk-Proof', 'Decentralized'],
      },
      {
        title: 'Social Trading & Copy Trading Network',
        desc: 'Follow top-performing strategy creators, auto-copy their live trades proportionally, and participate in community-governed strategy fund pools — all non-custodial, all transparent.',
        tags: ['Copy Trading', 'Social', 'Community'],
      },
    ],
  },
];

const COMPLETED = [
  { title: 'AES-256-GCM Hardware Vault Enclave (HSM Key Storage)', desc: 'Bank-grade HSM key storage with zero-withdrawal permission enforcement across all connected exchange API keys.' },
  { title: '5-Year Historical Tick Backtest Engine', desc: 'Simulating order execution against historical exchange order book depth with dynamic slippage, maker/taker fee models, and Monte Carlo variation analysis.' },
  { title: 'Master Emergency Kill-Switch', desc: 'One-click dashboard trigger that instantly cancels all open exchange orders across all connected bots in sub-second time.' },
  { title: 'Multi-Exchange WebSocket Execution Bridge', desc: 'Sub-15ms order payload dispatch across Binance, Bybit, OKX, KuCoin, Kraken, and Coinbase via co-located AWS data centers.' },
  { title: 'Adaptive Rate Limit Token Bucket System', desc: 'Prevents HTTP 429 penalties across exchange REST and WebSocket endpoints using intelligent token bucket algorithms with automatic backoff policies.' },
  { title: 'Zero-Withdrawal API Permission Enforcement', desc: 'Automatic rejection and unlinking of any exchange API key carrying withdrawal, transfer, or sub-account management permissions.' },
];

export default function RoadmapPage() {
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
              <span className="text-foreground-100 font-semibold">Product Roadmap</span>
            </div>
            <Link to="/resources/status" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              System Status <i className="ri-arrow-right-line" />
            </Link>
          </div>
        </div>

        {/* Hero */}
        <section className="relative border-b border-background-200/40 py-16 px-6 md:px-12 lg:px-16 overflow-hidden">
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-primary-500/5 blur-3xl" />
            <div className="absolute bottom-0 left-1/3 w-72 h-72 rounded-full bg-accent-500/4 blur-3xl" />
          </div>
          <div className="max-w-[1440px] mx-auto relative">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold mb-4 bg-primary-500/10 text-primary-400 border border-primary-500/20">
              <i className="ri-map-pin-time-line text-xs" />
              Public Engineering Roadmap — Updated August 2026
            </span>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground-50 font-heading leading-tight mb-4">
              Product Roadmap{' '}
              <span className="gradient-text-primary">2026 → 2028</span>
            </h1>
            <p className="text-base text-foreground-400 leading-relaxed max-w-2xl mb-6">
              From AI Strategy Builder and Strategy Marketplace — to our proprietary LLM, global stock markets, Halal Forex, and ultimately achieving 100% Shariah certification. This is where Solid Strategy is headed.
            </p>

            {/* Phase Summary Pills */}
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'AI Strategy Builder & Marketplace', color: 'bg-primary-500/10 text-primary-400 border-primary-500/20', icon: 'ri-brain-line' },
                { label: 'Voice AI & Own LLM Launch', color: 'bg-secondary-500/10 text-secondary-400 border-secondary-500/20', icon: 'ri-mic-line' },
                { label: 'Global Stocks & Halal Forex', color: 'bg-accent-500/10 text-accent-400 border-accent-500/20', icon: 'ri-global-line' },
                { label: '100% Shariah Certified', color: 'bg-accent-500/10 text-accent-400 border-accent-500/20', icon: 'ri-scales-3-line' },
              ].map((pill) => (
                <span key={pill.label} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${pill.color}`}>
                  <i className={`${pill.icon} text-xs`} />
                  {pill.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Phase Timeline */}
        <section className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-14 space-y-10">
          {PHASES.map((phase, pIdx) => (
            <div key={pIdx} className="relative">
              {/* Phase Header */}
              <div className="flex flex-wrap items-center gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${phase.dotColor} shadow-sm`} />
                  <span className="text-lg font-bold text-foreground-50 font-heading">{phase.phase}</span>
                  <span className="text-foreground-400 font-mono text-sm">— {phase.period}</span>
                </div>
                <span className={`text-[10px] font-mono font-bold px-3 py-1 rounded-full border ${phase.labelColor}`}>
                  {phase.label}
                </span>
              </div>

              {/* Phase Items */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {phase.items.map((item, iIdx) => (
                  <div
                    key={iIdx}
                    className={`p-5 rounded-2xl border ${phase.borderColor} ${phase.bgColor} space-y-2.5 hover:border-primary-500/30 transition-all duration-200`}
                  >
                    <h3 className="text-sm font-bold text-foreground-50 font-heading leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-foreground-400 leading-relaxed">
                      {item.desc}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.tags.map((tag) => (
                        <span key={tag} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/50 text-foreground-400 border border-background-200/30">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Connector Line */}
              {pIdx < PHASES.length - 1 && (
                <div className="mt-6 flex items-center gap-3 text-foreground-600 text-xs">
                  <div className="flex-1 h-px bg-background-200/40" />
                  <i className="ri-arrow-down-line" />
                  <div className="flex-1 h-px bg-background-200/40" />
                </div>
              )}
            </div>
          ))}
        </section>

        {/* Completed Milestones */}
        <section className="border-t border-background-200/40 bg-background-100/30 py-14 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <div className="flex items-center gap-2 mb-8">
              <i className="ri-checkbox-circle-fill text-accent-400 text-xl" />
              <h2 className="text-xl font-bold text-foreground-50 font-heading">Completed Milestones</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {COMPLETED.map((item) => (
                <div key={item.title} className="p-5 rounded-2xl border border-accent-500/20 bg-accent-500/5 space-y-2 hover:border-accent-500/30 transition-all">
                  <div className="flex items-start gap-2">
                    <i className="ri-check-double-fill text-accent-400 text-sm shrink-0 mt-0.5" />
                    <h3 className="text-sm font-bold text-foreground-100 font-heading leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs text-foreground-400 leading-relaxed pl-5">
                    {item.desc}
                  </p>
                  <div className="pl-5">
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-accent-500/15 text-accent-400 border border-accent-500/20">
                      COMPLETED
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature Request CTA */}
        <section className="border-t border-background-200/40 py-12 px-6 md:px-12 lg:px-16">
          <div className="max-w-[1440px] mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-7 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-3">
                <i className="ri-lightbulb-line text-secondary-400 text-2xl" />
                <h3 className="text-base font-bold text-foreground-50 font-heading">Submit a Feature Request</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">
                  Have an idea for a new indicator node, exchange integration, Shariah compliance feature, or AI capability? Submit your proposal on our Community Forum or vote on existing requests.
                </p>
                <Link to="/resources/community" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors">
                  <i className="ri-community-line" />
                  Go to Community Forum <i className="ri-arrow-right-line" />
                </Link>
              </div>
              <div className="p-7 rounded-2xl border border-primary-500/20 bg-primary-500/5 space-y-3">
                <i className="ri-mail-star-line text-primary-400 text-2xl" />
                <h3 className="text-base font-bold text-foreground-50 font-heading">Roadmap Updates in Your Inbox</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">
                  Subscribe to our Research Newsletter to get notified when new phases launch, features ship, or major milestones are reached.
                </p>
                <Link to="/resources/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors">
                  <i className="ri-article-line" />
                  Subscribe via Trading Blog <i className="ri-arrow-right-line" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
