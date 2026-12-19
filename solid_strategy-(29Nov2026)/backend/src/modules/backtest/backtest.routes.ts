import { Router, Request, Response } from 'express';
import { BacktestEngine } from '../strategies/backtest.engine.js';

const router = Router();

type Lane = 'futures' | 'spot';
type RunStatus = 'idle' | 'running' | 'done' | 'error';

interface BacktestRun {
  jobId: string;
  lane: Lane;
  status: RunStatus;
  config: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  startedAt: number;
  completedAt?: number;
}

const laneState: Record<string, BacktestRun | null> = { futures: null, spot: null };
const runHistory: BacktestRun[] = [];
let runCounter = 1;

function normalizeLane(req: Request): Lane {
  const q = req.query.lane as string;
  if (q === 'spot') return 'spot';
  const body = req.body as Record<string, unknown>;
  if (body?.market_type === 'spot' || body?.marketMode === 'SPOT') return 'spot';
  return 'futures';
}

function makeJobId(): string {
  return `job_${Date.now()}_${runCounter++}`;
}

function buildConfig(body: Record<string, unknown>, lane: Lane): any {
  const strategyId = (body.strategy_id as string) || (body.strategyName as string) || 'apex_200_ema_reclaim';
  const marketMode = lane === 'spot' ? 'SPOT' : 'FUTURES';

  let symbols: string[] = [];
  if (Array.isArray(body.symbols) && body.symbols.length > 0) {
    symbols = (body.symbols as string[]).map((s) => s.replace('/', '').toUpperCase());
  } else if (body.symbol) {
    symbols = [(body.symbol as string).replace('/', '').toUpperCase()];
  } else {
    symbols = ['BTCUSDT'];
  }

  const initialCapital = parseFloat(String(body.account_size || body.initialCapital || 1000));
  const riskPct = parseFloat(String(body.risk_pct || body.riskPerTradePct || 1.0));

  let rewardRatio: number;
  if (body.reward_ratio) {
    rewardRatio = parseFloat(String(body.reward_ratio));
  } else {
    const s = strategyId.toLowerCase();
    const tf = String(body.timeframe || body.candle_timeframe || '1h').toLowerCase();
    if (s.includes('mean') || s.includes('reversion')) rewardRatio = 3.3;
    else if (s.includes('ai') || s.includes('solid_strategy_ai')) rewardRatio = 3.2;
    else if (tf.includes('4h')) rewardRatio = 3.20;
    else rewardRatio = 2.50;
  }

  const direction = lane === 'spot' ? 'long' : ((body.direction as string) || 'both');

  return {
    strategyName: strategyId,
    assetMode: symbols.length > 1 ? 'TOP_10' : 'SINGLE',
    singlePair: symbols[0],
    symbols,
    timeframe: (body.timeframe as string) || '4h',
    marketMode,
    initialCapital,
    riskPerTradePct: riskPct,
    isCompounding: Boolean(body.compounding_enabled || body.isCompounding),
    leverage: 1,
    startDate: (body.date_from as string) || (body.startDate as string),
    endDate: (body.date_to as string) || (body.endDate as string),
    rewardRatio,
    direction,
    maxTradesPerDay: body.max_trades_per_day ? Number(body.max_trades_per_day) : undefined,
    maxConcurrent: body.max_concurrent ? Number(body.max_concurrent) : undefined,
    lossLimitPct: body.loss_limit_pct ? parseFloat(String(body.loss_limit_pct)) : undefined,
    lossLimitType: body.loss_limit_type as string,
    makerFee: body.maker_fee ? parseFloat(String(body.maker_fee)) : undefined,
    takerFee: body.taker_fee ? parseFloat(String(body.taker_fee)) : undefined,
    allocatedSize: body.allocated_size ? parseFloat(String(body.allocated_size)) : undefined,
    compoundingFrequency: body.compounding_frequency as string,
    compoundingReinvestPct: body.compounding_reinvest_pct ? parseFloat(String(body.compounding_reinvest_pct)) : undefined,
    compoundingCap: body.compounding_cap ? parseFloat(String(body.compounding_cap)) : undefined,
    compoundingCustomDays: body.compounding_custom_days ? Number(body.compounding_custom_days) : undefined,
  };
}

