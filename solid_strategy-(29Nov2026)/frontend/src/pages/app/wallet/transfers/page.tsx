import { useState, useMemo } from 'react';
import AppLayout from '@/components/feature/AppLayout';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';

const statusColors: Record<string, string> = {
  Completed: 'text-accent-400 bg-accent-500/10',
  Pending: 'text-secondary-400 bg-secondary-500/10',
  Failed: 'text-danger-400 bg-danger-500/10',
};

export default function TransfersPage() {
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { transfers, createTransfer } = useTradingEngine(mode);
  const { connections, getLiveBalancesForExchange } = useExchangeConnections();

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    type: 'Deposit' as 'Deposit' | 'Withdrawal' | 'Internal',
    asset: 'USDT',
    amount: '',
    from: 'External Wallet',
    to: 'Binance Spot',
  });

  const activeExchanges = useMemo(
    () => Array.from(new Set(connections.filter((c) => c.is_active).map((c) => c.exchange.toLowerCase()))),
    [connections]
  );

  const liveTotalUsd = useMemo(
    () => activeExchanges.reduce((s, ex) => s + (getLiveBalancesForExchange(ex).totalUsd || 0), 0),
    [activeExchanges, getLiveBalancesForExchange]
  );

  const totals = useMemo(() => {
    let deposited = 0;
    let withdrawn = 0;
    for (const t of transfers) {
      if (t.type === 'Deposit' || t.type === 'Gateway Sync') {
        deposited += t.usdValue || t.amount || 0;
      } else if (t.type === 'Withdrawal') {
        withdrawn += t.usdValue || t.amount || 0;
      }
    }
    if (deposited === 0 && mode === 'live' && liveTotalUsd > 0) {
      deposited = liveTotalUsd;
    } else if (deposited === 0 && mode === 'paper') {
      deposited = tradingType === 'spot' ? paperConfig.currentBalance.spot : paperConfig.currentBalance.futures;
    }
    return {
      deposited,
      withdrawn,
      netFlow: deposited - withdrawn,
    };
  }, [transfers, mode, liveTotalUsd, tradingType, paperConfig]);

  const handleCreateTransfer = async () => {
    const amt = parseFloat(form.amount);
    if (!amt || amt <= 0) return;
    await createTransfer({
      type: form.type,
      asset: form.asset,
      amount: amt,
      usdValue: amt,
      from: form.from,
      to: form.to,
    });
    setShowModal(false);
    setForm({ type: 'Deposit', asset: 'USDT', amount: '', from: 'External Wallet', to: 'Binance Spot' });
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Transfers &amp; Ledger</h1>
            <p className="text-sm text-foreground-500 mt-0.5">
              Real-time gateway sync, deposits, withdrawals &amp; internal capital allocations ({mode} mode)
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap"
          >
            <i className="ri-arrow-left-right-line" />Record Transfer
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Total Synced / Deposited', value: `+$${totals.deposited.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: 'text-accent-400' },
            { label: 'Total Withdrawn', value: `-$${totals.withdrawn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: 'text-danger-400' },
            { label: 'Net Account Capital', value: `$${totals.netFlow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: 'text-foreground-50' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 tabular-nums ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-card overflow-x-auto">
          {transfers.length === 0 ? (
            <div className="p-10 text-center">
              <i className="ri-exchange-box-line text-2xl text-foreground-500 mb-2 block" />
              <p className="text-sm font-semibold text-foreground-200">No Transfers Recorded Yet</p>
              <p className="text-xs text-foreground-500 mt-1">
                Link your exchange gateway or click &quot;Record Transfer&quot; to log capital movements.
              </p>
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  {['TX ID', 'Type', 'Asset', 'Amount', 'From', 'To', 'Status', 'Time', 'Reference'].map((h) => (
                    <th key={h} className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-800/30">
                {transfers.map((t) => (
                  <tr key={t.id} className="hover:bg-background-200/20 transition-colors">
                    <td className="p-4 font-mono text-foreground-500">{t.id}</td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          t.type === 'Deposit' || t.type === 'Gateway Sync'
                            ? 'bg-accent-500/10 text-accent-400'
                            : t.type === 'Withdrawal'
                              ? 'bg-danger-500/10 text-danger-400'
                              : 'bg-primary-500/10 text-primary-400'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-foreground-200">{t.asset}</td>
                    <td
                      className={`p-4 font-bold tabular-nums ${
                        t.type === 'Deposit' || t.type === 'Gateway Sync'
                          ? 'text-accent-400'
                          : t.type === 'Withdrawal'
                            ? 'text-danger-400'
                            : 'text-foreground-200'
                      }`}
                    >
                      {t.amountFormatted}
                    </td>
                    <td className="p-4 text-foreground-400">{t.from}</td>
                    <td className="p-4 text-foreground-400">{t.to}</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-lg text-[11px] ${statusColors[t.status] || statusColors.Completed}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="p-4 text-foreground-500 whitespace-nowrap">{t.time}</td>
                    <td className="p-4 font-mono text-foreground-600">{t.txHash}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-foreground-50">Record Capital Transfer</h3>
                <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">Type</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value as 'Deposit' | 'Withdrawal' | 'Internal' })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 cursor-pointer"
                    >
                      <option value="Deposit">Deposit</option>
                      <option value="Withdrawal">Withdrawal</option>
                      <option value="Internal">Internal</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">Asset</label>
                    <select
                      value={form.asset}
                      onChange={(e) => setForm({ ...form, asset: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 cursor-pointer"
                    >
                      <option value="USDT">USDT</option>
                      <option value="USDC">USDC</option>
                      <option value="BTC">BTC</option>
                      <option value="ETH">ETH</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1 block">Amount</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="1000"
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">From</label>
                    <input
                      value={form.from}
                      onChange={(e) => setForm({ ...form, from: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1 block">To</label>
                    <input
                      value={form.to}
                      onChange={(e) => setForm({ ...form, to: e.target.value })}
                      className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm cursor-pointer">Cancel</button>
                <button onClick={handleCreateTransfer} className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer">Confirm Transfer</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
