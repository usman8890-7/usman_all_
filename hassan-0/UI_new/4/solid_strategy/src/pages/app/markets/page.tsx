import { useState, useEffect, useRef, useCallback } from 'react';
import AppLayout from '@/components/feature/AppLayout';

type TabType = 'all' | 'favorites' | 'trending';

interface Coin {
  rank: number; name: string; symbol: string; price: string; change24h: string; change7d: string; volume: string; mcap: string; positive: boolean;
}

const coins: Coin[] = [
  { rank: 1, name: 'Bitcoin', symbol: 'BTC', price: '$97,842.30', change24h: '+2.34%', change7d: '+8.12%', volume: '$48.2B', mcap: '$1.92T', positive: true },
  { rank: 2, name: 'Ethereum', symbol: 'ETH', price: '$3,428.50', change24h: '+1.82%', change7d: '+5.67%', volume: '$22.1B', mcap: '$412B', positive: true },
  { rank: 3, name: 'Solana', symbol: 'SOL', price: '$172.40', change24h: '-0.92%', change7d: '+12.4%', volume: '$8.4B', mcap: '$81B', positive: false },
  { rank: 4, name: 'BNB', symbol: 'BNB', price: '$628.20', change24h: '+0.54%', change7d: '+3.21%', volume: '$3.2B', mcap: '$91B', positive: true },
  { rank: 5, name: 'XRP', symbol: 'XRP', price: '$2.84', change24h: '+3.12%', change7d: '+18.7%', volume: '$12.8B', mcap: '$162B', positive: true },
  { rank: 6, name: 'DOGE', symbol: 'DOGE', price: '$0.382', change24h: '-1.44%', change7d: '-3.2%', volume: '$4.1B', mcap: '$56B', positive: false },
  { rank: 7, name: 'Cardano', symbol: 'ADA', price: '$1.08', change24h: '+2.78%', change7d: '+7.4%', volume: '$2.4B', mcap: '$38B', positive: true },
  { rank: 8, name: 'Avalanche', symbol: 'AVAX', price: '$38.42', change24h: '-2.11%', change7d: '+4.8%', volume: '$1.8B', mcap: '$16B', positive: false },
  { rank: 9, name: 'Polkadot', symbol: 'DOT', price: '$8.72', change24h: '+1.23%', change7d: '+6.1%', volume: '$890M', mcap: '$12B', positive: true },
  { rank: 10, name: 'Chainlink', symbol: 'LINK', price: '$18.94', change24h: '+4.21%', change7d: '+14.3%', volume: '$1.2B', mcap: '$11B', positive: true },
  { rank: 11, name: 'Shiba Inu', symbol: 'SHIB', price: '$0.0000248', change24h: '-0.78%', change7d: '+2.1%', volume: '$680M', mcap: '$14B', positive: false },
  { rank: 12, name: 'Litecoin', symbol: 'LTC', price: '$112.30', change24h: '+1.65%', change7d: '+5.8%', volume: '$720M', mcap: '$8.4B', positive: true },
];

const TRADING_PAIRS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT', 'DOGE/USDT', 'ADA/USDT', 'AVAX/USDT', 'LINK/USDT', 'DOT/USDT'];

interface OrderBookEntry { price: string; quantity: string; total: string; }

