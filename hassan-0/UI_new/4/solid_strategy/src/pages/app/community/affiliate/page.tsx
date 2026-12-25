import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const affiliateStats = {
  totalEarned: '$48,294.50',
  pendingPayout: '$4,821.00',
  totalReferrals: 847,
  activeReferrals: 342,
  conversionRate: '40.4%',
  tier: 'Diamond',
  tierProgress: 78,
  nextTier: 'Elite',
  commissionRate: '25%',
};

const tiers = [
  { name: 'Silver', requirement: '0-50 refs', commission: '10%', bonus: '—', color: 'text-foreground-400', bg: 'bg-foreground-600/20' },
  { name: 'Gold', requirement: '51-200 refs', commission: '15%', bonus: '$500', color: 'text-secondary-400', bg: 'bg-secondary-500/15' },
  { name: 'Platinum', requirement: '201-500 refs', commission: '20%', bonus: '$2,000', color: 'text-primary-400', bg: 'bg-primary-500/15' },
  { name: 'Diamond', requirement: '501-1000 refs', commission: '25%', bonus: '$5,000 + Swag', color: 'text-accent-400', bg: 'bg-accent-500/15', active: true },
  { name: 'Elite', requirement: '1000+ refs', commission: '30%', bonus: '$10,000 + VIP', color: 'text-amber-300', bg: 'bg-amber-500/10' },
];

const recentCommissions = [
  { id: 1, user: 'CryptoKing', plan: 'Pro Annual', amount: '$117.60', date: '2 hours ago', status: 'Confirmed' },
  { id: 2, user: 'TradeQueen99', plan: 'Pro Monthly', amount: '$12.25', date: '5 hours ago', status: 'Confirmed' },
  { id: 3, user: 'BlockchainMax', plan: 'Enterprise', amount: '$39.80', date: '8 hours ago', status: 'Pending' },
  { id: 4, user: 'DeFiMaster', plan: 'Pro Annual', amount: '$117.60', date: '1 day ago', status: 'Confirmed' },
  { id: 5, user: 'SolanaWhale', plan: 'Pro Monthly', amount: '$12.25', date: '1 day ago', status: 'Confirmed' },
  { id: 6, user: 'BitcoinBull', plan: 'Enterprise Annual', amount: '$381.60', date: '2 days ago', status: 'Confirmed' },
  { id: 7, user: 'AltcoinHunter', plan: 'Pro Monthly', amount: '$12.25', date: '2 days ago', status: 'Confirmed' },
  { id: 8, user: 'TradingPanda', plan: 'Pro Annual', amount: '$117.60', date: '3 days ago', status: 'Confirmed' },
];

const topAffiliates = [
  { rank: 1, name: 'You', referrals: 847, earned: '$48,294', isYou: true },
  { rank: 2, name: 'CryptoWhale', referrals: 721, earned: '$42,100' },
  { rank: 3, name: 'DeFiKing', referrals: 684, earned: '$38,240' },
  { rank: 4, name: 'TradingLegend', referrals: 512, earned: '$28,900' },
  { rank: 5, name: 'AlphaTrader', referrals: 445, earned: '$24,500' },
];

const monthlyEarnings = [
  { month: 'Jan', amount: 2100 }, { month: 'Feb', amount: 2850 }, { month: 'Mar', amount: 3200 },
  { month: 'Apr', amount: 4100 }, { month: 'May', amount: 3800 }, { month: 'Jun', amount: 5200 },
  { month: 'Jul', amount: 6100 },
];

