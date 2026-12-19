import React, { Component, ErrorInfo, ReactNode } from 'react';
import SolidSpinner from '@/components/common/SolidSpinner';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class GlobalErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Solid Strategy] Uncaught application error caught by ErrorBoundary:', error, errorInfo);
  }

  private handleClearCacheAndReload = () => {
    try {
      if (typeof window !== 'undefined') {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith('solid_strategy_')) {
            localStorage.removeItem(k);
          }
        });
      }
    } catch {}
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/app/markets/signals';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0e14] text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#121721] border border-amber-500/20 rounded-2xl p-6 sm:p-8 shadow-2xl text-center backdrop-blur-xl">
            <div className="flex justify-center mb-6">
              <SolidSpinner size="md" />
            </div>

            <h2 className="text-xl font-bold tracking-tight text-white mb-2">
              Synchronizing Application Engine
            </h2>
            <p className="text-sm text-gray-400 mb-6 leading-relaxed">
              A local cache synchronization or memory refresh is required. Click below to refresh with the latest live market data.
            </p>

            {this.state.error && (
              <div className="mb-6 p-3 bg-black/40 border border-white/5 rounded-lg text-left overflow-hidden">
                <p className="text-xs font-mono text-red-400 truncate">
                  {this.state.error.message || 'Cache synchronization error'}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={this.handleClearCacheAndReload}
                className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
              >
                <i className="ri-refresh-line" />
                Clear Cache & Reload
              </button>
              <button
                onClick={this.handleGoHome}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-medium text-sm border border-white/10 transition-all"
              >
                Reload Signals
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default GlobalErrorBoundary;
