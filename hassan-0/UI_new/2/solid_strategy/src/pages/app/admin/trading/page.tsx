import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

interface TradingPair {
  id: string;
  pair: string;
  exchange: string;
  type: 'spot' | 'futures';
  status: 'enabled' | 'disabled' | 'maintenance';
  minOrder: string;
  maxLeverage: string;
  dailyVolume: string;
  fee: string;
}

const pairs: TradingPair[] = [
  { id: 'p1', pair: 'BTC/USDT', exchange: 'Binance', type: 'spot', status: 'enabled', minOrder: '0.0001 BTC', maxLeverage: '125x', dailyVolume: '$4.2B', fee: '0.1%' },
  { id: 'p2', pair: 'ETH/USDT', exchange: 'Binance', type: 'spot', status: 'enabled', minOrder: '0.001 ETH', maxLeverage: '100x', dailyVolume: '$2.1B', fee: '0.1%' },
  { id: 'p3', pair: 'SOL/USDT', exchange: 'Bybit', type: 'futures', status: 'enabled', minOrder: '0.1 SOL', maxLeverage: '50x', dailyVolume: '$890M', fee: '0.05%' },
  { id: 'p4', pair: 'BNB/USDT', exchange: 'Binance', type: 'spot', status: 'enabled', minOrder: '0.01 BNB', maxLeverage: '75x', dailyVolume: '$560M', fee: '0.1%' },
  { id: 'p5', pair: 'XRP/USDT', exchange: 'KuCoin', type: 'spot', status: 'disabled', minOrder: '1 XRP', maxLeverage: '50x', dailyVolume: '$320M', fee: '0.1%' },
  { id: 'p6', pair: 'DOGE/USDT', exchange: 'OKX', type: 'futures', status: 'maintenance', minOrder: '10 DOGE', maxLeverage: '20x', dailyVolume: '$180M', fee: '0.05%' },
  { id: 'p7', pair: 'AVAX/USDT', exchange: 'Binance', type: 'spot', status: 'enabled', minOrder: '0.1 AVAX', maxLeverage: '50x', dailyVolume: '$210M', fee: '0.1%' },
  { id: 'p8', pair: 'MATIC/USDT', exchange: 'Bybit', type: 'futures', status: 'enabled', minOrder: '1 MATIC', maxLeverage: '25x', dailyVolume: '$145M', fee: '0.05%' },
  { id: 'p9', pair: 'LINK/USDT', exchange: 'Binance', type: 'spot', status: 'enabled', minOrder: '0.1 LINK', maxLeverage: '50x', dailyVolume: '$280M', fee: '0.1%' },
  { id: 'p10', pair: 'ADA/USDT', exchange: 'KuCoin', type: 'spot', status: 'enabled', minOrder: '1 ADA', maxLeverage: '25x', dailyVolume: '$190M', fee: '0.1%' },
];

const statusStyle: Record<string, string> = {
  enabled: 'bg-[#00E676]/15 text-[#00E676]',
  disabled: 'bg-[#FF4D6D]/15 text-[#FF4D6D]',
  maintenance: 'bg-[#FFC107]/15 text-[#FFC107]',
};

const statusDot: Record<string, string> = {
  enabled: 'bg-[#00E676]',
  disabled: 'bg-[#FF4D6D]',
  maintenance: 'bg-[#FFC107]',
};

