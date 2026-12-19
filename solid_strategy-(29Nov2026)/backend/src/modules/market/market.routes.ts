import { Router, Request, Response } from 'express';
import { marketService } from './market.service.js';

const router = Router();

// GET /api/market/global (or /overview) - Real-time global market metrics & sentiment
router.get(['/global', '/overview'], async (_req: Request, res: Response) => {
  try {
    const data = await marketService.getGlobalOverview();
    res.json({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch global market overview',
    });
  }
});

// GET /api/market/sentiment - Real-time crypto fear and greed index
router.get('/sentiment', async (_req: Request, res: Response) => {
  try {
    const data = await marketService.getFearAndGreed();
    res.json({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch market sentiment',
    });
  }
});

// GET /api/market/news - Real-time live breaking crypto news stream
router.get('/news', async (_req: Request, res: Response) => {
  try {
    const news = await marketService.getLiveNews();
    res.json({
      success: true,
      count: news.length,
      data: news,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch live crypto news',
    });
  }
});

export default router;
