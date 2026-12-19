import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';

const notifications = [
  { id: 1, type: 'trade', icon: 'ri-exchange-line', title: 'Trade Executed', desc: 'BTC/USDT LONG opened at $97,842.30', time: '2m ago', read: false, color: 'text-accent-400 bg-accent-500/10' },
  { id: 2, type: 'bot', icon: 'ri-robot-2-line', title: 'Bot Started', desc: 'ETH Swing Bot successfully started on Bybit', time: '18m ago', read: false, color: 'text-primary-400 bg-primary-500/10' },
  { id: 3, type: 'risk', icon: 'ri-shield-flash-line', title: 'Risk Alert', desc: 'Portfolio leverage exceeded 3x limit', time: '1h ago', read: false, color: 'text-secondary-400 bg-secondary-500/10' },
  { id: 4, type: 'signal', icon: 'ri-flashlight-line', title: 'New Signal', desc: 'Strong BUY signal on XRP/USDT (92% confidence)', time: '2h ago', read: true, color: 'text-accent-400 bg-accent-500/10' },
  { id: 5, type: 'error', icon: 'ri-error-warning-line', title: 'API Error', desc: 'Binance API rate limit reached. Retrying...', time: '3h ago', read: true, color: 'text-danger-400 bg-danger-500/10' },
  { id: 6, type: 'trade', icon: 'ri-exchange-line', title: 'Trade Closed', desc: 'XRP/USDT LONG closed at $2.84 (+$240)', time: '5h ago', read: true, color: 'text-accent-400 bg-accent-500/10' },
  { id: 7, type: 'bot', icon: 'ri-robot-2-line', title: 'Bot Stopped', desc: 'SOL Momentum Bot paused due to high volatility', time: '8h ago', read: true, color: 'text-secondary-400 bg-secondary-500/10' },
  { id: 8, type: 'signal', icon: 'ri-flashlight-line', title: 'Signal Expired', desc: 'ETH/USDT SELL signal expired without execution', time: '12h ago', read: true, color: 'text-foreground-500 bg-background-300' },
];

export default function NotificationsPage() {
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState(notifications);
  const { notifications: ptNotifications, markNotificationRead: ptMarkRead, markAllNotificationsRead: ptMarkAllRead, unreadCount: ptUnreadCount } = usePaperTradeStore();

  const unreadCount = filter === 'paper'
    ? ptUnreadCount
    : items.filter((n) => !n.read).length;

  // Build paper trading notifications in display format
  const paperNotifications = ptNotifications.map((pt) => {
    const typeConfig: Record<string, { icon: string; color: string; typeLabel: string }> = {
      position_closed: { icon: 'ri-exchange-line', color: 'text-accent-400 bg-accent-500/10', typeLabel: 'paper' },
      simulation_started: { icon: 'ri-play-circle-line', color: 'text-[#FFC107] bg-[#FFC107]/10', typeLabel: 'paper' },
      simulation_stopped: { icon: 'ri-stop-circle-line', color: 'text-secondary-400 bg-secondary-500/10', typeLabel: 'paper' },
      milestone: { icon: 'ri-trophy-line', color: 'text-[#FFC107] bg-[#FFC107]/10', typeLabel: 'paper' },
    };
    const config = typeConfig[pt.type] || { icon: 'ri-information-line', color: 'text-foreground-500 bg-background-300', typeLabel: 'paper' };
    return {
      id: pt.id,
      type: 'paper' as const,
      icon: config.icon,
      title: pt.title,
      desc: pt.message,
      time: new Date(pt.date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      read: pt.read,
      color: config.color,
      ptData: pt,
    };
  });

  const getFiltered = () => {
    if (filter === 'paper') return paperNotifications;
    if (filter === 'all') return items;
    if (filter === 'unread') return items.filter((n) => !n.read);
    return items.filter((n) => n.type === filter);
  };

  const filtered = getFiltered();

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Notification Center</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{unreadCount} unread notifications</p>
          </div>
          <button onClick={() => {
            if (filter === 'paper') {
              ptMarkAllRead();
            } else {
              setItems((prev) => prev.map((n) => ({ ...n, read: true })));
            }
          }} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-check-double-line" />Mark all read
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {['all', 'unread', 'trade', 'bot', 'risk', 'signal', 'error', 'paper'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all capitalize whitespace-nowrap ${
                filter === f ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
              }`}
            >
              {f === 'paper' ? (
                <span className="flex items-center gap-1.5">
                  <i className="ri-test-tube-line" />
                  Paper Trading
                  {ptUnreadCount > 0 && (
                    <span className="px-1 py-0.5 rounded-md bg-[#FFC107]/20 text-[#FFC107] text-[9px] font-bold">
                      {ptUnreadCount}
                    </span>
                  )}
                </span>
              ) : (
                f
              )}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filtered.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                if (n.type === 'paper' && 'ptData' in n) {
                  ptMarkRead(n.id);
                } else {
                  setItems((prev) => prev.map((item) => item.id === n.id ? { ...item, read: true } : item));
                }
              }}
              className={`glass-card p-4 flex items-start gap-4 cursor-pointer hover:bg-background-200/40 transition-all ${!n.read ? 'border border-primary-500/20' : ''}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${n.color.split(' ')[1]}`}>
                <i className={`${n.icon} ${n.color.split(' ')[0]}`} />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className={`text-sm font-semibold ${!n.read ? 'text-foreground-50' : 'text-foreground-300'}`}>{n.title}</p>
                  <div className="flex items-center gap-2">
                    {n.type === 'paper' && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FFC107]/10 text-[#FFC107] text-[9px] font-bold flex items-center gap-1">
                        <i className="ri-test-tube-line" />
                        PAPER
                      </span>
                    )}
                    <span className="text-[11px] text-foreground-500">{n.time}</span>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-primary-400" />}
                  </div>
                </div>
                <p className="text-xs text-foreground-500 mt-0.5">{n.desc}</p>
                {n.type === 'paper' && 'ptData' in n && n.ptData.type === 'position_closed' && (
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${n.ptData.pnl >= 0 ? 'bg-[#00E676]/15 text-[#00E676]' : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'}`}>
                      P&amp;L: {n.ptData.pnl >= 0 ? '+' : ''}${Math.abs(n.ptData.pnl).toFixed(2)} ({n.ptData.pnlPct >= 0 ? '+' : ''}{n.ptData.pnlPct.toFixed(1)}%)
                    </span>
                  </div>
                )}
                {n.type === 'paper' && 'ptData' in n && n.ptData.type === 'milestone' && (
                  <div className="flex items-center gap-2 mt-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#FFC107]/10 text-[#FFC107] text-[10px] font-semibold">
                      <i className="ri-trophy-line mr-1" />
                      +{(n.ptData.pnlPct).toFixed(1)}% Return
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}