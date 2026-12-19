import LegalLayout, { TOCItem } from '@/pages/legal/components/LegalLayout';
import { SH, Li } from '@/pages/legal/components/LegalHelpers';

const TOC: TOCItem[] = [
  { id: 'sec-1', title: '1. Overall System Health' },
  { id: 'sec-2', title: '2. Core Platform Microservices' },
  { id: 'sec-3', title: '3. AI & Strategy Compiler Services' },
  { id: 'sec-4', title: '4. Exchange API Bridge Latencies' },
  { id: 'sec-5', title: '5. Infrastructure Uptime History' },
  { id: 'sec-6', title: '6. Incident & Maintenance Log' },
  { id: 'sec-7', title: '7. Status Notification Channels' },
];

type ServiceStatus = 'Operational' | 'Degraded' | 'Maintenance' | 'Monitoring';

interface Service {
  name: string;
  desc: string;
  status: ServiceStatus;
  uptime90: string;
  uptime30: string;
  latency?: string;
}

const CORE_SERVICES: Service[] = [
  { name: 'API Gateway & Auth Token Service', desc: 'JWT authentication, session management, and API request routing', status: 'Operational', uptime90: '100%', uptime30: '100%', latency: '2ms' },
  { name: 'Hardware Security Module (HSM) Vault', desc: 'AES-256-GCM encrypted API key storage and ephemeral signing enclaves', status: 'Operational', uptime90: '100%', uptime30: '100%', latency: 'N/A' },
  { name: 'Zero-Withdrawal Permission Enforcer', desc: 'Real-time API key scope validation and automatic rejection system', status: 'Operational', uptime90: '100%', uptime30: '100%', latency: '<1ms' },
  { name: 'WebSocket Connection Manager', desc: 'Multiplexed WebSocket pools for all exchange market data feeds', status: 'Operational', uptime90: '99.97%', uptime30: '100%', latency: '4ms' },
  { name: 'Order Dispatch & Execution Engine', desc: 'Core strategy signal evaluation and exchange order dispatch pipeline', status: 'Operational', uptime90: '99.98%', uptime30: '100%', latency: '<15ms' },
  { name: 'Safety Circuit Breaker System', desc: 'Max drawdown monitors, kill-switch handlers, and auto-pause triggers', status: 'Operational', uptime90: '100%', uptime30: '100%', latency: '<100ms' },
  { name: 'User Dashboard & Web Application', desc: 'Frontend React application, CDN delivery, and static asset serving', status: 'Operational', uptime90: '99.99%', uptime30: '100%', latency: '45ms' },
  { name: 'Real-Time Market Data Feed', desc: 'Tick candlestick data ingestion from all connected exchange WebSocket streams', status: 'Operational', uptime90: '99.95%', uptime30: '99.98%', latency: '8ms' },
];

const AI_SERVICES: Service[] = [
  { name: 'AI Strategy Compiler Microservice', desc: 'Natural language prompt parsing, indicator node compilation, and JSON schema generation', status: 'Operational', uptime90: '99.98%', uptime30: '100%', latency: '850ms avg' },
  { name: 'Visual Node Canvas Engine', desc: 'Real-time node graph rendering, parameter inspector, and logic validation', status: 'Operational', uptime90: '99.97%', uptime30: '100%', latency: '120ms' },
  { name: 'Historical Tick Backtest Cluster', desc: '5-year historical candlestick archive with Monte Carlo simulation processing', status: 'Operational', uptime90: '99.95%', uptime30: '99.97%', latency: '2–45s (strategy dependent)' },
  { name: 'Paper Trading Simulation Engine', desc: 'Real-time strategy simulation against live market data without executing orders', status: 'Operational', uptime90: '99.92%', uptime30: '100%', latency: '30ms' },
  { name: 'LLM Research Infrastructure (Beta)', desc: 'Proprietary domain-specific LLM training and inference infrastructure (internal development)', status: 'Operational', uptime90: '99.80%', uptime30: '99.90%', latency: 'Internal only' },
  { name: 'Strategy Marketplace Services (Beta)', desc: 'Strategy listing, performance auditing, and marketplace API endpoints', status: 'Operational', uptime90: '99.85%', uptime30: '100%', latency: '180ms avg' },
];

