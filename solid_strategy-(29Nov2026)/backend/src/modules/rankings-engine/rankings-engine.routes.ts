import { Router } from 'express';
import {
  dedicatedRankingsEngine,
  normalizeExchangeId,
  normalizeMode,
  normalizeTimeframe,
  SUPPORTED_EXCHANGES,
} from './rankings-engine.service.js';
import { masterLogoHarvester } from './logo-harvester.service.js';

const router = Router();

/**
 * GET /api/rankings/all
 * GET /api/rankings/batch
 * Delivers all 9 exchanges pre-ranked in a single unified batch response (0ms latency, zero timeout).
 */
router.get(['/all', '/batch'], (_req, res) => {
  try {
    const data = dedicatedRankingsEngine.getAllExchangesBatch();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      serverTime: Date.now(),
      exchanges: data,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to fetch batch rankings',
    });
  }
});

/**
 * GET /api/rankings/snapshot?exchange=binance&timeframe=24h&mode=gainers
 * Activates the selected exchange and returns ranked market tickers immediately from warm memory.
 */
router.get('/snapshot', async (req, res) => {
  try {
    const exchange = normalizeExchangeId(req.query.exchange as string | undefined);
    const timeframe = normalizeTimeframe(req.query.timeframe as string | undefined);
    const mode = normalizeMode(req.query.mode as string | undefined);
    const exclusive = req.query.exclusive !== 'false';

    const result = await dedicatedRankingsEngine.getSnapshotAsync({
      exchange,
      timeframe,
      mode,
      exclusive,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      exchange: result.exchange,
      timeframe: result.timeframe,
      mode: result.mode,
      wsConnected: result.wsConnected,
      activeClients: result.activeClients,
      serverTime: result.serverTime,
      count: result.data.length,
      top10: result.data.slice(0, 10),
      data: result.data,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to fetch market rankings snapshot',
    });
  }
});

/**
 * POST /api/rankings/activate
 * Immediately switches the exclusive active exchange upstream engine and
 * hibernates the previous exchange.
 */
router.post('/activate', async (req, res) => {
  try {
    const exchange = normalizeExchangeId(req.body?.exchange);
    const timeframe = normalizeTimeframe(req.body?.timeframe);
    const mode = normalizeMode(req.body?.mode);

    const session = dedicatedRankingsEngine.activateExclusive(exchange);
    await session.ensureStarted();

    res.json({
      success: true,
      exchange,
      timeframe,
      mode,
      ...dedicatedRankingsEngine.getStatus(),
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to activate exchange engine',
    });
  }
});

/**
 * GET /api/rankings/status
 * Inspects active vs sleeping exchanges, connected WS clients, logo coverage,
 * and upstream WebSocket health.
 */
router.get('/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    supportedExchanges: SUPPORTED_EXCHANGES,
    ...dedicatedRankingsEngine.getStatus(),
    harvester: masterLogoHarvester.getStatus(),
  });
});

/**
 * GET /api/rankings/logos
 * Delivers verified master logos dictionary across all 9 exchanges with instant 0ms caching
 */
router.get('/logos', (req, res) => {
  const symbol = req.query.symbol as string | undefined;
  const exchange = req.query.exchange as string | undefined;

  if (symbol) {
    const logo = masterLogoHarvester.getLogo(symbol, exchange);
    return res.json({
      success: true,
      symbol,
      exchange: exchange || null,
      logoUrl: logo || null,
    });
  }

  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json({
    success: true,
    ...masterLogoHarvester.getStatus(),
    logos: masterLogoHarvester.getAllLogos(),
  });
});

/**
 * GET /api/rankings/harvest-missing
 * On-demand autonomous single-token harvester & persistent disk saver
 */
router.get('/harvest-missing', async (req, res) => {
  try {
    const symbol = req.query.symbol as string;
    const exchange = req.query.exchange as string | undefined;
    if (!symbol) {
      return res.status(400).json({ success: false, error: 'Symbol is required' });
    }
    const logoUrl = await masterLogoHarvester.harvestAndSaveSingleToken(symbol, exchange);
    res.json({
      success: true,
      symbol,
      exchange: exchange || null,
      logoUrl,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to harvest single token logo',
    });
  }
});

/**
 * POST /api/rankings/harvest
 * Triggers on-demand multi-exchange logo harvest
 */
router.post('/harvest', async (_req, res) => {
  try {
    const result = await masterLogoHarvester.harvestAllExchanges();
    res.json({
      success: true,
      ...result,
      status: masterLogoHarvester.getStatus(),
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to harvest logos',
    });
  }
});

export default router;
