import { useState } from 'react';
import AppLayout from '@/components/feature/AppLayout';

const signals = [
  { id: 1, pair: 'BTC/USDT', type: 'BUY', strength: 'Strong', confidence: 92, timeframe: '4H', price: '$97,842', target: '$105,200', stopLoss: '$93,400', indicators: ['RSI Oversold', 'MACD Cross', 'EMA Golden Cross'], source: 'AI Engine', time: '2 min ago', risk: 'Low' },
  { id: 2, pair: 'ETH/USDT', type: 'SELL', strength: 'Moderate', confidence: 74, timeframe: '1H', price: '$3,428', target: '$3,200', stopLoss: '$3,520', indicators: ['RSI Overbought', 'Resistance Test'], source: 'Pattern AI', time: '8 min ago', risk: 'Medium' },
  { id: 3, pair: 'SOL/USDT', type: 'BUY', strength: 'Strong', confidence: 88, timeframe: '15M', price: '$172.40', target: '$188', stopLoss: '$165', indicators: ['Bollinger Squeeze', 'Volume Surge', 'Support Bounce'], source: 'AI Engine', time: '12 min ago', risk: 'Medium' },
  { id: 4, pair: 'XRP/USDT', type: 'BUY', strength: 'Very Strong', confidence: 96, timeframe: '1D', price: '$2.84', target: '$3.40', stopLoss: '$2.52', indicators: ['Breakout', 'High Volume', 'Fundamental'], source: 'Fundamental AI', time: '1 hr ago', risk: 'Low' },
  { id: 5, pair: 'LINK/USDT', type: 'BUY', strength: 'Moderate', confidence: 68, timeframe: '4H', price: '$18.94', target: '$22.00', stopLoss: '$17.50', indicators: ['Oversold RSI', 'MACD Divergence'], source: 'AI Engine', time: '2 hr ago', risk: 'High' },
  { id: 6, pair: 'AVAX/USDT', type: 'SELL', strength: 'Weak', confidence: 55, timeframe: '1H', price: '$38.42', target: '$35.00', stopLoss: '$40.00', indicators: ['Bearish Engulfing'], source: 'Pattern AI', time: '3 hr ago', risk: 'High' },
];

const riskColors: Record<string, string> = { Low: 'text-accent-400 bg-accent-500/10', Medium: 'text-secondary-400 bg-secondary-500/10', High: 'text-danger-400 bg-danger-500/10' };

export default function SignalsPage() {
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = signals.filter((s) => typeFilter === 'all' || s.type === typeFilter);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Trading Signals</h1>
            <p className="text-sm text-foreground-500 mt-0.5">AI-generated signals with confidence scoring</p>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-accent-400 bg-accent-500/10 px-3 py-1.5 rounded-xl">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse-soft" />Live
          </span>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Active Signals', value: '6', color: 'text-foreground-50' },
            { label: 'Avg Confidence', value: '78.8%', color: 'text-primary-400' },
            { label: 'BUY Signals', value: '4', color: 'text-accent-400' },
            { label: 'SELL Signals', value: '2', color: 'text-danger-400' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          {['all', 'BUY', 'SELL'].map((f) => (
            <button
              key={f}
              onClick={() => setTypeFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${typeFilter === f ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}
            >
              {f === 'all' ? 'All Signals' : f}
            </button>
          ))}
        </div>

        {/* Signal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((sig) => (
            <div key={sig.id} className="glass-card p-5 hover:bg-background-200/40 transition-all">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${sig.type === 'BUY' ? 'bg-accent-500/15' : 'bg-danger-500/15'}`}>
                    <i className={`${sig.type === 'BUY' ? 'ri-arrow-up-line text-accent-400' : 'ri-arrow-down-line text-danger-400'} text-xl`} />
                  </div>
                  <div>
                    <span className="text-base font-bold text-foreground-50">{sig.pair}</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${sig.type === 'BUY' ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>{sig.type}</span>
                      <span className="text-[11px] text-foreground-500">{sig.timeframe}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold text-foreground-50">{sig.confidence}%</div>
                  <div className="text-[10px] text-foreground-500">Confidence</div>
                </div>
              </div>

              {/* Confidence Bar */}
              <div className="mb-4">
                <div className="h-1.5 rounded-full bg-background-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${sig.confidence}%`,
                      backgroundColor: sig.confidence >= 85 ? '#00E676' : sig.confidence >= 70 ? '#4F7CFF' : '#FFC107',
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="bg-background-200/40 rounded-xl p-2 text-center">
                  <p className="text-[10px] text-foreground-500">Entry</p>
                  <p className="text-xs font-semibold text-foreground-200 mt-0.5">{sig.price}</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-2 text-center">
                  <p className="text-[10px] text-foreground-500">Target</p>
                  <p className="text-xs font-semibold text-accent-400 mt-0.5">{sig.target}</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-2 text-center">
                  <p className="text-[10px] text-foreground-500">Stop Loss</p>
                  <p className="text-xs font-semibold text-danger-400 mt-0.5">{sig.stopLoss}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 mb-4">
                {sig.indicators.map((ind) => (
                  <span key={ind} className="px-2 py-0.5 rounded-md text-[10px] bg-primary-500/10 text-primary-400">{ind}</span>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-foreground-500 pt-3 border-t border-background-200/50 mb-3">
                <span>{sig.source}</span>
                <span className={`px-2 py-0.5 rounded-md font-medium ${riskColors[sig.risk]}`}>{sig.risk} Risk</span>
                <span>{sig.time}</span>
              </div>

              <button className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${sig.type === 'BUY' ? 'bg-accent-500/10 text-accent-400 hover:bg-accent-500/20' : 'bg-danger-500/10 text-danger-400 hover:bg-danger-500/20'}`}>
                <i className="ri-rocket-line mr-1" />Trade This Signal
              </button>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}