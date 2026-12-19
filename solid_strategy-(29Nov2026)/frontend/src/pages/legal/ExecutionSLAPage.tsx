import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Service Level Agreement Objectives & Institutional Scope' },
  { id: 'sec-2', title: '2. Sub-15ms Signal Dispatch Latency Benchmarks' },
  { id: 'sec-3', title: '3. 99.9% Platform Uptime Commitment & Availability' },
  { id: 'sec-4', title: '4. Exchange API Rate Limiting & WebSocket Sockets' },
  { id: 'sec-5', title: '5. Safety Auto-Pause & Emergency System Circuit Breakers' },
  { id: 'sec-6', title: '6. Scheduled Maintenance Windows & Deployment Protocols' },
  { id: 'sec-7', title: '7. Force Majeure & Third-Party Exchange Outage Exclusions' },
  { id: 'sec-8', title: '8. Real-Time Telemetry Audit & Support Contact' },
];

export default function ExecutionSLAPage() {
  return (
    <LegalLayout
      title="Automated Execution SLA"
      subtitle="Institutional Service Level Agreement governing quantitative trade signal dispatch latency, 99.9% platform uptime commitments, rate-limit protection, and automated circuit breakers."
      lastUpdated="August 1, 2026"
      readTime="12 min"
      icon="ri-rocket-2-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        Execution Reliability Guarantee — High-frequency infrastructure co-located in AWS financial data centers with 99.9% target uptime and sub-15ms signal processing.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Service Level Agreement Objectives &amp; Institutional Scope" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          This Automated Execution Service Level Agreement (SLA) establishes the technical performance standards, order dispatch latency targets, uptime commitments, and failover recovery protocols provided by Solid Strategy to subscribers operating automated bot nodes across connected cryptocurrency exchanges.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy maintains institutional-grade cloud infrastructure engineered to process real-time market data ticks, evaluate strategy conditions, and dispatch HMAC-SHA256 signed order payloads to third-party exchanges with minimal latency and high uptime.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Sub-15ms Signal Dispatch Latency Benchmarks" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our execution engine microservices are deployed within dedicated AWS financial data centers co-located in physical proximity to major cryptocurrency exchange gateway nodes (AWS Tokyo for Binance/Bybit, AWS Frankfurt for OKX/KuCoin, and AWS US-East for Coinbase/Kraken).
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          Under normal network conditions, the internal processing latency from market trigger event receipt to signed API payload dispatch is targeted at <strong className="text-foreground-200 font-semibold">less than 15 milliseconds</strong>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          {[
            { icon: 'ri-speed-line', label: 'Sub-15ms Processing', sub: 'Internal signal dispatch processing' },
            { icon: 'ri-cloud-line', label: 'Co-Located AWS Edge', sub: 'Direct proximity to exchange matching engines' },
            { icon: 'ri-rfid-line', label: 'Persistent WebSockets', sub: 'Real-time order state streaming' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-center">
              <i className={`${item.icon} text-xl text-foreground-300 mb-2 block`} />
              <span className="block text-sm font-semibold text-foreground-200 mb-1">{item.label}</span>
              <span className="text-xs text-foreground-500">{item.sub}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="99.9% Platform Uptime Commitment &amp; Availability" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy commits to maintaining a <strong className="text-foreground-200 font-semibold">99.9% operational uptime target per calendar month</strong> across core execution services, including signal routing nodes, WebSocket listeners, and database ledgers.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          In the event of infrastructure component failures, automated failover systems instantly route strategy execution tasks to hot standby backup instances without interrupting live bot tracking.
        </p>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Exchange API Rate Limiting &amp; WebSocket Sockets" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To prevent connected exchange API keys from incurring HTTP 429/418 rate limit penalties or temporary IP bans, our gateway microservices implement adaptive token-bucket rate limiting tailored to each exchange's published rate-limit tiers.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Order dispatches are dynamically queued and paced to guarantee compliance with exchange request weights while preserving rapid execution priority.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Safety Auto-Pause &amp; Emergency System Circuit Breakers" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To protect user accounts against abnormal exchange errors or extreme market volatility, Solid Strategy enforces automatic circuit breaker pause triggers:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Gateway Error Threshold:</strong> If an exchange API returns 5 consecutive HTTP 5xx server error responses within 60 seconds, the bot node automatically enters Safety Auto-Pause mode.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Insufficient Margin Safeguard:</strong> If an order attempt fails due to insufficient balance or leverage mismatch, execution pauses to prevent compounding rejection fees.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Slippage Limit Exceeded:</strong> If market spread expands beyond user-defined maximum slippage thresholds, trade dispatch is aborted.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Real-Time Notification Dispatch:</strong> Any circuit breaker trigger dispatches instant notifications via Email, Webhook, and Telegram.</Li>
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Scheduled Maintenance Windows &amp; Deployment Protocols" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          System upgrades and database optimizations are performed during low-volume market windows. Users are provided with at least 24 hours advance notice via platform notification banners and Telegram status channels.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Force Majeure &amp; Third-Party Exchange Outage Exclusions" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The 99.9% uptime target excludes downtime caused by third-party exchange matching engine freezes, API maintenance, blockchain network congestion, or global ISP connectivity failures outside Solid Strategy's direct infrastructure control.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Real-Time Telemetry Audit &amp; Support Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Live server uptime metrics and node response times are available at status.solid-strategy.com. For technical SLA inquiries, contact:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Infrastructure Operations &amp; DevOps</p>
          <a href="mailto:ops@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm">ops@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
