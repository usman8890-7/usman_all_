import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useStrategyStore, getPendingBotCreate, setPendingBotCreate, getPendingBotConfig, setPendingBotConfig } from '@/hooks/useStrategyStore';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';

const initialBots = [
  { id: 'b1', name: 'BTC Scalper Pro', pair: 'BTC/USDT', strategy: 'RSI + MACD', status: 'running', profit: '+$4,821.50', profitPct: '+18.4%', trades: 284, winRate: 67, drawdown: '-4.2%', sharpe: '2.14', exchange: 'Binance', since: '14 days', cpu: 12, memory: 34, positive: true },
  { id: 'b2', name: 'ETH Swing Bot', pair: 'ETH/USDT', strategy: 'EMA Crossover', status: 'running', profit: '+$2,140.20', profitPct: '+9.8%', trades: 42, winRate: 71, drawdown: '-3.1%', sharpe: '1.87', exchange: 'Bybit', since: '8 days', cpu: 8, memory: 22, positive: true },
  { id: 'b3', name: 'SOL Momentum', pair: 'SOL/USDT', strategy: 'Bollinger + Vol', status: 'paused', profit: '+$890.40', profitPct: '+5.2%', trades: 118, winRate: 58, drawdown: '-7.8%', sharpe: '1.22', exchange: 'OKX', since: '21 days', cpu: 0, memory: 0, positive: true },
  { id: 'b4', name: 'BNB DCA Bot', pair: 'BNB/USDT', strategy: 'DCA + RSI', status: 'running', profit: '-$312.10', profitPct: '-1.8%', trades: 67, winRate: 44, drawdown: '-11.2%', sharpe: '0.68', exchange: 'Binance', since: '5 days', cpu: 6, memory: 18, positive: false },
  { id: 'b5', name: 'XRP Breakout', pair: 'XRP/USDT', strategy: 'Support/Resistance', status: 'stopped', profit: '+$1,240.00', profitPct: '+12.3%', trades: 31, winRate: 64, drawdown: '-5.4%', sharpe: '1.64', exchange: 'KuCoin', since: '30 days', cpu: 0, memory: 0, positive: true },
  { id: 'b6', name: 'AVAX Grid Bot', pair: 'AVAX/USDT', strategy: 'Grid Trading', status: 'running', profit: '+$621.80', profitPct: '+7.1%', trades: 412, winRate: 52, drawdown: '-6.2%', sharpe: '1.38', exchange: 'Binance', since: '18 days', cpu: 15, memory: 41, positive: true },
];

const statusColors: Record<string, string> = {
  running: 'bg-accent-500/15 text-accent-400',
  paused: 'bg-secondary-500/15 text-secondary-400',
  stopped: 'bg-background-300 text-foreground-500',
};

const statusDot: Record<string, string> = {
  running: 'bg-accent-400',
  paused: 'bg-secondary-400',
  stopped: 'bg-foreground-600',
};

