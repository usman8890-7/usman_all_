import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import { useStrategyStore, setPendingBotConfig } from '@/hooks/useStrategyStore';
import { useLiveTradeStore } from '@/hooks/useLiveTradeStore';

interface PaperTradePanelProps {
  isOpen: boolean;
  onClose: () => void;
  onStop: () => void;
  onStart: (strategyId: string, strategyName: string) => void;
  strategyId?: string;
  strategyName?: string;
}

export default function PaperTradePanel({ isOpen, onClose, onStop, onStart, strategyId, strategyName }: PaperTradePanelProps) {
  const { account, positions, trades, isActive } = usePaperTradeStore();
  const { strategies } = useStrategyStore();
  const { addDeployment } = useLiveTradeStore();
  const navigate = useNavigate();
  const [showLiveDeploy, setShowLiveDeploy] = useState(false);
  const [exchange, setExchange] = useState('Binance');
  const [pair, setPair] = useState('BTC/USDT');
  const [capital, setCapital] = useState('1000');
  const [deploying, setDeploying] = useState(false);

  if (!isOpen) return null;

  // Check if paper trade has good enough results to go live
  const hasGoodResults = account.totalTrades >= 5 && account.winRate >= 50 && account.totalPnl > 0;

  const handleDeployToLive = () => {
    setDeploying(true);
    const stratName = account.activeStrategyName || 'Paper Strategy';
    const existingStrat = strategies.find((s) => s.name === stratName);

    // Rich pending config — always creates the bot in Bot Manager,
    // even if the strategy isn't found in the local store.
    setPendingBotConfig({
      strategyName: stratName,
      botName: stratName + ' Bot',
      pair,
      exchange,
      capital,
      source: 'paper',
      strategyId: existingStrat?.id,
    });

    // Record deployment in live trade history
    addDeployment({
      botName: (account.activeStrategyName || 'Strategy') + ' Bot',
      strategyName: account.activeStrategyName || 'Unknown Strategy',
      exchange,
      pair,
      capital,
      status: 'running',
      livePnl: account.totalPnl,
      livePnlPct: account.totalPnlPct,
      trades: account.totalTrades,
      winRate: account.winRate,
      deployedFrom: 'paper',
    });

    setTimeout(() => {
      setDeploying(false);
      setShowLiveDeploy(false);
      onClose();
      navigate('/app/trading/bots');
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-[420px] h-full bg-background-50 border-l border-background-200/60 shadow-2xl flex flex-col animate-slide-in-right overflow-hidden">
        {/* Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-background-200/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FFC107]/10 flex items-center justify-center">
              <i className="ri-test-tube-line text-[#FFC107]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground-50">Paper Trading</h3>
              <p className="text-[10px] text-foreground-500">
                {isActive ? 'Simulation active' : 'Simulation inactive'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-background-200/40 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-foreground-400 text-sm" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Account Status */}
          {!isActive ? (
            <div className="p-5 space-y-4">
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
                  <i className="ri-test-tube-line text-2xl text-foreground-500" />
                </div>
                <h4 className="text-sm font-semibold text-foreground-200 mb-1">Start Paper Trading</h4>
                <p className="text-xs text-foreground-500 mb-5">
                  Simulate your strategy with $10,000 virtual balance. See live P&L, positions, and trade history without risking real money.
                </p>
                <button
                  onClick={() => onStart(strategyId || 'default', strategyName || 'Custom Strategy')}
                  className="px-6 py-2.5 rounded-xl bg-[#FFC107] text-foreground-950 text-sm font-semibold hover:bg-[#FFC107]/90 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-play-circle-line mr-1.5" />
                  Start Simulation
                </button>
              </div>

              {/* Info Cards */}
              <div className="glass-card p-4">
                <h4 className="text-xs font-semibold text-foreground-300 mb-2">How it works</h4>
                <div className="space-y-2">
                  {[
                    { icon: 'ri-funds-box-line', text: 'Starts with $10,000 virtual balance' },
                    { icon: 'ri-signal-tower-line', text: 'Strategy signals trigger simulated trades' },
                    { icon: 'ri-time-line', text: 'Positions update live with price fluctuations' },
                    { icon: 'ri-close-circle-line', text: 'Auto-close at ±10-15% or stop anytime' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-foreground-500">
                      <i className={`${item.icon} text-foreground-600 text-sm`} />
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {/* Go Live Banner — shown when results are good */}
              {hasGoodResults && (
                <div className="glass-card p-4 bg-[#00E676]/5 border border-[#00E676]/25">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#00E676]/15 flex items-center justify-center flex-shrink-0">
                      <i className="ri-rocket-2-fill text-[#00E676] text-lg" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#00E676]">Ready for Live Trading!</p>
                      <p className="text-[10px] text-foreground-500">
                        {account.winRate}% win rate · {account.totalTrades} trades · +
                        {account.totalPnlPct.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowLiveDeploy(true)}
                    className="w-full py-2.5 rounded-xl bg-[#00E676] text-foreground-950 text-xs font-bold hover:bg-[#00E676]/90 transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                  >
                    <i className="ri-flashlight-line" />
                    Deploy to Live Exchange
                  </button>
                </div>
              )}

              {/* Balance Card */}
              <div className="glass-card p-4 bg-background-200/30 border border-background-300/50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] text-foreground-500">Virtual Balance</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#00E676]/10 text-[#00E676] text-[10px] font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00E676] animate-pulse" />
                    LIVE
                  </span>
                </div>
                <p className="text-2xl font-bold text-foreground-50 font-mono tracking-tight">
                  ${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <div className="flex items-center gap-3 mt-2">
                  <span className={`text-xs font-semibold ${account.totalPnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                    {account.totalPnl >= 0 ? '+' : ''}{account.totalPnl.toFixed(2)} ({account.totalPnl >= 0 ? '+' : ''}{account.totalPnlPct.toFixed(2)}%)
                  </span>
                  <span className="text-[10px] text-foreground-500">from ${account.startingBalance.toLocaleString()}</span>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Trades', value: String(account.totalTrades) },
                  { label: 'Win Rate', value: account.totalTrades > 0 ? `${account.winRate}%` : '—' },
                  { label: 'Strategy', value: account.activeStrategyName || '—', long: true },
                ].map((s) => (
                  <div key={s.label} className={`glass-card p-3 text-center ${s.long ? 'col-span-1' : ''}`}>
                    <p className={`text-sm font-bold text-foreground-100 truncate ${s.long ? 'text-[11px]' : ''}`}>{s.value}</p>
                    <p className="text-[10px] text-foreground-500 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Open Positions */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-foreground-300">
                    Open Positions
                    <span className="ml-1.5 text-foreground-500">({positions.filter((p) => p.status === 'open').length})</span>
                  </h4>
                </div>
                {positions.filter((p) => p.status === 'open').length === 0 ? (
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs text-foreground-500">No open positions</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {positions.filter((p) => p.status === 'open').map((pos) => (
                      <div key={pos.id} className="glass-card p-3 bg-background-200/30">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${pos.side === 'BUY' ? 'bg-[#00E676]/15 text-[#00E676]' : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'}`}>
                              {pos.side}
                            </span>
                            <span className="text-xs font-semibold text-foreground-200">{pos.pair}</span>
                            <span className="text-[10px] text-foreground-500">{pos.leverage}x</span>
                          </div>
                          <span className={`text-xs font-bold ${pos.pnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[10px]">
                          <div><span className="text-foreground-500">Entry: </span><span className="text-foreground-300">${pos.entryPrice.toLocaleString()}</span></div>
                          <div><span className="text-foreground-500">Current: </span><span className="text-foreground-300">${pos.currentPrice.toLocaleString()}</span></div>
                          <div><span className="text-foreground-500">Amt: </span><span className="text-foreground-300">{pos.amount}</span></div>
                        </div>
                        {/* Mini P&L bar */}
                        <div className="mt-2 h-1 rounded-full bg-background-300 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${pos.pnlPct >= 0 ? 'bg-[#00E676]' : 'bg-[#FF4D6D]'}`}
                            style={{ width: `${Math.min(Math.abs(pos.pnlPct) * 6, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Trades */}
              <div>
                <h4 className="text-xs font-semibold text-foreground-300 mb-2">Recent Trades</h4>
                {trades.length === 0 ? (
                  <div className="glass-card p-4 text-center">
                    <p className="text-xs text-foreground-500">No trades yet</p>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {trades.slice(0, 20).map((t) => (
                      <div key={t.id} className="flex items-center justify-between p-2.5 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-colors">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${t.status === 'win' ? 'bg-[#00E676]' : 'bg-[#FF4D6D]'}`} />
                          <span className="text-[10px] text-foreground-400 font-mono whitespace-nowrap">
                            {new Date(t.date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold ${t.side === 'BUY' ? 'bg-[#00E676]/15 text-[#00E676]' : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'}`}>
                            {t.side}
                          </span>
                          <span className="text-[10px] text-foreground-300 truncate">{t.pair}</span>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-[10px] text-foreground-500">{t.reason}</span>
                          <span className={`text-[11px] font-bold ${t.pnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {t.pnl >= 0 ? '+' : ''}${Math.abs(t.pnl).toFixed(1)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {isActive && (
          <div className="flex-shrink-0 px-5 py-3 border-t border-background-200/60 space-y-2">
            {!hasGoodResults && account.totalTrades > 0 && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-background-200/30 border border-background-300/30">
                <i className="ri-information-line text-foreground-500 text-sm flex-shrink-0" />
                <p className="text-[10px] text-foreground-500">
                  Need {Math.max(0, 5 - account.totalTrades)} more trade{5 - account.totalTrades !== 1 ? 's' : ''} &amp; positive P&amp;L to unlock Live Deploy
                </p>
              </div>
            )}
            <button
              onClick={onStop}
              className="w-full py-2.5 rounded-xl bg-[#FF4D6D]/10 border border-[#FF4D6D]/30 text-[#FF4D6D] text-xs font-semibold hover:bg-[#FF4D6D]/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-stop-circle-line mr-1.5" />
              Stop Simulation
            </button>
          </div>
        )}

        {/* Live Deploy Modal */}
        {showLiveDeploy && (
          <div className="absolute inset-0 z-10 bg-background-50/95 backdrop-blur-sm flex flex-col animate-fade-in">
            <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-background-200/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#00E676]/15 flex items-center justify-center">
                  <i className="ri-rocket-2-fill text-[#00E676]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground-50">Deploy to Live Exchange</h3>
                  <p className="text-[10px] text-foreground-500">One-click transition from paper to real trading</p>
                </div>
              </div>
              <button
                onClick={() => setShowLiveDeploy(false)}
                className="w-7 h-7 rounded-lg bg-background-200/40 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-foreground-400 text-sm" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Paper Trade Results Summary */}
              <div className="glass-card p-4 bg-background-200/30 border border-background-300/50">
                <h4 className="text-xs font-semibold text-foreground-300 mb-3">Paper Trading Results</h4>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Win Rate', value: `${account.winRate}%`, color: 'text-[#00E676]' },
                    { label: 'Total P&L', value: `${account.totalPnl >= 0 ? '+' : ''}$${account.totalPnl.toFixed(0)}`, color: account.totalPnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]' },
                    { label: 'Total Trades', value: String(account.totalTrades), color: 'text-foreground-100' },
                    { label: 'Return %', value: `${account.totalPnlPct >= 0 ? '+' : ''}${account.totalPnlPct.toFixed(1)}%`, color: account.totalPnlPct >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]' },
                  ].map((m) => (
                    <div key={m.label} className="bg-background-200/40 rounded-xl p-2.5 text-center">
                      <p className={`text-sm font-bold ${m.color}`}>{m.value}</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">{m.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exchange Config */}
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                  <select
                    value={exchange}
                    onChange={(e) => setExchange(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-[#00E676]/40 cursor-pointer"
                  >
                    <option>Binance</option>
                    <option>Bybit</option>
                    <option>OKX</option>
                    <option>KuCoin</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Trading Pair</label>
                  <select
                    value={pair}
                    onChange={(e) => setPair(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-[#00E676]/40 cursor-pointer"
                  >
                    <option>BTC/USDT</option>
                    <option>ETH/USDT</option>
                    <option>SOL/USDT</option>
                    <option>BNB/USDT</option>
                    <option>XRP/USDT</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Capital Allocation (USDT)</label>
                  <input
                    type="number"
                    value={capital}
                    onChange={(e) => setCapital(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-[#00E676]/40"
                    placeholder="1000"
                  />
                </div>
              </div>

              {/* Warning */}
              <div className="glass-card p-3 bg-[#FFC107]/5 border border-[#FFC107]/20 rounded-xl">
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line text-[#FFC107] text-sm flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold text-[#FFC107] mb-0.5">Real Capital Warning</p>
                    <p className="text-[10px] text-foreground-500 leading-relaxed">
                      This will deploy your strategy with real funds on a live exchange. Past paper trading results do not guarantee future performance. Start small and scale up gradually.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-shrink-0 px-5 py-3 border-t border-background-200/60 flex gap-3">
              <button
                onClick={() => setShowLiveDeploy(false)}
                className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-xs font-medium hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                onClick={handleDeployToLive}
                disabled={deploying}
                className="flex-1 py-2.5 rounded-xl bg-[#00E676] text-foreground-950 text-xs font-bold hover:bg-[#00E676]/90 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
              >
                {deploying ? (
                  <>
                    <div className="w-3 h-3 border-2 border-foreground-950 border-t-transparent rounded-full animate-spin" />
                    Deploying...
                  </>
                ) : (
                  <>
                    <i className="ri-rocket-line" />
                    Deploy ${capital} Live
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}