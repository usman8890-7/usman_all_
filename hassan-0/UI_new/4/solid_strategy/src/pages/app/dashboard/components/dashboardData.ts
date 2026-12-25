export const headerData = {
  userName: 'Alex DeFi',
  plan: 'Pro Trader',
  avatarInitials: 'AD',
  portfolioValue: '$847,293.44',
};

export const metricData = [
  { id: 'portfolio', label: 'Portfolio Value', value: '$847,293.44', subValue: '+12.4% MTD', trend: 'up' as const, icon: 'ri-wallet-3-line' },
  { id: 'today', label: "Today's P&L", value: '+$3,847.21', subValue: '+0.45%', trend: 'up' as const, icon: 'ri-funds-line' },
  { id: 'monthly', label: 'Monthly Profit', value: '+$42,189.61', subValue: '+5.24%', trend: 'up' as const, icon: 'ri-bar-chart-grouped-line' },
  { id: 'positions', label: 'Open Positions', value: '14', subValue: '3 new today', trend: 'up' as const, icon: 'ri-folder-open-line' },
  { id: 'bots', label: 'Running Bots', value: '8', subValue: 'All operational', trend: 'up' as const, icon: 'ri-robot-2-line' },
  { id: 'risk', label: 'Risk Score', value: '32/100', subValue: 'Low exposure', trend: 'neutral' as const, icon: 'ri-shield-check-line' },
  { id: 'sentiment', label: 'Market Mood', value: 'Bullish', subValue: 'Index: 72', trend: 'up' as const, icon: 'ri-emotion-happy-line' },
];

export const tickerData = [
  { symbol: 'BTC/USDT', price: 67842.00, change: 2.41, volume: '1.2B' },
  { symbol: 'ETH/USDT', price: 3847.50, change: 1.82, volume: '892M' },
  { symbol: 'SOL/USDT', price: 143.62, change: 4.12, volume: '445M' },
  { symbol: 'BNB/USDT', price: 618.40, change: -0.74, volume: '312M' },
  { symbol: 'XRP/USDT', price: 2.84, change: 3.12, volume: '678M' },
  { symbol: 'DOGE/USDT', price: 0.382, change: -1.44, volume: '234M' },
  { symbol: 'ADA/USDT', price: 1.08, change: 2.78, volume: '156M' },
  { symbol: 'AVAX/USDT', price: 38.42, change: -2.11, volume: '98M' },
  { symbol: 'LINK/USDT', price: 18.94, change: 5.21, volume: '142M' },
  { symbol: 'DOT/USDT', price: 8.72, change: 1.23, volume: '87M' },
];

export const chartPeriods = ['1W', '1M', '3M', '6M', '1Y', 'All'] as const;
export type ChartPeriod = (typeof chartPeriods)[number];

export const portfolioChartData: Record<ChartPeriod, { label: string; value: number }[]> = {
  '1W': [
    { label: 'Mon', value: 835200 }, { label: 'Tue', value: 838400 }, { label: 'Wed', value: 832800 },
    { label: 'Thu', value: 841200 }, { label: 'Fri', value: 839500 }, { label: 'Sat', value: 844100 },
    { label: 'Sun', value: 847293 },
  ],
  '1M': [
    { label: 'Jul 1', value: 804200 }, { label: 'Jul 4', value: 809400 }, { label: 'Jul 7', value: 814800 },
    { label: 'Jul 10', value: 821200 }, { label: 'Jul 13', value: 818500 }, { label: 'Jul 16', value: 827400 },
    { label: 'Jul 19', value: 833800 }, { label: 'Jul 22', value: 829600 }, { label: 'Jul 25', value: 839200 },
    { label: 'Jul 28', value: 847293 },
  ],
  '3M': [
    { label: 'May 1', value: 754200 }, { label: 'May 15', value: 768400 }, { label: 'Jun 1', value: 784200 },
    { label: 'Jun 15', value: 798400 }, { label: 'Jul 1', value: 818200 }, { label: 'Jul 15', value: 832800 },
    { label: 'Jul 29', value: 847293 },
  ],
  '6M': [
    { label: 'Feb', value: 698400 }, { label: 'Mar', value: 718200 }, { label: 'Apr', value: 738400 },
    { label: 'May', value: 758200 }, { label: 'Jun', value: 784200 }, { label: 'Jul', value: 847293 },
  ],
  '1Y': [
    { label: 'Aug', value: 624200 }, { label: 'Oct', value: 652800 }, { label: 'Dec', value: 678400 },
    { label: 'Feb', value: 698400 }, { label: 'Apr', value: 738400 }, { label: 'Jun', value: 784200 },
    { label: 'Jul', value: 847293 },
  ],
  'All': [
    { label: '2023', value: 524200 }, { label: '2024', value: 678400 },
    { label: 'Q1 25', value: 738200 }, { label: 'Q2 25', value: 784200 }, { label: 'Q3 25', value: 847293 },
  ],
};

