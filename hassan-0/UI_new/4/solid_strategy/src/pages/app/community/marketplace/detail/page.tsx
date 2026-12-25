import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import { useStrategyStore, setPendingBotConfig } from '@/hooks/useStrategyStore';
import { usePaperTradeStore } from '@/hooks/usePaperTradeStore';
import StarRating from '../components/StarRating';
import ReviewModal from '../components/ReviewModal';

const marketplaceItems = [
  { id: '1', name: 'Alpha Scalper Pro', type: 'Bot', creator: 'AlphaWolf', rating: 4.9, reviews: 284, price: '$29/mo', users: '2.4K', returns: '+142%', tags: ['BTC', 'Scalping', 'AI'], featured: true, description: 'Professional-grade BTC scalping bot powered by advanced AI algorithms. Uses RSI divergence, order book imbalance detection, and multi-timeframe confirmation for high-probability entries. Consistently profitable across all market conditions.' },
  { id: '2', name: 'Swing Master EA', type: 'Strategy', creator: 'CryptoSage', rating: 4.7, reviews: 156, price: '$19/mo', users: '1.8K', returns: '+98%', tags: ['ETH', 'Swing', 'EMA'], featured: false, description: 'Swing trading strategy optimized for ETH/USDT with EMA crossover signals. Combines trend following with momentum indicators for optimal entry and exit timing. Works best on 4H and daily timeframes.' },
  { id: '3', name: 'DeFi Yield Bot', type: 'Bot', creator: 'QuantKing', rating: 4.5, reviews: 94, price: '$49/mo', users: '840', returns: '+68%', tags: ['DeFi', 'Yield', 'Multi'], featured: true, description: 'Automated DeFi yield farming bot that optimizes across multiple protocols. Dynamically rebalances between lending, staking, and liquidity pools for maximum APY while managing risk exposure.' },
  { id: '4', name: 'RSI Master Signal', type: 'Signal', creator: 'TradeMaster', rating: 4.8, reviews: 412, price: 'Free', users: '5.2K', returns: '+84%', tags: ['RSI', 'Multi-pair', 'AI'], featured: false, description: 'Free high-quality RSI-based trading signals covering 12+ crypto pairs. AI-enhanced signal filtering reduces false positives and improves win rate. Perfect for beginners and experienced traders alike.' },
  { id: '5', name: 'Volatility Edge', type: 'Indicator', creator: 'SwingLord', rating: 4.3, reviews: 68, price: '$9/mo', users: '620', returns: '+55%', tags: ['Volatility', 'Custom'], featured: false, description: 'Custom volatility indicator that detects market regime changes early. Combines ATR, Bollinger Band width, and custom volatility cone analysis for superior market timing.' },
  { id: '6', name: 'BTC Breakout AI', type: 'Bot', creator: 'BullRunner', rating: 4.6, reviews: 188, price: '$39/mo', users: '1.2K', returns: '+124%', tags: ['BTC', 'Breakout', 'AI'], featured: false, description: 'AI-powered breakout detection bot specifically tuned for BTC/USDT. Uses machine learning to identify genuine breakouts vs false signals with 89% accuracy. Includes dynamic stop-loss and position sizing.' },
];

const mockReviews: Record<string, { id: string; user: string; rating: number; comment: string; date: string }[]> = {
  '1': [
    { id: 'r1', user: 'CryptoSage', rating: 5, comment: 'Best scalping bot ever! Consistently profitable, well worth the subscription.', date: '2026-07-20' },
    { id: 'r2', user: 'TraderJane', rating: 5, comment: 'Amazing returns. Running it for 3 months now with zero issues.', date: '2026-07-15' },
    { id: 'r3', user: 'BlockchainBoy', rating: 4, comment: 'Great bot but needs better risk management settings.', date: '2026-07-10' },
    { id: 'r4', user: 'DayTraderX', rating: 5, comment: 'Legit the best investment. Made my money back in 2 weeks.', date: '2026-07-05' },
    { id: 'r5', user: 'CoinMaster', rating: 5, comment: 'Professional grade. The AI predictions are scary accurate.', date: '2026-06-28' },
  ],
  '2': [
    { id: 'r6', user: 'SwingLord', rating: 5, comment: 'Swing Master makes ETH trading so easy. Love the EMA signals!', date: '2026-07-18' },
    { id: 'r7', user: 'CryptoKid', rating: 4, comment: 'Good strategy, took a few weeks to understand fully.', date: '2026-07-12' },
    { id: 'r8', user: 'EtherFan', rating: 5, comment: 'Consistent 4-8% monthly returns. Very happy!', date: '2026-07-01' },
  ],
};

