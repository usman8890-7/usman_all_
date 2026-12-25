'use client';

import { ReactNode, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { TradingProvider } from '@/context/TradingContext';
import { BacktestProvider } from '@/context/BacktestContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { UserProfileProvider } from '@/context/UserProfileContext';
import { AuthProvider } from '@/context/AuthContext';

import { ConfirmProvider } from '@/context/ConfirmContext';

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Removed forced navigation on root path to prevent infinite reload loop.

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.warn('[Providers] Unhandled window error captured:', event.error);
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      console.warn('[Providers] Unhandled promise rejection captured:', event.reason);
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <UserProfileProvider>
          <TradingProvider>
            <BacktestProvider>
              <ConfirmProvider>
                <AppShell>{children}</AppShell>
              </ConfirmProvider>
            </BacktestProvider>
          </TradingProvider>
        </UserProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
