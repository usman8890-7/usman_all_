import AppLayout from '@/components/feature/AppLayout';

const exchangeBalances = [
  { name: 'Binance', icon: 'ri-exchange-dollar-line', total: '$84,210.40', usdt: '$18,400', btc: '0.38 BTC', eth: '4.2 ETH', status: 'connected' },
  { name: 'Bybit', icon: 'ri-currency-line', total: '$28,142.10', usdt: '$5,200', btc: '0.12 BTC', eth: '2.8 ETH', status: 'connected' },
  { name: 'OKX', icon: 'ri-global-line', total: '$16,139.80', usdt: '$3,100', btc: '0.05 BTC', eth: '1.42 ETH', status: 'connected' },
];

const recentTransfers = [
  { type: 'Deposit', asset: 'USDT', amount: '+$5,000', from: 'External', to: 'Binance', time: '2h ago', positive: true },
  { type: 'Withdrawal', asset: 'BTC', amount: '-0.1 BTC', from: 'Bybit', to: 'Cold Wallet', time: '1d ago', positive: false },
  { type: 'Internal', asset: 'ETH', amount: '1.5 ETH', from: 'Binance', to: 'Bybit', time: '2d ago', positive: true },
];

export default function WalletOverviewPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Wallet Overview</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Aggregated view across all exchanges</p>
        </div>

        <div className="glass-card p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-foreground-500 mb-1">Total Balance</p>
              <p className="text-3xl font-bold text-foreground-50">$128,492.30</p>
              <p className="text-sm text-accent-400 mt-1">+$1,842.50 (24h)</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'BTC Value', value: '$57,182', sub: '0.584 BTC' },
                { label: 'ETH Value', value: '$28,868', sub: '8.42 ETH' },
                { label: 'Stablecoins', value: '$26,700', sub: 'USDT/USDC' },
              ].map((s) => (
                <div key={s.label} className="bg-background-200/40 rounded-xl p-3">
                  <p className="text-[10px] text-foreground-500">{s.label}</p>
                  <p className="text-sm font-bold text-foreground-100 mt-0.5">{s.value}</p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">{s.sub}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs text-foreground-500 mb-2">By Exchange</p>
              <div className="space-y-2">
                {exchangeBalances.map((e) => (
                  <div key={e.name} className="flex items-center gap-2">
                    <span className="text-xs text-foreground-400 w-14">{e.name}</span>
                    <div className="flex-1 h-2 rounded-full bg-background-200 overflow-hidden">
                      <div className="h-full rounded-full bg-primary-500" style={{ width: `${(parseFloat(e.total.replace(/[$,]/g, '')) / 128492) * 100}%` }} />
                    </div>
                    <span className="text-xs font-medium text-foreground-200 w-20 text-right">{e.total}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Exchange Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {exchangeBalances.map((ex) => (
            <div key={ex.name} className="glass-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center">
                    <i className={`${ex.icon} text-primary-400 text-lg`} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground-100">{ex.name}</h3>
                    <span className="flex items-center gap-1 text-[11px] text-accent-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-400" />Connected
                    </span>
                  </div>
                </div>
                <span className="text-lg font-bold text-foreground-50">{ex.total}</span>
              </div>
              <div className="space-y-2">
                {[
                  { label: 'USDT', value: ex.usdt },
                  { label: 'BTC', value: ex.btc },
                  { label: 'ETH', value: ex.eth },
                ].map((b) => (
                  <div key={b.label} className="flex items-center justify-between text-xs bg-background-200/40 rounded-lg px-3 py-2">
                    <span className="text-foreground-500">{b.label}</span>
                    <span className="font-medium text-foreground-200">{b.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Recent Transfers */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Recent Transfers</h3>
          <div className="space-y-3">
            {recentTransfers.map((t, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl bg-background-200/30">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${t.positive ? 'bg-accent-500/10' : 'bg-danger-500/10'}`}>
                  <i className={`${t.type === 'Deposit' ? 'ri-download-line' : t.type === 'Withdrawal' ? 'ri-upload-line' : 'ri-arrow-left-right-line'} ${t.positive ? 'text-accent-400' : 'text-danger-400'}`} />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground-200">{t.type} · {t.asset}</p>
                  <p className="text-[11px] text-foreground-500">{t.from} → {t.to}</p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${t.positive ? 'text-accent-400' : 'text-danger-400'}`}>{t.amount}</p>
                  <p className="text-[10px] text-foreground-500">{t.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}