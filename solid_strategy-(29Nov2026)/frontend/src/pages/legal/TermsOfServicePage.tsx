import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Agreement & Acceptance of Terms' },
  { id: 'sec-2', title: '2. User Eligibility & Account Duty' },
  { id: 'sec-3', title: '3. Non-Custodial Software License' },
  { id: 'sec-4', title: '4. Automated Bot Execution & Dispatch SLA' },
  { id: 'sec-5', title: '5. AI Strategy Builder & Proprietary IP Rights' },
  { id: 'sec-6', title: '6. Backtesting Engine Disclaimers & Modeling' },
  { id: 'sec-7', title: '7. Strategy Marketplace & Copy-Trading Terms' },
  { id: 'sec-8', title: '8. Exchange API Integration & Dependencies' },
  { id: 'sec-9', title: '9. Subscriptions, Auto-Renewal & Refunds' },
  { id: 'sec-10', title: '10. Prohibited Use & Security Abuse Policy' },
  { id: 'sec-11', title: '11. Intellectual Property & Brand Ownership' },
  { id: 'sec-12', title: '12. Disclaimer of Warranties (As-Is Provision)' },
  { id: 'sec-13', title: '13. Limitation of Financial Liability' },
  { id: 'sec-14', title: '14. User Indemnification & Defense' },
  { id: 'sec-15', title: '15. Export Control & Compliance' },
  { id: 'sec-16', title: '16. Binding Arbitration & Class Action Waiver' },
  { id: 'sec-17', title: '17. Governing Law & Forum Selection' },
  { id: 'sec-18', title: '18. Force Majeure & Technical Interruptions' },
  { id: 'sec-19', title: '19. Amendments & Severability' },
  { id: 'sec-20', title: '20. Formal Legal Contact & Notices' },
];

