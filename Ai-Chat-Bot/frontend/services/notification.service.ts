import { getDb, saveDb } from '../mocks/db';
import { NotificationItem } from '../types';

export class NotificationService {
  private static delay = (ms: number = 200) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getNotifications(): Promise<NotificationItem[]> {
    await this.delay(50);
    const db = getDb();
    return db.notifications;
  }

  static async markAsRead(id: string): Promise<NotificationItem[]> {
    await this.delay(50);
    const db = getDb();
    db.notifications = db.notifications.map((n) => 
      n.id === id ? { ...n, read: true } : n
    );
    saveDb(db);
    return db.notifications;
  }

  static async markAllAsRead(): Promise<NotificationItem[]> {
    await this.delay(100);
    const db = getDb();
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
    saveDb(db);
    return db.notifications;
  }

  static async deleteNotification(id: string): Promise<NotificationItem[]> {
    await this.delay(50);
    const db = getDb();
    db.notifications = db.notifications.filter((n) => n.id !== id);
    saveDb(db);
    return db.notifications;
  }
}
