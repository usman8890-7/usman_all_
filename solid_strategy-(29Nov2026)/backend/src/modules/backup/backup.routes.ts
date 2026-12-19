import { Router, Request, Response } from 'express';
import { backupService } from '../../services/backup.service.js';

const router = Router();

// GET /api/backup/list - Returns all available backup snapshots
router.get('/list', (_req: Request, res: Response) => {
  try {
    const list = backupService.listBackups();
    return res.json({
      success: true,
      total: list.length,
      backups: list,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/backup/now - Manually triggers an immediate snapshot
router.post('/now', async (req: Request, res: Response) => {
  try {
    const tag = (req.body?.tag || 'manual') as 'hourly' | 'daily' | 'manual';
    const manifest = await backupService.createSnapshot(tag);
    return res.json({
      success: true,
      message: `Snapshot '${manifest.backupId}' created successfully.`,
      manifest,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/backup/restore - Restores state from a specific snapshot
router.post('/restore', async (req: Request, res: Response) => {
  try {
    const { backupId } = req.body || {};
    if (!backupId) {
      return res.status(400).json({ success: false, error: 'backupId is required' });
    }
    const result = await backupService.restoreBackup(backupId);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
