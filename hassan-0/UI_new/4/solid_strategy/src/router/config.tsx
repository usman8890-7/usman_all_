import type { RouteObject } from 'react-router-dom';
import NotFound from '@/pages/NotFound';
import Home from '@/pages/home/page';
import LoginPage from '@/pages/auth/login/page';
import RegisterPage from '@/pages/auth/register/page';
import ForgotPasswordPage from '@/pages/auth/forgot-password/page';
import OTPPage from '@/pages/auth/otp/page';
import ResetPasswordPage from '@/pages/auth/reset-password/page';
import DashboardPage from '@/pages/app/dashboard/page';

// Markets
import MarketsPage from '@/pages/app/markets/page';
import SignalsPage from '@/pages/app/markets/signals/page';

// Trading
import StrategiesPage from '@/pages/app/trading/strategies/page';
import BotsPage from '@/pages/app/trading/bots/page';
import PortfolioPage from '@/pages/app/trading/portfolio/page';
import OrdersPage from '@/pages/app/trading/orders/page';
import PositionsPage from '@/pages/app/trading/positions/page';

// Analytics
import PerformancePage from '@/pages/app/analytics/performance/page';
import PnLPage from '@/pages/app/analytics/pnl/page';
import RiskPage from '@/pages/app/analytics/risk/page';
import JournalPage from '@/pages/app/analytics/journal/page';

// AI
import AIAssistantPage from '@/pages/app/ai/assistant/page';
import AIStrategyBuilderPage from '@/pages/app/ai/strategy-builder/page';
import VisualStrategyBuilderPage from '@/pages/app/ai/visual-builder/page';
import BacktestingPage from '@/pages/app/ai/backtesting/page';
import InsightsPage from '@/pages/app/ai/insights/page';

// Automation
import TasksPage from '@/pages/app/automation/tasks/page';
import AlertsPage from '@/pages/app/automation/alerts/page';
import NotificationsPage from '@/pages/app/automation/notifications/page';
import WebhooksPage from '@/pages/app/automation/webhooks/page';

// Wallet
import WalletOverviewPage from '@/pages/app/wallet/overview/page';
import AssetsPage from '@/pages/app/wallet/assets/page';
import TransfersPage from '@/pages/app/wallet/transfers/page';
import StakingPage from '@/pages/app/wallet/staking/page';

// Exchange
import APIKeysPage from '@/pages/app/exchange/api-keys/page';
import ConnectionsPage from '@/pages/app/exchange/connections/page';

// Community
import MarketplacePage from '@/pages/app/community/marketplace/page';
import MarketplaceDetailPage from '@/pages/app/community/marketplace/detail/page';
import LeaderboardPage from '@/pages/app/community/leaderboard/page';
import CopyTradingPage from '@/pages/app/community/copy-trading/page';
import AffiliatePage from '@/pages/app/community/affiliate/page';
import ReferralPage from '@/pages/app/community/referral/page';

// Settings
import ProfilePage from '@/pages/app/settings/profile/page';
import SecurityPage from '@/pages/app/settings/security/page';
import BillingPage from '@/pages/app/settings/billing/page';
import WorkspacePage from '@/pages/app/settings/workspace/page';
import TeamPage from '@/pages/app/settings/team/page';
import APIManagementPage from '@/pages/app/settings/api/page';
import LogsPage from '@/pages/app/settings/logs/page';
import PromoCodesPage from '@/pages/app/settings/promo-codes/page';

// Admin
import AdminDashboardPage from '@/pages/app/admin/dashboard/page';
import AdminOffersPage from '@/pages/app/admin/offers/page';
import AdminUsersPage from '@/pages/app/admin/users/page';
import AdminTradingPage from '@/pages/app/admin/trading/page';

import CheckoutPage from '@/pages/app/checkout/page';
import CheckoutSuccessPage from '@/pages/app/checkout/success/page';
import CheckoutFailurePage from '@/pages/app/checkout/failure/page';
import SubscriptionPage from '@/pages/app/subscription/page';
import StandalonePlansPage from '@/pages/plans/page';

// Email Templates
import EmailsHubPage from '@/pages/emails/page';
import EmailTemplatePage from '@/pages/emails/template-page';

