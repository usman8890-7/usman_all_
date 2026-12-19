import { getDb, saveDb } from '../mocks/db';
import { FAQItem } from '../types';

export class FAQService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getFAQs(
    search?: string,
    category?: string,
    page: number = 1,
    limit: number = 5
  ): Promise<{ data: FAQItem[]; total: number; totalPages: number }> {
    await this.delay();
    const db = getDb();
    let list = db.faqs;

    if (category && category !== 'All') {
      list = list.filter((f) => f.category === category);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((f) => 
        f.question.toLowerCase().includes(q) || 
        f.answer.toLowerCase().includes(q)
      );
    }

    const total = list.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, total, totalPages };
  }

  static async createFAQ(faq: Omit<FAQItem, 'id' | 'updatedAt'>): Promise<FAQItem> {
    await this.delay(200);
    const db = getDb();
    const newFaq: FAQItem = {
      ...faq,
      id: `faq-${Date.now()}`,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    db.faqs.unshift(newFaq);
    saveDb(db);
    return newFaq;
  }

  static async updateFAQ(id: string, updates: Partial<FAQItem>): Promise<FAQItem> {
    await this.delay(200);
    const db = getDb();
    const idx = db.faqs.findIndex((f) => f.id === id);
    if (idx === -1) throw new Error('FAQ item not found');

    const updated = {
      ...db.faqs[idx],
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    } as FAQItem;

    db.faqs[idx] = updated;
    saveDb(db);
    return updated;
  }

  static async deleteFAQ(id: string): Promise<void> {
    await this.delay(100);
    const db = getDb();
    db.faqs = db.faqs.filter((f) => f.id !== id);
    saveDb(db);
  }

  static async bulkDelete(ids: string[]): Promise<void> {
    await this.delay(300);
    const db = getDb();
    db.faqs = db.faqs.filter((f) => !ids.includes(f.id));
    saveDb(db);
  }
}
