import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function ExchangeConnectedEmail() {
  const exchange = {
    name: 'Bybit',
    features: ['Live Trading', 'Portfolio Sync', 'Order Execution', 'Market Data', 'Bot Deployment'],
    connectedAt: 'July 31, 2026 at 14:32 UTC',
    totalExchanges: 3,
  };

  return (
    <EmailWrapper
      title="New Exchange Connected!"
      subtitle={`${exchange.name} has been added to your trading dashboard`}
      preview={`${exchange.name} Exchange Successfully Connected to Your Account`}
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--secondary-500) / 0.08)', border: '1px solid oklch(var(--secondary-500) / 0.15)' }}
        >
          <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: 'oklch(var(--secondary-500) / 0.12)' }}>
            <i className="ri-exchange-line text-2xl" style={{ color: 'oklch(var(--secondary-400))' }} />
          </div>
          <p className="text-xl font-black mb-1" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>
            {exchange.name}
          </p>
          <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>
            Connected at {exchange.connectedAt}
          </p>
        </div>

        {/* What you can do */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>
            What You Can Do with {exchange.name}
          </h3>
          <div className="space-y-2">
            {[
              { icon: 'ri-flashlight-line', title: 'Execute Live Trades', desc: 'Deploy bots directly on Bybit with real-time execution' },
              { icon: 'ri-funds-line', title: 'View Real Balances', desc: 'Sync and monitor your Bybit portfolio in one dashboard' },
              { icon: 'ri-bar-chart-line', title: 'Access Market Data', desc: 'Real-time order books and price feeds from Bybit' },
              { icon: 'ri-robot-2-line', title: 'Deploy Trading Bots', desc: 'Run automated strategies across multiple exchanges' },
              { icon: 'ri-arrow-left-right-line', title: 'Cross-Exchange Arbitrage', desc: `Now with ${exchange.totalExchanges} connected exchanges` },
            ].map((feat, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3 rounded-xl"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--secondary-500) / 0.1)' }}>
                  <i className={`${feat.icon} text-sm`} style={{ color: 'oklch(var(--secondary-400))' }} />
                </div>
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{feat.title}</p>
                  <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>{feat.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Exchange Portfolio */}
        <div
          className="rounded-xl p-4"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <p className="text-xs font-semibold mb-2" style={{ color: 'oklch(var(--foreground-200))' }}>
            Your Connected Exchanges ({exchange.totalExchanges})
          </p>
          <div className="flex items-center gap-2">
            {['Binance', 'OKX', 'Bybit'].map((ex, i) => (
              <span
                key={i}
                className="px-3 py-1 rounded-lg text-[10px] font-semibold"
                style={{
                  background: ex === exchange.name ? 'oklch(var(--accent-500) / 0.12)' : 'oklch(var(--background-200) / 0.4)',
                  color: ex === exchange.name ? 'oklch(var(--accent-400))' : 'oklch(var(--foreground-400))',
                  border: `1px solid ${ex === exchange.name ? 'oklch(var(--accent-500) / 0.2)' : 'oklch(var(--background-200) / 0.3)'}`,
                }}
              >
                {ex === exchange.name && <i className="ri-check-line mr-1" />}
                {ex}
              </span>
            ))}
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/exchange/connections"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Manage Exchanges
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}