import { getDb, saveDb } from '../mocks/db';
import { WorkspaceSettings } from '../types';

export class SettingsService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getSettings(): Promise<WorkspaceSettings> {
    await this.delay(100);
    const db = getDb();
    return db.settings;
  }

  static async updateSettings(updates: Partial<WorkspaceSettings>): Promise<WorkspaceSettings> {
    await this.delay(200);
    const db = getDb();
    
    db.settings = {
      ...db.settings,
      ...updates
    };
    saveDb(db);
    return db.settings;
  }

  static async generateApiKey(name: string): Promise<WorkspaceSettings['apiKeyList'][number]> {
    await this.delay(300);
    const db = getDb();
    
    const randomHex = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const newKey = {
      id: `key-${Date.now()}`,
      name,
      key: `ea_live_${randomHex.substring(0, 4)}...${randomHex.substring(12, 16)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };

    db.settings.apiKeyList.push(newKey);
    saveDb(db);
    return newKey;
  }

  static async revokeApiKey(id: string): Promise<void> {
    await this.delay(200);
    const db = getDb();
    db.settings.apiKeyList = db.settings.apiKeyList.filter((k) => k.id !== id);
    saveDb(db);
  }
}
