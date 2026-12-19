import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { usePortfolioHistory } from '@/hooks/usePortfolioHistory';

function RadialMeter({ label, value, target, color, description, suffix }: {
  label: string;
  value: string;
  target: number;
  color: string;
  description: string;
  suffix?: string;
}) {
  const size = 74;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  const numericValue = parseFloat(value.replace(/[^0-9.-]/g, '')) || 0;
  const isPercentage = value.includes('%');
  const isRisk = label === 'Risk Score';
  const maxVal = isRisk ? 100 : isPercentage ? Math.max(Math.abs(target * 1.5), 10) : Math.max(target * 1.5, 10);
  const pct = Math.min(Math.abs(numericValue) / (maxVal || 1), 1);

  const strokeColors: Record<string, string> = {
    accent: 'oklch(var(--accent-500))',
    primary: 'oklch(var(--primary-500))',
    secondary: 'oklch(var(--secondary-500))',
    danger: 'oklch(var(--danger-400))',
  };
  const sc = color.startsWith('#') || color.startsWith('rgb') || color.startsWith('oklch')
    ? color
    : strokeColors[color] || strokeColors.accent;

  return (
    <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-background-200/30 hover:bg-background-200/60 transition-all duration-250 group">
      <div className="relative w-[74px] h-[74px] flex-shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="oklch(var(--background-300) / 0.5)" strokeWidth={stroke} />
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none" stroke={sc}
            strokeWidth={stroke}
            strokeDasharray={`${pct * c} ${c}`}
            strokeLinecap="round"
            className="transition-all duration-800 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-bold text-foreground-100 tabular-nums tracking-tight leading-none">{value}{suffix || ''}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-foreground-200 leading-tight">{label}</p>
        <p className="text-[10px] text-foreground-500 mt-0.5 leading-relaxed">{description}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <span className="text-[9px] font-medium text-foreground-500 uppercase tracking-wider">Benchmark</span>
          <span className="text-[9px] font-semibold text-foreground-300">{target}</span>
        </div>
      </div>
    </div>
  );
}

const STABLECOIN_RISK_EXCLUDE = new Set([
  'USDT', 'USDC', 'FDUSD', 'DAI', 'TUSD', 'BUSD', 'USDP', 'USD', 'USDD', 'PYUSD', 'USDE',
]);

