import { getDb, saveDb } from '../mocks/db';
import { TrainingJob } from '../types';

export class TrainingService {
  private static delay = (ms: number = 300) => new Promise((resolve) => setTimeout(resolve, ms));

  static async getJobs(): Promise<TrainingJob[]> {
    await this.delay();
    const db = getDb();
    return db.trainingJobs;
  }

  static async addTrainingJob(name: string): Promise<TrainingJob> {
    await this.delay(150);
    const db = getDb();
    
    const newJob: TrainingJob = {
      id: `job-${Date.now()}`,
      name,
      status: 'queued',
      progress: 0,
      epochs: 5,
      logs: ['Preparing workspace...', 'Loading pre-trained base checkpoints...'],
      createdAt: 'Just now'
    };

    db.trainingJobs.unshift(newJob);
    saveDb(db);
    return newJob;
  }

  static async updateJobStatus(id: string, updates: Partial<TrainingJob>): Promise<TrainingJob> {
    const db = getDb();
    const idx = db.trainingJobs.findIndex((j) => j.id === id);
    if (idx === -1) throw new Error('Job not found');

    const updated = {
      ...db.trainingJobs[idx],
      ...updates
    };
    db.trainingJobs[idx] = updated;
    saveDb(db);
    return updated;
  }

  static async deleteJob(id: string): Promise<void> {
    await this.delay(100);
    const db = getDb();
    db.trainingJobs = db.trainingJobs.filter((j) => j.id !== id);
    saveDb(db);
  }
}
