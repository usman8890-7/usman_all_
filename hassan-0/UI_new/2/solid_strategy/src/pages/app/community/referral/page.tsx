import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const referralStats = {
  totalInvites: 284,
  signedUp: 125,
  activeUsers: 68,
  earnings: '$12,420',
  referralCode: 'ALEXVIP2026',
  referralLink: 'https://tradex.ai/invite/ALEXVIP2026',
};

const referralMilestones = [
  { count: 5, reward: '$25 bonus', achieved: true, icon: 'ri-gift-line' },
  { count: 15, reward: '1 Month Pro Free', achieved: true, icon: 'ri-vip-crown-line' },
  { count: 50, reward: '$250 bonus', achieved: true, icon: 'ri-money-dollar-circle-line' },
  { count: 100, reward: 'Lifetime 10% off', achieved: true, icon: 'ri-discount-percent-line' },
  { count: 250, reward: '$1,000 bonus + Swag Box', achieved: false, icon: 'ri-trophy-line' },
  { count: 500, reward: 'VIP Dinner + $5,000', achieved: false, icon: 'ri-star-line' },
];

const invitedUsers = [
  { name: 'Sarah Chen', email: 'sarah@crypto.dev', joined: 'Yes', active: true, plan: 'Pro Annual', earned: '$117.60', date: 'Jul 20' },
  { name: 'Marcus Webb', email: 'marcus@web3.io', joined: 'Yes', active: true, plan: 'Pro Monthly', earned: '$12.25', date: 'Jul 15' },
  { name: 'Priya Patel', email: 'priya@trading.in', joined: 'Yes', active: false, plan: 'Starter', earned: '$0', date: 'Jul 10' },
  { name: 'James Rodriguez', email: 'james@defi.xyz', joined: 'Yes', active: true, plan: 'Enterprise', earned: '$39.80', date: 'Jul 5' },
  { name: 'Lisa Thompson', email: 'lisa@quant.tech', joined: 'No', active: false, plan: '—', earned: '$0', date: 'Jun 28' },
  { name: 'Tom Baker', email: 'tom@hodler.co', joined: 'Yes', active: true, plan: 'Pro Annual', earned: '$117.60', date: 'Jun 20' },
  { name: 'Amina Yusuf', email: 'amina@crypto.ng', joined: 'Yes', active: true, plan: 'Pro Monthly', earned: '$12.25', date: 'Jun 12' },
  { name: 'David Kim', email: 'david@trading.kr', joined: 'No', active: false, plan: '—', earned: '$0', date: 'Jun 1' },
];

