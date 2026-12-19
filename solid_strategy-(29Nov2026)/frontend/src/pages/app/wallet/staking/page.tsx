import { useState, useMemo } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

const availablePools = [
  { asset: 'USDT', apy: 5.4, minStake: '50 USDT', duration: 'Flexible', platform: 'Binance Simple Earn' },
  { asset: 'BTC', apy: 2.8, minStake: '0.001 BTC', duration: 'Flexible', platform: 'Binance Earn' },
  { asset: 'ETH', apy: 4.8, minStake: '0.05 ETH', duration: 'Flexible', platform: 'Ethereum 2.0' },
  { asset: 'SOL', apy: 6.8, minStake: '1 SOL', duration: '30 days', platform: 'Native Staking' },
];

export default function StakingPage() {
  const { mode } = useTradingMode();
  const { staking, stakeAsset, unstakePosition } = useTradingEngine(mode);
  const { connections, getLiveBalancesForExchange } = useExchangeConnections();

  const [selectedPool, setSelectedPool] = useState<(typeof availablePools)[number] | null>(null);
  const [stakeAmount, setStakeAmount] = useState('');

  const activeExchanges = useMemo(
    () => Array.from(new Set(connections.filter((c) => c.is_active).map((c) => c.exchange.toLowerCase()))),
    [connections]
  );

  const liveUsdtBalance = useMemo(() => {
    let usdt = 0;
    for (const ex of activeExchanges) {
      const exData = getLiveBalancesForExchange(ex);
      const found = exData.assets.find((a) => a.symbol === 'USDT');
      if (found) usdt += found.rawUsdValue || 0;
    }
    return usdt;
  }, [activeExchanges, getLiveBalancesForExchange]);

  const totalStakedUsd = staking.reduce((s, p) => s + (p.valueUsd || 0), 0);
  const totalEarnedUsd = staking.reduce((s, p) => s + (p.earnedUsd || 0), 0);
  const avgApy =
    staking.length > 0
      ? (staking.reduce((s, p) => s + (p.apy || 0), 0) / staking.length).toFixed(1) + '%'
      : '5.4%';

  const handleConfirmStake = async () => {
    if (!selectedPool) return;
    const amt = parseFloat(stakeAmount);
    if (!amt || amt <= 0) return;
    await stakeAsset({
      asset: selectedPool.asset,
      amount: amt,
      apy: selectedPool.apy,
      duration: selectedPool.duration,
      platform: selectedPool.platform,
    });
    setSelectedPool(null);
    setStakeAmount('');
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Staking &amp; Yield</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              Earn passive yield on idle exchange balances ({mode} mode · Available USDT: ${liveUsdtBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Total Staked', value: `$${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: 'text-foreground-50' },
            { label: 'Total Earned', value: `+$${totalEarnedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: 'text-accent-400' },
            { label: 'Avg Pool APY', value: avgApy, color: 'text-primary-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 tabular-nums ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Active Staking Positions</h3>
          {staking.length === 0 ? (
            <div className="py-8 text-center rounded-xl bg-background-200/20">
              <p className="text-xs font-semibold text-foreground-300">No Active Staking Positions ($0.00 Staked)</p>
              <p className="text-[11px] text-foreground-500 mt-1">
                Select a pool below to stake idle USDT or spot assets from your account.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {staking.map((pos) => (
                <div key={pos.id} className="flex items-center gap-4 p-4 bg-background-200/40 rounded-xl flex-wrap">
                  <div className="w-10 h-10 rounded-xl bg-accent-500/15 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-accent-400">{pos.asset[0]}</span>
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h4 className="text-sm font-semibold text-foreground-100">{pos.asset}</h4>
                      <span className="text-[11px] text-foreground-500">{pos.platform}</span>
                      <span className="px-1.5 py-0.5 text-[10px] bg-accent-500/10 text-accent-400 rounded-md">{pos.status}</span>
                    </div>
                    <p className="text-xs text-foreground-500 tabular-nums">
                      {pos.amount} {pos.asset} · ${pos.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} · {pos.duration}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-accent-400 tabular-nums">{pos.apy}%</p>
                    <p className="text-[10px] text-foreground-500">APY</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-accent-400 tabular-nums">+{pos.earned} {pos.asset}</p>
                    <p className="text-[10px] text-foreground-500">Earned</p>
                  </div>
                  <button
                    onClick={() => unstakePosition(pos.id)}
                    className="px-3 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-xs hover:bg-danger-500/20 cursor-pointer whitespace-nowrap"
                  >
                    Unstake
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">Available Staking Pools</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {availablePools.map((a) => (
              <div key={a.asset} className="bg-background-200/40 rounded-xl p-4 text-center">
                <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center mx-auto mb-2">
                  <span className="text-sm font-bold text-primary-400">{a.asset[0]}</span>
                </div>
                <p className="text-sm font-bold text-foreground-100">{a.asset}</p>
                <p className="text-lg font-bold text-accent-400 mt-1">{a.apy}%</p>
                <p className="text-[10px] text-foreground-500">APY · {a.duration}</p>
                <p className="text-[10px] text-foreground-600 mt-0.5">Min {a.minStake}</p>
                <button
                  onClick={() => {
                    setSelectedPool(a);
                    setStakeAmount('');
                  }}
                  className="w-full mt-3 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs font-semibold hover:bg-primary-500/20 cursor-pointer whitespace-nowrap"
                >
                  Stake {a.asset}
                </button>
              </div>
            ))}
          </div>
        </div>

        {selectedPool && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-sm mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-foreground-50">Stake {selectedPool.asset}</h3>
                <button onClick={() => setSelectedPool(null)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <p className="text-xs text-foreground-400 mb-3">
                {selectedPool.platform} · <strong className="text-accent-400">{selectedPool.apy}% APY</strong> ({selectedPool.duration})
              </p>
              <div>
                <label className="text-xs text-foreground-400 mb-1 block">Amount ({selectedPool.asset})</label>
                <input
                  type="number"
                  value={stakeAmount}
                  onChange={(e) => setStakeAmount(e.target.value)}
                  placeholder={`e.g. 500`}
                  className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                />
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setSelectedPool(null)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer">Cancel</button>
                <button onClick={handleConfirmStake} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer">Confirm Stake</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
