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

export default function DashboardPage() {
  return (
    <AppLayout>
      <div className="space-y-4 pb-8">
        <section className="animate-slide-up" style={{ animationDelay: '0ms' }}>
          <HeaderSection />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '60ms' }}>
          <MetricCards />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '100ms' }}>
          <LiveTicker />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '140ms' }}>
          <MainChart />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '160ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <ExchangeBalances />
            <MarketSentiment />
            <div className="flex flex-col gap-4">
              <AiPredictions />
              <TopMovers />
            </div>
          </div>
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '220ms' }}>
          <RunningBotsTable />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '260ms' }}>
          <RecentTradesTable />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '300ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <AssetAllocation />
            <ActivityFeed />
          </div>
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '340ms' }}>
          <OpenOrders />
        </section>

        <section className="animate-slide-up" style={{ animationDelay: '380ms' }}>
          <PerformanceMeters />
        </section>
      </div>
    </AppLayout>
  );
}