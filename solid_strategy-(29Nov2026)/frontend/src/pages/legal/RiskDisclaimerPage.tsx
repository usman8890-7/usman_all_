import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li, NumLi } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Statutory Risk Disclosure & Scope' },
  { id: 'sec-2', title: '2. No Guaranteed Returns & Past Performance Disclaimer' },
  { id: 'sec-3', title: '3. Backtest Simulation vs Live Order Gap' },
  { id: 'sec-4', title: '4. Cryptocurrency Volatility & Liquidity Warning' },
  { id: 'sec-5', title: '5. Futures, Margin Leverage & Liquidation Risk' },
  { id: 'sec-6', title: '6. Exchange Counterparty & Insolvency Risk' },
  { id: 'sec-7', title: '7. Automated Execution Slippage & Latency Gaps' },
  { id: 'sec-8', title: '8. Regulatory Restrictions & Jurisdictional Changes' },
  { id: 'sec-9', title: '9. Software Bugs, System Failures & Node Downtime' },
  { id: 'sec-10', title: '10. Total Capital Loss Acknowledgment' },
  { id: 'sec-11', title: '11. Emergency Kill-Switch SOP & Risk Guidelines' },
  { id: 'sec-12', title: '12. Investor Suitability & Self-Assessment' },
];

export default function RiskDisclaimerPage() {
  return (
    <LegalLayout
      title="Risk Disclaimer"
      subtitle="Statutory warnings and disclosures concerning cryptocurrency market volatility, automated bot execution risks, leverage liquidation, backtest limitations, and emergency safety procedures."
      lastUpdated="August 1, 2026"
      readTime="11 min"
      icon="ri-error-warning-line"
      toc={TOC}
    >
      {/* High Risk Notice */}
      <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 text-xs text-foreground-400 leading-relaxed hover:border-red-500/30 transition-all duration-300">
        <strong className="text-foreground-200 font-semibold block mb-1">High Risk Warning:</strong>
        Trading cryptocurrencies with automated algorithmic bots involves substantial risk of financial loss and is not appropriate for all investors. Read all sections carefully before connecting API keys or deploying automated trading bots.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Statutory Risk Disclosure & Scope" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-3">
          This Risk Disclaimer is a statutory disclosure provided by Solid Strategy Technologies in compliance with applicable financial regulations, consumer protection legislation, and platform Terms of Service obligations. By accessing and using Solid Strategy, you acknowledge you have reviewed and understood all disclosures contained herein.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="No Guaranteed Returns & Past Performance Disclaimer" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy makes no representation, warranty, or guarantee that use of our platform or any trading strategy configured therein will generate profitable results. Past backtest performance, positive historical simulations, or AI-generated strategy recommendations do not guarantee future live trading outcomes.
        </p>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Backtest Simulation vs Live Order Gap" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Historical backtest simulations are inherently limited by theoretical modeling assumptions:
        </p>
        <div className="space-y-3">
          <Li>Backtest order fills assume instant execution — real markets experience latency, partial fills, and spread costs.</Li>
          <Li>Historical data may contain survivor bias, missing data gaps, or exchange-specific order book discrepancies.</Li>
          <Li>Market regime changes (bull/bear transitions, flash crashes, liquidity crises) cannot be fully simulated.</Li>
          <Li>Tax, exchange fee recalculations, and funding rates may differ significantly in live execution.</Li>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Cryptocurrency Volatility & Liquidity Warning" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Cryptocurrency markets are highly speculative and extremely volatile. Digital asset prices can drop 50–90% in short periods without warning. Regulatory announcements, exchange hacks, protocol failures, or macroeconomic events may cause sudden and irreversible capital loss.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Futures, Margin Leverage & Liquidation Risk" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          If your configured strategy utilizes leveraged futures or margin positions, you may lose more than your initial capital allocation. Leveraged positions can be liquidated automatically by the exchange if margin maintenance requirements are not met. Solid Strategy does not control or prevent exchange-initiated liquidations.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Exchange Counterparty & Insolvency Risk" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy connects to third-party exchanges via API. We are not responsible for exchange insolvency, withdrawal freezes, regulatory shutdowns, API outages, or order matching failures on third-party trading venues. You assume full counterparty risk for assets held on connected exchanges.
        </p>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Automated Execution Slippage & Latency Gaps" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Automated bot execution is subject to real-time market slippage, where the actual fill price may differ materially from the expected trigger price. Factors include order book depth, trading volume, exchange API latency, and network congestion.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Regulatory Restrictions & Jurisdictional Changes" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Cryptocurrency trading regulations vary significantly across jurisdictions. It is your sole responsibility to ensure that your use of Solid Strategy complies with local financial laws, reporting requirements, and any restrictions applicable to automated algorithmic trading in your country of residence.
        </p>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Software Bugs, System Failures & Node Downtime" />
        <p className="text-sm text-foreground-400 leading-relaxed">
          Automated trading software may experience bugs, server downtime, network disconnections, or unexpected behavior. While we implement rigorous quality assurance and safety auto-pause systems, no software is immune to failure. Technology risks may result in missed trade entries, duplicate orders, or incomplete position exits.
        </p>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="Total Capital Loss Acknowledgment" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          You acknowledge and accept that:
        </p>
        <div className="space-y-3">
          <Li>You may lose your entire invested capital when trading volatile cryptocurrency assets.</Li>
          <Li>You will not invest capital that you cannot afford to lose under any circumstances.</Li>
          <Li>You have conducted your own due diligence and sought independent financial advice where appropriate.</Li>
        </div>
      </section>

      <section id="sec-11" className="scroll-mt-32">
        <SH num="11" title="Emergency Kill-Switch SOP & Risk Guidelines" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          In case of abnormal bot behavior, follow this emergency SOP immediately:
        </p>
        <div className="space-y-3">
          <NumLi num={1}>Immediately pause the bot via the Solid Strategy dashboard Bot Control panel.</NumLi>
          <NumLi num={2}>Log into your exchange directly and cancel any open orders manually.</NumLi>
          <NumLi num={3}>Revoke or temporarily disable the API key associated with Solid Strategy on your exchange.</NumLi>
          <NumLi num={4}>Contact <a href="mailto:support@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors underline underline-offset-2">support@solid-strategy.com</a> with your account ID and timestamp of the incident.</NumLi>
          <NumLi num={5}>Do not re-enable the bot until the root cause has been investigated and resolved.</NumLi>
        </div>
      </section>

      <section id="sec-12" className="scroll-mt-32">
        <SH num="12" title="Investor Suitability & Self-Assessment" />
        <p className="text-sm text-foreground-400 leading-relaxed font-normal">
          Automated cryptocurrency trading is suited only for individuals with a high risk tolerance, sound financial standing, and sufficient understanding of technical trading concepts. If you are uncertain whether this platform is appropriate for your circumstances, we strongly recommend seeking professional independent financial or legal advice. For legal inquiries contact{' '}
          <a href="mailto:legal@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-medium transition-colors underline underline-offset-2">
            legal@solid-strategy.com
          </a>.
        </p>
      </section>
    </LegalLayout>
  );
}
