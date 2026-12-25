import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface NavItem {
  label: string;
  icon: string;
  path?: string;
  children?: NavItem[];
  badge?: string;
}

const navItems: NavItem[] = [
  {
    label: 'Overview',
    icon: 'ri-dashboard-line',
    children: [
      { label: 'Dashboard', icon: 'ri-dashboard-3-line', path: '/app/dashboard' },
    ],
  },
  {
    label: 'Trading',
    icon: 'ri-exchange-line',
    children: [
      { label: 'Markets', icon: 'ri-funds-line', path: '/app/markets' },
      { label: 'Signals', icon: 'ri-flashlight-line', path: '/app/markets/signals' },
      { label: 'Strategies', icon: 'ri-puzzle-line', path: '/app/trading/strategies' },
      { label: 'Bots', icon: 'ri-robot-2-line', path: '/app/trading/bots' },
      { label: 'Portfolio', icon: 'ri-pie-chart-line', path: '/app/trading/portfolio' },
      { label: 'Orders', icon: 'ri-list-check-3', path: '/app/trading/orders' },
      { label: 'Positions', icon: 'ri-bar-chart-horizontal-line', path: '/app/trading/positions' },
    ],
  },
  {
    label: 'Analytics',
    icon: 'ri-bar-chart-grouped-line',
    children: [
      { label: 'Performance', icon: 'ri-line-chart-line', path: '/app/analytics/performance' },
      { label: 'PnL Analytics', icon: 'ri-money-dollar-circle-line', path: '/app/analytics/pnl' },
      { label: 'Risk Analysis', icon: 'ri-shield-flash-line', path: '/app/analytics/risk' },
      { label: 'Trade Journal', icon: 'ri-book-open-line', path: '/app/analytics/journal' },
    ],
  },
  {
    label: 'AI',
    icon: 'ri-brain-line',
    badge: 'Pro',
    children: [
      { label: 'AI Assistant', icon: 'ri-chat-3-line', path: '/app/ai/assistant' },
      { label: 'Strategy Builder', icon: 'ri-magic-line', path: '/app/ai/strategy-builder' },
      { label: 'Visual Builder', icon: 'ri-node-tree', path: '/app/ai/visual-builder' },
      { label: 'Backtesting', icon: 'ri-history-line', path: '/app/ai/backtesting' },
      { label: 'AI Insights', icon: 'ri-lightbulb-line', path: '/app/ai/insights' },
    ],
  },
  {
    label: 'Automation',
    icon: 'ri-settings-3-line',
    children: [
      { label: 'Tasks', icon: 'ri-task-line', path: '/app/automation/tasks' },
      { label: 'Alerts', icon: 'ri-alert-line', path: '/app/automation/alerts' },
      { label: 'Notifications', icon: 'ri-notification-3-line', path: '/app/automation/notifications' },
      { label: 'Webhooks', icon: 'ri-link', path: '/app/automation/webhooks' },
    ],
  },
  {
    label: 'Wallet',
    icon: 'ri-wallet-3-line',
    children: [
      { label: 'Overview', icon: 'ri-wallet-line', path: '/app/wallet/overview' },
      { label: 'Assets', icon: 'ri-coins-line', path: '/app/wallet/assets' },
      { label: 'Transfers', icon: 'ri-arrow-left-right-line', path: '/app/wallet/transfers' },
      { label: 'Staking', icon: 'ri-stack-line', path: '/app/wallet/staking' },
    ],
  },
  {
    label: 'Exchange',
    icon: 'ri-plug-line',
    children: [
      { label: 'API Keys', icon: 'ri-key-2-line', path: '/app/exchange/api-keys' },
      { label: 'Connections', icon: 'ri-link-m', path: '/app/exchange/connections' },
    ],
  },
  {
    label: 'Community',
    icon: 'ri-group-line',
    children: [
      { label: 'Marketplace', icon: 'ri-store-2-line', path: '/app/community/marketplace' },
      { label: 'Leaderboard', icon: 'ri-trophy-line', path: '/app/community/leaderboard' },
      { label: 'Copy Trading', icon: 'ri-file-copy-line', path: '/app/community/copy-trading' },
      { label: 'Affiliate', icon: 'ri-hand-coin-line', path: '/app/community/affiliate' },
      { label: 'Referral', icon: 'ri-user-shared-line', path: '/app/community/referral' },
    ],
  },
  {
    label: 'Admin',
    icon: 'ri-admin-line',
    badge: 'Admin',
    children: [
      { label: 'Admin Panel', icon: 'ri-dashboard-line', path: '/app/admin/dashboard' },
      { label: 'Offers', icon: 'ri-gift-line', path: '/app/admin/offers' },
      { label: 'Users', icon: 'ri-group-line', path: '/app/admin/users' },
      { label: 'Trading Pairs', icon: 'ri-exchange-line', path: '/app/admin/trading' },
      { label: 'Email Templates', icon: 'ri-mail-send-line', path: '/emails' },
      { label: 'Promo Codes', icon: 'ri-coupon-line', path: '/app/settings/promo-codes' },
      { label: 'Audit Logs', icon: 'ri-file-list-3-line', path: '/app/settings/logs' },
    ],
  },
  {
    label: 'Settings',
    icon: 'ri-settings-4-line',
    children: [
      { label: 'Profile', icon: 'ri-user-3-line', path: '/app/settings/profile' },
      { label: 'Security', icon: 'ri-shield-keyhole-line', path: '/app/settings/security' },
      { label: 'Billing', icon: 'ri-bank-card-line', path: '/app/settings/billing' },
      { label: 'Workspace', icon: 'ri-briefcase-line', path: '/app/settings/workspace' },
      { label: 'Team', icon: 'ri-team-line', path: '/app/settings/team' },
      { label: 'API', icon: 'ri-code-s-slash-line', path: '/app/settings/api' },
    ],
  },
];

