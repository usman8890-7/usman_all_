"""
Backtest Export Core: compiles BacktestRun database records into downloadable Excel, CSV, or HTML reports.
"""
from __future__ import annotations

import io
import pandas as pd
from typing import Any, Dict
from app.database.models import BacktestRun
from app.core.backtest_engine import normalize_trade_duration_fields


def export_as_csv(run: BacktestRun) -> str:
    """Compile trades into a flat CSV format."""
    trades = normalize_trade_duration_fields(run.trades_json)
    if not trades:
        return "No trades recorded in this backtest run."
    df = pd.DataFrame(trades)
    return df.to_csv(index=False)


def export_as_xlsx(run: BacktestRun) -> io.BytesIO:
    """
    Compile backtest run stats and trade list into an Excel workbook.
    Sheet 1: Summary Statistics
    Sheet 2: Trade Ledger
    """
    output = io.BytesIO()
    
    # 1. Build Summary Statistics Dataframe
    summary_data = {
        "Metric": [
            "Symbol Ticker", "Timeframe", "Trading Direction", "Date Range",
            "Initial Account Size ($)", "Total Trades Executed", "Winning Trades", "Losing_Trades",
            "Win Rate (%)", "Profit Factor", "Total R:R Wins", "Total R:R Losses", "Net R:R PnL",
            "Gross Profit ($)", "Total Fees Paid ($)", "Net Realized Profit ($)",
            "Largest Win ($)", "Largest Loss ($)", "Max Drawdown ($)", "Max Drawdown (%)",
            "Sharpe Ratio (Annualized)", "Sortino Ratio (Annualized)"
        ],
        "Value": [
            run.symbol, run.timeframe, run.direction, f"{run.date_from} to {run.date_to}",
            run.account_size, run.total_trades, run.winning_trades, run.losing_trades,
            run.win_rate, run.profit_factor, run.total_rr_win, run.total_rr_loss, run.net_pnl_rr,
            run.gross_pnl_usd, run.total_fees_usd, run.net_pnl_usd,
            run.largest_win_usd, run.largest_loss_usd, run.max_drawdown_usd, run.max_drawdown_pct,
            getattr(run, "sharpe_ratio", 0.0), getattr(run, "sortino_ratio", 0.0)
        ]
    }
    df_summary = pd.DataFrame(summary_data)

    # 2. Build Trades Dataframe
    trades = normalize_trade_duration_fields(run.trades_json)
    df_trades = pd.DataFrame(trades) if trades else pd.DataFrame(columns=["No Trades Recorded"])

    # Write to Excel in memory
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df_summary.to_excel(writer, sheet_name="Summary Overview", index=False)
        df_trades.to_excel(writer, sheet_name="Trade Ledger", index=False)
        
    output.seek(0)
    return output


