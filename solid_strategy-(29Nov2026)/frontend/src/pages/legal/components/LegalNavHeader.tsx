import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface LegalTab {
  id: string;
  label: string;
  href: string;
  icon: string;
}

const LEGAL_TABS: LegalTab[] = [
  { id: 'hub', label: 'Legal Center', href: '/legal', icon: 'ri-scales-3-line' },
  { id: 'terms', label: 'Terms of Service', href: '/legal/terms', icon: 'ri-file-text-line' },
  { id: 'privacy', label: 'Privacy Policy', href: '/legal/privacy', icon: 'ri-shield-user-line' },
  { id: 'cookies', label: 'Cookie Policy', href: '/legal/cookies', icon: 'ri-settings-4-line' },
  { id: 'risk', label: 'Risk Disclaimer', href: '/legal/risk', icon: 'ri-error-warning-line' },
  { id: 'security', label: 'Security Policy', href: '/legal/security', icon: 'ri-lock-password-line' },
  { id: 'non-custodial', label: 'Non-Custodial Guarantee', href: '/legal/non-custodial', icon: 'ri-safe-2-line' },
  { id: 'ai-terms', label: 'AI Strategy Terms', href: '/legal/ai-terms', icon: 'ri-cpu-line' },
  { id: 'execution-sla', label: 'Execution SLA', href: '/legal/execution-sla', icon: 'ri-rocket-2-line' },
  { id: 'backtest-limits', label: 'Backtest Engine Limits', href: '/legal/backtest-limits', icon: 'ri-line-chart-line' },
  { id: 'marketplace-agreement', label: 'Marketplace Agreement', href: '/legal/marketplace-agreement', icon: 'ri-store-2-line' },
  { id: 'copy-trading-terms', label: 'Copy-Trading Terms', href: '/legal/copy-trading-terms', icon: 'ri-user-shared-line' },
  { id: 'affiliate-rules', label: 'Affiliate & Referral Rules', href: '/legal/affiliate-rules', icon: 'ri-links-line' },
];

let savedHeaderScrollLeft = 0;

export default function LegalNavHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeTabRef = useRef<HTMLAnchorElement | null>(null);

  useLayoutEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = savedHeaderScrollLeft;

      if (activeTabRef.current) {
        const container = containerRef.current;
        const activeTab = activeTabRef.current;
        const cLeft = container.scrollLeft;
        const cRight = cLeft + container.offsetWidth;
        const tabLeft = activeTab.offsetLeft;
        const tabRight = tabLeft + activeTab.offsetWidth;

        if (tabLeft < cLeft || tabRight > cRight) {
          const targetLeft = tabLeft - container.offsetWidth / 2 + activeTab.offsetWidth / 2;
          container.scrollLeft = Math.max(0, targetLeft);
          savedHeaderScrollLeft = container.scrollLeft;
        }
      }
    }
  }, [location.pathname]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    savedHeaderScrollLeft = e.currentTarget.scrollLeft;
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="w-full border-b border-background-200/40 bg-background-100/50 transition-colors duration-300">
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-2.5">
        <div className="flex items-center justify-between gap-3">
          {/* Left: Back Button */}
          <button
            onClick={handleBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-foreground-300 hover:text-foreground-50 bg-background-200/40 hover:bg-background-200/80 transition-all cursor-pointer shrink-0 border border-background-200/50"
            title="Go back to previous page"
          >
            <i className="ri-arrow-left-line text-sm" />
            <span>Back</span>
          </button>

          {/* Right: Legal Tabs */}
          <div ref={containerRef} onScroll={handleScroll} className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {LEGAL_TABS.map((tab) => {
              const isActive =
                location.pathname === tab.href ||
                (tab.id === 'privacy' && location.pathname === '/privacy-policy') ||
                (tab.id === 'terms' && location.pathname === '/terms-of-service') ||
                (tab.id === 'cookies' && location.pathname === '/cookie-policy') ||
                (tab.id === 'risk' && location.pathname === '/risk-disclaimer') ||
                (tab.id === 'security' && location.pathname === '/security-policy');

              return (
                <Link
                  key={tab.id}
                  ref={isActive ? activeTabRef : null}
                  to={tab.href}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-background-200/60 text-foreground-100 font-semibold border border-background-300/40'
                      : 'text-foreground-400 hover:text-foreground-200 hover:bg-background-200/30'
                  }`}
                >
                  <i className={`${tab.icon} text-sm text-foreground-300`} />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