export default function ReferralPage() {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [email, setEmail] = useState('');
  const [invited, setInvited] = useState(false);
  const [recentInvites, setRecentInvites] = useState<string[]>([]);

  const handleInvite = () => {
    if (!email.trim()) return;
    setRecentInvites((prev) => [email, ...prev].slice(0, 5));
    setEmail('');
    setInvited(true);
    setTimeout(() => setInvited(false), 2500);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralStats.referralLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyCode = () => {
    navigator.clipboard.writeText(referralStats.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Referral Program</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Invite friends and earn rewards when they start trading</p>
          </div>
          <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold">
            <i className="ri-gift-line" />
            Earned: {referralStats.earnings}
          </span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <p className="text-xs text-foreground-500 mb-1">Total Invites</p>
            <p className="text-2xl font-bold text-foreground-50">{referralStats.totalInvites}</p>
            <p className="text-[10px] text-foreground-500 mt-1">Sent</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <p className="text-xs text-foreground-500 mb-1">Signed Up</p>
            <p className="text-2xl font-bold text-primary-400">{referralStats.signedUp}</p>
            <p className="text-[10px] text-foreground-500 mt-1">{((referralStats.signedUp / referralStats.totalInvites) * 100).toFixed(0)}% conversion</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <p className="text-xs text-foreground-500 mb-1">Active Users</p>
            <p className="text-2xl font-bold text-accent-400">{referralStats.activeUsers}</p>
            <p className="text-[10px] text-foreground-500 mt-1">Trading now</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <p className="text-xs text-foreground-500 mb-1">Total Earned</p>
            <p className="text-2xl font-bold text-accent-400">{referralStats.earnings}</p>
            <p className="text-[10px] text-foreground-500 mt-1">Lifetime</p>
          </div>
          <div className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
            <p className="text-xs text-foreground-500 mb-1">Avg Per User</p>
            <p className="text-2xl font-bold text-foreground-50">$99.36</p>
            <p className="text-[10px] text-foreground-500 mt-1">Per active ref</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left - Share + Milestones */}
          <div className="space-y-5">
            {/* Share Card */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Share Your Referral</h3>

              {/* Referral Link */}
              <label className="text-[11px] text-foreground-500 mb-1.5 block">Your Link</label>
              <div className="flex items-center gap-2 mb-4">
                <div className="flex-1 bg-background-200/60 rounded-xl px-4 py-2.5 text-xs text-foreground-300 font-mono truncate">
                  {referralStats.referralLink}
                </div>
                <button
                  onClick={copyLink}
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    copiedLink ? 'bg-accent-500 text-white' : 'bg-primary-500 text-white hover:bg-primary-600'
                  }`}
                >
                  <i className={`${copiedLink ? 'ri-check-line' : 'ri-file-copy-line'} text-sm`} />
                  Copy
                </button>
              </div>

              {/* Referral Code */}
              <label className="text-[11px] text-foreground-500 mb-1.5 block">Or use code</label>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex-1 bg-background-200/60 rounded-xl px-4 py-2.5 flex items-center gap-2">
                  <span className="text-sm font-bold text-accent-400 tracking-widest">{referralStats.referralCode}</span>
                </div>
                <button
                  onClick={copyCode}
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    copiedCode ? 'bg-accent-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
                  }`}
                >
                  <i className={`${copiedCode ? 'ri-check-line' : 'ri-file-copy-line'} text-sm`} />
                  Copy Code
                </button>
              </div>

              {/* Share buttons */}
              <p className="text-[11px] text-foreground-500 mb-2">Share directly</p>
              <div className="flex items-center gap-2 flex-wrap">
                {[
                  { icon: 'ri-twitter-x-line', label: 'X', color: 'bg-foreground-800/30 hover:bg-foreground-800/50' },
                  { icon: 'ri-telegram-line', label: 'Telegram', color: 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-400' },
                  { icon: 'ri-discord-line', label: 'Discord', color: 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400' },
                  { icon: 'ri-mail-line', label: 'Email', color: 'bg-background-200/60 hover:bg-background-300/60' },
                ].map((s) => (
                  <button
                    key={s.label}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${s.color} text-foreground-300`}
                  >
                    <i className={`${s.icon} text-sm`} />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Invite by Email */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Invite by Email</h3>
              <div className="flex items-center gap-2">
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="friend@email.com"
                  className="flex-1 bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
                  onKeyDown={(e) => { if (e.key === 'Enter') handleInvite(); }}
                />
                <button
                  onClick={handleInvite}
                  className="px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Send
                </button>
              </div>
              {invited && (
                <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-accent-500/10 border border-accent-500/20 text-xs text-accent-400 animate-scale-in">
                  <i className="ri-check-line" />
                  Invitation sent successfully!
                </div>
              )}
              {recentInvites.length > 0 && (
                <div className="mt-3 space-y-1">
                  <p className="text-[10px] text-foreground-500 mb-1.5">Recently invited</p>
                  {recentInvites.map((e, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-background-200/30 text-xs text-foreground-400">
                      <i className="ri-mail-send-line text-[10px] text-primary-400" />
                      {e}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Milestones */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Milestone Rewards</h3>
              <div className="space-y-3">
                {referralMilestones.map((m, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                      m.achieved ? 'bg-accent-500/3 border border-accent-500/8' : 'bg-background-200/30 opacity-50'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      m.achieved ? 'bg-accent-500/15 text-accent-400' : 'bg-background-200 text-foreground-600'
                    }`}>
                      <i className={`${m.icon} text-sm`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold ${m.achieved ? 'text-foreground-200' : 'text-foreground-500'}`}>
                        {m.count} Referrals
                      </p>
                      <p className={`text-[10px] ${m.achieved ? 'text-accent-400' : 'text-foreground-600'}`}>
                        {m.reward}
                      </p>
                    </div>
                    {m.achieved ? (
                      <i className="ri-check-double-line text-accent-400 text-lg flex-shrink-0" />
                    ) : (
                      <span className="text-[10px] text-foreground-600 flex-shrink-0">Locked</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right - Invited Users Table */}
          <div className="lg:col-span-2">
            <div className="bg-background-100 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Invited Users</h3>
                <div className="flex items-center gap-2 text-xs text-foreground-500">
                  <span>{referralStats.signedUp} joined</span>
                  <span className="w-1 h-1 rounded-full bg-foreground-500" />
                  <span>{referralStats.activeUsers} active</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Name</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Email</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Joined</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Active</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Plan</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-4">Earned</th>
                      <th className="pb-2 text-left font-medium text-foreground-500">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/20">
                    {invitedUsers.map((u, i) => (
                      <tr key={i} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                              <span className="text-[10px] font-bold text-primary-400">{u.name[0]}</span>
                            </div>
                            <span className="font-medium text-foreground-200">{u.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-foreground-500">{u.email}</td>
                        <td className="py-2.5 pr-4">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            u.joined === 'Yes' ? 'bg-accent-500/10 text-accent-400' : 'bg-background-200 text-foreground-500'
                          }`}>{u.joined}</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          {u.active ? (
                            <span className="flex items-center gap-1 text-accent-400 text-[11px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-accent-400" />
                              Active
                            </span>
                          ) : (
                            <span className="text-foreground-600 text-[11px]">Inactive</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-foreground-400">{u.plan}</td>
                        <td className="py-2.5 pr-4">
                          <span className={u.earned === '$0' ? 'text-foreground-600' : 'text-accent-400 font-semibold'}>{u.earned}</span>
                        </td>
                        <td className="py-2.5 text-foreground-500">{u.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payout History */}
            <div className="bg-background-100 rounded-2xl p-5 mt-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Payout History</h3>
                <button className="text-xs text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap">View All →</button>
              </div>
              <div className="space-y-2">
                {[
                  { date: 'Jul 1, 2026', amount: '$2,840.50', method: 'Crypto (USDT)', status: 'Paid', txHash: '0x7a3b...8f2c' },
                  { date: 'Jun 1, 2026', amount: '$3,120.00', method: 'Crypto (USDT)', status: 'Paid', txHash: '0x4d2f...a1b9' },
                  { date: 'May 1, 2026', amount: '$2,450.80', method: 'Bank Transfer', status: 'Paid', txHash: '—' },
                ].map((p, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-accent-500/15 flex items-center justify-center flex-shrink-0">
                        <i className="ri-arrow-down-line text-accent-400 text-sm" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground-200">{p.date}</p>
                        <p className="text-[10px] text-foreground-500">{p.method} · {p.txHash}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-accent-400">{p.amount}</p>
                      <p className="text-[10px] text-accent-400/70">{p.status}</p>
                    </div>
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