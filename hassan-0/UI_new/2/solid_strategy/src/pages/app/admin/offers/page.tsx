import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

interface Offer {
  id: string;
  name: string;
  description: string;
  discount: string;
  code: string;
  plan: string;
  usage: number;
  maxUsage: number;
  validUntil: string;
  status: 'active' | 'expired' | 'scheduled';
}

const initialOffers: Offer[] = [
  { id: 'o1', name: 'Summer Trading Boost', description: 'Get 30% off on Pro plan for 3 months', discount: '30% OFF', code: 'SUMMER30', plan: 'Pro', usage: 247, maxUsage: 500, validUntil: '2026-08-31', status: 'active' },
  { id: 'o2', name: 'Enterprise Launch Deal', description: 'First month free for Enterprise plan', discount: '1 Month Free', code: 'ENTERPRISE1', plan: 'Enterprise', usage: 89, maxUsage: 200, validUntil: '2026-09-15', status: 'active' },
  { id: 'o3', name: 'Black Friday Early', description: '50% off annual subscription', discount: '50% OFF', code: 'BF2026', plan: 'All Plans', usage: 0, maxUsage: 1000, validUntil: '2026-11-30', status: 'scheduled' },
  { id: 'o4', name: 'Referral Bonus', description: 'Both get 20% off next month', discount: '20% OFF', code: 'REFER20', plan: 'Starter', usage: 512, maxUsage: null as any, validUntil: '2026-12-31', status: 'active' },
  { id: 'o5', name: 'Spring Promo', description: '$50 credit on first deposit', discount: '$50 Credit', code: 'SPRING50', plan: 'Pro', usage: 150, maxUsage: 150, validUntil: '2026-05-01', status: 'expired' },
];

