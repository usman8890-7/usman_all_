import { useState, useEffect } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { usePaperTradeStore, type PaperTradeNotification } from '@/hooks/usePaperTradeStore';

const assets = [
  { symbol: 'BTC', name: 'Bitcoin', amount: '0.5842', value: '$57,182.40', allocation: 44.5, avgEntry: '$82,400', pnl: '+$9,124.80', pnlPct: '+18.9%', positive: true, color: '#F7931A' },
  { symbol: 'ETH', name: 'Ethereum', amount: '8.42', value: '$28,867.90', allocation: 22.5, avgEntry: '$2,980', pnl: '+$3,764.20', pnlPct: '+15.0%', positive: true, color: '#627EEA' },
  { symbol: 'SOL', name: 'Solana', amount: '124.8', value: '$21,511.52', allocation: 16.7, avgEntry: '$145.20', pnl: '+$3,375.04', pnlPct: '+18.6%', positive: true, color: '#9945FF' },
  { symbol: 'BNB', name: 'BNB', amount: '18.4', value: '$11,558.88', allocation: 9.0, avgEntry: '$550', pnl: '+$1,430.08', pnlPct: '+14.1%', positive: true, color: '#F3BA2F' },
  { symbol: 'XRP', name: 'XRP', amount: '3840', value: '$10,905.60', allocation: 8.5, avgEntry: '$2.14', pnl: '+$2,689.60', pnlPct: '+32.7%', positive: true, color: '#00AAE4' },
  { symbol: 'USDT', name: 'Tether', amount: '2,466.00', value: '$2,466.00', allocation: 1.9, avgEntry: '$1.00', pnl: '$0.00', pnlPct: '0.00%', positive: true, color: '#26A17B' },
];

const performanceData = [
  { month: 'Jan', value: 98000 },
  { month: 'Feb', value: 103000 },
  { month: 'Mar', value: 97000 },
  { month: 'Apr', value: 112000 },
  { month: 'May', value: 108000 },
  { month: 'Jun', value: 118000 },
  { month: 'Jul', value: 128492 },
];

function PieChart() {
  const cx = 70, cy = 70, r = 55;
  const data = assets.map((a) => ({ pct: a.allocation, color: a.color, symbol: a.symbol }));
  let startAngle = -90;
  const slices = data.map((d) => {
    const angle = (d.pct / 100) * 360;
    const rad1 = (startAngle * Math.PI) / 180;
    const rad2 = ((startAngle + angle) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(rad1);
    const y1 = cy + r * Math.sin(rad1);
    const x2 = cx + r * Math.cos(rad2);
    const y2 = cy + r * Math.sin(rad2);
    const largeArc = angle > 180 ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
    startAngle += angle;
    return { path, color: d.color, symbol: d.symbol };
  });
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      {slices.map((s, i) => (
        <path key={i} d={s.path} fill={s.color} opacity={0.85} />
      ))}
      <circle cx={cx} cy={cy} r={28} fill="#141416" />
    </svg>
  );
}

