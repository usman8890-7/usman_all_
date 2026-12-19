import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH, Li } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Why Join Solid Strategy' },
  { id: 'sec-2', title: '2. Engineering Culture & Philosophy' },
  { id: 'sec-3', title: '3. Compensation, Benefits & Perks' },
  { id: 'sec-4', title: '4. Open Engineering Roles' },
  { id: 'sec-5', title: '5. AI & LLM Research Roles' },
  { id: 'sec-6', title: '6. Product & Business Roles' },
  { id: 'sec-7', title: '7. Shariah & Compliance Advisory Roles' },
  { id: 'sec-8', title: '8. Application & Hiring Process' },
];

const ENGINEERING_ROLES = [
  {
    title: 'Senior Quantitative Developer',
    team: 'Trading Engine',
    location: 'Remote (US / EU / Asia)',
    type: 'Full-Time',
    req: 'Rust, C++, Python, FIX protocol, WebSocket streaming, low-latency matching engine experience. Experience with Binance/Bybit/OKX API internals preferred. 5+ years quant dev background.',
    tags: ['Rust', 'C++', 'Python', 'WebSocket', 'FIX Protocol'],
  },
  {
    title: 'Infrastructure & Vault Security Engineer',
    team: 'Security',
    location: 'Remote (EU / US)',
    type: 'Full-Time',
    req: 'AWS HSM (CloudHSM/KMS), Cloudflare WAF configuration, Kubernetes, Terraform, zero-trust network architecture, AES-256-GCM implementation experience, PBKDF2/HKDF key derivation.',
    tags: ['AWS HSM', 'Cloudflare', 'Kubernetes', 'Terraform', 'Cryptography'],
  },
  {
    title: 'Senior React / TypeScript Fullstack Engineer',
    team: 'Core Product',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'TypeScript, React 19, Canvas API, real-time WebSocket state management, Tailwind CSS, Vite, Supabase. Experience building complex financial dashboards with live data a strong plus.',
    tags: ['TypeScript', 'React', 'Canvas API', 'WebSocket', 'Supabase'],
  },
  {
    title: 'DevOps & SRE Engineer',
    team: 'Infrastructure',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'AWS multi-region deployment, Kubernetes orchestration, CI/CD pipeline design, uptime monitoring (Grafana/Prometheus), rate limit architecture, co-location latency optimization.',
    tags: ['AWS', 'Kubernetes', 'CI/CD', 'Grafana', 'SRE'],
  },
  {
    title: 'Backtesting Engine Developer',
    team: 'Quant Research',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'Python (vectorbt, backtrader, or custom engine experience), Monte Carlo simulation, order book depth modeling, tick data processing, Sharpe/Sortino/Calmar ratio computation.',
    tags: ['Python', 'Backtesting', 'Monte Carlo', 'Tick Data'],
  },
];

const AI_ROLES = [
  {
    title: 'AI / NLP Compiler Architect',
    team: 'AI Research',
    location: 'Remote (US / EU)',
    type: 'Full-Time',
    req: 'Python, PyTorch/JAX, transformer architectures, LLM fine-tuning, AST parsing and code generation, quantitative trading domain knowledge. Experience with instruction-tuned models required.',
    tags: ['PyTorch', 'LLM', 'NLP', 'AST', 'Transformers'],
  },
  {
    title: 'Quantitative LLM Training Researcher',
    team: 'AI Research',
    location: 'Remote (US / EU)',
    type: 'Full-Time',
    req: 'PhD or equivalent in ML/NLP/Statistics. Experience training domain-specific LLMs, curating specialized corpora, RLHF alignment, and evaluating hallucination rates in technical domains. Quantitative finance background a major plus.',
    tags: ['LLM Training', 'RLHF', 'PhD', 'Domain-Specific AI'],
  },
  {
    title: 'Voice AI & Speech Processing Engineer',
    team: 'AI Research',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'ASR/TTS pipeline development, real-time speech processing (Whisper, DeepSpeech, or custom), WebSocket audio streaming, intent extraction from financial natural language, streaming inference optimization.',
    tags: ['ASR', 'Whisper', 'Speech AI', 'Real-Time Streaming'],
  },
  {
    title: 'Pine Script / Python Code Generation Engineer',
    team: 'AI Research',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'Deep expertise in TradingView Pine Script v5 and Python trading libraries (ccxt, alpaca-trade-api, ib_insync). AST-level code synthesis, structured code generation from JSON schemas, exchange API connector architecture.',
    tags: ['Pine Script', 'Python', 'Code Generation', 'Exchange APIs'],
  },
];