function CandlestickChart() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // Simulated candlestick data
    const candles: { o: number; h: number; l: number; c: number }[] = [];
    let price = 97000 + Math.random() * 3000;
    for (let i = 0; i < 40; i++) {
      const change = (Math.random() - 0.48) * 800;
      const open = price;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * 400;
      const low = Math.min(open, close) - Math.random() * 400;
      candles.push({ o: open, h: high, l: low, c: close });
      price = close;
    }

    const allPrices = candles.flatMap((c) => [c.h, c.l]);
    const min = Math.min(...allPrices);
    const max = Math.max(...allPrices);
    const range = max - min || 1;
    const padX = 30;
    const padY = 20;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;
    const candleW = Math.max(2, (plotW / candles.length) * 0.65);
    const gap = plotW / candles.length;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const y = padY + (plotH / 5) * i;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - padX, y);
      ctx.stroke();
      const val = max - (range / 5) * i;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.font = '9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`$${val.toFixed(0)}`, padX - 5, y + 3);
    }

    candles.forEach((c, i) => {
      const x = padX + i * gap + gap / 2;
      const isGreen = c.c >= c.o;
      const color = isGreen ? '#00E676' : '#FF4D6D';
      const openY = padY + ((max - c.o) / range) * plotH;
      const closeY = padY + ((max - c.c) / range) * plotH;
      const highY = padY + ((max - c.h) / range) * plotH;
      const lowY = padY + ((max - c.l) / range) * plotH;

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, highY);
      ctx.lineTo(x, lowY);
      ctx.stroke();

      // Body
      const bodyTop = Math.min(openY, closeY);
      const bodyH = Math.max(Math.abs(closeY - openY), 1);
      ctx.fillStyle = color;
      ctx.fillRect(x - candleW / 2, bodyTop, candleW, bodyH);
    });
  }, []);

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground-200">BTC/USDT</h3>
          <span className="text-xs font-bold text-accent-400">$97,842.30</span>
          <span className="text-[10px] font-semibold text-accent-400">+2.34%</span>
        </div>
        <div className="flex items-center gap-1 bg-background-200/60 rounded-lg p-0.5">
          {['1m', '5m', '15m', '1H', '4H', '1D'].map((tf) => (
            <button key={tf} className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              tf === '1H' ? 'bg-primary-500/20 text-primary-400' : 'text-foreground-500 hover:text-foreground-300'
            }`}>{tf}</button>
          ))}
        </div>
      </div>
      <canvas ref={canvasRef} className="w-full h-[280px]" />
    </div>
  );
}

function OrderBook() {
  const [asks, setAsks] = useState<OrderBookEntry[]>([]);
  const [bids, setBids] = useState<OrderBookEntry[]>([]);
  const [selectedPair, setSelectedPair] = useState('BTC/USDT');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const generateOrderBook = useCallback(() => {
    const basePrice = selectedPair === 'BTC/USDT' ? 97842 : selectedPair === 'ETH/USDT' ? 3428 : selectedPair === 'SOL/USDT' ? 172 : 100;
    const newAsks: OrderBookEntry[] = [];
    const newBids: OrderBookEntry[] = [];
    let askTotal = 0;
    let bidTotal = 0;
    for (let i = 0; i < 14; i++) {
      const askPrice = basePrice + (i + 1) * (basePrice * 0.0008);
      const askQty = (Math.random() * 5 + 0.1).toFixed(4);
      askTotal += parseFloat(askQty);
      newAsks.push({ price: askPrice.toFixed(2), quantity: askQty, total: askTotal.toFixed(4) });
      const bidPrice = basePrice - (i + 1) * (basePrice * 0.0008);
      const bidQty = (Math.random() * 5 + 0.1).toFixed(4);
      bidTotal += parseFloat(bidQty);
      newBids.push({ price: bidPrice.toFixed(2), quantity: bidQty, total: bidTotal.toFixed(4) });
    }
    setAsks(newAsks.reverse());
    setBids(newBids);
  }, [selectedPair]);

  useEffect(() => {
    generateOrderBook();
    const interval = setInterval(generateOrderBook, 3000);
    return () => clearInterval(interval);
  }, [generateOrderBook]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const maxAskTotal = asks.length > 0 ? parseFloat(asks[asks.length - 1]?.total || '1') : 1;
  const maxBidTotal = bids.length > 0 ? parseFloat(bids[bids.length - 1]?.total || '1') : 1;
  const maxTotal = Math.max(maxAskTotal, maxBidTotal);

  const spreadPct = asks.length > 0 && bids.length > 0
    ? ((parseFloat(asks[0].price) - parseFloat(bids[bids.length - 1].price)) / parseFloat(bids[bids.length - 1].price) * 100).toFixed(4)
    : '0.00';

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-foreground-200">Order Book</h3>
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-background-200/60 border border-background-300/40 text-foreground-300 cursor-pointer whitespace-nowrap"
          >
            {selectedPair}
            <i className="ri-arrow-down-s-line text-[10px]" />
          </button>
          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-1 w-32 bg-background-100 rounded-xl border border-background-200 py-1 shadow-lg z-50 animate-slide-down">
              {TRADING_PAIRS.map((p) => (
                <button key={p} onClick={() => { setSelectedPair(p); setDropdownOpen(false); }}
                  className={`w-full px-3 py-1.5 text-[10px] text-left transition-colors cursor-pointer whitespace-nowrap ${
                    selectedPair === p ? 'bg-primary-500/10 text-primary-400 font-semibold' : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/40'
                  }`}
                >{p}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Order Book Headers */}
      <div className="grid grid-cols-3 gap-2 text-[9px] font-semibold text-foreground-500 uppercase tracking-wider mb-1 px-1">
        <span>Price (USDT)</span>
        <span className="text-right">Amount</span>
        <span className="text-right">Total</span>
      </div>

      {/* Asks (Sell side) */}
      <div className="space-y-0.5 mb-2">
        {asks.map((a, i) => {
          const depthPct = (parseFloat(a.total) / maxTotal) * 100;
          return (
            <div key={`ask-${i}`} className="grid grid-cols-3 gap-2 px-1 py-0.5 rounded text-[10px] relative overflow-hidden">
              <div className="absolute inset-0 bg-danger-500/10" style={{ width: `${depthPct}%`, left: 'auto', right: 0 }} />
              <span className="relative z-10 text-danger-400 tabular-nums">{a.price}</span>
              <span className="relative z-10 text-foreground-400 text-right tabular-nums">{a.quantity}</span>
              <span className="relative z-10 text-foreground-500 text-right tabular-nums">{a.total}</span>
            </div>
          );
        })}
      </div>

      {/* Spread */}
      <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-background-200/40 mb-2">
        <span className="text-[10px] font-semibold text-foreground-500">
          Spread: <span className="text-foreground-300">{spreadPct}%</span>
        </span>
      </div>

      {/* Bids (Buy side) */}
      <div className="space-y-0.5">
        {bids.map((b, i) => {
          const depthPct = (parseFloat(b.total) / maxTotal) * 100;
          return (
            <div key={`bid-${i}`} className="grid grid-cols-3 gap-2 px-1 py-0.5 rounded text-[10px] relative overflow-hidden">
              <div className="absolute inset-0 bg-accent-500/10" style={{ width: `${depthPct}%`, left: 'auto', right: 0 }} />
              <span className="relative z-10 text-accent-400 tabular-nums">{b.price}</span>
              <span className="relative z-10 text-foreground-400 text-right tabular-nums">{b.quantity}</span>
              <span className="relative z-10 text-foreground-500 text-right tabular-nums">{b.total}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MiniSparkline({ positive }: { positive: boolean }) {
  const color = positive ? '#00E676' : '#FF4D6D';
  const points = positive
    ? '0,24 8,20 16,22 24,16 32,18 40,12 48,14 56,8 64,6'
    : '0,8 8,12 16,10 24,16 32,14 40,20 48,18 56,22 64,24';
  return (
    <svg width="64" height="30" viewBox="0 0 64 30" fill="none">
      <polyline points={points} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function MarketsPage() {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<TabType>('all');

  const filtered = coins.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.symbol.toLowerCase().includes(search.toLowerCase())
  );

  const topMovers = coins.filter((c) => c.positive).sort((a, b) => parseFloat(b.change24h) - parseFloat(a.change24h)).slice(0, 4);

  const heatmapData = coins.map((c) => ({
    symbol: c.symbol,
    change: parseFloat(c.change24h),
    size: c.rank <= 3 ? 'large' as const : c.rank <= 6 ? 'medium' as const : 'small' as const,
  }));

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Markets</h1>
            <p className="text-sm text-foreground-500 mt-0.5">Live cryptocurrency market data, order books, and price charts</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs text-accent-400 bg-accent-500/10 px-3 py-1.5 rounded-xl">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />
              Live
            </span>
          </div>
        </div>

        {/* Top Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Global Market Cap', value: '$3.42T', change: '+2.8%', icon: 'ri-global-line', positive: true },
            { label: '24h Volume', value: '$168.4B', change: '+12.1%', icon: 'ri-bar-chart-2-line', positive: true },
            { label: 'BTC Dominance', value: '56.2%', change: '-0.4%', icon: 'ri-pie-chart-line', positive: false },
            { label: 'Fear & Greed', value: '72 — Greed', change: '+3 pts', icon: 'ri-emotion-line', positive: true },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                <i className={`${s.icon} text-primary-400 text-lg`} />
              </div>
              <div>
                <p className="text-xs text-foreground-500">{s.label}</p>
                <p className="text-base font-bold text-foreground-50 mt-0.5">{s.value}</p>
                <p className={`text-xs font-medium mt-0.5 ${s.positive ? 'text-accent-400' : 'text-danger-400'}`}>{s.change}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Candlestick + Order Book + Heatmap Row */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Candlestick — spans 2 */}
          <div className="lg:col-span-2">
            <CandlestickChart />
          </div>

          {/* Order Book */}
          <OrderBook />

          {/* Market Info / Top Gainers */}
          <div className="glass-card p-4 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Market Heatmap</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {heatmapData.map((item) => {
                  const pct = Math.abs(item.change);
                  const intensity = Math.min(pct / 5, 1);
                  const bg = item.change >= 0 ? `rgba(0, 230, 118, ${0.1 + intensity * 0.35})` : `rgba(255, 77, 109, ${0.1 + intensity * 0.35})`;
                  const textColor = item.change >= 0 ? 'text-accent-400' : 'text-danger-400';
                  const h = item.size === 'large' ? 'h-14' : item.size === 'medium' ? 'h-11' : 'h-9';
                  return (
                    <div key={item.symbol} className={`${h} rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all hover:opacity-90`} style={{ backgroundColor: bg }}>
                      <span className="text-[10px] font-bold text-foreground-100">{item.symbol}</span>
                      <span className={`text-[9px] font-medium ${textColor}`}>{item.change >= 0 ? '+' : ''}{item.change}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-background-200">
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Top Gainers (24h)</h3>
              <div className="space-y-3">
                {topMovers.map((m) => (
                  <div key={m.symbol} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-accent-500/15 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-accent-400">{m.symbol[0]}</span>
                      </div>
                      <span className="text-sm font-medium text-foreground-200">{m.symbol}/USDT</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground-100">{m.price}</p>
                      <p className="text-xs font-semibold text-accent-400">{m.change24h}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-background-200">
              <h3 className="text-sm font-semibold text-foreground-200 mb-3">Market Sentiment</h3>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs text-accent-400">Bullish 64%</span>
                  <span className="text-xs text-danger-400">Bearish 36%</span>
                </div>
                <div className="h-2 rounded-full bg-background-300 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-accent-500 to-danger-500" style={{ width: '64%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width Table */}
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3 gap-3">
            <div className="flex items-center gap-1 bg-background-200/60 rounded-xl p-1">
              {(['all', 'favorites', 'trending'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap capitalize ${tab === t ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'}`}
                >{t}</button>
              ))}
            </div>
            <div className="relative flex-1 max-w-40">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-foreground-500 text-sm" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..."
                className="w-full bg-background-200/60 border border-background-300/50 rounded-xl pl-8 pr-3 py-2 text-xs text-foreground-200 placeholder-foreground-500 focus:outline-none focus:border-primary-500/40"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-background-200/60">
                  {['#', 'Name', 'Price', '24h', '7d', 'Volume', 'Market Cap', '7d Chart'].map((h) => (
                    <th key={h} className="pb-2 text-left font-medium text-foreground-500 cursor-pointer hover:text-foreground-300 transition-colors whitespace-nowrap pr-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-background-200/30">
                {filtered.map((coin) => (
                  <tr key={coin.symbol} className="hover:bg-background-200/20 transition-colors cursor-pointer">
                    <td className="py-2.5 pr-3 text-foreground-500">{coin.rank}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary-500/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-[9px] font-bold text-primary-400">{coin.symbol[0]}</span>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground-100">{coin.symbol}</p>
                          <p className="text-[10px] text-foreground-500">{coin.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-foreground-100 whitespace-nowrap">{coin.price}</td>
                    <td className={`py-2.5 pr-3 font-medium whitespace-nowrap ${coin.positive ? 'text-accent-400' : 'text-danger-400'}`}>{coin.change24h}</td>
                    <td className={`py-2.5 pr-3 font-medium whitespace-nowrap ${coin.change7d.startsWith('+') ? 'text-accent-400' : 'text-danger-400'}`}>{coin.change7d}</td>
                    <td className="py-2.5 pr-3 text-foreground-400 whitespace-nowrap">{coin.volume}</td>
                    <td className="py-2.5 pr-3 text-foreground-300 whitespace-nowrap">{coin.mcap}</td>
                    <td className="py-2.5"><MiniSparkline positive={coin.positive} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}