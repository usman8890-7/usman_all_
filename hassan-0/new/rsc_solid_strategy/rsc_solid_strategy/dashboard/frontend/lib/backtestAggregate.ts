export function aggregateBacktestRuns(runs: any[]): any {
  if (!runs || runs.length === 0) return null;
  return runs[0];
}

export function combineMetrics(runs: any[]): any {
  return {};
}

export function buildFilteredCombinedBacktest(
  filteredResults: any[],
  config: any,
  originalCombined: any
): any {
  if (!filteredResults || filteredResults.length === 0) {
    return {
      symbol: 'Combined Portfolio Summary',
      total_trades: 0,
      winning_trades: 0,
      losing_trades: 0,
      long_trades: 0,
      short_trades: 0,
      net_pnl_usd: 0,
      gross_pnl_usd: 0,
      total_fees_usd: 0,
      win_rate: 0,
      profit_factor: 0,
      max_drawdown_usd: 0,
      max_drawdown_pct: 0,
      maxDrawdownPct: 0,
      coins: 0,
      trades: [],
      daily_breakdown: [],
      account_size: config?.account_size ? Number(config.account_size) : 1000,
      total_account_capital: config?.account_size ? Number(config.account_size) : 1000,
      allowed_trading_capital: config?.allocated_size ? Number(config.allocated_size) : (config?.account_size ? Number(config.account_size) : 1000),
      reserve_capital: 0,
      risk_amount_per_trade: 0,
      roi_on_allowed_capital: 0,
      roi_on_total_capital: 0,
      sharpe_ratio: 0,
      sortino_ratio: 0,
    };
  }

  // extract the results (some items have .result, some are the result themselves)
  const results = filteredResults.map(item => item.result || item);

  const totalTrades = results.reduce((sum, r) => sum + (r.total_trades || 0), 0);
  const winTrades   = results.reduce((sum, r) => sum + (r.winning_trades || 0), 0);
  const lossTrades  = results.reduce((sum, r) => sum + (r.losing_trades || 0), 0);
  const netPnl      = results.reduce((sum, r) => sum + (r.net_pnl_usd || r.pnl || r.net_pnl || 0), 0);
  const grossPnl    = results.reduce((sum, r) => sum + (r.gross_pnl_usd || 0), 0);
  const fees        = results.reduce((sum, r) => sum + (r.total_fees_usd || 0), 0);
  const winRate     = totalTrades > 0 ? (winTrades / totalTrades) * 100 : 0;
  
  const grossProfit = results.reduce((sum, r) => sum + (r.gross_profit_usd ?? ((r.gross_pnl_usd || 0) > 0 ? r.gross_pnl_usd : 0)), 0);
  const grossLoss   = results.reduce((sum, r) => sum + (r.gross_loss_usd ?? ((r.gross_pnl_usd || 0) < 0 ? Math.abs(r.gross_pnl_usd) : 0)), 0);
  const pFactor     = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 999 : 0;
  const maxDD       = Math.max(...results.map(r => r.max_drawdown_usd || r.max_drawdown || 0));

  const longTrades  = results.reduce((sum, r) => sum + (r.long_trades || 0), 0);
  const shortTrades = results.reduce((sum, r) => sum + (r.short_trades || 0), 0);
  const totalRrWin  = results.reduce((sum, r) => sum + (r.total_rr_win || 0), 0);
  const totalRrLoss = results.reduce((sum, r) => sum + (r.total_rr_loss || 0), 0);
  const netPnlRr    = results.reduce((sum, r) => sum + (r.net_pnl_rr || 0), 0);
  
  const largestWinUsd  = results.length > 0 ? Math.max(...results.map(r => r.largest_win_usd || 0)) : 0;
  const largestLossUsd = results.length > 0 ? Math.min(...results.map(r => r.largest_loss_usd || 0)) : 0;

  const mode = config?.allocation_mode as string || 'per_coin';
  const isShared = mode === 'shared' || mode === 'combined';

  const accountSizeVal = (() => {
    if (!config) return 1000;
    const baseSize = parseFloat(config.account_size as string) || 0;
    if (isShared) {
      return baseSize;
    }
    return baseSize * results.length;
  })();

  const allocatedSizeVal = (() => {
    if (!config) return 1000;
    const baseAllocated = parseFloat(config.allocated_size as string);
    if (!Number.isNaN(baseAllocated) && baseAllocated > 0) {
      return baseAllocated;
    }
    return parseFloat(config.account_size as string) || 0;
  })();

  const totalAccountCapital = accountSizeVal;
  const allowedTradingCapital = isShared ? allocatedSizeVal : allocatedSizeVal * results.length;
  const reserveCapital = Math.max(0, totalAccountCapital - allowedTradingCapital);
  
  const riskPct = config?.risk_pct ? parseFloat(config.risk_pct as string) || 1.0 : 1.0;
  const riskAmountPerTrade = allocatedSizeVal * (riskPct / 100);

  const roiOnAllowedCapital = allowedTradingCapital > 0 ? (netPnl / allowedTradingCapital) * 100 : 0;
  const roiOnTotalCapital = totalAccountCapital > 0 ? (netPnl / totalAccountCapital) * 100 : 0;

  // Aggregate all trades from the filtered coins
  const trades = filteredResults.flatMap(item => {
    const r = item.result || item;
    const coinTrades = r.trades || [];
    return coinTrades.map((t: any) => ({ ...t, symbol: t.symbol || item.symbol || r.symbol }));
  });

  const dailyMap: Record<string, { pnl_usd: number; trades: number; wins: number; losses: number }> = {};
  
  // Try to build from trades first if any coin has trades
  const hasTrades = results.some(r => r.trades && r.trades.length > 0);
  if (hasTrades) {
    trades.forEach((t: any) => {
      const dateStr = t.exit_date || t.exitDate || t.closed_at || t.entry_date || t.entryDate || t.opened_at || '';
      if (!dateStr) return;
      const dateOnly = dateStr.substring(0, 10); // "YYYY-MM-DD"
      if (!dailyMap[dateOnly]) {
        dailyMap[dateOnly] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
      }
      const pnl = t.net_pnl_usd ?? t.pnl ?? t.net_pnl ?? 0;
      dailyMap[dateOnly].pnl_usd += pnl;
      dailyMap[dateOnly].trades += 1;
      if (t.status === 'WIN') {
        dailyMap[dateOnly].wins += 1;
      } else if (t.status === 'LOSS') {
        dailyMap[dateOnly].losses += 1;
      }
    });
  } else {
    // Merge existing daily breakdowns
    results.forEach(r => {
      const db = r.daily_breakdown || [];
      db.forEach((day: any) => {
        if (day && day.date) {
          const dateOnly = day.date.substring(0, 10);
          if (!dailyMap[dateOnly]) {
            dailyMap[dateOnly] = { pnl_usd: 0, trades: 0, wins: 0, losses: 0 };
          }
          dailyMap[dateOnly].pnl_usd += (day.pnl_usd ?? day.pnl ?? 0);
          dailyMap[dateOnly].trades += (day.trades ?? 0);
          dailyMap[dateOnly].wins += (day.wins ?? 0);
          dailyMap[dateOnly].losses += (day.losses ?? 0);
        }
      });
    });
  }

  const sortedDates = Object.keys(dailyMap).sort();
  let runningBalance = accountSizeVal;
  const dailyBreakdown = sortedDates.map(date => {
    const dayData = dailyMap[date];
    runningBalance += dayData.pnl_usd;
    return {
      date,
      pnl_usd: Math.round(dayData.pnl_usd * 100) / 100,
      balance: Math.round(runningBalance * 100) / 100,
      trades: dayData.trades,
      wins: dayData.wins,
      losses: dayData.losses,
    };
  });

  // Calculate max drawdown percentage of the combined balance series
  let maxDDPct = 0;
  let peakBal = accountSizeVal;
  let runningBal = accountSizeVal;
  sortedDates.forEach(date => {
    const dayData = dailyMap[date];
    runningBal += dayData.pnl_usd;
    if (runningBal > peakBal) {
      peakBal = runningBal;
    }
    const ddPct = peakBal > 0 ? ((peakBal - runningBal) / peakBal) * 100 : 0;
    if (ddPct > maxDDPct) {
      maxDDPct = ddPct;
    }
  });

  const maxDDPctFallback = Math.max(0, ...results.map(r => r.max_drawdown_pct ?? r.maxDrawdownPct ?? 0));
  const finalMaxDDPct = maxDDPct > 0 ? maxDDPct : maxDDPctFallback;

  // Sharpe and Sortino Ratios
  const dailyPnls = dailyBreakdown.map(d => d.pnl_usd);
  const dailyReturns = totalAccountCapital > 0 ? dailyPnls.map(pnl => pnl / totalAccountCapital) : [];
  let sharpeRatio = 0;
  let sortinoRatio = 0;
  
  if (dailyReturns.length >= 2) {
    const avgRet = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
    const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - avgRet, 2), 0) / (dailyReturns.length - 1);
    const stdRet = Math.sqrt(variance);
    
    if (stdRet > 0) {
      sharpeRatio = (avgRet / stdRet) * Math.sqrt(365);
    }
    
    const negReturns = dailyReturns.filter(r => r < 0);
    if (negReturns.length >= 1) {
      const downsideVariance = negReturns.reduce((sum, r) => sum + Math.pow(r, 2), 0) / negReturns.length;
      const downsideStd = Math.sqrt(downsideVariance);
      if (downsideStd > 0) {
        sortinoRatio = (avgRet / downsideStd) * Math.sqrt(365);
      }
    }
  }

  return {
    symbol: `COMBINED (${results.length} coins)`,
    total_trades: totalTrades,
    winning_trades: winTrades,
    losing_trades: lossTrades,
    long_trades: longTrades,
    short_trades: shortTrades,
    net_pnl_usd: Math.round(netPnl * 100) / 100,
    gross_pnl_usd: Math.round(grossPnl * 100) / 100,
    total_fees_usd: Math.round(fees * 10000) / 10000,
    win_rate: Math.round(winRate * 100) / 100,
    profit_factor: Math.round(pFactor * 1000) / 1000,
    max_drawdown_usd: Math.round(maxDD * 100) / 100,
    max_drawdown_pct: Math.round(finalMaxDDPct * 100) / 100,
    maxDrawdownPct: Math.round(finalMaxDDPct * 100) / 100,
    coins: results.length,
    timeframe: results[0]?.timeframe,
    direction: results[0]?.direction,
    date_from: results[0]?.date_from,
    date_to: results[results.length - 1]?.date_to ?? results[0]?.date_to,
    account_size: accountSizeVal,
    trades,
    daily_breakdown: dailyBreakdown,
    
    total_account_capital: totalAccountCapital,
    allowed_trading_capital: allowedTradingCapital,
    reserve_capital: reserveCapital,
    risk_amount_per_trade: Math.round(riskAmountPerTrade * 100) / 100,
    roi_on_allowed_capital: Math.round(roiOnAllowedCapital * 100) / 100,
    roi_on_total_capital: Math.round(roiOnTotalCapital * 100) / 100,
    total_rr_win: Math.round(totalRrWin * 100) / 100,
    total_rr_loss: Math.round(totalRrLoss * 100) / 100,
    net_pnl_rr: Math.round(netPnlRr * 100) / 100,
    largest_win_usd: Math.round(largestWinUsd * 100) / 100,
    largest_loss_usd: Math.round(largestLossUsd * 100) / 100,
    avg_win_usd: Math.round((winTrades > 0 ? grossProfit / winTrades : 0) * 100) / 100,
    avg_loss_usd: Math.round((lossTrades > 0 ? -grossLoss / lossTrades : 0) * 100) / 100,
    sharpe_ratio: Math.round(sharpeRatio * 10000) / 10000,
    sortino_ratio: Math.round(sortinoRatio * 10000) / 10000,
  };
}