export const assetAllocationData = [
  { name: 'Bitcoin', symbol: 'BTC', value: 42.3, color: 'oklch(var(--accent-500))', amount: '$358,445' },
  { name: 'Ethereum', symbol: 'ETH', value: 28.1, color: 'oklch(var(--primary-500))', amount: '$238,089' },
  { name: 'Solana', symbol: 'SOL', value: 12.4, color: 'oklch(var(--secondary-500))', amount: '$105,064' },
  { name: 'Stablecoins', symbol: 'USDT', value: 10.8, color: 'oklch(var(--foreground-400))', amount: '$91,508' },
  { name: 'Altcoins', symbol: 'ALTS', value: 6.4, color: 'oklch(var(--danger-400))', amount: '$54,187' },
];

export const strategyData = [
  { id: 1, name: 'BTC Scalper Pro', strategy: 'RSI + MACD Scalping', pair: 'BTC/USDT', status: 'active' as const, profit: 2847.32, profitPct: 8.4, winRate: 96.2, risk: 'Low' as const, runtime: '14d 6h' },
  { id: 2, name: 'ETH Momentum', strategy: 'Momentum Breakout', pair: 'ETH/USDT', status: 'active' as const, profit: 1293.18, profitPct: 5.1, winRate: 91.8, risk: 'Medium' as const, runtime: '8d 12h' },
  { id: 3, name: 'SOL Grid Master', strategy: 'Grid Trading', pair: 'SOL/USDT', status: 'active' as const, profit: 892.45, profitPct: 2.15, winRate: 82.0, risk: 'Low' as const, runtime: '21d 3h' },
  { id: 4, name: 'BNB Arbitrage X', strategy: 'Cross-Exchange Arb', pair: 'BNB/USDT', status: 'active' as const, profit: 3124.67, profitPct: 4.91, winRate: 92.0, risk: 'Low' as const, runtime: '5d 9h' },
  { id: 5, name: 'AVAX Trend Rider', strategy: 'Trend Following', pair: 'AVAX/USDT', status: 'paused' as const, profit: -234.12, profitPct: -0.83, winRate: 58.0, risk: 'High' as const, runtime: '3d 4h' },
  { id: 6, name: 'MATIC DCA Bot', strategy: 'DCA Accumulation', pair: 'MATIC/USDT', status: 'active' as const, profit: 567.89, profitPct: 1.23, winRate: 85.0, risk: 'Low' as const, runtime: '30d 1h' },
  { id: 7, name: 'LINK Swing Pro', strategy: 'Swing Trading', pair: 'LINK/USDT', status: 'active' as const, profit: 1876.54, profitPct: 3.12, winRate: 68.0, risk: 'Medium' as const, runtime: '12d 18h' },
  { id: 8, name: 'ARB Mean Rev', strategy: 'Mean Reversion', pair: 'ARB/USDT', status: 'stopped' as const, profit: -456.78, profitPct: -1.45, winRate: 52.0, risk: 'High' as const, runtime: '1d 2h' },
];

