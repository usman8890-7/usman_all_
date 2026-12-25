import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

interface Trader {
  rank: number;
  name: string;
  username: string;
  roi: string;
  followers: string;
  trades: number;
  winRate: string;
  aum: string;
  verified: boolean;
  country: string;
  strategy: string;
  streak: number;
  avatarColor: string;
}

const allTraders: Trader[] = [
  { rank: 1, name: 'AlphaWolf', username: '@alphawolf', roi: '+284.2%', followers: '12.4K', trades: 1842, winRate: '72%', aum: '$4.2M', verified: true, country: 'US', strategy: 'Momentum + Grid', streak: 14, avatarColor: 'bg-secondary-500' },
  { rank: 2, name: 'CryptoSage', username: '@cryptosage', roi: '+241.8%', followers: '9.8K', trades: 1240, winRate: '68%', aum: '$3.1M', verified: true, country: 'KR', strategy: 'Swing Trading', streak: 9, avatarColor: 'bg-primary-500' },
  { rank: 3, name: 'TradeMaster', username: '@trademaster', roi: '+198.4%', followers: '7.2K', trades: 984, winRate: '71%', aum: '$2.8M', verified: true, country: 'GB', strategy: 'Scalping + AI', streak: 22, avatarColor: 'bg-accent-500' },
  { rank: 4, name: 'BullRunner', username: '@bullrunner', roi: '+167.2%', followers: '5.4K', trades: 742, winRate: '64%', aum: '$1.9M', verified: true, country: 'DE', strategy: 'Trend Following', streak: 7, avatarColor: 'bg-foreground-600' },
  { rank: 5, name: 'QuantKing', username: '@quantking', roi: '+142.6%', followers: '4.1K', trades: 2841, winRate: '59%', aum: '$1.4M', verified: false, country: 'SG', strategy: 'Market Making', streak: 5, avatarColor: 'bg-foreground-500' },
  { rank: 6, name: 'NightTrader', username: '@nighttrader', roi: '+128.4%', followers: '3.2K', trades: 642, winRate: '66%', aum: '$980K', verified: true, country: 'JP', strategy: 'Breakout', streak: 12, avatarColor: 'bg-foreground-400' },
  { rank: 7, name: 'SwingLord', username: '@swinglord', roi: '+118.2%', followers: '2.8K', trades: 284, winRate: '73%', aum: '$820K', verified: false, country: 'BR', strategy: 'Swing + Mean Rev', streak: 4, avatarColor: 'bg-danger-500/60' },
  { rank: 8, name: 'CryptoNinja', username: '@cryptoninja', roi: '+104.8%', followers: '2.1K', trades: 1420, winRate: '61%', aum: '$640K', verified: true, country: 'AE', strategy: 'AI Bots', streak: 18, avatarColor: 'bg-foreground-300' },
  { rank: 9, name: 'ArbitrageKing', username: '@arbking', roi: '+98.4%', followers: '1.8K', trades: 420, winRate: '78%', aum: '$520K', verified: true, country: 'CH', strategy: 'Cross-Exchange Arb', streak: 31, avatarColor: 'bg-foreground-800' },
  { rank: 10, name: 'DataWhale', username: '@datawhale', roi: '+87.2%', followers: '1.5K', trades: 3124, winRate: '55%', aum: '$410K', verified: false, country: 'IN', strategy: 'HFT Bots', streak: 3, avatarColor: 'bg-foreground-500' },
  { rank: 11, name: 'MoonShot', username: '@moonshot', roi: '+76.8%', followers: '1.2K', trades: 842, winRate: '62%', aum: '$380K', verified: true, country: 'CA', strategy: 'Momentum', streak: 6, avatarColor: 'bg-foreground-400' },
  { rank: 12, name: 'SafeHaven', username: '@safehaven', roi: '+64.2%', followers: '980', trades: 184, winRate: '82%', aum: '$290K', verified: true, country: 'AU', strategy: 'Conservative', streak: 24, avatarColor: 'bg-accent-500/60' },
];

