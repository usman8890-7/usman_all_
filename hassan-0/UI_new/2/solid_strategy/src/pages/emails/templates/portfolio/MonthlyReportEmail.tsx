import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function MonthlyReportEmail() {
  const report = {
    month: 'August 2026',
    totalPnl: '+$18,421.80',
    pnlPct: '+18.4%',
    trades: 184,
    winRate: '72.3%',
    avgTradeReturn: '+1.92%',
    sharpeRatio: '2.84',
    maxDrawdown: '-4.2%',
    bestDay: '+$3,240 (Aug 12)',
    worstDay: '-$840 (Aug 7)',
    profitFactor: '2.31',
    volumeTraded: '$1,842,000',
  };

  return (
    <EmailWrapper
      title="Monthly Performance Report"
      subtitle={report.month}
      preview={`August 2026 Performance Report — +18.4% Portfolio Growth`}
    >
      <div className="space-y-6">
        {/* Hero P&L */}
        <div
          className="rounded-xl p-6 text-center"
          style={{ background: 'oklch(var(--accent-500) / 0.1)', border: '1px solid oklch(var(--accent-500) / 0.2)' }}
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'oklch(var(--foreground-500))' }}>Monthly P&amp;L</p>
          <p className="text-5xl font-black mb-2" style={{ color: 'oklch(var(--accent-400))', fontFamily: 'var(--font-heading)' }}>
            {report.pnlPct}
          </p>
          <p className="text-lg font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{report.totalPnl}</p>
          <p className="text-xs mt-2" style={{ color: 'oklch(var(--foreground-500))' }}>Volume Traded: {report.volumeTraded}</p>
        </div>

        {/* Core Metrics */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Win Rate', value: report.winRate },
            { label: 'Profit Factor', value: String(report.profitFactor) },
            { label: 'Sharpe Ratio', value: String(report.sharpeRatio) },
            { label: 'Max Drawdown', value: report.maxDrawdown },
          ].map((m) => (
            <div key={m.label} className="p-3 rounded-xl text-center" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
              <span className="text-[10px] block mb-1" style={{ color: 'oklch(var(--foreground-500))' }}>{m.label}</span>
              <span className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-100))' }}>{m.value}</span>
            </div>
          ))}
        </div>

        {/* Strategy Breakdown */}
        <div>
          <h3 className="text-sm font-bold mb-3" style={{ color: 'oklch(var(--foreground-100))' }}>Strategy Performance</h3>
          <div className="space-y-2">
            {[
              { name: 'BTC Grid Bot', pnl: '+8.4%', allocation: '35%', win: '82%' },
              { name: 'AI Momentum Breakout', pnl: '+4.2%', allocation: '25%', win: '68%' },
              { name: 'ETH Scalper Pro', pnl: '+3.1%', allocation: '20%', win: '71%' },
              { name: 'Cross-Exchange Arb', pnl: '+2.7%', allocation: '20%', win: '94%' },
            ].map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium truncate" style={{ color: 'oklch(var(--foreground-200))' }}>{s.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md shrink-0" style={{ background: 'oklch(var(--background-200) / 0.5)', color: 'oklch(var(--foreground-500))' }}>{s.allocation}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[10px]" style={{ color: 'oklch(var(--foreground-500))' }}>Win: {s.win}</span>
                  <span className="text-xs font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{s.pnl}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Best/Worst */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl" style={{ background: 'oklch(var(--accent-500) / 0.06)', border: '1px solid oklch(var(--accent-500) / 0.1)' }}>
            <span className="text-[10px] block mb-1" style={{ color: 'oklch(var(--accent-400))' }}>Best Day</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>{report.bestDay}</span>
          </div>
          <div className="p-3 rounded-xl" style={{ background: 'oklch(var(--danger-500) / 0.06)', border: '1px solid oklch(var(--danger-500) / 0.1)' }}>
            <span className="text-[10px] block mb-1" style={{ color: 'oklch(var(--danger-400))' }}>Worst Day</span>
            <span className="text-sm font-bold" style={{ color: 'oklch(var(--danger-400))' }}>{report.worstDay}</span>
          </div>
        </div>

        <div className="text-center">
          <a
            href="/app/analytics/performance"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            Download Full Report
            <i className="ri-download-line" />
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}