export const recentTradesData = [
  { id: 1, pair: 'BTC/USDT', type: 'buy' as const, side: 'BUY', amount: '0.42 BTC', price: '$67,234.50', value: '$28,238.49', pnl: '+$1,234.56', pnlPct: '+4.57%', bot: 'BTC Scalper Pro', time: '2m ago' },
  { id: 2, pair: 'ETH/USDT', type: 'sell' as const, side: 'SELL', amount: '5.8 ETH', price: '$3,456.78', value: '$20,049.32', pnl: '+$892.34', pnlPct: '+4.66%', bot: 'ETH Momentum', time: '8m ago' },
  { id: 3, pair: 'SOL/USDT', type: 'buy' as const, side: 'BUY', amount: '120 SOL', price: '$142.30', value: '$17,076.00', pnl: '-$234.50', pnlPct: '-1.35%', bot: 'SOL Grid Master', time: '15m ago' },
  { id: 4, pair: 'BNB/USDT', type: 'sell' as const, side: 'SELL', amount: '12 BNB', price: '$598.20', value: '$7,178.40', pnl: '+$456.78', pnlPct: '+6.79%', bot: 'BNB Arbitrage X', time: '22m ago' },
  { id: 5, pair: 'LINK/USDT', type: 'buy' as const, side: 'BUY', amount: '850 LINK', price: '$18.45', value: '$15,682.50', pnl: '+$345.67', pnlPct: '+2.25%', bot: 'LINK Swing Pro', time: '35m ago' },
  { id: 6, pair: 'AVAX/USDT', type: 'sell' as const, side: 'SELL', amount: '180 AVAX', price: '$38.92', value: '$7,005.60', pnl: '-$567.89', pnlPct: '-7.49%', bot: 'AVAX Trend Rider', time: '42m ago' },
  { id: 7, pair: 'MATIC/USDT', type: 'buy' as const, side: 'BUY', amount: '12,500 MATIC', price: '$0.84', value: '$10,500.00', pnl: '+$123.45', pnlPct: '+1.19%', bot: 'MATIC DCA Bot', time: '50m ago' },
  { id: 8, pair: 'BTC/USDT', type: 'sell' as const, side: 'SELL', amount: '0.18 BTC', price: '$67,109.85', value: '$12,079.77', pnl: '+$678.90', pnlPct: '+5.95%', bot: 'BTC Scalper Pro', time: '1h ago' },
];

export const openOrdersData = [
  { id: 1, pair: 'BTC/USDT', type: 'LIMIT', side: 'BUY', amount: '0.25 BTC', price: '$66,500', total: '$16,625', filled: '0%', status: 'active' as const, created: '1h ago' },
  { id: 2, pair: 'ETH/USDT', type: 'LIMIT', side: 'SELL', amount: '3.5 ETH', price: '$3,520', total: '$12,320', filled: '45%', status: 'partial' as const, created: '3h ago' },
  { id: 3, pair: 'SOL/USDT', type: 'STOP', side: 'SELL', amount: '80 SOL', price: '$138', total: '$11,040', filled: '0%', status: 'active' as const, created: '5h ago' },
  { id: 4, pair: 'BNB/USDT', type: 'OCO', side: 'SELL', amount: '8 BNB', price: '$610', total: '$4,880', filled: '0%', status: 'active' as const, created: '2h ago' },
  { id: 5, pair: 'LINK/USDT', type: 'LIMIT', side: 'BUY', amount: '500 LINK', price: '$17.80', total: '$8,900', filled: '80%', status: 'partial' as const, created: '6h ago' },
];

