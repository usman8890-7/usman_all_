import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Upcoming Live Streams & Workshops' },
  { id: 'sec-2', title: '2. Recorded Masterclasses Archive' },
  { id: 'sec-3', title: '3. Shariah Finance Webinar Series' },
  { id: 'sec-4', title: '4. AI & LLM Research Lectures' },
  { id: 'sec-5', title: '5. Guest Speaker Program' },
  { id: 'sec-6', title: '6. Webinar Registration & Archive Access' },
];

const UPCOMING_WEBINARS = [
  {
    id: 1,
    title: 'Mastering AI Strategy Prompts: Converting Pine Script to Natural Language Nodes',
    speaker: 'Chief Quantitative Officer, Solid Strategy',
    date: 'August 15, 2026 — 18:00 UTC',
    duration: '90 minutes',
    seats: '500 seats',
    desc: 'Learn how to construct precise natural language prompts that compile into multi-indicator trading strategies with ATR trailing stops, RSI filters, and dynamic position sizing. Live demo included.',
    tags: ['AI Prompts', 'Pine Script', 'Strategy Builder', 'Live Demo'],
  },
  {
    id: 2,
    title: 'Strategy Marketplace Launch: Listing, Pricing & Licensing Your Algo Strategies',
    speaker: 'Head of Marketplace, Solid Strategy',
    date: 'August 22, 2026 — 16:00 UTC',
    duration: '60 minutes',
    seats: '1,000 seats',
    desc: 'A detailed onboarding walkthrough for strategy creators planning to sell on the Solid Strategy Marketplace — covering performance auditing, pricing models, license types, creator payouts, and IP protection mechanisms.',
    tags: ['Marketplace', 'Creator Onboarding', 'Strategy Licensing'],
  },
  {
    id: 3,
    title: 'Halal Algorithmic Trading: Shariah Principles Applied to Automated Crypto & Equity Strategies',
    speaker: 'Shariah Advisory Panel, Solid Strategy',
    date: 'September 5, 2026 — 14:00 UTC',
    duration: '120 minutes',
    seats: '2,000 seats',
    desc: "A scholarly and technical panel discussing riba-free trading mechanics, avoidance of gharar and maysir in algorithmic systems, permissible financial instruments, and Solid Strategy's roadmap toward 100% Shariah certification.",
    tags: ['Shariah', 'Halal Trading', 'Islamic Finance', 'Panel'],
  },
  {
    id: 4,
    title: 'Backtesting Excellence: Monte Carlo Simulations, Walk-Forward Testing & Out-of-Sample Validation',
    speaker: 'Lead Quantitative Researcher, Solid Strategy',
    date: 'September 18, 2026 — 17:00 UTC',
    duration: '90 minutes',
    seats: '750 seats',
    desc: 'A technical deep-dive into advanced backtesting methodologies — running Monte Carlo simulations with 1,000-iteration order variations, implementing walk-forward optimization windows, and using out-of-sample data to validate strategy robustness.',
    tags: ['Backtesting', 'Monte Carlo', 'Walk-Forward', 'Statistics'],
  },
];

