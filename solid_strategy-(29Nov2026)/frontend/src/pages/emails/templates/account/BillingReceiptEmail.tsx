import EmailWrapper from '@/pages/emails/components/EmailWrapper';

export default function BillingReceiptEmail() {
  const receipt = {
    invoiceId: 'INV-20260731-0042',
    date: 'July 31, 2026',
    amount: '$49.00',
    plan: 'Pro Plan — Monthly',
    subtotal: '$49.00',
    tax: '$0.00',
    total: '$49.00',
    paymentMethod: 'Visa •••• 4242',
    transactionId: 'TXN-8A3F2B1C',
    billingPeriod: 'July 31 — Aug 31, 2026',
  };

  return (
    <EmailWrapper
      title="Payment Receipt"
      subtitle={`Invoice ${receipt.invoiceId}`}
      preview={`Payment Receipt: Solid Strategy ${receipt.plan}`}
    >
      <div className="space-y-6">
        <div
          className="rounded-xl p-5 text-center"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: 'oklch(var(--primary-500) / 0.15)' }}>
            <i className="ri-receipt-line text-xl" style={{ color: 'oklch(var(--primary-400))' }} />
          </div>
          <p className="text-3xl font-black" style={{ color: 'oklch(var(--foreground-50))', fontFamily: 'var(--font-heading)' }}>{receipt.total}</p>
          <p className="text-xs mt-1" style={{ color: 'oklch(var(--foreground-500))' }}>Paid on {receipt.date}</p>
        </div>

        <div
          className="rounded-xl p-4 space-y-2.5"
          style={{ background: 'oklch(var(--background-50))', border: '1px solid oklch(var(--background-200) / 0.4)' }}
        >
          <h3 className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'oklch(var(--foreground-300))' }}>Receipt Details</h3>
          {[
            { label: 'Invoice #', value: receipt.invoiceId },
            { label: 'Date', value: receipt.date },
            { label: 'Plan', value: receipt.plan },
            { label: 'Billing Period', value: receipt.billingPeriod },
            { label: 'Payment Method', value: receipt.paymentMethod },
            { label: 'Transaction ID', value: receipt.transactionId },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid oklch(var(--background-200) / 0.2)' }}>
              <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
              <span className="text-xs font-semibold text-right" style={{ color: 'oklch(var(--foreground-200))' }}>{item.value}</span>
            </div>
          ))}

          <div className="pt-2 space-y-1.5" style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}>
            {[
              { label: 'Subtotal', value: receipt.subtotal },
              { label: 'Tax', value: receipt.tax },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-500))' }}>{item.label}</span>
                <span className="text-xs" style={{ color: 'oklch(var(--foreground-300))' }}>{item.value}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-1.5" style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}>
              <span className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-200))' }}>Total</span>
              <span className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-50))' }}>{receipt.total}</span>
            </div>
          </div>
        </div>

        <div className="text-center space-y-2">
          <a
            href="#"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ background: 'oklch(var(--background-100))', border: '1px solid oklch(var(--background-200) / 0.4)', color: 'oklch(var(--foreground-300))' }}
          >
            <i className="ri-download-line" />
            Download PDF
          </a>
        </div>
      </div>
    </EmailWrapper>
  );
}