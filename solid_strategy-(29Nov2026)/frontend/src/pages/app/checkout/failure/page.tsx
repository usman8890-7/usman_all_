import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '@/components/feature/AppLayout';
import SolidSpinner from '@/components/common/SolidSpinner';

export default function CheckoutFailurePage() {
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    setRetrying(true);
    await new Promise((r) => setTimeout(r, 800));
    setRetrying(false);
    navigate('/app/checkout');
  };

  return (
    <AppLayout>
      <div className="animate-fade-in max-w-xl mx-auto space-y-5">
        {/* Failure Card */}
        <div className="relative overflow-hidden bg-background-100 rounded-2xl border border-background-200/40 p-8 md:p-10 text-center">
          {/* Error icon */}
          <div className="relative z-10">
            <div className="w-20 h-20 rounded-full bg-foreground-200/10 flex items-center justify-center mx-auto mb-5">
              <div className="w-14 h-14 rounded-full bg-foreground-200/15 flex items-center justify-center">
                <i className="ri-close-line text-3xl text-foreground-400" />
              </div>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold text-foreground-50 mb-2">Payment Cancelled</h1>
            <p className="text-sm text-foreground-500 mb-6 max-w-md mx-auto">
              Your payment was not completed. This could be because you closed the Stripe checkout page
              or your payment method was declined.
            </p>

            {/* Info box */}
            <div className="bg-background-200/20 rounded-xl p-4 text-left max-w-md mx-auto mb-6">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-foreground-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-foreground-300 mb-1">No charges were made</p>
                  <p className="text-[11px] text-foreground-500">
                    You have not been charged. Feel free to try again or choose a different plan.
                  </p>
                </div>
              </div>
            </div>

            {/* Suggested fixes */}
            <div className="bg-background-200/20 rounded-xl p-4 text-left max-w-md mx-auto mb-6">
              <p className="text-xs font-semibold text-foreground-300 mb-2">Common reasons:</p>
              <ul className="space-y-1.5">
                <li className="flex items-start gap-2 text-[11px] text-foreground-400">
                  <i className="ri-checkbox-blank-circle-fill text-[6px] text-foreground-500 mt-1.5 flex-shrink-0" />
                  Card was declined by your bank — try a different card
                </li>
                <li className="flex items-start gap-2 text-[11px] text-foreground-400">
                  <i className="ri-checkbox-blank-circle-fill text-[6px] text-foreground-500 mt-1.5 flex-shrink-0" />
                  Insufficient funds — check your balance and try again
                </li>
                <li className="flex items-start gap-2 text-[11px] text-foreground-400">
                  <i className="ri-checkbox-blank-circle-fill text-[6px] text-foreground-500 mt-1.5 flex-shrink-0" />
                  3D Secure authentication was not completed
                </li>
                <li className="flex items-start gap-2 text-[11px] text-foreground-400">
                  <i className="ri-checkbox-blank-circle-fill text-[6px] text-foreground-500 mt-1.5 flex-shrink-0" />
                  You closed the payment window before completing
                </li>
              </ul>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                onClick={handleRetry}
                disabled={retrying}
                className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                  retrying
                    ? 'bg-primary-500/50 text-white/50 cursor-not-allowed'
                    : 'bg-primary-500 text-white hover:bg-primary-600'
                }`}
              >
                {retrying ? (
                  <>
                    <SolidSpinner size="xs" />
                    Redirecting...
                  </>
                ) : (
                  <>
                    <i className="ri-refresh-line" />
                    Try Again
                  </>
                )}
              </button>
              <Link
                to="/app/settings/billing"
                className="px-6 py-2.5 rounded-xl bg-background-200/40 border border-background-200/60 text-foreground-400 text-sm font-medium hover:text-foreground-200 transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
              >
                <i className="ri-arrow-left-line" />
                Back to Billing
              </Link>
            </div>

            {/* Support */}
            <div className="mt-5 pt-5 border-t border-background-200/40">
              <p className="text-[11px] text-foreground-500">
                Still having issues?{' '}
                <Link to="/app/settings/billing" className="text-primary-400 hover:text-primary-300 cursor-pointer transition-colors">
                  Contact Support
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}