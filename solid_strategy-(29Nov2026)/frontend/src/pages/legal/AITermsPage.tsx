import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Scope of AI Strategy Builder & Compiler Architecture' },
  { id: 'sec-2', title: '2. 100% Intellectual Property Ownership & Prompt Copyright' },
  { id: 'sec-3', title: '3. Model Training & Strict Data Isolation Guarantee' },
  { id: 'sec-4', title: '4. Non-Financial Advice, Non-Fiduciary & Non-Broker Disclaimers' },
  { id: 'sec-5', title: '5. Natural Language Parsing Accuracy & Logic Verification' },
  { id: 'sec-6', title: '6. User Obligation for Mandatory Backtest Validation' },
  { id: 'sec-7', title: '7. Prohibited Prompt Patterns & System Misuse Limits' },
  { id: 'sec-8', title: '8. Technical Support & AI Engineering Contact' },
];

export default function AITermsPage() {
  return (
    <LegalLayout
      title="AI Strategy Builder Terms"
      subtitle="Exhaustive legal terms governing natural language prompt interpretation, algorithmic node compilation, 100% user IP ownership of custom strategies, and zero public model training privacy guarantees."
      lastUpdated="August 1, 2026"
      readTime="12 min"
      icon="ri-cpu-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        AI Privacy Guarantee — Your custom prompts, strategy rules, indicator settings, and algorithmic logic are 100% private. We NEVER train public LLMs on your data or share your strategies.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Scope of AI Strategy Builder &amp; Compiler Architecture" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The Solid Strategy AI Strategy Builder provides an advanced natural language processing (NLP) compiler, quantitative rule parser, and visual node compilation environment. It allows platform subscribers to input plain English instructions (such as "Execute long entry when 14-period RSI drops below 30 on 15m chart and 50-EMA crosses above 200-EMA, setting a 2.5% stop-loss and trailing take-profit at 5%") and automatically converts those instructions into executable, structured quantitative trading logic.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The compiler generates deterministic JavaScript/Python strategy schemas and visual node graphs that interact seamlessly with our backtesting engine and automated bot execution microservices. These terms apply to all interactions with our AI Strategy Builder, prompt assistant, and node generator tools.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="100% Intellectual Property Ownership &amp; Prompt Copyright" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          You retain exclusive, unencumbered, global intellectual property (IP) ownership and copyright over all natural language prompts, custom trading conditions, quantitative parameter sets, risk management formulas, and compiled visual node graphs generated through your registered Solid Strategy user account.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy claims zero IP rights, licensing claims, residual royalties, or ownership interests over your proprietary trading strategies. Your generated strategies are your trade secrets and remain fully under your personal ownership.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Model Training &amp; Strict Data Isolation Guarantee" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We guarantee complete privacy and isolation for your algorithmic trading strategies. Under our strict institutional data protection standards:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Zero Public Model Training:</strong> Your prompts, strategy nodes, and custom quantitative logic <strong className="text-foreground-200 font-semibold">are NEVER used to train public Large Language Models (LLMs)</strong>, foundational models, or third-party AI frameworks.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Isolated Vault Tenants:</strong> Each user account operates inside an encrypted tenant workspace isolated from other platform users and administrative personnel.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Zero Alpha Leakage:</strong> Solid Strategy employees, quantitative engineers, and corporate affiliates are strictly prohibited from inspecting, copying, or trading on private user strategy parameters.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Encryption at Rest &amp; In-Transit:</strong> All prompt logs and generated logic nodes are encrypted using AES-256-GCM at rest and TLS 1.3 in transit.</Li>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Non-Financial Advice, Non-Fiduciary &amp; Non-Broker Disclaimers" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          AI-generated trading strategies are deterministic software outputs generated directly from user specifications. They do not constitute financial advice, investment recommendations, financial planning, portfolio management, or guaranteed profit vectors.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy is not a registered broker-dealer, investment advisor, commodity trading advisor (CTA), or financial service provider. Users act as independent self-directed traders and assume sole financial responsibility for evaluating, testing, and running AI-generated strategies.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Natural Language Parsing Accuracy &amp; Logic Verification" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Natural language can contain ambiguous, imprecise, or contradictory phrasing. While our quantitative parser is trained to handle complex technical setups, users are obligated to review the visual node canvas and parameter inspector to verify that compiled strategy logic accurately reflects their intended entry, exit, and risk rules.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="User Obligation for Mandatory Backtest Validation" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Before connecting an AI-generated strategy to live automated bot execution with real exchange capital, users are required to execute thorough historical backtest simulations and forward paper-trading runs across multiple timeframe regimes to evaluate maximum drawdown, win rates, and slippage tolerances.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Prohibited Prompt Patterns &amp; System Misuse Limits" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Users may not submit prompts intended to perform prompt-injection attacks, bypass platform safety filters, extract platform source code, generate spam strategies, or automate illegal market manipulation techniques (such as spoofing, wash trading, or layering).
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Technical Support &amp; AI Engineering Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For technical assistance regarding prompt formatting, compiler syntax, or logic node verification, please contact our quantitative engineering team:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Technologies — AI Quantitative Engineering</p>
          <a href="mailto:ai-support@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm">ai-support@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
