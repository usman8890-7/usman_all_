import AppLayout from '@/components/feature/AppLayout';

const stakingPositions = [
  { asset: 'ETH', amount: '2.0 ETH', value: '$6,857', apy: '4.8%', earned: '+0.048 ETH', platform: 'Ethereum 2.0', duration: 'Flexible', status: 'Active' },
  { asset: 'SOL', amount: '50 SOL', value: '$8,620', apy: '6.2%', earned: '+1.55 SOL', platform: 'Native Staking', duration: '30 days', status: 'Active' },
  { asset: 'BNB', amount: '5 BNB', value: '$3,141', apy: '3.4%', earned: '+0.085 BNB', platform: 'Binance Earn', duration: 'Flexible', status: 'Active' },
];

const available = [
  { asset: 'ADA', apy: '5.1%', minStake: '10 ADA', duration: 'Flexible' },
  { asset: 'DOT', apy: '12.4%', minStake: '1 DOT', duration: '28 days' },
  { asset: 'MATIC', apy: '8.2%', minStake: '1 MATIC', duration: 'Flexible' },
  { asset: 'ATOM', apy: '14.8%', minStake: '0.1 ATOM', duration: '21 days' },
];

export default function StakingPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div>
          <h1 className="text-xl font-bold text-foreground-50">Staking</h1>
          <p className="text-sm text-foreground-500 mt-0.5">Earn passive rewards on your crypto</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Staked', value: '$18,618', color: 'text-foreground-50' },
            { label: 'Total Earned', value: '+$284.40', color: 'text-accent-400' },
            { label: 'Avg APY', value: '4.8%', color: 'text-primary-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Active Positions</h3>
          <div className="space-y-3">
            {stakingPositions.map((pos) => (
              <div key={pos.asset} className="flex items-center gap-4 p-4 bg-background-200/40 rounded-xl">
                <div className="w-10 h-10 rounded-xl bg-accent-500/15 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-accent-400">{pos.asset[0]}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="text-sm font-semibold text-foreground-100">{pos.asset}</h4>
                    <span className="text-[11px] text-foreground-500">{pos.platform}</span>
                    <span className="px-1.5 py-0.5 text-[10px] bg-accent-500/10 text-accent-400 rounded-md">{pos.status}</span>
                  </div>
                  <p className="text-xs text-foreground-500">{pos.amount} · {pos.value} · {pos.duration}</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-accent-400">{pos.apy}</p>
                  <p className="text-[10px] text-foreground-500">APY</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-accent-400">{pos.earned}</p>
                  <p className="text-[10px] text-foreground-500">Earned</p>
                </div>
                <button className="px-3 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-xs hover:bg-danger-500/20 cursor-pointer whitespace-nowrap">Unstake</button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Available to Stake</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {available.map((a) => (
              <div key={a.asset} className="bg-background-200/40 rounded-xl p-4 text-center">
                <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center mx-auto mb-2">
                  <span className="text-sm font-bold text-primary-400">{a.asset[0]}</span>
                </div>
                <p className="text-sm font-bold text-foreground-100">{a.asset}</p>
                <p className="text-lg font-bold text-accent-400 mt-1">{a.apy}</p>
                <p className="text-[10px] text-foreground-500">APY · {a.duration}</p>
                <p className="text-[10px] text-foreground-600 mt-0.5">Min {a.minStake}</p>
                <button className="w-full mt-3 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs font-semibold hover:bg-primary-500/20 cursor-pointer whitespace-nowrap">Stake</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}