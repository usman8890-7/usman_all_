/** Per-pair bot config — mirrors backtest fields + execution/bias timeframes. */
/** Per-pair bot config — mirrors backtest fields + execution/bias timeframes. */

export interface PairBotConfig {
  symbol: string;
  enabled: boolean;
  strategyId: string;
  executionTimeframe: string;
  biasTimeframes: string[];
  enableHtfBias: boolean;
  accountSizeUsd: string;
  riskPct: string;
  rewardRatio: string;
  maxTradesPerDay: string;
  maxConcurrent: string;
  direction: 'both' | 'long' | 'short';
  sequentialOnly: boolean;
  directionLock: boolean;
  allowSameDirectionConcurrent: boolean;
  accountLossLimitUsd: string;
  leverage: string;
  marginMode: 'cross' | 'isolated';
  fixedTradeSizeUsd: string;
  lossLimitPct?: string;
  lossLimitType?: 'combined' | 'individual';
  lossLimitRelativeToAllocated?: boolean;
  entryOffset?: string;
  use2xSl?: boolean;
  partialRr?: string;
  partialPct?: string;
}

export interface MatrixDeployConfig {
  fundAllocation: string;
  allocationMode: 'split_total' | 'fixed_per_pair';
  deployMode: 'per_pair' | 'single_multi';
  pairs: PairBotConfig[];
}

export interface StrategyOption {
  id: string;
  label: string;
}

export const STRATEGY_OPTIONS: StrategyOption[] = [
  { id: 'smc_holy_combo', label: 'Strategy 1 - SMC Holy Combo' },
  { id: 'liquidity_sweep_reversal', label: 'Strategy 2 - Liquidity Sweep Reversal' },
  { id: 'mean_reversion', label: 'Strategy 3 - Mean Reversion' },
  { id: 'smc_multi_confirmation', label: 'Strategy 4 - SMC Multi-Confirmation' },
];

export function getDefaultRewardRatio(strategyId: string) {
  if (strategyId === 'smc_holy_combo') return '5.3';
  if (strategyId === 'liquidity_sweep_reversal') return '4.3';
  if (strategyId === 'mean_reversion') return '3.3';
  if (strategyId === 'smc_multi_confirmation') return '3.3';
  return '4.3';
}

export function defaultPairConfig(symbol: string, fundShare = ''): PairBotConfig {
  return {
    symbol,
    enabled: true,
    strategyId: 'smc_holy_combo',
    executionTimeframe: '15m',
    biasTimeframes: ['1h', '4h'],
    enableHtfBias: true,
    accountSizeUsd: fundShare,
    riskPct: '1.0',
    rewardRatio: '5.3',
    maxTradesPerDay: '',
    maxConcurrent: '1',
    direction: 'both',
    sequentialOnly: true,
    directionLock: true,
    allowSameDirectionConcurrent: false,
    accountLossLimitUsd: '',
    leverage: (() => {
      const symClean = symbol.toUpperCase().replace(/\//g, '').replace(/:/g, '');
      let baseAsset = symClean;
      for (const quote of ["USDT", "USDC", "BUSD", "USD"]) {
        if (symClean.endsWith(quote)) {
          baseAsset = symClean.substring(0, symClean.length - quote.length);
          break;
        }
      }
      if (baseAsset === 'BTC') return '150';
      if (baseAsset === 'ETH') return '125';
      if (['BNB', 'SOL', 'XRP', 'ADA', 'DOGE', 'LTC', 'BCH', 'LINK', 'AVAX', 'DOT', 'TRX', 'ETC', 'NEAR', 'SHIB'].includes(baseAsset)) return '75';
      return '50';
    })(),
    marginMode: 'cross',
    fixedTradeSizeUsd: '',
    lossLimitPct: '',
    lossLimitType: 'combined',
    lossLimitRelativeToAllocated: false,
  };
}

export function pairToStrategySettings(p: PairBotConfig, marketType: string) {
  const allocation = parseFloat(p.accountSizeUsd) || 0;
  const base = {
    account_size: allocation,
    allowed_trading_capital: allocation,
    fund_allocation: allocation,
    max_fund_allocation: allocation,
    strategy_id: p.strategyId || 'smc_holy_combo',
    strategy_ids: [p.strategyId || 'smc_holy_combo'],
    risk_pct: parseFloat(p.riskPct) || 1,
    reward_ratio: parseFloat(p.rewardRatio) || parseFloat(getDefaultRewardRatio(p.strategyId)),
    max_trades_per_day: p.maxTradesPerDay ? parseInt(p.maxTradesPerDay, 10) : undefined,
    max_concurrent: parseInt(p.maxConcurrent, 10) || 1,
    direction: p.direction,
    market_type: marketType,
    account_loss_limit_usd: p.accountLossLimitUsd ? parseFloat(p.accountLossLimitUsd) : undefined,
    leverage: parseInt(p.leverage, 10) || 10,
    margin_mode: p.marginMode,
    fixed_trade_size: p.fixedTradeSizeUsd ? parseFloat(p.fixedTradeSizeUsd) : undefined,
    loss_limit_pct: p.lossLimitPct ? parseFloat(p.lossLimitPct) : undefined,
    loss_limit_type: p.lossLimitType || 'combined',
    loss_limit_relative_to_allocated: p.lossLimitRelativeToAllocated || false,
  };

  if (p.strategyId === 'smc_multi_confirmation') {
    return {
      ...base,
      // Robust dual-mapping for 100% compatibility across both single/multi strategy systems
      htf_bias_enabled: p.enableHtfBias,
      enable_htf_bias: p.enableHtfBias,
      htf_bias_timeframe: (p.biasTimeframes || []).join(','),
      htf_bias_timeframes: p.biasTimeframes || [],
      sequential_trades_only: p.sequentialOnly,
      sequential_only: p.sequentialOnly,
      direction_lock: p.directionLock,
      allow_pyramiding: p.allowSameDirectionConcurrent,
      allow_same_direction_concurrent: p.allowSameDirectionConcurrent,
      min_conditions: 3,
    };
  }
  return base;
}