function formatResult(r: any, config: any, jobId: string) {
  const trades = (r.trades ?? []).map((t: any) => ({
    ...t,
    net_pnl_usd: t.pnlUsd,
    entry_date: t.entryDate,
    exit_date: t.exitDate,
    entry_price: t.entryPrice,
    exit_price: t.exitPrice,
    exit_reason: t.exitReason,
  }));

  return {
    total_trades: r.totalTrades ?? 0,
    winning_trades: r.winningTrades ?? 0,
    losing_trades: r.losingTrades ?? 0,
    win_rate: r.winRatePct ?? 0,
    net_pnl_usd: r.netProfitUsd ?? 0,
    gross_pnl_usd: r.netProfitUsd ?? 0,
    gross_profit_usd: trades.filter((t: any) => t.pnlUsd > 0).reduce((s: number, t: any) => s + t.pnlUsd, 0),
    gross_loss_usd: Math.abs(trades.filter((t: any) => t.pnlUsd < 0).reduce((s: number, t: any) => s + t.pnlUsd, 0)),
    profit_factor: r.profitFactor ?? 1,
    max_drawdown_pct: r.maxDrawdownPct ?? r.sharpeRatio ?? 0,
    sharpe_ratio: r.sharpeRatio ?? 0,
    total_return_pct: r.totalReturnPct ?? 0,
    account_size: config.initialCapital,
    total_account_capital: config.initialCapital,
    allowed_trading_capital: config.initialCapital,
    timeframe: config.timeframe,
    direction: config.direction,
    date_from: config.startDate,
    date_to: config.endDate,
    symbol: config.symbols?.[0] ?? 'BTCUSDT',
    long_trades: trades.filter((t: any) => t.side === 'LONG' || t.side === 'BUY').length,
    short_trades: trades.filter((t: any) => t.side === 'SHORT').length,
    trades,
    equity_curve: r.equityCurve ?? [],
    monthly_returns: r.monthlyReturns ?? [],
    coin_breakdown: r.coinBreakdown ?? [],
    sector_breakdown: r.sectorBreakdown ?? [],
    execution_time_ms: r.executionTimeMs ?? 0,
    total_candles_analyzed: r.totalCandlesAnalyzed ?? 0,
    data_source: r.dataSource ?? 'rsc_solid_strategy Native Python Algo Engine',
    job_id: jobId,
  };
}

// POST /api/v1/backtest
router.post('/', async (req: Request, res: Response) => {
  try {
    const lane = normalizeLane(req);
    const body = req.body as Record<string, unknown>;
    const config = buildConfig(body, lane);
    const jobId = makeJobId();

    const run: BacktestRun = { jobId, lane, status: 'running', config: body, result: null, error: null, startedAt: Date.now() };
    laneState[lane] = run;

    const result = await BacktestEngine.run(config);
    run.status = 'done';
    run.result = result as unknown as Record<string, unknown>;
    run.completedAt = Date.now();
    runHistory.unshift({ ...run });
    if (runHistory.length > 50) runHistory.pop();

    res.json(formatResult(result, config, jobId));
  } catch (err: any) {
    console.error('[Backtest POST /] Error:', err);
    res.status(500).json({ detail: err?.message || 'Backtest failed' });
  }
});

// POST /api/v1/backtest/multi
router.post('/multi', async (req: Request, res: Response) => {
  try {
    const lane = normalizeLane(req);
    const body = req.body as Record<string, unknown>;
    const config = buildConfig(body, lane);
    const jobId = makeJobId();

    const result = await BacktestEngine.run(config);
    const run: BacktestRun = { jobId, lane, status: 'done', config: body, result: result as unknown as Record<string, unknown>, error: null, startedAt: Date.now(), completedAt: Date.now() };
    laneState[lane] = run;
    runHistory.unshift({ ...run });
    if (runHistory.length > 50) runHistory.pop();

    res.json(formatResult(result, config, jobId));
  } catch (err: any) {
    res.status(500).json({ detail: err?.message || 'Multi backtest failed' });
  }
});

