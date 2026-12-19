import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH, Li } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Integrated Cryptocurrency Exchanges' },
  { id: 'sec-2', title: '2. Technical API Bridge Specifications' },
  { id: 'sec-3', title: '3. Upcoming Global Stock Broker Partners' },
  { id: 'sec-4', title: '4. Halal Forex Broker Partnerships' },
  { id: 'sec-5', title: '5. Shariah-Certified Institutional Partners' },
  { id: 'sec-6', title: '6. Data & Infrastructure Providers' },
  { id: 'sec-7', title: '7. Liquidity & Market Maker Partners' },
  { id: 'sec-8', title: '8. Exchange Partnership Application' },
];

const EXCHANGES = [
  { name: 'Binance', type: 'Spot & Futures (USDT-M / COIN-M)', badge: 'REST V3 & WebSocket V3', status: 'Active Bridge', gateway: 'AWS Tokyo', latency: '8ms WS' },
  { name: 'Bybit', type: 'Unified Trading Account (UTA)', badge: 'V5 Unified API', status: 'Active Bridge', gateway: 'AWS Tokyo', latency: '9ms WS' },
  { name: 'OKX', type: 'Spot, Perpetual Swap & Options', badge: 'V5 REST & WebSocket', status: 'Active Bridge', gateway: 'AWS Frankfurt', latency: '14ms WS' },
  { name: 'KuCoin', type: 'Spot & Futures — Level 3 OB', badge: 'KuCoin API v2 + WS', status: 'Active Bridge', gateway: 'AWS Frankfurt', latency: '15ms WS' },
  { name: 'Kraken', type: 'Futures & Spot', badge: 'WebSocket Pro', status: 'Active Bridge', gateway: 'AWS US-East', latency: '18ms WS' },
  { name: 'Coinbase Advanced', type: 'REST Cloud API', badge: 'Advanced Trade API', status: 'Active Bridge', gateway: 'AWS US-East', latency: '19ms WS' },
];

const FUTURE_BROKERS = [
  { name: 'Interactive Brokers (IBKR)', type: 'Global Multi-Asset', markets: 'US, EU, UK, HK, SG, AU stocks + Forex', eta: 'Q2 2027', badge: 'TWS API' },
  { name: 'Alpaca Markets', type: 'US Equities & Crypto', markets: 'NYSE, NASDAQ, US crypto markets', eta: 'Q2 2027', badge: 'Alpaca API v2' },
  { name: 'Saxo Bank', type: 'Global Multi-Asset', markets: '40+ country stock exchanges, Forex, bonds', eta: 'Q3 2027', badge: 'OpenAPI' },
  { name: 'TD Ameritrade / Schwab', type: 'US Equities', markets: 'NYSE, NASDAQ, OTC markets', eta: 'Q3 2027', badge: 'thinkorswim API' },
  { name: 'Tadawul / Saudi Exchange', type: 'GCC Equities', markets: 'Saudi Arabia stock market (Shariah stocks)', eta: 'Q4 2027', badge: 'DMA API' },
  { name: 'PSX (Pakistan)', type: 'South Asia Equities', markets: 'Pakistan Stock Exchange equity market', eta: 'Q4 2027', badge: 'PSX API' },
  { name: 'NSE / BSE India', type: 'South Asia Equities', markets: 'Indian equity markets (NSE + BSE)', eta: 'Q4 2027', badge: 'NSE API' },
  { name: 'DFM / ADX UAE', type: 'GCC Equities', markets: 'Dubai & Abu Dhabi financial markets', eta: '2028', badge: 'DIFC API' },
];

const HALAL_FOREX_PARTNERS = [
  { name: 'Islamic Forex Brokers (TBD)', desc: 'Partnering with Shariah-certified Forex brokers offering Islamic (swap-free) accounts for rolling spot Forex trading without overnight interest charges.', status: 'In Negotiation' },
  { name: 'GCC Regulated Currency Platforms', desc: 'Central Bank UAE and Saudi Arabian Monetary Authority (SAMA) regulated Forex platforms offering compliant currency trading infrastructure.', status: 'Research Phase' },
  { name: 'FCA/DFSA Regulated Islamic Accounts', desc: 'UK FCA and Dubai DFSA regulated brokers with certified Islamic account structures for European and Middle Eastern client bases.', status: 'Research Phase' },
];