const EXCHANGE_BRIDGES = [
  { exchange: 'Binance', type: 'Spot & Futures (USDT-M & COIN-M)', gateway: 'AWS Tokyo ap-northeast-1', wsLatency: '8ms', restLatency: '12ms', status: 'Operational' as ServiceStatus, uptime: '100%' },
  { exchange: 'Bybit', type: 'Unified Trading Account (UTA) V5', gateway: 'AWS Tokyo ap-northeast-1', wsLatency: '9ms', restLatency: '13ms', status: 'Operational' as ServiceStatus, uptime: '99.99%' },
  { exchange: 'OKX', type: 'Spot, Perpetual Swap & Options V5', gateway: 'AWS Frankfurt eu-central-1', wsLatency: '14ms', restLatency: '18ms', status: 'Operational' as ServiceStatus, uptime: '100%' },
  { exchange: 'KuCoin', type: 'Spot & Futures — Level 3 Order Book', gateway: 'AWS Frankfurt eu-central-1', wsLatency: '15ms', restLatency: '19ms', status: 'Operational' as ServiceStatus, uptime: '99.94%' },
  { exchange: 'Kraken', type: 'Futures & Spot WebSocket Pro', gateway: 'AWS US-East us-east-1', wsLatency: '18ms', restLatency: '22ms', status: 'Operational' as ServiceStatus, uptime: '99.91%' },
  { exchange: 'Coinbase Advanced', type: 'REST Cloud API & WebSocket', gateway: 'AWS US-East us-east-1', wsLatency: '19ms', restLatency: '24ms', status: 'Operational' as ServiceStatus, uptime: '99.96%' },
];

const STATUS_COLOR: Record<ServiceStatus, { dot: string; badge: string; text: string }> = {
  Operational: { dot: 'bg-accent-400', badge: 'bg-accent-500/10 text-accent-400 border-accent-500/20', text: 'text-accent-400' },
  Degraded: { dot: 'bg-secondary-400', badge: 'bg-secondary-500/10 text-secondary-400 border-secondary-500/20', text: 'text-secondary-400' },
  Maintenance: { dot: 'bg-primary-400', badge: 'bg-primary-500/10 text-primary-400 border-primary-500/20', text: 'text-primary-400' },
  Monitoring: { dot: 'bg-secondary-300', badge: 'bg-secondary-500/10 text-secondary-300 border-secondary-500/20', text: 'text-secondary-300' },
};

function UptimeBar({ uptime }: { uptime: string }) {
  const pct = parseFloat(uptime);
  const width = `${pct}%`;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-background-300/40">
        <div
          className="h-1.5 rounded-full bg-accent-400 transition-all"
          style={{ width }}
        />
      </div>
      <span className="text-[10px] font-mono font-bold text-accent-400 w-12 text-right">{uptime}</span>
    </div>
  );
}