// POST /api/v1/backtest/multi/stream  -- SSE streaming per coin
router.post('/multi/stream', async (req: Request, res: Response) => {
  try {
    const lane = normalizeLane(req);
    const body = req.body as Record<string, unknown>;
    const config = buildConfig(body, lane);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const jobId = makeJobId();
    const symbols: string[] = config.symbols || ['BTCUSDT'];

    res.write(`data: ${JSON.stringify({ type: 'start', job_id: jobId, total: symbols.length })}\n\n`);

    let idx = 0;
    for (const symbol of symbols) {
      const singleConfig = { ...config, singlePair: symbol, symbols: [symbol], assetMode: 'SINGLE' };
      try {
        const result = await BacktestEngine.run(singleConfig);
        const formattedPair = symbol.replace('USDT', '/USDT').replace('BUSD', '/BUSD');
        const formatted = formatResult(result, singleConfig, jobId);
        formatted.symbol = formattedPair;
        res.write(`data: ${JSON.stringify({ type: 'coin', symbol: formattedPair, result: formatted, index: idx })}\n\n`);
      } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: 'error', symbol, error: e?.message || 'Failed' })}\n\n`);
      }
      idx++;
    }

    res.write(`data: ${JSON.stringify({ type: 'done', job_id: jobId })}\n\n`);
    res.end();
  } catch (err: any) {
    console.error('[Backtest Stream Error]:', err);
    if (!res.headersSent) res.status(500).json({ detail: err?.message || 'Stream failed' });
    else { res.write(`data: ${JSON.stringify({ type: 'error', symbol: 'STREAM', error: err?.message })}\n\n`); res.end(); }
  }
});

// POST /api/v1/backtest/reset
router.post('/reset', (req: Request, res: Response) => {
  const lane = (req.query.lane as string) === 'spot' ? 'spot' : 'futures';
  laneState[lane] = null;
  res.json({ success: true, lane });
});

// GET /api/v1/backtest/active
router.get('/active', (req: Request, res: Response) => {
  const lane = (req.query.lane as string) === 'spot' ? 'spot' : 'futures';
  const run = laneState[lane];
  if (!run) return res.json({ status: 'idle', lane });
  res.json({ job_id: run.jobId, status: run.status, lane: run.lane, started_at: run.startedAt });
});

// GET /api/v1/backtest/history
router.get('/history', (req: Request, res: Response) => {
  const market = req.query.market_type as string;
  let filtered = runHistory;
  if (market === 'spot') filtered = runHistory.filter((r) => r.lane === 'spot');
  else if (market === 'futures') filtered = runHistory.filter((r) => r.lane === 'futures');
  res.json(filtered.slice(0, 20).map((r) => ({
    id: r.jobId, job_id: r.jobId, status: r.status, lane: r.lane, config: r.config,
    started_at: r.startedAt, completed_at: r.completedAt,
    total_trades: (r.result as any)?.totalTrades ?? 0,
    win_rate: (r.result as any)?.winRatePct ?? 0,
    net_pnl_usd: (r.result as any)?.netProfitUsd ?? 0,
  })));
});

// DELETE /api/v1/backtest/history/batch
router.delete('/history/batch', (req: Request, res: Response) => {
  const { run_ids } = req.body as { run_ids: string[] };
  if (Array.isArray(run_ids)) {
    run_ids.forEach((id) => { const idx = runHistory.findIndex((r) => r.jobId === id); if (idx >= 0) runHistory.splice(idx, 1); });
  }
  res.json({ success: true });
});

// DELETE /api/v1/backtest/history/clear
router.delete('/history/clear', (req: Request, res: Response) => {
  const market = req.query.market_type as string;
  for (let i = runHistory.length - 1; i >= 0; i--) {
    if (!market || runHistory[i].lane === market) runHistory.splice(i, 1);
  }
  res.json({ success: true });
});

// GET /api/v1/backtest/job/:jobId
router.get('/job/:jobId', (req: Request, res: Response) => {
  const { jobId } = req.params;
  const run = runHistory.find((r) => r.jobId === jobId);
  if (!run) return res.status(404).json({ detail: 'Job not found' });
  res.json({ job_id: run.jobId, status: run.status, result: run.result, error: run.error });
});

// GET /api/v1/backtest/:id/export/:format
router.get('/:id/export/:format', (req: Request, res: Response) => {
  const { id, format } = req.params;
  const run = runHistory.find((r) => r.jobId === id);
  if (!run || !run.result) return res.status(404).json({ detail: 'Run not found' });
  if (format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="backtest_${id}.json"`);
    return res.json(run.result);
  }
  if (format === 'csv') {
    const trades: any[] = (run.result as any).trades || [];
    const csv = 'No,Symbol,Side,Entry Date,Exit Date,Entry Price,Exit Price,PnL USD,Status,Exit Reason\n' +
      trades.map((t: any, i: number) => `${i+1},${t.symbol},${t.side},${t.entryDate||t.entry_date},${t.exitDate||t.exit_date},${t.entryPrice||t.entry_price},${t.exitPrice||t.exit_price},${t.pnlUsd??t.net_pnl_usd},${t.status},${t.exitReason||t.exit_reason}`).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="backtest_${id}.csv"`);
    return res.send(csv);
  }
  res.status(400).json({ detail: 'Unsupported format' });
});

// GET /api/v1/backtest/:id
router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const run = runHistory.find((r) => r.jobId === id);
  if (!run) return res.status(404).json({ detail: `Run ${id} not found` });
  res.json(run.result || {});
});

export default router;
