/**
 * backtestMetrics.ts
 *
 * All three functions check backend-pre-computed fields FIRST (streak,
 * profitable_months, total_months).  These are always present in the
 * BacktestResponse and survive localStorage serialisation even when
 * trades[] is stripped for multi-coin runs.
 *
 * Fallback: compute from trades[] for old cached data or edge cases.
 */

// ── helper: build monthly PnL map from trades ─────────────────────────────
function _monthlyPnlFromTrades(trades: any[]): Record<string, number> {
  const map: Record<string, number> = {};
  trades.forEach((t: any) => {
    const dateStr = t.entry_date || t.entryDate || t.opened_at || '';
    if (!dateStr) return;
    const ym = String(dateStr).substring(0, 7); // "YYYY-MM"
    const pnl = t.net_pnl_usd ?? t.pnl ?? t.net_pnl ?? 0;
    map[ym] = (map[ym] || 0) + Number(pnl);
  });
  return map;
}

// ── computeBacktestStreak ─────────────────────────────────────────────────
/** Max consecutive profitable months. */
export function computeBacktestStreak(data: any): number {
  if (!data) return 0;

  // 1. Backend pre-computed field (survives refresh) ✅
  if (typeof data.streak === 'number' && data.streak >= 0) return data.streak;

  // 2. Legacy field names
  if (typeof data.profitableMonths === 'number') return data.profitableMonths;
  if (typeof data.profitable_months_streak === 'number') return data.profitable_months_streak;

  // 3. Compute from trades (live run, before localStorage strip)
  const trades = data.trades || [];
  if (trades.length === 0) return 0;
  const map = _monthlyPnlFromTrades(trades);
  let max = 0, cur = 0;
  Object.keys(map).sort().forEach(ym => {
    if (map[ym] > 0) { cur++; if (cur > max) max = cur; } else { cur = 0; }
  });
  return max;
}

/** Alias kept for backward compat. */
export function computeBacktestProfitableMonths(data: any): number {
  return computeBacktestStreak(data);
}

// ── computeProfitableMonthsCount ──────────────────────────────────────────
/** Total number of profitable months. */
export function computeProfitableMonthsCount(data: any): number {
  if (!data) return 0;

  // 1. Backend pre-computed field (survives refresh) ✅
  if (typeof data.profitable_months === 'number' && data.profitable_months >= 0) return data.profitable_months;

  // 2. Legacy field name
  if (typeof data.profitableMonthsCount === 'number') return data.profitableMonthsCount;

  // 3. Compute from trades
  const trades = data.trades || [];
  if (trades.length === 0) return 0;
  const map = _monthlyPnlFromTrades(trades);
  return Object.values(map).filter(v => v > 0).length;
}

// ── computeTotalMonths ────────────────────────────────────────────────────
/** Total months in the requested backtest range. */
export function computeTotalMonths(data: any): number {
  if (!data) return 1;

  // 1. Backend pre-computed field ✅
  if (typeof data.total_months === 'number' && data.total_months > 0) return data.total_months;

  // 2. Derive from date_from / date_to
  try {
    if (data.date_from && data.date_to) {
      const a = new Date(data.date_from);
      const b = new Date(data.date_to);
      if (!isNaN(a.getTime()) && !isNaN(b.getTime())) {
        return Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + 1);
      }
    }
  } catch { /* ignore */ }

  return 1;
}