export default function BotsPage() {
  const [searchParams] = useSearchParams();
  const { strategies } = useStrategyStore();
  const { account: ptAccount, positions: ptPositions, trades: ptTrades, isActive: ptActive } = usePaperTradeStore();
  const [filter, setFilter] = useState<'all' | 'running' | 'paused' | 'stopped'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showVBModal, setShowVBModal] = useState(false);
  const [bots, setBots] = useState(initialBots);
  const [selectedVBStrategy, setSelectedVBStrategy] = useState<string | null>(null);
  const [botName, setBotName] = useState('');
  const [botPair, setBotPair] = useState('BTC/USDT');
  const [botExchange, setBotExchange] = useState('Binance');
  const [botCapital, setBotCapital] = useState('1000');
  const [autoCreatedBots, setAutoCreatedBots] = useState<string[]>([]);
  const [deployBanner, setDeployBanner] = useState<{ botName: string; exchange: string; pair: string; capital: string; source: string } | null>(null);

  // Auto-create bot when arriving from a deploy flow (Visual Builder,
  // Paper→Live promotion, or Marketplace Trade Copier). Uses the rich
  // PendingBotConfig first so the bot is created with the correct
  // strategy config even when the strategy is NOT in the local store
  // (e.g. a marketplace strategy from another creator).
  useEffect(() => {
    const pendingConfig = getPendingBotConfig();
    const pendingId = getPendingBotCreate();

    // Nothing pending — skip
    if (!pendingConfig && !pendingId) return;

    // Resolve final bot config: prefer rich config, fall back to store lookup
    let botName = '';
    let strategyName = '';
    let pair = 'BTC/USDT';
    let exchange = 'Binance';
    let capital = '1000';
    let source = 'visual-builder';

    if (pendingConfig) {
      strategyName = pendingConfig.strategyName;
      botName = pendingConfig.botName || pendingConfig.strategyName + ' Bot';
      pair = pendingConfig.pair || 'BTC/USDT';
      exchange = pendingConfig.exchange || 'Binance';
      capital = pendingConfig.capital || '1000';
      source = pendingConfig.source || 'visual-builder';
    } else if (pendingId) {
      const strategy = strategies.find((s) => s.id === pendingId);
      if (!strategy) {
        // Strategy not found — clear pending flags and bail (no silent skip surprise)
        setPendingBotCreate(null);
        return;
      }
      strategyName = strategy.name;
      botName = strategy.name + ' Bot';
    }

    // Clear both pending markers so a refresh doesn't duplicate the bot
    setPendingBotConfig(null);
    setPendingBotCreate(null);

    const newBot = {
      id: 'b' + Math.random().toString(36).substring(2, 7),
      name: botName,
      pair,
      strategy: strategyName,
      status: 'running' as const,
      profit: '+$0.00',
      profitPct: '0.0%',
      trades: 0,
      winRate: 0,
      drawdown: '0.0%',
      sharpe: '0.00',
      exchange,
      since: 'Just now',
      cpu: 4,
      memory: 12,
      positive: true,
    };
    setBots((prev) => [newBot, ...prev]);
    setAutoCreatedBots((prev) => [...prev, newBot.id]);
    setDeployBanner({ botName, exchange, pair, capital, source });
    // Clear the banner after 6 seconds
    setTimeout(() => {
      setAutoCreatedBots((prev) => prev.filter((id) => id !== newBot.id));
      setDeployBanner(null);
    }, 6000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Auto-open VB modal if navigated from Visual Builder (legacy flow)
  useEffect(() => {
    if (searchParams.get('createFromVb') === 'true' && strategies.length > 0) {
      setShowVBModal(true);
      if (strategies.length === 1) {
        setSelectedVBStrategy(strategies[0].id);
        setBotName(strategies[0].name + ' Bot');
      }
    }
  }, [searchParams, strategies]);

  const filtered = bots.filter((b) => filter === 'all' || b.status === filter);
  const totalProfit = bots.reduce((sum, b) => sum + (b.positive ? parseFloat(b.profit.replace(/[^0-9.-]/g, '')) : 0), 0);
  const runningCount = bots.filter((b) => b.status === 'running').length;
  const displayProfit = totalProfit > 0 ? '+$' + totalProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-$0.00';

  const handleCreateFromVB = () => {
    if (!selectedVBStrategy) return;
    const strategy = strategies.find((s) => s.id === selectedVBStrategy);
    if (!strategy) return;

    const newBot = {
      id: 'b' + Math.random().toString(36).substring(2, 7),
      name: botName || strategy.name + ' Bot',
      pair: botPair,
      strategy: strategy.name,
      status: 'running' as const,
      profit: '+$0.00',
      profitPct: '0.0%',
      trades: 0,
      winRate: 0,
      drawdown: '0.0%',
      sharpe: '0.00',
      exchange: botExchange,
      since: 'Just now',
      cpu: 4,
      memory: 12,
      positive: true,
    };

    setBots((prev) => [newBot, ...prev]);
    setShowVBModal(false);
    setSelectedVBStrategy(null);
    setBotName('');
  };

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground-50">Bot Manager</h1>
            <p className="text-sm text-foreground-500 mt-0.5">{runningCount} bots running · Total profit {displayProfit}</p>
          </div>
          <div className="flex items-center gap-2">
            {strategies.length > 0 && (
              <button
                onClick={() => setShowVBModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent-500/10 border border-accent-500/30 text-accent-400 text-sm font-semibold hover:bg-accent-500/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <i className="ri-node-tree" />
                From Visual Builder
              </button>
            )}
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
            >
              <i className="ri-add-line" />
              New Bot
            </button>
          </div>
        </div>

        {/* Auto-created bot success banner */}
        {deployBanner && (
          <div className="glass-card p-4 border border-[#00E676]/30 bg-[#00E676]/5 animate-scale-in">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#00E676]/15 flex items-center justify-center flex-shrink-0">
                <i className="ri-rocket-2-line text-[#00E676] text-lg" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground-100">
                  <span className="text-[#00E676]">Bot deployed!</span> &quot;{deployBanner.botName}&quot; is now running.
                </p>
                <p className="text-xs text-foreground-500">
                  {deployBanner.source === 'marketplace'
                    ? 'Copied from Marketplace'
                    : deployBanner.source === 'paper'
                    ? 'Promoted from Paper Trading'
                    : 'Deployed from Visual Builder'}
                  {' · '}{deployBanner.exchange} · {deployBanner.pair} · ${deployBanner.capital} capital
                </p>
              </div>
              <div className="w-7 h-7 rounded-lg bg-[#00E676]/10 flex items-center justify-center flex-shrink-0">
                <i className="ri-check-line text-[#00E676]" />
              </div>
            </div>
          </div>
        )}

        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Profit', value: displayProfit, sub: 'All time', color: 'text-accent-400' },
            { label: 'Running Bots', value: `${runningCount}`, sub: `of ${bots.length} total`, color: 'text-foreground-50' },
            { label: 'Avg Win Rate', value: '59.3%', sub: 'Across all bots', color: 'text-foreground-50' },
            { label: 'Total Trades', value: '954', sub: 'Last 30 days', color: 'text-foreground-50' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2">
          {(['all', 'running', 'paused', 'stopped'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap ${filter === f ? 'bg-primary-500 text-white' : 'bg-background-200/60 text-foreground-400 hover:text-foreground-200'}`}
            >
              {f} {f === 'all' ? `(${bots.length})` : `(${bots.filter(b => b.status === f).length})`}
            </button>
          ))}
        </div>

        {/* Bots Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((bot) => {
            // Detect paper trading bot
            const isPaperBot = ptActive && ptAccount.activeStrategyName && bot.strategy === ptAccount.activeStrategyName;
            const openPtPositions = ptPositions.filter((p) => p.status === 'open');
            const latestTrade = ptTrades[0];

            return (
            <div key={bot.id} className={`glass-card p-5 hover:bg-background-200/40 transition-all group ${isPaperBot ? 'border border-[#FFC107]/30 bg-[#FFC107]/[0.02]' : ''}`}>
              {/* Bot Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPaperBot ? 'bg-[#FFC107]/15' : 'bg-primary-500/15'}`}>
                    <i className={`text-lg ${isPaperBot ? 'ri-test-tube-line text-[#FFC107]' : 'ri-robot-2-line text-primary-400'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground-100">{bot.name}</h3>
                      {isPaperBot && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FFC107]/10 text-[#FFC107] text-[9px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#FFC107] animate-pulse" />
                          PAPER
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-foreground-500">{bot.pair} · {bot.exchange}</p>
                  </div>
                </div>
                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${statusColors[bot.status]}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusDot[bot.status]} ${bot.status === 'running' ? 'animate-pulse-soft' : ''}`} />
                  {bot.status.charAt(0).toUpperCase() + bot.status.slice(1)}
                </span>
              </div>

              {/* Stats Grid — Live for paper bots, static for regular */}
              <div className="grid grid-cols-3 gap-2 mb-4">
                <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                  <p className={`text-sm font-bold ${isPaperBot ? (ptAccount.totalPnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]') : (bot.positive ? 'text-accent-400' : 'text-danger-400')}`}>
                    {isPaperBot ? `${ptAccount.totalPnl >= 0 ? '+' : ''}$${ptAccount.totalPnl.toFixed(0)}` : bot.profitPct}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">P&amp;L</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                  <p className="text-sm font-bold text-foreground-100">
                    {isPaperBot ? `${ptAccount.winRate}%` : `${bot.winRate}%`}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">Win Rate</p>
                </div>
                <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                  <p className="text-sm font-bold text-foreground-100">
                    {isPaperBot ? openPtPositions.length : bot.sharpe}
                  </p>
                  <p className="text-[10px] text-foreground-500 mt-0.5">{isPaperBot ? 'Positions' : 'Sharpe'}</p>
                </div>
              </div>

              {/* More info */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-500">Strategy</span>
                  <span className="text-foreground-300">{bot.strategy}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-500">{isPaperBot ? 'Balance' : 'Total P&amp;L'}</span>
                  <span className={isPaperBot ? 'text-foreground-300 font-mono' : (bot.positive ? 'text-accent-400 font-semibold' : 'text-danger-400 font-semibold')}>
                    {isPaperBot ? `$${ptAccount.balance.toLocaleString('en-US', { minimumFractionDigits: 0 })}` : bot.profit}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-500">Trades</span>
                  <span className="text-foreground-300">{isPaperBot ? ptAccount.totalTrades : bot.trades}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-500">{isPaperBot ? 'Return %' : 'Max Drawdown'}</span>
                  <span className={isPaperBot ? (ptAccount.totalPnlPct >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]') : 'text-danger-400'}>
                    {isPaperBot ? `${ptAccount.totalPnlPct >= 0 ? '+' : ''}${ptAccount.totalPnlPct.toFixed(1)}%` : bot.drawdown}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground-500">Running Since</span>
                  <span className="text-foreground-300">{bot.since}</span>
                </div>
              </div>

              {/* Paper Trading Telemetry (replaces CPU/Memory) */}
              {isPaperBot ? (
                <div className="space-y-2 mb-4 p-3 rounded-xl bg-[#FFC107]/5 border border-[#FFC107]/10">
                  <p className="text-[10px] font-semibold text-[#FFC107] mb-2 flex items-center gap-1.5">
                    <i className="ri-radar-line text-xs" />
                    Live Telemetry
                  </p>
                  {/* Open positions mini */}
                  {openPtPositions.length > 0 && (
                    <div className="space-y-1">
                      {openPtPositions.slice(0, 2).map((pos) => (
                        <div key={pos.id} className="flex items-center justify-between bg-background-200/30 rounded-lg px-2 py-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`px-1 py-0.5 rounded text-[9px] font-bold ${pos.side === 'BUY' ? 'bg-[#00E676]/15 text-[#00E676]' : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'}`}>
                              {pos.side}
                            </span>
                            <span className="text-[10px] text-foreground-300">{pos.pair}</span>
                          </div>
                          <span className={`text-[10px] font-bold ${pos.pnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                            {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(1)}
                          </span>
                        </div>
                      ))}
                      {openPtPositions.length > 2 && (
                        <p className="text-[9px] text-foreground-500 text-center">+{openPtPositions.length - 2} more</p>
                      )}
                    </div>
                  )}
                  {/* Latest trade */}
                  {latestTrade && (
                    <div className="flex items-center justify-between bg-background-200/30 rounded-lg px-2 py-1.5 mt-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${latestTrade.status === 'win' ? 'bg-[#00E676]' : 'bg-[#FF4D6D]'}`} />
                        <span className="text-[10px] text-foreground-500 truncate">{latestTrade.pair} · {latestTrade.reason}</span>
                      </div>
                      <span className={`text-[10px] font-bold ${latestTrade.pnl >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                        {latestTrade.pnl >= 0 ? '+' : ''}${latestTrade.pnl.toFixed(1)}
                      </span>
                    </div>
                  )}
                  {/* No data */}
                  {openPtPositions.length === 0 && !latestTrade && (
                    <p className="text-[10px] text-foreground-500 text-center py-1">Waiting for trade signals...</p>
                  )}
                </div>
              ) : (
                /* CPU / Memory only for running non-paper bots */
                bot.status === 'running' && (
                  <div className="space-y-1.5 mb-4">
                    <div>
                      <div className="flex justify-between text-[10px] text-foreground-500 mb-1">
                        <span>CPU</span><span>{bot.cpu}%</span>
                      </div>
                      <div className="h-1 rounded-full bg-background-200 overflow-hidden">
                        <div className="h-full rounded-full bg-primary-500" style={{ width: `${bot.cpu}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-foreground-500 mb-1">
                        <span>Memory</span><span>{bot.memory}%</span>
                      </div>
                      <div className="h-1 rounded-full bg-background-200 overflow-hidden">
                        <div className="h-full rounded-full bg-accent-500" style={{ width: `${bot.memory}%` }} />
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-3 border-t border-background-200/50">
                {bot.status === 'running' ? (
                  <button className="flex-1 py-2 rounded-xl bg-secondary-500/10 text-secondary-400 text-xs font-semibold hover:bg-secondary-500/20 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-pause-line mr-1" />Pause
                  </button>
                ) : bot.status === 'paused' ? (
                  <button className="flex-1 py-2 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-play-line mr-1" />Resume
                  </button>
                ) : (
                  <button className="flex-1 py-2 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-play-line mr-1" />Start
                  </button>
                )}
                {isPaperBot ? (
                  <a
                    href="/app/ai/visual-builder"
                    className="px-3 py-2 rounded-xl bg-[#FFC107]/10 text-[#FFC107] text-xs hover:bg-[#FFC107]/20 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                  >
                    <i className="ri-test-tube-line" />
                    Monitor
                  </a>
                ) : (
                  <button className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
                    <i className="ri-line-chart-line" />
                  </button>
                )}
                <button className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">
                  <i className="ri-settings-3-line" />
                </button>
                <button className="px-3 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-xs hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap">
                  <i className="ri-stop-line" />
                </button>
              </div>
            </div>
          );
          })}
        </div>

        {/* Create Bot Modal (Manual) */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create New Bot</h3>
                <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Bot Name</label>
                  <input className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="My Awesome Bot" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>Binance</option><option>Bybit</option><option>OKX</option><option>KuCoin</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-foreground-400 mb-1.5 block">Trading Pair</label>
                    <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                      <option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Strategy</label>
                  <select className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer">
                    <option>RSI + MACD Scalping</option><option>EMA Crossover Swing</option><option>Grid Trading</option><option>DCA Strategy</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Capital Allocation</label>
                  <input type="number" className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40" placeholder="1000 USDT" />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreateModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                <button className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">Create Bot</button>
              </div>
            </div>
          </div>
        )}

        {/* Create from Visual Builder Modal */}
        {showVBModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-lg mx-4 p-6 animate-scale-in max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-bold text-foreground-50">Create Bot from Visual Builder</h3>
                  <p className="text-xs text-foreground-500 mt-0.5">Select a saved strategy to deploy as a live bot</p>
                </div>
                <button onClick={() => setShowVBModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>

              {strategies.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-14 h-14 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-3">
                    <i className="ri-node-tree text-xl text-foreground-500" />
                  </div>
                  <p className="text-sm font-semibold text-foreground-300">No saved strategies</p>
                  <p className="text-xs text-foreground-500 mt-1">Create a strategy in Visual Builder first</p>
                  <a
                    href="/app/ai/visual-builder"
                    className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <i className="ri-add-line" />
                    Go to Visual Builder
                  </a>
                </div>
              ) : (
                <>
                  {/* Strategy List */}
                  <div className="space-y-2 mb-5">
                    {strategies.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setSelectedVBStrategy(s.id);
                          setBotName(s.name + ' Bot');
                        }}
                        className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                          selectedVBStrategy === s.id
                            ? 'border-accent-500/50 bg-accent-500/5'
                            : 'border-background-300/50 bg-background-200/40 hover:border-background-300/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                              <i className="ri-node-tree text-primary-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground-100 truncate">{s.name}</p>
                              <p className="text-xs text-foreground-500">
                                {s.nodes.length} nodes · {s.connections.length} connections
                              </p>
                            </div>
                          </div>
                          {s.backtestResults && (
                            <span className="px-2 py-1 rounded-lg bg-accent-500/10 text-accent-400 text-[11px] font-semibold whitespace-nowrap">
                              {s.backtestResults.totalReturn}
                            </span>
                          )}
                          {selectedVBStrategy === s.id && (
                            <i className="ri-checkbox-circle-fill text-accent-400 text-lg flex-shrink-0" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Bot Config */}
                  {selectedVBStrategy && (
                    <div className="space-y-3 pt-4 border-t border-background-200/50">
                      <div>
                        <label className="text-xs text-foreground-400 mb-1.5 block">Bot Name</label>
                        <input
                          value={botName}
                          onChange={(e) => setBotName(e.target.value)}
                          className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-foreground-400 mb-1.5 block">Exchange</label>
                          <select
                            value={botExchange}
                            onChange={(e) => setBotExchange(e.target.value)}
                            className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                          >
                            <option>Binance</option><option>Bybit</option><option>OKX</option><option>KuCoin</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs text-foreground-400 mb-1.5 block">Trading Pair</label>
                          <select
                            value={botPair}
                            onChange={(e) => setBotPair(e.target.value)}
                            className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                          >
                            <option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option><option>BNB/USDT</option><option>XRP/USDT</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-foreground-400 mb-1.5 block">Capital Allocation (USDT)</label>
                        <input
                          type="number"
                          value={botCapital}
                          onChange={(e) => setBotCapital(e.target.value)}
                          className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                          placeholder="1000"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3 mt-5">
                    <button onClick={() => setShowVBModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                    <button
                      onClick={handleCreateFromVB}
                      disabled={!selectedVBStrategy}
                      className="flex-1 py-2.5 rounded-xl bg-[#00E676]/15 border border-[#00E676]/30 text-[#00E676] text-sm font-semibold hover:bg-[#00E676]/25 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <i className="ri-rocket-line mr-1.5" />
                      Deploy Bot Live
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}