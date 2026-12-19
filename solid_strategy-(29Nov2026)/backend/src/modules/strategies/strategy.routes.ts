import { Router, Request, Response } from 'express';
import { BacktestEngine, type BacktestEngineConfig } from './backtest.engine.js';

const router = Router();

// POST /api/strategies/backtest/run - Quantitative Simulation Endpoint
router.post('/backtest/run', async (req: Request, res: Response) => {
  try {
    const config: BacktestEngineConfig = req.body;
    const results = await BacktestEngine.run(config);
    res.json({
      success: true,
      data: results,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[Backtest Route Error]:', err);
    res.status(500).json({
      success: false,
      error: err?.message || 'Failed to execute backtest simulation',
      timestamp: new Date().toISOString(),
    });
  }
});

const officialStrategies = [
  {
    id: 'solid_strategy_quantitative_engine',
    userId: 'system_core',
    title: 'Solid Strategy Quantitative Engine',
    description: 'Institutional Solid Strategy Quantitative Engine with 12h Anti-Cascade Circuit Breaker, Pure 1:2.50 / 1:3.20 Risk:Reward, and 28h/68h Profit Runner wave protocols.',
    indicators: ['Apex 200 EMA Reclaim', 'Wyckoff Base Support', '12h Circuit Breaker', 'Volume Surge (1.8x)'],
    riskRewardRatio: 2.50,
    timeframe: '1h_4h',
    winRateEstimate: 65.5,
    isPublic: true,
    createdAt: new Date().toISOString(),
  },
];

// GET /api/strategies
router.get('/', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: officialStrategies,
    timestamp: new Date().toISOString(),
  });
});

// POST /api/strategies
router.post('/', (req: Request, res: Response) => {
  const { title, description, indicators, riskRewardRatio, timeframe } = req.body;

  const newStrategy = {
    id: `strat_${Date.now()}`,
    userId: 'user_demo',
    title: title || 'Custom Strategy',
    description: description || 'User defined algorithmic strategy.',
    indicators: indicators || ['RSI'],
    riskRewardRatio: riskRewardRatio || 2.0,
    timeframe: timeframe || '15m',
    winRateEstimate: 65.0,
    isPublic: false,
    createdAt: new Date().toISOString(),
  };

  officialStrategies.push(newStrategy);

  res.status(201).json({
    success: true,
    message: 'Strategy created successfully',
    data: newStrategy,
    timestamp: new Date().toISOString(),
  });
});

export default router;
