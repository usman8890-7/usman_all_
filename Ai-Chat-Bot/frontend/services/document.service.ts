import { getDb, saveDb } from '../mocks/db';
import { DocItem } from '../types';

export class DocumentService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getDocuments(search?: string, type?: string): Promise<DocItem[]> {
    await this.delay();
    const db = getDb();
    let list = db.documents;

    if (type && type !== 'All') {
      if (type === 'PDF') {
        list = list.filter((d) => d.name.toLowerCase().endsWith('.pdf'));
      } else if (type === 'CSV/Excel') {
        list = list.filter((d) => ['.csv', '.xlsx', '.xls'].some(ext => d.name.toLowerCase().endsWith(ext)));
      } else if (type === 'Text/Markdown') {
        list = list.filter((d) => ['.txt', '.md'].some(ext => d.name.toLowerCase().endsWith(ext)));
      } else if (type === 'Word') {
        list = list.filter((d) => d.name.toLowerCase().endsWith('.docx'));
      }
    }

    if (search) {
      const q = search.toLowerCase();
      list = list.filter((d) => d.name.toLowerCase().includes(q));
    }

    return list;
  }

  static async initiateUpload(name: string, size: number, type: string): Promise<DocItem> {
    await this.delay(100);
    const db = getDb();
    
    const newDoc: DocItem = {
      id: `doc-${Date.now()}`,
      name,
      size,
      type,
      status: 'uploaded',
      progress: 0,
      updatedAt: 'Just now'
    };

    db.documents.unshift(newDoc);
    saveDb(db);
    return newDoc;
  }

  static async updateProgress(id: string, progress: number, status: DocItem['status']): Promise<DocItem> {
    const db = getDb();
    const doc = db.documents.find((d) => d.id === id);
    if (!doc) throw new Error('Document not found');
    
    doc.progress = progress;
    doc.status = status;
    
    if (status === 'indexed') {
      db.stats.docsCount += 1;
    }
    
    saveDb(db);
    return doc;
  }

  static async deleteDocument(id: string): Promise<void> {
    await this.delay(200);
    const db = getDb();
    db.documents = db.documents.filter((d) => d.id !== id);
    db.stats.docsCount = Math.max(0, db.stats.docsCount - 1);
    saveDb(db);
  }
}
