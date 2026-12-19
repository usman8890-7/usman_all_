import { getDb, saveDb } from '../mocks/db';
import { Article } from '../types';

export class KnowledgeService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getArticles(
    search?: string, 
    category?: string, 
    status?: string,
    page: number = 1,
    limit: number = 5
  ): Promise<{ data: Article[]; total: number; totalPages: number }> {
    await this.delay();
    const db = getDb();
    let list = db.articles;

    if (category && category !== 'All') {
      list = list.filter((a) => a.category === category);
    }
    if (status && status !== 'All') {
      list = list.filter((a) => a.status === status.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((a) => 
        a.title.toLowerCase().includes(q) || 
        a.content.toLowerCase().includes(q) ||
        a.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    const total = list.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, total, totalPages };
  }

  static async getArticle(id: string): Promise<Article | null> {
    await this.delay(100);
    const db = getDb();
    const article = db.articles.find((a) => a.id === id);
    return article || null;
  }

  static async createArticle(article: Omit<Article, 'id' | 'updatedAt'>): Promise<Article> {
    await this.delay(300);
    const db = getDb();
    const newArticle: Article = {
      ...article,
      id: `art-${Date.now()}`,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    db.articles.unshift(newArticle);
    db.stats.docsCount += 1;
    saveDb(db);
    return newArticle;
  }

  static async updateArticle(id: string, updates: Partial<Article>): Promise<Article> {
    await this.delay(300);
    const db = getDb();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Article not found');

    const updated = {
      ...db.articles[idx],
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    } as Article;

    db.articles[idx] = updated;
    saveDb(db);
    return updated;
  }

  static async deleteArticle(id: string): Promise<void> {
    await this.delay(200);
    const db = getDb();
    db.articles = db.articles.filter((a) => a.id !== id);
    db.stats.docsCount = Math.max(0, db.stats.docsCount - 1);
    saveDb(db);
  }
}
