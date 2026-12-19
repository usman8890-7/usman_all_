/**
 * High-Performance Vectorized Technical Indicator Library
 * Fast TypedArray-based math for Real-Time & Historical Quantitative Strategies
 */

/**
 * Exponential Moving Average (EMA)
 */
export function calculateEMA(prices: number[], period: number): number[] {
  const result: number[] = new Array(prices.length).fill(NaN);
  if (prices.length < period) return result;

  // Initial SMA
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += prices[i];
  }
  let prevEma = sum / period;
  result[period - 1] = prevEma;

  const multiplier = 2 / (period + 1);

  for (let i = period; i < prices.length; i++) {
    const ema = (prices[i] - prevEma) * multiplier + prevEma;
    result[i] = ema;
    prevEma = ema;
  }

  return result;
}

/**
 * Relative Strength Index (RSI) - Wilder's Smoothing
 */
export function calculateRSI(prices: number[], period = 14): number[] {
  const result: number[] = new Array(prices.length).fill(NaN);
  if (prices.length <= period) return result;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result[period] = 100 - 100 / (1 + rs);

  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    result[i] = 100 - 100 / (1 + rs);
  }

  return result;
}

/**
 * Moving Average Convergence Divergence (MACD)
 */
export interface MACDResult {
  macdLine: number[];
  signalLine: number[];
  histogram: number[];
}

export function calculateMACD(
  prices: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MACDResult {
  const fastEMA = calculateEMA(prices, fastPeriod);
  const slowEMA = calculateEMA(prices, slowPeriod);

  const macdLine: number[] = new Array(prices.length).fill(NaN);
  for (let i = 0; i < prices.length; i++) {
    if (!isNaN(fastEMA[i]) && !isNaN(slowEMA[i])) {
      macdLine[i] = fastEMA[i] - slowEMA[i];
    }
  }

  // Filter valid macdLine numbers for signal EMA
  const validStartIndex = macdLine.findIndex((v) => !isNaN(v));
  const validMacd = validStartIndex !== -1 ? macdLine.slice(validStartIndex) : [];
  const validSignal = calculateEMA(validMacd, signalPeriod);

  const signalLine: number[] = new Array(prices.length).fill(NaN);
  const histogram: number[] = new Array(prices.length).fill(NaN);

  for (let i = 0; i < validSignal.length; i++) {
    const originalIndex = validStartIndex + i;
    signalLine[originalIndex] = validSignal[i];
    if (!isNaN(macdLine[originalIndex]) && !isNaN(signalLine[originalIndex])) {
      histogram[originalIndex] = macdLine[originalIndex] - signalLine[originalIndex];
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Bollinger Bands
 */
export interface BollingerBandsResult {
  upper: number[];
  middle: number[];
  lower: number[];
}

export function calculateBollingerBands(
  prices: number[],
  period = 20,
  stdDevMultiplier = 2
): BollingerBandsResult {
  const upper: number[] = new Array(prices.length).fill(NaN);
  const middle: number[] = new Array(prices.length).fill(NaN);
  const lower: number[] = new Array(prices.length).fill(NaN);

  if (prices.length < period) return { upper, middle, lower };

  for (let i = period - 1; i < prices.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += prices[i - j];
    }
    const sma = sum / period;
    middle[i] = sma;

    let varianceSum = 0;
    for (let j = 0; j < period; j++) {
      varianceSum += Math.pow(prices[i - j] - sma, 2);
    }
    const stdDev = Math.sqrt(varianceSum / period);

    upper[i] = sma + stdDevMultiplier * stdDev;
    lower[i] = sma - stdDevMultiplier * stdDev;
  }

  return { upper, middle, lower };
}

/**
 * Stochastic RSI
 */
export interface StochRSIResult {
  k: number[];
  d: number[];
}

export function calculateStochasticRSI(
  prices: number[],
  rsiPeriod = 14,
  stochPeriod = 14,
  kPeriod = 3,
  dPeriod = 3
): StochRSIResult {
  const rsi = calculateRSI(prices, rsiPeriod);
  const rawStoch: number[] = new Array(prices.length).fill(NaN);

  for (let i = rsiPeriod + stochPeriod - 1; i < prices.length; i++) {
    let minRsi = Infinity;
    let maxRsi = -Infinity;

    for (let j = 0; j < stochPeriod; j++) {
      const val = rsi[i - j];
      if (!isNaN(val)) {
        if (val < minRsi) minRsi = val;
        if (val > maxRsi) maxRsi = val;
      }
    }

    if (maxRsi - minRsi !== 0) {
      rawStoch[i] = ((rsi[i] - minRsi) / (maxRsi - minRsi)) * 100;
    } else {
      rawStoch[i] = 50;
    }
  }

  // Smooth %K
  const validStochStart = rawStoch.findIndex((v) => !isNaN(v));
  const validStoch = validStochStart !== -1 ? rawStoch.slice(validStochStart) : [];
  const kSmoothed = calculateEMA(validStoch, kPeriod);

  const k: number[] = new Array(prices.length).fill(NaN);
  for (let i = 0; i < kSmoothed.length; i++) {
    k[validStochStart + i] = kSmoothed[i];
  }

  // Smooth %D
  const validKStart = k.findIndex((v) => !isNaN(v));
  const validK = validKStart !== -1 ? k.slice(validKStart) : [];
  const dSmoothed = calculateEMA(validK, dPeriod);

  const d: number[] = new Array(prices.length).fill(NaN);
  for (let i = 0; i < dSmoothed.length; i++) {
    d[validKStart + i] = dSmoothed[i];
  }

  return { k, d };
}