export default function AffiliatePage() {
  const [copied, setCopied] = useState(false);
  const affiliateLink = 'https://tradex.ai/ref/ALEXMARTINEZ';

  const handleCopy = () => {
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Affiliate Program</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Earn up to <span className="text-accent-400 font-semibold">30% commission</span> by referring traders</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400" />
              {affiliateStats.tier} Tier
            </span>
          </div>
        </div>

        {/* Top Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-accent-500/15 flex items-center justify-center group-hover:scale-110 transition-transform">
                <i className="ri-money-dollar-circle-line text-accent-400" />
              </div>
              <span className="text-[11px] text-foreground-500">Total Earned</span>
            </div>
            <p className="text-2xl font-bold text-foreground-50">{affiliateStats.totalEarned}</p>
            <p className="text-[10px] text-foreground-500 mt-1">Lifetime commissions</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-secondary-500/15 flex items-center justify-center group-hover:scale-110 transition-transform">
                <i className="ri-time-line text-secondary-400" />
              </div>
              <span className="text-[11px] text-foreground-500">Pending</span>
            </div>
            <p className="text-2xl font-bold text-foreground-50">{affiliateStats.pendingPayout}</p>
            <p className="text-[10px] text-foreground-500 mt-1">Next payout: Aug 1</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-primary-500/15 flex items-center justify-center group-hover:scale-110 transition-transform">
                <i className="ri-user-add-line text-primary-400" />
              </div>
              <span className="text-[11px] text-foreground-500">Total Refs</span>
            </div>
            <p className="text-2xl font-bold text-foreground-50">{affiliateStats.totalReferrals}</p>
            <p className="text-[10px] text-foreground-500 mt-1">{affiliateStats.activeReferrals} active</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-foreground-800/30 flex items-center justify-center group-hover:scale-110 transition-transform">
                <i className="ri-percent-line text-foreground-400" />
              </div>
              <span className="text-[11px] text-foreground-500">Conversion</span>
            </div>
            <p className="text-2xl font-bold text-foreground-50">{affiliateStats.conversionRate}</p>
            <p className="text-[10px] text-foreground-500 mt-1">{affiliateStats.commissionRate} commission</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column - Affiliate Link + Tiers */}
          <div className="lg:col-span-1 space-y-5">
            {/* Affiliate Link Card */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Your Affiliate Link</h3>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex-1 bg-background-200/60 rounded-xl px-4 py-2.5 text-xs text-foreground-300 font-mono truncate">
                  {affiliateLink}
                </div>
                <button
                  onClick={handleCopy}
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    copied ? 'bg-accent-500 text-white' : 'bg-primary-500 text-white hover:bg-primary-600'
                  }`}
                >
                  <i className={`${copied ? 'ri-check-line' : 'ri-file-copy-line'} text-sm`} />
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-foreground-500">
                Share this link anywhere — social media, blogs, YouTube, email. Every new trader who signs up earns you commission.
              </p>
            </div>

            {/* Tier Progress */}
            <div className="bg-background-100 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Tier Progress</h3>
                <span className="text-xs font-semibold text-accent-400">{affiliateStats.tier} → {affiliateStats.nextTier}</span>
              </div>
              <div className="mb-2">
                <div className="flex justify-between text-[11px] text-foreground-500 mb-1.5">
                  <span>847 referrals</span>
                  <span>1000 needed</span>
                </div>
                <div className="h-2 rounded-full bg-background-200 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent-500 to-primary-500" style={{ width: `${affiliateStats.tierProgress}%` }} />
                </div>
              </div>
              <p className="text-[10px] text-foreground-500 mt-2">
                <i className="ri-rocket-line mr-1 text-accent-400" />
                153 more referrals to reach <span className="text-amber-300 font-semibold">Elite Tier</span> (30% commission + $10K bonus)
              </p>
            </div>

            {/* Tier Table */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Commission Tiers</h3>
              <div className="space-y-1.5">
                {tiers.map((tier) => (
                  <div
                    key={tier.name}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl transition-all ${
                      tier.active ? 'bg-accent-500/5 border border-accent-500/10' : 'bg-background-200/30'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-3 h-3 rounded-full ${tier.bg} flex-shrink-0`}>
                        {tier.active && <span className="block w-full h-full rounded-full bg-accent-400 animate-pulse-soft" />}
                      </div>
                      <div>
                        <span className={`text-xs font-semibold ${tier.color}`}>{tier.name}</span>
                        <span className="text-[10px] text-foreground-500 ml-1.5">{tier.requirement}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-xs font-bold ${tier.color}`}>{tier.commission}</p>
                      <p className="text-[9px] text-foreground-500">{tier.bonus} bonus</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Earnings Chart + Commissions */}
          <div className="lg:col-span-2 space-y-5">
            {/* Monthly Earnings Chart */}
            <div className="bg-background-100 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Monthly Earnings</h3>
                <span className="text-xs text-accent-400 font-semibold">+190% this year</span>
              </div>
              <div className="flex items-end gap-3 h-48 px-1">
                {monthlyEarnings.map((m) => {
                  const maxAmount = Math.max(...monthlyEarnings.map((e) => e.amount));
                  const height = (m.amount / maxAmount) * 100;
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer">
                      <span className="text-[10px] font-semibold text-foreground-300 opacity-0 group-hover:opacity-100 transition-opacity">
                        ${m.amount.toLocaleString()}
                      </span>
                      <div
                        className="w-full rounded-t-lg transition-all duration-500 bg-gradient-to-t from-accent-500/70 to-accent-500/40 hover:from-accent-500/90 hover:to-accent-500/60"
                        style={{ height: `${height}%` }}
                      />
                      <span className="text-[11px] text-foreground-500">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Commissions */}
            <div className="bg-background-100 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Recent Commissions</h3>
                <button className="text-xs text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap">View All →</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">User</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Plan</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Commission</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Date</th>
                      <th className="pb-2 text-left font-medium text-foreground-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/20">
                    {recentCommissions.map((c) => (
                      <tr key={c.id} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-2.5 pr-4 text-foreground-300 font-medium">{c.user}</td>
                        <td className="py-2.5 pr-4 text-foreground-400">{c.plan}</td>
                        <td className="py-2.5 pr-4 font-semibold text-accent-400">{c.amount}</td>
                        <td className="py-2.5 pr-4 text-foreground-500">{c.date}</td>
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            c.status === 'Confirmed' ? 'bg-accent-500/10 text-accent-400' : 'bg-secondary-500/10 text-secondary-400'
                          }`}>
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leaderboard */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Top Affiliates</h3>
              <div className="space-y-2">
                {topAffiliates.map((a) => (
                  <div
                    key={a.rank}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                      a.isYou ? 'bg-primary-500/5 border border-primary-500/10' : 'bg-background-200/30'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold flex-shrink-0 ${
                      a.rank === 1 ? 'bg-secondary-500 text-white' :
                      a.rank === 2 ? 'bg-foreground-400 text-background-50' :
                      a.rank === 3 ? 'bg-orange-700 text-white' :
                      'bg-background-200 text-foreground-500'
                    }`}>
                      {a.rank}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm font-semibold ${a.isYou ? 'text-primary-400' : 'text-foreground-200'}`}>
                        {a.name} {a.isYou && <span className="text-[10px] text-foreground-500 ml-1">(You)</span>}
                      </span>
                    </div>
                    <span className="text-xs text-foreground-400 w-16 text-right">{a.referrals} refs</span>
                    <span className="text-xs font-bold text-accent-400 w-20 text-right">{a.earned}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}