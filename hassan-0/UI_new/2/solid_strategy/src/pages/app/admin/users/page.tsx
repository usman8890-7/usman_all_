import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

interface User {
  id: string;
  name: string;
  email: string;
  plan: string;
  joined: string;
  status: 'active' | 'pending' | 'suspended';
  bots: number;
  trades: number;
  revenue: string;
}

const users: User[] = [
  { id: 'u1', name: 'Alex DeFi', email: 'alex@tradex.ai', plan: 'Enterprise', joined: 'Jan 15, 2026', status: 'active', bots: 8, trades: 1240, revenue: '$2,840' },
  { id: 'u2', name: 'Sarah Mitchell', email: 'sarah@crypto.com', plan: 'Pro', joined: 'Mar 2, 2026', status: 'active', bots: 4, trades: 680, revenue: '$890' },
  { id: 'u3', name: 'James Rodriguez', email: 'james@trading.io', plan: 'Enterprise', joined: 'Feb 18, 2026', status: 'active', bots: 12, trades: 3200, revenue: '$5,120' },
  { id: 'u4', name: 'Emily Chen', email: 'emily@defi.xyz', plan: 'Starter', joined: 'Jul 28, 2026', status: 'pending', bots: 0, trades: 0, revenue: '$0' },
  { id: 'u5', name: 'Michael Park', email: 'michael@web3.org', plan: 'Pro', joined: 'Apr 10, 2026', status: 'active', bots: 3, trades: 450, revenue: '$620' },
  { id: 'u6', name: 'Lisa Wang', email: 'lisa@crypto.net', plan: 'Enterprise', joined: 'May 5, 2026', status: 'active', bots: 6, trades: 890, revenue: '$1,450' },
  { id: 'u7', name: 'David Kumar', email: 'david@trade.in', plan: 'Starter', joined: 'Jun 20, 2026', status: 'suspended', bots: 1, trades: 42, revenue: '$15' },
  { id: 'u8', name: 'Anna Smith', email: 'anna@invest.io', plan: 'Pro', joined: 'Jul 12, 2026', status: 'active', bots: 2, trades: 210, revenue: '$340' },
  { id: 'u9', name: 'Tom Baker', email: 'tom@algo.trade', plan: 'Enterprise', joined: 'Jan 3, 2026', status: 'active', bots: 15, trades: 5600, revenue: '$8,920' },
  { id: 'u10', name: 'Nina Patel', email: 'nina@crypto.in', plan: 'Pro', joined: 'Mar 28, 2026', status: 'active', bots: 5, trades: 780, revenue: '$980' },
];

