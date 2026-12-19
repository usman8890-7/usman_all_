import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Overview & Data Controller Scope' },
  { id: 'sec-2', title: '2. Categories of Information Collected' },
  { id: 'sec-3', title: '3. Purpose & Legal Basis for Processing' },
  { id: 'sec-4', title: '4. Exchange API Key Hardware Vault Encryption' },
  { id: 'sec-5', title: '5. AI Processing & Strategy Non-Training Promise' },
  { id: 'sec-6', title: '6. Sub-processors & Infrastructure Service Vendors' },
  { id: 'sec-7', title: '7. Telemetry, Analytics & Preference Metrics' },
  { id: 'sec-8', title: '8. Strict Non-Sale of User Data & Privacy Ethics' },
  { id: 'sec-9', title: '9. Data Retention Schedules & Wipe SOP' },
  { id: 'sec-10', title: '10. International Transfers & EU-US Safeguards' },
  { id: 'sec-11', title: '11. Your Statutory Privacy Rights (GDPR & CCPA)' },
  { id: 'sec-12', title: '12. Protection of Minors & Age Mandates' },
  { id: 'sec-13', title: '13. Security Breach Notification SLA (72 Hours)' },
  { id: 'sec-14', title: '14. Contact Privacy & Compliance Department' },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="Comprehensive rules detailing how Solid Strategy collects, encrypts, safeguards, and processes personal telemetry, account data, and exchange credentials."
      lastUpdated="August 1, 2026"
      readTime="10 min"
      icon="ri-shield-user-line"
      toc={TOC}
    >
      <div className="mb-8 p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-xs text-foreground-400 leading-relaxed uppercase tracking-wider font-semibold">
        Global Data Privacy Notice — Compliant with EU GDPR (Regulation 2016/679), UK GDPR, CCPA/CPRA, and international data protection standards.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Overview & Data Controller Scope" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-3">
          Solid Strategy ("Platform", "we", "us", or "our") operates an AI-powered quantitative algorithm builder, backtesting infrastructure, and automated order execution platform. This Privacy Policy details how we collect, process, encrypt, store, and protect your personal information, telemetry data, and exchange credentials when accessing our web application, microservice APIs, or mobile interfaces.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          For the purposes of the EU General Data Protection Regulation (GDPR) and international privacy frameworks, <strong className="text-foreground-200 font-semibold">Solid Strategy Technologies</strong> acts as the Data Controller responsible for personal information processed through the Platform.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Categories of Information Collected" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          We limit data collection strictly to what is necessary for authenticated account access, automated order dispatch, billing, platform security, and regulatory audit compliance:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { icon: 'ri-user-3-line', title: 'Account & Identity Data', desc: 'Full name, email address, salted password hashes (Argon2id), OAuth tokens (Google/GitHub), preferred currency, subscription status, and billing logs.', gradient: 'from-primary-500/20 to-primary-500/5' },
            { icon: 'ri-key-2-line', title: 'Exchange API Credentials', desc: 'API Public Keys and Secret Keys for Binance, OKX, Bybit, Coinbase. All secrets are stored non-custodially in encrypted hardware vaults without withdrawal rights.', gradient: 'from-accent-500/20 to-accent-500/5' },
            { icon: 'ri-line-chart-line', title: 'Strategy Logic & Backtest Data', desc: 'User-configured algorithmic rules, technical indicator settings (RSI, MACD, EMA), stop-loss ratios, risk parameters, and historical backtest logs.', gradient: 'from-secondary-500/20 to-secondary-500/5' },
            { icon: 'ri-computer-line', title: 'Technical Telemetry & Session Metrics', desc: 'IP addresses, browser fingerprint, device type, OS version, error stack traces, API request timestamps, and node execution latency metrics.', gradient: 'from-red-500/20 to-red-500/5' },
          ].map((card) => (
            <div key={card.title} className="group relative p-5 rounded-2xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300">
              <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${card.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />
              <div className="relative flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-background-200/50 border border-background-300/30 flex items-center justify-center shrink-0 group-hover:border-primary-500/30 transition-colors">
                  <i className={`${card.icon} text-base text-foreground-300 group-hover:text-primary-400 transition-colors`} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground-100 font-heading mb-1.5">{card.title}</h3>
                  <p className="text-xs text-foreground-500 leading-relaxed">{card.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Purpose & Legal Basis for Processing" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Your information is processed under explicit lawful bases pursuant to GDPR Article 6:
        </p>
        <div className="space-y-3">
          {[
            { label: 'Contractual Necessity (Art. 6(1)(b))', text: 'To execute automated trading signals and order requests on your connected exchange accounts according to your active bot configuration.' },
            { label: 'Legitimate Interests (Art. 6(1)(f))', text: 'To monitor platform security, prevent unauthorized API rate abuse, optimize execution node performance, and defend against cyber threats.' },
            { label: 'Legal Compliance (Art. 6(1)(c))', text: 'To comply with tax reporting obligations, anti-money laundering (AML) auditing mandates, and legal court orders.' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300">
              <span className="text-xs font-semibold text-foreground-200 block mb-1">{item.label}:</span>
              <span className="text-xs text-foreground-500 leading-relaxed">{item.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Exchange API Key Hardware Vault Encryption" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          Your Exchange API Keys represent sensitive credentials and are secured with institutional hardware encryption:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          {[
            { icon: 'ri-lock-password-line', label: 'AES-256-GCM', sub: 'Encrypted at rest in vault' },
            { icon: 'ri-shield-keyhole-line', label: 'Zero Withdrawal', sub: 'Trading permissions only' },
            { icon: 'ri-cpu-line', label: 'Isolated HSM', sub: 'Hardware Security Module' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-center hover:border-primary-500/20 transition-all duration-300">
              <i className={`${item.icon} text-lg text-foreground-300 mb-1.5 block`} />
              <span className="block text-sm font-semibold text-foreground-200">{item.label}</span>
              <span className="text-[11px] text-foreground-500">{item.sub}</span>
            </div>
          ))}
        </div>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Plaintext secrets are decrypted transiently in volatile server memory solely during the precise millisecond required to sign an outbound trading request. API keys are never written to unencrypted log files or database persistent storage.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="AI Processing & Strategy Non-Training Promise" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy incorporates AI strategy generation models to translate natural language prompts into indicator parameters.
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 space-y-2">
          <strong className="text-foreground-200 font-semibold block text-sm">AI Ethics & Privacy Non-Training Guarantee:</strong>
          <p className="text-xs text-foreground-400 leading-relaxed">
            We explicitly guarantee that your custom strategy configurations, proprietary indicator rules, backtest performance logs, and private prompts are NEVER shared with third-party model providers, sold to quantitative funds, or used to train public commercial AI models.
          </p>
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Sub-processors & Infrastructure Service Vendors" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We engage certified third-party vendors for infrastructure, security, and billing:
        </p>
        <div className="overflow-x-auto rounded-xl border border-background-200/40">
          <table className="w-full text-left text-xs text-foreground-400">
            <thead className="bg-background-100/50 text-foreground-300 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="p-4">Vendor</th>
                <th className="p-4">Role</th>
                <th className="p-4">Location</th>
                <th className="p-4">Security Standard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200/40">
              {[
                ['AWS / Cloudflare', 'Edge Compute, WAF & DDoS Shield', 'US / EU Edge Nodes', 'SOC 2 Type II, ISO 27001'],
                ['Stripe Inc.', 'Payment Gateway & Recurring Billing', 'Global Network', 'PCI-DSS Level 1'],
                ['Supabase Inc.', 'Encrypted Database Storage', 'EU West (Frankfurt)', 'SOC 2 Type II, GDPR'],
              ].map(([vendor, role, location, standard]) => (
                <tr key={vendor} className="hover:bg-background-100/30 transition-colors">
                  <td className="p-4 font-bold text-foreground-50 font-heading">{vendor}</td>
                  <td className="p-4">{role}</td>
                  <td className="p-4">{location}</td>
                  <td className="p-4 text-foreground-300">{standard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Telemetry, Analytics & Preference Metrics" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          We collect anonymized session telemetry to measure application loading speed, strategy builder conversion flows, and node latency. You may opt out of non-essential analytics cookies at any time via Account Settings or the Cookie Preference banner.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Strict Non-Sale of User Data & Privacy Ethics" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          <strong className="text-foreground-200 font-semibold">Solid Strategy NEVER sells, rents, monetizes, or trades user personal data, contact information, or trading activity to third parties.</strong> Our revenue is generated exclusively through paid SaaS subscription fees.
        </p>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Data Retention Schedules & Wipe SOP" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Upon explicit request for account deletion:
        </p>
        <div className="space-y-3">
          <Li>API Keys and Exchange Secret Vault entries are permanently wiped within 60 seconds of deletion confirmation.</Li>
          <Li>Account profile records and email associations are purged from active database servers within 14 calendar days.</Li>
          <Li>Subscription invoice records are retained for 7 years solely to satisfy statutory legal tax auditing mandates.</Li>
        </div>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="International Transfers & EU-US Safeguards" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Where personal data is transferred outside the European Economic Area (EEA), Solid Strategy enforces European Commission-approved Standard Contractual Clauses (SCCs) and verifies EU-US Data Privacy Framework certification with third-party sub-processors.
        </p>
      </section>

      <section id="sec-11" className="scroll-mt-32">
        <SH num="11" title="Your Statutory Privacy Rights (GDPR & CCPA)" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          Depending on your jurisdiction, you possess the following statutory privacy rights:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { title: 'Right of Access & Portability', desc: 'Request a full JSON export of your account profile, trade execution logs, and API metadata.' },
            { title: 'Right to Erasure ("To Be Forgotten")', desc: 'Permanently purge all personal data and encrypted exchange secrets from our active systems.' },
            { title: 'Right to Object & Restrict', desc: 'Restrict specific processing operations or opt out of non-essential correspondence.' },
            { title: 'CCPA Non-Discrimination', desc: 'Receive equal pricing and platform service regardless of privacy entitlement choices under CCPA.' },
          ].map((item) => (
            <div key={item.title} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300">
              <span className="text-xs font-semibold text-foreground-200 block mb-1">{item.title}:</span>
              <span className="text-xs text-foreground-500 leading-relaxed">{item.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-12" className="scroll-mt-32">
        <SH num="12" title="Protection of Minors & Age Mandates" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy is strictly intended for individuals who are at least 18 years of age. We do not knowingly solicit or collect personal information from individuals under 18. If we discover that a minor has created an account, access will be terminated immediately and data purged.
        </p>
      </section>

      <section id="sec-13" className="scroll-mt-32">
        <SH num="13" title="Security Breach Notification SLA (72 Hours)" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          In the event of a confirmed security incident affecting personal data or API key vault integrity, Solid Strategy will notify affected users via registered email and inform relevant supervisory authorities within <strong className="text-foreground-200 font-semibold">72 hours</strong> of confirmation, pursuant to GDPR Article 33.
        </p>
      </section>

      <section id="sec-14" className="scroll-mt-32">
        <SH num="14" title="Contact Privacy & Compliance Department" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To exercise your privacy rights or submit formal data protection inquiries:
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-1.5 hover:border-primary-500/20 transition-all duration-300">
          <p className="font-semibold text-foreground-200">Solid Strategy Technologies — Privacy & Compliance Department</p>
          <a href="mailto:privacy@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors block">privacy@solid-strategy.com</a>
          <a href="mailto:legal@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors block">legal@solid-strategy.com</a>
          <p className="text-foreground-500 pt-1">Response SLA: within 24–48 business hours</p>
        </div>
      </section>
    </LegalLayout>
  );
}
