import { openOrdersData } from './dashboardData';

const statusStyles: Record<string, { text: string; bg: string }> = {
  active: { text: 'text-accent-400', bg: 'bg-accent-500/12' },
  partial: { text: 'text-secondary-400', bg: 'bg-secondary-500/12' },
};

export default function OpenOrders() {
  return (
    <div className="bg-background-100 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-foreground-200">Open Orders</h3>
          <span className="text-[10px] text-foreground-500">{openOrdersData.length} pending orders across exchanges</span>
        </div>
        <button className="text-[11px] font-medium text-primary-400 hover:text-primary-300 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1">
          All Orders <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px]">
          <thead>
            <tr>
              <th className="text-left py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Pair</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Type</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Side</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Amount</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Price</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Total</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Filled</th>
              <th className="text-center py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Status</th>
              <th className="text-right py-2.5 px-3 text-[10px] font-semibold text-foreground-500 uppercase tracking-wider">Created</th>
            </tr>
          </thead>
          <tbody>
            {openOrdersData.map((order) => {
              const status = statusStyles[order.status];
              const isBuy = order.side === 'BUY';
              return (
                <tr key={order.id} className="hover:bg-background-200/40 transition-colors duration-150 cursor-default">
                  <td className="py-2.5 px-3"><span className="text-xs font-semibold text-foreground-200">{order.pair}</span></td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="text-[10px] font-medium text-foreground-400 bg-background-200/40 px-2.5 py-0.5 rounded-md">{order.type}</span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-md ${isBuy ? 'bg-accent-500/14 text-accent-400' : 'bg-danger-500/14 text-danger-400'}`}>
                      {order.side}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-300 tabular-nums">{order.amount}</span></td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-400 tabular-nums">{order.price}</span></td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs font-medium text-foreground-200 tabular-nums">{order.total}</span></td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-background-200/50 overflow-hidden">
                        <div className={`h-full rounded-full ${isBuy ? 'bg-accent-500' : 'bg-danger-500'}`} style={{ width: order.filled }} />
                      </div>
                      <span className="text-[10px] text-foreground-400 tabular-nums w-7 text-right">{order.filled}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${status.bg} ${status.text}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right"><span className="text-xs text-foreground-500 tabular-nums">{order.created}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}