const statusStyle: Record<string, string> = {
  active: 'bg-[#00E676]/15 text-[#00E676]',
  pending: 'bg-[#FFC107]/15 text-[#FFC107]',
  suspended: 'bg-[#FF4D6D]/15 text-[#FF4D6D]',
};

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const filtered = users.filter((u) => {
    const matchesSearch = u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase());
    const matchesPlan = planFilter === 'all' || u.plan === planFilter;
    return matchesSearch && matchesPlan;
  });

  const activeUsers = users.filter((u) => u.status === 'active').length;
  const totalRevenue = users.reduce((sum, u) => sum + parseFloat(u.revenue.replace(/[^0-9.]/g, '')), 0);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link to="/app/admin/dashboard" className="text-xs text-foreground-500 hover:text-foreground-300 transition-colors">Admin</Link>
              <i className="ri-arrow-right-s-line text-xs text-foreground-500" />
              <span className="text-xs text-foreground-300 font-medium">Users</span>
            </div>
            <h1 className="text-xl font-bold text-foreground-50">User Management</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{users.length} total users · {activeUsers} active</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Users', value: users.length, icon: 'ri-group-line', color: '#6366F1' },
            { label: 'Active Now', value: activeUsers, icon: 'ri-user-follow-line', color: '#00E676' },
            { label: 'Enterprise Users', value: users.filter(u => u.plan === 'Enterprise').length, icon: 'ri-vip-crown-line', color: '#FFC107' },
            { label: 'Total Revenue', value: `$${(totalRevenue / 1000).toFixed(1)}k`, icon: 'ri-money-dollar-circle-line', color: '#4F7CFF' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${s.color}15` }}>
                <i className={`${s.icon}`} style={{ color: s.color }} />
              </div>
              <div>
                <p className="text-[11px] text-foreground-500">{s.label}</p>
                <p className="text-lg font-bold text-foreground-50">{s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-background-200/60 border border-background-300/50 rounded-xl flex-1 max-w-md">
            <i className="ri-search-line text-sm text-foreground-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="bg-transparent text-sm text-foreground-200 placeholder:text-foreground-500 outline-none w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            {['all', 'Enterprise', 'Pro', 'Starter'].map((p) => (
              <button
                key={p}
                onClick={() => setPlanFilter(p)}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  planFilter === p ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Users Table */}
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">User</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Plan</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Bots</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Trades</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Revenue</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Joined</th>
                  <th className="text-right py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {filtered.map((user) => (
                  <tr key={user.id} className="hover:bg-background-200/20 transition-colors cursor-pointer" onClick={() => setSelectedUser(user)}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-primary-400">
                            {user.name.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground-100 whitespace-nowrap">{user.name}</p>
                          <p className="text-[11px] text-foreground-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        user.plan === 'Enterprise' ? 'bg-[#FFC107]/15 text-[#FFC107]' :
                        user.plan === 'Pro' ? 'bg-primary-500/15 text-primary-400' :
                        'bg-background-300 text-foreground-500'
                      }`}>{user.plan}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${statusStyle[user.status]}`}>
                        {user.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-foreground-300">{user.bots}</td>
                    <td className="py-3 px-4 text-foreground-300">{user.trades.toLocaleString()}</td>
                    <td className="py-3 px-4 text-foreground-300 font-semibold">{user.revenue}</td>
                    <td className="py-3 px-4 text-foreground-500 whitespace-nowrap">{user.joined}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer">
                          <i className="ri-edit-line text-xs" />
                        </button>
                        <button className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-[#FF4D6D] transition-colors cursor-pointer">
                          <i className="ri-more-2-fill text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* User Detail Modal */}
        {selectedUser && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" onClick={() => setSelectedUser(null)}>
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">User Details</h3>
                <button onClick={() => setSelectedUser(null)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="flex items-center gap-4 mb-5">
                <div className="w-14 h-14 rounded-2xl bg-primary-500/15 flex items-center justify-center">
                  <span className="text-lg font-bold text-primary-400">{selectedUser.name.split(' ').map(n => n[0]).join('')}</span>
                </div>
                <div>
                  <p className="text-base font-bold text-foreground-100">{selectedUser.name}</p>
                  <p className="text-sm text-foreground-500">{selectedUser.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-5">
                {[
                  { label: 'Plan', value: selectedUser.plan },
                  { label: 'Status', value: selectedUser.status },
                  { label: 'Bots', value: selectedUser.bots },
                  { label: 'Trades', value: selectedUser.trades },
                  { label: 'Revenue', value: selectedUser.revenue },
                  { label: 'Joined', value: selectedUser.joined },
                ].map((d) => (
                  <div key={d.label} className="bg-background-200/40 rounded-xl p-3">
                    <p className="text-[10px] text-foreground-500 uppercase">{d.label}</p>
                    <p className="text-sm font-semibold text-foreground-100 mt-1">{d.value}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button className="flex-1 py-2.5 rounded-xl bg-[#FFC107]/10 text-[#FFC107] text-sm font-semibold hover:bg-[#FFC107]/20 transition-colors cursor-pointer whitespace-nowrap">
                  Edit User
                </button>
                {selectedUser.status === 'active' ? (
                  <button className="flex-1 py-2.5 rounded-xl bg-[#FF4D6D]/10 text-[#FF4D6D] text-sm font-semibold hover:bg-[#FF4D6D]/20 transition-colors cursor-pointer whitespace-nowrap">
                    Suspend
                  </button>
                ) : (
                  <button className="flex-1 py-2.5 rounded-xl bg-[#00E676]/10 text-[#00E676] text-sm font-semibold hover:bg-[#00E676]/20 transition-colors cursor-pointer whitespace-nowrap">
                    Activate
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}