const PRODUCT_ROLES = [
  {
    title: 'Marketplace Product Manager',
    team: 'Product',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: '5+ years PM experience in fintech or crypto. Prior experience building two-sided marketplaces, creator economy platforms, or financial analytics products. Deep understanding of performance metrics, IP licensing, and strategy evaluation.',
    tags: ['Product Management', 'Marketplace', 'Fintech', 'Creator Economy'],
  },
  {
    title: 'Global Markets Data Engineer',
    team: 'Data Infrastructure',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'Building high-throughput financial market data pipelines. Experience with Bloomberg API, Refinitiv/LSEG, Alpaca market data, FIX/FAST protocol, global exchange data normalization, and real-time streaming for 30+ exchanges.',
    tags: ['Market Data', 'Bloomberg', 'Global Exchanges', 'Data Pipelines'],
  },
  {
    title: 'UX/UI Designer — Financial Dashboards',
    team: 'Design',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'Expert-level Figma, experience designing complex financial dashboards, trading interfaces, and data-dense UI. Portfolio demonstrating premium dark-mode financial application design. Motion/micro-animation experience a strong plus.',
    tags: ['Figma', 'UX Design', 'Financial UI', 'Micro-Animations'],
  },
];

const SHARIAH_ROLES = [
  {
    title: 'Shariah Finance Advisor & Product Consultant',
    team: 'Shariah Advisory',
    location: 'Remote (Global — Islamic Finance Centers)',
    type: 'Part-Time / Advisory',
    req: 'Recognized Shariah scholar or AAOIFI-certified Islamic finance advisor with expertise in capital markets, algorithmic trading, fintech product Shariah structuring, and halal investment principles. Experience advising financial technology companies preferred.',
    tags: ['AAOIFI', 'Shariah Scholar', 'Islamic Finance', 'Halal Products'],
  },
  {
    title: 'Compliance & Regulatory Affairs Lead',
    team: 'Legal & Compliance',
    location: 'Remote (Global)',
    type: 'Full-Time',
    req: 'Regulatory compliance background in financial services, fintech, or crypto markets. Experience with multi-jurisdictional regulatory frameworks (FCA, SEC, DFSA, CBUAE, SBP), AML/KYC programs, and Islamic finance regulatory structures.',
    tags: ['Regulatory Compliance', 'AML/KYC', 'Multi-Jurisdiction', 'Fintech'],
  },
];

function RoleCard({ role }: { role: typeof ENGINEERING_ROLES[0] }) {
  return (
    <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-3 hover:border-primary-500/20 transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground-100 font-heading leading-snug">{role.title}</h3>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-primary-500/10 text-primary-400 border border-primary-500/20">
            {role.team}
          </span>
          <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-background-200/60 text-foreground-300 border border-background-200">
            {role.type}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-foreground-500">
        <i className="ri-map-pin-line text-foreground-600" />
        {role.location}
      </div>
      <p className="text-xs text-foreground-400 leading-relaxed">{role.req}</p>
      <div className="flex flex-wrap gap-1.5">
        {role.tags.map((t) => (
          <span key={t} className="text-[10px] font-mono px-2 py-0.5 rounded bg-background-200/50 text-foreground-400 border border-background-200/30">
            {t}
          </span>
        ))}
      </div>
      <button className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors flex items-center gap-1">
        Apply for this Role <i className="ri-arrow-right-line" />
      </button>
    </div>
  );
}

