import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH } from '@/pages/legal/components/LegalHelpers';
import Logo from '@/components/base/Logo';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Company Fact Sheet' },
  { id: 'sec-2', title: '2. Brand Assets & Logo Downloads' },
  { id: 'sec-3', title: '3. Color Palette & Typography Tokens' },
  { id: 'sec-4', title: '4. Platform Screenshots & Media' },
  { id: 'sec-5', title: '5. Founding Team & Advisors' },
  { id: 'sec-6', title: '6. Platform Milestones & Achievements' },
  { id: 'sec-7', title: '7. Brand Usage Guidelines' },
  { id: 'sec-8', title: '8. Press Releases & Coverage' },
  { id: 'sec-9', title: '9. Media Contact' },
];

export default function PressKitPage() {
  return (
    <LegalLayout
      title="Press Kit & Brand Assets"
      subtitle="Official Solid Strategy company fact sheet, logos, brand color tokens, typography guidelines, founding team bios, platform milestone press releases, and media contact information."
      lastUpdated="August 7, 2026"
      readTime="8 min"
      icon="ri-image-edit-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Company Fact Sheet" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { label: 'Company Name', value: 'Solid Strategy Technologies' },
            { label: 'Website', value: 'solid-strategy.com' },
            { label: 'Founded', value: '2025' },
            { label: 'Business Email', value: 'contact@solid-strategy.com' },
            { label: 'Platform Type', value: 'Non-Custodial Algorithmic Trading Software' },
            { label: 'Primary Markets', value: 'Crypto (Global) — Stocks & Forex (2027)' },
            { label: 'Team Structure', value: 'Fully Remote — Global Distribution' },
            { label: 'Business Model', value: 'SaaS Subscription + Strategy Marketplace' },
            { label: 'Infrastructure', value: 'VPS Hosted + AWS Multi-Region Execution Nodes' },
            { label: 'Security Model', value: 'AES-256-GCM HSM Vault — Zero Asset Custody' },
            { label: 'Ultimate Mission', value: '100% Shariah-Certified Algo Trading Platform' },
            { label: 'Current Status', value: 'Active — Growing User Base' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 flex items-start gap-3">
              <div className="flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-foreground-500 mb-0.5">{item.label}</p>
                <p className="text-xs font-semibold text-foreground-100">{item.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 p-5 rounded-2xl border border-primary-500/20 bg-primary-500/5 space-y-3">
          <h3 className="text-sm font-bold text-foreground-50 font-heading flex items-center gap-2">
            <i className="ri-information-line text-primary-400" />
            One-Line Description
          </h3>
          <p className="text-sm text-foreground-300 leading-relaxed italic">
            "Solid Strategy is an institutional-grade, non-custodial algorithmic trading platform that enables any trader to build, backtest, and automate trading strategies across global markets using AI-powered natural language compilation — with a long-term mission of achieving 100% Shariah certification."
          </p>
        </div>

        <div className="mt-4 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-2">
          <h3 className="text-sm font-bold text-foreground-50 font-heading flex items-center gap-2">
            <i className="ri-double-quotes-l text-accent-400" />
            Official Boilerplate (For Press Use)
          </h3>
          <p className="text-xs text-foreground-400 leading-relaxed">
            Solid Strategy Technologies is a quantitative algorithmic trading software company building the world's most accessible, secure, and Shariah-aware automated trading infrastructure. The platform combines institutional-grade non-custodial architecture with natural language AI strategy compilation, enabling traders worldwide to build, backtest, and deploy automated trading bots across cryptocurrency markets — with global stock and halal Forex services launching in 2027, and a long-term goal of 100% Shariah certification by 2028. Solid Strategy does not hold, intermediate, or manage user funds under any circumstances.
          </p>
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Brand Assets & Logo Downloads" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Download high-resolution transparent PNG and vector SVG versions of the official Solid Strategy logomark, wordmark, and horizontal lockup for use in media articles, partner pages, and press publications.
        </p>

        <div className="p-8 rounded-2xl border border-background-200/50 bg-background-100/50 flex flex-col items-center justify-center space-y-6">
          {/* Logo Display Variants */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
            <div className="p-6 rounded-xl bg-background-50 border border-background-200/50 flex flex-col items-center justify-center space-y-3">
              <Logo size="lg" />
              <p className="text-[10px] text-foreground-500 font-mono text-center">Dark Background</p>
            </div>
            <div className="p-6 rounded-xl bg-white/10 border border-white/20 flex flex-col items-center justify-center space-y-3">
              <Logo size="lg" />
              <p className="text-[10px] text-foreground-500 font-mono text-center">Transparent</p>
            </div>
            <div className="p-6 rounded-xl bg-background-200/30 border border-background-200/50 flex flex-col items-center justify-center space-y-3">
              <Logo size="lg" />
              <p className="text-[10px] text-foreground-500 font-mono text-center">Mid Surface</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <button className="px-5 py-2.5 rounded-xl bg-primary-500 text-white font-semibold text-xs hover:bg-primary-600 transition-all hover:scale-[1.02] cursor-pointer inline-flex items-center gap-2 shadow-lg">
              <i className="ri-download-cloud-line text-sm" />
              Download Brand Package (.ZIP)
            </button>
            <button className="px-5 py-2.5 rounded-xl border border-background-200/50 bg-background-200/30 text-foreground-200 font-semibold text-xs hover:border-primary-500/30 transition-all cursor-pointer inline-flex items-center gap-2">
              <i className="ri-image-line text-sm" />
              Download Logo Only (SVG + PNG)
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { format: 'SVG Vector', desc: 'Infinitely scalable, ideal for web and print publications', size: '< 50KB', icon: 'ri-image-2-line' },
            { format: 'PNG (4x Retina)', desc: 'High-resolution raster for presentations and articles', size: '~800KB', icon: 'ri-image-fill' },
            { format: 'Brand Guidelines PDF', desc: 'Complete brand usage documentation with do\'s and don\'ts', size: '~2MB', icon: 'ri-file-pdf-line' },
          ].map((item) => (
            <div key={item.format} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1.5">
              <i className={`${item.icon} text-primary-400 text-xl`} />
              <h3 className="text-xs font-bold text-foreground-100">{item.format}</h3>
              <p className="text-[11px] text-foreground-400">{item.desc}</p>
              <p className="text-[10px] font-mono text-foreground-500">{item.size}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Color Palette & Typography Tokens" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The official Solid Strategy brand color system uses OKLCH color space for perceptually uniform color rendering across all media:
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
          {[
            { name: 'Primary Blue', hex: '#1E57F0', oklch: 'oklch(0.48 0.25 255)', bg: 'bg-[#1E57F0]', usage: 'CTAs, Links, Primary UI' },
            { name: 'Accent Emerald', hex: '#24C97E', oklch: 'oklch(0.66 0.22 155)', bg: 'bg-[#24C97E]', usage: 'Success, Growth, Profits' },
            { name: 'Gold Secondary', hex: '#C9A424', oklch: 'oklch(0.76 0.20 85)', bg: 'bg-[#C9A424]', usage: 'Shariah, Premium Badges' },
            { name: 'Page Background', hex: '#0A0A0A', oklch: 'oklch(0.06 0.001 285)', bg: 'bg-[#0A0A0A]', usage: 'AMOLED Dark Background' },
            { name: 'Card Surface', hex: '#141414', oklch: 'oklch(0.09 0.001 285)', bg: 'bg-[#141414]', usage: 'Cards, Navigation Panels' },
            { name: 'Border Default', hex: '#252525', oklch: 'oklch(0.17 0.002 285)', bg: 'bg-[#252525]', usage: 'Borders, Dividers' },
            { name: 'Text Primary', hex: '#FAFAFA', oklch: 'oklch(0.95 0.001 285)', bg: 'bg-[#FAFAFA]', usage: 'Headlines, H1, H2' },
            { name: 'Text Secondary', hex: '#AAAAAA', oklch: 'oklch(0.58 0.002 285)', bg: 'bg-[#AAAAAA]', usage: 'Body Copy, Descriptions' },
          ].map((c) => (
            <div key={c.name} className="p-3 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
              <div className={`h-10 rounded-lg ${c.bg} border border-white/10`} />
              <div className="space-y-0.5">
                <span className="block text-xs font-bold text-foreground-100 font-heading">{c.name}</span>
                <span className="font-mono text-[10px] text-foreground-400 block">{c.hex}</span>
                <span className="font-mono text-[9px] text-foreground-500 block">{c.oklch}</span>
                <span className="text-[10px] text-foreground-600">{c.usage}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-3">
            <h3 className="text-xs font-bold text-foreground-100 font-heading">Primary Typeface</h3>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-foreground-50" style={{ fontFamily: 'Inter' }}>Inter</p>
              <p className="text-xs text-foreground-400">Weights: 300, 400, 500, 600, 700, 800, 900</p>
              <p className="text-xs text-foreground-500">Usage: All headings, body text, UI labels</p>
              <p className="text-xs font-mono text-foreground-600">Google Fonts: Inter</p>
            </div>
          </div>
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-3">
            <h3 className="text-xs font-bold text-foreground-100 font-heading">Secondary Typeface</h3>
            <div className="space-y-1">
              <p className="text-2xl font-bold text-foreground-50 font-mono">JetBrains Mono</p>
              <p className="text-xs text-foreground-400">Weights: 400, 500, 600, 700</p>
              <p className="text-xs text-foreground-500">Usage: Code, prices, API endpoints, data labels</p>
              <p className="text-xs font-mono text-foreground-600">Google Fonts: JetBrains Mono</p>
            </div>
          </div>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Platform Screenshots & Media" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          High-resolution platform screenshots are available for media use in press articles, product reviews, and partner publications. All screenshots are provided at 2x Retina resolution (3840×2160px) in WebP and PNG formats.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { title: 'Dashboard Overview', desc: 'Full platform dashboard showing portfolio stats, active bots, P&L chart, and live market data' },
            { title: 'AI Strategy Builder', desc: 'Natural language prompt interface with visual node graph compilation output' },
            { title: 'Strategy Marketplace', desc: 'Marketplace listing view with performance metrics, Sharpe ratio, and pricing cards' },
            { title: 'Backtest Results', desc: 'Historical backtest output with equity curve, drawdown chart, Monte Carlo paths, and trade statistics' },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-xl border border-background-200/40 bg-background-200/20 space-y-2 hover:border-primary-500/20 transition-all">
              <div className="aspect-video rounded-lg bg-background-200/40 border border-background-200/30 flex items-center justify-center">
                <div className="text-center space-y-2">
                  <i className="ri-computer-line text-foreground-600 text-3xl" />
                  <p className="text-[10px] text-foreground-600">Screenshot Preview</p>
                </div>
              </div>
              <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.title}</h3>
              <p className="text-[11px] text-foreground-400 leading-relaxed">{item.desc}</p>
              <button className="text-xs text-primary-400 hover:underline font-semibold flex items-center gap-1">
                <i className="ri-download-line" />
                Download (PNG + WebP)
              </button>
            </div>
          ))}
        </div>
        <p className="text-xs text-foreground-500 mt-2">
          To request specific screenshots or custom media assets, contact <a href="mailto:press@solid-strategy.com" className="text-primary-400 hover:underline font-mono">press@solid-strategy.com</a>.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Founding Team & Advisors" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy's founding team brings together deep expertise across quantitative finance, cybersecurity, AI research, and product engineering. Full team profiles will be published upon formal corporate entity finalization.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { role: 'Founder & CEO', expertise: 'Platform vision, product strategy, Shariah compliance roadmap, business development', desc: 'Drives the overall mission of making institutional algo trading accessible and halal for traders worldwide.' },
            { role: 'Chief Technology Officer', expertise: 'Platform architecture, HSM vault design, exchange bridge infrastructure, system reliability', desc: 'Responsible for non-custodial architecture design, zero-withdrawal enforcement systems, and infrastructure scaling.' },
            { role: 'Head of AI Research', expertise: 'NLP compiler design, LLM training, voice AI pipeline, AST code generation', desc: 'Leading development of the AI Strategy Builder compiler and the upcoming proprietary quantitative trading LLM.' },
            { role: 'Head of Security', expertise: 'Penetration testing, cryptographic protocol design, regulatory security compliance, HSM operations', desc: 'Ensures all security guarantees are structurally enforced at the cryptographic and infrastructure layer.' },
            { role: 'Lead Quant Strategist', expertise: 'Backtesting engine design, Monte Carlo simulation, statistical analysis, indicator mathematics', desc: 'Designs backtest physics, slippage models, and quantitative research methodology for the platform.' },
            { role: 'Shariah Finance Advisor', expertise: 'AAOIFI standards, Islamic finance product structuring, halal instrument analysis, fatwa research', desc: 'Advises on all Shariah compliance decisions and guides the platform\'s path toward full certification.' },
          ].map((item) => (
            <div key={item.role} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-500/10 border border-primary-500/20 flex items-center justify-center">
                  <i className="ri-user-3-line text-primary-400" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.role}</h3>
                  <p className="text-[10px] text-foreground-500 italic">Identity disclosed upon corporate registration</p>
                </div>
              </div>
              <p className="text-[11px] font-semibold text-primary-400">{item.expertise}</p>
              <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Platform Milestones & Achievements" />
        <div className="space-y-3 my-4">
          {[
            { date: 'Q1 2026', title: 'Platform Infrastructure Launch', desc: 'AES-256-GCM HSM vault, zero-withdrawal enforcement, and WebSocket execution bridges across 6 major exchanges go live.' },
            { date: 'Q2 2026', title: 'Platform Domain & Business Suite Launch', desc: 'solid-strategy.com launched with full web application, 10+ business email aliases, VPS hosting, and complete legal documentation.' },
            { date: 'Q3 2026 (Upcoming)', title: 'AI Strategy Builder PRO & Marketplace Beta', desc: 'Natural language AI compiler and public strategy marketplace open for early access users.' },
            { date: 'Q4 2026 (Planned)', title: 'Voice AI Strategy Builder', desc: 'Real-time voice-driven strategy creation with AI canvas drawing — no typing required.' },
            { date: 'Q1 2027 (Planned)', title: 'Proprietary Trading LLM Launch', desc: 'First domain-specific quantitative trading LLM with Pine Script and Python code generation.' },
            { date: '2027 (Planned)', title: 'Global Stock & Halal Forex Services', desc: '30+ stock exchanges, universal broker connector, Shariah stock screening engine, and halal Forex automation.' },
            { date: '2028+ (Goal)', title: '100% Shariah Certification', desc: 'Formal AAOIFI-level Shariah certification — the world\'s first fully halal institutional algo trading platform.' },
          ].map((m) => (
            <div key={m.title} className="flex gap-4 p-4 rounded-xl border border-background-200/40 bg-background-100/50">
              <span className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-primary-500/10 text-primary-400 border border-primary-500/20 h-fit shrink-0 whitespace-nowrap">
                {m.date}
              </span>
              <div>
                <h3 className="text-xs font-bold text-foreground-100 font-heading mb-1">{m.title}</h3>
                <p className="text-xs text-foreground-400 leading-relaxed">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Brand Usage Guidelines" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          When referencing or displaying Solid Strategy brand assets in press articles, partner publications, or media content, please adhere to the following guidelines:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <div className="p-5 rounded-xl border border-accent-500/20 bg-accent-500/5 space-y-3">
            <div className="flex items-center gap-2">
              <i className="ri-check-line text-accent-400 text-xl" />
              <h3 className="text-sm font-bold text-foreground-50 font-heading">Permitted Uses</h3>
            </div>
            <ul className="space-y-2 text-xs text-foreground-400">
              <li className="flex items-start gap-2"><i className="ri-check-fill text-accent-400 shrink-0 mt-0.5" /> Use logos in editorial context when writing about Solid Strategy</li>
              <li className="flex items-start gap-2"><i className="ri-check-fill text-accent-400 shrink-0 mt-0.5" /> Display the logomark at its original proportions without modification</li>
              <li className="flex items-start gap-2"><i className="ri-check-fill text-accent-400 shrink-0 mt-0.5" /> Use on both dark and light backgrounds (separate versions provided)</li>
              <li className="flex items-start gap-2"><i className="ri-check-fill text-accent-400 shrink-0 mt-0.5" /> Reproduce in grayscale when color printing is unavailable</li>
            </ul>
          </div>
          <div className="p-5 rounded-xl border border-danger-500/20 bg-danger-500/5 space-y-3">
            <div className="flex items-center gap-2">
              <i className="ri-close-line text-danger-400 text-xl" />
              <h3 className="text-sm font-bold text-foreground-50 font-heading">Prohibited Uses</h3>
            </div>
            <ul className="space-y-2 text-xs text-foreground-400">
              <li className="flex items-start gap-2"><i className="ri-close-fill text-danger-400 shrink-0 mt-0.5" /> Do not alter, stretch, rotate, or modify logo proportions</li>
              <li className="flex items-start gap-2"><i className="ri-close-fill text-danger-400 shrink-0 mt-0.5" /> Do not recolor the logomark with non-brand colors</li>
              <li className="flex items-start gap-2"><i className="ri-close-fill text-danger-400 shrink-0 mt-0.5" /> Do not use the logo in a way that implies Solid Strategy endorses your product</li>
              <li className="flex items-start gap-2"><i className="ri-close-fill text-danger-400 shrink-0 mt-0.5" /> Do not display without adequate clear space (minimum: 50% of icon height on all sides)</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Press Releases & Media Coverage" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Official press releases from Solid Strategy Technologies:
        </p>
        <div className="space-y-3 my-4">
          {[
            { date: 'August 7, 2026', title: 'Solid Strategy Announces AI Strategy Marketplace Beta — Enabling Traders to Monetize Algorithmic Trading Strategies Globally', type: 'Press Release' },
            { date: 'July 15, 2026', title: 'Solid Strategy Platform Launch: Non-Custodial Institutional-Grade Algo Trading Now Available to Retail Traders Worldwide', type: 'Press Release' },
            { date: 'June 28, 2026', title: "Solid Strategy Announces Long-Term Shariah Certification Goal — Targeting World's First 100% Halal Institutional Algo Trading Platform", type: 'Press Release' },
            { date: 'June 10, 2026', title: 'Solid Strategy Reveals 2027 Roadmap: Global Stock Markets, Proprietary LLM, and Voice AI Strategy Builder', type: 'Press Release' },
          ].map((pr) => (
            <div key={pr.title} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1.5 hover:border-primary-500/20 transition-all cursor-pointer group">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-primary-500/10 text-primary-400 border border-primary-500/20">{pr.type}</span>
                <span className="text-[10px] text-foreground-500 font-mono">{pr.date}</span>
              </div>
              <h3 className="text-xs font-semibold text-foreground-100 group-hover:text-primary-400 transition-colors leading-snug">{pr.title}</h3>
              <button className="text-[11px] text-primary-400 hover:underline flex items-center gap-1">
                Download PDF <i className="ri-download-line" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Media Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For press inquiries, interview requests, editorial collaborations, and media kit requests:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
            <i className="ri-newspaper-line text-primary-400 text-xl" />
            <p className="font-bold text-foreground-100 text-sm">Press & Media Relations</p>
            <p className="text-xs text-foreground-400">Interview requests, press coverage, editorial partnerships, and media kit requests.</p>
            <a href="mailto:press@solid-strategy.com" className="text-primary-400 hover:underline font-mono text-xs block transition-colors">press@solid-strategy.com</a>
            <p className="text-[10px] text-foreground-500">Response: Within 4–8 business hours for media inquiries</p>
          </div>
          <div className="p-5 rounded-xl border border-primary-500/20 bg-primary-500/5 space-y-2">
            <i className="ri-link-m text-primary-400 text-xl" />
            <p className="font-bold text-foreground-100 text-sm">Download Complete Press Kit</p>
            <p className="text-xs text-foreground-400">Full brand package including logos (SVG, PNG, WebP), color palette, typography tokens, fact sheet, and press releases in a single ZIP archive.</p>
            <button className="px-4 py-2 rounded-xl bg-primary-500 text-white font-semibold text-xs hover:bg-primary-600 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-md">
              <i className="ri-download-cloud-line" />
              Download Press Kit (.ZIP)
            </button>
          </div>
        </div>
      </section>
    </LegalLayout>
  );
}
