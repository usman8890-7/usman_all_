import LegalLayout, { TOCItem } from './components/LegalLayout';
import { SH, Li } from './components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Executive Non-Custodial Architecture Declaration' },
  { id: 'sec-2', title: '2. Capital Isolation & Exchange Balance Boundaries' },
  { id: 'sec-3', title: '3. Zero-Withdrawal API Permission Scopes & Enforcement' },
  { id: 'sec-4', title: '4. Direct REST & WebSocket Order Dispatch Mechanics' },
  { id: 'sec-5', title: '5. Hardware Security Module (HSM) Vault Key Encryption' },
  { id: 'sec-6', title: '6. User Autonomous Controls, Emergency Kill-Switch & Key Revocation' },
  { id: 'sec-7', title: '7. Counterparty Risk, Insolvency & Exchange Isolation' },
  { id: 'sec-8', title: '8. Real-Time Telemetry Audit & Automated Key Invalidation' },
  { id: 'sec-9', title: '9. Global Regulatory Compliance & Non-Money Transmitter Status' },
  { id: 'sec-10', title: '10. Contact Vault Operations & Security Compliance' },
];

export default function NonCustodialGuaranteePage() {
  return (
    <LegalLayout
      title="Non-Custodial Guarantee"
      subtitle="Exhaustive statutory breakdown of Solid Strategy's non-custodial software architecture, zero-withdrawal API enforcement rules, hardware vault encryption, and institutional capital isolation protocols."
      lastUpdated="August 1, 2026"
      readTime="18 min"
      icon="ri-safe-2-line"
      toc={TOC}
    >
      <div className="mb-8 p-5 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs text-foreground-300 leading-relaxed uppercase tracking-wider font-semibold">
        Statutory Non-Custodial Declaration — Solid Strategy is a pure software automation layer. We never solicit, hold, pool, clear, transfer, or maintain custody over any cryptocurrency, digital assets, or fiat balances under any circumstances.
      </div>

      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Executive Non-Custodial Architecture Declaration" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy Technologies ("Solid Strategy", "we", "us", or "our") operates strictly and exclusively as a provider of non-custodial quantitative software tools, automated trade signal routing microservices, natural language AI strategy compilers, and visual backtesting suites. At no point during account creation, API key registration, strategy formulation, backtest modeling, or live automated bot execution does Solid Strategy take possession, custody, ownership, control, or discretionary asset management over any cryptocurrency, fiat currency, stablecoins, or financial assets belonging to platform subscribers.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          All monetary balances, spot holdings, margin reserves, derivatives positions, and trading capital utilized by or connected to Solid Strategy services remain strictly deposited inside your private, individual accounts at third-party cryptocurrency exchanges (such as Binance, Bybit, OKX, KuCoin, Kraken, and Coinbase). Our platform functions purely as an autonomous, high-frequency software instruction relay that converts your predefined strategy rules into HMAC-SHA256 signed REST and WebSocket trade execution payloads dispatched directly to your host exchange's API matching engine.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Because Solid Strategy does not maintain central deposit wallets, clearinghouses, omnibus accounts, or internal settlement ledgers, your funds are never commingled with platform operational reserves, liquidity provider pools, or other subscribers' capital. Your assets remain continuously protected under the native security infrastructure, cold storage protocols, and regulatory safeguards of your chosen exchange partner.
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Capital Isolation &amp; Exchange Balance Boundaries" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          The core engineering foundation of Solid Strategy is built around absolute capital isolation. Unlike custodial fund managers, quantitative hedge funds, or centralized investment platforms, Solid Strategy does not maintain hot wallets, cold storage vaults, clearing settlement ledgers, or customer deposit address networks.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-5">
          When you execute automated bots on Solid Strategy, your trading capital never leaves your exchange account. The execution engine operates across isolated, ephemeral microservices that process market telemetry and dispatch order payloads without possessing discretionary transfer authority over underlying exchange balances.
        </p>

        {/* Technical Architecture Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-background-200/50 mb-6">
          <table className="w-full text-left text-xs text-foreground-400">
            <thead className="bg-background-100/80 text-foreground-200 uppercase text-[10px] tracking-wider font-semibold">
              <tr>
                <th className="p-4">Architecture Layer</th>
                <th className="p-4">Solid Strategy Model</th>
                <th className="p-4">Custodial Asset Manager Model</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200/40 bg-background-50/50">
              <tr>
                <td className="p-4 font-semibold text-foreground-100">Asset Custody</td>
                <td className="p-4 text-emerald-400 font-medium">100% Non-Custodial (Your Exchange)</td>
                <td className="p-4 text-foreground-400">Custodial Deposit Wallets</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-foreground-100">Fund Movement</td>
                <td className="p-4 text-emerald-400 font-medium">Zero-Withdrawal Cryptographic Enforcement</td>
                <td className="p-4 text-foreground-400">Full Transfer &amp; Withdrawal Control</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-foreground-100">Capital Isolation</td>
                <td className="p-4 text-emerald-400 font-medium">Isolated Exchange Accounts (No Commingling)</td>
                <td className="p-4 text-foreground-400">Commingled Customer Omnibus Accounts</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-foreground-100">Order Routing</td>
                <td className="p-4 text-emerald-400 font-medium">Direct API Dispatch to Exchange Matching Engine</td>
                <td className="p-4 text-foreground-400">Internal Order Matching &amp; Clearing</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Zero-Withdrawal API Permission Scopes &amp; Enforcement" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          To connect your cryptocurrency exchange account to Solid Strategy, you create API key credentials directly within your exchange's security control panel. Solid Strategy strictly enforces a non-negotiable <strong className="text-foreground-200 font-semibold">Zero-Withdrawal Enforcement Policy</strong> across all supported exchange integrations:
        </p>
        <div className="space-y-4 mb-5">
          <Li><strong className="text-foreground-200 font-semibold">Mandatory Scope Restrictions:</strong> API key pairs submitted to Solid Strategy must be granted <strong className="text-foreground-200 font-semibold">Read &amp; Spot/Futures Trading permissions only</strong>. Under no circumstances should withdrawal, internal transfer, master-sub account transfer, or address whitelisting permissions be enabled.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Automated Scope Validation:</strong> Our API gateway performs real-time permission introspection upon key submission. If a submitted key contains withdrawal or asset movement capabilities, the key is immediately rejected and unlinked from the database.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Continuous Scope Polling:</strong> Active API keys are continuously audited every 60 minutes. If an existing key's permissions are altered on the exchange to include withdrawal access, Solid Strategy immediately revokes the key, invalidates token session access, and halts all active bot nodes.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Cryptographic Asset Immunity:</strong> Because withdrawal capabilities are restricted at the host exchange level, asset exfiltration from your account is cryptographically impossible through our software, providing complete immunity against unauthorized transfers even in theoretical security incidents.</Li>
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Direct REST &amp; WebSocket Order Dispatch Mechanics" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          When an automated strategy or AI node generates an entry or exit signal based on real-time market data, the Solid Strategy execution engine constructs signed HMAC-SHA256 REST API or WebSocket payloads formatted specifically for your exchange's REST API endpoint.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          These order payloads contain precise trading directives (such as limit order pricing, stop-loss triggers, position sizing, and leverage parameters) and are dispatched directly to the exchange matching engine via secure TLS 1.3 channels. Solid Strategy never acts as an intermediary counterparty or internal market maker; every order is matched and filled directly on the exchange order book.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Hardware Security Module (HSM) Vault Key Encryption" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Exchange API Key secrets uploaded by users are stored inside isolated Hardware Security Modules (HSMs) leveraging envelope encryption standards (AES-256-GCM at rest). Key derivation functions incorporate per-user PBKDF2 salt stretching with high iteration counts to prevent offline brute-force attacks.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Decryption keys reside strictly within ephemeral enclave memory during the payload signing window (sub-15ms) and are immediately scrubbed following request dispatch. Plaintext API secrets are never written to disk, exposed in administrative databases, or stored in application log files.
        </p>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="User Autonomous Controls, Emergency Kill-Switch &amp; Key Revocation" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Subscribers maintain total operational sovereignty over all active bots, positions, and connected accounts. At any point in time, you can instantly terminate bot execution and revoke access through multiple independent safeguards:
        </p>
        <div className="space-y-4 mb-4">
          <Li><strong className="text-foreground-200 font-semibold">One-Click Emergency Kill-Switch:</strong> An accessible master kill-switch inside the Solid Strategy dashboard immediately cancels all open orders across connected exchanges and pauses node dispatch in sub-second time.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Exchange API Key Deletion:</strong> Deleting or disabling your API key directly on your host exchange security page instantly voids all software access permissions, rendering any pending bot signals completely powerless.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Manual Exchange Intervention:</strong> Because trades execute on your personal exchange account, you can manually close positions, cancel orders, or adjust stop-loss orders directly on your exchange mobile app or web interface at any time.</Li>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Counterparty Risk, Insolvency &amp; Exchange Isolation" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Because Solid Strategy does not take custody of assets, it does not assume counterparty risk for exchange insolvency, bank runs, liquidity freezes, withdrawal halts, or regulatory enforcement actions imposed against third-party exchanges.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          In the event that a third-party cryptocurrency exchange experiences technical outages or financial restructuring, your assets remain strictly subject to that exchange's terms of service and regulatory jurisdiction. Solid Strategy is not liable for exchange-side operational failures or asset lockups.
        </p>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Real-Time Telemetry Audit &amp; Automated Key Invalidation" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy maintains continuous security telemetry monitoring all active execution bridges. If an API key exhibits abnormal response codes (such as HTTP 401 Unauthorized or HTTP 403 Forbidden), IP restriction mismatches, or unexpected permission alterations, the platform automatically flags the connection, unlinks the key, and dispatches urgent email/SMS alerts to the user.
        </p>
      </section>

      <section id="sec-9" className="scroll-mt-32">
        <SH num="09" title="Global Regulatory Compliance &amp; Non-Money Transmitter Status" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Under guidance issued by global financial regulators (including FinCEN in the United States and MiCA in the European Union), providers of non-custodial software tools that do not accept, hold, transfer, or settle client funds are exempt from money transmitter, money services business (MSB), and virtual asset custodian registration requirements.
        </p>
        <p className="text-sm text-foreground-400 leading-relaxed">
          Solid Strategy acts exclusively as a technology service provider. We do not provide banking, currency exchange, brokerage, asset management, or fiduciary custodian services.
        </p>
      </section>

      <section id="sec-10" className="scroll-mt-32">
        <SH num="10" title="Contact Vault Operations &amp; Security Compliance" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          If you require technical verification of our non-custodial API architecture, audit logs, or hardware vault key security standards, please reach out to our security compliance office:
        </p>
        <div className="p-6 rounded-2xl border border-background-200/50 bg-background-100/50 text-xs space-y-2">
          <p className="font-bold text-foreground-100 text-sm font-heading">Solid Strategy Technologies — Vault Security &amp; Compliance</p>
          <p className="text-foreground-400">Corporate Registration &amp; Jurisdiction Filing — <span className="text-primary-400 font-semibold">Coming Soon</span></p>
          <a href="mailto:security@solid-strategy.com" className="text-primary-400 hover:text-primary-300 font-semibold transition-colors block text-sm font-mono">security@solid-strategy.com</a>
        </div>
      </section>
    </LegalLayout>
  );
}