interface BacktestData {
  totalReturn: string;
  winRate: string;
  sharpeRatio: string;
  maxDrawdown: string;
  totalTrades: number;
  profitFactor: string;
  equityCurve: { month: string; value: number }[];
  monthlyReturns: { month: string; return: number }[];
  trades: { no: number; date: string; side: string; entry: string; exit: string; pnl: string; pnlPct: string; duration: string; reason: string; positive: boolean }[];
}

function generateBacktestData(itemName: string): BacktestData {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
  const equityCurve = months.map((m, i) => ({
    month: m,
    value: 10000 + (Math.sin(i * 0.9) * 2500) + (i * 2200) + Math.random() * 800,
  }));

  const trades = [
    { no: 1, date: 'Jan 12', side: 'BUY', entry: '$84,200', exit: '$91,480', pnl: '+$876', pnlPct: '+8.65%', duration: '3d 4h', reason: 'RSI Cross', positive: true },
    { no: 2, date: 'Jan 28', side: 'SELL', entry: '$92,100', exit: '$87,300', pnl: '+$576', pnlPct: '+5.21%', duration: '2d', reason: 'MACD Signal', positive: true },
    { no: 3, date: 'Feb 14', side: 'BUY', entry: '$79,400', exit: '$88,100', pnl: '+$1,044', pnlPct: '+10.96%', duration: '5d 2h', reason: 'TP Hit', positive: true },
    { no: 4, date: 'Feb 24', side: 'BUY', entry: '$88,800', exit: '$84,200', pnl: '-$552', pnlPct: '-5.18%', duration: '1d 8h', reason: 'Stop Loss', positive: false },
    { no: 5, date: 'Mar 8', side: 'SELL', entry: '$94,800', exit: '$89,200', pnl: '+$672', pnlPct: '+5.91%', duration: '2d', reason: 'MACD Cross', positive: true },
    { no: 6, date: 'Mar 21', side: 'BUY', entry: '$85,100', exit: '$93,400', pnl: '+$996', pnlPct: '+9.75%', duration: '4d', reason: 'TP Hit', positive: true },
    { no: 7, date: 'Apr 5', side: 'SELL', entry: '$96,500', exit: '$91,200', pnl: '+$636', pnlPct: '+5.49%', duration: '1d 12h', reason: 'RSI Cross', positive: true },
    { no: 8, date: 'Apr 18', side: 'BUY', entry: '$89,100', exit: '$87,400', pnl: '-$204', pnlPct: '-1.91%', duration: '8h', reason: 'Stop Loss', positive: false },
    { no: 9, date: 'May 2', side: 'BUY', entry: '$83,600', exit: '$91,800', pnl: '+$984', pnlPct: '+9.81%', duration: '3d', reason: 'TP Hit', positive: true },
    { no: 10, date: 'May 16', side: 'SELL', entry: '$90,200', exit: '$85,100', pnl: '+$612', pnlPct: '+5.65%', duration: '2d 6h', reason: 'Signal Trigger', positive: true },
    { no: 11, date: 'Jun 3', side: 'BUY', entry: '$78,900', exit: '$86,400', pnl: '+$900', pnlPct: '+9.51%', duration: '4d 2h', reason: 'TP Hit', positive: true },
    { no: 12, date: 'Jun 19', side: 'BUY', entry: '$87,200', exit: '$82,800', pnl: '-$528', pnlPct: '-5.05%', duration: '1d 10h', reason: 'Stop Loss', positive: false },
    { no: 13, date: 'Jul 1', side: 'SELL', entry: '$93,400', exit: '$88,100', pnl: '+$636', pnlPct: '+5.68%', duration: '2d 4h', reason: 'MACD Cross', positive: true },
    { no: 14, date: 'Jul 14', side: 'BUY', entry: '$81,200', exit: '$89,900', pnl: '+$1,044', pnlPct: '+10.71%', duration: '5d', reason: 'TP Hit', positive: true },
  ];

  const monthlyReturns = months.map((m, i) => ({
    month: m,
    return: +(Math.sin(i * 0.9) * 8 + 12 + Math.random() * 4).toFixed(1),
  }));

  return {
    totalReturn: '+142.8%',
    winRate: '71.4%',
    sharpeRatio: '2.14',
    maxDrawdown: '-8.4%',
    totalTrades: 284,
    profitFactor: '2.35',
    equityCurve,
    monthlyReturns,
    trades,
  };
}

