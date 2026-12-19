import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Logo from '@/components/base/Logo';

function FloatingOrbs() {
  return (
    <>
      <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none animate-float-line-1"
        style={{ background: 'oklch(var(--primary-500)/0.04)' }} />
      <div className="absolute bottom-[-15%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[120px] pointer-events-none animate-float-line-2"
        style={{ background: 'oklch(var(--accent-500)/0.03)' }} />
    </>
  );
}

export default function StandaloneSubscribeSuccessPage() {
  const [searchParams] = useSearchParams();
  const [showConfetti, setShowConfetti] = useState(true);

  const planKey = searchParams.get('plan') || 'pro';
  const cycle = searchParams.get('cycle') || '1m';
  const amount = searchParams.get('amount') || '49.00';
  const currency = searchParams.get('currency') || 'USD';
  const txId = searchParams.get('tx') || `TXN-${Math.floor(100000 + Math.random() * 900000)}`;

  const getCycleLabel = (c: string) => {
    switch (c) {
      case '1m': return 'Monthly';
      case '3m': return '3 Months';
      case '6m': return '6 Months';
      case '1y': return '1 Year';
      case '2y': return '2 Years';
      default: return c.charAt(0).toUpperCase() + c.slice(1);
    }
  };

  const invoiceId = `INV-2026-${Math.floor(10000 + Math.random() * 90000)}`;
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-10" style={{ background: 'oklch(var(--background-50))' }}>
      <FloatingOrbs />

      <div className="w-full max-w-[800px] relative z-10 space-y-6">
        <div className="text-center mb-6">
          <Logo size="lg" className="mx-auto mb-4" />
        </div>

        {/* Success Card */}
        <div className="bg-background-100 rounded-3xl border border-background-200/50 p-8 md:p-10 text-center relative overflow-hidden">
          {showConfetti && (
            <div className="absolute inset-0 pointer-events-none opacity-40">
              <div className="absolute top-4 left-10 w-2 h-2 rounded-full bg-primary-400 animate-ping" />
              <div className="absolute top-8 right-12 w-2 h-2 rounded-full bg-accent-400 animate-ping" />
              <div className="absolute bottom-8 left-12 w-2 h-2 rounded-full bg-secondary-400 animate-ping" />
            </div>
          )}

          <div className="w-16 h-16 rounded-full bg-accent-500/10 border-2 border-accent-500/30 flex items-center justify-center mx-auto mb-4">
            <i className="ri-checkbox-circle-fill text-3xl text-accent-400" />
          </div>

          <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-accent-500/10 text-accent-400 border border-accent-500/20 mb-3 inline-block">
            Payment Verified & Account Activated
          </span>

          <h1 className="text-2xl md:text-3xl font-bold font-heading text-foreground-50 mb-2">
            Subscription Activated!
          </h1>
          <p className="text-xs text-foreground-400 max-w-md mx-auto leading-relaxed mb-6">
            Thank you for your purchase. All trading bots, AI builder, and backtester features are now unlocked.
          </p>

          {/* Printable Invoice Box */}
          <div className="bg-background-50 rounded-2xl p-6 text-left max-w-lg mx-auto space-y-4 border border-background-200/40">
            <div className="flex items-center justify-between border-b border-background-200/40 pb-3">
              <div>
                <span className="text-[10px] text-foreground-500 font-semibold uppercase block">Official Tax Invoice</span>
                <span className="text-sm font-bold font-heading text-foreground-50">{invoiceId}</span>
              </div>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-1.5 rounded-full bg-background-100 border border-background-200/80 text-[11px] font-semibold text-foreground-200 hover:text-foreground-50 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-printer-line" />
                <span>Print Invoice</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-foreground-500 block">Date</span>
                <span className="font-semibold text-foreground-100">{today}</span>
              </div>
              <div>
                <span className="text-[10px] text-foreground-500 block">Transaction Reference</span>
                <span className="font-mono font-bold text-foreground-100">{txId}</span>
              </div>
              <div>
                <span className="text-[10px] text-foreground-500 block">Plan</span>
                <span className="font-bold text-foreground-50 capitalize">{planKey} Plan ({getCycleLabel(cycle)})</span>
              </div>
              <div>
                <span className="text-[10px] text-foreground-500 block">Amount Paid</span>
                <span className="font-bold text-accent-400 font-mono">{currency} {amount}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
            <Link
              to="/app/ai/strategy-builder"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-primary-500 text-white text-xs font-bold hover:bg-primary-600 transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              <i className="ri-brain-line text-base" />
              <span>Launch AI Strategy Builder</span>
            </Link>

            <Link
              to="/app/dashboard"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-background-50 border border-background-200/80 text-foreground-200 hover:text-foreground-50 text-xs font-bold transition-all flex items-center justify-center gap-2"
            >
              <i className="ri-dashboard-line text-base" />
              <span>Go to Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
