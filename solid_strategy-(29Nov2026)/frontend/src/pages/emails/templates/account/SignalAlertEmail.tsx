import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function SignalAlertEmail() {
  const signal = {
    pair: 'BTC/USDT',
    type: 'Bullish Breakout',
    confidence: '87%',
    entryZone: '$97,200 — $97,800',
    target1: '$99,500',
    target2: '$102,000',
    stopLoss: '$95,800',
    timeframe: '4H',
    indicators: ['RSI Bullish Divergence', 'Volume Spike 2.3x', 'EMA Crossover (50/200)'],
    time: 'July 31, 2026 at 14:32 UTC',
  };

  return (
    <EmailWrapper
      title="Trading Signal Alert"
      subtitle={`${signal.pair} — ${signal.type}`}
      preview={`Signal Alert: ${signal.pair} ${signal.type} Detected`}
    >
      <div className="space-y-6">
        {/* Signal Banner */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full animate-pulse-dot" style={{ background: 'oklch(var(--accent-500))' }} />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'oklch(var(--accent-400))' }}>{signal.type}</span>
          </div>
          <p className="text-2xl font-black mb-1" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>{signal.pair}</p>
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md" style={{ background: 'oklch(var(--accent-500) / 0.12)', color: 'oklch(var(--accent-400))' }}>
              {signal.confidence} Confidence
            </span>
            <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>• {signal.timeframe} timeframe</span>
          </div>
        </div>

        {/* Trade Levels */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl text-center" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
            <span className="text-[10px] font-semibold uppercase block mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>Entry Zone</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-100))' }}>{signal.entryZone}</span>
          </div>
          <div className="p-3 rounded-xl text-center" style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.1)' }}>
            <span className="text-[10px] font-semibold uppercase block mb-1" style={{ color: 'oklch(var(--danger-400))' }}>Stop Loss</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--danger-400))' }}>{signal.stopLoss}</span>
          </div>
          <div className="p-3 rounded-xl text-center" style={{ background: 'oklch(var(--accent-500) / 0.06)', border: '1px solid oklch(var(--accent-500) / 0.1)' }}>
            <span className="text-[10px] font-semibold uppercase block mb-1" style={{ color: 'oklch(var(--accent-400))' }}>Target 1</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{signal.target1}</span>
          </div>
          <div className="p-3 rounded-xl text-center" style={{ background: 'oklch(var(--accent-500) / 0.06)', border: '1px solid oklch(var(--accent-500) / 0.1)' }}>
            <span className="text-[10px] font-semibold uppercase block mb-1" style={{ color: 'oklch(var(--accent-400))' }}>Target 2</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{signal.target2}</span>
          </div>
        </div>

        {/* Indicators */}
        <div>
          <h3 className="text-xs font-bold mb-2" style={{ color: 'oklch(var(--foreground-300))' }}>Signal Indicators</h3>
          <div className="space-y-1.5">
            {signal.indicators.map((ind, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
                <i className="ri-checkbox-circle-fill text-xs" style={{ color: 'oklch(var(--accent-400))' }} />
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-400))' }}>{ind}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/markets/signals"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            View All Signals
            <i className="ri-arrow-right-line" />
          </a>
        </div>

        <p className="text-[10px] text-center" style={{ color: 'oklch(var(--foreground-600))' }}>
          Trading signals are for informational purposes only. Always do your own research before trading.
        </p>
      </div>
    </EmailWrapper>
  );
}