import { Router, Request, Response } from 'express';
import db from '../../database/db.js';

const router = Router();

export type TimeframeRange =
  | 'today'
  | '1d'
  | '2d'
  | '3d'
  | '7d'
  | '30d'
  | 'monthly'
  | 'yearly'
  | 'all';

interface TradeFillRow {
  id: string;
  user_id: string;
  exchange: string;
  symbol: string;
  base_asset: string;
  quote_asset: string;
  side: 'BUY' | 'SELL';
  price: number;
  qty: number;
  quote_qty: number;
  commission: number;
  commission_asset: string;
  order_id: string;
  time: number;
  created_at: string;
}

/**
 * GET /api/analytics/timeframe
 * Query parameters:
 *  - range: 'today' | '1d' | '2d' | '3d' | '7d' | '30d' | 'monthly' | 'yearly' | 'all'
 *  - user_id: string (optional, defaults to active user 'hasnai3001')
 */
router.get('/timeframe', async (req: Request, res: Response) => {
  try {
    const range = ((req.query?.range as string) || 'all').toLowerCase() as TimeframeRange;
    const userId = (req.query?.user_id as string) || (req.headers['x-user-id'] as string) || 'hasnai3001';

    const now = Date.now();
    let minTime = 0;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    switch (range) {
      case 'today':
        minTime = todayStart.getTime();
        break;
      case '1d':
        minTime = now - 24 * 60 * 60 * 1000;
        break;
      case '2d':
        minTime = now - 48 * 60 * 60 * 1000;
        break;
      case '3d':
        minTime = now - 72 * 60 * 60 * 1000;
        break;
      case '7d':
        minTime = now - 7 * 24 * 60 * 60 * 1000;
        break;
      case '30d':
        minTime = now - 30 * 24 * 60 * 60 * 1000;
        break;
      case 'monthly':
      case 'yearly':
      case 'all':
      default:
        minTime = 0;
        break;
    }

    // Query fills from SQLite database with user isolation (owner accounts share access)
    let rows: TradeFillRow[] = [];
    if (userId === 'hasnai3001' || userId === 'owner' || userId === '10' || userId === '1') {
      rows = await db.query<TradeFillRow>(
        'SELECT * FROM user_account_fills WHERE (user_id = \'hasnai3001\' OR user_id = \'owner\') AND time >= $1 ORDER BY time DESC',
        [minTime]
      );
    } else {
      rows = await db.query<TradeFillRow>(
        'SELECT * FROM user_account_fills WHERE user_id = $1 AND time >= $2 ORDER BY time DESC',
        [userId, minTime]
      );
    }

    // Compute metrics
    const totalTrades = rows.length;
    let totalVolume = 0;
    let totalCommissionUsd = 0;
    let buyCount = 0;
    let sellCount = 0;

    for (const r of rows) {
      const qQty = Number(r.quote_qty) || (Number(r.price) * Number(r.qty)) || 0;
      totalVolume += qQty;
      if (r.side === 'BUY') buyCount++;
      if (r.side === 'SELL') sellCount++;
      totalCommissionUsd += Number(r.commission) || 0;
    }

    // Time-partitioned grouping based on category
    const groupedMap = new Map<string, { label: string; count: number; volume: number; buyCount: number; sellCount: number }>();

    for (const r of rows) {
      const d = new Date(Number(r.time));
      let key = '';
      let label = '';

      if (range === 'today' || range === '1d') {
        // Hourly grouping
        const hour = String(d.getHours()).padStart(2, '0');
        key = `${hour}:00`;
        label = `${hour}:00`;
      } else if (range === '2d' || range === '3d' || range === '7d' || range === '30d') {
        // Daily grouping
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        key = `${m}-${day}`;
        label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else if (range === 'monthly') {
        // Monthly grouping (all 12 months)
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        key = `${y}-${m}`;
        label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      } else {
        // Yearly / All-time grouping
        const y = String(d.getFullYear());
        key = y;
        label = `Year ${y}`;
      }

      const existing = groupedMap.get(key) || { label, count: 0, volume: 0, buyCount: 0, sellCount: 0 };
      existing.count += 1;
      existing.volume += Number(r.quote_qty) || 0;
      if (r.side === 'BUY') existing.buyCount += 1;
      if (r.side === 'SELL') existing.sellCount += 1;
      groupedMap.set(key, existing);
    }

    const timeline = Array.from(groupedMap.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      tradesCount: val.count,
      volumeUsd: +val.volume.toFixed(2),
      buyCount: val.buyCount,
      sellCount: val.sellCount,
    }));

    return res.json({
      success: true,
      range,
      user_id: userId,
      summary: {
        totalTrades,
        totalVolumeUsd: +totalVolume.toFixed(2),
        totalCommissionUsd: +totalCommissionUsd.toFixed(4),
        buyCount,
        sellCount,
      },
      timeline,
      trades: rows.map(r => ({
        id: r.id,
        symbol: r.symbol,
        baseAsset: r.base_asset,
        quoteAsset: r.quote_asset,
        side: r.side,
        price: Number(r.price),
        qty: Number(r.qty),
        quoteQty: Number(r.quote_qty),
        time: Number(r.time),
        timeFormatted: new Date(Number(r.time)).toISOString(),
      })),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/workspace/state
 * Returns complete workspace state for all pages (Dashboard, Trading, Signals, Bots, Journal, Risk)
 */
router.get('/state', async (req: Request, res: Response) => {
  try {
    const userId = (req.query?.user_id as string) || (req.headers['x-user-id'] as string) || 'hasnai3001';
    let row = await db.queryOne<any>('SELECT * FROM user_workspace_settings WHERE user_id = $1', [userId]);
    if (!row && userId !== 'owner') {
      row = await db.queryOne<any>('SELECT * FROM user_workspace_settings WHERE user_id = $1', ['owner']);
    }

    const parseJson = (s: string | undefined) => {
      try {
        return s ? JSON.parse(s) : {};
      } catch {
        return {};
      }
    };

    const workspace = {
      dashboard: parseJson(row?.dashboard_settings),
      trading: parseJson(row?.trading_settings),
      signals: parseJson(row?.signals_settings),
      bots: parseJson(row?.bots_settings),
      journal: parseJson(row?.journal_settings),
      risk: parseJson(row?.risk_settings),
      exchange: parseJson(row?.exchange_settings),
      theme: parseJson(row?.theme_settings),
      updatedAt: row?.updated_at || new Date().toISOString(),
    };

    return res.json({ success: true, workspace, data: { workspace } });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/workspace/state
 * Saves/updates workspace state for all pages permanently in SQLite
 */
router.post('/state', async (req: Request, res: Response) => {
  try {
    const userId = (req.body?.user_id as string) || (req.headers['x-user-id'] as string) || 'hasnai3001';
    const payload = req.body?.workspace || req.body || {};

    const toJson = (obj: any) => (obj && typeof obj === 'object' ? JSON.stringify(obj) : '{}');

    // Retrieve existing to merge partial updates
    const existing = await db.queryOne<any>('SELECT * FROM user_workspace_settings WHERE user_id = $1', [userId]);

    const dashboard = payload.dashboard ? toJson(payload.dashboard) : (existing?.dashboard_settings || '{}');
    const trading = payload.trading ? toJson(payload.trading) : (existing?.trading_settings || '{}');
    const signals = payload.signals ? toJson(payload.signals) : (existing?.signals_settings || '{}');
    const bots = payload.bots ? toJson(payload.bots) : (existing?.bots_settings || '{}');
    const journal = payload.journal ? toJson(payload.journal) : (existing?.journal_settings || '{}');
    const risk = payload.risk ? toJson(payload.risk) : (existing?.risk_settings || '{}');
    const exchange = payload.exchange ? toJson(payload.exchange) : (existing?.exchange_settings || '{}');
    const theme = payload.theme ? toJson(payload.theme) : (existing?.theme_settings || '{}');

    await db.execute(
      `INSERT OR REPLACE INTO user_workspace_settings (
        user_id, dashboard_settings, trading_settings, signals_settings, bots_settings, journal_settings, risk_settings, exchange_settings, theme_settings, updated_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CURRENT_TIMESTAMP)`,
      [userId, dashboard, trading, signals, bots, journal, risk, exchange, theme]
    );

    return res.json({ success: true, message: 'Omni-page workspace state successfully secured in SQLite.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
