import AppLayout from '@/components/feature/AppLayout';
import HeaderSection from './components/HeaderSection';
import MetricCards from './components/MetricCards';
import LiveTicker from './components/LiveTicker';
import MainChart from './components/MainChart';
import MarketSentiment from './components/MarketSentiment';
import AiPredictions from './components/AiPredictions';
import TopMovers from './components/TopMovers';
import RunningBotsTable from './components/RunningBotsTable';
import RecentTradesTable from './components/RecentTradesTable';
import AssetAllocation from './components/AssetAllocation';
import ActivityFeed from './components/ActivityFeed';
import OpenOrders from './components/OpenOrders';
import PerformanceMeters from './components/PerformanceMeters';
import ExchangeBalances from './components/ExchangeBalances';
import { getUserPlanState } from '@/hooks/useUserPlan';
import { useNavigate } from 'react-router-dom';

/** Upgrade banner — shown only for free/trial users */
function UpgradeBanner() {
  const navigate = useNavigate();
  const { currentPlan, isLoggedIn } = getUserPlanState();

  if (!isLoggedIn) return null;
  if (currentPlan !== 'free' && currentPlan !== 'trial') return null;

  const isTrial = currentPlan === 'trial';

  return (
    <div className="rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap"
      style={{ background: 'oklch(var(--primary-500)/0.06)', border: '1px solid oklch(var(--primary-500)/0.18)' }}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'oklch(var(--primary-500)/0.12)' }}>
          <i className="ri-rocket-2-line text-primary-400" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-foreground-50">
            {isTrial ? '14-Day Trial Active — Upgrade for full access' : 'You\'re on the Free Plan'}
          </p>
          <p className="text-[11px] text-foreground-400 mt-0.5">
            {isTrial
              ? 'Unlock all features permanently by upgrading to a paid plan.'
              : 'Upgrade to unlock live trading, AI builder, copy trading & more.'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/plans')}
          className="px-4 py-2 rounded-full text-[12px] font-bold border border-primary-500/30 text-primary-500 dark:text-primary-400 bg-background-50 dark:bg-background-100 hover:bg-background-100 dark:hover:bg-background-200/60 shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center gap-1.5"
        >
          <span>Explore Plans</span>
          <i className="ri-arrow-right-line text-xs" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/app/checkout?plan=pro&cycle=1y')}
          className="px-5 py-2 rounded-full text-[12px] font-extrabold bg-primary-500 hover:bg-primary-600 text-white transition-all cursor-pointer shadow-md shadow-primary-500/20 flex items-center gap-1.5"
        >
          <span>Upgrade Now</span>
          <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>
    </div>
  );
}


export default function DashboardPage() {
  return (
    <AppLayout>
      <div className="space-y-4 pb-8">
        <section className="animate-slide-up" style={{ animationDelay: '0ms' }}>
          <UpgradeBanner />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '0ms' }}>
          <HeaderSection />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '60ms' }}>
          <MetricCards />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '100ms' }}>
          <LiveTicker />
        </section>

        {/* Row 1: DefiBotX Profit Chart + Recent Trades */}
        <section className="animate-slide-up" style={{ animationDelay: '140ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
              <MainChart />
            </div>
            <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
              <RecentTradesTable />
            </div>
          </div>
        </section>

        {/* Row 2: DefiBotX Top Performing Bots + Wallet Overview */}
        <section className="animate-slide-up" style={{ animationDelay: '180ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
              <RunningBotsTable />
            </div>
            <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
              <ExchangeBalances />
            </div>
          </div>
        </section>

        {/* Row 3: Market Intelligence 3 Columns */}
        <section className="animate-slide-up" style={{ animationDelay: '220ms' }}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <MarketSentiment />
            <AiPredictions />
            <TopMovers />
          </div>
        </section>

        {/* Row 4: Portfolio Allocation & Recent Activity */}
        <section className="animate-slide-up" style={{ animationDelay: '260ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <AssetAllocation />
            <ActivityFeed />
          </div>
        </section>

        {/* Row 5: Open Orders */}
        <section className="animate-slide-up" style={{ animationDelay: '300ms' }}>
          <OpenOrders />
        </section>

        {/* Row 6: Performance Metrics */}
        <section className="animate-slide-up" style={{ animationDelay: '340ms' }}>
          <PerformanceMeters />
        </section>
      </div>
    </AppLayout>
  );
}