export default function PartnersPage() {
  return (
    <LegalLayout
      title="Exchange Partners & Ecosystem"
      subtitle="Active cryptocurrency exchange bridges, upcoming global stock broker integrations, Shariah-certified broker partnerships, halal Forex provider roadmap, and institutional data infrastructure providers."
      lastUpdated="August 7, 2026"
      readTime="8 min"
      icon="ri-hand-coin-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Integrated Cryptocurrency Exchanges" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy connects directly to major cryptocurrency exchange matching engines via institutional-grade, co-located low-latency API bridges. All trading executes on your personal exchange account with zero asset intermediation.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
          {EXCHANGES.map((ex) => (
            <div key={ex.name} className="p-5 rounded-2xl border border-background-200/50 bg-background-100/50 space-y-3 shadow-md hover:border-primary-500/20 transition-all">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground-50 font-heading">{ex.name}</h3>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-accent-500/10 text-accent-400 border border-accent-500/20">
                  {ex.status}
                </span>
              </div>
              <p className="text-xs text-foreground-400">{ex.type}</p>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-background-200/30">
                <div>
                  <p className="text-[10px] text-foreground-500">Protocol</p>
                  <p className="text-[11px] font-mono font-bold text-foreground-300">{ex.badge}</p>
                </div>
                <div>
                  <p className="text-[10px] text-foreground-500">Gateway</p>
                  <p className="text-[11px] font-mono font-bold text-foreground-300">{ex.gateway}</p>
                </div>
                <div>
                  <p className="text-[10px] text-foreground-500">WS Latency</p>
                  <p className="text-[11px] font-mono font-bold text-accent-400">{ex.latency}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Technical API Bridge Specifications" />
        <div className="space-y-3 my-4">
          <Li><strong className="text-foreground-200 font-semibold">Sub-15ms Latency:</strong> All order dispatch paths are co-located in AWS data centers adjacent to exchange matching nodes — Tokyo (Binance, Bybit), Frankfurt (OKX, KuCoin), and US-East (Coinbase, Kraken).</Li>
          <Li><strong className="text-foreground-200 font-semibold">Adaptive Rate Limit Queuing:</strong> Token bucket algorithms dynamically manage API call rates per exchange, preventing HTTP 429 penalties with intelligent retry backoff and WebSocket-first order routing.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Zero-Withdrawal Scope Enforcement:</strong> API gateway introspection rejects any key with withdrawal or fund transfer permissions before it can be registered — enforced at both REST and WebSocket connection layers.</Li>
          <Li><strong className="text-foreground-200 font-semibold">WebSocket Multiplexing:</strong> Persistent WebSocket connections serve multiple strategy subscriptions simultaneously — reducing connection overhead and maintaining real-time market data feeds without polling overhead.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Signed Order Payloads:</strong> Every order is cryptographically signed using the HSM-managed API secret before dispatch — the plaintext secret never leaves the enclave environment.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Circuit Breaker Protection:</strong> Exchange-side failures (5xx errors, WebSocket disconnects) trigger automatic safety pauses with open order audits before resuming strategy execution.</Li>
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="Upcoming Global Stock Broker Partners" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our 2027 expansion targets 30+ global stock exchanges through regulated broker API integrations. The goal is a single unified platform for automated equity trading across every major world market — including dedicated support for GCC markets (Saudi Arabia, UAE) and South Asian markets (Pakistan, India).
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {FUTURE_BROKERS.map((b) => (
            <div key={b.name} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2 hover:border-primary-500/20 transition-all">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground-50 font-heading leading-snug">{b.name}</h3>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-background-200/60 text-foreground-300 border border-background-200 shrink-0">
                  {b.eta}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-foreground-400">{b.type}</p>
              <p className="text-xs text-foreground-500">{b.markets}</p>
              <span className="text-[10px] font-mono text-foreground-500 bg-background-200/30 px-1.5 py-0.5 rounded">
                {b.badge}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 p-4 rounded-xl bg-primary-500/5 border border-primary-500/20 text-xs text-primary-300 leading-relaxed">
          <i className="ri-information-line mr-1.5 text-primary-400" />
          Global stock broker integrations are subject to regulatory requirements in each target jurisdiction. Available markets may vary based on user account location and applicable financial regulations.
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Halal Forex Broker Partnerships" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Our halal Forex service (planned Q3–Q4 2027) will partner with Shariah-certified brokers offering Islamic account structures — enabling rolling spot Forex trading without futures elements or overnight interest (swap) charges. We are currently in research and negotiation phases with prospective partners:
        </p>
        <div className="space-y-4 my-4">
          {HALAL_FOREX_PARTNERS.map((p) => (
            <div key={p.name} className="p-5 rounded-xl border border-secondary-500/20 bg-secondary-500/5 space-y-2 hover:border-secondary-500/30 transition-all">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground-50 font-heading">{p.name}</h3>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-secondary-500/15 text-secondary-400 border border-secondary-500/20">
                  {p.status}
                </span>
              </div>
              <p className="text-xs text-foreground-400 leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-foreground-500 leading-relaxed mt-2">
          Confirmed Shariah-certified Forex broker partnerships will be announced publicly once agreements are finalized. Follow our <a href="/resources/blog" className="text-primary-400 hover:underline">Trading Blog</a> for partner announcements.
        </p>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Shariah-Certified Institutional Partners" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          As we work toward 100% Shariah certification, we are building relationships with recognized Islamic finance advisory bodies, Shariah supervisory boards, and AAOIFI-affiliated institutions who will audit and certify our products and processes:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { title: 'AAOIFI (Accounting & Auditing Organization for Islamic Financial Institutions)', desc: 'The primary standard-setting body for Islamic finance. Pursuing AAOIFI-standard certification for our platform products.', status: 'Target Certifier' },
            { title: 'Shariah Supervisory Board (Planned)', desc: 'Formation of an independent Shariah Supervisory Board comprising recognized Islamic scholars to audit platform products and issue formal fatwa opinions.', status: 'In Formation' },
            { title: 'OIC Fiqh Academy', desc: 'The Organisation of Islamic Cooperation Fiqh Academy for scholarly opinions on modern financial instrument permissibility.', status: 'Reference Authority' },
            { title: 'DJIM (Dow Jones Islamic Market)', desc: 'Using DJIM screening methodologies for our upcoming halal stock screening engine — the global standard for Shariah-compliant equity screening.', status: 'Methodology Reference' },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-xl border border-secondary-500/15 bg-secondary-500/5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs font-bold text-foreground-100 font-heading leading-snug">{item.title}</h3>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-secondary-500/15 text-secondary-400 border border-secondary-500/20 shrink-0 whitespace-nowrap">
                  {item.status}
                </span>
              </div>
              <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Data & Infrastructure Providers" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Solid Strategy's infrastructure stack relies on best-in-class providers for hosting, security, market data, and operational reliability:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 my-4">
          {[
            { name: 'Amazon Web Services (AWS)', role: 'Multi-Region Cloud Infrastructure', desc: 'Tokyo, Frankfurt, and US-East regions for exchange-co-located execution nodes.' },
            { name: 'Cloudflare Enterprise', role: 'WAF & DDoS Protection', desc: 'Global enterprise Web Application Firewall and DDoS mitigation for all inbound traffic.' },
            { name: 'AWS CloudHSM', role: 'Hardware Security Modules', desc: 'Dedicated HSM clusters for AES-256-GCM API key vault encryption and signing enclaves.' },
            { name: 'PostgreSQL / Supabase', role: 'Primary Database Layer', desc: 'Managed PostgreSQL with row-level security, real-time subscriptions, and automated backups.' },
            { name: 'Historical Exchange Archives', role: 'Tick Backtest Data', desc: '5+ years of tick candlestick data archives for all supported exchanges — updated hourly.' },
            { name: 'VPS Hosting (Dedicated)', role: 'Application Hosting', desc: 'Dedicated VPS hosting with SSD storage, guaranteed resources, and 99.9% SLA uptime.' },
          ].map((p) => (
            <div key={p.name} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-1.5">
              <h3 className="text-xs font-bold text-foreground-100 font-heading">{p.name}</h3>
              <p className="text-[10px] font-semibold text-primary-400">{p.role}</p>
              <p className="text-[11px] text-foreground-400 leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Liquidity & Market Maker Partners" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          We collaborate with quantitative liquidity providers and institutional infrastructure vendors to ensure high fill rates and minimal order book slippage for automated strategy executions across all supported markets.
        </p>
        <div className="space-y-3 my-4">
          <Li><strong className="text-foreground-200 font-semibold">Institutional Market Maker Connectivity:</strong> Direct API pathways to institutional market makers on Binance, Bybit, and OKX providing deeper order book access and reduced slippage for large-size strategy executions.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Dark Pool Access (Planned 2027):</strong> Institutional dark pool access for equity strategies requiring large position execution without significant order book impact.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Smart Order Routing (SOR):</strong> Planned multi-venue Smart Order Routing for global equity markets — automatically splitting orders across venues to minimize market impact and optimize fill prices.</Li>
        </div>
      </section>

      <section id="sec-8" className="scroll-mt-32">
        <SH num="08" title="Exchange Partnership Application" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Cryptocurrency exchanges, DEX protocol teams, regulated stock brokers, Shariah-certified Forex brokers, and liquidity venues seeking official API integration with Solid Strategy are invited to contact our institutional partnerships team:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <div className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
            <i className="ri-hand-coin-line text-primary-400 text-xl" />
            <p className="font-bold text-foreground-100 text-sm">Exchange & Broker Partnership Inquiries</p>
            <p className="text-xs text-foreground-400">Crypto exchanges, stock brokers, Forex brokers, DEX protocols.</p>
            <a href="mailto:partners@solid-strategy.com" className="text-primary-400 hover:underline font-mono text-xs block transition-colors">
              partners@solid-strategy.com
            </a>
          </div>
          <div className="p-5 rounded-xl border border-secondary-500/15 bg-secondary-500/5 space-y-2">
            <i className="ri-scales-3-line text-secondary-400 text-xl" />
            <p className="font-bold text-foreground-100 text-sm">Shariah & Halal Partnership Inquiries</p>
            <p className="text-xs text-foreground-400">Islamic finance institutions, Shariah advisors, halal broker platforms.</p>
            <a href="mailto:shariah@solid-strategy.com" className="text-secondary-400 hover:underline font-mono text-xs block transition-colors">
              shariah@solid-strategy.com
            </a>
          </div>
        </div>
      </section>
    </LegalLayout>
  );
}
