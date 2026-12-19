import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH, Li } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Our Mission & Core Values' },
  { id: 'sec-2', title: '2. Company Story & Journey' },
  { id: 'sec-3', title: '3. Non-Custodial Architecture' },
  { id: 'sec-4', title: '4. AI Strategy Builder & LLM Vision' },
  { id: 'sec-5', title: '5. Strategy Marketplace' },
  { id: 'sec-6', title: '6. Global Markets Expansion' },
  { id: 'sec-7', title: '7. Shariah Compliance — Our Ultimate Goal' },
  { id: 'sec-8', title: '8. Bank-Grade Security Infrastructure' },
  { id: 'sec-9', title: '9. Multi-Exchange Infrastructure' },
  { id: 'sec-10', title: '10. Platform Milestones' },
  { id: 'sec-11', title: '11. Corporate Information & Contact' },
];

export default function AboutUsPage() {
  return (
    <LegalLayout
      title="About Solid Strategy"
      subtitle="Discover the mission, engineering architecture, Shariah compliance vision, AI strategy automation roadmap, and global trading ambitions behind Solid Strategy Technologies"
      lastUpdated="August 7, 2026"
      readTime="12 min"
      icon="ri-building-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-primary-500/20 bg-primary-500/5 text-xs text-primary-300 leading-relaxed font-semibold flex items-start gap-3">
        <i className="ri-shield-check-line text-primary-400 text-base shrink-0 mt-0.5" />
        <span>
          Platform Overview — Solid Strategy is a pure software automation platform. We do not solicit deposits, manage customer funds, or operate as a brokerage, exchange, or investment advisor under any circumstances. Your assets remain 100% inside your own exchange accounts at all times.
        </span>
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Our Mission & Core Values" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy Technologies was founded with a singular purpose: to democratize institutional-grade algorithmic trading for every trader on the planet — regardless of technical background, capital size, or geographic location — while building toward the world's first 100% Shariah-compliant automated trading platform.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-6">
          We believe that sophisticated quantitative trading tools should not be the exclusive domain of hedge funds and proprietary trading firms with million-dollar engineering budgets. Our platform gives individual traders, retail investors, and independent strategy creators access to the same institutional-grade infrastructure — at accessible subscription pricing.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
          {[
            { icon: 'ri-shield-keyhole-line', title: 'Non-Custodial, Always', desc: 'We will never hold, touch, or intermediate your funds. Zero custody. Zero withdrawal authority. Your assets stay inside your exchange accounts — always.', color: 'text-primary-400' },
            { icon: 'ri-scales-3-line', title: 'Shariah-First Design', desc: 'Every product decision is evaluated against our long-term goal of achieving full Shariah certification. We are building halal from the ground up.', color: 'text-secondary-400' },
            { icon: 'ri-brain-line', title: 'AI-Powered Democratization', desc: 'No coding knowledge required. Natural language strategy creation, voice input, and AI compilation remove every technical barrier to algo trading.', color: 'text-accent-400' },
            { icon: 'ri-global-line', title: 'Global Markets, One Platform', desc: 'From crypto to global equities to halal Forex — our vision is one unified platform for every compliant market on earth.', color: 'text-foreground-300' },
          ].map((v) => (
            <div key={v.title} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <i className={`${v.icon} ${v.color} text-xl`} />
              <h3 className="text-sm font-bold text-foreground-50 font-heading">{v.title}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Company Story & Journey" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy began as a conviction that the most important problem in retail algorithmic trading was not the availability of data or computing power — it was the <strong className="text-foreground-200">accessibility barrier</strong>. Building a functional trading bot required expertise in Python, exchange APIs, WebSocket protocols, backtesting physics, and risk management simultaneously — a combination that eliminates most of the world's traders before they begin.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our founders set out to build a platform where a trader could describe their strategy in plain language and have it running on live markets within minutes — securely, non-custodially, and with institutional-quality execution infrastructure underneath.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Today, Solid Strategy is a rapidly growing quantitative trading platform with an active development team distributed globally, institutional-grade VPS infrastructure, a professional business domain (<strong className="text-foreground-200">solid-strategy.com</strong>), and a clear multi-year product roadmap stretching from today's AI Strategy Builder through a proprietary LLM launch, global stock market integration, and ultimately full Shariah certification.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          We are at the beginning of something significant — and we invite every trader, researcher, and strategy creator to be part of this journey.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Non-Custodial Core Architecture" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The absolute, non-negotiable cornerstone of Solid Strategy is <strong className="text-foreground-200 font-semibold">zero asset custody</strong>. This is not a policy decision — it is an architectural guarantee enforced at every layer of our infrastructure.
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Zero Asset Custody:</strong> Solid Strategy does not maintain hot wallets, cold storage vaults, deposit address ledgers, or asset clearing accounts. Your crypto, stocks, and Forex assets remain entirely inside your exchange or broker account.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Automatic Withdrawal Rejection:</strong> Our API gateway continuously scans connected key permission scopes and automatically unlinks any API key that carries withdrawal, transfer, or sub-account management rights — before it is ever used.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Direct Order Dispatch:</strong> Trading signals are routed directly to exchange matching engines via cryptographically signed REST and WebSocket API calls without any intermediary clearing, settlement, or asset handling layer.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Read-Only Market Data:</strong> Market data subscriptions (price feeds, order books, candlestick data) use separate read-only WebSocket connections that are isolated from the order execution pathway.</Li>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="AI Strategy Builder & LLM Vision" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our flagship AI Strategy Builder (launching Q3 2026) allows traders to describe any trading strategy in plain natural language — and have it automatically compiled into visual execution node graphs, JSON schemas, and backtestable strategy configurations within seconds.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          But we are building far beyond that. By Q1 2027, we plan to launch our own proprietary <strong className="text-foreground-200 font-semibold">domain-specific Large Language Model (LLM)</strong> — trained exclusively on quantitative finance corpora, exchange API documentation, Pine Script syntax, Python algo architecture, Shariah finance literature, and our own strategy schema format. Generic AI models like ChatGPT hallucinate trading parameters, misunderstand execution semantics, and cannot produce structured quant schemas reliably. Our LLM will have zero tolerance for these errors.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Alongside the LLM, we will launch a <strong className="text-foreground-200 font-semibold">Voice Strategy Builder</strong> — allowing traders to speak their strategy while the AI simultaneously draws nodes on a live canvas, and a <strong className="text-foreground-200 font-semibold">full Pine Script / Python code generator</strong> that produces production-ready algo bot code complete with backtesting scripts, live execution loops, and broker API connector modules.
        </p>
        <div className="p-4 rounded-xl bg-background-200/20 border border-background-200/40 text-xs text-foreground-400 leading-relaxed">
          <i className="ri-information-line mr-1.5 text-primary-400" />
          All strategy prompts, compiled schemas, and trading logic are encrypted in isolated vault microservices. They are never used to train public models, never shared with third parties, and never accessible beyond your private account — your alpha is always protected.
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Strategy Marketplace" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The <strong className="text-foreground-200 font-semibold">Solid Strategy Marketplace</strong> (launching Q3 2026) will be the world's first institutional-grade, non-custodial strategy marketplace — a platform where quantitative creators can list, license, and monetize their compiled trading strategies to a global audience of algo traders.
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">For Creators:</strong> List your strategies with verified live performance metrics, set your own pricing (one-time or subscription), and earn recurring revenue from your trading edge — without exposing your source code or prompts.</Li>
          <Li><strong className="text-foreground-200 font-semibold">For Buyers:</strong> Evaluate strategies using audited performance data — Sharpe ratio, CAGR, max drawdown, monthly returns — before purchasing. Deploy licensed strategies directly into your own bots with one click.</Li>
          <Li><strong className="text-foreground-200 font-semibold">IP Protection:</strong> Strategy licensing delivers a compiled executable copy without exposing underlying logic, prompts, or schema — your intellectual property remains permanently protected.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Transparency:</strong> All marketplace performance statistics are sourced from verified live execution data — never self-reported or simulated-only metrics.</Li>
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Global Markets Expansion" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our current crypto focus is the foundation — but it is not the destination. Solid Strategy's 2027 roadmap includes comprehensive expansion into global financial markets:
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Global Stocks (Q2 2027):</strong> Connect to equity markets across NYSE, NASDAQ, LSE, Tadawul (Saudi Arabia), PSX (Pakistan), NSE (India), DFM (UAE), TSX (Canada), and 30+ additional exchanges. Build and deploy automated stock trading bots for any global market — all from one platform.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Universal Broker Connector:</strong> A standardized adapter layer supporting IBKR, Alpaca, TD Ameritrade/Schwab, Saxo Bank, and other regulated global brokers — enabling fully automated stock algo trading through Solid Strategy without exchange limitations.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Halal Forex (Q3–Q4 2027):</strong> Rolling spot Forex contracts without futures elements or overnight interest charges — partnering with Shariah-certified Forex brokers for currency pair automation that complies with Islamic finance principles.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Halal Stocks Without Futures (Q3–Q4 2027):</strong> Pure equity automation using long-only strategies within spot market mechanics — avoiding futures contracts, options, and leveraged derivatives prohibited under Shariah principles.</Li>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Shariah Compliance — Our Ultimate Goal" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Achieving <strong className="text-foreground-200 font-semibold">100% Shariah certification</strong> is the defining long-term mission of Solid Strategy. We believe that the global Muslim population — over 1.8 billion people — deserves access to fully halal, institutionally capable automated trading infrastructure. This is not a marketing claim. It is an architectural commitment we are building toward with every product decision.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our approach focuses on three areas:
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Eliminating Riba (Interest):</strong> Zero overnight swap charges in our platform layer. Partnering with Islamic broker accounts that offer swap-free options. Designing Forex services around T+2 rolling spot contracts rather than futures.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Eliminating Gharar (Excessive Uncertainty):</strong> Encouraging strategies based on fundamental analysis and technical price action rather than pure speculation. Providing complete backtest transparency before live deployment.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Permissible Instruments Only:</strong> Our upcoming Shariah Stock Screening Engine will automatically filter equities using AAOIFI and DJIM standards — excluding forbidden sectors and companies failing financial ratio tests.</Li>
        </div>
        <div className="p-4 rounded-xl bg-secondary-500/5 border border-secondary-500/20 text-xs text-secondary-300 leading-relaxed">
          <i className="ri-information-line mr-1.5 text-secondary-400" />
          <strong className="text-secondary-400">Important Disclaimer:</strong> Solid Strategy is not currently a Shariah-certified platform and does not hold any Islamic finance authority certification. Shariah certification is our long-term goal (2028+). Until formal certification is obtained, Muslim users are strongly advised to consult their own qualified Islamic finance scholars and advisors regarding specific trading activities, instruments, and strategies before proceeding.
        </div>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Bank-Grade Security Infrastructure" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Security is not a feature at Solid Strategy — it is the foundational layer upon which everything else is built. Every exchange API credential connected to Solid Strategy is protected by a multi-layer security architecture:
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Hardware Security Modules (HSMs):</strong> API keys are stored in isolated HSM infrastructure with AES-256-GCM envelope encryption at rest, per-user PBKDF2 key derivation, and ephemeral enclave memory decryption during signing cycles.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Zero-Withdrawal Enforcement:</strong> Multi-layer permission validation at API gateway and HSM signing levels ensures withdrawal-capable keys are structurally incapable of executing fund movements.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Sub-15ms Signing Cycles:</strong> Decryption, signing, and re-encryption of order payloads occur entirely in ephemeral enclave RAM within 15 milliseconds — ensuring keys never persist in plaintext beyond the minimum necessary window.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Cloudflare WAF & DDoS Protection:</strong> All inbound connections pass through Cloudflare's global enterprise WAF and DDoS mitigation layer before reaching our infrastructure.</Li>
          <Li><strong className="text-foreground-200 font-semibold">End-to-End TLS 1.3:</strong> All communication between the user's browser, our API gateway, and exchange endpoints is encrypted with TLS 1.3 with perfect forward secrecy enabled.</Li>
        </div>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Multi-Exchange Infrastructure" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy provides institutional-grade low-latency execution bridges connecting to major global cryptocurrency exchanges, with global stock and Forex broker integrations coming in 2027:
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4">
          {[
            { name: 'Binance', type: 'Spot & Futures (USDT-M / COIN-M)', status: 'Live' },
            { name: 'Bybit', type: 'Unified Trading Account V5', status: 'Live' },
            { name: 'OKX', type: 'Spot, Perp Swap & Options V5', status: 'Live' },
            { name: 'KuCoin', type: 'Spot & Futures — Level 3', status: 'Live' },
            { name: 'Kraken', type: 'Futures & Spot WebSocket Pro', status: 'Live' },
            { name: 'Coinbase Advanced', type: 'REST Cloud & WebSocket API', status: 'Live' },
            { name: 'Interactive Brokers', type: 'Global Equities & Forex', status: '2027' },
            { name: 'Alpaca Markets', type: 'US Equities & Crypto', status: '2027' },
            { name: 'Saxo Bank', type: 'Global Multi-Asset', status: '2027' },
          ].map((ex) => (
            <div key={ex.name} className="p-3 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <h3 className="text-xs font-bold text-foreground-100 font-heading">{ex.name}</h3>
                <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${ex.status === 'Live' ? 'bg-accent-500/10 text-accent-400 border border-accent-500/20' : 'bg-background-200/60 text-foreground-400 border border-background-200'}`}>
                  {ex.status}
                </span>
              </div>
              <p className="text-[10px] text-foreground-500">{ex.type}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="Platform Milestones" />
        <div className="space-y-3 my-4">
          {[
            { year: '2025', milestone: 'Platform Founded', desc: 'Solid Strategy Technologies established with a core team of quantitative developers, security engineers, and AI researchers.' },
            { year: '2026 Q1', milestone: 'Core Infrastructure Launched', desc: 'AES-256-GCM HSM vault, zero-withdrawal enforcement, 5-year tick backtest engine, and WebSocket execution bridge go live across Binance, Bybit, OKX, KuCoin, Kraken, and Coinbase.' },
            { year: '2026 Q2', milestone: 'Platform & Domain Launch', desc: 'solid-strategy.com launched with full web application, legal infrastructure, email suite (10+ alias addresses), and VPS hosting.' },
            { year: '2026 Q3', milestone: 'AI Strategy Builder (PRO) & Marketplace Beta', desc: 'Natural language compiler engine and public strategy marketplace go live — creators can list and monetize strategies, buyers can evaluate audited performance.' },
            { year: '2026 Q4', milestone: 'Voice AI & Performance Leaderboard', desc: 'Voice-driven strategy creation, chart annotation AI, and Pine Script v5 direct importer launch alongside the strategy performance leaderboard.' },
            { year: '2027 Q1', milestone: 'Own LLM Launch & Python Bot Generator', desc: 'Proprietary domain-specific trading LLM goes live — plus full Pine Script → Python algo bot code generation with folder-structured output.' },
            { year: '2027', milestone: 'Global Stocks, Halal Forex & Broker Connectors', desc: 'Connection to 30+ global stock exchanges, universal broker adapter, Shariah stock screening engine, and halal Forex automation service.' },
            { year: '2028+', milestone: '100% Shariah Certification', desc: "Pursuit of official AAOIFI-level Shariah certification — the world's first fully halal institutional algorithmic trading platform." },
          ].map((m) => (
            <div key={m.milestone} className="flex gap-4 p-4 rounded-xl border border-background-200/40 bg-background-100/50">
              <div className="shrink-0 text-center">
                <span className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-primary-500/10 text-primary-400 border border-primary-500/20 block whitespace-nowrap">
                  {m.year}
                </span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground-100 font-heading mb-1">{m.milestone}</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-11" className="scroll-mt-32">
        <SH num="11" title="Corporate Information & Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For corporate inquiries, strategic partnerships, institutional API connectivity, media relations, or regulatory compliance discussions:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { title: 'General Inquiries', email: 'contact@solid-strategy.com', note: 'Sub-24 hour business response' },
            { title: 'Technical Support', email: 'support@solid-strategy.com', note: 'Sub-12 hour response SLA' },
            { title: 'Legal & Compliance', email: 'legal@solid-strategy.com', note: '24-hour business response' },
            { title: 'Exchange Partnerships', email: 'partners@solid-strategy.com', note: 'Partnership inquiries welcome' },
            { title: 'Press & Media', email: 'press@solid-strategy.com', note: 'Media inquiries & press releases' },
            { title: 'Security Research', email: 'security@solid-strategy.com', note: 'PGP encrypted reports accepted' },
          ].map((item) => (
            <div key={item.title} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1">
              <h3 className="text-xs font-bold text-foreground-100">{item.title}</h3>
              <a href={`mailto:${item.email}`} className="text-xs text-primary-400 font-mono block hover:underline transition-colors">{item.email}</a>
              <p className="text-[10px] text-foreground-500">{item.note}</p>
            </div>
          ))}
        </div>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-2 text-foreground-400 mt-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
            <p className="font-bold text-foreground-100 text-sm">Solid Strategy Technologies</p>
          </div>
          <p>Website: <a href="https://solid-strategy.com" className="text-primary-400 hover:underline">solid-strategy.com</a></p>
          <p className="text-xs text-foreground-400 leading-relaxed">
            Corporate registration details, jurisdiction filings, and statutory business registration — <strong className="text-primary-400">In Progress</strong>. Platform currently operates under VPS hosting with a professional domain and business email suite pending formal corporate entity finalization.
          </p>
        </div>
      </section>
    </LegalLayout>
  );
}
