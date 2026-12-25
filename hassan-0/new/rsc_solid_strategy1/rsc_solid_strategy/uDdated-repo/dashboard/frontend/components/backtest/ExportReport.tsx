'use client';

import { Download, FileText } from 'lucide-react';
import { fmt } from '@/lib/utils';

interface ExportReportProps {
  results: any;
}

export function ExportReport({ results: r }: ExportReportProps) {
  const exportCSV = () => {
    const headers = ['#', 'Coin', 'Entry Date', 'Exit Date', 'Side', 'Entry Price', 'Exit Price', 'SL', 'SL %', 'TP', 'TP %', 'Qty', 'Actual RR', 'Fee Paid', 'Net PnL USD', 'Status', 'Exit Reason'];
    const rows = r.trades.map((t: any, i: number) => {
      const slPct = t.stop_loss_pct ?? (Math.abs(t.entry_price - t.stop_loss) / (t.entry_price || 0.0001) * 100);
      const tpPct = t.take_profit_pct ?? (Math.abs(t.take_profit - t.entry_price) / (t.entry_price || 0.0001) * 100);
      return [
        i + 1, t.symbol || 'N/A', t.entry_date, t.exit_date, t.side, t.entry_price, t.exit_price,
        t.stop_loss, slPct.toFixed(2) + '%', t.take_profit, tpPct.toFixed(2) + '%', t.quantity, t.actual_rr,
        t.fee_paid, t.net_pnl_usd, t.status, t.exit_reason,
      ];
    });

    const summary = [
      ['BACKTEST REPORT'],
      [`Symbol: ${r.symbol}`, `Timeframe: ${r.timeframe}`, `Direction: ${r.direction}`],
      [`Date Range: ${r.date_from} to ${r.date_to}`],
      [`Capital: $${r.account_size}`, `Risk%: ${r.risk_pct}%`],
      [],
      ['--- RESULTS ---'],
      [`Total Trades: ${r.total_trades}`, `Win Rate: ${r.win_rate}%`, `Profit Factor: ${r.profit_factor}`],
      [`Net PnL (after fees): ${fmt.usd(r.net_pnl_usd)}`, `Total Fees: $${r.total_fees_usd}`],
      [`Max Drawdown: $${r.max_drawdown_usd} (${r.max_drawdown_pct}%)`],
      [],
      ['--- TRADES ---'],
      headers,
      ...rows,
    ];

    const csv = summary.map((row) => (Array.isArray(row) ? row.join(',') : row)).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backtest_${r.symbol}_${r.timeframe}_${r.date_from}_${r.date_to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Header
    doc.setFontSize(18);
    doc.setTextColor(99, 102, 241);
    doc.text('SMC TRADING DASHBOARD', 14, 18);
    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    doc.text('Backtest Report', 14, 25);

    // Summary box
    doc.setFontSize(9);
    doc.setTextColor(40, 40, 40);
    const summaryLines = [
      `Symbol: ${r.symbol}   Timeframe: ${r.timeframe}   Direction: ${r.direction?.toUpperCase()}`,
      `Date Range: ${r.date_from} → ${r.date_to}   Capital: $${r.account_size}   Risk: ${r.risk_pct}%`,
      `Total Trades: ${r.total_trades}   Wins: ${r.winning_trades}   Losses: ${r.losing_trades}   Win Rate: ${r.win_rate?.toFixed(2)}%`,
      `Net PnL: ${fmt.usd(r.net_pnl_usd)}   Gross PnL: ${fmt.usd(r.gross_pnl_usd)}   Total Fees: $${r.total_fees_usd?.toFixed(4)}`,
      `Profit Factor: ${r.profit_factor?.toFixed(4)}   Net RR: ${r.net_pnl_rr?.toFixed(3)}R   Max Drawdown: $${r.max_drawdown_usd?.toFixed(2)} (${r.max_drawdown_pct?.toFixed(2)}%)`,
    ];
    summaryLines.forEach((line, i) => doc.text(line, 14, 34 + i * 5));

    // Trades table
    autoTable(doc, {
      startY: 65,
      head: [['#', 'Coin', 'Entry Date', 'Exit Date', 'Side', 'Entry', 'Exit', 'SL', 'SL %', 'TP', 'TP %', 'Actual RR', 'Fee', 'Net PnL', 'Status', 'Exit']],
      body: r.trades.map((t: any, i: number) => {
        const slPct = t.stop_loss_pct ?? (Math.abs(t.entry_price - t.stop_loss) / (t.entry_price || 0.0001) * 100);
        const tpPct = t.take_profit_pct ?? (Math.abs(t.take_profit - t.entry_price) / (t.entry_price || 0.0001) * 100);
        return [
          i + 1,
          t.symbol || 'N/A',
          t.entry_date?.substring(0, 16),
          t.exit_date?.substring(0, 16),
          t.side,
          t.entry_price?.toFixed(4),
          t.exit_price?.toFixed(4),
          t.stop_loss?.toFixed(4),
          `${slPct.toFixed(2)}%`,
          t.take_profit?.toFixed(4),
          `${tpPct.toFixed(2)}%`,
          `${t.actual_rr >= 0 ? '+' : ''}${t.actual_rr?.toFixed(3)}R`,
          `$${t.fee_paid?.toFixed(4)}`,
          `${t.net_pnl_usd >= 0 ? '+' : ''}$${t.net_pnl_usd?.toFixed(4)}`,
          t.status,
          t.exit_reason,
        ];
      }),
      styles: { fontSize: 7, cellPadding: 1.5 },
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 248, 248] },
      didDrawCell: (data: any) => {
        if (data.section === 'body' && data.column.index === 12) {
          const val = parseFloat(String(data.cell.raw).replace(/[^-\d.]/g, ''));
          if (val > 0) doc.setTextColor(5, 150, 105);
          else if (val < 0) doc.setTextColor(220, 38, 38);
          else doc.setTextColor(40, 40, 40);
        }
      },
    });

    doc.save(`SMC_Backtest_${r.symbol}_${r.timeframe}.pdf`);
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <button id="export-csv-btn" className="btn btn-ghost btn-sm" onClick={exportCSV}>
        <Download size={11} /> CSV
      </button>
      <button id="export-pdf-btn" className="btn btn-primary btn-sm" onClick={exportPDF}>
        <FileText size={11} /> PDF Report
      </button>
    </div>
  );
}