export default function AdminOffersPage() {
  const [offers] = useState<Offer[]>(initialOffers);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'scheduled' | 'expired'>('all');
  const [newOffer, setNewOffer] = useState({ name: '', code: '', discount: '', plan: 'Pro', maxUsage: '', validUntil: '', description: '' });

  const filtered = offers.filter((o) => filter === 'all' || o.status === filter);

  const activeCount = offers.filter((o) => o.status === 'active').length;
  const scheduledCount = offers.filter((o) => o.status === 'scheduled').length;

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link to="/app/admin/dashboard" className="text-xs text-foreground-500 hover:text-foreground-300 transition-colors">
                Admin
              </Link>
              <i className="ri-arrow-right-s-line text-xs text-foreground-500" />
              <span className="text-xs text-foreground-300 font-medium">Offers</span>
            </div>
            <h1 className="text-xl font-bold text-foreground-50">Manage Offers</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{activeCount} active · {scheduledCount} scheduled</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line" />New Offer
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Offers', value: offers.length, icon: 'ri-gift-line', color: '#FFC107' },
            { label: 'Active', value: activeCount, icon: 'ri-checkbox-circle-line', color: '#00E676' },
            { label: 'Total Redemptions', value: '998', icon: 'ri-coupon-line', color: '#FF6B6B' },
            { label: 'Revenue from Offers', value: '$48,250', icon: 'ri-money-dollar-circle-line', color: '#6366F1' },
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

        {/* Filter */}
        <div className="flex items-center gap-2">
          {(['all', 'active', 'scheduled', 'expired'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap ${
                filter === f ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
              }`}
            >
              {f} ({offers.filter((o) => f === 'all' || o.status === f).length})
            </button>
          ))}
        </div>

        {/* Offers List */}
        <div className="space-y-3">
          {filtered.map((offer) => (
            <div key={offer.id} className="glass-card p-5 hover:bg-background-200/40 transition-all">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: offer.status === 'active' ? '#00E67615' : offer.status === 'scheduled' ? '#FFC10715' : '#FF4D6D15' }}
                  >
                    <i
                      className={`text-xl ${offer.status === 'active' ? 'ri-gift-line text-[#00E676]' : offer.status === 'scheduled' ? 'ri-time-line text-[#FFC107]' : 'ri-close-circle-line text-[#FF4D6D]'}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="text-base font-bold text-foreground-100">{offer.name}</h3>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                        offer.status === 'active' ? 'bg-[#00E676]/15 text-[#00E676]' :
                        offer.status === 'scheduled' ? 'bg-[#FFC107]/15 text-[#FFC107]' :
                        'bg-[#FF4D6D]/15 text-[#FF4D6D]'
                      }`}>
                        {offer.status.charAt(0).toUpperCase() + offer.status.slice(1)}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-background-300 text-[10px] text-foreground-500">{offer.plan}</span>
                    </div>
                    <p className="text-sm text-foreground-500 mb-3">{offer.description}</p>
                    <div className="flex items-center gap-4 flex-wrap text-xs">
                      <span className="text-foreground-400">
                        <span className="text-foreground-500">Code: </span>
                        <code className="px-2 py-0.5 rounded-md bg-background-300 text-foreground-200 font-mono">{offer.code}</code>
                      </span>
                      <span className="text-foreground-500">
                        Discount: <span className="text-[#FFC107] font-semibold">{offer.discount}</span>
                      </span>
                      <span className="text-foreground-500">
                        Usage: <span className="text-foreground-300">{offer.usage}{offer.maxUsage ? ` / ${offer.maxUsage}` : ''}</span>
                        {offer.maxUsage && (
                          <span className="ml-2 text-[10px]">({Math.round((offer.usage / offer.maxUsage) * 100)}%)</span>
                        )}
                      </span>
                      <span className="text-foreground-500">
                        Valid until: <span className="text-foreground-300">{offer.validUntil}</span>
                      </span>
                    </div>
                    {/* Usage Bar */}
                    {offer.maxUsage && (
                      <div className="mt-3 max-w-xs">
                        <div className="h-1.5 rounded-full bg-background-200 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.round((offer.usage / offer.maxUsage) * 100)}%`,
                              backgroundColor: offer.status === 'active' ? '#00E676' : '#FFC107',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer">
                    <i className="ri-edit-line text-sm" />
                  </button>
                  <button className="w-8 h-8 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-danger-400 transition-colors cursor-pointer">
                    <i className="ri-delete-bin-line text-sm" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Create Offer Modal */}
        {showCreate && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-lg mx-4 p-6 animate-scale-in max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create New Offer</h3>
                <button onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Offer Name</label>
                  <input
                    value={newOffer.name}
                    onChange={(e) => setNewOffer({ ...newOffer, name: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                    placeholder="e.g. Summer Trading Boost"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Promo Code</label>
                    <input
                      value={newOffer.code}
                      onChange={(e) => setNewOffer({ ...newOffer, code: e.target.value.toUpperCase() })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 font-mono"
                      placeholder="e.g. SUMMER25"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Discount</label>
                    <input
                      value={newOffer.discount}
                      onChange={(e) => setNewOffer({ ...newOffer, discount: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                      placeholder="e.g. 25% OFF"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Plan</label>
                    <select
                      value={newOffer.plan}
                      onChange={(e) => setNewOffer({ ...newOffer, plan: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                    >
                      <option>Starter</option><option>Pro</option><option>Enterprise</option><option>All Plans</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Max Usage</label>
                    <input
                      type="number"
                      value={newOffer.maxUsage}
                      onChange={(e) => setNewOffer({ ...newOffer, maxUsage: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                      placeholder="e.g. 500 (leave empty for unlimited)"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Valid Until</label>
                  <input
                    type="date"
                    value={newOffer.validUntil}
                    onChange={(e) => setNewOffer({ ...newOffer, validUntil: e.target.value })}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                  />
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Description</label>
                  <textarea
                    value={newOffer.description}
                    onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })}
                    rows={2}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 resize-none"
                    placeholder="Describe the offer..."
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Create Offer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}