import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const activePromos = [
  { id: 1, code: 'LAUNCH50', type: 'Percentage', value: '50%', discount: 'Half off first 3 months', usage: '384 used', limit: '500', expires: 'Aug 15, 2026', status: 'Active', applicable: 'Pro Monthly only' },
  { id: 2, code: 'VIP2026', type: 'Fixed', value: '$25', discount: '$25 off any plan', usage: '1,247 used', limit: 'Unlimited', expires: 'Dec 31, 2026', status: 'Active', applicable: 'All plans' },
  { id: 3, code: 'TRADE200', type: 'Percentage', value: '20%', discount: '20% off Annual plans', usage: '892 used', limit: '1,000', expires: 'Sep 30, 2026', status: 'Active', applicable: 'Annual plans only' },
  { id: 4, code: 'WELCOME10', type: 'Fixed', value: '$10', discount: '$10 off first payment', usage: '3,456 used', limit: 'Unlimited', expires: 'No expiry', status: 'Active', applicable: 'All plans' },
];

const expiredPromos = [
  { id: 5, code: 'SUMMER24', type: 'Percentage', value: '30%', discount: '30% off summer', usage: '621 used', limit: '1,000', expires: 'Jun 30, 2026', status: 'Expired' },
  { id: 6, code: 'BETA100', type: 'Fixed', value: '$100', discount: '$100 credit', usage: '892 used', limit: '1,000', expires: 'Mar 15, 2026', status: 'Expired' },
];

const usageStats = {
  totalRedeemed: '6,492',
  totalDiscount: '$187,420',
  avgDiscount: '$28.87',
  mostUsed: 'WELCOME10',
  redemptionRate: '23.4%',
  activeCount: 4,
};

const recentRedemptions = [
  { user: 'CryptoKid', code: 'LAUNCH50', plan: 'Pro Monthly', discount: '$24.50', date: '5 min ago' },
  { user: 'TradeMaster', code: 'VIP2026', plan: 'Pro Annual', discount: '$25.00', date: '12 min ago' },
  { user: 'DeFiQueen', code: 'WELCOME10', plan: 'Pro Monthly', discount: '$10.00', date: '28 min ago' },
  { user: 'BlockchainX', code: 'TRADE200', plan: 'Enterprise Annual', discount: '$39.80', date: '1 hour ago' },
  { user: 'SolanaKid', code: 'LAUNCH50', plan: 'Pro Monthly', discount: '$24.50', date: '2 hours ago' },
  { user: 'NFTRaider', code: 'WELCOME10', plan: 'Starter', discount: '$10.00', date: '2 hours ago' },
  { user: 'YieldFarmer', code: 'VIP2026', plan: 'Pro Annual', discount: '$25.00', date: '3 hours ago' },
  { user: 'QuantWhale', code: 'TRADE200', plan: 'Enterprise Annual', discount: '$39.80', date: '5 hours ago' },
];

