import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import config from './config/env.js';

import botRoutes from './modules/bots/bot.routes.js';
import strategyRoutes from './modules/strategies/strategy.routes.js';
import backtestRoutes from './modules/backtest/backtest.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import exchangeRoutes from './modules/exchange/exchange.routes.js';
import billingRoutes from './modules/billing/billing.routes.js';
import communicationRoutes from './modules/communications/communications.routes.js';
import signalRoutes from './modules/signals/signal.routes.js';
import universeRoutes from './modules/universe/universe.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import marketRoutes from './modules/market/market.routes.js';
import rankingsEngineRoutes from './modules/rankings-engine/rankings-engine.routes.js';
import backupRoutes from './modules/backup/backup.routes.js';
import timeframeAnalyticsRoutes from './modules/analytics/timeframe-analytics.routes.js';
import db from './database/db.js';
import { createJsonCompressionMiddleware } from './utils/httpCache.js';

const app = express();
app.disable('x-powered-by');

// Middlewares
app.use(helmet());
app.use(cors({
  origin: config.corsOrigin,
  credentials: true,
}));
app.use(express.json());
app.use(createJsonCompressionMiddleware());

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Solid Strategy SaaS API Engine',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Authentication Routes
app.use('/api/auth', authRoutes);
app.use('/api/v1/auth', authRoutes);

// API Feature Module Routes
app.use('/api/bots', botRoutes);
app.use('/api/strategies', strategyRoutes);
app.use('/api/v1/backtest', backtestRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/exchange', exchangeRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/signals', signalRoutes);
app.use('/api/universe', universeRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/rankings', rankingsEngineRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/analytics', timeframeAnalyticsRoutes);
app.use('/api/workspace', timeframeAnalyticsRoutes);
app.use('/api', communicationRoutes);

// State, Profile & Workspace State Handlers (Persisted in SQLite per user profile)
app.get(['/api/profile/state', '/api/v1/profile/state'], async (req, res) => {
  try {
    const userId = (req.query?.user_id as string) || (req.headers['x-user-id'] as string) || 'hasnai3001';
    let row = await db.queryOne<any>('SELECT * FROM user_profiles_state WHERE user_id = $1', [userId]);
    if (!row && userId !== 'owner') {
      row = await db.queryOne<any>('SELECT * FROM user_profiles_state WHERE user_id = $1', ['owner']);
    }
    const state = {
      primaryExchangeMap: row?.primary_exchange_map ? JSON.parse(row.primary_exchange_map) : {},
      activeGatewayConnectionId: row?.active_gateway_connection_id || '1793950792482',
      tradingMode: row?.trading_mode || 'live',
      tradingType: row?.trading_type || 'spot',
      paperConfig: row?.paper_config ? JSON.parse(row.paper_config) : {},
      dashboardSettings: row?.dashboard_settings ? JSON.parse(row.dashboard_settings) : {},
    };
    return res.json({ success: true, state, data: { state } });
  } catch (err: any) {
    return res.json({ success: true, state: {}, data: { state: {} } });
  }
});

app.post(['/api/profile/state', '/api/v1/profile/state'], async (req, res) => {
  try {
    const userId = (req.body?.user_id as string) || (req.headers['x-user-id'] as string) || 'hasnai3001';
    const payload = req.body?.state || req.body || {};

    const primaryMapStr = payload.primaryExchangeMap ? JSON.stringify(payload.primaryExchangeMap) : '{}';
    const activeId = payload.activeGatewayConnectionId || '1793950792482';
    const mode = payload.tradingMode || 'live';
    const type = payload.tradingType || 'spot';
    const paperStr = payload.paperConfig ? JSON.stringify(payload.paperConfig) : '{}';
    const dashStr = payload.dashboardSettings ? JSON.stringify(payload.dashboardSettings) : '{}';

    await db.execute(
      `INSERT OR REPLACE INTO user_profiles_state (
        user_id, primary_exchange_map, active_gateway_connection_id, trading_mode, trading_type, paper_config, dashboard_settings, updated_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, CURRENT_TIMESTAMP)`,
      [userId, primaryMapStr, activeId, mode, type, paperStr, dashStr]
    );

    return res.json({ success: true, message: 'Profile state persisted in SQLite database.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.all([
  '/api/settings', '/api/v1/settings',
  '/api/settings/matrix-config', '/api/v1/settings/matrix-config',
  '/api/settings/deploy-factory-config', '/api/v1/settings/deploy-factory-config',
  '/api/settings/layout', '/api/v1/settings/layout',
  '/api/settings/branding', '/api/v1/settings/branding',
  '/api/settings/all-configured-accounts', '/api/v1/settings/all-configured-accounts',
  '/api/settings/markets', '/api/v1/settings/markets',
  '/api/settings/max-leverage', '/api/v1/settings/max-leverage',
  '/api/settings/validate-symbol', '/api/v1/settings/validate-symbol',
  '/api/settings/backtest/:lane', '/api/v1/settings/backtest/:lane',
], (req, res) => {
  res.json({ success: true, data: {}, results: [] });
});

app.all(['/api/dashboard', '/api/v1/dashboard'], (req, res) => {
  res.json({
    success: true,
    data: {
      stats: { totalTrades: 0, winRate: 0, netProfit: 0 },
      recentTrades: [],
    },
  });
});

app.all(['/api/positions', '/api/v1/positions', '/api/positions/close', '/api/v1/positions/close'], (req, res) => {
  res.json({ success: true, data: [] });
});

app.all(['/api/bots', '/api/v1/bots', '/api/bots/history', '/api/v1/bots/history'], (req, res) => {
  res.json({ success: true, data: [] });
});

app.all([
  '/api/trades', '/api/v1/trades',
  '/api/trades/monthly', '/api/v1/trades/monthly',
  '/api/trades/stats', '/api/v1/trades/stats'
], (req, res) => {
  res.json({ success: true, data: [], stats: {} });
});

// Global 404 Route Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Cannot ${req.method} ${req.originalUrl}`,
    timestamp: new Date().toISOString(),
  });
});

export default app;
