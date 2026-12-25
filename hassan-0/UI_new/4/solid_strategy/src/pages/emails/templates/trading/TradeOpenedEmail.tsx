import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function TradeOpenedEmail() {
  const trade = {
    pair: 'BTC/USDT',
    direction: 'Long',
    entryPrice: '$97,842.30',
    quantity: '0.15 BTC',
    leverage: '5x',
    stopLoss: '$95,200.00',
    takeProfit: '$103,500.00',
    time: 'July 31, 2026 at 14:32 UTC',
    exchange: 'Binance',
    strategy: 'AI Momentum Breakout v2',
    orderId: 'ORD-20260731-0042',
  };

  return (
    <EmailWrapper
      title="New Trade Opened"
      subtitle={`${trade.pair} — ${trade.direction} Position`}
      preview={`New Trade Opened: ${trade.pair} ${trade.direction} Position`}
    >
      <div className="space-y-6">
        {/* Direction Banner */}
        <div
          className="rounded-xl p-4 flex items-center justify-between"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
              <i className="ri-arrow-up-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{trade.direction} Position</p>
              <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Opened via {trade.strategy}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-black" style={{ color: 'oklch(var(--foreground-50))' }}>{trade.entryPrice}</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>Entry Price</p>
          </div>
        </div>

        {/* Trade Details */}
        <div
          className="rounded-xl p-4 space-y-2.5"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'oklch(var(--foreground-300))' }}>Trade Details</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Pair', value: trade.pair },
              { label: 'Direction', value: trade.direction },
              { label: 'Quantity', value: trade.quantity },
              { label: 'Leverage', value: trade.leverage },
              { label: 'Entry Price', value: trade.entryPrice },
              { label: 'Stop Loss', value: trade.stopLoss },
              { label: 'Take Profit', value: trade.takeProfit },
              { label: 'Exchange', value: trade.exchange },
            ].map((item) => (
              <div key={item.label}>
                <span className="text-[10px] block mb-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs font-semibold" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
              </div>
            ))}
          </div>
          <div className="pt-2" style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}>
            <div className="flex items-center justify-between">
              <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Order ID</span>
              <span className="text-[10px] font-mono" style={{ color: 'oklch(var(--foreground-400))' }}>{trade.orderId}</span>
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Time</span>
              <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-400))' }}>{trade.time}</span>
            </div>
          </div>
        </div>

        {/* P&L Range */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className="rounded-xl p-3.5 text-center"
            style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
          >
            <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'oklch(var(--danger-400))' }}>Stop Loss</p>
            <p className="text-base font-bold" style={{ color: 'oklch(var(--danger-400))' }}>{trade.stopLoss}</p>
            <p className="text-[9px] mt-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>Max Risk: -2.72%</p>
          </div>
          <div
            className="rounded-xl p-3.5 text-center"
            style={{ background: 'oklch(var(--accent-500) / 0.06)', border: '1px solid oklch(var(--accent-500) / 0.12)' }}
          >
            <p className="text-[10px] font-semibold uppercase mb-1" style={{ color: 'oklch(var(--accent-400))' }}>Take Profit</p>
            <p className="text-base font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{trade.takeProfit}</p>
            <p className="text-[9px] mt-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>Target: +5.78%</p>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <a
            href="/app/trading/positions"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-eye-line" />
            View Position
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}