export default function TermsOfServicePage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="The formal legal contract governing your access, subscription, non-custodial strategy execution software, and platform obligations."
      lastUpdated="August 1, 2026"
      readTime="14 min"
      icon="ri-file-text-line"
      toc={TOC}
    >
      <div className="mb-8 p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-xs text-foreground-400 leading-relaxed uppercase tracking-wider font-semibold">
        Master Service Agreement & Universal User Contract — Please read all sections carefully before connecting exchange API keys or deploying automated trading algorithms.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Agreement & Acceptance of Terms" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-3">
          These Terms of Service ("Terms" or "Agreement") constitute a legally binding contract between you ("User", "you", or "your") and <strong className="text-foreground-200 font-semibold">Solid Strategy Technologies</strong> ("Solid Strategy", "Platform", "we", "us", or "our"). This Agreement governs your access to and use of the Solid Strategy website, web applications, API interfaces, AI strategy generation algorithms, backtesting engines, marketplace signals, and associated software tools.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          By registering an account, connecting a third-party cryptocurrency exchange API key, executing a backtest, subscribing to a software plan, or accessing any service endpoint, you explicitly acknowledge that you have read, understood, and agree to be bound by all terms, conditions, disclaimers, and policies incorporated herein by reference.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="User Eligibility & Account Duty" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Access to Solid Strategy is strictly conditioned upon your fulfillment of the following eligibility requirements:
        </p>
        <div className="space-y-3">
          <Li><strong className="text-foreground-200 font-medium">Legal Age:</strong> You must be at least 18 years of age or the legal age of majority in your jurisdiction of residence, whichever is greater.</Li>
          <Li><strong className="text-foreground-200 font-medium">Corporate Authority:</strong> If entering into this Agreement on behalf of a corporate entity, fund, or legal partnership, you represent and warrant that you possess full legal authority to bind such entity to these Terms.</Li>
          <Li><strong className="text-foreground-200 font-medium">Sanctions Compliance:</strong> You warrant that you are not located in, resident of, or organized under the laws of any jurisdiction subject to comprehensive trade sanctions or embargoes administered by the United Nations, US Department of the Treasury (OFAC), European Union, or United Kingdom authorities.</Li>
          <Li><strong className="text-foreground-200 font-medium">Account Credentials Security:</strong> You maintain sole responsibility for safeguarding your password, Two-Factor Authentication (2FA) tokens, and session credentials. Solid Strategy is not liable for unauthorized account access resulting from user negligence.</Li>
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Non-Custodial Software License" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy is a non-custodial Software-as-a-Service (SaaS) provider. We grant you a limited, non-exclusive, non-transferable, revocable, non-sublicensable license to access our strategy builder software, backtest infrastructure, and automated bot dispatch nodes during your active subscription.
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 text-xs text-foreground-400 leading-relaxed space-y-2">
          <strong className="text-foreground-200 font-semibold block text-sm">Non-Custodial Architecture Guarantee:</strong>
          <p>Solid Strategy NEVER holds, escrows, receives, or takes custody of your fiat currency, digital assets, or cryptocurrency exchange funds. All buy, sell, and margin orders configured within your algorithms execute directly within your own account on third-party exchanges via your provided API credentials.</p>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Automated Bot Execution & Dispatch SLA" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          When you activate an automated trading bot on Solid Strategy, you grant our execution nodes permission to dispatch REST and WebSocket API trading instructions to your connected exchange account according to your configured algorithm parameters:
        </p>
        <div className="space-y-3">
          <Li><strong className="text-foreground-200 font-medium">Execution Dispatch:</strong> Our cloud nodes process signal triggers and send buy/sell order requests to your connected exchange API with low latency.</Li>
          <Li><strong className="text-foreground-200 font-medium">Market Execution Variations:</strong> Order fill prices, slippage, spread gaps, and partial order fills are determined entirely by third-party exchange order books and market liquidity.</Li>
          <Li><strong className="text-foreground-200 font-medium">Emergency Safety Auto-Pause:</strong> If an exchange API returns continuous 5xx server errors, rate limit blocks, or invalid key responses, Solid Strategy automatically pauses bot execution to prevent erratic order loops.</Li>
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="AI Strategy Builder & Proprietary IP Rights" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy incorporates natural language AI model interfaces allowing users to generate technical indicator configurations and trading rules using plain language prompts.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          <strong className="text-foreground-200 font-semibold">Ownership of User Strategies:</strong> You retain 100% full intellectual property ownership over your custom strategy parameters, proprietary indicator combinations, and backtesting configurations. Solid Strategy does not claim ownership over custom algorithms generated by users.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          <strong className="text-foreground-200 font-semibold">AI Non-Training Commitment:</strong> We guarantee that user-generated strategy logic, proprietary parameters, and backtest results are NEVER used to train public AI models or shared with third-party traders.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Backtesting Engine Disclaimers & Modeling Assumptions" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our backtesting engine enables users to simulate strategy performance across historical market data. Backtest results are subject to theoretical modeling assumptions:
        </p>
        <div className="space-y-3">
          <Li>Historical backtests assume ideal order fills and cannot replicate real-time market depth, order book queue positions, or unexpected liquidity crunches.</Li>
          <Li>Backtest calculations incorporate estimated exchange trading fees and user-selected slippage parameters, but actual live trading friction may vary.</Li>
          <Li>Past simulated performance is NOT an indicator, guarantee, or promise of future live trading profitability.</Li>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Strategy Marketplace & Copy-Trading Terms" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy provides a Community Marketplace where users may publish or subscribe to strategy templates and copy-trading signals:
        </p>
        <div className="space-y-3">
          <Li><strong className="text-foreground-200 font-medium">Publisher Warranty:</strong> Creators publishing paid or free strategies warrant that their algorithms are original, non-infringing, and do not contain deceptive performance metrics.</Li>
          <Li><strong className="text-foreground-200 font-medium">Subscriber Risk Acknowledgment:</strong> Subscribing to a marketplace strategy or signal provider does not guarantee returns. Subscribers assume all risk associated with executing marketplace algorithms on their accounts.</Li>
          <Li><strong className="text-foreground-200 font-medium">Platform Fee:</strong> Solid Strategy deducts a standard platform commission on marketplace subscription payments to cover node infrastructure and payment processing.</Li>
        </div>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Exchange API Integration & Dependencies" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy integrates with third-party cryptocurrency exchanges (e.g., Binance, Bybit, OKX, Coinbase). We have no ownership, control, or operational affiliation with third-party exchanges. We are not liable for exchange downtime, API key invalidation, order book manipulation, exchange maintenance windows, or exchange insolvency.
        </p>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Subscriptions, Auto-Renewal & Refunds" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Paid software plans (Pro, Enterprise, Institutional) are billed on a recurring subscription basis (monthly or annually):
        </p>
        <div className="space-y-3">
          <Li><strong className="text-foreground-200 font-medium">Auto-Renewal:</strong> Subscriptions automatically renew at the end of each billing cycle unless cancelled prior to the renewal date via your Account Billing dashboard.</Li>
          <Li><strong className="text-foreground-200 font-medium">Cancellation:</strong> Cancellation terminates future recurring charges while preserving plan access until the conclusion of the active paid period.</Li>
          <Li><strong className="text-foreground-200 font-medium">Refund Policy:</strong> Subscription fees are non-refundable except where mandated by statutory consumer protection laws in your local jurisdiction.</Li>
        </div>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="Prohibited Use & Security Abuse Policy" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Users are strictly prohibited from engaging in any of the following activities on the Platform:
        </p>
        <div className="space-y-3">
          <Li>Reverse engineering, decompiling, or attempting to extract source code from Solid Strategy backend execution clusters or AI prompt pipelines.</Li>
          <Li>Executing Denial of Service (DDoS) attacks, automated rate abuse, or brute-force requests against platform REST/WebSocket endpoints.</Li>
          <Li>Deploying trading algorithms intended to facilitate wash trading, spoofing, front-running, or illegal cryptocurrency market manipulation.</Li>
          <Li>Sharing account credentials, reselling platform access, or bypassing subscription plan limits through unauthorized multi-account scripting.</Li>
        </div>
      </section>

      <section id="sec-11" className="scroll-mt-32">
        <SH num="11" title="Intellectual Property & Brand Ownership" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          All website designs, branding elements, software codebases, backtest engine algorithms, UI graphics, logos, and technical documentation are the exclusive intellectual property of Solid Strategy Technologies Unattributed copying, reproduction, or redistribution is strictly prohibited under international copyright laws.
        </p>
      </section>

      <section id="sec-12" className="scroll-mt-32">
        <SH num="12" title="Disclaimer of Warranties (As-Is Provision)" />
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 text-xs text-foreground-400 leading-relaxed uppercase tracking-wider">
          THE PLATFORM, AI STRATEGY BUILDER, BACKTEST ENGINE, AND AUTOMATED EXECUTION TOOLS ARE PROVIDED ON AN "AS-IS" AND "AS-AVAILABLE" BASIS WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED. SOLID STRATEGY DISCLAIMS ALL WARRANTIES, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT, AND UNINTERRUPTED SERVER UPTIME.
        </div>
      </section>

      <section id="sec-13" className="scroll-mt-32">
        <SH num="13" title="Limitation of Financial Liability" />
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 hover:border-primary-500/20 transition-all duration-300 text-xs text-foreground-400 leading-relaxed uppercase tracking-wider space-y-2">
          <p>TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, SOLID STRATEGY TECHNOLOGIES LTD., ITS DIRECTORS, EMPLOYEES, AFFILIATES, OR AGENTS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOSS OF TRADING PROFITS, CAPITAL LOSS, LIQUIDATION LOSS, EXCHANGE FAILURE, OR DATA LOSS.</p>
          <p>OUR TOTAL AGGREGATE LIABILITY ARISING FROM OR RELATING TO THIS AGREEMENT SHALL NOT EXCEED THE TOTAL SUBSCRIPTION FEES PAID BY YOU TO SOLID STRATEGY IN THE SIX (6) MONTHS PRECEDING THE CLAIM.</p>
        </div>
      </section>

      <section id="sec-14" className="scroll-mt-32">
        <SH num="14" title="User Indemnification & Defense Obligations" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          You agree to defend, indemnify, and hold harmless Solid Strategy Technologies, its officers, directors, employees, and agents from and against any third-party claims, losses, liabilities, damages, regulatory fines, or legal expenses arising out of your breach of this Agreement, your live trading activity, or your violation of third-party rights.
        </p>
      </section>

      <section id="sec-15" className="scroll-mt-32">
        <SH num="15" title="Export Control & International Compliance" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          You agree to comply with all applicable international export control laws and trade embargoes. You represent that you are not accessing the Platform from any restricted territory or listed on any government denied-party list.
        </p>
      </section>

      <section id="sec-16" className="scroll-mt-32">
        <SH num="16" title="Binding Arbitration & Class Action Waiver" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Any dispute, controversy, or claim arising out of or relating to this Agreement or platform usage shall be settled through binding individual arbitration under the Rules of Arbitration of the International Chamber of Commerce (ICC).
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          <strong className="text-foreground-200 font-semibold">Class Action Waiver:</strong> YOU AGREE THAT ALL DISPUTES MUST BE RESOLVED ON AN INDIVIDUAL BASIS AND WAIVE ANY RIGHT TO COMMENCE OR PARTICIPATE IN ANY CLASS ACTION, COLLECTIVE SUIT, OR REPRESENTATIVE PROCEEDING AGAINST SOLID STRATEGY.
        </p>
      </section>

      <section id="sec-17" className="scroll-mt-32">
        <SH num="17" title="Governing Law & Forum Selection" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          This Agreement shall be governed by and construed in accordance with the laws of the Commercial Chancery Jurisdiction, without giving effect to conflict of law principles. Any legal proceedings not subject to arbitration shall be conducted exclusively in competent courts within the governing jurisdiction.
        </p>
      </section>

      <section id="sec-18" className="scroll-mt-32">
        <SH num="18" title="Force Majeure & Technical Interruptions" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy is not liable for delay or failure in performance resulting from causes beyond reasonable control, including acts of God, war, terrorism, cyberattacks, power failures, exchange API blackouts, telecom outages, or government regulatory actions.
        </p>
      </section>

      <section id="sec-19" className="scroll-mt-32">
        <SH num="19" title="Amendments & Severability" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          We reserve the right to modify this Agreement at any time. Material revisions will be communicated via email or dashboard notification at least fourteen (14) days prior to taking effect. Continued platform usage following effective date constitutes acceptance of modified terms. If any provision is deemed unenforceable, remaining provisions remain in full effect.
        </p>
      </section>

      <section id="sec-20" className="scroll-mt-32">
        <SH num="20" title="Formal Legal Contact & Notices" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For formal legal correspondence, statutory notices, or contractual inquiries:
        </p>
        <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-1.5 hover:border-primary-500/20 transition-all duration-300">
          <p className="font-semibold text-foreground-200">Solid Strategy Technologies — Legal & Compliance Department</p>
          <a href="mailto:legal@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors block">legal@solid-strategy.com</a>
          <a href="mailto:privacy@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors block">privacy@solid-strategy.com</a>
          <p className="text-foreground-500 pt-1">Response SLA: within 24–48 business hours</p>
        </div>
      </section>
    </LegalLayout>
  );
}
