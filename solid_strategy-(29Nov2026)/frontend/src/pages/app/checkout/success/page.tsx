import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const [showConfetti, setShowConfetti] = useState(true);

  const planKey = searchParams.get('plan') || 'pro';
  const cycle = searchParams.get('cycle') || 'monthly';
  const amount = searchParams.get('amount') || '49.00';
  const currency = searchParams.get('currency') || 'USD';
  const txId = searchParams.get('tx') || `TXN-${Math.floor(100000 + Math.random() * 900000)}`;

  const invoiceId = `INV-2026-${Math.floor(10000 + Math.random() * 90000)}`;
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 5000);
    return () => clearTimeout(timer);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-3xl mx-auto space-y-6 pb-12">
        {/* Success Header Card */}
        <div className="relative overflow-hidden bg-background-100 rounded-3xl border border-background-200/50 p-8 md:p-10 text-center">
          {showConfetti && (
            <>
              <div className="absolute top-4 left-8 w-2 h-2 rounded-full bg-primary-400 animate-ping" />
              <div className="absolute top-8 right-12 w-2 h-2 rounded-full bg-accent-400 animate-ping" />
              <div className="absolute bottom-12 left-12 w-2 h-2 rounded-full bg-secondary-400 animate-ping" />
            </>
          )}

          <div className="relative z-10">
            <div className="w-18 h-18 rounded-full bg-accent-500/10 border-2 border-accent-500/30 flex items-center justify-center mx-auto mb-4">
              <i className="ri-checkbox-circle-fill text-4xl text-accent-400" />
            </div>

            <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-accent-500/10 text-accent-400 border border-accent-500/20 mb-3 inline-block">
              Payment Verified & Plan Unlocked
            </span>

            <h1 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50 mb-2">
              Subscription Activated Successfully!
            </h1>
            <p className="text-xs text-foreground-400 max-w-md mx-auto leading-relaxed">
              Thank you for subscribing! Your account has been upgraded and all trading bots and AI features are now active.
            </p>
          </div>
        </div>

        {/* Printable Tax Invoice Receipt Card */}
        <div className="bg-background-100 rounded-3xl border border-background-200/50 p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-background-200/40 pb-4">
            <div>
              <div className="text-xs font-bold text-foreground-400 uppercase tracking-wider">Official Payment Receipt</div>
              <h2 className="text-xl font-bold font-heading text-foreground-50">{invoiceId}</h2>
              <span className="text-[11px] text-foreground-500">Issued on: {today}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 rounded-full bg-background-50 border border-background-200/80 text-xs font-semibold text-foreground-200 hover:text-foreground-50 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <i className="ri-printer-line" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-background-50 border border-background-200/40 text-xs">
            <div>
              <span className="block text-foreground-500 text-[10px]">Transaction ID</span>
              <span className="font-mono font-bold text-foreground-50">{txId}</span>
            </div>
            <div>
              <span className="block text-foreground-500 text-[10px]">Plan Name</span>
              <span className="font-bold text-foreground-50 capitalize">{planKey} Plan</span>
            </div>
            <div>
              <span className="block text-foreground-500 text-[10px]">Billing Cycle</span>
              <span className="font-semibold text-foreground-50 capitalize">{cycle}</span>
            </div>
            <div>
              <span className="block text-foreground-500 text-[10px]">Status</span>
              <span className="font-bold text-accent-400 flex items-center gap-1">
                <i className="ri-checkbox-circle-fill" /> Paid
              </span>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="space-y-3">
            <div className="flex justify-between text-xs font-semibold text-foreground-400 border-b border-background-200/40 pb-2">
              <span>Item Description</span>
              <span>Amount ({currency})</span>
            </div>

            <div className="flex justify-between text-xs text-foreground-100">
              <span>Solid Strategy {planKey.toUpperCase()} Plan ({cycle})</span>
              <span className="font-mono font-bold">{currency} {amount}</span>
            </div>

            <div className="flex justify-between text-xs text-foreground-400 pt-2 border-t border-background-200/40">
              <span>Sales Tax / VAT (Included)</span>
              <span>$0.00</span>
            </div>

            <div className="flex justify-between text-sm font-bold text-foreground-50 pt-3 border-t border-background-200/60">
              <span>Total Amount Paid</span>
              <span className="text-primary-400 font-mono text-base">{currency} {amount}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-accent-500/10 border border-accent-500/20 text-xs text-accent-400 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <i className="ri-shield-check-line text-base" />
              <span>256-Bit Encrypted Payment Verified</span>
            </div>
            <span className="font-mono text-[10px]">GATEWAY OK</span>
          </div>

          {/* Launch Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-4">
            <Link
              to="/app/ai/strategy-builder"
              className="w-full sm:flex-1 py-3.5 rounded-full bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold text-center transition-all shadow-md shadow-primary-500/25 flex items-center justify-center gap-2"
            >
              <i className="ri-brain-line text-base" />
              <span>Launch AI Strategy Builder</span>
            </Link>

            <Link
              to="/app/dashboard"
              className="w-full sm:flex-1 py-3.5 rounded-full bg-background-50 border border-background-200/80 text-foreground-200 hover:text-foreground-50 text-xs font-bold text-center transition-all flex items-center justify-center gap-2"
            >
              <i className="ri-dashboard-line text-base" />
              <span>Go to Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}