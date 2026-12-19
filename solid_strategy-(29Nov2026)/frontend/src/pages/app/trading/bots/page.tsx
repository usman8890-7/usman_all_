import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useStrategyStore, getPendingBotCreate, setPendingBotCreate, getPendingBotConfig, setPendingBotConfig } from '@/hooks/useStrategyStore';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';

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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { mode } = useTradingMode();
  const { bots, strategies: engineStrategies, createBot, updateBotStatus, deleteBot } = useTradingEngine(mode);
  const { strategies: vbStrategies } = useStrategyStore();
  const { account: ptAccount, positions: ptPositions, trades: ptTrades, isActive: ptActive } = usePaperTradeStore();

  const [filter, setFilter] = useState<'all' | 'running' | 'paused' | 'stopped'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showVBModal, setShowVBModal] = useState(false);
  const [selectedVBStrategy, setSelectedVBStrategy] = useState<string | null>(null);

  const [botName, setBotName] = useState('');
  const [botPair, setBotPair] = useState('BTC/USDT');
  const [botExchange, setBotExchange] = useState('Binance');
  const [botStrategy, setBotStrategy] = useState('Double Bottom Reversal (DB_001)');
  const [botCapital, setBotCapital] = useState('1000');
  const [deployBanner, setDeployBanner] = useState<{ botName: string; exchange: string; pair: string; capital: string; source: string } | null>(null);

  // Auto-create bot when arriving from Visual Builder / Strategy Deploy / Marketplace
  useEffect(() => {
    const pendingConfig = getPendingBotConfig();
    const pendingId = getPendingBotCreate();
    if (!pendingConfig && !pendingId) return;

    let resolvedName = '';
    let strategyName = '';
    let pair = 'BTC/USDT';
    let exchange = 'Binance';
    let capital = '1000';
    let source = 'visual-builder';

    if (pendingConfig) {
      strategyName = pendingConfig.strategyName;
      resolvedName = pendingConfig.botName || pendingConfig.strategyName + ' Bot';
      pair = pendingConfig.pair || 'BTC/USDT';
      exchange = pendingConfig.exchange || 'Binance';
      capital = pendingConfig.capital || '1000';
      source = pendingConfig.source || 'visual-builder';
    } else if (pendingId) {
      const strategy = vbStrategies.find((s) => s.id === pendingId);
      if (!strategy) {
        setPendingBotCreate(null);
        return;
      }
      strategyName = strategy.name;
      resolvedName = strategy.name + ' Bot';
    }

    setPendingBotConfig(null);
    setPendingBotCreate(null);

    createBot({
      name: resolvedName,
      pair,
      strategy: strategyName,
      exchange,
      capital: Number(capital) || 1000,
      mode,
    });

    setDeployBanner({ botName: resolvedName, exchange, pair, capital, source });
    setTimeout(() => setDeployBanner(null), 6000);
  }, [createBot, mode, vbStrategies]);

  useEffect(() => {
    if (searchParams.get('createFromVb') === 'true' && vbStrategies.length > 0) {
      setShowVBModal(true);
      if (vbStrategies.length === 1) {
        setSelectedVBStrategy(vbStrategies[0].id);
        setBotName(vbStrategies[0].name + ' Bot');
      }
    }
  }, [searchParams, vbStrategies]);

  const filtered = bots.filter((b) => filter === 'all' || b.status === filter);
  const totalProfit = bots.reduce((sum, b) => sum + (b.profitUsd || 0), 0);
  const runningCount = bots.filter((b) => b.status === 'running').length;
  const totalTrades = bots.reduce((sum, b) => sum + (b.trades || 0), 0);
  const avgWinRate =
    bots.length > 0
      ? (bots.reduce((sum, b) => sum + (b.winRate || 0), 0) / bots.length).toFixed(1) + '%'
      : '0.0%';
  const displayProfit = `${totalProfit >= 0 ? '+' : '-'}$${Math.abs(totalProfit).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleManualCreateBot = async () => {
    if (!botName.trim()) return;
    const createdName = botName.trim();
    await createBot({
      name: createdName,
      pair: botPair,
      strategy: botStrategy,
      exchange: botExchange,
      capital: Number(botCapital) || 1000,
      mode,
    });
    setShowCreateModal(false);
    setBotName('');
    setDeployBanner({
      botName: createdName,
      exchange: botExchange,
      pair: botPair,
      capital: botCapital,
      source: 'manual',
    });
    setTimeout(() => setDeployBanner(null), 5000);
  };

  const handleCreateFromVB = async () => {
    if (!selectedVBStrategy) return;
    const strategy = vbStrategies.find((s) => s.id === selectedVBStrategy);
    if (!strategy) return;

    const createdName = botName || strategy.name + ' Bot';
    await createBot({
      name: createdName,
      pair: botPair,
      strategy: strategy.name,
      strategyId: strategy.id,
      exchange: botExchange,
      capital: Number(botCapital) || 1000,
      mode,
    });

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
            <p className="text-sm text-foreground-500 mt-0.5">
              {runningCount} bots running in {mode} mode · Total profit {displayProfit}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {vbStrategies.length > 0 && (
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
                  <span className="text-[#00E676]">Bot deployed!</span> &quot;{deployBanner.botName}&quot; is now running via REST API.
                </p>
                <p className="text-xs text-foreground-500">
                  {deployBanner.exchange} · {deployBanner.pair} · ${deployBanner.capital} capital ({mode} mode)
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
            { label: 'Total Profit', value: displayProfit, sub: `${mode} mode`, color: totalProfit >= 0 ? 'text-accent-400' : 'text-danger-400' },
            { label: 'Running Bots', value: `${runningCount}`, sub: `of ${bots.length} total`, color: 'text-foreground-50' },
            { label: 'Avg Win Rate', value: avgWinRate, sub: 'Across deployed bots', color: 'text-foreground-50' },
            { label: 'Total Trades', value: `${totalTrades}`, sub: 'Executed by bots', color: 'text-foreground-50' },
          ].map((s) => (
            <div key={s.label} className="glass-card p-4">
              <p className="text-xs text-foreground-500">{s.label}</p>
              <p className={`text-xl font-bold mt-1 tabular-nums ${s.color}`}>{s.value}</p>
              <p className="text-[11px] text-foreground-500 mt-0.5 capitalize">{s.sub}</p>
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
              {f} {f === 'all' ? `(${bots.length})` : `(${bots.filter((b) => b.status === f).length})`}
            </button>
          ))}
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
              <i className="ri-robot-2-line text-2xl text-foreground-500" />
            </div>
            <p className="text-base font-semibold text-foreground-200">No Bots Deployed in {mode.toUpperCase()} Mode</p>
            <p className="text-sm text-foreground-500 mt-1">
              Click &quot;New Bot&quot; or deploy a strategy from the Strategies page to start automated execution.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer"
            >
              <i className="ri-add-line mr-1" />
              Create First Bot
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((bot) => {
              const isPaperBot = ptActive && ptAccount.activeStrategyName && bot.strategy === ptAccount.activeStrategyName;
              const openPtPositions = ptPositions.filter((p) => p.status === 'open');
              const isPos = (bot.profitUsd || 0) >= 0;

              return (
                <div key={bot.id} className={`glass-card p-5 hover:bg-background-200/40 transition-all group ${isPaperBot ? 'border border-[#FFC107]/30 bg-[#FFC107]/[0.02]' : ''}`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPaperBot ? 'bg-[#FFC107]/15' : 'bg-primary-500/15'}`}>
                        <i className={`text-lg ${isPaperBot ? 'ri-test-tube-line text-[#FFC107]' : 'ri-robot-2-line text-primary-400'}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-foreground-100">{bot.name}</h3>
                          <span className="px-1.5 py-0.5 rounded-md bg-background-200/60 text-foreground-400 text-[9px] font-bold uppercase">
                            {bot.mode}
                          </span>
                        </div>
                        <p className="text-xs text-foreground-500">{bot.pair} · {bot.exchange}</p>
                      </div>
                    </div>
                    <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${statusColors[bot.status]}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDot[bot.status]} ${bot.status === 'running' ? 'animate-pulse-soft' : ''}`} />
                      {bot.status.charAt(0).toUpperCase() + bot.status.slice(1)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                      <p className={`text-sm font-bold tabular-nums ${isPos ? 'text-accent-400' : 'text-danger-400'}`}>
                        {isPos ? '+' : ''}{(bot.profitPct || 0).toFixed(2)}%
                      </p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">P&amp;L %</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                      <p className="text-sm font-bold text-foreground-100 tabular-nums">{bot.winRate || 0}%</p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">Win Rate</p>
                    </div>
                    <div className="bg-background-200/40 rounded-xl p-2.5 text-center">
                      <p className="text-sm font-bold text-foreground-100 tabular-nums">
                        {isPaperBot ? openPtPositions.length : bot.sharpe || '2.05'}
                      </p>
                      <p className="text-[10px] text-foreground-500 mt-0.5">{isPaperBot ? 'Positions' : 'Sharpe'}</p>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-foreground-500">Strategy</span>
                      <span className="text-foreground-300">{bot.strategy}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-foreground-500">Allocated Capital</span>
                      <span className="text-foreground-200 font-semibold tabular-nums">${(bot.capital || 1000).toLocaleString()} USDT</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-foreground-500">Total P&amp;L</span>
                      <span className={`font-semibold tabular-nums ${isPos ? 'text-accent-400' : 'text-danger-400'}`}>
                        {isPos ? '+' : '-'}${Math.abs(bot.profitUsd || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-foreground-500">Trades Executed</span>
                      <span className="text-foreground-300 tabular-nums">{bot.trades || 0}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-3 border-t border-background-200/50">
                    {bot.status === 'running' ? (
                      <button
                        onClick={() => updateBotStatus(bot.id, 'paused')}
                        className="flex-1 py-2 rounded-xl bg-secondary-500/10 text-secondary-400 text-xs font-semibold hover:bg-secondary-500/20 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <i className="ri-pause-line mr-1" />Pause
                      </button>
                    ) : (
                      <button
                        onClick={() => updateBotStatus(bot.id, 'running')}
                        className="flex-1 py-2 rounded-xl bg-accent-500/10 text-accent-400 text-xs font-semibold hover:bg-accent-500/20 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <i className="ri-play-line mr-1" />{bot.status === 'paused' ? 'Resume' : 'Start'}
                      </button>
                    )}
                    <button
                      onClick={() => navigate('/app/markets/signals')}
                      title="View Signals"
                      className="px-3 py-2 rounded-xl bg-background-200/60 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <i className="ri-line-chart-line" />
                    </button>
                    {bot.status !== 'stopped' && (
                      <button
                        onClick={() => updateBotStatus(bot.id, 'stopped')}
                        title="Stop Bot"
                        className="px-3 py-2 rounded-xl bg-secondary-500/10 text-secondary-400 text-xs hover:bg-secondary-500/20 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <i className="ri-stop-line" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteBot(bot.id)}
                      title="Delete Bot"
                      className="px-3 py-2 rounded-xl bg-danger-500/10 text-danger-400 text-xs hover:bg-danger-500/20 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <i className="ri-delete-bin-line" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Bot Modal (Manual) */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
            <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground-50">Create New Bot ({mode.toUpperCase()} Mode)</h3>
                <button onClick={() => setShowCreateModal(false)} className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer">
                  <i className="ri-close-line text-foreground-400" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Bot Name</label>
                  <input
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40"
                    placeholder="e.g. BTC Institutional Reversal Bot"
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
                      <option>BTC/USDT</option><option>ETH/USDT</option><option>SOL/USDT</option><option>BNB/USDT</option><option>TRX/USDT</option><option>AVAX/USDT</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-foreground-400 mb-1.5 block">Strategy</label>
                  <select
                    value={botStrategy}
                    onChange={(e) => setBotStrategy(e.target.value)}
                    className="w-full bg-background-200/60 border border-background-300/50 rounded-xl px-4 py-2.5 text-sm text-foreground-100 focus:outline-none focus:border-primary-500/40 cursor-pointer"
                  >
                    {engineStrategies.map((st) => (
                      <option key={st.id} value={st.name}>{st.name}</option>
                    ))}
                    <option value="RSI + MACD Scalping">RSI + MACD Scalping</option>
                    <option value="EMA Crossover Swing">EMA Crossover Swing</option>
                  </select>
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
              <div className="flex gap-3 mt-5">
                <button onClick={() => setShowCreateModal(false)} className="flex-1 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap">Cancel</button>
                <button
                  onClick={handleManualCreateBot}
                  className="flex-1 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Create &amp; Start Bot
                </button>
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

              <div className="space-y-2 mb-5">
                {vbStrategies.map((s) => (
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
                      {selectedVBStrategy === s.id && (
                        <i className="ri-checkbox-circle-fill text-accent-400 text-lg flex-shrink-0" />
                      )}
                    </div>
                  </button>
                ))}
              </div>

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
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