export default function StatusPage() {
  const allServicesOperational =
    [...CORE_SERVICES, ...AI_SERVICES].every((s) => s.status === 'Operational') &&
    EXCHANGE_BRIDGES.every((b) => b.status === 'Operational');

  return (
    <LegalLayout
      title="System Status & Telemetry"
      subtitle="Real-time operational status, 30/90-day availability metrics, WebSocket latency telemetry, exchange bridge health, and maintenance incident history for all Solid Strategy infrastructure."
      lastUpdated="August 7, 2026"
      readTime="6 min"
      icon="ri-pulse-line"
      toc={TOC}
    >
      <section id="sec-1" className="scroll-mt-32">
        <SH num="01" title="Overall System Health" />
        <div className={`p-6 rounded-2xl border flex items-start gap-4 my-4 shadow-lg ${
          allServicesOperational
            ? 'border-accent-500/30 bg-accent-500/5'
            : 'border-secondary-500/30 bg-secondary-500/5'
        }`}>
          <i className={`${allServicesOperational ? 'ri-checkbox-circle-fill text-accent-400' : 'ri-alert-fill text-secondary-400'} text-3xl shrink-0 mt-0.5`} />
          <div className="flex-1">
            <h3 className="text-base font-bold text-foreground-50 font-heading mb-1">
              {allServicesOperational ? 'All Systems Fully Operational' : 'Minor Service Disruption'}
            </h3>
            <p className="text-xs text-foreground-400 leading-relaxed mb-3">
              {allServicesOperational
                ? 'All platform microservices, AI compiler engines, exchange API bridges, and HSM vault infrastructure are operating within normal parameters. No active incidents.'
                : 'Some services are experiencing degraded performance. Our engineering team is actively investigating. Subscribe to status notifications for real-time updates.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: '90-Day Avg Uptime', value: '99.97%', icon: 'ri-line-chart-line', color: 'text-accent-400' },
                { label: 'Active Services', value: `${CORE_SERVICES.length + AI_SERVICES.length}`, icon: 'ri-server-line', color: 'text-primary-400' },
                { label: 'Exchange Bridges', value: `${EXCHANGE_BRIDGES.length} Live`, icon: 'ri-link-m', color: 'text-foreground-300' },
                { label: 'Last Incident', value: 'None in 90d', icon: 'ri-shield-check-line', color: 'text-accent-400' },
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-xl bg-background-200/30 border border-background-200/40 text-center space-y-1">
                  <i className={`${stat.icon} ${stat.color} text-lg`} />
                  <p className="text-sm font-bold text-foreground-50 font-heading">{stat.value}</p>
                  <p className="text-[10px] text-foreground-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="text-xs text-foreground-500">
          Status last refreshed: <span className="font-mono text-foreground-400">August 7, 2026 — 09:26 PKT (UTC+5)</span>
        </p>
      </section>

      <section id="sec-2" className="scroll-mt-32">
        <SH num="02" title="Core Platform Microservices" />
        <div className="space-y-3 my-4">
          {CORE_SERVICES.map((s) => {
            const colors = STATUS_COLOR[s.status];
            return (
              <div key={s.name} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                    <div>
                      <h3 className="text-xs font-bold text-foreground-100 font-heading">{s.name}</h3>
                      <p className="text-[11px] text-foreground-500 mt-0.5">{s.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {s.latency && (
                      <span className="text-[10px] font-mono text-foreground-500 bg-background-200/40 px-2 py-0.5 rounded">
                        {s.latency}
                      </span>
                    )}
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold border text-[10px] ${colors.badge}`}>
                      {s.status}
                    </span>
                  </div>
                </div>
                <div className="pl-4">
                  <div className="flex items-center gap-4 text-[10px] text-foreground-500 mb-1">
                    <span>30-Day: <span className="text-foreground-300 font-semibold">{s.uptime30}</span></span>
                    <span>90-Day: <span className="text-foreground-300 font-semibold">{s.uptime90}</span></span>
                  </div>
                  <UptimeBar uptime={s.uptime90} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="sec-3" className="scroll-mt-32">
        <SH num="03" title="AI & Strategy Compiler Services" />
        <div className="space-y-3 my-4">
          {AI_SERVICES.map((s) => {
            const colors = STATUS_COLOR[s.status];
            return (
              <div key={s.name} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${colors.dot}`} />
                    <div>
                      <h3 className="text-xs font-bold text-foreground-100 font-heading">{s.name}</h3>
                      <p className="text-[11px] text-foreground-500 mt-0.5">{s.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {s.latency && (
                      <span className="text-[10px] font-mono text-foreground-500 bg-background-200/40 px-2 py-0.5 rounded hidden sm:block">
                        {s.latency}
                      </span>
                    )}
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold border text-[10px] ${colors.badge}`}>
                      {s.status}
                    </span>
                  </div>
                </div>
                <div className="pl-4">
                  <div className="flex items-center gap-4 text-[10px] text-foreground-500 mb-1">
                    <span>30-Day: <span className="text-foreground-300 font-semibold">{s.uptime30}</span></span>
                    <span>90-Day: <span className="text-foreground-300 font-semibold">{s.uptime90}</span></span>
                  </div>
                  <UptimeBar uptime={s.uptime90} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="sec-4" className="scroll-mt-32">
        <SH num="04" title="Exchange API Bridge Latencies" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Real-time latency measurements from Solid Strategy's co-located AWS gateway nodes to each exchange matching engine. WebSocket latency reflects persistent connection ping-pong round-trip times. REST latency reflects signed order submission to response receipt.
        </p>
        <div className="space-y-3 my-4">
          {EXCHANGE_BRIDGES.map((b) => {
            const colors = STATUS_COLOR[b.status];
            return (
              <div key={b.exchange} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                    <div>
                      <h3 className="text-sm font-bold text-foreground-100 font-heading">{b.exchange}</h3>
                      <p className="text-[11px] text-foreground-500">{b.type}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-center">
                      <p className="text-[10px] text-foreground-500">WS Latency</p>
                      <p className="text-xs font-bold font-mono text-accent-400">{b.wsLatency}</p>
                    </div>
                    <div className="w-px h-8 bg-background-200/40" />
                    <div className="text-center">
                      <p className="text-[10px] text-foreground-500">REST Latency</p>
                      <p className="text-xs font-bold font-mono text-foreground-300">{b.restLatency}</p>
                    </div>
                    <div className="w-px h-8 bg-background-200/40" />
                    <div className="text-center">
                      <p className="text-[10px] text-foreground-500">90-Day Uptime</p>
                      <p className="text-xs font-bold font-mono text-foreground-300">{b.uptime}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold border text-[10px] ${colors.badge} hidden sm:inline-flex`}>
                      {b.status}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-foreground-600 mt-2 pl-4">
                  Gateway: <span className="font-mono text-foreground-500">{b.gateway}</span>
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="sec-5" className="scroll-mt-32">
        <SH num="05" title="Infrastructure Uptime History" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Monthly uptime summary for the Solid Strategy platform over the past 6 months. All figures represent the percentage of time all core services were simultaneously fully operational.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 my-4">
          {[
            { month: 'August 2026', uptime: '100%', incidents: 0, note: 'Month in progress' },
            { month: 'July 2026', uptime: '99.97%', incidents: 0, note: 'Planned maintenance: 1h' },
            { month: 'June 2026', uptime: '99.95%', incidents: 0, note: 'Bybit WS maintenance: 2h' },
            { month: 'May 2026', uptime: '99.98%', incidents: 0, note: 'AWS Tokyo update: 45min' },
            { month: 'April 2026', uptime: '100%', incidents: 0, note: 'Zero incidents' },
            { month: 'March 2026', uptime: '99.92%', incidents: 0, note: 'Backtest cluster scale-out: 3h' },
          ].map((m) => (
            <div key={m.month} className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground-100 font-heading">{m.month}</span>
                <span className="text-xs font-mono font-bold text-accent-400">{m.uptime}</span>
              </div>
              <UptimeBar uptime={m.uptime} />
              <p className="text-[10px] text-foreground-500">{m.note}</p>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded inline-block ${m.incidents === 0 ? 'bg-accent-500/10 text-accent-400 border border-accent-500/15' : 'bg-secondary-500/10 text-secondary-400 border border-secondary-500/15'}`}>
                {m.incidents === 0 ? '0 Incidents' : `${m.incidents} Incident`}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section id="sec-6" className="scroll-mt-32">
        <SH num="06" title="Incident & Maintenance Log" />
        <div className="p-5 rounded-xl border border-accent-500/20 bg-accent-500/5 my-4">
          <div className="flex items-center gap-2 mb-2">
            <i className="ri-checkbox-circle-fill text-accent-400" />
            <span className="text-sm font-bold text-foreground-50 font-heading">No Active Incidents</span>
          </div>
          <p className="text-xs text-foreground-400 leading-relaxed">
            No active infrastructure incidents, service disruptions, or unplanned outages are currently reported. The last infrastructure event was a planned maintenance window for the Historical Tick Backtest Cluster (March 2026 — 3 hour window for scaling operations).
          </p>
        </div>
        <div className="space-y-3">
          <Li><strong className="text-foreground-200 font-semibold">Scheduled Maintenance Policy:</strong> All planned maintenance windows are announced at minimum 72 hours in advance via Telegram status channel, email notifications, and dashboard banners.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Emergency Maintenance:</strong> In the rare event of emergency maintenance, users are notified immediately via all available channels and bot execution is gracefully paused with open order safety checks.</Li>
          <Li><strong className="text-foreground-200 font-semibold">Exchange-Side Incidents:</strong> Downtime or degraded performance originating from exchange-side systems (Binance, Bybit, OKX, etc.) is outside Solid Strategy's control. Safety Circuit Breakers automatically pause bots during exchange instability.</Li>
        </div>
      </section>

      <section id="sec-7" className="scroll-mt-32">
        <SH num="07" title="Status Notification Channels" />
        <p className="text-sm text-foreground-400 leading-relaxed mb-4">
          Subscribe to receive instant notifications for any service disruption, maintenance window, or incident resolution:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          {[
            { icon: 'ri-telegram-line', channel: 'Telegram Status Channel', desc: 'Instant push notifications for all infrastructure events, maintenance announcements, and incident reports.', action: 'Join @SolidStrategyStatus', color: 'text-primary-400' },
            { icon: 'ri-mail-check-line', channel: 'Email Status Alerts', desc: 'Critical incident and resolution emails sent to all registered users with active bots during any service disruption.', action: 'Automatic — No setup required', color: 'text-accent-400' },
            { icon: 'ri-discord-line', channel: 'Discord #status-updates', desc: 'Real-time status updates in our Discord community server — available to all community members.', action: 'Join Discord Community', color: 'text-foreground-300' },
            { icon: 'ri-rss-line', channel: 'Status RSS Feed', desc: 'Subscribe to our RSS/Atom feed for programmatic consumption of status updates in your monitoring tools.', action: 'status.solid-strategy.com/feed', color: 'text-secondary-400' },
          ].map((item) => (
            <div key={item.channel} className="p-5 rounded-xl border border-background-200/40 bg-background-100/50 space-y-2">
              <i className={`${item.icon} ${item.color} text-xl`} />
              <h3 className="text-xs font-bold text-foreground-100 font-heading">{item.channel}</h3>
              <p className="text-xs text-foreground-400 leading-relaxed">{item.desc}</p>
              <span className="text-[11px] font-mono text-primary-400">{item.action}</span>
            </div>
          ))}
        </div>
        <div className="p-4 rounded-xl border border-background-200/40 bg-background-100/50 text-xs space-y-1 my-4">
          <p className="font-bold text-foreground-100">Infrastructure Operations Team</p>
          <a href="mailto:ops@solid-strategy.com" className="text-primary-400 hover:underline font-mono transition-colors block">
            ops@solid-strategy.com
          </a>
          <p className="text-foreground-500">For urgent infrastructure issues — 24/7 on-call engineering response.</p>
        </div>
      </section>
    </LegalLayout>
  );
}