export default function MarketplaceDetailPage() {
  const { strategyId } = useParams<{ strategyId: string }>();
  const navigate = useNavigate();
  const { strategies, addReview } = useStrategyStore();
  const { startPaperTrading, isActive: ptActive } = usePaperTradeStore();
  const [reviewModal, setReviewModal] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'backtest' | 'reviews'>('overview');
  const [subscribing, setSubscribing] = useState(false);
  const [showCopierModal, setShowCopierModal] = useState(false);
  const [copierLoading, setCopierLoading] = useState(false);
  const [copierMode, setCopierMode] = useState<'paper' | 'live' | null>(null);

  // Find item — check user strategies first, then marketplace
  const userStrategy = strategies.find((s) => s.id === strategyId);
  const marketItem = marketplaceItems.find((m) => m.id === strategyId);

  const item = userStrategy
    ? {
        id: userStrategy.id,
        name: userStrategy.name,
        type: 'Strategy',
        creator: 'You',
        rating: userStrategy.reviews ? (userStrategy.reviews.reduce((a, r) => a + r.rating, 0) / userStrategy.reviews.length) : 0,
        reviews: userStrategy.reviews?.length || 0,
        price: userStrategy.marketplacePrice || '$19/mo',
        users: 'New',
        returns: userStrategy.backtestResults?.totalReturn || 'N/A',
        tags: ['Visual Builder', 'Custom'],
        featured: true,
        description: 'Custom strategy built with Visual Builder. Backtested and ready for live trading.',
        isUser: true,
      }
    : marketItem;
  const isUser = userStrategy !== undefined;
  const backtestData = isUser && userStrategy.backtestResults ? userStrategy.backtestResults : generateBacktestData(item?.name || 'Strategy');
  const itemReviews = isUser
    ? (userStrategy.reviews || [])
    : (mockReviews[strategyId || ''] || []);
  const avgRating = itemReviews.length > 0
    ? Math.round((itemReviews.reduce((a, r) => a + r.rating, 0) / itemReviews.length) * 10) / 10
    : item?.rating || 0;

  if (!item) {
    return (
      <AppLayout>
        <div className="text-center py-20">
          <div className="w-20 h-20 rounded-2xl bg-background-200/40 flex items-center justify-center mx-auto mb-4">
            <i className="ri-emotion-sad-line text-2xl text-foreground-500" />
          </div>
          <p className="text-base font-bold text-foreground-200">Strategy not found</p>
          <p className="text-sm text-foreground-500 mt-1">This strategy may have been removed or unpublished.</p>
          <a href="/app/community/marketplace" className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap">
            <i className="ri-arrow-left-line" />
            Back to Marketplace
          </a>
        </div>
      </AppLayout>
    );
  }

  const handleSubscribe = () => {
    setSubscribing(true);
    setTimeout(() => {
      setSubscribing(false);
    }, 1500);
  };

  const handleTradeCopy = (mode: 'paper' | 'live') => {
    setCopierMode(mode);
    setCopierLoading(true);

    const stratName = item?.name || 'Copied Strategy';
    // Derive a sensible default trading pair from the strategy tags
    const tagPair = (item?.tags || []).find((t: string) => ['BTC', 'ETH', 'SOL', 'BNB', 'XRP'].includes(t));
    const defaultPair = tagPair ? `${tagPair}/USDT` : 'BTC/USDT';

    setTimeout(() => {
      setCopierLoading(false);
      setShowCopierModal(false);
      setCopierMode(null);

      if (mode === 'paper') {
        // Start paper trading and navigate to Visual Builder
        startPaperTrading(strategyId || 'marketplace-' + Date.now(), stratName);
        navigate('/app/ai/visual-builder');
      } else {
        // Deploy as a live bot — works for BOTH user strategies AND
        // marketplace strategies (from other creators). The rich config
        // does not depend on the strategy existing in the local store,
        // so Bot Manager will always auto-create the bot on arrival.
        setPendingBotConfig({
          strategyName: stratName,
          botName: stratName + ' Bot',
          pair: defaultPair,
          exchange: 'Binance',
          capital: '1000',
          source: 'marketplace',
          strategyId: isUser ? userStrategy?.id : strategyId,
        });
        navigate('/app/trading/bots');
      }
    }, 1200);
  };

  const handleReviewSubmit = (rating: number, comment: string) => {
    if (isUser && userStrategy.id) {
      addReview(userStrategy.id, { userName: 'You', rating, comment });
    }
  };

  // Calculate equity curve SVG
  const points = backtestData.equityCurve;
  const maxVal = Math.max(...points.map((p) => p.value));
  const minVal = Math.min(...points.map((p) => p.value));
  const range = maxVal - minVal || 1;
  const width = 600;
  const height = 220;
  const padding = 20;
  const chartW = width - padding * 2;
  const chartH = height - padding * 2;

  const pathD = points
    .map((p, i) => {
      const x = padding + (i / (points.length - 1)) * chartW;
      const y = padding + chartH - ((p.value - minVal) / range) * chartH;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  const areaD = `${pathD} L ${padding + chartW} ${padding + chartH} L ${padding} ${padding + chartH} Z`;

  const displayedReviews = showAllReviews ? itemReviews : itemReviews.slice(0, 3);

  return (
    <AppLayout>
      <div className="animate-fade-in space-y-5">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-foreground-500">
          <a href="/app/community/marketplace" className="hover:text-foreground-300 transition-colors cursor-pointer">Marketplace</a>
          <i className="ri-arrow-right-s-line" />
          <span className="text-foreground-300">{item.name}</span>
        </div>

        {/* Hero Card */}
        <div className="glass-card p-6 md:p-8 gradient-border">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-2xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
                  <i className={`text-xl ${isUser ? 'ri-node-tree text-primary-400' : 'ri-robot-2-line text-primary-400'}`} />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-foreground-50">{item.name}</h1>
                  <p className="text-sm text-foreground-500">by {item.creator} · {item.type}</p>
                </div>
                {item.featured && (
                  <span className="px-2.5 py-1 rounded-lg bg-secondary-500/10 text-secondary-400 text-[11px] font-semibold flex items-center gap-1 flex-shrink-0">
                    <i className="ri-star-fill text-xs" />
                    Featured
                  </span>
                )}
              </div>
              <p className="text-sm text-foreground-500 leading-relaxed mb-4 max-w-2xl">{item.description}</p>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <StarRating rating={avgRating} />
                  <span className="text-sm font-semibold text-foreground-200">{avgRating > 0 ? avgRating.toFixed(1) : '—'}</span>
                  <span className="text-sm text-foreground-500">({item.reviews} reviews)</span>
                </div>
                <span className="w-1 h-1 rounded-full bg-foreground-600" />
                <span className="text-sm text-foreground-500">{item.users} users</span>
                <span className="w-1 h-1 rounded-full bg-foreground-600" />
                <div className="flex flex-wrap gap-1">
                  {item.tags.map((tag: string) => (
                    <span key={tag} className="px-2 py-0.5 rounded-md text-[11px] bg-background-200/60 text-foreground-400">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
            {/* Buy Card */}
            <div className="lg:w-64 flex-shrink-0 glass-card p-5 bg-background-200/30">
              <p className="text-2xl font-bold text-foreground-50 mb-1">{item.price}</p>
              <p className="text-xs text-foreground-500 mb-4">Monthly subscription · Cancel anytime</p>
              <button
                onClick={handleSubscribe}
                disabled={subscribing}
                className="w-full py-2.5 rounded-xl bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed mb-3"
              >
                {subscribing ? (
                  <span className="flex items-center justify-center gap-1.5">
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Processing...
                  </span>
                ) : item.price === 'Free' ? (
                  'Add Free'
                ) : (
                  'Subscribe Now'
                )}
              </button>
              <button
                onClick={() => setShowCopierModal(true)}
                className="w-full py-2.5 rounded-xl bg-[#FFC107]/10 border border-[#FFC107]/30 text-[#FFC107] text-sm font-semibold hover:bg-[#FFC107]/20 transition-colors cursor-pointer whitespace-nowrap mb-3 flex items-center justify-center gap-1.5"
              >
                <i className="ri-file-copy-line" />
                Trade Copier
              </button>
              <div className="space-y-1.5">
                {[
                  { icon: 'ri-refresh-line', text: 'Auto-renew monthly' },
                  { icon: 'ri-shield-check-line', text: 'Cancel anytime' },
                  { icon: 'ri-customer-service-2-line', text: 'Priority support' },
                ].map((f) => (
                  <div key={f.text} className="flex items-center gap-1.5 text-[11px] text-foreground-500">
                    <i className={`${f.icon} text-foreground-600`} />
                    <span>{f.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-background-200/40 w-fit">
          {(['overview', 'backtest', 'reviews'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer capitalize whitespace-nowrap ${
                activeTab === tab ? 'bg-primary-500 text-white' : 'text-foreground-400 hover:text-foreground-200'
              }`}
            >
              {tab === 'overview' ? 'Overview' : tab === 'backtest' ? 'Backtest Results' : 'Reviews'}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Total Return', value: backtestData.totalReturn, color: 'text-accent-400' },
                { label: 'Win Rate', value: backtestData.winRate, color: 'text-primary-400' },
                { label: 'Sharpe Ratio', value: backtestData.sharpeRatio, color: 'text-foreground-100' },
                { label: 'Max Drawdown', value: backtestData.maxDrawdown, color: 'text-foreground-100' },
                { label: 'Total Trades', value: String(backtestData.totalTrades), color: 'text-foreground-100' },
                { label: 'Profit Factor', value: backtestData.profitFactor, color: 'text-foreground-100' },
              ].map((m) => (
                <div key={m.label} className="glass-card p-4 text-center">
                  <p className={`text-lg font-bold ${m.color}`}>{m.value}</p>
                  <p className="text-[11px] text-foreground-500 mt-1">{m.label}</p>
                </div>
              ))}
            </div>

            {/* Equity Curve */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Equity Curve</h3>
              <div className="w-full overflow-x-auto">
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[260px]" preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <linearGradient id="equityGradientDetail" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00E676" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#00E676" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {/* Grid lines */}
                  {[0, 1, 2, 3].map((i) => (
                    <line key={i} x1={padding} y1={padding + (chartH * i) / 3} x2={padding + chartW} y2={padding + (chartH * i) / 3} stroke="#2A2A32" strokeWidth="0.5" />
                  ))}
                  {/* Area fill */}
                  <path d={areaD} fill="url(#equityGradientDetail)" />
                  {/* Line */}
                  <path d={pathD} fill="none" stroke="#00E676" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  {/* Dots */}
                  {points.map((p, i) => (
                    <circle
                      key={i}
                      cx={padding + (i / (points.length - 1)) * chartW}
                      cy={padding + chartH - ((p.value - minVal) / range) * chartH}
                      r="3"
                      fill="#0A0A0B"
                      stroke="#00E676"
                      strokeWidth="2"
                    />
                  ))}
                  {/* Labels */}
                  {points.map((p, i) => (
                    <text key={i} x={padding + (i / (points.length - 1)) * chartW} y={height - 4} textAnchor="middle" fill="#6B7280" fontSize="9">{p.month}</text>
                  ))}
                </svg>
              </div>
            </div>

            {/* Monthly Returns */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Monthly Returns</h3>
              <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
                {backtestData.monthlyReturns?.map((m) => (
                  <div key={m.month} className="bg-background-200/40 rounded-xl p-3 text-center">
                    <p className="text-[10px] text-foreground-500 mb-1">{m.month}</p>
                    <p className={`text-sm font-bold ${m.return >= 0 ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>
                      {m.return >= 0 ? '+' : ''}{m.return}%
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'backtest' && (
          <div className="space-y-5">
            {/* Trade Log Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total Trades', value: backtestData.trades.length, sub: 'Simulated' },
                { label: 'Winning', value: `${backtestData.trades.filter((t) => t.positive).length}`, sub: `${backtestData.winRate} win rate` },
                { label: 'Losing', value: `${backtestData.trades.filter((t) => !t.positive).length}`, sub: `${((backtestData.trades.filter((t) => !t.positive).length / backtestData.trades.length) * 100).toFixed(1)}% lose rate` },
                { label: 'Avg P&L', value: '+$712.40', sub: 'Per winning trade' },
              ].map((s) => (
                <div key={s.label} className="glass-card p-4">
                  <p className="text-lg font-bold text-foreground-100">{s.value}</p>
                  <p className="text-[11px] text-foreground-500">{s.label}</p>
                  <p className="text-[10px] text-foreground-600 mt-0.5">{s.sub}</p>
                </div>
              ))}
            </div>

            {/* Trade Log Table */}
            <div className="glass-card p-5 overflow-x-auto">
              <h3 className="text-sm font-semibold text-foreground-200 mb-4">Trade Log</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-foreground-500 border-b border-background-300/50">
                    <th className="pb-3 pr-4 font-medium">#</th>
                    <th className="pb-3 pr-4 font-medium">Date</th>
                    <th className="pb-3 pr-4 font-medium">Side</th>
                    <th className="pb-3 pr-4 font-medium">Entry</th>
                    <th className="pb-3 pr-4 font-medium">Exit</th>
                    <th className="pb-3 pr-4 font-medium">P&amp;L</th>
                    <th className="pb-3 pr-4 font-medium">P&amp;L %</th>
                    <th className="pb-3 pr-4 font-medium">Duration</th>
                    <th className="pb-3 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {backtestData.trades.map((t) => (
                    <tr key={t.no} className="border-b border-background-300/30 hover:bg-background-200/20 transition-colors">
                      <td className="py-2.5 pr-4 text-foreground-500">{t.no}</td>
                      <td className="py-2.5 pr-4 text-foreground-300">{t.date}</td>
                      <td className="py-2.5 pr-4">
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${t.side === 'BUY' ? 'bg-[#00E676]/15 text-[#00E676]' : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'}`}>
                          {t.side}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-foreground-300 font-mono">{t.entry}</td>
                      <td className="py-2.5 pr-4 text-foreground-300 font-mono">{t.exit}</td>
                      <td className={`py-2.5 pr-4 font-semibold ${t.positive ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>{t.pnl}</td>
                      <td className={`py-2.5 pr-4 ${t.positive ? 'text-[#00E676]' : 'text-[#FF4D6D]'}`}>{t.pnlPct}</td>
                      <td className="py-2.5 pr-4 text-foreground-500">{t.duration}</td>
                      <td className="py-2.5 text-foreground-500">{t.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-5">
            {/* Rating Summary */}
            <div className="glass-card p-5">
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className="text-4xl font-bold text-foreground-50">{avgRating > 0 ? avgRating.toFixed(1) : '—'}</p>
                  <div className="flex items-center justify-center gap-0.5 mt-1">
                    <StarRating rating={avgRating} />
                  </div>
                  <p className="text-xs text-foreground-500 mt-1">{itemReviews.length} reviews</p>
                </div>
                <div className="flex-1 space-y-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = itemReviews.filter((r) => r.rating === star).length;
                    const pct = itemReviews.length > 0 ? (count / itemReviews.length) * 100 : 0;
                    return (
                      <div key={star} className="flex items-center gap-2">
                        <span className="text-xs text-foreground-500 w-4">{star}</span>
                        <i className="ri-star-fill text-[#FFC107] text-xs" />
                        <div className="flex-1 h-2 rounded-full bg-background-200/60 overflow-hidden">
                          <div className="h-full rounded-full bg-[#FFC107]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-foreground-500 w-6">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Reviews List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground-200">User Reviews</h3>
                <button
                  onClick={() => setReviewModal(true)}
                  className="px-4 py-2 rounded-xl bg-primary-500/10 text-primary-400 text-xs font-semibold hover:bg-primary-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-edit-line mr-1" />
                  Write a Review
                </button>
              </div>
              {displayedReviews.length === 0 ? (
                <div className="glass-card p-8 text-center">
                  <div className="w-12 h-12 rounded-xl bg-background-200/40 flex items-center justify-center mx-auto mb-3">
                    <i className="ri-chat-3-line text-xl text-foreground-500" />
                  </div>
                  <p className="text-sm font-semibold text-foreground-300">No reviews yet</p>
                  <p className="text-xs text-foreground-500 mt-1">Be the first to review this strategy</p>
                </div>
              ) : (
                displayedReviews.map((r) => (
                  <div key={r.id} className="glass-card p-4 bg-background-200/20">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary-500/20 flex items-center justify-center">
                          <span className="text-xs font-bold text-primary-400">{r.user.charAt(0)}</span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground-200">{r.user}</p>
                          <p className="text-[11px] text-foreground-500">{r.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <i key={s} className={`text-xs ${r.rating >= s ? 'ri-star-fill text-[#FFC107]' : 'ri-star-fill text-foreground-700/40'}`} />
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-foreground-400 leading-relaxed">{r.comment}</p>
                  </div>
                ))
              )}
              {itemReviews.length > 3 && !showAllReviews && (
                <button
                  onClick={() => setShowAllReviews(true)}
                  className="w-full py-2 rounded-xl bg-background-200/40 text-foreground-400 text-xs hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Show all {itemReviews.length} reviews
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Review Modal */}
      <ReviewModal
        isOpen={reviewModal}
        strategyName={item.name}
        onClose={() => setReviewModal(false)}
        onSubmit={handleReviewSubmit}
      />

      {/* Trade Copier Modal */}
      {showCopierModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in">
          <div className="glass-card w-full max-w-md mx-4 p-6 animate-scale-in">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-base font-bold text-foreground-50 flex items-center gap-2">
                  <i className="ri-file-copy-line text-[#FFC107]" />
                  Trade Copier
                </h3>
                <p className="text-xs text-foreground-500 mt-0.5">Copy &quot;{item.name}&quot; strategy to your workspace</p>
              </div>
              <button
                onClick={() => {
                  if (!copierLoading) {
                    setShowCopierModal(false);
                    setCopierMode(null);
                  }
                }}
                className="w-8 h-8 rounded-xl bg-background-200/60 flex items-center justify-center hover:bg-background-300/60 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-foreground-400" />
              </button>
            </div>

            {copierLoading ? (
              <div className="py-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#FFC107]/10 flex items-center justify-center mx-auto mb-4">
                  <div className="w-6 h-6 border-2 border-[#FFC107] border-t-transparent rounded-full animate-spin" />
                </div>
                <p className="text-sm font-semibold text-foreground-200">
                  {copierMode === 'paper' ? 'Setting up Paper Trading...' : 'Creating Live Bot...'}
                </p>
                <p className="text-xs text-foreground-500 mt-1">
                  {copierMode === 'paper'
                    ? 'Starting simulation with virtual funds...'
                    : 'Redirecting to Bot Manager...'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Copy to Paper Trade */}
                <button
                  onClick={() => handleTradeCopy('paper')}
                  className="w-full text-left p-4 rounded-xl bg-background-200/40 border border-background-300/50 hover:border-[#FFC107]/40 hover:bg-[#FFC107]/5 transition-all cursor-pointer group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FFC107]/15 flex items-center justify-center flex-shrink-0 group-hover:bg-[#FFC107]/25 transition-colors">
                      <i className="ri-test-tube-line text-[#FFC107] text-lg" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground-100">Copy to Paper Trading</p>
                      <p className="text-xs text-foreground-500 mt-0.5 leading-relaxed">
                        Simulate this strategy with $10,000 virtual balance. Test risk-free before going live — trades execute in real-time with live prices.
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-shield-check-line text-[#FFC107]" />
                          Zero Risk
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-funds-line text-[#FFC107]" />
                          Virtual $10K
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-speed-line text-[#FFC107]" />
                          Live Prices
                        </span>
                      </div>
                    </div>
                    <i className="ri-arrow-right-s-line text-foreground-600 group-hover:text-[#FFC107] transition-colors flex-shrink-0 mt-3" />
                  </div>
                </button>

                {/* Copy to Live Bot */}
                <button
                  onClick={() => handleTradeCopy('live')}
                  className="w-full text-left p-4 rounded-xl bg-background-200/40 border border-background-300/50 hover:border-[#00E676]/40 hover:bg-[#00E676]/5 transition-all cursor-pointer group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#00E676]/15 flex items-center justify-center flex-shrink-0 group-hover:bg-[#00E676]/25 transition-colors">
                      <i className="ri-rocket-2-line text-[#00E676] text-lg" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground-100">Copy to Live Bot</p>
                      <p className="text-xs text-foreground-500 mt-0.5 leading-relaxed">
                        Deploy this strategy directly as a live trading bot. Configure exchange, pair, and capital allocation in Bot Manager.
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-exchange-line text-[#00E676]" />
                          Real Exchange
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-bank-line text-[#00E676]" />
                          Real Capital
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-foreground-500">
                          <i className="ri-settings-3-line text-[#00E676]" />
                          Configurable
                        </span>
                      </div>
                    </div>
                    <i className="ri-arrow-right-s-line text-foreground-600 group-hover:text-[#00E676] transition-colors flex-shrink-0 mt-3" />
                  </div>
                </button>
              </div>
            )}

            {!copierLoading && (
              <button
                onClick={() => setShowCopierModal(false)}
                className="w-full mt-3 py-2.5 rounded-xl bg-background-200/60 text-foreground-400 text-sm hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}