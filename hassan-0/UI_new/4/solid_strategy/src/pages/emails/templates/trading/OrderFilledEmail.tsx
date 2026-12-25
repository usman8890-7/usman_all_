import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function OrderFilledEmail() {
  const order = {
    pair: 'BTC/USDT',
    type: 'Limit Buy',
    quantity: '0.25 BTC',
    price: '$97,842.30',
    total: '$24,460.58',
    fee: '$24.46',
    exchange: 'Binance',
    orderId: 'ORD-20260731-0051',
    time: 'July 31, 2026 at 20:15 UTC',
    status: 'Filled',
  };

  return (
    <EmailWrapper
      title="Order Filled"
      subtitle={`${order.type} order executed successfully`}
      preview={`Order Filled: ${order.type} ${order.quantity} at ${order.price}`}
    >
      <div className="space-y-6">
        {/* Status Banner */}
        <div
          className="rounded-xl p-4 flex items-center gap-3"
          style={{ background: 'oklch(var(--accent-500) / 0.08)', border: '1px solid oklch(var(--accent-500) / 0.15)' }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'oklch(var(--accent-500) / 0.15)' }}>
            <i className="ri-check-double-line text-lg" style={{ color: 'oklch(var(--accent-400))' }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: 'oklch(var(--accent-400))' }}>Order Successfully Filled</p>
            <p className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{order.exchange} — {order.time}</p>
          </div>
        </div>

        {/* Order Summary */}
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <div className="flex items-center justify-center gap-1.5 mb-2">
            <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{ background: 'oklch(var(--accent-500) / 0.12)', color: 'oklch(var(--accent-400))' }}>
              {order.type}
            </span>
            <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{order.pair}</span>
          </div>
          <p className="text-2xl font-black" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>
            {order.quantity}
          </p>
          <p className="text-sm font-semibold mt-1" style={{ color: 'oklch(var(--foreground-300))' }}>
            @ {order.price} = {order.total}
          </p>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Order Type', value: order.type },
            { label: 'Status', value: order.status, color: 'oklch(var(--accent-400))' },
            { label: 'Quantity', value: order.quantity },
            { label: 'Price', value: order.price },
            { label: 'Total', value: order.total },
            { label: 'Fee', value: order.fee },
            { label: 'Exchange', value: order.exchange },
            { label: 'Order ID', value: order.orderId },
          ].map((item) => (
            <div key={item.label} className="p-2.5 rounded-lg" style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.3)' }}>
              <span className="text-[10px] block mb-0.5" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
              <span className="text-xs font-semibold" style={{ color: item.color || 'oklch(var(--foreground-200))' }}>{item.value}</span>
            </div>
          ))}
        </div>

        <div className="text-center">
          <a
            href="/app/trading/orders"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap cursor-pointer"
            style={{ background: 'oklch(var(--primary-500))' }}
          >
            <i className="ri-list-check" />
            View All Orders
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}