export default function PerformanceMeters() {
  const { mode, tradingType, paperConfig } = useTradingMode();
  const { journal, positions } = useTradingEngine(mode);
  const { activeGateway, getActiveGatewayBalances } = useExchangeConnections();
  const { data: historyData, loading: historyLoading, hasAccount } = usePortfolioHistory('1D', mode === 'live');

  const activeBalances = getActiveGatewayBalances();
  const totalLiveUsd = activeBalances.totalUsd || 0;

  const baseEquity =
    mode === 'paper'
      ? tradingType === 'spot'
        ? paperConfig.currentBalance.spot
        : paperConfig.currentBalance.futures
      : totalLiveUsd;

  // 1. Account-specific stats from real trade fills and closed orders
  const stats = historyData?.stats;
  const recentTradesCount = (activeBalances.recentTrades || []).length;
  const totalOrdersCount = stats ? stats.totalFills : recentTradesCount;
  const awaitingLiveStats = mode === 'live' && hasAccount && !stats && historyLoading;

  // Realized Net PnL on the account — strictly locked to exchange FIFO stats in live mode (no flashing fallback)
  const journalRealizedUsd = journal.reduce((s, j) => s + (j.pnlNum || 0), 0);
  const realizedPnlUsd =
    mode === 'live' && stats && typeof stats.realizedPnlUsd === 'number'
      ? stats.realizedPnlUsd
      : journalRealizedUsd;
  const realizedValueDisplay = awaitingLiveStats
    ? '...'
    : `${realizedPnlUsd >= 0 ? '+' : '-'}$${Math.abs(realizedPnlUsd).toFixed(2)}`;
  const realizedDescription = awaitingLiveStats
    ? 'Syncing verified trade history...'
    : stats
      ? stats.closedTrades > 0
        ? `${stats.closedTrades} closed trade${stats.closedTrades === 1 ? '' : 's'} realized net`
        : 'No closed sell orders yet'
      : 'Net closed trade return';

  // Account Win Rate
  const winRateDisplay = awaitingLiveStats
    ? '...'
    : mode === 'live' && stats
      ? stats.closedTrades > 0 && stats.winRate !== null
        ? `${stats.winRate}%`
        : '0.0%'
      : journal.length > 0
        ? `${((journal.filter((j) => j.positive).length / journal.length) * 100).toFixed(1)}%`
        : '0.0%';
  const winRateDescription = awaitingLiveStats
    ? 'Calculating closed win ratio...'
    : stats
      ? stats.closedTrades > 0
        ? `${stats.wins}/${stats.closedTrades} closed orders won`
        : 'No closed sell orders yet'
      : journal.length > 0
        ? `${journal.filter((j) => j.positive).length}/${journal.length} journal trades won`
        : 'No closed orders yet';

  // 24h Spot Holding Return
  const liveHolding24hPnl = (activeBalances.assets || []).reduce((sum, a) => {
    const val = a.rawUsdValue || 0;
    const chg = typeof a.change24h === 'number' ? a.change24h : 0;
    return sum + (val * chg) / 100;
  }, 0);
  const holding24hPct = baseEquity > 0 ? (liveHolding24hPnl / baseEquity) * 100 : 0;

  // Risk Score (Spot non-stablecoin crypto allocation ratio)
  const spotCoinExposure = (activeBalances.assets || [])
    .filter((a) => a.category !== 'stablecoins' && !STABLECOIN_RISK_EXCLUDE.has(String(a.symbol || '').toUpperCase()))
    .reduce((s, a) => s + (a.rawUsdValue || 0), 0);
  const lockedOrPositionUsd = positions
    .filter((p) => p.status === 'open')
    .reduce((s, p) => s + Number(p.entry_price || 0) * Number(p.quantity || 0), 0);
  const activeExposureUsd = mode === 'paper' ? lockedOrPositionUsd : (spotCoinExposure > 0 ? spotCoinExposure : lockedOrPositionUsd);
  const riskScore = baseEquity > 0 ? Math.min(100, Math.round((activeExposureUsd / baseEquity) * 100)) : 0;

  // Drawdown from genuine fill-reversed account equity curve
  const accountDrawdownValue =
    awaitingLiveStats
      ? '...'
      : mode === 'live' && historyData && typeof historyData.maxDrawdownPct === 'number'
        ? `-${Math.max(0, historyData.maxDrawdownPct).toFixed(1)}%`
        : '-0.0%';

  // 6 Distinct Institutional Colors — 100% Tailored to the User's Connected Account
  const liveMetrics = [
    {
      label: 'Realized Net P&L',
      value: realizedValueDisplay,
      target: 0,
      color: '#8B5CF6',
      description: realizedDescription,
    },
    {
      label: '24h Spot Return',
      value: `${holding24hPct >= 0 ? '+' : ''}${holding24hPct.toFixed(2)}%`,
      target: 2.0,
      color: '#0284C7',
      description: `${liveHolding24hPnl >= 0 ? '+' : '-'}$${Math.abs(liveHolding24hPnl).toFixed(2)} live spot price change`,
    },
    {
      label: 'Account Win Rate',
      value: winRateDisplay,
      target: 60,
      color: '#10B981',
      description: winRateDescription,
    },
    {
      label: 'Executed Fills',
      value: String(totalOrdersCount),
      target: 10,
      color: '#F59E0B',
      description: stats && stats.tradedPairs > 0 ? `Across ${stats.tradedPairs} traded spot pairs` : `${totalOrdersCount} executed account orders`,
    },
    {
      label: 'Max Drawdown',
      value: accountDrawdownValue,
      target: 5.0,
      color: '#F43F5E',
      description: 'Account equity defense from peak',
    },
    {
      label: 'Risk Score',
      value: `${riskScore}`,
      target: 50,
      color: '#6366F1',
      description: `${riskScore}% allocated in spot cryptos ($${activeExposureUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })})`,
      suffix: '/100',
    },
  ];

  const accountSubtitle = activeGateway
    ? `Live portfolio analytics computed directly from your connected ${activeGateway.exchange.toUpperCase()} ${activeGateway.mode === 'demo' ? 'Demo' : 'Live'} account${historyData?.accountUid ? ` (UID: ${historyData.accountUid})` : ''}`
    : 'Simulated paper portfolio analytics and account risk';

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-foreground-100 tracking-tight">Account Performance & Risk</h3>
          <p className="text-[11px] text-foreground-400 mt-0.5 font-medium">
            {accountSubtitle}
          </p>
        </div>
        <span className="text-[11px] font-semibold text-foreground-400 bg-background-200/50 px-2.5 py-1 rounded-md capitalize">
          {activeGateway ? `${activeGateway.exchange.toUpperCase()} (${activeGateway.mode === 'demo' ? 'Demo' : 'Live'})` : `${mode} Account`}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {liveMetrics.map((metric) => (
          <RadialMeter
            key={metric.label}
            label={metric.label}
            value={metric.value}
            target={metric.target}
            color={metric.color}
            description={metric.description}
            suffix={metric.suffix}
          />
        ))}
      </div>
    </div>
  );
}