export const activityData = [
  { id: 1, title: 'BTC Scalper Pro closed a winning trade on BTC/USDT', detail: '+$1,234.56 profit', time: '2m ago', icon: 'ri-checkbox-circle-line', iconBg: 'bg-accent-500/15', iconColor: 'text-accent-400' },
  { id: 2, title: 'ETH Momentum started a new trading session', detail: 'Strategy: Momentum Breakout', time: '5m ago', icon: 'ri-flashlight-line', iconBg: 'bg-primary-500/15', iconColor: 'text-primary-400' },
  { id: 3, title: 'Risk alert: AVAX Trend Rider drawdown exceeds 5%', detail: 'Bot auto-paused for safety', time: '12m ago', icon: 'ri-alert-line', iconBg: 'bg-danger-500/15', iconColor: 'text-danger-400' },
  { id: 4, title: 'Deposit confirmed: 2.5 ETH', detail: '$8,750.00 credited to wallet', time: '28m ago', icon: 'ri-arrow-down-circle-line', iconBg: 'bg-accent-500/15', iconColor: 'text-accent-400' },
  { id: 5, title: 'New bot deployed: ARB Mean Reversion', detail: 'Exchange: Binance | Pair: ARB/USDT', time: '45m ago', icon: 'ri-robot-2-line', iconBg: 'bg-primary-500/15', iconColor: 'text-primary-400' },
  { id: 6, title: 'AI Signal: Strong buy on BTC/USDT', detail: 'Confidence: 87% | RSI oversold', time: '1h ago', icon: 'ri-brain-line', iconBg: 'bg-secondary-500/15', iconColor: 'text-secondary-400' },
  { id: 7, title: 'Withdrawal processed: 1,200 USDT', detail: 'To: 0x7F3a...98C2 | Completed', time: '2h ago', icon: 'ri-arrow-up-circle-line', iconBg: 'bg-foreground-600/15', iconColor: 'text-foreground-400' },
  { id: 8, title: 'SOL Grid Master executed grid order #2841', detail: 'Buy 12 SOL at $141.80', time: '2h ago', icon: 'ri-grid-line', iconBg: 'bg-accent-500/15', iconColor: 'text-accent-400' },
];

export const aiPredictionsData = [
  { id: 1, pair: 'BTC/USDT', signal: 'Strong Buy' as const, confidence: 87, icon: 'ri-arrow-up-double-line' },
  { id: 2, pair: 'ETH/USDT', signal: 'Buy' as const, confidence: 73, icon: 'ri-arrow-up-line' },
  { id: 3, pair: 'SOL/USDT', signal: 'Buy' as const, confidence: 68, icon: 'ri-arrow-up-line' },
  { id: 4, pair: 'AVAX/USDT', signal: 'Sell' as const, confidence: 62, icon: 'ri-arrow-down-line' },
];

export const topMoversData = [
  { pair: 'BTC/USDT', price: '$67,234.50', change: '+2.34%', isUp: true },
  { pair: 'ETH/USDT', price: '$3,456.78', change: '+1.87%', isUp: true },
  { pair: 'SOL/USDT', price: '$142.30', change: '+4.52%', isUp: true },
  { pair: 'AVAX/USDT', price: '$38.92', change: '-3.21%', isUp: false },
  { pair: 'LINK/USDT', price: '$18.45', change: '+6.78%', isUp: true },
  { pair: 'ARB/USDT', price: '$1.23', change: '-5.43%', isUp: false },
  { pair: 'MATIC/USDT', price: '$0.84', change: '+1.12%', isUp: true },
  { pair: 'BNB/USDT', price: '$598.20', change: '+0.89%', isUp: true },
];

export const performanceMetrics = [
  { label: 'Sharpe Ratio', value: '2.84', target: 3.0, color: 'accent' as const, description: 'Risk-adjusted return vs risk-free rate', suffix: '' },
  { label: 'Max Drawdown', value: '-8.2%', target: 15, color: 'primary' as const, description: 'Largest peak-to-trough decline', suffix: '' },
  { label: 'Profit Factor', value: '3.12', target: 2.5, color: 'secondary' as const, description: 'Gross profit / Gross loss ratio', suffix: '' },
  { label: 'Risk Score', value: '42', target: 100, color: 'danger' as const, description: 'Composite risk rating — lower = safer', suffix: '/100' },
  { label: 'Calmar Ratio', value: '4.18', target: 3.5, color: 'accent' as const, description: 'Annual return / Max drawdown', suffix: '' },
  { label: 'Sortino Ratio', value: '3.47', target: 2.5, color: 'primary' as const, description: 'Downside risk-adjusted return', suffix: '' },
];