const RECORDED_WEBINARS = [
  {
    id: 5,
    title: 'Zero-Withdrawal Hardware Vault Security: Anatomy of Non-Custodial Trading Architecture',
    speaker: 'Head of Security & Vault Operations',
    date: 'July 20, 2026',
    duration: '75 minutes',
    views: '3,240 views',
    desc: 'Deep dive into Hardware Security Module key vaults, AES-256-GCM envelope encryption, automated permission audits, and the technical architecture guaranteeing zero asset custody at Solid Strategy.',
    tags: ['Security', 'HSM', 'Non-Custodial', 'Cryptography'],
  },
  {
    id: 6,
    title: 'Backtesting Physics: Modeling Slippage, Fee Tiers & Monte Carlo Variations',
    speaker: 'Lead Quantitative Researcher',
    date: 'July 5, 2026',
    duration: '80 minutes',
    views: '2,890 views',
    desc: 'How to avoid overfitting historical price data, model realistic exchange fee tiers and order book slippage, and execute 1,000-run Monte Carlo order variations to evaluate drawdown risks before deploying live.',
    tags: ['Backtesting', 'Slippage', 'Monte Carlo', 'Quant Research'],
  },
  {
    id: 7,
    title: 'Exchange API Rate Limits & Circuit Breakers: Keeping Bots Running at Full Capacity',
    speaker: 'DevOps Lead, Solid Strategy',
    date: 'June 18, 2026',
    duration: '55 minutes',
    views: '1,740 views',
    desc: 'How our adaptive token bucket system prevents HTTP 429 rate limit penalties across Binance, Bybit, and OKX — including circuit breaker configurations, WebSocket multiplexing, and intelligent retry backoff policies.',
    tags: ['DevOps', 'Rate Limits', 'API', 'Circuit Breaker'],
  },
  {
    id: 8,
    title: 'Understanding Shariah Finance for Algorithmic Traders: Riba, Gharar & Modern Markets',
    speaker: 'Shariah Advisory Team',
    date: 'June 2, 2026',
    duration: '100 minutes',
    views: '5,120 views',
    desc: 'An introductory lecture covering Islamic finance fundamentals — prohibition of riba (interest), gharar (excessive uncertainty), and maysir (gambling) — and practical guidance on how algorithmic traders can apply these principles in modern financial markets.',
    tags: ['Shariah', 'Islamic Finance', 'Riba', 'Halal'],
  },
  {
    id: 9,
    title: 'Building Multi-Exchange Arbitrage Strategies: Order Book Spread Detection & Execution',
    speaker: 'Chief Quantitative Officer',
    date: 'May 15, 2026',
    duration: '85 minutes',
    views: '2,310 views',
    desc: 'Technical walkthrough of detecting and capturing spread discrepancies across Binance, Bybit, and OKX order books — including co-location latency strategies, simultaneous order dispatch, and risk management for arbitrage positions.',
    tags: ['Arbitrage', 'Multi-Exchange', 'Order Book', 'Advanced'],
  },
  {
    id: 10,
    title: 'AI Strategy Builder: From Prompt to Profitable Bot in Under 10 Minutes',
    speaker: 'Head of AI Research',
    date: 'May 1, 2026',
    duration: '45 minutes',
    views: '8,650 views',
    desc: 'A beginner-friendly live demonstration showing how a trader with zero coding knowledge can construct, backtest, and deploy a profitable multi-indicator strategy using only natural language prompts in the Solid Strategy AI Builder.',
    tags: ['AI Builder', 'Beginner', 'Live Demo', 'No-Code'],
  },
];

