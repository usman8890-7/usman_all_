import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import AuthGuard from '@/components/auth/AuthGuard';
import RoleGuard from '@/components/auth/RoleGuard';

const withAuth = (element: React.ReactNode) => <AuthGuard>{element}</AuthGuard>;
const withAdmin = (element: React.ReactNode) => (
  <AuthGuard>
    <RoleGuard allowedRoles={['OWNER', 'ADMIN']}>{element}</RoleGuard>
  </AuthGuard>
);
const withTrader = (element: React.ReactNode) => (
  <AuthGuard>
    <RoleGuard allowedRoles={['OWNER', 'ADMIN', 'TRADER']}>{element}</RoleGuard>
  </AuthGuard>
);

// Core App Pages (Eagerly Imported for 0ms Instant Sidebar Navigation without Spinner)
import DashboardPage from '@/pages/app/dashboard/page';
import MarketsPage from '@/pages/app/markets/page';
import SignalsPage from '@/pages/app/markets/signals/page';
import StrategiesPage from '@/pages/app/trading/strategies/page';
import BotsPage from '@/pages/app/trading/bots/page';
import PortfolioPage from '@/pages/app/trading/portfolio/page';
import OrdersPage from '@/pages/app/trading/orders/page';
import PositionsPage from '@/pages/app/trading/positions/page';
import WalletOverviewPage from '@/pages/app/wallet/overview/page';
import AssetsPage from '@/pages/app/wallet/assets/page';
import APIKeysPage from '@/pages/app/exchange/api-keys/page';
import ConnectionsPage from '@/pages/app/exchange/connections/page';

