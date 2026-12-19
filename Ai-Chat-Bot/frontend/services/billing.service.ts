import { getDb, saveDb } from '../mocks/db';
import { BillingDetails, Invoice } from '../types';

export class BillingService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getBillingDetails(): Promise<BillingDetails> {
    await this.delay(100);
    const db = getDb();
    return db.billing;
  }

  static async updatePlan(planName: 'Free' | 'Pro' | 'Enterprise', billingPeriod: 'monthly' | 'yearly'): Promise<BillingDetails> {
    await this.delay(400);
    const db = getDb();
    
    let price = 0;
    if (planName === 'Pro') price = billingPeriod === 'monthly' ? 49 : 39;
    else if (planName === 'Enterprise') price = 999; // Mock enterprise price

    db.billing.planName = planName;
    db.billing.price = price;
    db.billing.billingPeriod = billingPeriod;
    db.billing.nextBillingDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    // Adjust usage limits
    if (planName === 'Free') {
      db.billing.usage.agents.limit = 1;
      db.billing.usage.crawls.limit = 100;
      db.billing.usage.queries.limit = 500;
    } else if (planName === 'Pro') {
      db.billing.usage.agents.limit = 10;
      db.billing.usage.crawls.limit = 2500;
      db.billing.usage.queries.limit = 50000;
    } else {
      db.billing.usage.agents.limit = 9999;
      db.billing.usage.crawls.limit = 99999;
      db.billing.usage.queries.limit = 999999;
    }

    // Add new mock invoice
    const newInvoice: Invoice = {
      id: `inv-${Math.floor(Math.random() * 1000) + 1000}`,
      date: new Date().toISOString().split('T')[0],
      amount: price,
      status: 'paid',
      downloadUrl: '#'
    };
    db.billing.invoices.unshift(newInvoice);

    saveDb(db);
    return db.billing;
  }

  static async cancelSubscription(): Promise<BillingDetails> {
    await this.delay(300);
    const db = getDb();
    db.billing.planName = 'Free';
    db.billing.price = 0;
    db.billing.usage.agents.limit = 1;
    db.billing.usage.crawls.limit = 100;
    db.billing.usage.queries.limit = 500;
    saveDb(db);
    return db.billing;
  }
}
