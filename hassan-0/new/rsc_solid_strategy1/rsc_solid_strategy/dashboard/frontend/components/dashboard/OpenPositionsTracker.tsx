'use client';

import { useState, useEffect, Fragment, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { dashboardApi } from '@/lib/api';
import { fmt, colors } from '@/lib/utils';
import { Activity, X, Edit3, ChevronRight, Loader2, Search, ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { usePersistentTableState, useDebounce, exportTableToCSV, highlightSearchMatch } from '@/lib/tableUtils';
import { useTrading } from '@/context/TradingContext';

interface OpenPositionsTrackerProps {
  positions: any[];
  prices?: Record<string, number>;
  onRefresh: () => void;
}

const STRATEGY_LABELS: Record<string, string> = {
  smc_holy_combo: 'Strategy 1',
  liquidity_sweep_reversal: 'Strategy 2',
  mean_reversion: 'Strategy 3',
  smc_multi_confirmation: 'Strategy 4',
};

function strategyLabel(id?: string) {
  if (!id) return 'Strategy N/A';
  return STRATEGY_LABELS[id] || id;
}

function positionSourceLine(pos: any) {
  const source = pos.trade_source || {};
  const strategy = strategyLabel(source.strategy_id || pos.strategy_id);
  const timeframe = source.timeframe || pos.timeframe || 'N/A';
  const botId = source.bot_id || pos.bot_id;
  const market = (pos.market_type || source.market_type || '').toUpperCase();
  return `${market ? `${market} · ` : ''}${strategy} · ${timeframe}${botId ? ` · #${botId}` : ''}`;
}

const DropdownItem = ({ onClick, children, isDanger }: { onClick: () => void; children: ReactNode; isDanger?: boolean }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '8px 12px',
        fontSize: 11,
        color: isDanger ? 'rgb(248, 113, 113)' : 'var(--text-primary)',
        background: hovered ? 'var(--bg-primary)' : 'transparent',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        transition: 'background 0.2s',
      }}
    >
      {children}
    </div>
  );
};

