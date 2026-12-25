import { useState, useEffect, useCallback } from 'react';
import {
  metricData,
  recentTradesData,
  strategyData,
  openOrdersData,
  assetAllocationData,
  performanceMetrics,
  tickerData,
} from './dashboardData';

type ReportType = 'portfolio' | 'trades' | 'bots' | 'full';
type ExportFormat = 'csv';
type DateRange = '7d' | '30d' | '90d' | 'all';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

const reportTypes: { id: ReportType; label: string; desc: string; icon: string }[] = [
  { id: 'portfolio', label: 'Portfolio Summary', desc: 'Balances, allocation & P&L', icon: 'ri-pie-chart-2-line' },
  { id: 'trades', label: 'Trade History', desc: 'All executed trades & fills', icon: 'ri-swap-line' },
  { id: 'bots', label: 'Bot Performance', desc: 'Strategies, win rates & runtime', icon: 'ri-robot-2-line' },
  { id: 'full', label: 'Full Report', desc: 'Everything — all data combined', icon: 'ri-file-text-line' },
];

const dateRanges: { id: DateRange; label: string }[] = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'all', label: 'All Time' },
];

function escapeCSV(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generatePortfolioCSV(): string {
  const lines: string[] = [];
  lines.push('Portfolio Summary Report');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('Metric,Value,Trend');
  metricData.forEach((m) => {
    lines.push(`${escapeCSV(m.label)},${escapeCSV(m.value)},${escapeCSV(m.subValue)}`);
  });
  lines.push('');
  lines.push('Asset Allocation');
  lines.push('Asset,Symbol,Allocation %,Amount');
  assetAllocationData.forEach((a) => {
    lines.push(`${escapeCSV(a.name)},${escapeCSV(a.symbol)},${a.value}%,${escapeCSV(a.amount)}`);
  });
  lines.push('');
  lines.push('Performance Metrics');
  lines.push('Metric,Value,Target');
  performanceMetrics.forEach((p) => {
    lines.push(`${escapeCSV(p.label)},${escapeCSV(p.value)},${p.target}${p.suffix}`);
  });
  lines.push('');
  lines.push('Market Prices (Live Snapshot)');
  lines.push('Pair,Price,24h Change,Volume');
  tickerData.forEach((t) => {
    lines.push(`${escapeCSV(t.symbol)},${t.price},${t.change}%,${escapeCSV(t.volume)}`);
  });
  return lines.join('\n');
}

function generateTradesCSV(): string {
  const lines: string[] = [];
  lines.push('Trade History Report');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('ID,Pair,Side,Amount,Price,Value,PnL,PnL %,Bot,Time');
  recentTradesData.forEach((t) => {
    lines.push(
      `${t.id},${escapeCSV(t.pair)},${t.side},${escapeCSV(t.amount)},${escapeCSV(t.price)},${escapeCSV(t.value)},${escapeCSV(t.pnl)},${escapeCSV(t.pnlPct)},${escapeCSV(t.bot)},${escapeCSV(t.time)}`
    );
  });
  return lines.join('\n');
}

function generateBotsCSV(): string {
  const lines: string[] = [];
  lines.push('Bot Performance Report');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  lines.push('ID,Bot Name,Strategy,Pair,Status,Profit,Profit %,Win Rate %,Risk,Runtime');
  strategyData.forEach((b) => {
    lines.push(
      `${b.id},${escapeCSV(b.name)},${escapeCSV(b.strategy)},${escapeCSV(b.pair)},${b.status},$${b.profit.toFixed(2)},${b.profitPct}%,${b.winRate}%,${b.risk},${escapeCSV(b.runtime)}`
    );
  });
  lines.push('');
  lines.push('Open Orders');
  lines.push('ID,Pair,Type,Side,Amount,Price,Total,Filled,Status,Created');
  openOrdersData.forEach((o) => {
    lines.push(
      `${o.id},${escapeCSV(o.pair)},${o.type},${o.side},${escapeCSV(o.amount)},${escapeCSV(o.price)},${escapeCSV(o.total)},${o.filled},${o.status},${escapeCSV(o.created)}`
    );
  });
  return lines.join('\n');
}

function generateFullCSV(): string {
  return [generatePortfolioCSV(), '', '========================================', '', generateTradesCSV(), '', '========================================', '', generateBotsCSV()].join('\n');
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function ExportModal({ open, onClose }: ExportModalProps) {
  const [reportType, setReportType] = useState<ReportType>('portfolio');
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [visible, setVisible] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => setVisible(true));
      setDone(false);
    } else {
      setVisible(false);
    }
  }, [open]);

  const handleClose = useCallback(() => {
    setVisible(false);
    setTimeout(() => onClose(), 200);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, handleClose]);

  const handleDownload = () => {
    setGenerating(true);
    setTimeout(() => {
      let csv = '';
      let filename = '';
      const ts = new Date().toISOString().slice(0, 10);
      switch (reportType) {
        case 'portfolio':
          csv = generatePortfolioCSV();
          filename = `portfolio-report-${ts}.csv`;
          break;
        case 'trades':
          csv = generateTradesCSV();
          filename = `trade-history-${ts}.csv`;
          break;
        case 'bots':
          csv = generateBotsCSV();
          filename = `bot-performance-${ts}.csv`;
          break;
        case 'full':
          csv = generateFullCSV();
          filename = `full-report-${ts}.csv`;
          break;
      }
      downloadCSV(csv, filename);
      setGenerating(false);
      setDone(true);
      setTimeout(() => {
        handleClose();
      }, 1200);
    }, 600);
  };

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-all duration-200 ${
        visible ? 'bg-black/60 backdrop-blur-sm' : 'bg-transparent'
      }`}
      onClick={handleClose}
    >
      <div
        className={`w-full max-w-lg bg-background-50 rounded-2xl transition-all duration-300 ${
          visible ? 'scale-100 opacity-100 translate-y-0' : 'scale-95 opacity-0 translate-y-4'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-500/15 flex items-center justify-center flex-shrink-0">
              <i className="ri-download-line text-lg text-primary-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground-50">Export Dashboard Report</h3>
              <p className="text-[11px] text-foreground-500 mt-0.5">Download your data as a CSV file</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-lg bg-background-100 hover:bg-background-200 flex items-center justify-center transition-colors duration-150 cursor-pointer flex-shrink-0"
          >
            <i className="ri-close-line text-foreground-400" />
          </button>
        </div>

        <div className="px-6 pb-6 space-y-5">
          {/* Report Type */}
          <div>
            <label className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 block">
              Report Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {reportTypes.map((rt) => (
                <button
                  key={rt.id}
                  onClick={() => {
                    setReportType(rt.id);
                    setDone(false);
                  }}
                  className={`flex items-start gap-3 p-3 rounded-xl text-left transition-all duration-200 cursor-pointer ${
                    reportType === rt.id
                      ? 'bg-primary-500/10 ring-1 ring-primary-500/30'
                      : 'bg-background-100 hover:bg-background-200'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors duration-200 ${
                      reportType === rt.id ? 'bg-primary-500/20 text-primary-400' : 'bg-background-200/60 text-foreground-400'
                    }`}
                  >
                    <i className={`${rt.icon} text-sm`} />
                  </div>
                  <div className="min-w-0">
                    <span className={`block text-xs font-semibold transition-colors duration-200 ${
                      reportType === rt.id ? 'text-foreground-50' : 'text-foreground-200'
                    }`}>{rt.label}</span>
                    <span className="block text-[10px] text-foreground-500 mt-0.5 leading-tight">{rt.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div>
            <label className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 block">
              Date Range
            </label>
            <div className="flex gap-1.5">
              {dateRanges.map((dr) => (
                <button
                  key={dr.id}
                  onClick={() => setDateRange(dr.id)}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                    dateRange === dr.id
                      ? 'bg-primary-500/15 text-primary-300'
                      : 'bg-background-100 text-foreground-400 hover:text-foreground-200 hover:bg-background-200'
                  }`}
                >
                  {dr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Format */}
          <div>
            <label className="text-[11px] font-semibold text-foreground-400 uppercase tracking-wider mb-3 block">
              Format
            </label>
            <div className="flex gap-2">
              <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary-500/10 text-xs font-semibold text-primary-300 cursor-default whitespace-nowrap">
                <i className="ri-file-excel-2-line text-sm" />
                CSV
              </button>
              <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-background-100 text-xs font-medium text-foreground-600 cursor-not-allowed whitespace-nowrap opacity-50">
                <i className="ri-file-pdf-2-line text-sm" />
                PDF — Soon
              </button>
            </div>
          </div>

          {/* Action */}
          <button
            onClick={handleDownload}
            disabled={generating || done}
            className={`w-full flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-sm font-semibold transition-all duration-300 cursor-pointer whitespace-nowrap ${
              done
                ? 'bg-accent-500/15 text-accent-400 cursor-default'
                : generating
                ? 'bg-primary-500/30 text-primary-300 cursor-wait'
                : 'bg-gradient-to-r from-primary-500 to-primary-400 text-background-950 hover:from-primary-400 hover:to-primary-300'
            }`}
          >
            {generating ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-300 border-t-transparent rounded-full animate-spin" />
                Generating...
              </>
            ) : done ? (
              <>
                <i className="ri-check-double-line text-lg" />
                Downloaded!
              </>
            ) : (
              <>
                <i className="ri-download-2-line text-base" />
                Generate & Download
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}