def export_as_html(run: BacktestRun) -> str:
    """Compile trades into a premium, styled, print-friendly HTML/PDF report."""
    trades = normalize_trade_duration_fields(run.trades_json)
    
    # Generate trades rows
    rows_html = ""
    for idx, t in enumerate(trades):
        status_color = "#10b981" if t.get("status") == "WIN" else "#ef4444"
        pnl_val = float(t.get("net_pnl_usd", 0.0))
        pnl_formatted = f"+${pnl_val:,.2f}" if pnl_val >= 0 else f"-${abs(pnl_val):,.2f}"
        
        # Calculate percentages on-the-fly for backward compatibility
        sl_val = t.get("stop_loss_pct")
        if sl_val is None:
            try:
                sl_val = round(abs(float(t["entry_price"]) - float(t["stop_loss"])) / max(float(t["entry_price"]), 0.0001) * 100, 2)
            except Exception:
                sl_val = 0.0
        
        tp_val = t.get("take_profit_pct")
        if tp_val is None:
            try:
                tp_val = round(abs(float(t["take_profit"]) - float(t["entry_price"])) / max(float(t["entry_price"]), 0.0001) * 100, 2)
            except Exception:
                tp_val = 0.0
        
        rows_html += f"""
        <tr>
            <td>{idx + 1}</td>
            <td><strong>{t.get("symbol", "N/A")}</strong></td>
            <td>{t.get("entry_date", "")[:19]}</td>
            <td>{t.get("exit_date", "")[:19]}</td>
            <td>{t.get("duration", "")}</td>
            <td><strong>{t.get("side", "")}</strong></td>
            <td>{t.get("entry_price", 0.0):,.6f}</td>
            <td>{sl_val:.2f}%</td>
            <td>{tp_val:.2f}%</td>
            <td>{t.get("exit_price", 0.0):,.6f}</td>
            <td>{t.get("quantity", 0.0):,.4f}</td>
            <td style="color: {status_color}; font-weight: bold;">{t.get("status", "")}</td>
            <td style="color: {status_color}; font-weight: bold;">{pnl_formatted}</td>
        </tr>
        """

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>SMC Backtesting Report: {run.symbol}</title>
        <style>
            body {{
                font-family: 'Inter', system-ui, -apple-system, sans-serif;
                color: #1e293b;
                margin: 40px;
                background-color: #ffffff;
            }}
            .header {{
                border-bottom: 2px solid #e2e8f0;
                padding-bottom: 20px;
                margin-bottom: 30px;
            }}
            .logo {{
                font-size: 24px;
                font-weight: 800;
                color: #2563eb;
                letter-spacing: -0.02em;
            }}
            .title {{
                font-size: 20px;
                color: #475569;
                margin-top: 5px;
            }}
            .grid {{
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 20px;
                margin-bottom: 40px;
            }}
            .card {{
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 20px;
                background-color: #f8fafc;
            }}
            .card-title {{
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                color: #64748b;
                font-weight: 700;
                margin-bottom: 8px;
            }}
            .card-value {{
                font-size: 22px;
                font-weight: 800;
                color: #0f172a;
            }}
            table {{
                width: 100%;
                border-collapse: collapse;
                margin-top: 20px;
            }}
            th, td {{
                border-bottom: 1px solid #e2e8f0;
                padding: 12px 14px;
                text-align: left;
                font-size: 13px;
            }}
            th {{
                background-color: #f1f5f9;
                font-weight: 700;
                color: #334155;
            }}
            tr:hover {{
                background-color: #f8fafc;
            }}
            @media print {{
                body {{ margin: 20px; }}
                .card {{ background-color: #ffffff !important; print-color-adjust: exact; }}
            }}
        </style>
    </head>
    <body>
        <div class="header">
            <div class="logo">SOLID STRATEGY</div>
            <div class="title">Institutional Backtesting Ledger — {run.symbol} ({run.timeframe})</div>
            <div style="font-size: 13px; color: #64748b; margin-top: 8px;">Run generated on {run.created_at}</div>
        </div>

        <div class="grid">
            <div class="card">
                <div class="card-title">Net Realized PnL</div>
                <div class="card-value" style="color: {'#10b981' if run.net_pnl_usd >= 0 else '#ef4444'};">
                    {'+' if run.net_pnl_usd >= 0 else ''}${run.net_pnl_usd:,.2f}
                </div>
            </div>
            <div class="card">
                <div class="card-title">Win Rate (%)</div>
                <div class="card-value">{run.win_rate:.2f}%</div>
            </div>
            <div class="card">
                <div class="card-title">Sharpe Ratio</div>
                <div class="card-value">{getattr(run, "sharpe_ratio", 0.0):.4f}</div>
            </div>
            <div class="card">
                <div class="card-title">Profit Factor</div>
                <div class="card-value">{run.profit_factor:.4f}</div>
            </div>
            <div class="card">
                <div class="card-title">Max Drawdown</div>
                <div class="card-value" style="color: #ef4444;">-{run.max_drawdown_pct:.2f}%</div>
            </div>
            <div class="card">
                <div class="card-title">Sortino Ratio</div>
                <div class="card-value">{getattr(run, "sortino_ratio", 0.0):.4f}</div>
            </div>
        </div>

        <h3>Individual Trades Ledger ({len(trades)} executed)</h3>
        <table>
            <thead>
                <tr>
                    <th>#</th>
                    <th>Coin</th>
                    <th>Entry Date</th>
                    <th>Exit Date</th>
                    <th>Duration</th>
                    <th>Side</th>
                    <th>Entry Price</th>
                    <th>Stoploss %</th>
                    <th>Target %</th>
                    <th>Exit Price</th>
                    <th>Qty</th>
                    <th>Status</th>
                    <th>Net Profit</th>
                </tr>
            </thead>
            <tbody>
                {rows_html}
            </tbody>
        </table>
    </body>
    </html>
    """
    return html_content