export function OpenPositionsTracker({ positions, prices = {}, onRefresh }: OpenPositionsTrackerProps) {
  const { mode } = useTrading();
  const [modifyId, setModifyId] = useState<number | null>(null);
  const [modifyForm, setModifyForm] = useState({ stop_loss: '', take_profit: '' });
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [closeAllMode, setCloseAllMode] = useState<'paper' | 'testnet' | 'live' | 'all' | null>(null);
  const [closeAllDropdownOpen, setCloseAllDropdownOpen] = useState(false);
  const [closeAllInProgress, setCloseAllInProgress] = useState(false);
  const [closeAllForce, setCloseAllForce] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check if there are active positions for the current active mode
  const activeModePositions = positions.filter((p: any) => p.mode?.toLowerCase() === mode?.toLowerCase());
  const isCloseAllDisabled = activeModePositions.length === 0;

  // Resizable container height state (default to 240px)
  const [containerHeight, setContainerHeight] = useState(240);

  // Table search & sort states using persistent utility
  const [tableState, setTableState] = usePersistentTableState('ss_open_positions_table_state', {
    sortColumn: '',
    sortDirection: 'asc' as 'asc' | 'desc',
  });

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebounce(searchTerm, 120);

  const sortColumn = tableState.sortColumn;
  const sortDirection = tableState.sortDirection;

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setTableState(prev => ({
        ...prev,
        sortDirection: prev.sortDirection === 'asc' ? 'desc' : 'asc'
      }));
    } else {
      setTableState({
        sortColumn: column,
        sortDirection: 'asc'
      });
    }
  };

  const renderSortIndicator = (column: string) => {
    if (sortColumn !== column) return <span style={{ opacity: 0.3, marginLeft: 4 }}>↕</span>;
    return sortDirection === 'asc'
      ? <ChevronUp size={10} style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4, color: 'var(--accent)' }} />
      : <ChevronDown size={10} style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 4, color: 'var(--accent)' }} />;
  };

  // CSV Exporter
  const priceDistancePct = (entry: any, target: any) => {
    const entryNum = Number(entry);
    const targetNum = Number(target);
    if (!entryNum || !Number.isFinite(entryNum) || !Number.isFinite(targetNum) || targetNum <= 0) return null;
    return Math.abs(targetNum - entryNum) / Math.abs(entryNum) * 100;
  };

  const hasValidPrice = (value: any) => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
  };

  const formatMaybePrice = (value: any) => hasValidPrice(value) ? fmt.price(value) : '--';

  const formatMaybePct = (value: number | null) => value == null ? '--' : `${value.toFixed(2)}%`;

  const formatRiskReward = (value: any) => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? `1:${num}` : '--';
  };

  const formatOpenedTime = (openedAt?: string) => {
    if (!openedAt) return '—';
    return fmt.ts(openedAt);
  };

  const formatOpenDuration = (openedAt?: string) => {
    if (!openedAt) return '—';
    const cleanStr = openedAt.endsWith('Z') || openedAt.includes('+') ? openedAt : `${openedAt}Z`;
    const openedMs = new Date(cleanStr).getTime();
    if (!Number.isFinite(openedMs)) return '—';
    const diffMs = Math.max(0, nowTs - openedMs);
    const totalMinutes = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const mins = totalMinutes % 60;
    
    if (days > 0) {
      return `${days}d ${hours}h`;
    }
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    if (mins === 0) {
      return '<1m';
    }
    return `${mins}m`;
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Pair', 'Strategy Source', 'Side', 'Mode', 'Size', 'Entry Price', 'Mark Price', 'Stop Loss', 'SL %', 'Take Profit', 'TP %', 'Opened At', 'Open Duration', 'Unrealized PNL ($)', 'Unrealized PNL (%)', 'Risk Reward'];
    const rows = filteredPositions.map((pos: any) => [
      pos.id,
      pos.pair,
      positionSourceLine(pos),
      pos.side,
      pos.mode,
      pos.size,
      pos.entry_price,
      pos.mark_price,
      pos.stop_loss,
      formatMaybePct(priceDistancePct(pos.entry_price, pos.stop_loss)),
      pos.take_profit,
      formatMaybePct(priceDistancePct(pos.entry_price, pos.take_profit)),
      pos.opened_at || '',
      formatOpenDuration(pos.opened_at),
      pos.unrealized_pnl,
      pos.unrealized_pnl_pct,
      formatRiskReward(pos.risk_reward)
    ]);
    exportTableToCSV(headers, rows, `open_positions_${new Date().toISOString().substring(0,10)}.csv`);
  };

  // Filter positions (using debounced term)
  const filteredPositions = positions.filter((pos: any) => {
    if (!debouncedSearchTerm) return true;
    const term = debouncedSearchTerm.toLowerCase();
    return (
      (pos.pair || '').toLowerCase().includes(term) ||
      positionSourceLine(pos).toLowerCase().includes(term) ||
      (pos.side || '').toLowerCase().includes(term) ||
      (pos.mode || '').toLowerCase().includes(term) ||
      (pos.market_type || '').toLowerCase().includes(term)
    );
  });

  // Sort positions
  const sortedPositions = [...filteredPositions].sort((a: any, b: any) => {
    if (!sortColumn) return 0;
    
    let valA = a[sortColumn];
    let valB = b[sortColumn];

    if (sortColumn === 'unrealized_pnl') {
      valA = parseFloat(a.unrealized_pnl) || 0;
      valB = parseFloat(b.unrealized_pnl) || 0;
    } else if (sortColumn === 'size') {
      valA = parseFloat(a.size) || 0;
      valB = parseFloat(b.size) || 0;
    } else if (sortColumn === 'entry_price') {
      valA = parseFloat(a.entry_price) || 0;
      valB = parseFloat(b.entry_price) || 0;
    } else if (sortColumn === 'mark_price') {
      valA = parseFloat(a.mark_price) || 0;
      valB = parseFloat(b.mark_price) || 0;
    } else if (sortColumn === 'stop_loss') {
      valA = parseFloat(a.stop_loss) || 0;
      valB = parseFloat(b.stop_loss) || 0;
    } else if (sortColumn === 'take_profit') {
      valA = parseFloat(a.take_profit) || 0;
      valB = parseFloat(b.take_profit) || 0;
    } else if (sortColumn === 'risk_reward') {
      valA = parseFloat(a.risk_reward) || 0;
      valB = parseFloat(b.risk_reward) || 0;
    } else if (sortColumn === 'opened_at') {
      valA = new Date(a.opened_at || 0).getTime();
      valB = new Date(b.opened_at || 0).getTime();
    } else if (sortColumn === 'duration') {
      valA = a.opened_at ? nowTs - new Date(a.opened_at).getTime() : 0;
      valB = b.opened_at ? nowTs - new Date(b.opened_at).getTime() : 0;
    } else {
      valA = String(valA || '').toLowerCase();
      valB = String(valB || '').toLowerCase();
    }

    if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  // Restore height from localStorage on mount
  useEffect(() => {
    try {
      const savedHeight = localStorage.getItem('ss_open_positions_container_height');
      if (savedHeight) {
        setContainerHeight(parseInt(savedHeight, 10));
      }
    } catch {}
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = containerHeight;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const newHeight = Math.max(120, startHeight + deltaY); // minimum 120px
      setContainerHeight(newHeight);
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      try {
        const finalHeight = Math.max(120, startHeight + (upEvent.clientY - startY));
        localStorage.setItem('ss_open_positions_container_height', String(finalHeight));
      } catch {}
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleClose = async (id: number, force = false) => {
    setClosing(id);
    try {
      await dashboardApi.closePosition(id, undefined, force);
      setMsg(force ? '✓ Position force closed (DB only)' : '✓ Position closed');
      onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setClosing(null);
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const handleCloseAll = async () => {
    if (!closeAllMode) return;
    setCloseAllInProgress(true);
    try {
      const res = await dashboardApi.closeAllPositions(closeAllMode, closeAllForce);
      const data = res.data;
      if (data.status === 'success' || data.status === 'partial_success') {
        const closedCount = data.closed_count;
        const failedCount = data.failed_count;
        if (failedCount > 0) {
          setMsg(`✓ Closed ${closedCount} | ✗ Failed ${failedCount}`);
        } else {
          setMsg(`✓ Closed all ${closedCount} positions`);
        }
      } else {
        setMsg('✗ Failed to close positions');
      }
      onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setCloseAllInProgress(false);
      setCloseAllMode(null);
      setCloseAllForce(false);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleModify = async (id: number) => {
    try {
      await dashboardApi.modifyPosition(
        id,
        modifyForm.stop_loss ? parseFloat(modifyForm.stop_loss) : undefined,
        modifyForm.take_profit ? parseFloat(modifyForm.take_profit) : undefined,
      );
      setMsg('✓ Position modified');
      setModifyId(null);
      onRefresh();
    } catch (e: any) {
      setMsg(`✗ ${e.message}`);
    } finally {
      setTimeout(() => setMsg(''), 3000);
    }
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      {/* ── Header ── */}
      <div style={{
        padding: '13px 18px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--bg-secondary)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'rgba(96,165,250,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Activity size={14} color="var(--accent)" />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1, whiteSpace: 'nowrap' }}>
              Open Positions
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2, whiteSpace: 'nowrap' }}>
              {positions.length} active trade{positions.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {msg && (
            <span style={{ fontSize: 11, color: msg.startsWith('✓') ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
              {msg}
            </span>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="pulse-dot" style={{ width: 7, height: 7 }} />
            <span style={{ fontSize: 10, color: 'var(--profit)', fontWeight: 800, letterSpacing: '0.05em' }}>LIVE</span>
          </div>
        </div>
      </div>

      {/* ── Search Bar ── */}
      <div style={{
        padding: '8px 16px',
        background: 'var(--bg-primary)',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type="text"
            className="input"
            placeholder="Search open positions by pair, side, mode, market..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              paddingLeft: 30,
              height: 30,
              fontSize: 11,
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-color)',
              borderRadius: 6,
            }}
          />
          <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
        </div>
        <button
          onClick={handleExportCSV}
          disabled={filteredPositions.length === 0}
          className="btn btn-ghost btn-sm"
          style={{
            height: 30,
            fontSize: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '0 10px',
            opacity: filteredPositions.length === 0 ? 0.5 : 1,
            cursor: filteredPositions.length === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          Export CSV
        </button>

        {/* ── Close All Button ── */}
        <button
          onClick={() => setCloseAllMode(mode)}
          disabled={isCloseAllDisabled}
          className="btn btn-sm"
          style={{
            height: 30,
            fontSize: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '0 12px',
            background: isCloseAllDisabled ? 'rgba(255, 255, 255, 0.02)' : 'rgba(239, 68, 68, 0.08)',
            color: isCloseAllDisabled ? 'var(--text-muted)' : 'rgb(248, 113, 113)',
            border: `1px solid ${isCloseAllDisabled ? 'var(--border-color)' : 'rgba(239, 68, 68, 0.25)'}`,
            cursor: isCloseAllDisabled ? 'not-allowed' : 'pointer',
            opacity: isCloseAllDisabled ? 0.5 : 1,
            fontWeight: 700,
            borderRadius: 8,
            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: 'none',
          }}
          onMouseEnter={(e) => {
            if (!isCloseAllDisabled) {
              e.currentTarget.style.background = 'rgb(239, 68, 68)';
              e.currentTarget.style.borderColor = 'rgb(239, 68, 68)';
              e.currentTarget.style.color = '#ffffff';
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.35)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isCloseAllDisabled) {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.25)';
              e.currentTarget.style.color = 'rgb(248, 113, 113)';
              e.currentTarget.style.boxShadow = 'none';
              e.currentTarget.style.transform = 'none';
            }
          }}
        >
          <Trash2 size={12} /> Close All
        </button>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>
          Showing {filteredPositions.length} of {positions.length}
        </div>
      </div>

      <div style={{
        position: 'relative',
        paddingBottom: '12px', // space for the resize handle
        background: 'transparent',
      }}>
        <div style={{
          height: `${containerHeight}px`,
          overflowY: 'auto',
          scrollBehavior: 'smooth',
        }}>
          {/* ── Table ── */}
          {/* ── Desktop View (Table) ── */}
          <div className="desktop-only-table" style={{ overflowX: 'auto', width: '100%' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('pair')} style={{ cursor: 'pointer', userSelect: 'none' }}>Pair {renderSortIndicator('pair')}</th>
                  <th onClick={() => handleSort('side')} style={{ cursor: 'pointer', userSelect: 'none' }}>Side {renderSortIndicator('side')}</th>
                  <th onClick={() => handleSort('mode')} style={{ cursor: 'pointer', userSelect: 'none' }}>Mode {renderSortIndicator('mode')}</th>
                  <th onClick={() => handleSort('size')} style={{ cursor: 'pointer', userSelect: 'none' }}>Size {renderSortIndicator('size')}</th>
                  <th onClick={() => handleSort('entry_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>Entry {renderSortIndicator('entry_price')}</th>
                  <th onClick={() => handleSort('mark_price')} style={{ cursor: 'pointer', userSelect: 'none' }}>Mark {renderSortIndicator('mark_price')}</th>
                  <th onClick={() => handleSort('stop_loss')} style={{ cursor: 'pointer', userSelect: 'none' }}>Stop Loss {renderSortIndicator('stop_loss')}</th>
                  <th onClick={() => handleSort('take_profit')} style={{ cursor: 'pointer', userSelect: 'none' }}>Take Profit {renderSortIndicator('take_profit')}</th>
                  <th onClick={() => handleSort('opened_at')} style={{ cursor: 'pointer', userSelect: 'none' }}>Opened {renderSortIndicator('opened_at')}</th>
                  <th onClick={() => handleSort('duration')} style={{ cursor: 'pointer', userSelect: 'none' }}>Duration {renderSortIndicator('duration')}</th>
                  <th onClick={() => handleSort('unrealized_pnl')} style={{ cursor: 'pointer', userSelect: 'none' }}>Unrl. P&L {renderSortIndicator('unrealized_pnl')}</th>
                  <th onClick={() => handleSort('risk_reward')} style={{ cursor: 'pointer', userSelect: 'none' }}>R:R {renderSortIndicator('risk_reward')}</th>
                  <th style={{ textAlign: 'right', paddingRight: 18 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPositions.length === 0 && (
                  <tr>
                    <td colSpan={13}>
                      <div style={{
                        textAlign: 'center', padding: '36px 20px',
                        color: 'var(--text-muted)', fontSize: 12,
                      }}>
                        <Activity size={24} color="var(--border-color)" style={{ marginBottom: 10 }} />
                        <div>No open positions found</div>
                        <div style={{ fontSize: 10, marginTop: 4 }}>Try adjusting your search query or start a bot</div>
                      </div>
                    </td>
                  </tr>
                )}
                {sortedPositions.map((pos: any) => {
                  const marketType = String(pos.market_type || 'futures').toLowerCase();
                  const pairClean = String(pos.pair || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
                  const livePrice = prices ? prices[`${marketType.toUpperCase()}:${pairClean}`] : null;
                  const currentMarkPrice = livePrice || pos.mark_price;
                  
                  let livePnl = pos.unrealized_pnl;
                  let livePnlPct = pos.unrealized_pnl_pct;
                  
                  if (livePrice && pos.entry_price > 0 && pos.size > 0) {
                    const qty = Number(pos.size);
                    const entry = Number(pos.entry_price);
                    const isLong = pos.side === 'LONG';
                    const rawPnl = isLong ? (livePrice - entry) * qty : (entry - livePrice) * qty;
                    livePnl = rawPnl;
                    livePnlPct = (rawPnl / (entry * qty)) * 100;
                  }

                  const pnlColor = colors.pnl(livePnl);
                  const isLong = pos.side === 'LONG';
                  const slPct = priceDistancePct(pos.entry_price, pos.stop_loss);
                  const tpPct = priceDistancePct(pos.entry_price, pos.take_profit);
                  const isExchangeOnly = pos.reconciliation_status === 'UNTRACKED' || Number(pos.id) < 0;
                  const sourceLine = positionSourceLine(pos);
                  return (
                    <Fragment key={pos.id}>
                      <tr style={pos.reconciliation_status === 'PARTIAL_FILL' ? { background: 'rgba(245, 158, 11, 0.05)' } : undefined}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--accent)', fontSize: 12 }}>
                            {highlightSearchMatch(pos.pair, debouncedSearchTerm)}
                          </div>
                          <div title={sourceLine} style={{
                            marginTop: 3,
                            fontSize: 8,
                            lineHeight: 1.2,
                            fontWeight: 700,
                            color: 'var(--text-muted)',
                            letterSpacing: '0',
                            whiteSpace: 'nowrap',
                            maxWidth: 150,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            textTransform: 'none',
                           }}>
                            {sourceLine}
                          </div>
                          {isExchangeOnly && (
                            <div style={{ fontSize: 8, color: 'var(--warning)', fontWeight: 800, marginTop: 2, letterSpacing: '0.04em' }}>
                              EXCHANGE ONLY
                            </div>
                          )}
                          {pos.reconciliation_status === 'PARTIAL_FILL' && (
                            <span style={{
                              display: 'inline-block',
                              fontSize: 8,
                              color: '#d97706',
                              background: 'rgba(245, 158, 11, 0.15)',
                              border: '1px solid rgba(245, 158, 11, 0.3)',
                              borderRadius: 4,
                              padding: '2px 5px',
                              fontWeight: 800,
                              marginTop: 3,
                              letterSpacing: '0.02em',
                              textTransform: 'uppercase'
                            }}>
                              PARTIAL FILL ({pos.filled_quantity || 0} / {pos.size})
                            </span>
                          )}
                        </td>
                        <td>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 800,
                            background: isLong ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                            color: isLong ? 'var(--profit)' : 'var(--loss)',
                            border: `1px solid ${isLong ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                            letterSpacing: '0.04em',
                          }}>
                            {isLong ? '▲' : '▼'} {highlightSearchMatch(pos.side, debouncedSearchTerm)}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${pos.mode === 'paper' ? 'badge-paper' : pos.mode === 'testnet' ? 'badge-demo' : 'badge-live'}`}>
                            {highlightSearchMatch(pos.mode, debouncedSearchTerm)}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                          {fmt.qty(pos.size)}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmt.price(pos.entry_price)}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--text-bright)' }}>
                          {fmt.price(currentMarkPrice)}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--loss)', verticalAlign: 'middle' }}>
                          {modifyId === pos.id ? (
                            <input
                              type="number"
                              className="input"
                              step="any"
                              value={modifyForm.stop_loss}
                              onChange={(e) => setModifyForm({ ...modifyForm, stop_loss: e.target.value })}
                              style={{
                                width: '100px',
                                height: '26px',
                                fontSize: '11px',
                                padding: '0 6px',
                                background: 'rgba(239,68,68,0.05)',
                                border: '1px solid rgba(239,68,68,0.3)',
                                color: 'var(--loss)',
                                borderRadius: '4px',
                                outline: 'none',
                                textAlign: 'center',
                                fontFamily: 'var(--font-mono)',
                              }}
                            />
                          ) : (
                            <div>
                              <div>{formatMaybePrice(pos.stop_loss)}</div>
                              <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
                                {formatMaybePct(slPct)}
                              </div>
                            </div>
                          )}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--profit)', verticalAlign: 'middle' }}>
                          {modifyId === pos.id ? (
                            <input
                              type="number"
                              className="input"
                              step="any"
                              value={modifyForm.take_profit}
                              onChange={(e) => setModifyForm({ ...modifyForm, take_profit: e.target.value })}
                              style={{
                                width: '100px',
                                height: '26px',
                                fontSize: '11px',
                                padding: '0 6px',
                                background: 'rgba(34,197,94,0.05)',
                                border: '1px solid rgba(34,197,94,0.3)',
                                color: 'var(--profit)',
                                borderRadius: '4px',
                                outline: 'none',
                                textAlign: 'center',
                                fontFamily: 'var(--font-mono)',
                              }}
                            />
                          ) : (
                            <div>
                              <div>{formatMaybePrice(pos.take_profit)}</div>
                              <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
                                {formatMaybePct(tpPct)}
                              </div>
                            </div>
                          )}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          {formatOpenedTime(pos.opened_at)}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          {formatOpenDuration(pos.opened_at)}
                        </td>
                        <td>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: pnlColor }}>
                            {fmt.usd(livePnl)}
                          </div>
                          <div style={{ fontSize: 9, color: pnlColor, opacity: 0.8 }}>{fmt.pct(livePnlPct)}</div>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                          {formatRiskReward(pos.risk_reward)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 5, justifyContent: 'flex-end' }}>
                            {modifyId === pos.id ? (
                              <>
                                <button
                                  onClick={() => handleModify(pos.id)}
                                  title="Save Changes"
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 4,
                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                                    background: 'var(--profit)', border: '1px solid rgba(34,197,94,0.3)',
                                    color: '#fff', cursor: 'pointer',
                                    transition: 'all 0.15s',
                                  }}
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setModifyId(null)}
                                  title="Cancel"
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 4,
                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                                    background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                                    color: 'var(--text-secondary)', cursor: 'pointer',
                                    transition: 'all 0.15s',
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  id={`modify-pos-${pos.id}`}
                                  disabled={isExchangeOnly}
                                  onClick={() => { if (!isExchangeOnly) { setModifyId(pos.id); setModifyForm({ stop_loss: pos.stop_loss, take_profit: pos.take_profit }); } }}
                                  title={isExchangeOnly ? 'Exchange-only position needs reconciliation before editing' : 'Modify SL/TP'}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 4,
                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                                    background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                                    color: 'var(--text-secondary)', cursor: isExchangeOnly ? 'not-allowed' : 'pointer',
                                    opacity: isExchangeOnly ? 0.45 : 1,
                                    transition: 'all 0.15s',
                                  }}
                                >
                                  <Edit3 size={10} /> Edit
                                </button>
                                <button
                                  id={`close-pos-${pos.id}`}
                                  disabled={closing === pos.id}
                                  onClick={() => handleClose(pos.id)}
                                  title={isExchangeOnly ? 'Close untracked exchange position at market' : 'Close position at market'}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 4,
                                    padding: '5px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                                    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                                    color: 'var(--loss)', cursor: (closing === pos.id) ? 'not-allowed' : 'pointer',
                                    transition: 'all 0.15s',
                                  }}
                                >
                                  {closing === pos.id
                                    ? <Loader2 size={10} style={{ animation: 'spin 1s linear infinite' }} />
                                    : <X size={10} />}
                                  Close
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile View (Cards) ── */}
          <div className="mobile-only-cards">
            {filteredPositions.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
                <Activity size={22} color="var(--border-color)" style={{ marginBottom: 8 }} />
                <div>No open positions found</div>
                <div style={{ fontSize: 10, marginTop: 4 }}>Try adjusting your search query or start a bot</div>
              </div>
            )}
            {sortedPositions.map((pos: any) => {
              const marketType = String(pos.market_type || 'futures').toLowerCase();
              const pairClean = String(pos.pair || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
              const livePrice = prices ? prices[`${marketType.toUpperCase()}:${pairClean}`] : null;
              const currentMarkPrice = livePrice || pos.mark_price;
              
              let livePnl = pos.unrealized_pnl;
              let livePnlPct = pos.unrealized_pnl_pct;
              
              if (livePrice && pos.entry_price > 0 && pos.size > 0) {
                const qty = Number(pos.size);
                const entry = Number(pos.entry_price);
                const isLong = pos.side === 'LONG';
                const rawPnl = isLong ? (livePrice - entry) * qty : (entry - livePrice) * qty;
                livePnl = rawPnl;
                livePnlPct = (rawPnl / (entry * qty)) * 100;
              }

              const pnlColor = colors.pnl(livePnl);
              const isLong = pos.side === 'LONG';
              const slPct = priceDistancePct(pos.entry_price, pos.stop_loss);
              const tpPct = priceDistancePct(pos.entry_price, pos.take_profit);
              const isExchangeOnly = pos.reconciliation_status === 'UNTRACKED' || Number(pos.id) < 0;
              const sourceLine = positionSourceLine(pos);
              const isPartialFill = pos.reconciliation_status === 'PARTIAL_FILL';
              return (
                <div key={pos.id} className="mobile-bot-card glass" style={{
                  padding: 16,
                  borderRadius: 14,
                  border: isPartialFill ? '1.5px solid rgba(245, 158, 11, 0.4)' : '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  background: isPartialFill ? 'rgba(245, 158, 11, 0.04)' : 'var(--bg-card)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--accent)', marginRight: 6 }}>
                        {highlightSearchMatch(pos.pair, debouncedSearchTerm)}
                      </span>
                      <div style={{
                        marginTop: 5,
                        fontSize: 9,
                        lineHeight: 1.2,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 180,
                      }}>
                        {sourceLine}
                      </div>
                      {isExchangeOnly && (
                        <div style={{ fontSize: 8, color: 'var(--warning)', fontWeight: 800, marginTop: 2, letterSpacing: '0.04em' }}>
                          EXCHANGE ONLY
                        </div>
                      )}
                      {isPartialFill && (
                        <span style={{
                          display: 'inline-block',
                          fontSize: 8,
                          color: '#d97706',
                          background: 'rgba(245, 158, 11, 0.15)',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                          borderRadius: 4,
                          padding: '2px 5px',
                          fontWeight: 800,
                          marginTop: 3,
                          letterSpacing: '0.02em',
                          textTransform: 'uppercase'
                        }}>
                          PARTIAL FILL ({pos.filled_quantity || 0} / {pos.size})
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 3,
                        padding: '3px 8px', borderRadius: 6, fontSize: 9, fontWeight: 800,
                        background: isLong ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                        color: isLong ? 'var(--profit)' : 'var(--loss)',
                        border: `1px solid ${isLong ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`,
                        letterSpacing: '0.04em',
                      }}>
                        {isLong ? '▲' : '▼'} {highlightSearchMatch(pos.side, debouncedSearchTerm)}
                      </span>
                      <span className={`badge ${pos.mode === 'paper' ? 'badge-paper' : pos.mode === 'testnet' ? 'badge-demo' : 'badge-live'}`} style={{ fontSize: 9, padding: '3px 8px' }}>
                        {highlightSearchMatch(pos.mode, debouncedSearchTerm)}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, fontSize: 11, borderBottom: '1px dashed var(--border-color)', paddingBottom: 10 }}>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>SIZE</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{fmt.qty(pos.size)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>ENTRY PRICE</div>
                      <div style={{ fontFamily: 'var(--font-mono)' }}>{fmt.price(pos.entry_price)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>MARK PRICE</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-bright)' }}>{fmt.price(currentMarkPrice)}</div>
                    </div>
                  </div>
 
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, fontSize: 11, borderBottom: '1px dashed var(--border-color)', paddingBottom: 10 }}>
                    <div>
                      <div style={{ color: 'var(--loss)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>STOP LOSS</div>
                      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--loss)' }}>{formatMaybePrice(pos.stop_loss)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>{formatMaybePct(slPct)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--profit)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>TAKE PROFIT</div>
                      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)' }}>{formatMaybePrice(pos.take_profit)}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>{formatMaybePct(tpPct)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>UNREALIZED P&L</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: pnlColor }}>
                        {fmt.usd(livePnl)}
                      </div>
                      <div style={{ fontSize: 9, color: pnlColor, opacity: 0.8, fontFamily: 'var(--font-mono)' }}>{fmt.pct(livePnlPct)}</div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 11, borderBottom: '1px dashed var(--border-color)', paddingBottom: 10 }}>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>OPENED</div>
                      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{formatOpenedTime(pos.opened_at)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 9, fontWeight: 700, marginBottom: 2 }}>DURATION</div>
                      <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{formatOpenDuration(pos.opened_at)}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      R:R = <strong style={{ color: 'var(--text-secondary)' }}>{formatRiskReward(pos.risk_reward)}</strong>
                    </span>

                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        disabled={isExchangeOnly}
                        onClick={() => { if (!isExchangeOnly) { setModifyId(pos.id === modifyId ? null : pos.id); setModifyForm({ stop_loss: pos.stop_loss, take_profit: pos.take_profit }); } }}
                        title={isExchangeOnly ? 'Exchange-only position needs reconciliation before editing' : 'Modify SL/TP'}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '6px 12px', borderRadius: 8, fontSize: 10, fontWeight: 700,
                          background: 'var(--bg-input)', border: '1px solid var(--border-color)',
                          color: 'var(--text-secondary)', cursor: isExchangeOnly ? 'not-allowed' : 'pointer',
                          opacity: isExchangeOnly ? 0.45 : 1,
                        }}
                      >
                        <Edit3 size={11} /> {modifyId === pos.id ? 'Cancel' : 'Edit SL/TP'}
                      </button>
                      <button
                        disabled={closing === pos.id}
                        onClick={() => handleClose(pos.id)}
                        title={isExchangeOnly ? 'Close untracked exchange position at market' : 'Close position at market'}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '6px 12px', borderRadius: 8, fontSize: 10, fontWeight: 700,
                          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                          color: 'var(--loss)', cursor: (closing === pos.id) ? 'not-allowed' : 'pointer',
                        }}
                      >
                        Close Position
                      </button>
                    </div>
                  </div>

                  {/* Mobile modification block inline */}
                  {modifyId === pos.id && (
                    <div style={{
                      padding: 12,
                      background: 'var(--bg-secondary)',
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      marginTop: 4,
                    }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 800 }}>MODIFY POSITION SL / TP</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div>
                          <span style={{ fontSize: 9, color: 'var(--loss)', fontWeight: 700 }}>STOP LOSS</span>
                          <input
                            type="number" className="input" step="any"
                            value={modifyForm.stop_loss}
                            onChange={(e) => setModifyForm({ ...modifyForm, stop_loss: e.target.value })}
                            style={{ fontSize: 12, padding: '6px 8px', marginTop: 4 }}
                          />
                        </div>
                        <div>
                          <span style={{ fontSize: 9, color: 'var(--profit)', fontWeight: 700 }}>TAKE PROFIT</span>
                          <input
                            type="number" className="input" step="any"
                            value={modifyForm.take_profit}
                            onChange={(e) => setModifyForm({ ...modifyForm, take_profit: e.target.value })}
                            style={{ fontSize: 12, padding: '6px 8px', marginTop: 4 }}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 4 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => setModifyId(null)}>Cancel</button>
                        <button className="btn btn-primary btn-sm" onClick={() => handleModify(pos.id)}>Apply SL/TP</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Resize Handle at the bottom of the container */}
        <div
          onMouseDown={handleResizeMouseDown}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '10px',
            cursor: 'ns-resize',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-color)',
            userSelect: 'none',
            transition: 'background 0.2s',
            zIndex: 10,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(99, 102, 241, 0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--bg-secondary)';
          }}
        >
          <div style={{
            width: '32px',
            height: '4px',
            borderRadius: '2px',
            background: 'var(--text-muted)',
            opacity: 0.5,
          }} />
        </div>
      </div>

      <style jsx global>{`
        @media (min-width: 768px) {
          .desktop-only-table {
            display: block !important;
          }
          .mobile-only-cards {
            display: none !important;
          }
        }
        @media (max-width: 767px) {
          .desktop-only-table {
            display: none !important;
          }
          .mobile-only-cards {
            display: flex !important;
            flex-direction: column;
            gap: 12px;
            padding: 12px 16px;
          }
        }
      `}</style>

      {mounted && closeAllMode && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          animation: 'fadeIn 0.25s ease-out',
        }}>
          <style>{`
            @keyframes fadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes scaleUp {
              from { transform: scale(0.95); opacity: 0; }
              to { transform: scale(1); opacity: 1; }
            }
            .confirm-modal {
              animation: scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            }
          `}</style>
          <div className="confirm-modal" style={{
            background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-secondary) 100%)',
            border: '1px solid rgba(239, 68, 68, 0.2)',
            borderRadius: 20,
            width: '90%',
            maxWidth: 440,
            padding: '36px 30px 30px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 40px rgba(239, 68, 68, 0.1)',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px',
              boxShadow: '0 0 20px rgba(239, 68, 68, 0.2)',
            }}>
              <Trash2 size={28} color="rgb(248, 113, 113)" />
            </div>
            
            <h3 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-bright)', marginBottom: 14, letterSpacing: '-0.02em' }}>
              Confirm Mass Closure
            </h3>
            
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 32, padding: '0 4px' }}>
              You are about to close all{' '}
              <span style={{ 
                background: 'rgba(239, 68, 68, 0.15)',
                color: 'rgb(248, 113, 113)',
                padding: '2px 8px',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: 12.5,
                margin: '0 2px'
              }}>
                {positions.filter((p: any) => p.mode === closeAllMode).length} active positions
              </span>{' '}
              in{' '}
              <strong style={{ color: 'var(--text-bright)', fontWeight: 700 }}>
                {closeAllMode === 'testnet' 
                  ? 'Demo Trading' 
                  : closeAllMode === 'paper' 
                  ? 'Paper Trading' 
                  : closeAllMode === 'live'
                  ? 'Live Trading'
                  : 'All Modes'}
              </strong> mode.
              <br />
              <span style={{ display: 'inline-block', marginTop: 14, fontSize: 11, color: 'var(--text-muted)' }}>
                ⚠ This will trigger market orders to close these trades instantly.
              </span>
            </p>
            
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                onClick={() => { setCloseAllMode(null); setCloseAllForce(false); }}
                disabled={closeAllInProgress}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--text-muted)';
                  e.currentTarget.style.color = 'var(--text-bright)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCloseAll}
                disabled={closeAllInProgress}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 800,
                  background: 'linear-gradient(135deg, rgb(239, 68, 68) 0%, rgb(185, 28, 28) 100%)',
                  color: 'white',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.filter = 'brightness(1.1)';
                  e.currentTarget.style.boxShadow = '0 6px 20px rgba(239, 68, 68, 0.4)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.filter = 'none';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(239, 68, 68, 0.25)';
                  e.currentTarget.style.transform = 'none';
                }}
              >
                {closeAllInProgress ? (
                  <>
                    <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    Closing...
                  </>
                ) : (
                  'Yes, Close All'
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
