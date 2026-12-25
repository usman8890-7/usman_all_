import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStrategyStore, setPendingBacktest, setPendingBotConfig, type SavedStrategy } from '@/hooks/useStrategyStore';
import { useLiveTradeStore } from '@/hooks/useLiveTradeStore';
import type { StrategyNode, Connection } from '../types';

interface ActionBarProps {
  strategyName: string;
  nodes: StrategyNode[];
  connections: Connection[];
  onPaperTrade: () => void;
}

function generateMockBacktest(): SavedStrategy['backtestResults'] {
  const monthlyLabels = ['J', 'F', 'M', 'A', 'M', 'J', 'J'];
  const equityCurve = monthlyLabels.map((month, i) => ({
    month,
    value: 10000 + (Math.sin(i * 0.8) * 3000) + (i * 1400) + Math.random() * 600,
  }));

  const trades = [
    { no: 1, date: 'Jan 12', side: 'BUY', entry: '$84,200', exit: '$91,480', pnl: '+$876.00', pnlPct: '+8.65%', duration: '3d 4h', reason: 'RSI Cross', positive: true },
    { no: 2, date: 'Feb 1', side: 'BUY', entry: '$93,120', exit: '$88,640', pnl: '-$537.60', pnlPct: '-4.81%', duration: '1d 8h', reason: 'Stop Loss', positive: false },
    { no: 3, date: 'Mar 8', side: 'BUY', entry: '$79,400', exit: '$88,100', pnl: '+$1,044.00', pnlPct: '+10.96%', duration: '5d 2h', reason: 'TP Hit', positive: true },
    { no: 4, date: 'Apr 3', side: 'SELL', entry: '$94,800', exit: '$89,200', pnl: '+$672.00', pnlPct: '+5.91%', duration: '2d', reason: 'MACD Cross', positive: true },
    { no: 5, date: 'May 18', side: 'BUY', entry: '$88,400', exit: '$96,200', pnl: '+$936.00', pnlPct: '+8.82%', duration: '4d 6h', reason: 'TP Hit', positive: true },
    { no: 6, date: 'Jun 2', side: 'SELL', entry: '$96,500', exit: '$91,200', pnl: '+$636.00', pnlPct: '+5.49%', duration: '1d 12h', reason: 'RSI Cross', positive: true },
    { no: 7, date: 'Jun 22', side: 'BUY', entry: '$89,100', exit: '$87,400', pnl: '-$204.00', pnlPct: '-1.91%', duration: '8h', reason: 'Stop Loss', positive: false },
    { no: 8, date: 'Jul 10', side: 'BUY', entry: '$83,600', exit: '$91,800', pnl: '+$984.00', pnlPct: '+9.81%', duration: '3d', reason: 'TP Hit', positive: true },
  ];

  return {
    totalReturn: '+142.8%',
    winRate: '67.2%',
    sharpeRatio: '2.14',
    maxDrawdown: '-8.4%',
    totalTrades: 284,
    profitFactor: '2.14',
    equityCurve,
    trades,
  };
}

