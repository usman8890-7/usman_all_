'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { api, backtestApi, settingsApi } from '@/lib/api';
import {
  Trash2, Sliders, RefreshCw, Clock,
  TrendingUp, TrendingDown, Sparkles, AlertTriangle,
  ChevronDown, ChevronUp, Download, Award, Database, Percent
} from 'lucide-react';

interface BacktestHistoryProps {
  marketType: 'futures' | 'spot';
  onLoadSettings: (config: Record<string, unknown>, symbols: string[]) => void;
  onViewReport: (run: any) => void;
}

const STRATEGY_LABELS: Record<string, string> = {
  smc_holy_combo: 'Strategy 1 — SMC Combo',
  liquidity_sweep_reversal: 'Strategy 2 — Sweep Rev',
  mean_reversion: 'Strategy 3 — Mean Rev',
  smc_multi_confirmation: 'Strategy 4 — Multi Confirm',
};

export default function BacktestHistory({ marketType, onLoadSettings, onViewReport }: BacktestHistoryProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Filter & Sort States
  const [filterStrategy, setFilterStrategy] = useState<string>('all');
  const [profitableOnly, setProfitableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('recent');
  
  // Downloading indicator state
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});

  // Fetch history from API
  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await backtestApi.getHistory({ market_type: marketType, limit: 100 });
      if (Array.isArray(res.data)) {
        setRuns(res.data);
      } else {
        setRuns([]);
      }
    } catch (err: any) {
      console.error('Failed to load backtest history:', err);
      setError(err?.message || 'Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [marketType]);

  // Compute Aggregated Database Statistics
  const aggregatedStats = useMemo(() => {
    if (!runs || runs.length === 0) {
      return { total: 0, pnl: 0, avgWr: 0, bestPnl: 0, bestSymbol: 'N/A' };
    }
    let totalPnl = 0;
    let totalWr = 0;
    let bestPnl = -Infinity;
    let bestSymbol = 'N/A';

    runs.forEach(r => {
      const pnl = r.net_pnl_usd ?? 0;
      totalPnl += pnl;
      totalWr += r.win_rate ?? 0;
      if (pnl > bestPnl) {
        bestPnl = pnl;
        bestSymbol = r.symbol || 'N/A';
      }
    });

    return {
      total: runs.length,
      pnl: totalPnl,
      avgWr: totalWr / runs.length,
      bestPnl: bestPnl === -Infinity ? 0 : bestPnl,
      bestSymbol: bestSymbol.length > 20 ? bestSymbol.substring(0, 17) + '...' : bestSymbol,
    };
  }, [runs]);

  // Process sorting, filtering, and searching
  const processedRuns = useMemo(() => {
    let list = [...runs];

    // 1. Search Query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      list = list.filter(run => {
        const sym = (run.symbol || '').toLowerCase();
        const tf = (run.timeframe || '').toLowerCase();
        return sym.includes(query) || tf.includes(query);
      });
    }

    // 2. Strategy Filter
    if (filterStrategy !== 'all') {
      list = list.filter(run => {
        const config = run.config || {};
        return config.strategy_id === filterStrategy;
      });
    }

    // 3. Profitable Only Filter
    if (profitableOnly) {
      list = list.filter(run => (run.net_pnl_usd ?? 0) > 0);
    }

    // 4. Sorting
    list.sort((a, b) => {
      if (sortBy === 'pnl_desc') {
        return (b.net_pnl_usd ?? 0) - (a.net_pnl_usd ?? 0);
      }
      if (sortBy === 'pnl_asc') {
        return (a.net_pnl_usd ?? 0) - (b.net_pnl_usd ?? 0);
      }
      if (sortBy === 'wr') {
        return (b.win_rate ?? 0) - (a.win_rate ?? 0);
      }
      if (sortBy === 'pf') {
        return (b.profit_factor ?? 0) - (a.profit_factor ?? 0);
      }
      // default: recent
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });

    return list;
  }, [runs, searchQuery, filterStrategy, profitableOnly, sortBy]);

  // Checkbox handlers
  const allSelected = useMemo(() => {
    return processedRuns.length > 0 && processedRuns.every(run => selectedIds.includes(run.id));
  }, [processedRuns, selectedIds]);

  const handleSelectAll = () => {
    if (allSelected) {
      const processedIds = processedRuns.map(r => r.id);
      setSelectedIds(prev => prev.filter(id => !processedIds.includes(id)));
    } else {
      setSelectedIds(prev => {
        const next = [...prev];
        processedRuns.forEach(r => {
          if (!next.includes(r.id)) next.push(r.id);
        });
        return next;
      });
    }
  };

  const handleSelectOne = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleRowExpanded = (id: number) => {
    setExpandedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Delete Handlers
  const handleDeleteOne = (id: number, symbol: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Delete Backtest Run',
      message: `Are you sure you want to delete this backtest run for ${symbol}?`,
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await backtestApi.deleteBatch([id]);
          setSelectedIds(prev => prev.filter(x => x !== id));
          setExpandedIds(prev => prev.filter(x => x !== id));
          await fetchHistory();
        } catch (err: any) {
          alert(err?.message || 'Failed to delete entry');
        } finally {
          setActionLoading(false);
        }
      }
    });
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    setConfirmConfig({
      isOpen: true,
      title: 'Delete Selected Runs',
      message: `Are you sure you want to delete the ${selectedIds.length} selected backtest runs?`,
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await backtestApi.deleteBatch(selectedIds);
          setSelectedIds([]);
          setExpandedIds([]);
          await fetchHistory();
        } catch (err: any) {
          alert(err?.message || 'Failed to delete selected runs');
        } finally {
          setActionLoading(false);
        }
      }
    });
  };

  const handleClearAll = () => {
    setConfirmConfig({
      isOpen: true,
      title: 'Clear History',
      message: 'WARNING! Are you sure you want to CLEAR ALL past backtest history?',
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await backtestApi.clearHistory({ market_type: marketType });
          setSelectedIds([]);
          setExpandedIds([]);
          await fetchHistory();
        } catch (err: any) {
          alert(err?.message || 'Failed to clear history');
        } finally {
          setActionLoading(false);
        }
      }
    });
  };

  // Load Settings
  const handleLoadSettings = async (runId: number) => {
    setLoading(true);
    try {
      const res = await backtestApi.getRun(runId);
      const config = res.data?.config;
      if (!config) {
        throw new Error('Config parameters not found in this run');
      }

      const formState: any = { ...config };
      const stringKeys = [
        'days', 'account_size', 'risk_pct', 'reward_ratio', 'max_trades_per_day',
        'max_concurrent', 'maker_fee', 'taker_fee', 'allocated_size', 'entry_offset',
        'partial_pct', 'account_loss_limit_usd', 'loss_limit_pct'
      ];
      stringKeys.forEach(k => {
        if (formState[k] !== undefined && formState[k] !== null) {
          formState[k] = String(formState[k]);
        } else {
          formState[k] = '';
        }
      });

      localStorage.setItem(`ss_bt_form_${marketType}`, JSON.stringify(formState));

      const symbols = config.symbols || (config.symbol ? [config.symbol] : []);
      localStorage.setItem(`ss_bt_symbols_${marketType}`, JSON.stringify(symbols));

      const isMulti = symbols.length > 1;
      localStorage.setItem(`ss_bt_multimode_${marketType}`, isMulti ? 'true' : 'false');

      // Strategy 4 parameters
      localStorage.setItem(`ss_bt_smc4_htfbias_${marketType}`, String(!!config.htf_bias_enabled));
      localStorage.setItem(`ss_bt_smc4_htftfs_${marketType}`, JSON.stringify(config.htf_bias_timeframe ? [config.htf_bias_timeframe] : []));
      localStorage.setItem(`ss_bt_smc4_seq_${marketType}`, String(!!config.sequential_trades_only));
      localStorage.setItem(`ss_bt_smc4_dirlock_${marketType}`, String(!!config.direction_lock));
      localStorage.setItem(`ss_bt_smc4_pyr_${marketType}`, String(!!config.allow_pyramiding));
      localStorage.setItem(`ss_bt_smc4_mincond_${marketType}`, String(config.min_conditions ?? 3));

      try {
        await settingsApi.saveBacktest(marketType, { form: formState });
      } catch (dbErr) {
        console.warn('Failed to sync settings database on settings load:', dbErr);
      }

      onLoadSettings(formState, symbols);
    } catch (err: any) {
      alert(err.message || 'Failed to load configuration settings');
    } finally {
      setLoading(false);
    }
  };

  // Exporter Download
  const handleDownloadReport = async (runId: number, format: string, symbol: string) => {
    const loaderKey = `${runId}_${format}`;
    setDownloadingIds(prev => ({ ...prev, [loaderKey]: true }));
    try {
      const res = await api.get(`/api/v1/backtest/${runId}/export/${format}`, {
        responseType: 'blob'
      });
      
      const blob = new Blob([res.data], {
        type: format === 'csv' 
          ? 'text/csv' 
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backtest_${symbol.replace(/[\s,]+/g, '_')}_run_${runId}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      console.error('Failed to download report:', err);
      alert('Failed to download report: ' + (err.message || String(err)));
    } finally {
      setDownloadingIds(prev => ({ ...prev, [loaderKey]: false }));
    }
  };

  const pnlColor = (v: number) => (v >= 0 ? 'var(--profit)' : 'var(--loss)');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      
      {/* ── MINIMALIST FLAT OVERVIEW CARDS (No gradients/colors in background) ── */}
      {runs.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 12,
        }}>
          {/* Card 1: Simulations Done */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <Database size={16} color="var(--text-muted)" />
            <div>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Vault Runs</span>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>{aggregatedStats.total} Logs</div>
            </div>
          </div>

          {/* Card 2: Cumulative net returns */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            {aggregatedStats.pnl >= 0 ? <TrendingUp size={16} color="var(--profit)" /> : <TrendingDown size={16} color="var(--loss)" />}
            <div>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Cumulative Return</span>
              <div style={{ fontSize: 16, fontWeight: 900, color: pnlColor(aggregatedStats.pnl), fontFamily: 'var(--font-mono)', marginTop: 1 }}>
                {aggregatedStats.pnl >= 0 ? '+' : ''}${aggregatedStats.pnl.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Card 3: Avg Win Rate */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <Percent size={16} color="var(--accent)" />
            <div>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Average Win Rate</span>
              <div style={{ fontSize: 16, fontWeight: 800, color: aggregatedStats.avgWr >= 50 ? 'var(--profit)' : 'var(--loss)', fontFamily: 'var(--font-mono)', marginTop: 1 }}>
                {aggregatedStats.avgWr.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Card 4: Best asset */}
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <Award size={16} color="var(--warning)" />
            <div>
              <span style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Best Performer</span>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>
                {aggregatedStats.bestSymbol}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── FILTER & SORT CONTROLS PANEL (Flat look) ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        padding: '10px 16px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: 10,
      }}>
        {/* Left filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: '1 1 auto' }}>
          {processedRuns.length > 0 && (
            <button
              type="button"
              onClick={handleSelectAll}
              style={{
                background: allSelected ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                fontSize: 10.5,
                fontWeight: 700,
                padding: '5px 10px',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              {allSelected ? 'Deselect All' : 'Select All'}
            </button>
          )}

          <input
            type="text"
            placeholder="Search coin/timeframe..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              borderRadius: 6,
              color: 'var(--text-primary)',
              padding: '5px 10px',
              fontSize: 11.5,
              outline: 'none',
              width: '100%',
              maxWidth: 180,
            }}
          />

          {/* Strategy Select */}
          <select
            value={filterStrategy}
            onChange={(e) => setFilterStrategy(e.target.value)}
            style={{
              height: 28,
              padding: '0 8px',
              fontSize: 11,
              fontWeight: 700,
              borderRadius: 6,
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <option value="all">All Strategies</option>
            <option value="smc_holy_combo">Strategy 1 (SMC)</option>
            <option value="liquidity_sweep_reversal">Strategy 2 (Sweep)</option>
            <option value="mean_reversion">Strategy 3 (Mean Rev)</option>
            <option value="smc_multi_confirmation">Strategy 4 (Confirm)</option>
          </select>

          {/* Sorter */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{
              height: 28,
              padding: '0 8px',
              fontSize: 11,
              fontWeight: 700,
              borderRadius: 6,
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <option value="recent">Sort by: Recent</option>
            <option value="pnl_desc">Sort by: P&L Gainers</option>
            <option value="pnl_asc">Sort by: P&L Losers</option>
            <option value="wr">Sort by: Win Rate</option>
            <option value="pf">Sort by: Profit Factor</option>
          </select>

          {/* Profitable only */}
          <div 
            onClick={() => setProfitableOnly(!profitableOnly)}
            style={{ 
              display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
              userSelect: 'none', padding: '4px 10px', borderRadius: 6, 
              border: '1px solid ' + (profitableOnly ? 'var(--profit)' : 'var(--border-color)'),
              transition: 'all 0.15s',
            }}
          >
            <input 
              type="checkbox" 
              checked={profitableOnly}
              onChange={() => {}}
              style={{ accentColor: 'var(--profit)', cursor: 'pointer', transform: 'scale(0.9)' }}
            />
            <span style={{ fontSize: 10.5, fontWeight: 700, color: profitableOnly ? 'var(--profit)' : 'var(--text-secondary)' }}>
              Wins Only
            </span>
          </div>

          <button
            type="button"
            onClick={fetchHistory}
            disabled={loading || actionLoading}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: 6,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={11} style={{ animation: loading ? 'spin 1.2s linear infinite' : 'none' }} />
          </button>
        </div>

        {/* Right Deletions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={actionLoading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 10px',
                borderRadius: 6,
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: 'var(--loss)',
                fontSize: 10.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={11} /> Delete ({selectedIds.length})
            </button>
          )}

          <button
            type="button"
            onClick={handleClearAll}
            disabled={actionLoading || runs.length === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '5px 10px',
              borderRadius: 6,
              background: 'rgba(239, 68, 68, 0.04)',
              border: '1px solid rgba(239, 68, 68, 0.15)',
              color: 'rgba(239, 68, 68, 0.85)',
              fontSize: 10.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Clear All
          </button>
        </div>
      </div>

      {/* ── ALIGNED MINIMALIST CARD TABLE (spreadsheet style layout) ── */}
      <div>
        {loading && runs.length === 0 ? (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            padding: 30,
            textAlign: 'center',
            color: 'var(--text-muted)',
          }}>
            <RefreshCw size={20} className="spin" style={{ animation: 'spin 1.2s linear infinite', margin: '0 auto 8px' }} />
            <span style={{ fontSize: 11.5 }}>Fetching simulation history...</span>
          </div>
        ) : error ? (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            padding: 24,
            textAlign: 'center',
            color: 'var(--loss)',
          }}>
            <AlertTriangle size={24} style={{ margin: '0 auto 8px' }} />
            <div style={{ fontSize: 12, fontWeight: 700 }}>Synchronization Failure</div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{error}</p>
            <button className="btn btn-ghost btn-sm" onClick={fetchHistory} style={{ marginTop: 10 }}>Retry</button>
          </div>
        ) : processedRuns.length === 0 ? (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 12,
            padding: 30,
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: 11.5,
          }}>
            <span>No simulation runs match selected filter settings.</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {processedRuns.map((run, idx) => {
              const isCombined = run.symbol.toLowerCase().startsWith('combined') || run.symbol.includes(',');
              const isSelected = selectedIds.includes(run.id);
              const isExpanded = expandedIds.includes(run.id);
              const config = run.config || {};

              const dateStr = run.created_at
                ? new Date(run.created_at).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
                : 'N/A';

              const netPnl = run.net_pnl_usd ?? 0;
              const winRate = run.win_rate ?? 0;
              const totalTrades = run.total_trades ?? 0;
              const pFactor = run.profit_factor ?? 0;
              const strategyName = STRATEGY_LABELS[config.strategy_id] || config.strategy_id || 'N/A';
              const timeframe = run.timeframe || config.timeframe || 'N/A';
              const direction = run.direction || config.direction || 'BOTH';
              
              // Wins/Losses for progress bar
              const winsCount = Math.round(totalTrades * (winRate / 100));
              const lossesCount = totalTrades - winsCount;
              const winPercent = totalTrades > 0 ? (winsCount / totalTrades) * 100 : 0;
              const lossPercent = totalTrades > 0 ? (lossesCount / totalTrades) * 100 : 0;

              const periodStr = run.date_from && run.date_to
                ? `${run.date_from} → ${run.date_to}`
                : config.date_from && config.date_to
                  ? `${config.date_from} → ${config.date_to}`
                  : `${config.days || 45}d`;

              // Mini clean status tag
              let tierText = 'UNDERPERFORM';
              let tierColor = 'var(--text-muted)';
              if (pFactor >= 2.0) {
                tierText = 'ELITE';
                tierColor = 'var(--warning)';
              } else if (pFactor >= 1.0) {
                tierText = 'PROFIT';
                tierColor = 'var(--profit)';
              }

              return (
                <div
                  key={run.id}
                  style={{
                    background: isSelected 
                      ? 'var(--accent-dim)' 
                      : 'var(--bg-card)',
                    border: '1px solid ' + (isExpanded ? 'var(--border-accent)' : 'var(--border-color)'),
                    borderRadius: 8,
                    padding: '10px 14px',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    cursor: 'pointer',
                  }}
                  onClick={() => onViewReport({
                    id: run.id,
                    run_id: run.id,
                    symbol: run.symbol,
                    timeframe: run.timeframe,
                    direction: run.direction,
                    isPortfolioCombined: isCombined
                  })}
                  onMouseEnter={(e) => {
                    if (!isSelected && !isExpanded) {
                      e.currentTarget.style.borderColor = 'var(--border-accent)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected && !isExpanded) {
                      e.currentTarget.style.borderColor = 'var(--border-color)';
                    }
                  }}
                >
                  {/* Clean row with absolute column alignment for table look */}
                  <div style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: 10,
                    width: '100%',
                    flexWrap: 'wrap',
                  }}>
                    
                    {/* Column 1: Identity Index, Date, Symbol, Tested Period */}
                    <div style={{ width: 310, display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: 8,
                        fontWeight: 800,
                        color: isSelected ? 'var(--bg-primary)' : 'var(--text-secondary)',
                        background: isSelected ? 'var(--accent)' : 'var(--bg-secondary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 4,
                        padding: '1px 4px',
                        minWidth: 20,
                        textAlign: 'center',
                      }} onClick={(e) => { e.stopPropagation(); handleSelectOne(run.id); }}>#{idx + 1}</span>

                      {/* Date */}
                      <span style={{ color: 'var(--text-muted)', fontSize: 9.5, fontWeight: 500, marginRight: 4 }}>
                        {dateStr}
                      </span>

                      {/* Symbol */}
                      {isCombined ? (
                        <span style={{
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-bright)',
                          fontWeight: 800,
                          fontSize: 10,
                          background: 'var(--bg-secondary)',
                          padding: '1px 4px',
                          borderRadius: 4,
                          border: '1px solid var(--border-color)',
                          whiteSpace: 'nowrap',
                        }}>
                          PORTFOLIO ({config.symbols?.length || 0}) · {timeframe}
                        </span>
                      ) : (
                        <span style={{
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-bright)',
                          fontWeight: 800,
                          fontSize: 10,
                          background: 'var(--bg-secondary)',
                          padding: '1px 4px',
                          borderRadius: 4,
                          border: '1px solid var(--border-color)',
                          whiteSpace: 'nowrap',
                        }}>
                          {run.symbol} · {timeframe}
                        </span>
                      )}
                      <span style={{
                        flexBasis: '100%',
                        marginLeft: 28,
                        color: 'var(--text-muted)',
                        fontSize: 9,
                        fontWeight: 700,
                        lineHeight: 1.25,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        Date Range: <span style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{periodStr}</span>
                      </span>
                    </div>

                    {/* Column 2: Strategy name (width: 150px) */}
                    <div style={{ width: 150, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 700 }}>
                        {strategyName}
                      </span>
                    </div>

                    <div style={{
                      width: 178,
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 7px',
                      borderRadius: 6,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      fontSize: 9.5,
                      fontWeight: 800,
                      fontFamily: 'var(--font-mono)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }} title={`Backtest period: ${periodStr}`}>
                      <Clock size={10} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{periodStr}</span>
                    </div>

                    {/* Column 3: Net Return P&L (width: 110px) */}
                    <div style={{ width: 110, flexShrink: 0 }}>
                      <span style={{ fontSize: 8.5, color: 'var(--text-muted)', marginRight: 4, textTransform: 'uppercase' }}>P&L:</span>
                      <span style={{ fontSize: 11.5, fontWeight: 800, color: pnlColor(netPnl), fontFamily: 'var(--font-mono)' }}>
                        {netPnl >= 0 ? '+' : ''}{netPnl.toFixed(2)}
                      </span>
                    </div>

                    {/* Column 4: Win Rate (width: 80px) */}
                    <div style={{ width: 80, flexShrink: 0 }}>
                      <span style={{ fontSize: 8.5, color: 'var(--text-muted)', marginRight: 4, textTransform: 'uppercase' }}>WR:</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                        {winRate.toFixed(1)}%
                      </span>
                    </div>

                    {/* Column 5: Total Trades (width: 80px) */}
                    <div style={{ width: 80, flexShrink: 0 }}>
                      <span style={{ fontSize: 8.5, color: 'var(--text-muted)', marginRight: 4, textTransform: 'uppercase' }}>TRADES:</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                        {totalTrades}
                      </span>
                    </div>

                    {/* Column 6: Sharpe Ratio (width: 80px) */}
                    <div style={{ width: 80, flexShrink: 0 }}>
                      <span style={{ fontSize: 8.5, color: 'var(--text-muted)', marginRight: 4, textTransform: 'uppercase' }}>SHARPE:</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                        {(run.sharpe_ratio !== undefined && run.sharpe_ratio !== null) ? Number(run.sharpe_ratio).toFixed(2) : '0.00'}
                      </span>
                    </div>

                    {/* Column 7: Profit Factor (width: 80px) */}
                    <div style={{ width: 80, flexShrink: 0 }}>
                      <span style={{ fontSize: 8.5, color: 'var(--text-muted)', marginRight: 4, textTransform: 'uppercase' }}>PF:</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: tierColor, fontFamily: 'var(--font-mono)' }}>
                        {pFactor.toFixed(2)}
                      </span>
                    </div>

                    {/* Column 8: Actions aligned flat on the right (flex-grow) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleLoadSettings(run.id); }}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--accent)',
                          fontSize: 9,
                          fontWeight: 700,
                          padding: '3px 6px',
                          borderRadius: 4,
                          cursor: 'pointer',
                        }}
                      >
                        Load
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewReport({
                            id: run.id,
                            run_id: run.id,
                            symbol: run.symbol,
                            timeframe: run.timeframe,
                            direction: run.direction,
                            isPortfolioCombined: isCombined
                          });
                        }}
                        style={{
                          background: 'var(--bg-secondary)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-bright)',
                          fontSize: 9,
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 4,
                          cursor: 'pointer',
                        }}
                      >
                        Report ➔
                      </button>

                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDeleteOne(run.id, run.symbol); }}
                        disabled={actionLoading}
                        style={{
                          background: 'transparent',
                          border: '1px solid transparent',
                          color: 'var(--text-muted)',
                          padding: '3px 5px',
                          borderRadius: 4,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.color = 'var(--loss)'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      >
                        <Trash2 size={10} />
                      </button>

                      <div 
                        style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', paddingLeft: 4, cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRowExpanded(run.id);
                        }}
                      >
                        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </div>
                    </div>
                  </div>

                  {/* ── ACCORDION DETAILS PANELS (Minimalist list drawers) ── */}
                  {isExpanded && (
                    <div 
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        background: 'rgba(0,0,0,0.15)',
                        borderTop: '1px solid var(--border-color)',
                        marginTop: 8,
                        padding: '10px 12px 4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      {/* 3-column clean metadata listing */}
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: 14,
                        fontSize: 11,
                      }}>
                        {/* Financial Parameters */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <span style={{ fontSize: 8.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Financials</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Account Capital:</span>
                            <span style={{ fontWeight: 700 }}>${Number(config.account_size ?? 10000).toLocaleString()}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Allocated Size:</span>
                            <span style={{ fontWeight: 700 }}>${Number(config.allocated_size ?? config.account_size ?? 1000).toLocaleString()}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Position sizing:</span>
                            <span style={{ fontWeight: 700 }}>{config.risk_pct}% / {(config.allocation_mode || 'per_coin').replace('_', ' ')}</span>
                          </div>
                        </div>

                        {/* Trade Parameters */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <span style={{ fontSize: 8.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Risk Parameters</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Reward Ratio:</span>
                            <span style={{ fontWeight: 700 }}>{config.reward_ratio ?? 2}R</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Compounding:</span>
                            <span style={{ fontWeight: 700 }}>
                              {config.compounding_enabled ? `${config.compounding_reinvest_pct}% (${config.compounding_frequency})` : 'Disabled'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Concurrency:</span>
                            <span style={{ fontWeight: 700 }}>{config.max_concurrent || 'No Limit'}</span>
                          </div>
                        </div>

                        {/* Limits and Platform details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <span style={{ fontSize: 8.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Execution config</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Market Platform:</span>
                            <span style={{ fontWeight: 700, textTransform: 'uppercase' }}>{config.exchange} · {config.market_type}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Exchange Fees:</span>
                            <span style={{ fontWeight: 700 }}>{(config.maker_fee * 100).toFixed(2)}% / {(config.taker_fee * 100).toFixed(2)}%</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-muted)' }}>Daily loss limit:</span>
                            <span style={{ fontWeight: 700, color: config.loss_limit_pct ? 'var(--loss)' : 'var(--text-muted)' }}>
                              {config.loss_limit_pct ? `${config.loss_limit_pct}%` : 'Disabled'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Outcomes horizontal progress bar (flat matte styling) */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, fontWeight: 700 }}>
                          <span style={{ color: 'var(--text-muted)' }}>OUTCOME DISTRIBUTION</span>
                          <span>
                            <strong>{totalTrades} Trades</strong> · 
                            <span style={{ color: 'var(--profit)', marginLeft: 6 }}>{winsCount} Wins ({winPercent.toFixed(1)}%)</span>
                            <span style={{ color: 'var(--text-muted)', margin: '0 3px' }}>/</span>
                            <span style={{ color: 'var(--loss)', marginLeft: 6 }}>{lossesCount} Losses ({lossPercent.toFixed(1)}%)</span>
                          </span>
                        </div>
                        {totalTrades > 0 ? (
                          <div style={{ height: 6, borderRadius: 3, display: 'flex', overflow: 'hidden', background: 'var(--bg-input)' }}>
                            <div style={{ width: `${winPercent}%`, background: 'var(--profit)' }} />
                            <div style={{ width: `${lossPercent}%`, background: 'var(--loss)' }} />
                          </div>
                        ) : (
                          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', fontStyle: 'italic' }}>No trades recorded.</div>
                        )}
                      </div>

                      {/* Exporters downloads */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderTop: '1px dashed var(--border-color)',
                        paddingTop: 8,
                        marginTop: 4,
                      }}>
                        <span style={{ fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 600 }}>Download Backtest Data Sheets:</span>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            disabled={downloadingIds[`${run.id}_csv`]}
                            onClick={() => handleDownloadReport(run.id, 'csv', run.symbol)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 4,
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-secondary)',
                              fontSize: 9.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <Download size={9} />
                            <span>{downloadingIds[`${run.id}_csv`] ? 'Processing...' : 'CSV'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={downloadingIds[`${run.id}_xlsx`]}
                            onClick={() => handleDownloadReport(run.id, 'xlsx', run.symbol)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 8px',
                              borderRadius: 4,
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-bright)',
                              fontSize: 9.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <Download size={9} />
                            <span>{downloadingIds[`${run.id}_xlsx`] ? 'Processing...' : 'Excel (.xlsx)'}</span>
                          </button>
                        </div>
                      </div>

                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {mounted && confirmConfig.isOpen && createPortal(
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(7, 11, 20, 0.93)',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999999,
          padding: '24px',
        }}>
          <div style={{
            width: '100%',
            maxWidth: '450px',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            textAlign: 'center',
            position: 'relative',
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Alert Triangle SVG Icon */}
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <AlertTriangle size={42} color="#ef4444" />
              </div>

              {/* Title */}
              <h3 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>
                {confirmConfig.title}
              </h3>

              {/* Message */}
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: '1.6', color: 'rgba(255, 255, 255, 0.6)' }}>
                {confirmConfig.message}
              </p>

              {/* Buttons */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
                  style={{
                    padding: '12px 28px',
                    borderRadius: 30,
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                  }}
                >
                  No, Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmConfig(prev => ({ ...prev, isOpen: false }));
                    confirmConfig.onConfirm();
                  }}
                  style={{
                    padding: '12px 28px',
                    borderRadius: 30,
                    border: 'none',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 15px rgba(239, 68, 68, 0.4)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#dc2626';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.6)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#ef4444';
                    e.currentTarget.style.boxShadow = '0 4px 15px rgba(239, 68, 68, 0.4)';
                  }}
                >
                  Yes, Proceed
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
