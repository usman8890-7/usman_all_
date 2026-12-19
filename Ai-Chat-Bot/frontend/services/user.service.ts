import { getDb, saveDb } from '../mocks/db';
import { User, UserRole, UserStatus } from '../types';

export class UserService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getUsers(search?: string, role?: string, status?: string): Promise<User[]> {
    await this.delay();
    const db = getDb();
    let list = db.users;

    if (role && role !== 'All') {
      list = list.filter((u) => u.role === role.toLowerCase());
    }
    if (status && status !== 'All') {
      list = list.filter((u) => u.status === status.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((u) => 
        u.name.toLowerCase().includes(q) || 
        u.email.toLowerCase().includes(q)
      );
    }

    return list;
  }

  static async updateUser(id: string, updates: Partial<User>): Promise<User> {
    await this.delay(200);
    const db = getDb();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('User not found');

    const updatedUser = {
      ...db.users[idx],
      ...updates
    };
    db.users[idx] = updatedUser;
    saveDb(db);
    return updatedUser;
  }

  static async deleteUser(id: string): Promise<void> {
    await this.delay(200);
    const db = getDb();
    db.users = db.users.filter((u) => u.id !== id);
    saveDb(db);
  }

  static async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.delay(400);
    if (currentPassword.length < 6 || newPassword.length < 6) {
      throw new Error('Passwords must be at least 6 characters long');
    }
    // Simulate updating password successfully
  }
}