// Secondary Pages (Lazy Loaded)
const Home = lazy(() => import('@/pages/home/page'));
const StandalonePlansPage = lazy(() => import('@/pages/plans/page'));
const LoginPage = lazy(() => import('@/pages/auth/login/page'));
const RegisterPage = lazy(() => import('@/pages/auth/register/page'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/forgot-password/page'));
const OTPPage = lazy(() => import('@/pages/auth/otp/page'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/reset-password/page'));
const TwoFactorPage = lazy(() => import('@/pages/auth/two-factor/page'));
const TrialPage = lazy(() => import('@/pages/auth/trial/page'));
const StandaloneSubscribePage = lazy(() => import('@/pages/auth/subscribe/page'));
const StandaloneSubscribeSuccessPage = lazy(() => import('@/pages/auth/subscribe/success'));

// Analytics
const PerformancePage = lazy(() => import('@/pages/app/analytics/performance/page'));
const PnLPage = lazy(() => import('@/pages/app/analytics/pnl/page'));
const RiskPage = lazy(() => import('@/pages/app/analytics/risk/page'));
const JournalPage = lazy(() => import('@/pages/app/analytics/journal/page'));

// AI
const AIAssistantPage = lazy(() => import('@/pages/app/ai/assistant/page'));
const AIStrategyBuilderPage = lazy(() => import('@/pages/app/ai/strategy-builder/page'));
const VisualStrategyBuilderPage = lazy(() => import('@/pages/app/ai/visual-builder/page'));
const BacktestingPage = lazy(() => import('@/pages/app/ai/backtesting/page'));
const InsightsPage = lazy(() => import('@/pages/app/ai/insights/page'));

// Automation
const TasksPage = lazy(() => import('@/pages/app/automation/tasks/page'));
const AlertsPage = lazy(() => import('@/pages/app/automation/alerts/page'));
const NotificationsPage = lazy(() => import('@/pages/app/automation/notifications/page'));
const WebhooksPage = lazy(() => import('@/pages/app/automation/webhooks/page'));

// Wallet (Secondary)
const TransfersPage = lazy(() => import('@/pages/app/wallet/transfers/page'));
const StakingPage = lazy(() => import('@/pages/app/wallet/staking/page'));

// Community
const MarketplacePage = lazy(() => import('@/pages/app/community/marketplace/page'));
const MarketplaceDetailPage = lazy(() => import('@/pages/app/community/marketplace/detail/page'));
const LeaderboardPage = lazy(() => import('@/pages/app/community/leaderboard/page'));
const CopyTradingPage = lazy(() => import('@/pages/app/community/copy-trading/page'));
const AffiliatePage = lazy(() => import('@/pages/app/community/affiliate/page'));
const ReferralPage = lazy(() => import('@/pages/app/community/referral/page'));

// Settings
const ProfilePage = lazy(() => import('@/pages/app/settings/profile/page'));
const SecurityPage = lazy(() => import('@/pages/app/settings/security/page'));
const BillingPage = lazy(() => import('@/pages/app/settings/billing/page'));
const NotificationsSettingsPage = lazy(() => import('@/pages/app/settings/notifications/page'));
const AppearancePage = lazy(() => import('@/pages/app/settings/appearance/page'));
const TeamPage = lazy(() => import('@/pages/app/settings/team/page'));
const APIManagementPage = lazy(() => import('@/pages/app/settings/api/page'));
const LogsPage = lazy(() => import('@/pages/app/settings/logs/page'));
const PromoCodesPage = lazy(() => import('@/pages/app/settings/promo-codes/page'));

// Admin
const AdminDashboardPage = lazy(() => import('@/pages/app/admin/dashboard/page'));
const AdminOffersPage = lazy(() => import('@/pages/app/admin/offers/page'));
const AdminUsersPage = lazy(() => import('@/pages/app/admin/users/page'));
const AdminTradingPage = lazy(() => import('@/pages/app/admin/trading/page'));

// Email Templates
const EmailsHubPage = lazy(() => import('@/pages/emails/page'));
const EmailTemplatePage = lazy(() => import('@/pages/emails/template-page'));

// Legal Pages
const LegalCenterPage = lazy(() => import('@/pages/legal/LegalCenterPage'));
const PrivacyPolicyPage = lazy(() => import('@/pages/legal/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('@/pages/legal/TermsOfServicePage'));
const CookiePolicyPage = lazy(() => import('@/pages/legal/CookiePolicyPage'));
const RiskDisclaimerPage = lazy(() => import('@/pages/legal/RiskDisclaimerPage'));
const SecurityPolicyPage = lazy(() => import('@/pages/legal/SecurityPolicyPage'));
const NonCustodialGuaranteePage = lazy(() => import('@/pages/legal/NonCustodialGuaranteePage'));
const AITermsPage = lazy(() => import('@/pages/legal/AITermsPage'));
const ExecutionSLAPage = lazy(() => import('@/pages/legal/ExecutionSLAPage'));
const BacktestLimitsPage = lazy(() => import('@/pages/legal/BacktestLimitsPage'));
const MarketplaceAgreementPage = lazy(() => import('@/pages/legal/MarketplaceAgreementPage'));
const CopyTradingTermsPage = lazy(() => import('@/pages/legal/CopyTradingTermsPage'));
const AffiliateRulesPage = lazy(() => import('@/pages/legal/AffiliateRulesPage'));

// Resources Pages
const DocumentationPage = lazy(() => import('@/pages/resources/DocumentationPage'));
const APIReferencePage = lazy(() => import('@/pages/resources/APIReferencePage'));
const TradingBlogPage = lazy(() => import('@/pages/resources/TradingBlogPage'));
const CommunityForumPage = lazy(() => import('@/pages/resources/CommunityForumPage'));
const HelpCenterPage = lazy(() => import('@/pages/resources/HelpCenterPage'));
const SupportPage = lazy(() => import('@/pages/resources/SupportPage'));
const RoadmapPage = lazy(() => import('@/pages/resources/RoadmapPage'));
const StatusPage = lazy(() => import('@/pages/resources/StatusPage'));
const WebinarsPage = lazy(() => import('@/pages/resources/WebinarsPage'));

// Company Pages
const AboutUsPage = lazy(() => import('@/pages/company/AboutUsPage'));
const CareersPage = lazy(() => import('@/pages/company/CareersPage'));
const ContactPage = lazy(() => import('@/pages/company/ContactPage'));
const PressKitPage = lazy(() => import('@/pages/company/PressKitPage'));
const PartnersPage = lazy(() => import('@/pages/company/PartnersPage'));

const NotFound = lazy(() => import('@/pages/NotFound'));

const routes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/plans', element: <StandalonePlansPage /> },
  { path: '/auth/login', element: <LoginPage /> },
  { path: '/auth/register', element: <RegisterPage /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/otp', element: <OTPPage /> },
  { path: '/auth/reset-password', element: <ResetPasswordPage /> },
  { path: '/auth/two-factor', element: <TwoFactorPage /> },
  { path: '/auth/trial', element: <TrialPage /> },
  { path: '/auth/onboarding', element: <TrialPage /> },
  { path: '/auth/subscribe', element: <StandaloneSubscribePage /> },
  { path: '/auth/checkout', element: <StandaloneSubscribePage /> },
  { path: '/auth/subscribe/success', element: <StandaloneSubscribeSuccessPage /> },
  { path: '/subscribe', element: <StandaloneSubscribePage /> },

  // Legal Pages & Master Hub
  { path: '/legal', element: <LegalCenterPage /> },
  { path: '/legal/privacy', element: <PrivacyPolicyPage /> },
  { path: '/privacy-policy', element: <PrivacyPolicyPage /> },
  { path: '/legal/terms', element: <TermsOfServicePage /> },
  { path: '/terms-of-service', element: <TermsOfServicePage /> },
  { path: '/legal/cookies', element: <CookiePolicyPage /> },
  { path: '/cookie-policy', element: <CookiePolicyPage /> },
  { path: '/legal/risk', element: <RiskDisclaimerPage /> },
  { path: '/risk-disclaimer', element: <RiskDisclaimerPage /> },
  { path: '/legal/security', element: <SecurityPolicyPage /> },
  { path: '/security-policy', element: <SecurityPolicyPage /> },
  { path: '/legal/non-custodial', element: <NonCustodialGuaranteePage /> },
  { path: '/non-custodial-guarantee', element: <NonCustodialGuaranteePage /> },
  { path: '/legal/ai-terms', element: <AITermsPage /> },
  { path: '/ai-strategy-terms', element: <AITermsPage /> },
  { path: '/legal/execution-sla', element: <ExecutionSLAPage /> },
  { path: '/execution-sla', element: <ExecutionSLAPage /> },
  { path: '/legal/backtest-limits', element: <BacktestLimitsPage /> },
  { path: '/backtest-limits', element: <BacktestLimitsPage /> },
  { path: '/legal/marketplace-agreement', element: <MarketplaceAgreementPage /> },
  { path: '/marketplace-agreement', element: <MarketplaceAgreementPage /> },
  { path: '/legal/copy-trading-terms', element: <CopyTradingTermsPage /> },
  { path: '/copy-trading-terms', element: <CopyTradingTermsPage /> },
  { path: '/legal/affiliate-rules', element: <AffiliateRulesPage /> },
  { path: '/affiliate-rules', element: <AffiliateRulesPage /> },

  // Resources Pages
  { path: '/resources/docs', element: <DocumentationPage /> },
  { path: '/resources/api-reference', element: <APIReferencePage /> },
  { path: '/resources/blog', element: <TradingBlogPage /> },
  { path: '/resources/community', element: <CommunityForumPage /> },
  { path: '/resources/help-center', element: <HelpCenterPage /> },
  { path: '/resources/support', element: <SupportPage /> },
  { path: '/support', element: <SupportPage /> },
  { path: '/resources/roadmap', element: <RoadmapPage /> },
  { path: '/resources/status', element: <StatusPage /> },
  { path: '/resources/webinars', element: <WebinarsPage /> },

  // Company Pages
  { path: '/company/about', element: <AboutUsPage /> },
  { path: '/company/careers', element: <CareersPage /> },
  { path: '/company/contact', element: <ContactPage /> },
  { path: '/contact', element: <ContactPage /> },
  { path: '/company/press-kit', element: <PressKitPage /> },
  { path: '/company/partners', element: <PartnersPage /> },

  // Dashboard
  { path: '/app/dashboard', element: withAuth(<DashboardPage />) },

  // Markets
  { path: '/app/markets', element: withAuth(<MarketsPage />) },
  { path: '/app/markets/signals', element: withAuth(<SignalsPage />) },

  // Trading (Requires TRADER, ADMIN, or OWNER)
  { path: '/app/trading/strategies', element: withTrader(<StrategiesPage />) },
  { path: '/app/trading/bots', element: withTrader(<BotsPage />) },
  { path: '/app/trading/portfolio', element: withTrader(<PortfolioPage />) },
  { path: '/app/trading/orders', element: withTrader(<OrdersPage />) },
  { path: '/app/trading/positions', element: withTrader(<PositionsPage />) },

  // Analytics
  { path: '/app/analytics/performance', element: withAuth(<PerformancePage />) },
  { path: '/app/analytics/pnl', element: withAuth(<PnLPage />) },
  { path: '/app/analytics/risk', element: withAuth(<RiskPage />) },
  { path: '/app/analytics/journal', element: withAuth(<JournalPage />) },

  // AI
  { path: '/app/ai/assistant', element: withAuth(<AIAssistantPage />) },
  { path: '/app/ai/strategy-builder', element: withTrader(<AIStrategyBuilderPage />) },
  { path: '/app/ai/visual-builder', element: withTrader(<VisualStrategyBuilderPage />) },
  { path: '/app/ai/backtesting', element: withTrader(<BacktestingPage />) },
  { path: '/app/ai/insights', element: withAuth(<InsightsPage />) },

  // Automation
  { path: '/app/automation/tasks', element: withTrader(<TasksPage />) },
  { path: '/app/automation/alerts', element: withTrader(<AlertsPage />) },
  { path: '/app/automation/notifications', element: withAuth(<NotificationsPage />) },
  { path: '/app/automation/webhooks', element: withTrader(<WebhooksPage />) },

  // Wallet
  { path: '/app/wallet/overview', element: withTrader(<WalletOverviewPage />) },
  { path: '/app/wallet/assets', element: withTrader(<AssetsPage />) },
  { path: '/app/wallet/transfers', element: withTrader(<TransfersPage />) },
  { path: '/app/wallet/staking', element: withTrader(<StakingPage />) },

  // Exchange
  { path: '/app/exchange', element: withTrader(<APIKeysPage />) },
  { path: '/app/exchange/api-keys', element: withTrader(<APIKeysPage />) },
  { path: '/app/exchange/connections', element: withTrader(<ConnectionsPage />) },

  // Community
  { path: '/app/community/marketplace', element: withAuth(<MarketplacePage />) },
  { path: '/app/community/marketplace/detail', element: withAuth(<MarketplaceDetailPage />) },
  { path: '/app/community/leaderboard', element: withAuth(<LeaderboardPage />) },
  { path: '/app/community/copy-trading', element: withTrader(<CopyTradingPage />) },
  { path: '/app/community/affiliate', element: withAuth(<AffiliatePage />) },
  { path: '/app/community/referral', element: withAuth(<ReferralPage />) },

  // Admin (Strictly Restricted to OWNER & ADMIN)
  { path: '/app/admin/dashboard', element: withAdmin(<AdminDashboardPage />) },
  { path: '/app/admin/offers', element: withAdmin(<AdminOffersPage />) },
  { path: '/app/admin/users', element: withAdmin(<AdminUsersPage />) },
  { path: '/app/admin/trading', element: withAdmin(<AdminTradingPage />) },

  // Settings
  { path: '/app/settings/profile', element: withAuth(<ProfilePage />) },
  { path: '/app/settings/security', element: withAuth(<SecurityPage />) },
  { path: '/app/settings/billing', element: withAuth(<BillingPage />) },
  { path: '/app/settings/notifications', element: withAuth(<NotificationsSettingsPage />) },
  { path: '/app/settings/appearance', element: withAuth(<AppearancePage />) },
  { path: '/app/settings/workspace', element: withAuth(<AppearancePage />) },
  { path: '/app/settings/team', element: withAdmin(<TeamPage />) },
  { path: '/app/settings/api', element: withTrader(<APIManagementPage />) },
  { path: '/app/settings/logs', element: withAdmin(<LogsPage />) },
  { path: '/app/settings/promo-codes', element: withAdmin(<PromoCodesPage />) },

  // Standalone Subscription & Checkout
  { path: '/app/subscription', element: withAuth(<StandaloneSubscribePage />) },
  { path: '/app/checkout', element: withAuth(<StandaloneSubscribePage />) },
  { path: '/app/checkout/success', element: withAuth(<StandaloneSubscribeSuccessPage />) },
  { path: '/app/checkout/failure', element: withAuth(<StandaloneSubscribePage />) },

  // Email Templates (Admin Only)
  { path: '/emails', element: withAdmin(<EmailsHubPage />) },
  { path: '/emails/:category/:templateId', element: withAdmin(<EmailTemplatePage />) },

  { path: '*', element: <NotFound /> },
];

export default routes;