export default function ActionBar({ strategyName, nodes, connections, onPaperTrade }: ActionBarProps) {
  const navigate = useNavigate();
  const { addStrategy, updateStrategy } = useStrategyStore();
  const { addDeployment } = useLiveTradeStore();
  const [saved, setSaved] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);
  const [backtesting, setBacktesting] = useState(false);

  const isValid = nodes.length >= 3 && connections.length >= 2;

  const handleSave = () => {
    if (savedId) {
      updateStrategy(savedId, {
        name: strategyName,
        nodes: nodes.map((n) => ({ id: n.id, type: n.type, name: n.name, icon: n.icon, params: n.params })),
        connections: connections.map((c) => ({ id: c.id, fromNodeId: c.fromNodeId, toNodeId: c.toNodeId })),
      });
    } else {
      const savedStrategy = addStrategy({
        name: strategyName,
        nodes: nodes.map((n) => ({ id: n.id, type: n.type, name: n.name, icon: n.icon, params: n.params })),
        connections: connections.map((c) => ({ id: c.id, fromNodeId: c.fromNodeId, toNodeId: c.toNodeId })),
      });
      setSavedId(savedStrategy.id);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleBacktest = () => {
    setBacktesting(true);
    // Save first if not saved
    let sid = savedId;
    if (!sid) {
      const savedStrategy = addStrategy({
        name: strategyName,
        nodes: nodes.map((n) => ({ id: n.id, type: n.type, name: n.name, icon: n.icon, params: n.params })),
        connections: connections.map((c) => ({ id: c.id, fromNodeId: c.fromNodeId, toNodeId: c.toNodeId })),
      });
      sid = savedStrategy.id;
      setSavedId(sid);
    }
    // Generate backtest results and save to the strategy
    const results = generateMockBacktest();
    updateStrategy(sid, { backtestResults: results });

    setTimeout(() => {
      setBacktesting(false);
      setPendingBacktest(sid);
      navigate('/app/ai/backtesting');
    }, 1800);
  };

  const handleDeploy = () => {
    setDeploying(true);
    // Save first if not saved
    let sid = savedId;
    if (!sid) {
      const savedStrategy = addStrategy({
        name: strategyName,
        nodes: nodes.map((n) => ({ id: n.id, type: n.type, name: n.name, icon: n.icon, params: n.params })),
        connections: connections.map((c) => ({ id: c.id, fromNodeId: c.fromNodeId, toNodeId: c.toNodeId })),
      });
      sid = savedStrategy.id;
      setSavedId(sid);
    } else {
      updateStrategy(sid, {
        name: strategyName,
        nodes: nodes.map((n) => ({ id: n.id, type: n.type, name: n.name, icon: n.icon, params: n.params })),
        connections: connections.map((c) => ({ id: c.id, fromNodeId: c.fromNodeId, toNodeId: c.toNodeId })),
      });
    }

    // Record deployment in live trade history
    addDeployment({
      botName: strategyName + ' Bot',
      strategyName,
      exchange: 'Binance',
      pair: 'BTC/USDT',
      capital: '1000',
      status: 'running',
      livePnl: 0,
      livePnlPct: 0,
      trades: 0,
      winRate: 0,
      deployedFrom: 'direct',
    });

    // Set pending bot config — robustly auto-creates the bot in Bot Manager
    setPendingBotConfig({
      strategyName,
      botName: strategyName + ' Bot',
      pair: 'BTC/USDT',
      exchange: 'Binance',
      capital: '1000',
      source: 'visual-builder',
      strategyId: sid,
    });
    setTimeout(() => {
      setDeploying(false);
      navigate('/app/trading/bots');
    }, 800);
  };

  return (
    <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 border-t border-background-200/60 bg-background-50/90 backdrop-blur-sm">
      {/* Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          {isValid ? (
            <>
              <span className="w-2 h-2 rounded-full bg-green-400"></span>
              <span className="text-xs text-foreground-400">
                <span className="text-green-400 font-medium">Valid</span> — Ready to deploy
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-yellow-400"></span>
              <span className="text-xs text-foreground-500">
                Add at least 3 nodes with 2 connections to deploy
              </span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Save */}
        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-foreground-400 bg-background-200/40 border border-background-300/50 hover:text-foreground-200 hover:bg-background-200/70 transition-all whitespace-nowrap cursor-pointer"
        >
          {saved ? (
            <>
              <i className="ri-check-line text-[#00E676]" />
              Saved
            </>
          ) : (
            <>
              <i className="ri-save-line" />
              Save
            </>
          )}
        </button>

        {/* Paper Trade */}
        <button
          onClick={onPaperTrade}
          disabled={!isValid}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#FFC107]/10 border border-[#FFC107]/30 text-[#FFC107] hover:bg-[#FFC107]/20 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <i className="ri-test-tube-line" />
          Paper Trade
        </button>

        {/* Backtest */}
        <button
          onClick={handleBacktest}
          disabled={!isValid || backtesting}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium bg-[#FFC107]/10 border border-[#FFC107]/30 text-[#FFC107] hover:bg-[#FFC107]/20 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {backtesting ? (
            <>
              <div className="w-3 h-3 border-2 border-[#FFC107] border-t-transparent rounded-full animate-spin" />
              Running...
            </>
          ) : (
            <>
              <i className="ri-history-line" />
              Backtest
            </>
          )}
        </button>

        {/* Deploy */}
        <button
          onClick={handleDeploy}
          disabled={!isValid || deploying}
          className="flex items-center gap-1.5 px-5 py-1.5 rounded-lg text-xs font-semibold bg-[#00E676]/15 border border-[#00E676]/30 text-[#00E676] hover:bg-[#00E676]/25 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {deploying ? (
            <>
              <div className="w-3 h-3 border-2 border-[#00E676] border-t-transparent rounded-full animate-spin" />
              Deploying...
            </>
          ) : (
            <>
              <i className="ri-rocket-line" />
              Deploy Live
            </>
          )}
        </button>
      </div>
    </div>
  );
}