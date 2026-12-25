import AppLayout from '@/components/feature/AppLayout';

const assets = [
  { symbol: 'BTC', name: 'Bitcoin', total: '0.584 BTC', available: '0.334 BTC', inTrade: '0.25 BTC', value: '$57,182', price: '$97,842', change: '+2.34%', pos: true },
  { symbol: 'ETH', name: 'Ethereum', total: '8.42 ETH', available: '5.22 ETH', inTrade: '3.2 ETH', value: '$28,868', price: '$3,428', change: '+1.82%', pos: true },
  { symbol: 'SOL', name: 'Solana', total: '204.8 SOL', available: '124.8 SOL', inTrade: '80 SOL', value: '$35,307', price: '$172.40', change: '-0.92%', pos: false },
  { symbol: 'BNB', name: 'BNB', total: '30.4 BNB', available: '18.4 BNB', inTrade: '12 BNB', value: '$19,097', price: '$628.20', change: '+0.54%', pos: true },
  { symbol: 'XRP', name: 'XRP', total: '3840 XRP', available: '3840 XRP', inTrade: '0', value: '$10,906', price: '$2.84', change: '+3.12%', pos: true },
  { symbol: 'USDT', name: 'Tether', total: '26,700 USDT', available: '26,700 USDT', inTrade: '—', value: '$26,700', price: '$1.00', change: '0.00%', pos: true },
];

export default function AssetsPage() {
  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Assets</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Detailed breakdown of all crypto holdings</p>
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 cursor-pointer whitespace-nowrap"><i className="ri-download-line" />Deposit</button>
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 cursor-pointer whitespace-nowrap"><i className="ri-upload-line" />Withdraw</button>
          </div>
        </div>

        <div className="glass-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-background-200/60">
                {['Asset', 'Total', 'Available', 'In Trade', 'Value', 'Price', '24h'].map((h) => (
                  <th key={h} className="p-4 text-left font-medium text-foreground-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-background-800/30">
              {assets.map((a) => (
                <tr key={a.symbol} className="hover:bg-background-200/20 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-primary-500/20 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-primary-400">{a.symbol[0]}</span>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground-100">{a.symbol}</p>
                        <p className="text-[10px] text-foreground-500">{a.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-foreground-300">{a.total}</td>
                  <td className="p-4 text-accent-400 font-medium">{a.available}</td>
                  <td className="p-4 text-foreground-500">{a.inTrade}</td>
                  <td className="p-4 font-bold text-foreground-100">{a.value}</td>
                  <td className="p-4 text-foreground-400">{a.price}</td>
                  <td className={`p-4 font-semibold ${a.pos ? 'text-accent-400' : 'text-danger-400'}`}>{a.change}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}