export default function WebinarsPage() {
  return (
    <LegalLayout
      title="Webinars & Masterclasses"
      subtitle="Watch live workshops and recorded video masterclasses hosted by quantitative engineers, security researchers, Shariah finance advisors, and strategy marketplace experts."
      lastUpdated="August 7, 2026"
      readTime="8 min"
      icon="ri-vidicon-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Upcoming Live Streams & Workshops" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-6">
          Register now to attend our upcoming live sessions. All webinars are hosted on our platform and broadcast live via stream. Recordings are made available within 48 hours for all registered attendees.
        </p>
        <div className="space-y-5 my-4">
          {UPCOMING_WEBINARS.map((w) => (
            <div key={w.id} className="p-6 rounded-2xl border border-primary-500/30 bg-primary-500/5 space-y-4 shadow-lg hover:border-primary-500/50 transition-all">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <span className="px-2.5 py-0.5 rounded-md bg-primary-500/20 text-primary-400 font-bold uppercase tracking-wider text-[10px] border border-primary-500/30 inline-flex items-center gap-1">
                  <i className="ri-live-line text-xs animate-pulse" />
                  Upcoming Live Stream
                </span>
                <div className="flex items-center gap-3 text-xs text-foreground-400 font-mono">
                  <span className="flex items-center gap-1"><i className="ri-time-line" />{w.duration}</span>
                  <span className="flex items-center gap-1"><i className="ri-group-line" />{w.seats}</span>
                </div>
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground-50 font-heading leading-snug mb-2">{w.title}</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">{w.desc}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {w.tags.map((t) => (
                  <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/50 text-foreground-400 border border-background-200/30">
                    #{t}
                  </span>
                ))}
              </div>
              <div className="pt-3 border-t border-primary-500/15 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-foreground-400">
                  <span className="font-semibold text-primary-400">Speaker: </span>
                  <strong className="text-foreground-200">{w.speaker}</strong>
                  <span className="mx-2 text-foreground-600">·</span>
                  <span className="font-mono">{w.date}</span>
                </div>
                <button className="px-4 py-2 rounded-xl bg-primary-500 text-white font-semibold text-xs hover:bg-primary-600 transition-all hover:scale-[1.02] cursor-pointer inline-flex items-center gap-1.5 shadow-md">
                  <i className="ri-calendar-check-line" />
                  Register Free
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Recorded Masterclasses Archive" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-6">
          Access our full library of recorded masterclasses covering security architecture, quantitative research, AI strategy compilation, Shariah finance, and exchange infrastructure.
        </p>
        <div className="space-y-4 my-4">
          {RECORDED_WEBINARS.map((w) => (
            <div key={w.id} className="p-5 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-3 shadow-md hover:border-primary-500/20 transition-all">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-md bg-background-200/60 text-foreground-300 font-medium text-[10px] border border-background-200/50 inline-flex items-center gap-1">
                  <i className="ri-video-line" />
                  Recorded Masterclass
                </span>
                <div className="flex items-center gap-3 text-foreground-500 font-mono">
                  <span className="flex items-center gap-1"><i className="ri-time-line" />{w.duration}</span>
                  <span className="flex items-center gap-1"><i className="ri-eye-line" />{w.views}</span>
                </div>
              </div>
              <h3 className="text-sm font-bold text-foreground-100 font-heading leading-snug">{w.title}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{w.desc}</p>
              <div className="flex flex-wrap gap-1.5">
                {w.tags.map((t) => (
                  <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/40 text-foreground-400">
                    #{t}
                  </span>
                ))}
              </div>
              <div className="pt-2 border-t border-background-200/30 flex items-center justify-between gap-3 text-xs text-foreground-500">
                <span><span className="text-foreground-300">{w.speaker}</span> · {w.date}</span>
                <button className="text-primary-400 hover:text-primary-300 font-semibold flex items-center gap-1 hover:translate-x-0.5 transition-all">
                  Watch Recording <i className="ri-play-circle-line" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Shariah Finance Webinar Series" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our dedicated Shariah Finance series covers Islamic finance principles as they apply to algorithmic trading, Shariah stock screening, halal Forex mechanics, and Solid Strategy's long-term certification roadmap. These sessions are hosted with our Shariah advisory panel and guest Islamic finance scholars.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { title: 'Riba-Free Algo Trading Fundamentals', desc: 'How to design automated strategies that avoid interest-based instruments, overnight swaps, and leveraged derivatives prohibited under Shariah.', status: 'Recorded' },
            { title: 'AAOIFI Standard Stock Screening Automation', desc: 'Technical walkthrough of automating AAOIFI financial ratio filters for debt levels, non-halal revenue, and forbidden sector exclusion in equity portfolios.', status: 'Recorded' },
            { title: 'Halal Forex: Rolling Spot Contracts Explained', desc: 'Scholarly and technical analysis of spot Forex mechanics (T+2 settlement) and why rolling spot contracts without interest may be permissible under certain scholarly opinions.', status: 'Upcoming' },
            { title: 'Path to 100% Shariah Certification — Platform Roadmap', desc: "An open conversation with the Solid Strategy team about the concrete steps being taken toward achieving AAOIFI-level certification by 2028.", status: 'Upcoming' },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-xl border border-secondary-500/20 bg-secondary-500/5 space-y-2 hover:border-secondary-500/30 transition-all">
              <div className="flex items-center justify-between">
                <i className="ri-scales-3-line text-secondary-400 text-lg" />
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                  item.status === 'Recorded'
                    ? 'bg-background-200/60 text-foreground-300 border-background-200'
                    : 'bg-primary-500/15 text-primary-400 border-primary-500/30'
                }`}>
                  {item.status.toUpperCase()}
                </span>
              </div>
              <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.title}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 p-4 rounded-xl bg-secondary-500/5 border border-secondary-500/20 text-xs text-secondary-300 leading-relaxed">
          <i className="ri-information-line mr-1.5" />
          <strong className="text-secondary-400">Note:</strong> Shariah webinar content represents educational information only. Solid Strategy is not currently a Shariah-certified platform. Users are advised to consult their own qualified Islamic finance scholars for personal rulings on specific trading activities.
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="AI & LLM Research Lectures" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          In-depth technical lectures from our AI Research team covering NLP compiler architecture, why generic LLMs fail for quantitative trading, the design principles of our upcoming proprietary trading LLM, and voice-based strategy creation mechanics.
        </p>
        <div className="space-y-3 my-4">
          {[
            { title: 'Why ChatGPT Fails for Trading: Hallucination Patterns in Quantitative AI', desc: 'Documented examples of how generic LLMs hallucinate indicator parameters, produce invalid execution schemas, and misunderstand exchange API semantics — and why a domain-specific trading LLM is necessary.' },
            { title: 'Designing a Quantitative Trading LLM: Training Data, Schema Grammar & Inference Optimization', desc: 'Inside our research on building a purpose-trained LLM on quantitative finance corpora, Pine Script syntax datasets, exchange API documentation, and Shariah finance literature.' },
            { title: 'Voice AI Architecture: Real-Time Strategy Canvas from Speech Input', desc: 'Technical overview of our Voice AI Builder pipeline — ASR transcription, intent extraction, node graph generation, and real-time canvas rendering as the user speaks.' },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <div className="flex items-start gap-2">
                <i className="ri-brain-line text-primary-400 text-sm shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.title}</h3>
                  <p className="text-xs text-foreground-400 leading-relaxed mt-1">{item.desc}</p>
                </div>
              </div>
              <span className="ml-6 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-background-200/60 text-foreground-300 border border-background-200 inline-block">UPCOMING 2027</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Guest Speaker Program" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy welcomes guest speakers including independent quantitative researchers, Islamic finance scholars, exchange API engineers, and experienced algo traders to co-host educational webinars with our platform audience.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { title: 'Quantitative Researchers & Strategists', desc: 'Share your backtesting methodologies, indicator development research, or risk management frameworks with our community.' },
            { title: 'Islamic Finance Scholars & Advisors', desc: 'Educate our community on Shariah-compliant trading, halal investment principles, and permissibility rulings for modern financial instruments.' },
            { title: 'Exchange API & Infrastructure Engineers', desc: 'Present technical deep-dives on exchange API architecture, WebSocket protocol optimization, or order routing infrastructure.' },
            { title: 'Algo Trading Practitioners', desc: 'Share real-world experiences building, testing, and deploying automated trading systems — including lessons learned from live deployments.' },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <i className="ri-user-star-line text-primary-400 text-lg" />
              <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.title}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Webinar Registration & Archive Access" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Registered Solid Strategy users get free access to upcoming live streams and the full recorded masterclass archive. Speaker applications and corporate workshop inquiries can be directed to our education team:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
            <p className="font-bold text-foreground-100 text-sm">Webinar Registration & Archive</p>
            <p className="text-xs text-foreground-400">Free for all registered Solid Strategy users — log in to access live streams and the full masterclass archive.</p>
            <a href="/auth/register" className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
              Create Free Account <i className="ri-arrow-right-line" />
            </a>
          </div>
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
            <p className="font-bold text-foreground-100 text-sm">Speaker & Workshop Applications</p>
            <p className="text-xs text-foreground-400">Interested in co-hosting a webinar or workshop with Solid Strategy?</p>
            <a href="mailto:webinars@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-mono text-xs block hover:underline transition-colors">
              webinars@solid-strategy.com
            </a>
          </div>
        </div>
      </section>
    </LegalLayout>
  );
}