export default function AdminTradingPage() {
  const [search, setSearch] = useState('');
  const [exchangeFilter, setExchangeFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const exchanges = ['all', ...new Set(pairs.map(p => p.exchange))];

  const filtered = pairs.filter((p) => {
    const matchesSearch = p.pair.toLowerCase().includes(search.toLowerCase());
    const matchesExchange = exchangeFilter === 'all' || p.exchange === exchangeFilter;
    const matchesType = typeFilter === 'all' || p.type === typeFilter;
    return matchesSearch && matchesExchange && matchesType;
  });

  const enabledCount = pairs.filter((p) => p.status === 'enabled').length;

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link to="/app/admin/dashboard" className="text-xs text-foreground-500 hover:text-foreground-300 transition-colors">Admin</Link>
              <i className="ri-arrow-right-s-line text-xs text-foreground-500" />
              <span className="text-xs text-foreground-300 font-medium">Trading Pairs</span>
            </div>
            <h1 className="text-xl font-bold text-foreground-50">Trading Controls</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{pairs.length} pairs · {enabledCount} enabled</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-add-line" />Add Pair
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Pairs', value: pairs.length, icon: 'ri-exchange-line', color: '#00E676' },
            { label: 'Spot Pairs', value: pairs.filter(p => p.type === 'spot').length, icon: 'ri-coins-line', color: '#4F7CFF' },
            { label: 'Futures Pairs', value: pairs.filter(p => p.type === 'futures').length, icon: 'ri-rocket-2-line', color: '#FFC107' },
            { label: '24h Volume', value: '$8.9B', icon: 'ri-bar-chart-line', color: '#6366F1' },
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

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-background-200/60 border border-background-300/50 rounded-xl flex-1 max-w-md">
            <i className="ri-search-line text-sm text-foreground-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search trading pairs..."
              className="bg-transparent text-sm text-foreground-200 placeholder:text-foreground-500 outline-none w-full"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-foreground-500 mr-1">Exchange:</span>
            {exchanges.map((e) => (
              <button
                key={e}
                onClick={() => setExchangeFilter(e)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap capitalize ${
                  exchangeFilter === e ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-foreground-500 mr-1">Type:</span>
            {['all', 'spot', 'futures'].map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap ${
                  typeFilter === t ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Pairs Table */}
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Pair</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Exchange</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Min Order</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Max Lev</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">24h Volume</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Fee</th>
                  <th className="text-right py-3 px-4 font-medium text-foreground-500 whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {filtered.map((pair) => (
                  <tr key={pair.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="py-3 px-4">
                      <span className="text-sm font-bold text-foreground-100 font-mono">{pair.pair}</span>
                    </td>
                    <td className="py-3 px-4 text-foreground-400">{pair.exchange}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        pair.type === 'spot' ? 'bg-primary-500/15 text-primary-400' : 'bg-[#FFC107]/15 text-[#FFC107]'
                      }`}>{pair.type.toUpperCase()}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold ${statusStyle[pair.status]}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusDot[pair.status]}`} />
                        {pair.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-foreground-300">{pair.minOrder}</td>
                    <td className="py-3 px-4 text-foreground-300">{pair.maxLeverage}</td>
                    <td className="py-3 px-4 text-foreground-300">{pair.dailyVolume}</td>
                    <td className="py-3 px-4 text-foreground-300">{pair.fee}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {pair.status === 'enabled' ? (
                          <button className="px-2.5 py-1.5 rounded-lg bg-[#FFC107]/10 text-[#FFC107] text-[11px] font-semibold hover:bg-[#FFC107]/20 transition-colors cursor-pointer whitespace-nowrap">
                            <i className="ri-pause-line text-xs mr-1" />Pause
                          </button>
                        ) : (
                          <button className="px-2.5 py-1.5 rounded-lg bg-[#00E676]/10 text-[#00E676] text-[11px] font-semibold hover:bg-[#00E676]/20 transition-colors cursor-pointer whitespace-nowrap">
                            <i className="ri-play-line text-xs mr-1" />Enable
                          </button>
                        )}
                        <button className="w-7 h-7 rounded-lg bg-background-200/60 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer">
                          <i className="ri-edit-line text-xs" />
                        </button>
                        <button className="w-7 h-7 rounded-lg bg-[#FF4D6D]/10 flex items-center justify-center text-[#FF4D6D] hover:bg-[#FF4D6D]/20 transition-colors cursor-pointer">
                          <i className="ri-delete-bin-line text-xs" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Global Trading Settings */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Global Trading Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Spot Trading', desc: 'Enable/disable spot trading globally', enabled: true },
              { label: 'Futures Trading', desc: 'Enable/disable futures trading globally', enabled: true },
              { label: 'New User Trading', desc: 'Allow new users to trade immediately', enabled: true },
              { label: 'Max Leverage Limit', desc: 'Global maximum leverage for all users', value: '125x' },
              { label: 'Min Trade Size', desc: 'Minimum order size in USDT', value: '$10' },
              { label: 'Trading Fee (Maker)', desc: 'Maker fee for all pairs', value: '0.1%' },
              { label: 'Trading Fee (Taker)', desc: 'Taker fee for all pairs', value: '0.1%' },
              { label: 'KYC Required', desc: 'Require KYC before trading', enabled: false },
              { label: 'Maintenance Mode', desc: 'Put trading in maintenance', enabled: false },
            ].map((setting) => (
              <div key={setting.label} className="bg-background-200/30 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground-200">{setting.label}</p>
                  <p className="text-[11px] text-foreground-500 mt-0.5">{setting.desc}</p>
                </div>
                {'enabled' in setting ? (
                  <button
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                      setting.enabled ? 'bg-[#00E676]' : 'bg-background-300'
                    }`}
                  >
                    <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                      setting.enabled ? 'left-[22px]' : 'left-0.5'
                    }`} />
                  </button>
                ) : (
                  <span className="text-sm font-bold text-foreground-100">{setting.value}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Add Pair Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in" onClick={() => setShowAddModal(false)}>
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Add Trading Pair</h3>
                <button onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Base Currency</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>BTC</option><option>ETH</option><option>SOL</option><option>BNB</option><option>XRP</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Quote Currency</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>USDT</option><option>USDC</option><option>BUSD</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>Binance</option><option>Bybit</option><option>OKX</option><option>KuCoin</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Type</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>Spot</option><option>Futures</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Min Order Size</label>
                    <input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="e.g. 0.001" />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Max Leverage</label>
                    <input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="e.g. 50x" />
                  </div>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                <button onClick={() => setShowAddModal(false)} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">Add Pair</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}