export default function CareersPage() {
  return (
    <LegalLayout
      title="Careers at Solid Strategy"
      subtitle="Join our global remote-first team building the world's most advanced non-custodial, Shariah-aware algorithmic trading platform — from AI compilers and proprietary LLMs to global stock market infrastructure."
      lastUpdated="August 7, 2026"
      readTime="9 min"
      icon="ri-briefcase-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Why Join Solid Strategy" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-6">
          At Solid Strategy, you are not building another fintech dashboard — you are building critical financial infrastructure that will power algorithmic trading for traders from Karachi to London to Tokyo, while working toward the first fully Shariah-certified institutional algo trading platform in the world. Every line of code, every model weight, every product decision moves this mission forward.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { icon: 'ri-global-line', title: 'Global Impact', desc: 'Your work will directly enable traders across 100+ countries to access institutional-grade algo trading tools that were previously unavailable to them.' },
            { icon: 'ri-scales-3-line', title: 'Shariah Mission', desc: 'Be part of building the world\'s first 100% Shariah-certified algorithmic trading platform — a genuinely unique mission in global fintech.' },
            { icon: 'ri-brain-line', title: 'Frontier AI Research', desc: 'Work on a proprietary domain-specific trading LLM, voice strategy AI, real-time NLP compilers, and AST-level code generation systems.' },
            { icon: 'ri-shield-keyhole-line', title: 'Security-First Culture', desc: 'Every engineering decision is held to institutional security standards — HSM vault design, zero-trust architecture, and cryptographic API key protection.' },
          ].map((v) => (
            <div key={v.title} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <i className={`${v.icon} text-primary-400 text-xl`} />
              <h3 className="text-sm font-bold text-foreground-50 font-heading">{v.title}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Engineering Culture & Philosophy" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We build mission-critical infrastructure where security, sub-millisecond latency, and operational reliability are non-negotiable. Our distributed team spans North America, Europe, South Asia, and Southeast Asia — united by deep technical ownership and an uncompromising security-first engineering philosophy.
        </p>
        <div className="space-y-3 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Deep Ownership:</strong> Engineers own their systems end-to-end — from architecture through production monitoring. No ticket-driven work disconnected from real impact.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Async-First Communication:</strong> Comprehensive written documentation, async communication, and minimal meeting culture — your work output matters, not your timezone.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Security as Baseline:</strong> Every pull request is reviewed against security implications. We treat user fund safety as an absolute requirement, not a feature to be balanced against velocity.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Research-Grade Rigor:</strong> We apply academic-level rigor to backtesting, AI model evaluation, and statistical analysis — "it looks good" is never sufficient without quantitative evidence.</Li>
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Compensation, Benefits & Perks" />
        <div className="space-y-3 my-4">
          <Li><strong className="text-foreground-200 font-semibold">100% Remote-First:</strong> Work from anywhere in the world with flexible asynchronous hours. No mandatory office. No rigid timezone requirements for most roles.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Competitive Compensation:</strong> Top-of-market base salaries benchmarked to US/EU market rates, paid in USD, EUR, GBP, or stablecoins (USDT/USDC) — your choice.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Hardware Setup Stipend:</strong> $3,000 (or equivalent) allowance for workstation hardware, monitors, ergonomic setup, and home office equipment.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Learning & Research Budget:</strong> Annual budget for quantitative finance conferences, technical certifications, online courses, research paper access, and books.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Platform Access:</strong> Full complimentary access to all Solid Strategy PRO features, including AI Strategy Builder, full backtest history, and future Marketplace.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Equity Participation:</strong> Early team members receive equity participation in Solid Strategy Technologies — details shared during the offer stage.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Paid Leave & Holidays:</strong> Generous paid time off policy respecting local national holidays across all jurisdictions where team members are located. Islamic holidays fully honored.</Li>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Open Engineering Roles" />
        <div className="space-y-4 my-4">
          {ENGINEERING_ROLES.map((r) => <RoleCard key={r.title} role={r} />)}
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="AI & LLM Research Roles" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We are building a proprietary domain-specific trading LLM — the first of its kind. These roles are at the frontier of applied AI research for quantitative finance.
        </p>
        <div className="space-y-4 my-4">
          {AI_ROLES.map((r) => <RoleCard key={r.title} role={r} />)}
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Product & Business Roles" />
        <div className="space-y-4 my-4">
          {PRODUCT_ROLES.map((r) => <RoleCard key={r.title} role={r} />)}
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Shariah & Compliance Advisory Roles" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          These roles directly support our long-term mission of achieving 100% Shariah certification and navigating global regulatory frameworks as we expand into new markets.
        </p>
        <div className="space-y-4 my-4">
          {SHARIAH_ROLES.map((r) => <RoleCard key={r.title} role={r} />)}
        </div>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Application & Hiring Process" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our hiring process is designed to be rigorous, respectful of your time, and entirely async-compatible. For most engineering and research roles:
        </p>
        <div className="space-y-3 mb-4">
          {[
            { step: '01', title: 'Application Submission', desc: 'Email your resume, GitHub/portfolio, a brief intro describing your background and why you\'re interested in Solid Strategy specifically.' },
            { step: '02', title: 'Technical Screening', desc: 'A short async technical assessment (1–3 hours depending on role) evaluating domain-specific skills — sent within 3 business days of application review.' },
            { step: '03', title: 'Technical Interview', desc: 'A 60–90 minute video call with our engineering lead covering technical depth, architecture thinking, and security/reliability mindset.' },
            { step: '04', title: 'Team Fit Interview', desc: 'A 30-minute conversation with the founding team about culture, async work philosophy, and your vision for the role.' },
            { step: '05', title: 'Offer & Onboarding', desc: 'Competitive offer within 48 hours of final interview. Structured onboarding with documentation, codebase orientation, and a dedicated mentor for the first 30 days.' },
          ].map((s) => (
            <div key={s.step} className="flex gap-4 p-4 rounded-xl border border-background-200/40 bg-background-100/50">
              <span className="text-xs font-mono font-bold text-primary-400 bg-primary-500/10 border border-primary-500/20 px-2 py-1 rounded h-fit shrink-0">{s.step}</span>
              <div>
                <h3 className="text-xs font-bold text-foreground-100 font-heading mb-1">{s.title}</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm">Submit Your Application</p>
          <p className="text-foreground-400">Send your resume, GitHub/portfolio link, and a brief cover message to:</p>
          <a href="mailto:careers@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-mono text-sm block hover:underline transition-colors">
            careers@solid-strategy.com
          </a>
          <p className="text-foreground-500">Subject format: <span className="font-mono text-foreground-400">[Role Title] — [Your Name]</span></p>
        </div>
      </section>
    </LegalLayout>
  );
}
