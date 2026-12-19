import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Copy-Trading Automated Signal Mirroring Mechanics' },
  { id: 'sec-2', title: '2. Independent Signal Provider Non-Fiduciary Status' },
  { id: 'sec-3', title: '3. Order Dispatch Latency & Proportional Capital Sizing' },
  { id: 'sec-4', title: '4. Mandatory Subscriber Risk Limits & Stop-Loss Safeguards' },
  { id: 'sec-5', title: '5. Slippage Discrepancies During Market Volatility Events' },
  { id: 'sec-6', title: '6. High-Water Mark Performance Fee Calculations' },
  { id: 'sec-7', title: '7. Unlinking Protocols & Instant Disconnection Rights' },
  { id: 'sec-8', title: '8. Copy-Trading Support & Risk Operations Contact' },
];

export default function CopyTradingTermsPage() {
  return (
    <LegalLayout
      title="Copy-Trading Terms"
      subtitle="Exhaustive legal terms governing automated trade signal mirroring, signal provider non-fiduciary status, proportional capital sizing models, high-water mark performance fees, and mandatory subscriber stop-loss controls."
      lastUpdated="August 1, 2026"
      readTime="12 min"
      icon="ri-user-shared-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        Copy-Trading Risk Disclosure — Mirroring automated trades involves substantial financial risk. Signal providers are independent quantitative traders, not licensed investment advisors.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Copy-Trading Automated Signal Mirroring Mechanics" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The Solid Strategy Copy-Trading framework allows platform subscribers ("Followers") to connect their exchange accounts and automatically mirror trade execution signals emitted by verified master strategy creators ("Signal Providers") in real time.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          When a Signal Provider's bot generates an entry or exit signal, our dispatch microservices instantly calculate proportional position sizing for each copying Follower and route signed order API requests directly to each Follower's connected exchange account.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Independent Signal Provider Non-Fiduciary Status" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Signal Providers operate as independent quantitative traders and third-party software creators. They are not employees, agents, financial advisors, portfolio managers, or fiduciaries of Solid Strategy or copying Followers.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Historical win rates, strategy return metrics, and provider badges published on the Copy-Trading leaderboard do not constitute financial advice or guarantees of future performance.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Order Dispatch Latency &amp; Proportional Capital Sizing" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Order sizes dispatched to Follower exchange accounts are calculated proportionally based on the Follower's allocated copy capital relative to the Signal Provider's master portfolio equity.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Microsecond latency differences between the master trade signal and follower order fills may occur due to network routing, exchange API rate limits, or differing VIP fee tiers on the exchange.
        </p>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Mandatory Subscriber Risk Limits &amp; Stop-Loss Safeguards" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To protect capital against adverse market moves, Followers maintain 100% control over personal risk controls:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">Max Drawdown Circuit Breaker:</strong> Set an automatic threshold (e.g. 10% max portfolio drawdown) that instantly disconnects copy-trading if breached.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Max Position Size Caps:</strong> Enforce dollar caps on individual position allocations regardless of master order size.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Leverage Ceiling Controls:</strong> Restrict maximum allowable leverage (e.g. cap at 5x leverage) independent of the master account.</Li>
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Slippage Discrepancies During Market Volatility Events" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          During periods of extreme market volatility or order book illiquidity, Follower order fills may experience price slippage relative to the lead manager's execution price. Solid Strategy is not liable for slippage variance occurring on exchange order books.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="High-Water Mark Performance Fee Calculations" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Where applicable, Signal Provider profit-sharing fees are calculated strictly using a High-Water Mark (HWM) methodology. Performance fees are deducted only when net trading profits exceed the previous historical peak equity level, protecting Followers from paying fees on recovered drawdown capital.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Unlinking Protocols &amp; Instant Disconnection Rights" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Followers may pause or disconnect from a Signal Provider at any time with one click. Upon unlinking, users choose whether to immediately market-close active copy positions or allow existing open orders to run to strategy exit points.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Copy-Trading Support &amp; Risk Operations Contact" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          For technical assistance with copy-trading allocations or risk settings, contact:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Copy-Trading Risk &amp; Support Operations</p>
          <a href="mailto:copy-trading@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm">copy-trading@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
