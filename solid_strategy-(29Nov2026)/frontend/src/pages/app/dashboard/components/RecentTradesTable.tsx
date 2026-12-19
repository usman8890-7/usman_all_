import { useNavigate } from 'react-router-dom';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import CryptoIcon from '@/components/common/CryptoIcon';

interface TradeDisplayItem {
  id: string;
  pair: string;
  baseAsset: string;
  side: 'BUY' | 'SELL';
  priceFormatted: string;
  qtyFormatted: string;
  totalFormatted: string;
  timeFormatted: string;
  source: string;
}

function formatTradeDateTime(rawTime: any, rawFormatted?: string): string {
  if (!rawTime && !rawFormatted) return '';
  const ts = typeof rawTime === 'number' ? rawTime : Number(rawTime) || (rawTime ? Date.parse(String(rawTime)) : NaN);

  if (isNaN(ts) || ts <= 0) {
    return rawFormatted || String(rawTime || '');
  }

  const date = new Date(ts);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (isToday) {
    return `Today, ${timeStr}`;
  }
  if (isYesterday) {
    return `Yesterday, ${timeStr}`;
  }

  const monthShort = date.toLocaleDateString('en-US', { month: 'short' });
  const day = date.getDate();
  return `${monthShort} ${day}, ${timeStr}`;
}

export default function RecentTradesTable() {
  const navigate = useNavigate();
  const { mode, tradingType } = useTradingMode();
  const { orders, journal } = useTradingEngine(mode);
  const { getActiveGatewayBalances } = useExchangeConnections();
  const activeBalances = getActiveGatewayBalances();

  // Combine user's real filled orders from Binance Demo REST API and platform database
  const liveExchangeTrades: TradeDisplayItem[] = (activeBalances.recentTrades || []).map((t: any) => {
    const price = Number(t.price) || 0;
    const amount = Number(t.amount) || 0;
    const quoteAmt = Number(t.quoteAmount) || price * amount;
    const base = t.baseAsset || (t.pair ? t.pair.split('/')[0] : 'BTC');
    return {
      id: String(t.id),
      pair: t.pair || `${base}/USDT`,
      baseAsset: base,
      side: (String(t.side || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY') as 'BUY' | 'SELL',
      priceFormatted:
        price < 0.01
          ? `$${price.toFixed(6)}`
          : `$${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
      qtyFormatted: `${amount.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${base}`,
      totalFormatted: `$${quoteAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      timeFormatted: formatTradeDateTime(t.time, t.timeFormatted),
      source: 'Binance Demo Direct',
    };
  });

  const platformFilledTrades: TradeDisplayItem[] = orders
    .filter((o) => o.status === 'filled')
    .map((o) => {
      const base = (o.metadata?.baseAsset as string) || o.symbol.replace('/USDT', '').replace('USDT', '');
      const qty = Number(o.filled_quantity || o.quantity || 0);
      const price = Number(o.avg_fill_price || o.price || 0);
      const total = Number(o.metadata?.quoteAmount) || qty * price;
      return {
        id: `o_${o.id}`,
        pair: o.symbol.includes('/') ? o.symbol : `${o.symbol}/USDT`,
        baseAsset: base,
        side: (String(o.side || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY') as 'BUY' | 'SELL',
        priceFormatted:
          price < 0.01
            ? `$${price.toFixed(6)}`
            : `$${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
        qtyFormatted: `${qty.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${base}`,
        totalFormatted: `$${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        timeFormatted: formatTradeDateTime(o.created_at),
        source: o.strategy_id || 'Spot Execution',
      };
    });

  const journalTrades: TradeDisplayItem[] = journal.map((j) => {
    const base = j.pair ? j.pair.split('/')[0] : 'BTC';
    return {
      id: `j_${j.id}`,
      pair: j.pair,
      baseAsset: base,
      side: j.side === 'SHORT' ? 'SELL' : 'BUY',
      priceFormatted: j.exit || j.entry || '$0.00',
      qtyFormatted: j.pair,
      totalFormatted: j.pnl,
      timeFormatted: formatTradeDateTime(j.date),
      source: j.strategy || 'Direct Execution',
    };
  });

  // Merge and deduplicate by ID
  const seenIds = new Set<string>();
  const allMergedTrades: TradeDisplayItem[] = [];

  for (const t of [...liveExchangeTrades, ...platformFilledTrades, ...journalTrades]) {
    if (!seenIds.has(t.id)) {
      seenIds.add(t.id);
      allMergedTrades.push(t);
    }
  }

  const realTrades = allMergedTrades.slice(0, 6);

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl pt-3.5 px-4 pb-3 sm:pt-4 sm:px-4.5 sm:pb-3 border border-background-200/60 shadow-sm flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-0.5">
          <h3 className="text-base font-bold text-foreground-100 tracking-tight">Recent Trades</h3>
          <span className="text-[10px] font-semibold text-foreground-400 bg-background-200/50 px-2 py-0.5 rounded-md border border-background-300/40 capitalize">
            {mode} Mode
          </span>
        </div>
        <p className="text-[11px] text-foreground-400 mb-2">
          {realTrades.length > 0
            ? `You have ${realTrades.length} recorded trade${realTrades.length > 1 ? 's' : ''} in ${mode} mode.`
            : `No executed trades in ${mode} mode yet.`}
        </p>

        {realTrades.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-xl bg-background-200/20 border border-background-300/20 my-2">
            <i className="ri-exchange-dollar-line text-2xl text-foreground-500 mb-1.5 block" />
            <p className="text-xs font-semibold text-foreground-300">No Recent Account Trades</p>
            <p className="text-[11px] text-foreground-500 mt-0.5">
              Execute a signal or place an order in {mode} mode to track real fills here.
            </p>
            <button
              onClick={() => navigate('/app/trading/orders')}
              className="mt-3 px-3.5 py-1.5 rounded-lg bg-primary-500/15 text-primary-400 hover:bg-primary-500/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              Place Order
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {realTrades.map((trade) => {
              const isBuy = trade.side === 'BUY';

              return (
                <div
                  key={trade.id}
                  className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-background-200/30 hover:bg-background-200/70 border border-background-300/20 hover:border-background-300/50 transition-all duration-200 cursor-default shadow-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CryptoIcon symbol={trade.baseAsset} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold text-foreground-100 tracking-tight">{trade.pair}</p>
                        <span
                          className={`text-[9.5px] font-extrabold px-1.5 py-0.2 rounded-md ${
                            isBuy ? 'bg-accent-500/15 text-accent-400' : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {trade.side}
                        </span>
                      </div>
                      <p className="text-[10px] text-foreground-400 font-medium truncate">
                        {trade.qtyFormatted} @ {trade.priceFormatted}
                      </p>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0 ml-2">
                    <p className="text-xs font-bold tabular-nums text-foreground-100">
                      {trade.totalFormatted}
                    </p>
                    <p className="text-[10px] text-foreground-500 tabular-nums font-medium whitespace-nowrap">{trade.timeFormatted}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-background-200/40 mt-2 flex items-center justify-end">
        <button
          onClick={() => navigate('/app/trading/orders')}
          className="text-[11px] font-semibold text-foreground-400 hover:text-primary-400 transition-colors cursor-pointer flex items-center gap-1"
        >
          View All Orders <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>
    </div>
  );
}