const routes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/plans', element: <StandalonePlansPage /> },
  { path: '/auth/login', element: <LoginPage /> },
  { path: '/auth/register', element: <RegisterPage /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/otp', element: <OTPPage /> },
  { path: '/auth/reset-password', element: <ResetPasswordPage /> },

  // Dashboard
  { path: '/app/dashboard', element: <DashboardPage /> },

  // Markets
  { path: '/app/markets', element: <MarketsPage /> },
  { path: '/app/markets/signals', element: <SignalsPage /> },

  // Trading
  { path: '/app/trading/strategies', element: <StrategiesPage /> },
  { path: '/app/trading/bots', element: <BotsPage /> },
  { path: '/app/trading/portfolio', element: <PortfolioPage /> },
  { path: '/app/trading/orders', element: <OrdersPage /> },
  { path: '/app/trading/positions', element: <PositionsPage /> },

  // Analytics
  { path: '/app/analytics/performance', element: <PerformancePage /> },
  { path: '/app/analytics/pnl', element: <PnLPage /> },
  { path: '/app/analytics/risk', element: <RiskPage /> },
  { path: '/app/analytics/journal', element: <JournalPage /> },

  // AI
  { path: '/app/ai/assistant', element: <AIAssistantPage /> },
  { path: '/app/ai/strategy-builder', element: <AIStrategyBuilderPage /> },
  { path: '/app/ai/visual-builder', element: <VisualStrategyBuilderPage /> },
  { path: '/app/ai/backtesting', element: <BacktestingPage /> },
  { path: '/app/ai/insights', element: <InsightsPage /> },

  // Automation
  { path: '/app/automation/tasks', element: <TasksPage /> },
  { path: '/app/automation/alerts', element: <AlertsPage /> },
  { path: '/app/automation/notifications', element: <NotificationsPage /> },
  { path: '/app/automation/webhooks', element: <WebhooksPage /> },

  // Wallet
  { path: '/app/wallet/overview', element: <WalletOverviewPage /> },
  { path: '/app/wallet/assets', element: <AssetsPage /> },
  { path: '/app/wallet/transfers', element: <TransfersPage /> },
  { path: '/app/wallet/staking', element: <StakingPage /> },

  // Exchange
  { path: '/app/exchange/api-keys', element: <APIKeysPage /> },
  { path: '/app/exchange/connections', element: <ConnectionsPage /> },

  // Community
  { path: '/app/community/marketplace', element: <MarketplacePage /> },
  { path: '/app/community/marketplace/:strategyId', element: <MarketplaceDetailPage /> },
  { path: '/app/community/leaderboard', element: <LeaderboardPage /> },
  { path: '/app/community/copy-trading', element: <CopyTradingPage /> },
  { path: '/app/community/affiliate', element: <AffiliatePage /> },
  { path: '/app/community/referral', element: <ReferralPage /> },

  // Admin
  { path: '/app/admin/dashboard', element: <AdminDashboardPage /> },
  { path: '/app/admin/offers', element: <AdminOffersPage /> },
  { path: '/app/admin/users', element: <AdminUsersPage /> },
  { path: '/app/admin/trading', element: <AdminTradingPage /> },

  // Settings
  { path: '/app/settings/profile', element: <ProfilePage /> },
  { path: '/app/settings/security', element: <SecurityPage /> },
  { path: '/app/settings/billing', element: <BillingPage /> },
  { path: '/app/settings/workspace', element: <WorkspacePage /> },
  { path: '/app/settings/team', element: <TeamPage /> },
  { path: '/app/settings/api', element: <APIManagementPage /> },
  { path: '/app/settings/logs', element: <LogsPage /> },
  { path: '/app/settings/promo-codes', element: <PromoCodesPage /> },

  // Subscription
  { path: '/app/subscription', element: <SubscriptionPage /> },

  // Checkout
  { path: '/app/checkout', element: <CheckoutPage /> },
  { path: '/app/checkout/success', element: <CheckoutSuccessPage /> },
  { path: '/app/checkout/failure', element: <CheckoutFailurePage /> },

  // Email Templates
  { path: '/emails', element: <EmailsHubPage /> },
  { path: '/emails/:category/:templateId', element: <EmailTemplatePage /> },

  { path: '*', element: <NotFound /> },
];

export default routes;