export default function LeaderboardPage() {
  const [period, setPeriod] = useState('Monthly');
  const [sortBy, setSortBy] = useState('roi');
  const [following, setFollowing] = useState<Set<number>>(new Set());
  const [selectedTrader, setSelectedTrader] = useState<Trader | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTraders = allTraders.filter((t) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return t.name.toLowerCase().includes(q) || t.username.toLowerCase().includes(q) || t.strategy.toLowerCase().includes(q);
    }
    return true;
  });

  const sortedTraders = [...filteredTraders].sort((a, b) => {
    if (sortBy === 'roi') return parseFloat(b.roi) - parseFloat(a.roi);
    if (sortBy === 'winRate') return parseFloat(b.winRate) - parseFloat(a.winRate);
    if (sortBy === 'trades') return b.trades - a.trades;
    if (sortBy === 'followers') return parseFloat(b.followers.replace('K', '000')) - parseFloat(a.followers.replace('K', '000'));
    if (sortBy === 'streak') return b.streak - a.streak;
    return 0;
  });

  const toggleFollow = (rank: number) => {
    setFollowing((prev) => {
      const next = new Set(prev);
      if (next.has(rank)) next.delete(rank);
      else next.add(rank);
      return next;
    });
  };

  const top3 = sortedTraders.slice(0, 3);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Leaderboard</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Top performing traders — rankings updated hourly</p>
          </div>
          <div className="flex items-center gap-2">
            {['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'All Time'].map((p) => (
              <button key={p} onClick={() => setPeriod(p)} className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all whitespace-nowrap ${period === p ? 'bg-primary-500 text-white' : 'bg-background-100 text-foreground-400 hover:text-foreground-200'}`}>{p}</button>
            ))}
          </div>
        </div>

        {/* Top 3 Podium */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {top3.map((t, idx) => {
            const medals = ['ri-medal-fill text-secondary-400', 'ri-medal-fill text-foreground-400', 'ri-medal-fill text-orange-700'];
            return (
              <div key={t.rank} className={`bg-background-100 rounded-2xl p-6 text-center relative overflow-hidden transition-all hover:-translate-y-1 ${t.rank === 1 ? 'border border-secondary-500/20' : ''}`}>
                {t.rank === 1 && (
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-secondary-500/10 text-secondary-400 text-[9px] font-bold">#1</div>
                )}
                <i className={`text-2xl ${medals[idx]} mb-3 block`} />
                <div className={`w-14 h-14 rounded-full ${t.avatarColor} flex items-center justify-center mx-auto mb-3 text-white text-lg font-bold`}>
                  {t.name[0]}
                </div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <h3 className="text-sm font-bold text-foreground-100">{t.name}</h3>
                  {t.verified && <i className="ri-verified-badge-fill text-primary-400 text-xs" />}
                </div>
                <p className="text-[11px] text-foreground-500 mb-1">{t.username} · {t.country}</p>
                <p className="text-2xl font-bold text-accent-400">{t.roi}</p>
                <p className="text-[10px] text-foreground-500 mb-4">{period} ROI</p>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-background-200/40 rounded-lg p-2">
                    <p className="text-[10px] text-foreground-500">Win Rate</p>
                    <p className="text-xs font-semibold text-foreground-200">{t.winRate}</p>
                  </div>
                  <div className="bg-background-200/40 rounded-lg p-2">
                    <p className="text-[10px] text-foreground-500">Streak</p>
                    <p className="text-xs font-semibold text-accent-400">{t.streak}d</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => toggleFollow(t.rank)} className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${following.has(t.rank) ? 'bg-primary-500/10 text-primary-400 border border-primary-500/20' : 'bg-primary-500 text-white hover:bg-primary-600'}`}>
                    {following.has(t.rank) ? 'Following' : 'Follow'}
                  </button>
                  <button onClick={() => setSelectedTrader(t)} className="flex-1 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs font-medium hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
                    View Profile
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Search + Sort */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <i className="ri-search-line absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search traders by name, username, or strategy..." className="w-full bg-background-100 border border-background-200/60 rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40" />
          </div>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="bg-background-100 border border-background-200/60 rounded-xl px-4 py-2.5 text-sm text-foreground-200 focus:outline-none cursor-pointer">
            <option value="roi">Sort: ROI</option>
            <option value="winRate">Sort: Win Rate</option>
            <option value="trades">Sort: Trades</option>
            <option value="followers">Sort: Followers</option>
            <option value="streak">Sort: Win Streak</option>
          </select>
        </div>

        {/* Full Leaderboard Table */}
        <div className="bg-background-100 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60 bg-background-200/20">
                  <th className="p-4 text-left font-medium text-foreground-500 w-[60px]">Rank</th>
                  <th className="p-4 text-left font-medium text-foreground-500">Trader</th>
                  <th className="p-4 text-left font-medium text-foreground-500">{period} ROI</th>
                  <th className="p-4 text-left font-medium text-foreground-500">Strategy</th>
                  <th className="p-4 text-left font-medium text-foreground-500">Win Rate</th>
                  <th className="p-4 text-right font-medium text-foreground-500">Trades</th>
                  <th className="p-4 text-right font-medium text-foreground-500">Streak</th>
                  <th className="p-4 text-right font-medium text-foreground-500">Followers</th>
                  <th className="p-4 text-right font-medium text-foreground-500">AUM</th>
                  <th className="p-4 text-center font-medium text-foreground-500">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/20">
                {sortedTraders.map((t) => (
                  <tr key={t.rank} className="hover:bg-background-200/30 transition-colors">
                    <td className="p-4">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold ${
                        t.rank === 1 ? 'bg-secondary-500 text-white' :
                        t.rank === 2 ? 'bg-foreground-400 text-background-50' :
                        t.rank === 3 ? 'bg-orange-700 text-white' :
                        'bg-background-200 text-foreground-500'
                      }`}>
                        {t.rank}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-full ${t.avatarColor} flex items-center justify-center flex-shrink-0 text-white text-[11px] font-bold`}>
                          {t.name[0]}
                        </div>
                        <div>
                          <div className="flex items-center gap-1">
                            <span className={`font-semibold ${t.verified ? 'text-foreground-100' : 'text-foreground-300'}`}>{t.name}</span>
                            {t.verified && <i className="ri-verified-badge-fill text-primary-400 text-[10px]" />}
                          </div>
                          <p className="text-[10px] text-foreground-500">{t.username} · {t.country}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-bold text-accent-400">{t.roi}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] bg-background-200 text-foreground-400">{t.strategy}</span>
                    </td>
                    <td className="p-4 text-foreground-300 font-semibold">{t.winRate}</td>
                    <td className="p-4 text-right text-foreground-400">{t.trades.toLocaleString()}</td>
                    <td className="p-4 text-right">
                      <span className={`font-semibold ${t.streak >= 10 ? 'text-accent-400' : 'text-foreground-300'}`}>
                        {t.streak}d
                        {t.streak >= 20 && <i className="ri-fire-fill text-secondary-400 ml-1 text-[10px]" />}
                      </span>
                    </td>
                    <td className="p-4 text-right text-foreground-400">{t.followers}</td>
                    <td className="p-4 text-right text-foreground-300 font-medium">{t.aum}</td>
                    <td className="p-4 text-center">
                      <button onClick={() => toggleFollow(t.rank)} className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap ${following.has(t.rank) ? 'bg-primary-500/10 text-primary-400' : 'bg-primary-500 text-white hover:bg-primary-600'}`}>
                        {following.has(t.rank) ? 'Following' : 'Follow'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-[10px] text-foreground-500 flex-wrap">
          <div className="flex items-center gap-1.5">
            <i className="ri-verified-badge-fill text-primary-400 text-xs" />
            Verified Trader
          </div>
          <div className="flex items-center gap-1.5">
            <i className="ri-fire-fill text-secondary-400 text-xs" />
            20+ Day Streak
          </div>
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-secondary-500 text-white text-[9px] font-bold">1</span>
            Top Rank
          </div>
        </div>

        {/* Trader Profile Modal */}
        {selectedTrader && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Trader Profile</h3>
                <button onClick={() => setSelectedTrader(null)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="text-center mb-5">
                <div className={`w-16 h-16 rounded-full ${selectedTrader.avatarColor} flex items-center justify-center mx-auto mb-3 text-white text-xl font-bold`}>
                  {selectedTrader.name[0]}
                </div>
                <div className="flex items-center justify-center gap-1 mb-1">
                  <h3 className="text-lg font-bold text-foreground-50">{selectedTrader.name}</h3>
                  {selectedTrader.verified && <i className="ri-verified-badge-fill text-primary-400" />}
                </div>
                <p className="text-xs text-foreground-500">{selectedTrader.username} · {selectedTrader.country}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="bg-background-200/40 rounded-xl p-3 text-center">
                  <p className="text-[10px] text-foreground-500">{period} ROI</p>
                  <p className="text-base font-bold text-accent-400 mt-1">{selectedTrader.roi}</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-3 text-center">
                  <p className="text-[10px] text-foreground-500">Win Rate</p>
                  <p className="text-base font-bold text-foreground-100 mt-1">{selectedTrader.winRate}</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-3 text-center">
                  <p className="text-[10px] text-foreground-500">Streak</p>
                  <p className="text-base font-bold text-accent-400 mt-1">{selectedTrader.streak}d</p>
                </div>
              </div>
              <div className="space-y-2 mb-5">
                <div className="flex justify-between text-xs"><span className="text-foreground-500">Strategy</span><span className="text-foreground-200">{selectedTrader.strategy}</span></div>
                <div className="flex justify-between text-xs"><span className="text-foreground-500">Total Trades</span><span className="text-foreground-200">{selectedTrader.trades.toLocaleString()}</span></div>
                <div className="flex justify-between text-xs"><span className="text-foreground-500">Followers</span><span className="text-foreground-200">{selectedTrader.followers}</span></div>
                <div className="flex justify-between text-xs"><span className="text-foreground-500">AUM</span><span className="text-foreground-200">{selectedTrader.aum}</span></div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => toggleFollow(selectedTrader.rank)} className={`flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap ${following.has(selectedTrader.rank) ? 'bg-primary-500/10 text-primary-400' : 'bg-primary-500 text-white hover:bg-primary-600'}`}>
                  {following.has(selectedTrader.rank) ? 'Following' : 'Follow'}
                </button>
                <button className="flex-1 py-2.5 rounded-xl bg-accent-500 text-white text-sm font-semibold hover:bg-accent-600 cursor-pointer whitespace-nowrap">
                  Copy Trade
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}