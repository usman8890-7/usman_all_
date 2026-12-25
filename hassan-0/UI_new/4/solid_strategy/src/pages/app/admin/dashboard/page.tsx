import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

// Admin stat cards data
const adminStats = [
  { label: 'Total Users', value: '12,847', change: '+342 this week', icon: 'ri-group-line', color: '#6366F1' },
  { label: 'Active Bots', value: '4,291', change: '89.2% uptime', icon: 'ri-robot-2-line', color: '#00E676' },
  { label: 'Monthly Revenue', value: '$284,920', change: '+12.4% vs last', icon: 'ri-money-dollar-circle-line', color: '#FFC107' },
  { label: 'Total Trades', value: '3.2M', change: 'Last 30 days', icon: 'ri-exchange-line', color: '#4F7CFF' },
  { label: 'Promo Codes Used', value: '1,423', change: 'Active: 48', icon: 'ri-coupon-line', color: '#FF6B6B' },
  { label: 'Support Tickets', value: '28', change: '4 unresolved', icon: 'ri-question-answer-line', color: '#FFC107' },
];

const recentUsers = [
  { name: 'Sarah Mitchell', email: 'sarah@crypto.com', plan: 'Pro', joined: '2 hours ago', status: 'active' },
  { name: 'James Rodriguez', email: 'james@trading.io', plan: 'Enterprise', joined: '5 hours ago', status: 'active' },
  { name: 'Emily Chen', email: 'emily@defi.xyz', plan: 'Starter', joined: '1 day ago', status: 'pending' },
  { name: 'Michael Park', email: 'michael@web3.org', plan: 'Pro', joined: '2 days ago', status: 'active' },
  { name: 'Lisa Wang', email: 'lisa@crypto.net', plan: 'Enterprise', joined: '3 days ago', status: 'active' },
];

const recentActivity = [
  { action: 'New promo code created', detail: 'SUMMER25 - 25% off Pro plan', time: '10 min ago', type: 'promo' },
  { action: 'Trading pair disabled', detail: 'DOGE/USDT spot trading paused', time: '1 hour ago', type: 'trading' },
  { action: 'User upgraded', detail: 'Alex DeFi upgraded to Enterprise', time: '2 hours ago', type: 'user' },
  { action: 'System update', detail: 'Backtesting engine v3.2 deployed', time: '4 hours ago', type: 'system' },
  { action: 'Risk alert threshold updated', detail: 'Max leverage reduced to 20x', time: '6 hours ago', type: 'trading' },
];

