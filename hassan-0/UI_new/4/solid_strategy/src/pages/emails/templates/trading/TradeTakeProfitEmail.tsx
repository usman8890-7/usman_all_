import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function TradeTakeProfitEmail() {
  const trade = {
    pair: 'ETH/USDT',
    direction: 'Long',
    entryPrice: '$3,428.50',
    exitPrice: '$3,546.20',
    quantity: '2.5 ETH',
    pnl: '+$294.25',
    pnlPct: '+3.43%',
    duration: '4h 22m',
    exchange: 'Binance',
    strategy: 'AI Scalper Pro',
    orderId: 'ORD-20260731-0042',
    time: 'July 31, 2026 at 18:54 UTC',
  };

  return (
    <EmailWrapper
      title="Take Profit Hit!"
      subtitle={`${trade.pair} closed with ${trade.pnlPct} gain`}
      preview={`Profit Target Reached! Trade Closed with ${trade.pnlPct} Gain`}
    >
      <div className="space-y-6">
        {/* Celebration Banner */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--accent-500) / 0.1)', border: '1px solid oklch(var(--accent-500) / 0.2)' }}
        >
          <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-trophy-line text-2xl" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <p className="text-3xl font-black mb-1" style={{ color: 'oklch(var(--accent-400))', fontFamily: 'var(--font-heading)' }}>
            {trade.pnlPct}
          </p>
          <p className="text-sm font-semibold" style={{ color: 'oklch(var(--accent-400))' }}>
            {trade.pnl} Profit Realized
          </p>
        </div>

        {/* Trade Recap */}
        <div
          className="rounded-xl p-4 space-y-2.5"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'oklch(var(--foreground-300))' }}>Trade Recap</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Pair', value: trade.pair },
              { label: 'Direction', value: trade.direction },
              { label: 'Quantity', value: trade.quantity },
              { label: 'Strategy', value: trade.strategy },
              { label: 'Entry Price', value: trade.entryPrice },
              { label: 'Exit Price', value: trade.exitPrice },
              { label: 'Duration', value: trade.duration },
              { label: 'Exchange', value: trade.exchange },
            ].map((item) => (
              <div key={item.label}>
                <span className="text-[10px] block mb-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Performance Bar */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'oklch(var(--foreground-400))' }}>Performance</span>
            <span className="text-xs font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{trade.pnlPct}</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'oklch(var(--background-200))' }}>
            <div className="h-full rounded-full" style={{ background: 'oklch(var(--accent-500))', width: '100%' }} />
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[9px]" style={{ color: 'oklch(var(--foreground-500))' }}>{trade.entryPrice}</span>
            <span className="text-[9px]" style={{ color: 'oklch(var(--foreground-500))' }}>{trade.exitPrice}</span>
          </div>
        </div>

        {/* Strategy Performance */}
        <div
          className="rounded-xl p-3 flex items-center gap-3"
          style={{ background: 'oklch(var(--primary-500) / 0.06)', border: '1px solid oklch(var(--primary-500) / 0.12)' }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--primary-500) / 0.12)' }}>
            <i className="ri-robot-2-line text-sm" style={{ color: 'oklch(var(--primary-400))' }} />
          </div>
          <div>
            <p className="text-xs font-semibold" style={{ color: 'oklch(var(--primary-400))' }}>{trade.strategy}</p>
            <p className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Win Rate: 72% | Avg Profit: +2.8%</p>
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/trading/positions"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-bar-chart-line" />
            View Trade History
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}