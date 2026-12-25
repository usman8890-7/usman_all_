import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';

export default function CheckoutSuccessPage() {
  const [searchParams] = useSearchParams();
  const [showConfetti, setShowConfetti] = useState(true);

  const sessionId = searchParams.get('session_id') || '';
  const invoiceId = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${sessionId.slice(-8).toUpperCase() || Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-2xl mx-auto space-y-5">
        {/* Success Card */}
        <div className="relative overflow-hidden bg-background-100 rounded-2xl border border-background-200/40 p-8 md:p-10 text-center">
          {/* Animated confetti dots */}
          {showConfetti && (
            <>
              <div className="absolute top-4 left-8 w-2 h-2 rounded-full bg-primary-400 animate-ping-slow" style={{ animationDelay: '0s' }} />
              <div className="absolute top-8 right-12 w-1.5 h-1.5 rounded-full bg-accent-400 animate-ping-slow" style={{ animationDelay: '0.3s' }} />
              <div className="absolute top-16 left-1/4 w-2 h-2 rounded-full bg-secondary-400 animate-ping-slow" style={{ animationDelay: '0.6s' }} />
              <div className="absolute bottom-20 right-8 w-1.5 h-1.5 rounded-full bg-primary-400 animate-ping-slow" style={{ animationDelay: '0.9s' }} />
              <div className="absolute bottom-12 left-12 w-2 h-2 rounded-full bg-accent-400 animate-ping-slow" style={{ animationDelay: '1.2s' }} />
              <div className="absolute top-1/3 right-1/4 w-1.5 h-1.5 rounded-full bg-secondary-400 animate-ping-slow" style={{ animationDelay: '1.5s' }} />
            </>
          )}

          {/* Checkmark */}
          <div className="relative z-10">
            <div className="w-20 h-20 rounded-full bg-accent-500/10 flex items-center justify-center mx-auto mb-5">
              <div className="w-14 h-14 rounded-full bg-accent-500/15 flex items-center justify-center">
                <i className="ri-check-line text-3xl text-accent-400" />
              </div>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold text-foreground-50 mb-2">Payment Successful!</h1>
            <p className="text-sm text-foreground-500 mb-6 max-w-md mx-auto">
              Your payment has been processed securely through <strong className="text-foreground-300">Stripe</strong>.
              Your plan is now active and you have full access to all features.
            </p>

            {/* Invoice Summary */}
            <div className="bg-background-200/20 rounded-2xl p-5 text-left max-w-md mx-auto mb-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-foreground-300">Receipt #{invoiceId}</span>
                <span className="text-[10px] text-foreground-500">{today}</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-foreground-400">Subscription Plan</span>
                  <span className="text-foreground-300">—</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-foreground-400">Tax</span>
                  <span className="text-foreground-300">—</span>
                </div>
                <div className="border-t border-background-200/60 pt-2 flex justify-between">
                  <span className="text-sm font-semibold text-foreground-200">Status</span>
                  <span className="text-sm font-bold text-accent-400">Paid</span>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-background-200/40">
                <span className="px-2 py-0.5 rounded-md bg-accent-500/10 text-accent-400 text-[10px] font-semibold">Confirmed</span>
                <span className="text-[10px] text-foreground-500">Payment processed by Stripe</span>
              </div>
              {sessionId && (
                <p className="text-[9px] text-foreground-500 mt-2 font-mono truncate">
                  Session: {sessionId}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link
                to="/app/dashboard"
                className="px-6 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-bold hover:bg-primary-600 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <i className="ri-dashboard-line" />
                Go to Dashboard
              </Link>
              <Link
                to="/app/settings/billing"
                className="px-6 py-2.5 rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-400 text-sm font-medium hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <i className="ri-file-list-3-line" />
                View Billing
              </Link>
            </div>
          </div>
        </div>

        {/* What's Next */}
        <div className="bg-background-100 rounded-2xl border border-background-200/40 p-5">
          <h3 className="text-sm font-semibold text-foreground-200 mb-4">What&apos;s Next?</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              to="/app/trading/bots"
              className="p-4 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-all cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-primary-500/10 flex items-center justify-center mb-2 group-hover:bg-primary-500/15 transition-colors">
                <i className="ri-robot-2-line text-primary-400 text-sm" />
              </div>
              <p className="text-xs font-semibold text-foreground-300 mb-0.5">Deploy Bots</p>
              <p className="text-[10px] text-foreground-500">Set up your first trading bot</p>
            </Link>

            <Link
              to="/app/ai/strategy-builder"
              className="p-4 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-all cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-accent-500/10 flex items-center justify-center mb-2 group-hover:bg-accent-500/15 transition-colors">
                <i className="ri-magic-line text-accent-400 text-sm" />
              </div>
              <p className="text-xs font-semibold text-foreground-300 mb-0.5">AI Strategies</p>
              <p className="text-[10px] text-foreground-500">Build AI-powered strategies</p>
            </Link>

            <Link
              to="/app/exchange/connections"
              className="p-4 rounded-xl bg-background-200/20 hover:bg-background-200/40 transition-all cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-secondary-500/10 flex items-center justify-center mb-2 group-hover:bg-secondary-500/15 transition-colors">
                <i className="ri-plug-line text-secondary-400 text-sm" />
              </div>
              <p className="text-xs font-semibold text-foreground-300 mb-0.5">Connect Exchange</p>
              <p className="text-[10px] text-foreground-500">Link your exchange accounts</p>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}