import { Router, Request, Response } from 'express';

const router = Router();

// Mock bot database store
const mockBots = [
  {
    id: 'bot_01',
    userId: 'user_demo',
    name: 'Dual Governance Alpha Reversal',
    strategyId: 'dual_governance_scenario_2',
    pair: 'BTC/USDT',
    exchange: 'Binance',
    mode: 'paper',
    status: 'active',
    allocatedCapital: 5000,
    totalProfit: 1482.50,
    winRate: 63.3,
    totalTrades: 38,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bot_02',
    userId: 'user_demo',
    name: 'Dual Governance Wyckoff Reclaim',
    strategyId: 'dual_governance_scenario_2',
    pair: 'ETH/USDT',
    exchange: 'Bybit',
    mode: 'live',
    status: 'active',
    allocatedCapital: 2500,
    totalProfit: 195.10,
    winRate: 68.5,
    totalTrades: 22,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// GET /api/bots - Fetch all user bots
router.get('/', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: mockBots,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/bots - Create new trading bot
router.post('/', (req: Request, res: Response) => {
  const { name, strategyId, pair, exchange, mode, allocatedCapital } = req.body;

  const newBot = {
    id: `bot_${Date.now()}`,
    userId: 'user_demo',
    name: name || 'New Algo Bot',
    strategyId: strategyId || 'default_strat',
    pair: pair || 'BTC/USDT',
    exchange: exchange || 'Binance',
    mode: mode || 'paper',
    status: 'active',
    allocatedCapital: allocatedCapital || 1000,
    totalProfit: 0,
    winRate: 0,
    totalTrades: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  mockBots.push(newBot);

  res.status(201).json({
    success: true,
    message: 'Bot created and started successfully',
    data: newBot,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/bots/:id/toggle - Toggle bot status (active/paused)
router.post('/:id/toggle', (req: Request, res: Response) => {
  const { id } = req.params;
  const bot = mockBots.find(b => b.id === id);

  if (!bot) {
    return res.status(404).json({
      success: false,
      error: 'Bot not found',
      timestamp: new Date().toISOString(),
    });
  }

  bot.status = bot.status === 'active' ? 'paused' : 'active';
  bot.updatedAt = new Date().toISOString();

  res.json({
    success: true,
    message: `Bot status changed to ${bot.status}`,
    data: bot,
    timestamp: new Date().toISOString(),
  });
});

export default router;