export default function AdminDashboardPage() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Admin Panel</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Complete platform control &amp; management</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-background-200/40 rounded-xl p-1">
              {(['7d', '30d', '90d'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    timeRange === r ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : '90 Days'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Quick Action Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Promo Codes', icon: 'ri-coupon-line', path: '/app/settings/promo-codes', color: '#FF6B6B' },
            { label: 'Offers', icon: 'ri-gift-line', path: '/app/admin/offers', color: '#FFC107' },
            { label: 'Users', icon: 'ri-group-line', path: '/app/admin/users', color: '#6366F1' },
            { label: 'Trading Pairs', icon: 'ri-exchange-line', path: '/app/admin/trading', color: '#00E676' },
            { label: 'API Keys', icon: 'ri-key-2-line', path: '/app/exchange/api-keys', color: '#4F7CFF' },
            { label: 'Audit Logs', icon: 'ri-file-list-3-line', path: '/app/settings/logs', color: '#FF4D6D' },
          ].map((item) => (
            <Link
              key={item.label}
              to={item.path}
              className="glass-card p-4 flex flex-col items-center gap-2 hover:bg-background-200/40 transition-all cursor-pointer group"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                style={{ backgroundColor: `${item.color}15` }}
              >
                <i className={`${item.icon} text-lg`} style={{ color: item.color }} />
              </div>
              <span className="text-xs font-semibold text-foreground-300 whitespace-nowrap">{item.label}</span>
            </Link>
          ))}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {adminStats.map((stat) => (
            <div key={stat.label} className="glass-card p-4 animate-scale-in">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">{stat.label}</p>
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: `${stat.color}15` }}
                >
                  <i className={`${stat.icon} text-xs`} style={{ color: stat.color }} />
                </div>
              </div>
              <p className="text-xl font-bold text-foreground-50">{stat.value}</p>
              <p className="text-[11px] text-foreground-500 mt-1">{stat.change}</p>
            </div>
          ))}
        </div>

        {/* Revenue Chart Placeholder */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground-200">Revenue Overview</h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary-500" />Subscriptions</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#00E676]" />Marketplace Fees</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#FFC107]" />API Access</span>
            </div>
          </div>
          <div className="h-48 flex items-end gap-3 px-2">
            {Array.from({ length: 30 }, (_, i) => {
              const h1 = 35 + Math.sin(i * 0.3) * 20 + Math.random() * 25;
              const h2 = 25 + Math.cos(i * 0.4) * 15 + Math.random() * 15;
              const h3 = 15 + Math.sin(i * 0.5 + 1) * 10 + Math.random() * 10;
              return (
                <div key={i} className="flex-1 flex flex-col justify-end gap-0.5">
                  <div className="w-full rounded-t-sm bg-[#FFC107]/70" style={{ height: `${h3}%` }} />
                  <div className="w-full rounded-t-sm bg-[#00E676]/70" style={{ height: `${h2}%` }} />
                  <div className="w-full rounded-t-sm bg-primary-500/70" style={{ height: `${h1}%` }} />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-2 text-[10px] text-foreground-500">
            <span>Jul 1</span><span>Jul 15</span><span>Jul 30</span>
          </div>
        </div>

        {/* Two Column: Recent Users + Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent Users */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground-200">Recent Signups</h3>
              <Link to="/app/admin/users" className="text-xs text-primary-400 hover:text-primary-300 transition-colors">View All</Link>
            </div>
            <div className="space-y-2">
              {recentUsers.map((user) => (
                <div key={user.email} className="flex items-center gap-3 p-3 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                    <span className="text-xs font-bold text-primary-400">
                      {user.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground-100 truncate">{user.name}</p>
                      <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold ${
                        user.plan === 'Enterprise' ? 'bg-[#FFC107]/15 text-[#FFC107]' :
                        user.plan === 'Pro' ? 'bg-primary-500/15 text-primary-400' :
                        'bg-background-300 text-foreground-500'
                      }`}>{user.plan}</span>
                    </div>
                    <p className="text-xs text-foreground-500 truncate">{user.email}</p>
                  </div>
                  <span className="text-[11px] text-foreground-500 whitespace-nowrap">{user.joined}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-foreground-200">Recent Activity</h3>
              <Link to="/app/settings/logs" className="text-xs text-primary-400 hover:text-primary-300 transition-colors">View All</Link>
            </div>
            <div className="space-y-2">
              {recentActivity.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 p-3 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-colors">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    item.type === 'promo' ? 'bg-[#FF6B6B]/15' :
                    item.type === 'trading' ? 'bg-[#00E676]/15' :
                    item.type === 'user' ? 'bg-[#6366F1]/15' :
                    'bg-background-300'
                  }`}>
                    <i className={`text-sm ${
                      item.type === 'promo' ? 'ri-coupon-line text-[#FF6B6B]' :
                      item.type === 'trading' ? 'ri-exchange-line text-[#00E676]' :
                      item.type === 'user' ? 'ri-user-line text-[#6366F1]' :
                      'ri-settings-line text-foreground-500'
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground-200">{item.action}</p>
                    <p className="text-xs text-foreground-500">{item.detail}</p>
                  </div>
                  <span className="text-[11px] text-foreground-500 whitespace-nowrap">{item.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}