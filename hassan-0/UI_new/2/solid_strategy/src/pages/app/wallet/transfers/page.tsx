import AppLayout from '@/components/feature/AppLayout';

const transfers = [
  { id: 'TXN-001', type: 'Deposit', asset: 'USDT', amount: '+$5,000', from: 'External Wallet', to: 'Binance', status: 'Completed', time: '2h ago', txHash: '0x3f8a...9k2m' },
  { id: 'TXN-002', type: 'Withdrawal', asset: 'BTC', amount: '-0.1 BTC', from: 'Bybit', to: 'Cold Wallet', status: 'Completed', time: '1d ago', txHash: '0x7c2b...4n8p' },
  { id: 'TXN-003', type: 'Internal', asset: 'ETH', amount: '1.5 ETH', from: 'Binance', to: 'Bybit', status: 'Completed', time: '2d ago', txHash: '—' },
  { id: 'TXN-004', type: 'Deposit', asset: 'SOL', amount: '+50 SOL', from: 'External', to: 'OKX', status: 'Pending', time: '3d ago', txHash: '0x2d4e...7q1r' },
  { id: 'TXN-005', type: 'Withdrawal', asset: 'USDT', amount: '-$2,000', from: 'KuCoin', to: 'Bank', status: 'Failed', time: '5d ago', txHash: '—' },
];

const statusColors: Record<string, string> = {
  Completed: 'text-accent-400 bg-accent-500/10',
  Pending: 'text-secondary-400 bg-secondary-500/10',
  Failed: 'text-danger-400 bg-danger-500/10',
};

export default function TransfersPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Transfers</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Deposits, withdrawals & internal transfers</p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 cursor-pointer whitespace-nowrap">
            <i className="ri-arrow-left-right-line" />New Transfer
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Deposited', value: '+$48,420', color: 'text-accent-400' },
            { label: 'Total Withdrawn', value: '-$12,840', color: 'text-danger-400' },
            { label: 'Net Flow', value: '+$35,580', color: 'text-foreground-50' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-background-200/60">
              {['TX ID', 'Type', 'Asset', 'Amount', 'From', 'To', 'Status', 'Time', 'TX Hash'].map((h) => (
                <th key={h} className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody className="divide-y divide-background-800/30">
              {transfers.map((t) => (
                <tr key={t.id} className="hover:bg-background-200/20 transition-colors">
                  <td className="p-4 font-mono text-foreground-500">{t.id}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${t.type === 'Deposit' ? 'bg-accent-500/10 text-accent-400' : t.type === 'Withdrawal' ? 'bg-danger-500/10 text-danger-400' : 'bg-primary-500/10 text-primary-400'}`}>{t.type}</span>
                  </td>
                  <td className="p-4 font-semibold text-foreground-200">{t.asset}</td>
                  <td className={`p-4 font-bold ${t.type === 'Deposit' ? 'text-accent-400' : t.type === 'Withdrawal' ? 'text-danger-400' : 'text-foreground-200'}`}>{t.amount}</td>
                  <td className="p-4 text-foreground-400">{t.from}</td>
                  <td className="p-4 text-foreground-400">{t.to}</td>
                  <td className="p-4"><span className={`px-2 py-0.5 rounded-lg text-[11px] ${statusColors[t.status]}`}>{t.status}</span></td>
                  <td className="p-4 text-foreground-500 whitespace-nowrap">{t.time}</td>
                  <td className="p-4 font-mono text-foreground-600">{t.txHash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}