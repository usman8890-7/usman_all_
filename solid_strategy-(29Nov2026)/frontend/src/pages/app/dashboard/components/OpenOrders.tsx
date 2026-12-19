import { Link } from 'react-router-dom';
import { useExchangeConnections } from '@/hooks/useExchangeConnections';
import { useTradingMode } from '@/hooks/useTradingMode';
import { useTradingEngine } from '@/hooks/useTradingEngine';

const statusStyles: Record<string, { text: string; bg: string }> = {
  active: { text: 'text-accent-400', bg: 'bg-accent-500/12' },
  partial: { text: 'text-secondary-400', bg: 'bg-secondary-500/12' },
};

export default function OpenOrders() {
  const { mode } = useTradingMode();
  const { orders } = useTradingEngine(mode);
  const { activeGateway, getActiveGatewayBalances } = useExchangeConnections();
  const activeBalances = getActiveGatewayBalances();
  const ex = activeBalances.exchange || 'binance';

  // 1. Live exchange open orders from REST API (Limit, OCO, Stop-Loss, Take-Profit)
  const liveExchangeOrders = (activeBalances.openOrders || []).map((o: any, idx: number) => {
    const origQty = Number(o.origQty || o.amount || 0);
    const execQty = Number(o.executedQty || 0);
    const priceNum = Number(o.price || 0);
    const stopPriceNum = Number(o.stopPrice || 0);
    const effectivePrice = priceNum > 0 ? priceNum : stopPriceNum;
    const totalUsd = Number(o.totalUsd || origQty * effectivePrice || 0);
    const fillPct = origQty > 0 ? Math.min(100, Math.round((execQty / origQty) * 100)) : 0;
    const sym = String(o.symbol || o.pair || 'BTCUSDT');
    const pairFormatted = sym.includes('/') ? sym : sym.endsWith('USDT') ? `${sym.slice(0, -4)}/USDT` : sym;
    const isOco = Boolean(o.isOco || (o.orderListId !== undefined && o.orderListId !== -1));
    const ocoLeg = o.ocoLeg || (isOco ? (String(o.type).includes('STOP') ? 'STOP_LOSS' : 'TAKE_PROFIT') : undefined);

    let displayType = String(o.type || 'LIMIT');
    if (isOco) {
      displayType = ocoLeg === 'STOP_LOSS' ? 'OCO · SL' : 'OCO · TP';
    } else if (displayType === 'STOP_LOSS_LIMIT') {
      displayType = 'STOP LOSS';
    } else if (displayType === 'TAKE_PROFIT_LIMIT') {
      displayType = 'TAKE PROFIT';
    } else if (displayType === 'LIMIT_MAKER') {
      displayType = 'LIMIT MAKER';
    }

    const priceDisplay =
      priceNum > 0 && stopPriceNum > 0 && priceNum !== stopPriceNum
        ? `$${priceNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} (Stop: $${stopPriceNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })})`
        : stopPriceNum > 0 && priceNum === 0
        ? `Stop: $${stopPriceNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`
        : `$${priceNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

    return {
      id: String(o.orderId || o.id || `${ex}-${idx}`),
      pair: pairFormatted,
      type: displayType,
      isOco,
      side: String(o.side || 'BUY').toUpperCase(),
      amount: `${origQty.toLocaleString(undefined, { maximumFractionDigits: 6 })}`,
      price: priceDisplay,
      total: `$${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      filled: `${fillPct}%`,
      status: fillPct > 0 ? 'partial' : 'active',
      created: o.time ? new Date(o.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live',
    };
  });

  // 2. Platform open/pending orders from trading engine
  const platformOpenOrders = orders
    .filter((o) => o.status === 'open' || o.status === 'partially_filled' || o.status === 'pending')
    .map((o) => {
      const origQty = Number(o.quantity || 0);
      const execQty = Number(o.filled_quantity || 0);
      const priceNum = Number(o.price || 0);
      const totalUsd = origQty * priceNum;
      const fillPct = origQty > 0 ? Math.min(100, Math.round((execQty / origQty) * 100)) : 0;
      const sym = o.symbol.includes('/') ? o.symbol : `${o.symbol}/USDT`;

      return {
        id: `po_${o.id}`,
        pair: sym,
        type: o.type || 'LIMIT',
        side: o.side || 'BUY',
        amount: `${origQty.toLocaleString(undefined, { maximumFractionDigits: 6 })}`,
        price: `$${priceNum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
        total: `$${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        filled: `${fillPct}%`,
        status: fillPct > 0 ? 'partial' : 'active',
        created: new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    });

  // Combine and deduplicate
  const seenIds = new Set<string>();
  const combinedOrders = [];
  for (const o of [...liveExchangeOrders, ...platformOpenOrders]) {
    if (!seenIds.has(o.id)) {
      seenIds.add(o.id);
      combinedOrders.push(o);
    }
  }

  const liveOrders = combinedOrders;

  return (
    <div className="bg-background-100/90 backdrop-blur-md rounded-2xl p-5 border border-background-200/60 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-bold text-foreground-100 tracking-tight">Open Orders</h3>
          <span className="text-[11px] font-semibold text-foreground-400 bg-background-200/50 px-2 py-0.5 rounded-md">
            {liveOrders.length} Active Orders
          </span>
        </div>
        <Link
          to="/app/wallet/assets"
          className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors cursor-pointer flex items-center gap-1"
        >
          All Orders <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>

      {liveOrders.length === 0 ? (
        <div className="py-8 px-4 rounded-xl bg-background-200/20 border border-dashed border-background-300/40 text-center">
          <p className="text-xs font-bold text-foreground-300">No Open Spot Orders</p>
          <p className="text-[11px] text-foreground-500 mt-0.5">
            {activeGateway
              ? `Your connected ${activeGateway.exchange.toUpperCase()} account currently has 0 pending spot orders. Orders placed on demo.binance.com (Limit, OCO, Stop-Loss) or via this platform appear here automatically in real time.`
              : 'Connect an exchange gateway to monitor active orders in real time.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-background-200/50 text-[10px] font-bold text-foreground-500 uppercase tracking-wider">
                <th className="text-left py-2.5 px-3">Pair</th>
                <th className="text-center py-2.5 px-3">Type</th>
                <th className="text-center py-2.5 px-3">Side</th>
                <th className="text-right py-2.5 px-3">Amount</th>
                <th className="text-right py-2.5 px-3">Price</th>
                <th className="text-right py-2.5 px-3">Total</th>
                <th className="text-right py-2.5 px-3">Filled</th>
                <th className="text-center py-2.5 px-3">Status</th>
                <th className="text-right py-2.5 px-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background-200/30">
              {liveOrders.map((order) => {
                const status = statusStyles[order.status] || statusStyles.active;
                const isBuy = order.side === 'BUY';
                return (
                  <tr key={order.id} className="hover:bg-background-200/40 transition-colors duration-150 cursor-default">
                    <td className="py-3 px-3"><span className="text-xs font-bold text-foreground-100">{order.pair}</span></td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                          order.isOco
                            ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30 font-bold'
                            : 'text-foreground-400 bg-background-200/60'
                        }`}
                      >
                        {order.type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${isBuy ? 'bg-accent-500/15 text-accent-400' : 'bg-danger-500/15 text-danger-400'}`}>
                        {order.side}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right"><span className="text-xs font-medium text-foreground-200 tabular-nums">{order.amount}</span></td>
                    <td className="py-3 px-3 text-right"><span className="text-xs text-foreground-300 tabular-nums">{order.price}</span></td>
                    <td className="py-3 px-3 text-right"><span className="text-xs font-bold text-foreground-100 tabular-nums">{order.total}</span></td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-background-200/60 overflow-hidden">
                          <div className={`h-full rounded-full ${isBuy ? 'bg-accent-500' : 'bg-danger-500'}`} style={{ width: order.filled }} />
                        </div>
                        <span className="text-[10px] font-bold text-foreground-300 tabular-nums w-7 text-right">{order.filled}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${status.bg} ${status.text}`}>
                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right"><span className="text-xs text-foreground-500 tabular-nums">{order.created}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}