const ALL_GROUP_LABELS = navItems.map((g) => g.label);

// Only Pro (AI), Settings, and Admin are collapsed by default
const COLLAPSED_BY_DEFAULT = new Set(['AI', 'Settings', 'Admin']);

const SIDEBAR_EXPANDED_KEY = 'tradex-sidebar-expanded';

function loadExpandedState(): Set<string> {
  try {
    const raw = localStorage.getItem(SIDEBAR_EXPANDED_KEY);
    if (raw) {
      const parsed: string[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return new Set(parsed.filter((l) => ALL_GROUP_LABELS.includes(l)));
      }
    }
  } catch {
    // fall through
  }
  // Default: all expanded except AI, Settings, Admin
  return new Set(ALL_GROUP_LABELS.filter((l) => !COLLAPSED_BY_DEFAULT.has(l)));
}

function saveExpandedState(set: Set<string>) {
  try {
    localStorage.setItem(SIDEBAR_EXPANDED_KEY, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

// Preserve nav scroll position across renders and route changes
let persistedScrollTop = 0;

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
  onClose?: () => void;
}

export default function Sidebar({ collapsed, onToggleCollapse, isMobile, onClose }: SidebarProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(loadExpandedState);
  const location = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const scrollTopRef = useRef(persistedScrollTop);

  // Mobile: show all groups expanded for quick access
  const displayExpandedGroups = isMobile
    ? new Set(ALL_GROUP_LABELS)
    : expandedGroups;

  // Restore scroll position after EVERY render (handles route-change re-renders)
  useEffect(() => {
    if (navRef.current) {
      const saved = scrollTopRef.current;
      if (saved > 0) {
        navRef.current.scrollTop = saved;
      }
    }
  });

  // Save scroll position on every scroll event
  const handleNavScroll = useCallback(() => {
    if (navRef.current) {
      scrollTopRef.current = navRef.current.scrollTop;
      persistedScrollTop = navRef.current.scrollTop;
    }
  }, []);

  const toggleGroup = (label: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      if (!isMobile) {
        saveExpandedState(next);
      }
      return next;
    });
  };

  const handleItemClick = () => {
    if (isMobile && onClose) {
      onClose();
    }
  };

  const isActive = (path: string) => location.pathname === path;

  const sidebarClass = isMobile
    ? 'w-[280px] max-w-[85vw] h-full'
    : `fixed left-0 top-0 bottom-0 z-40 ${collapsed ? 'w-[68px]' : 'w-[260px]'} transition-all duration-300`;

  const positionClass = isMobile
    ? 'h-full'
    : 'fixed left-0 top-0 bottom-0';

  return (
    <aside
      className={`${positionClass} z-40 bg-background-50 border-r border-background-200 flex flex-col ${sidebarClass}`}
    >
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-background-200 flex-shrink-0">
        <Link to="/" className="flex items-center gap-2.5 min-w-0" onClick={onClose}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'oklch(var(--primary-500) / 0.15)' }}>
            <span className="text-white font-black text-sm leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
          </div>
          {(!collapsed || isMobile) && (
            <span className="text-base font-bold tracking-tight text-foreground-50 whitespace-nowrap">
              Solid <span className="text-primary-400">Strategy</span>
            </span>
          )}
        </Link>
        {isMobile && (
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        )}
      </div>

      {/* Nav — scrollable */}
      <nav
        ref={navRef}
        onScroll={handleNavScroll}
        className="flex-1 overflow-y-auto py-3 px-2 space-y-1 overscroll-contain"
      >
        {navItems.map((group) => {
          const isExpanded = displayExpandedGroups.has(group.label);
          const childrenVisible = !collapsed && isExpanded;

          // -- Collapsed desktop mode: show ALL icons (group header + all children) --
          if (collapsed && !isMobile) {
            return (
              <div key={group.label} className="group/menu">
                {/* Group header icon */}
                <div className="flex justify-center py-1.5">
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-300
                    group-hover/menu:shadow-[0_0_8px_rgba(255,255,255,0.08)]">
                    <i className={`${group.icon} text-sm text-foreground-400 group-hover/menu:text-foreground-200 transition-colors duration-200`} />
                  </span>
                </div>
                {/* Divider dot */}
                {group.children && group.children.length > 0 && (
                  <div className="flex justify-center py-0.5">
                    <div className="w-0.5 h-0.5 rounded-full bg-foreground-400/20" />
                  </div>
                )}
                {/* All children as icon-only */}
                {group.children && (
                  <div className="space-y-0.5">
                    {group.children.map((item) => {
                      const active = isActive(item.path!);
                      return (
                        <Link
                          key={item.path}
                          to={item.path!}
                          title={item.label}
                          className={`flex items-center justify-center w-full py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                            active
                              ? 'bg-primary-500/12'
                              : 'hover:bg-background-200/30'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded flex items-center justify-center transition-colors duration-200 ${
                            active ? 'text-primary-400' : 'text-foreground-400 hover:text-foreground-200'
                          }`}>
                            <i className={`${item.icon} text-sm`} />
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          // -- Expanded/Mobile mode: normal layout --
          return (
            <div key={group.label} className="group/menu">
              {/* Group header button */}
              <button
                onClick={() => toggleGroup(group.label)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-foreground-500 transition-all duration-200 cursor-pointer
                  hover:bg-background-200/60
                `}
              >
                {/* Icon — default look, subtle glow on hover */}
                <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-300
                  group-hover/menu:shadow-[0_0_10px_rgba(var(--primary-rgb),0.2)]">
                  <i className={`${group.icon} text-sm transition-all duration-200`} />
                </span>
                <>
                  <span className="flex-1 text-left uppercase tracking-wider">{group.label}</span>
                  {group.badge && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-primary-500/20 text-primary-400 rounded-md">
                      {group.badge}
                    </span>
                  )}
                  <i
                    className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${
                      isExpanded ? '' : '-rotate-90'
                    }`}
                  />
                </>
              </button>

              {/* Children */}
              {childrenVisible && group.children && (
                <div className="mt-1 ml-1 space-y-0.5">
                  {group.children.map((item) => {
                    const active = isActive(item.path!);
                    return (
                      <Link
                        key={item.path}
                        to={item.path!}
                        onClick={handleItemClick}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-200 cursor-pointer ${
                          active
                            ? 'bg-primary-500/10 text-primary-400 font-medium'
                            : 'text-foreground-500 hover:text-foreground-200 hover:bg-background-200/40'
                        }`}
                      >
                        <span className="flex-shrink-0 w-6 h-6 rounded-md flex items-center justify-center">
                          <i className={`${item.icon} text-base`} />
                        </span>
                        <span className="whitespace-nowrap">{item.label}</span>
                        {active && (
                          <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-400" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Collapse toggle — desktop only, icon-only compact button */}
      {!isMobile && (
        <div className="border-t border-background-200 p-3 flex justify-center">
          <button
            onClick={onToggleCollapse}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-foreground-400 hover:text-foreground-200 hover:bg-background-200/60 transition-all cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <i className={`${collapsed ? 'ri-menu-unfold-line' : 'ri-menu-fold-line'} text-lg`} />
          </button>
        </div>
      )}
    </aside>
  );
}