import { getDb } from '../mocks/db';
import { SystemStats } from '../types';

export class AnalyticsService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getStats(): Promise<SystemStats> {
    await this.delay(100);
    const db = getDb();
    return db.stats;
  }

  static async getSeriesData(range: '7d' | '30d' | '90d'): Promise<any[]> {
    await this.delay(200);
    
    // Static charts dataset corresponding to periods
    const analyticsData = {
      '7d': [
        { name: 'Mon', Visitors: 1400, Messages: 2400, CSAT: 85, Accuracy: 91 },
        { name: 'Tue', Visitors: 2100, Messages: 3800, CSAT: 88, Accuracy: 93 },
        { name: 'Wed', Visitors: 1800, Messages: 3100, CSAT: 87, Accuracy: 92 },
        { name: 'Thu', Visitors: 2400, Messages: 4800, CSAT: 91, Accuracy: 94 },
        { name: 'Fri', Visitors: 2800, Messages: 5900, CSAT: 92, Accuracy: 95 },
        { name: 'Sat', Visitors: 1900, Messages: 4100, CSAT: 90, Accuracy: 94 },
        { name: 'Sun', Visitors: 2200, Messages: 4900, CSAT: 91, Accuracy: 96 },
      ],
      '30d': [
        { name: 'W1', Visitors: 7200, Messages: 14000, CSAT: 86, Accuracy: 92 },
        { name: 'W2', Visitors: 9100, Messages: 18900, CSAT: 89, Accuracy: 94 },
        { name: 'W3', Visitors: 8500, Messages: 16500, CSAT: 88, Accuracy: 93 },
        { name: 'W4', Visitors: 11000, Messages: 23200, CSAT: 91, Accuracy: 95 },
      ],
      '90d': [
        { name: 'Month 1', Visitors: 24000, Messages: 54000, CSAT: 85, Accuracy: 91 },
        { name: 'Month 2', Visitors: 32000, Messages: 72000, CSAT: 89, Accuracy: 93 },
        { name: 'Month 3', Visitors: 41000, Messages: 95000, CSAT: 91, Accuracy: 95 },
      ],
    };

    return analyticsData[range] || analyticsData['7d'];
  }

  static async getCategoryBreakdown(): Promise<any[]> {
    await this.delay(100);
    return [
      { name: 'Developer APIs', count: 18400, pct: 45, color: 'bg-blue-500' },
      { name: 'General Support', count: 12200, pct: 30, color: 'bg-purple-500' },
      { name: 'Billing/Subscriptions', count: 6100, pct: 15, color: 'bg-cyan-500' },
      { name: 'Integrations Errors', count: 4100, pct: 10, color: 'bg-rose-500' },
    ];
  }
}
