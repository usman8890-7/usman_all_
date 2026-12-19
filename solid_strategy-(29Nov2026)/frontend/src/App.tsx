import { BrowserRouter, useLocation, useNavigationType } from "react-router-dom";
import { useLayoutEffect, useRef } from "react";
import { AppRoutes } from "./router";
import { I18nextProvider } from "react-i18next";
import i18n from "./i18n";
import { TradingModeProvider } from '@/hooks/useTradingMode';
import CookieConsent from '@/components/common/CookieConsent';
import { ToastProvider } from '@/context/ToastContext';
import { ConfirmProvider } from '@/context/ConfirmContext';
import { BacktestProvider } from '@/context/BacktestContext';
import { TradingProvider } from '@/context/TradingContext';
import { AuthProvider } from '@/context/AuthContext';
import { UserProfileProvider } from '@/context/UserProfileContext';

const scrollPositions = new Map<string, number>();

function ScrollManager() {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const prevPathKeyRef = useRef<string>('');

  useLayoutEffect(() => {
    const handleBeforeUnload = () => {
      if (prevPathKeyRef.current) {
        scrollPositions.set(prevPathKeyRef.current, window.scrollY);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      if (prevPathKeyRef.current) {
        scrollPositions.set(prevPathKeyRef.current, window.scrollY);
      }
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  useLayoutEffect(() => {
    const currentKey = `${pathname}${search}`;

    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    if (hash) {
      const targetId = hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        const y = element.getBoundingClientRect().top + window.pageYOffset - 120;
        window.scrollTo({ top: y, behavior: 'smooth' });
      } else {
        window.scrollTo(0, 0);
      }
    } else if (navigationType === 'POP' && scrollPositions.has(currentKey)) {
      const savedY = scrollPositions.get(currentKey) || 0;
      window.scrollTo(0, savedY);
    } else {
      window.scrollTo(0, 0);
    }

    prevPathKeyRef.current = currentKey;
  }, [pathname, search, hash, navigationType]);

  return null;
}

import GlobalErrorBoundary from "@/components/common/GlobalErrorBoundary";

function App() {
  return (
    <GlobalErrorBoundary>
      <I18nextProvider i18n={i18n}>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
              <UserProfileProvider>
                <BacktestProvider>
                  <TradingProvider>
                    <BrowserRouter basename={__BASE_PATH__}>
                      <ScrollManager />
                      <TradingModeProvider>
                        <AppRoutes />
                        <CookieConsent />
                      </TradingModeProvider>
                    </BrowserRouter>
                  </TradingProvider>
                </BacktestProvider>
              </UserProfileProvider>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </I18nextProvider>
    </GlobalErrorBoundary>
  );
}

export default App;