function AreaChart() {
  const maxVal = Math.max(...performanceData.map((d) => d.value));
  const minVal = Math.min(...performanceData.map((d) => d.value));
  const w = 400, h = 100;
  const pts = performanceData.map((d, i) => {
    const x = (i / (performanceData.length - 1)) * w;
    const y = h - ((d.value - minVal) / (maxVal - minVal)) * (h - 10) - 5;
    return `${x},${y}`;
  });
  const linePoints = pts.join(' ');
  const areaPoints = `0,${h} ${linePoints} ${w},${h}`;
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4F7CFF" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#4F7CFF" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polyline points={areaPoints} fill="url(#areaGrad)" />
      <polyline points={linePoints} fill="none" stroke="#4F7CFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PortfolioPage() {
  const [tab, setTab] = useState<'assets' | 'performance'>('assets');
  const { account, positions, trades, notifications, isActive, unreadCount, markNotificationRead, markAllNotificationsRead } = usePaperTradeStore();
  const openPositions = positions.filter((p) => p.status === 'open');
  const recentTrades = trades.slice(0, 5);
  const recentNotifications = notifications.slice(0, 6);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Portfolio</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Track your assets across all exchanges</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-refresh-line" />
            Sync
          </button>
        </div>

        {/* Net Worth */}
        <div className="glass-card p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-foreground-500 mb-1">Total Portfolio Value</p>
              <p className="text-3xl font-bold text-foreground-50 tracking-tight">$128,492.30</p>
              <div className="flex items-center gap-3 mt-2">
                <span className="flex items-center gap-1 text-sm font-semibold text-accent-400">
                  <i className="ri-arrow-up-line" />+$3,241.20 today
                </span>
                <span className="text-xs text-foreground-500">(+2.58%)</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Total Invested</p>
                <p className="text-base font-bold text-foreground-100 mt-1">$108,250.00</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">All-time P&L</p>
                <p className="text-base font-bold text-accent-400 mt-1">+$20,242.30</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Monthly Return</p>
                <p className="text-base font-bold text-accent-400 mt-1">+11.1%</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Sharpe Ratio</p>
                <p className="text-base font-bold text-foreground-100 mt-1">1.84</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-foreground-500 mb-3">Portfolio Performance (7 months)</p>
              <AreaChart />
              <div className="flex justify-between mt-1">
                {performanceData.map((d) => (
                  <span key={d.month} className="text-[10px] text-foreground-600">{d.month}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Paper Trading Live Widget */}
        {isActive && (
          <div className="glass-card p-5 border border-[#FFC107]/20 bg-[#FFC107]/[0.02] animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FFC107]/15 flex items-center justify-center">
                  <i className="ri-test-tube-line text-[#FFC107]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground-100">Paper Trading Live</h3>
                  <p className="text-xs text-foreground-500">
                    Simulating: <span className="text-[#FFC107] font-medium">{account.activeStrategyName}</span>
                    <span className="inline-flex items-center gap-1 ml-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />
                      <span className="text-accent-400">Live</span>
                    </span>
                  </p>
                </div>
              </div>
              <a
                href="/app/ai/visual-builder"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-foreground-400 bg-background-200/40 hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-arrow-right-line" />
                View in Builder
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Virtual Balance</p>
                <p className="text-lg font-bold text-foreground-50 mt-1">${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Total P&amp;L</p>
                <p className={`text-lg font-bold mt-1 ${account.totalPnl >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                  {account.totalPnl >= 0 ? '+' : ''}${account.totalPnl.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  <span className="text-xs ml-1">({account.totalPnlPct >= 0 ? '+' : ''}{account.totalPnlPct.toFixed(2)}%)</span>
                </p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Open Positions</p>
                <p className="text-lg font-bold text-foreground-50 mt-1">{openPositions.length}</p>
              </div>
              <div className="bg-background-200/40 rounded-xl p-3">
                <p className="text-xs text-foreground-500">Win Rate</p>
                <p className="text-lg font-bold text-foreground-50 mt-1">{account.winRate}%</p>
              </div>
            </div>

            {/* Open Positions + Recent Trades — 2 cols */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Open Positions */}
              <div>
                <h4 className="text-xs font-semibold text-foreground-400 mb-2">Open Positions</h4>
                {openPositions.length === 0 ? (
                  <p className="text-xs text-foreground-500 py-3 text-center bg-background-200/20 rounded-xl">No open positions</p>
                ) : (
                  <div className="space-y-2">
                    {openPositions.map((pos) => (
                      <div key={pos.id} className="bg-background-200/30 rounded-xl p-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${pos.side === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                            {pos.side}
                          </span>
                          <span className="text-xs font-semibold text-foreground-200">{pos.pair}</span>
                          <span className="text-[10px] text-foreground-500">{pos.amount} {pos.pair.split('/')[0]}</span>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-xs font-bold ${pos.pnl >= 0 ? 'text-accent-400' : 'text-danger-400'}`}>
                            {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                          </p>
                          <p className={`text-[10px] ${pos.pnlPct >= 0 ? 'text-accent-500' : 'text-danger-500'}`}>
                            ({pos.pnlPct >= 0 ? '+' : ''}{pos.pnlPct.toFixed(2)}%)
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Trades */}
              <div>
                <h4 className="text-xs font-semibold text-foreground-400 mb-2">Recent Trades</h4>
                {recentTrades.length === 0 ? (
                  <p className="text-xs text-foreground-500 py-3 text-center bg-background-200/20 rounded-xl">No trades yet</p>
                ) : (
                  <div className="space-y-1.5">
                    {recentTrades.map((t) => (
                      <div key={t.id} className="flex items-center justify-between bg-background-200/30 rounded-xl px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${t.side === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                            {t.side}
                          </span>
                          <span className="text-xs text-foreground-300 truncate">{t.pair}</span>
                          <span className="text-[10px] text-foreground-500">{t.reason}</span>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-xs font-bold ${t.status === 'win' ? 'text-accent-400' : 'text-danger-400'}`}>
                            {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)}
                          </p>
                          <p className="text-[9px] text-foreground-500">
                            {new Date(t.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 🔔 Notifications Section */}
            {recentNotifications.length > 0 && (
              <div className="mt-4 pt-4 border-t border-background-200/40">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-semibold text-foreground-400">Notifications</h4>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#FF4D6D] text-white text-[9px] font-bold">{unreadCount}</span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[10px] text-foreground-500 hover:text-foreground-300 transition-colors cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {recentNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`flex items-start gap-3 p-3 rounded-xl transition-all cursor-pointer ${
                        n.read ? 'bg-background-200/20 opacity-60' : 'bg-background-200/40 hover:bg-background-200/50'
                      }`}
                    >
                      {/* Icon */}
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        n.status === 'win' ? 'bg-[#00E676]/15 text-[#00E676]' :
                        n.status === 'loss' ? 'bg-[#FF4D6D]/15 text-[#FF4D6D]' :
                        'bg-[#FFC107]/15 text-[#FFC107]'
                      }`}>
                        <i className={`text-xs ${
                          n.type === 'position_closed' ? 'ri-exchange-line' :
                          n.type === 'simulation_started' ? 'ri-play-circle-line' :
                          n.type === 'simulation_stopped' ? 'ri-stop-circle-line' :
                          'ri-trophy-line'
                        }`} />
                      </div>
                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-foreground-200 truncate">{n.title}</p>
                          <span className="text-[9px] text-foreground-500 flex-shrink-0">
                            {new Date(n.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[10px] text-foreground-500 mt-0.5 line-clamp-2">{n.message}</p>
                        {n.pnl !== 0 && (
                          <p className={`text-[11px] font-bold mt-1 ${n.pnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {n.pnl >= 0 ? '+' : ''}${n.pnl.toFixed(2)} ({n.pnlPct >= 0 ? '+' : ''}{n.pnlPct.toFixed(2)}%)
                          </p>
                        )}
                      </div>
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-accent-400 flex-shrink-0 mt-1" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-background-200/60 rounded-xl p-1 w-fit">
          {(['assets', 'performance'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer capitalize ${tab === t ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}
            >
              {t === 'assets' ? 'Asset Breakdown' : 'Performance'}
            </button>
          ))}
        </div>

        {tab === 'assets' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Pie */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Allocation</h3>
              <div className="flex items-center justify-center mb-4">
                <PieChart />
              </div>
              <div className="space-y-2">
                {assets.map((a) => (
                  <div key={a.symbol} className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: a.color }} />
                    <span className="text-xs text-foreground-400 flex-1">{a.symbol}</span>
                    <span className="text-xs font-medium text-foreground-200">{a.allocation}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Asset Table */}
            <div className="lg:col-span-2 glass-card p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Assets</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      {['Asset', 'Balance', 'Value', 'Avg Entry', 'P&L', 'Allocation'].map((h) => (
                        <th key={h} className="pb-2 text-left font-medium text-foreground-500 pr-4 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/30">
                    {assets.map((a) => (
                      <tr key={a.symbol} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: a.color + '30' }}>
                              <span className="text-[9px] font-bold" style={{ color: a.color }}>{a.symbol[0]}</span>
                            </div>
                            <div>
                              <p className="font-semibold text-foreground-100">{a.symbol}</p>
                              <p className="text-[10px] text-foreground-500">{a.name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-foreground-300">{a.amount}</td>
                        <td className="py-3 pr-4 font-semibold text-foreground-100">{a.value}</td>
                        <td className="py-3 pr-4 text-foreground-400">{a.avgEntry}</td>
                        <td className="py-3 pr-4">
                          <p className={`font-semibold ${a.positive ? 'text-accent-400' : 'text-danger-400'}`}>{a.pnlPct}</p>
                          <p className={`text-[10px] ${a.positive ? 'text-accent-500' : 'text-danger-500'}`}>{a.pnl}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-background-200 overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${a.allocation}%`, backgroundColor: a.color }} />
                            </div>
                            <span className="text-foreground-400 w-8">{a.allocation}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}