export default function PromoCodesPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [newCode, setNewCode] = useState({ code: '', type: 'Percentage', value: '', limit: '', expires: '', applicable: 'All plans' });
  const [created, setCreated] = useState(false);

  const handleCreate = () => {
    if (!newCode.code.trim() || !newCode.value.trim()) return;
    setCreated(true);
    setTimeout(() => {
      setCreated(false);
      setShowCreate(false);
      setNewCode({ code: '', type: 'Percentage', value: '', limit: '', expires: '', applicable: 'All plans' });
    }, 1500);
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Promo Codes</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Create and manage promotional discount codes</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />
            Create Promo Code
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            { label: 'Active Codes', value: '4', icon: 'ri-coupon-line', color: 'text-accent-400', bg: 'bg-accent-500/15' },
            { label: 'Total Redeemed', value: usageStats.totalRedeemed, icon: 'ri-gift-line', color: 'text-primary-400', bg: 'bg-primary-500/15' },
            { label: 'Total Discounts', value: usageStats.totalDiscount, icon: 'ri-money-dollar-circle-line', color: 'text-accent-400', bg: 'bg-accent-500/15' },
            { label: 'Avg Per Use', value: usageStats.avgDiscount, icon: 'ri-percent-line', color: 'text-foreground-50', bg: 'bg-background-200' },
            { label: 'Redemption Rate', value: usageStats.redemptionRate, icon: 'ri-bar-chart-2-line', color: 'text-secondary-400', bg: 'bg-secondary-500/15' },
            { label: 'Most Used', value: usageStats.mostUsed, icon: 'ri-star-line', color: 'text-foreground-50', bg: 'bg-background-200' },
          ].map((s) => (
            <div key={s.label} className="bg-background-100 rounded-2xl p-4 hover:bg-background-200/40 transition-all group">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-7 h-7 rounded-lg ${s.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <i className={`${s.icon} ${s.color} text-sm`} />
                </div>
                <span className="text-[11px] text-foreground-500">{s.label}</span>
              </div>
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left - Active Promos */}
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-background-100 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-foreground-200">Active Promo Codes</h3>
                <span className="text-xs text-accent-400 font-semibold">{usageStats.activeCount} active</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Code</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Type</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Value</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Usage</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Expires</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Applies To</th>
                      <th className="pb-2 text-left font-medium text-foreground-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/20">
                    {activePromos.map((p) => (
                      <tr key={p.id} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-3 pr-3">
                          <span className="px-3 py-1.5 rounded-lg bg-primary-500/10 text-primary-400 text-xs font-bold tracking-wider font-mono">
                            {p.code}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-foreground-400">{p.type}</td>
                        <td className="py-3 pr-3">
                          <span className="font-bold text-accent-400">{p.value}</span>
                          <p className="text-[10px] text-foreground-500 mt-0.5">{p.discount}</p>
                        </td>
                        <td className="py-3 pr-3 text-foreground-300">
                          {p.usage}
                          <p className="text-[10px] text-foreground-500">Limit: {p.limit}</p>
                        </td>
                        <td className="py-3 pr-3 text-foreground-500">{p.expires}</td>
                        <td className="py-3 pr-3 text-foreground-400 text-[11px]">{p.applicable}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-1">
                            <button className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer" title="Edit">
                              <i className="ri-edit-line text-xs" />
                            </button>
                            <button className="w-7 h-7 rounded-lg bg-danger-500/10 flex items-center justify-center text-danger-400 hover:bg-danger-500/20 transition-colors cursor-pointer" title="Deactivate">
                              <i className="ri-close-circle-line text-xs" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Expired Promos */}
            <div className="bg-background-100 rounded-2xl p-5 opacity-70">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Expired / Inactive</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-background-200/60">
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Code</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Value</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Usage</th>
                      <th className="pb-2 text-left font-medium text-foreground-500 pr-3">Expired</th>
                      <th className="pb-2 text-left font-medium text-foreground-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-background-800/20">
                    {expiredPromos.map((p) => (
                      <tr key={p.id} className="hover:bg-background-200/20 transition-colors">
                        <td className="py-2.5 pr-3">
                          <span className="px-3 py-1.5 rounded-lg bg-background-200/40 text-foreground-500 text-xs font-mono">{p.code}</span>
                        </td>
                        <td className="py-2.5 pr-3 text-foreground-400">{p.value} {p.type}</td>
                        <td className="py-2.5 pr-3 text-foreground-400">{p.usage}</td>
                        <td className="py-2.5 pr-3 text-foreground-500">{p.expires}</td>
                        <td className="py-2.5">
                          <span className="px-2 py-0.5 rounded-md bg-background-200 text-foreground-500 text-[10px] font-medium">{p.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right - Recent Redemptions + Quick Stats */}
          <div className="space-y-5">
            {/* Recent Redemptions */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />
                Live Redemptions
              </h3>
              <div className="space-y-2">
                {recentRedemptions.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground-200">{r.user}</p>
                      <p className="text-[10px] text-foreground-500">
                        <span className="text-primary-400 font-mono">{r.code}</span> · {r.plan}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs font-bold text-accent-400">{r.discount}</p>
                      <p className="text-[9px] text-foreground-500">{r.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Create Panel */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Quick Create</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-foreground-500 mb-1 block">Code Name</label>
                  <input
                    placeholder="e.g. BLACKFRIDAY"
                    className="w-full bg-background-200/60 rounded-xl px-3 py-2 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:ring-1 focus:ring-primary-500/40 uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-foreground-500 mb-1 block">Type</label>
                    <select className="w-full bg-background-200/60 rounded-xl px-3 py-2 text-xs text-foreground-200 focus:outline-none cursor-pointer">
                      <option>Percentage</option>
                      <option>Fixed Amount</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-foreground-500 mb-1 block">Value</label>
                    <input placeholder="20" className="w-full bg-background-200/60 rounded-xl px-3 py-2 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:ring-1 focus:ring-primary-500/40" />
                  </div>
                </div>
                <button className="w-full py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
                  <i className="ri-add-line mr-1" />Create Code
                </button>
              </div>
            </div>

            {/* Code template suggestions */}
            <div className="bg-background-100 rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Code Templates</h3>
              <div className="space-y-2">
                {[
                  { name: 'Welcome Discount', code: 'WELCOME20', desc: '20% off first payment', icon: 'ri-user-add-line' },
                  { name: 'Annual Upgrade', code: 'ANNUAL30', desc: '30% off annual plans', icon: 'ri-arrow-up-circle-line' },
                  { name: 'Holiday Sale', code: 'HOLIDAY25', desc: '25% off all plans', icon: 'ri-gift-line' },
                ].map((t) => (
                  <button
                    key={t.code}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-background-200/30 hover:bg-background-200/50 transition-all text-left cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                      <i className={`${t.icon} text-primary-400 text-sm`} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground-200">{t.name}</p>
                      <p className="text-[10px] text-foreground-500">
                        <span className="font-mono text-primary-400">{t.code}</span> — {t.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Create Modal */}
        {showCreate && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="bg-background-100 rounded-2xl border border-background-200/50 w-full max-w-lg mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create Promo Code</h3>
                <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Code</label>
                  <input
                    value={newCode.code}
                    onChange={(e) => setNewCode({ ...newCode, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. LAUNCH2026"
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40 uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Discount Type</label>
                    <select
                      value={newCode.type}
                      onChange={(e) => setNewCode({ ...newCode, type: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                    >
                      <option>Percentage</option>
                      <option>Fixed Amount</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Value</label>
                    <input
                      value={newCode.value}
                      onChange={(e) => setNewCode({ ...newCode, value: e.target.value })}
                      placeholder={newCode.type === 'Percentage' ? '20' : '25'}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Usage Limit</label>
                    <input
                      value={newCode.limit}
                      onChange={(e) => setNewCode({ ...newCode, limit: e.target.value })}
                      placeholder="500"
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Expiry Date</label>
                    <input
                      type="date"
                      value={newCode.expires}
                      onChange={(e) => setNewCode({ ...newCode, expires: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Applies To</label>
                  <select
                    value={newCode.applicable}
                    onChange={(e) => setNewCode({ ...newCode, applicable: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                  >
                    <option>All plans</option>
                    <option>Pro Monthly only</option>
                    <option>Pro Annual only</option>
                    <option>Enterprise only</option>
                    <option>Annual plans only</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                <button
                  onClick={handleCreate}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    created ? 'bg-accent-500 text-white' : 'bg-primary-500 text-white hover:bg-primary-600'
                  }`}
                >
                  {created ? (
                    <><i className="ri-check-line mr-1" />Created!</>
                  ) : (
                    <><i className="ri-add-line mr-1" />Create Code</>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}