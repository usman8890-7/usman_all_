import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function TradeStopLossEmail() {
  const trade = {
    pair: 'SOL/USDT',
    direction: 'Long',
    entryPrice: '$172.40',
    exitPrice: '$164.80',
    quantity: '50 SOL',
    pnl: '-$380.00',
    pnlPct: '-4.41%',
    duration: '1h 48m',
    exchange: 'Bybit',
    strategy: 'Grid Bot v3',
    orderId: 'ORD-20260731-0038',
    time: 'July 31, 2026 at 11:16 UTC',
    reason: 'Price dropped below configured stop loss level',
  };

  return (
    <EmailWrapper
      title="Stop Loss Triggered"
      subtitle={`${trade.pair} closed to protect your capital`}
      preview="Stop Loss Triggered: Position Closed to Protect Capital"
    >
      <div className="space-y-6">
        {/* SL Banner */}
        <div
          className="rounded-xl p-4 flex items-start gap-3"
          style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.12)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ background: 'oklch(var(--danger-500) / 0.12)' }}>
            <i className="ri-shield-flash-line text-lg" style={{ color: 'oklch(var(--danger-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--danger-400))' }}>Position Closed at Stop Loss</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{trade.reason}</p>
          </div>
        </div>

        {/* P&L */}
        <div className="text-center py-4">
          <p className="text-3xl font-black" style={{ color: 'oklch(var(--danger-400))', fontFamily: 'var(--font-heading)' }}>
            {trade.pnlPct}
          </p>
          <p className="text-sm font-semibold" style={{ color: 'oklch(var(--danger-400))' }}>
            {trade.pnl} Loss
          </p>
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

        {/* Risk Management Note */}
        <div
          className="rounded-xl p-4"
          style={{ background: 'oklch(var(--primary-500) / 0.06)', border: '1px solid oklch(var(--primary-500) / 0.12)' }}
        >
          <h3 className="text-xs font-bold mb-2 flex items-center gap-2" style={{ color: 'oklch(var(--foreground-100))' }}>
            <i className="ri-lightbulb-line" style={{ color: 'oklch(var(--primary-400))' }} />
            Risk Management Note
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: 'oklch(var(--foreground-500))' }}>
            This stop loss was triggered as part of your risk management settings. The loss is within your configured maximum risk of 5% per trade. Your capital protection settings are working as intended.
          </p>
        </div>

        <div className="text-center">
          <a
            href="/app/trading/strategies"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-settings-3-line" />
            Review Strategy Settings
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}