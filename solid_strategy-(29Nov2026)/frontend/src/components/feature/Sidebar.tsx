import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '@/components/base/Logo';
import { useUserPlan } from '@/hooks/useUserPlan';
import { useAuth } from '@/context/AuthContext';

interface NavItem {
  label: string;
  icon: string;
  path?: string;
  children?: NavItem[];
  badge?: string;
  allowedRoles?: string[];
}

const navItems: NavItem[] = [
  {
    label: 'Overview',
    icon: 'ri-dashboard-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'],
    children: [
      { label: 'Dashboard', icon: 'ri-dashboard-3-line', path: '/app/dashboard', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
    ],
  },
  {
    label: 'Trading',
    icon: 'ri-exchange-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'],
    children: [
      { label: 'Markets', icon: 'ri-funds-line', path: '/app/markets', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Signals', icon: 'ri-flashlight-line', path: '/app/markets/signals', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Strategies', icon: 'ri-puzzle-line', path: '/app/trading/strategies', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Bots', icon: 'ri-robot-2-line', path: '/app/trading/bots', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Portfolio', icon: 'ri-pie-chart-line', path: '/app/trading/portfolio', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Orders', icon: 'ri-list-check-3', path: '/app/trading/orders', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Positions', icon: 'ri-bar-chart-horizontal-line', path: '/app/trading/positions', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
  {
    label: 'Analytics',
    icon: 'ri-bar-chart-grouped-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'],
    children: [
      { label: 'Performance', icon: 'ri-line-chart-line', path: '/app/analytics/performance', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'PnL Analytics', icon: 'ri-money-dollar-circle-line', path: '/app/analytics/pnl', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Risk Analysis', icon: 'ri-shield-flash-line', path: '/app/analytics/risk', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Trade Journal', icon: 'ri-book-open-line', path: '/app/analytics/journal', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
  {
    label: 'AI',
    icon: 'ri-brain-line',
    badge: 'Pro',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER'],
    children: [
      { label: 'AI Assistant', icon: 'ri-chat-3-line', path: '/app/ai/assistant', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Strategy Builder', icon: 'ri-magic-line', path: '/app/ai/strategy-builder', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Visual Builder', icon: 'ri-node-tree', path: '/app/ai/visual-builder', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Backtesting', icon: 'ri-history-line', path: '/app/ai/backtesting', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'AI Insights', icon: 'ri-lightbulb-line', path: '/app/ai/insights', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
  {
    label: 'Automation',
    icon: 'ri-settings-3-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER'],
    children: [
      { label: 'Tasks', icon: 'ri-task-line', path: '/app/automation/tasks', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Alerts', icon: 'ri-alert-line', path: '/app/automation/alerts', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Notifications', icon: 'ri-notification-3-line', path: '/app/automation/notifications', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Webhooks', icon: 'ri-link', path: '/app/automation/webhooks', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
  {
    label: 'Wallet',
    icon: 'ri-wallet-3-line',
    allowedRoles: ['OWNER', 'TRADER'],
    children: [
      { label: 'Overview', icon: 'ri-wallet-line', path: '/app/wallet/overview', allowedRoles: ['OWNER', 'TRADER'] },
      { label: 'Assets', icon: 'ri-coins-line', path: '/app/wallet/assets', allowedRoles: ['OWNER', 'TRADER'] },
      { label: 'Transfers', icon: 'ri-arrow-left-right-line', path: '/app/wallet/transfers', allowedRoles: ['OWNER', 'TRADER'] },
      { label: 'Staking', icon: 'ri-stack-line', path: '/app/wallet/staking', allowedRoles: ['OWNER', 'TRADER'] },
    ],
  },
  {
    label: 'API Keys & Exchange Gateways',
    icon: 'ri-key-2-line',
    path: '/app/exchange/api-keys',
    allowedRoles: ['OWNER', 'TRADER'],
  },
  {
    label: 'Community',
    icon: 'ri-group-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER'],
    children: [
      { label: 'Marketplace', icon: 'ri-store-2-line', path: '/app/community/marketplace', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Leaderboard', icon: 'ri-trophy-line', path: '/app/community/leaderboard', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Copy Trading', icon: 'ri-file-copy-line', path: '/app/community/copy-trading', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Affiliate', icon: 'ri-hand-coin-line', path: '/app/community/affiliate', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Referral', icon: 'ri-user-shared-line', path: '/app/community/referral', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
  {
    label: 'Admin',
    icon: 'ri-admin-line',
    badge: 'Admin',
    allowedRoles: ['OWNER', 'ADMIN'],
    children: [
      { label: 'Admin Panel', icon: 'ri-dashboard-line', path: '/app/admin/dashboard', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Offers', icon: 'ri-gift-line', path: '/app/admin/offers', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Users', icon: 'ri-group-line', path: '/app/admin/users', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Trading Pairs', icon: 'ri-exchange-line', path: '/app/admin/trading', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Email Templates', icon: 'ri-mail-send-line', path: '/emails', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Promo Codes', icon: 'ri-coupon-line', path: '/app/settings/promo-codes', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'Audit Logs', icon: 'ri-file-list-3-line', path: '/app/settings/logs', allowedRoles: ['OWNER', 'ADMIN'] },
    ],
  },
  {
    label: 'Settings',
    icon: 'ri-settings-4-line',
    allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'],
    children: [
      { label: 'Profile', icon: 'ri-user-3-line', path: '/app/settings/profile', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Security', icon: 'ri-shield-keyhole-line', path: '/app/settings/security', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Billing', icon: 'ri-bank-card-line', path: '/app/settings/billing', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
      { label: 'Appearance', icon: 'ri-palette-line', path: '/app/settings/appearance', allowedRoles: ['OWNER', 'ADMIN', 'TRADER', 'VIEWER'] },
      { label: 'Team', icon: 'ri-team-line', path: '/app/settings/team', allowedRoles: ['OWNER', 'ADMIN'] },
      { label: 'API', icon: 'ri-code-s-slash-line', path: '/app/settings/api', allowedRoles: ['OWNER', 'ADMIN', 'TRADER'] },
    ],
  },
];

const PLAN_LABELS: Record<string, string> = {
  free: 'Free Plan',
  trial: 'Trial Plan',
  basic: 'Basic Plan',
  starter: 'Starter Plan',
  plus: 'Plus Plan',
  pro: 'Pro Plan',
  business: 'Business Plan',
  elite: 'Elite Plan',
  enterprise: 'Enterprise Plan',
};

const ALL_GROUP_LABELS = navItems.map((g) => g.label);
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
  return new Set(ALL_GROUP_LABELS.filter((l) => !COLLAPSED_BY_DEFAULT.has(l)));
}

function saveExpandedState(set: Set<string>) {
  try {
    localStorage.setItem(SIDEBAR_EXPANDED_KEY, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

let persistedScrollTop = 0;

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
  onClose?: () => void;
}

export default function Sidebar({ collapsed, onToggleCollapse, isMobile, onClose }: SidebarProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(loadExpandedState);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { userName, userEmail, currentPlan, logoutUser, displayName, userInitials } = useUserPlan();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const scrollTopRef = useRef(persistedScrollTop);

  const currentRole = useMemo(() => {
    let rawRole: string | undefined = user?.role;
    if (!rawRole && typeof window !== 'undefined') {
      rawRole = localStorage.getItem('ss_user_role') || undefined;
      if (!rawRole) {
        try {
          const stored = localStorage.getItem('ss_user');
          if (stored) {
            const parsed = JSON.parse(stored);
            rawRole = parsed.role;
          }
        } catch { /* ignore */ }
      }
    }
    const upper = (rawRole || 'VIEWER').toUpperCase();
    if (['OWNER', 'FOUNDER', 'CO_FOUNDER', 'CEO'].includes(upper)) return 'OWNER';
    if (['ADMIN'].includes(upper)) return 'ADMIN';
    if (['TRADER', 'MANAGER', 'USER'].includes(upper)) return 'TRADER';
    return 'VIEWER';
  }, [user?.role]);

  const visibleNavItems = useMemo(() => {
    return navItems
      .filter((group) => {
        if (currentRole === 'OWNER') return true;
        if (group.allowedRoles && !group.allowedRoles.includes(currentRole)) {
          return false;
        }
        return true;
      })
      .map((group) => {
        if (!group.children) return group;
        const filteredChildren = group.children.filter((child) => {
          if (currentRole === 'OWNER') return true;
          if (child.allowedRoles && !child.allowedRoles.includes(currentRole)) {
            return false;
          }
          return true;
        });
        return {
          ...group,
          children: filteredChildren,
        };
      })
      .filter((group) => {
        if (group.children && group.children.length === 0) {
          return false;
        }
        return true;
      });
  }, [currentRole]);

  const handleSignOut = () => {
    logoutUser();
    setProfileOpen(false);
    navigate('/');
  };

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const isEffectiveCollapsed = collapsed && !isHovered && !isMobile;

  const displayExpandedGroups = isMobile
    ? new Set(visibleNavItems.map((g) => g.label))
    : expandedGroups;

  useEffect(() => {
    if (navRef.current) {
      const saved = scrollTopRef.current;
      if (saved > 0) {
        navRef.current.scrollTop = saved;
      }
    }
  });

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

  const sidebarWidthClass = isMobile
    ? 'w-[280px] max-w-[85vw] h-full'
    : `${isEffectiveCollapsed ? 'w-[68px]' : 'w-[260px]'} transition-all duration-300 ease-in-out ${collapsed && isHovered ? 'shadow-2xl z-50' : ''}`;

  const positionClass = isMobile
    ? 'h-full'
    : 'fixed left-0 top-0 bottom-0 h-screen z-40';

  const planText = PLAN_LABELS[currentPlan] || 'Free Plan';

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`${positionClass} bg-background-50 border-r border-background-200 flex flex-col min-h-0 ${sidebarWidthClass}`}
    >
      {/* Top Header: Logo */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-background-200 flex-shrink-0 relative">
        <Logo size="sm" showText={!isEffectiveCollapsed || isMobile} onClick={onClose} />
        {isMobile && (
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-background-200/60 border border-background-300/50 flex items-center justify-center text-foreground-400 hover:text-foreground-200 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        )}
      </div>

      {/* Floating Arrow Toggle Button centered ON the Right Border Line */}
      {!isMobile && (
        <button
          onClick={onToggleCollapse}
          className="absolute -right-3 top-5 w-6 h-6 rounded-full bg-background-100 border border-background-300/80 text-foreground-400 hover:text-foreground-100 hover:scale-110 flex items-center justify-center transition-all cursor-pointer shadow-md z-50"
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          <i className={`${collapsed ? 'ri-arrow-right-s-line' : 'ri-arrow-left-s-line'} text-sm`} />
        </button>
      )}

      {/* Nav — scrollable */}
      <nav
        ref={navRef}
        onScroll={handleNavScroll}
        className="flex-1 min-h-0 overflow-y-auto py-3 px-2 space-y-1 overscroll-contain"
      >
        {visibleNavItems.map((group) => {
          const isExpanded = displayExpandedGroups.has(group.label);
          const childrenVisible = !isEffectiveCollapsed && isExpanded;

          if (isEffectiveCollapsed) {
            if (group.path && (!group.children || group.children.length === 0)) {
              const active = isActive(group.path);
              return (
                <div key={group.label} className="group/menu">
                  <Link
                    to={group.path}
                    title={group.label}
                    className={`flex items-center justify-center w-full py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                      active ? 'bg-primary-500/15' : 'hover:bg-background-200/30'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors duration-200 ${
                      active ? 'text-primary-400 font-bold' : 'text-foreground-400 group-hover/menu:text-foreground-200'
                    }`}>
                      <i className={`${group.icon} text-sm`} />
                    </span>
                  </Link>
                </div>
              );
            }

            return (
              <div key={group.label} className="group/menu">
                <div className="flex justify-center py-1.5">
                  <span className="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-300 group-hover/menu:shadow-[0_0_8px_rgba(255,255,255,0.08)]">
                    <i className={`${group.icon} text-sm text-foreground-400 group-hover/menu:text-foreground-200 transition-colors duration-200`} />
                  </span>
                </div>
                {group.children && group.children.length > 0 && (
                  <div className="flex justify-center py-0.5">
                    <div className="w-0.5 h-0.5 rounded-full bg-foreground-400/20" />
                  </div>
                )}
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
                            active ? 'bg-primary-500/12' : 'hover:bg-background-200/30'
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

          if (group.path && (!group.children || group.children.length === 0)) {
            const active = isActive(group.path);
            return (
              <div key={group.label} className="group/menu">
                <Link
                  to={group.path}
                  onClick={handleItemClick}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-primary-500/10 text-primary-400 font-bold'
                      : 'text-foreground-500 hover:text-foreground-200 hover:bg-background-200/60'
                  }`}
                >
                  <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-300 group-hover/menu:shadow-[0_0_10px_rgba(var(--primary-rgb),0.2)]">
                    <i className={`${group.icon} text-sm ${active ? 'text-primary-400' : ''}`} />
                  </span>
                  <span className="flex-1 text-left whitespace-nowrap truncate">{group.label}</span>
                  {group.badge && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-primary-500/20 text-primary-400 rounded-md">
                      {group.badge}
                    </span>
                  )}
                  {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-400" />}
                </Link>
              </div>
            );
          }

          return (
            <div key={group.label} className="group/menu">
              <button
                onClick={() => toggleGroup(group.label)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-foreground-500 transition-all duration-200 cursor-pointer hover:bg-background-200/60"
              >
                <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-300 group-hover/menu:shadow-[0_0_10px_rgba(var(--primary-rgb),0.2)]">
                  <i className={`${group.icon} text-sm transition-all duration-200`} />
                </span>
                <>
                  <span className="flex-1 text-left uppercase tracking-wider">{group.label}</span>
                  {group.badge && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-primary-500/20 text-primary-400 rounded-md">
                      {group.badge}
                    </span>
                  )}
                  <i className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${isExpanded ? '' : '-rotate-90'}`} />
                </>
              </button>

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
                        {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-400" />}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer — User Profile Card (Borderless Clean Box & Dynamic Plan) */}
      <div className="border-t border-background-200/60 p-3 flex-shrink-0 bg-background-50">
        <div ref={profileRef} className="relative">
          {!isEffectiveCollapsed ? (
            <div
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center justify-between p-2.5 rounded-xl bg-background-100/50 hover:bg-background-200/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500/30 to-accent-500/20 flex items-center justify-center text-xs font-bold text-primary-400 flex-shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground-100 truncate">{displayName}</p>
                  <p className="text-[11px] text-foreground-500 truncate flex items-center gap-1.5 mt-0.5">
                    <span>{planText}</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider bg-primary-500/15 text-primary-400">
                      {currentRole}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="w-6 h-6 rounded-lg flex items-center justify-center text-foreground-500 group-hover:text-foreground-200 transition-colors"
              >
                <i className="ri-more-2-fill text-sm" />
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500/30 to-accent-500/20 flex items-center justify-center text-xs font-bold text-primary-400 hover:scale-105 transition-all cursor-pointer shadow-xs"
                title={displayName}
              >
                {userInitials}
              </button>
            </div>
          )}

          {/* Profile Menu Popover */}
          {profileOpen && (
            <div className={`absolute bottom-full mb-2 ${isEffectiveCollapsed ? 'left-12' : 'left-0 right-0'} w-56 glass-card p-2 animate-slide-up z-50 shadow-2xl`}>
              <div className="px-3 py-2 border-b border-background-200 mb-1">
                <p className="text-sm font-semibold text-foreground-100">{displayName}</p>
                <p className="text-xs text-foreground-500 truncate">{userEmail || 'user@solidstrategy.com'}</p>
              </div>
              {[
                { label: 'Profile', icon: 'ri-user-3-line', path: '/app/settings/profile' },
                { label: 'Billing', icon: 'ri-bank-card-line', path: '/app/settings/billing' },
                { label: 'Settings', icon: 'ri-settings-4-line', path: '/app/settings/profile' },
                { label: 'Help Center', icon: 'ri-question-line', path: '#' },
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-foreground-400 hover:text-foreground-200 hover:bg-background-200/50 transition-all"
                >
                  <i className={`${item.icon} text-sm`} />
                  {item.label}
                </Link>
              ))}
              <div className="border-t border-background-200 mt-1 pt-1">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-danger-400 hover:bg-background-200/50 transition-all cursor-pointer text-left"
                >
                  <i className="ri-logout-box-line text-sm" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}