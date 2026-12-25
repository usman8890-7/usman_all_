"""
Trades Export Core: compiles database Trade records into downloadable Excel, CSV, or HTML reports.
"""
from __future__ import annotations

import io
import pandas as pd
from datetime import datetime
from typing import Any, Dict, List
from app.database.models import Trade


def export_trades_csv(trades: List[Trade]) -> str:
    """Compile trades into a flat CSV format."""
    if not trades:
        return "No trades recorded."
    
    data = []
    for t in trades:
        data.append({
            "id": t.id,
            "symbol": t.symbol,
            "exchange": t.exchange,
            "mode": t.mode,
            "market_type": t.market_type,
            "side": t.side,
            "direction": t.direction,
            "quantity": t.quantity,
            "entry_price": t.entry_price,
            "exit_price": t.exit_price,
            "status": t.status,
            "net_pnl": t.net_pnl,
            "fee_paid": t.fee_paid,
            "opened_at": t.opened_at.isoformat() if t.opened_at else "",
            "closed_at": t.closed_at.isoformat() if t.closed_at else "",
            "journal_notes": t.journal_notes or "",
            "emotional_state": t.emotional_state or "",
            "mistake_type": t.mistake_type or "",
            "tags": ", ".join(t.tags) if isinstance(t.tags, list) else (t.tags or "")
        })
    df = pd.DataFrame(data)
    return df.to_csv(index=False)


def export_trades_xlsx(trades: List[Trade], summary_stats: Dict[str, Any]) -> io.BytesIO:
    """
    Compile trades ledger and summary statistics into an Excel workbook.
    Sheet 1: Performance Summary
    Sheet 2: Closed Trades Ledger
    """
    output = io.BytesIO()
    
    # 1. Build Performance Summary Dataframe
    summary_data = {
        "Metric": [
            "Total Trades Executed", "Winning Trades", "Losing Trades",
            "Win Rate (%)", "Total Net PnL ($)", "Total Fees Paid ($)",
            "Average Winning Trade ($)", "Average Losing Trade ($)",
            "Expectancy (USD)", "Profit Factor", "Recovery Factor", "Ulcer Index",
            "Max Drawdown ($)", "Max Drawdown (%)", "Consecutive Wins Streak", "Consecutive Losses Streak"
        ],
        "Value": [
            summary_stats.get("total_trades", 0),
            summary_stats.get("wins", 0),
            summary_stats.get("losses", 0),
            summary_stats.get("win_rate", 0.0),
            summary_stats.get("net_pnl", 0.0),
            summary_stats.get("fees", 0.0),
            summary_stats.get("avg_win", 0.0),
            summary_stats.get("avg_loss", 0.0),
            summary_stats.get("expectancy_usd", 0.0),
            summary_stats.get("profit_factor", 0.0),
            summary_stats.get("recovery_factor", 0.0),
            summary_stats.get("ulcer_index", 0.0),
            summary_stats.get("max_drawdown_usd", 0.0),
            summary_stats.get("max_drawdown_pct", 0.0),
            summary_stats.get("consecutive_wins", 0),
            summary_stats.get("consecutive_losses", 0)
        ]
    }
    df_summary = pd.DataFrame(summary_data)

    # 2. Build Trades Dataframe
    trades_data = []
    for t in trades:
        trades_data.append({
            "Trade ID": t.id,
            "Symbol": t.symbol,
            "Exchange": t.exchange,
            "Mode": t.mode,
            "Market Type": t.market_type,
            "Side": t.side,
            "Direction": t.direction,
            "Quantity": t.quantity,
            "Entry Price": t.entry_price,
            "Exit Price": t.exit_price,
            "Status": t.status,
            "Net PnL ($)": t.net_pnl,
            "Fees Paid ($)": t.fee_paid,
            "Opened At": t.opened_at.isoformat() if t.opened_at else "",
            "Closed At": t.closed_at.isoformat() if t.closed_at else "",
            "Journal Notes": t.journal_notes or "",
            "Emotional State": t.emotional_state or "",
            "Mistake Type": t.mistake_type or "",
            "Tags": ", ".join(t.tags) if isinstance(t.tags, list) else (t.tags or "")
        })
    df_trades = pd.DataFrame(trades_data) if trades_data else pd.DataFrame(columns=["No Trades Recorded"])

    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df_summary.to_excel(writer, sheet_name="Performance Summary", index=False)
        df_trades.to_excel(writer, sheet_name="Closed Trades Ledger", index=False)
        
    output.seek(0)
    return output


def export_trades_html(trades: List[Trade], summary_stats: Dict[str, Any], username: str, mode: str) -> str:
    """Compile trades into a premium, styled, print-friendly HTML/PDF report."""
    
    rows_html = ""
    for idx, t in enumerate(trades):
        status_color = "#10b981" if t.status == "WIN" else "#ef4444"
        pnl_val = float(t.net_pnl or 0.0)
        pnl_formatted = f"+${pnl_val:,.2f}" if pnl_val >= 0 else f"-${abs(pnl_val):,.2f}"
        
        emotion = t.emotional_state or "—"
        mistake = t.mistake_type or "—"
        journal_notes = t.journal_notes or "—"
        
        rows_html += f"""
        <tr>
            <td>{idx + 1}</td>
            <td><strong>{t.symbol}</strong></td>
            <td>{t.opened_at.strftime('%Y-%m-%d %H:%M') if t.opened_at else '—'}</td>
            <td>{t.closed_at.strftime('%Y-%m-%d %H:%M') if t.closed_at else '—'}</td>
            <td><strong>{t.side}</strong> / {t.direction or '—'}</td>
            <td>{t.entry_price:,.2f}</td>
            <td>{f"{t.exit_price:,.2f}" if t.exit_price else "—"}</td>
            <td>{t.quantity:,.4f}</td>
            <td style="color: {status_color}; font-weight: bold;">{t.status}</td>
            <td style="color: {status_color}; font-weight: bold;">{pnl_formatted}</td>
            <td><span style="font-size: 11px; font-weight: bold;">Rating:</span> {t.trade_rating or '—'} / 5<br/>
                <span style="font-size: 11px; font-weight: bold;">Emotion:</span> {emotion}<br/>
                <span style="font-size: 11px; font-weight: bold;">Mistake:</span> {mistake}</td>
            <td><span style="font-size: 11px; font-style: italic;">{journal_notes}</span></td>
        </tr>
        """

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>SMC Live/Paper Trading Performance Report — {username}</title>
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
                display: flex;
                justify-content: space-between;
                align-items: flex-end;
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
                grid-template-columns: repeat(4, 1fr);
                gap: 15px;
                margin-bottom: 40px;
            }}
            .card {{
                border: 1px solid #e2e8f0;
                border-radius: 12px;
                padding: 15px;
                background-color: #f8fafc;
            }}
            .card-title {{
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 0.05em;
                color: #64748b;
                font-weight: 700;
                margin-bottom: 6px;
            }}
            .card-value {{
                font-size: 18px;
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
                padding: 10px 12px;
                text-align: left;
                font-size: 12px;
                vertical-align: top;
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
            <div>
                <div class="logo">DEFIBOTX ALGO JOURNAL</div>
                <div class="title">Institutional Performance Ledger — {mode.upper()}</div>
            </div>
            <div style="font-size: 12px; color: #64748b; text-align: right;">
                <strong>Trader:</strong> {username}<br/>
                <strong>Generated on:</strong> {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}
            </div>
        </div>

        <div class="grid">
            <div class="card">
                <div class="card-title">Net Realized PnL</div>
                <div class="card-value" style="color: {'#10b981' if summary_stats.get('net_pnl', 0.0) >= 0 else '#ef4444'};">
                    {'+' if summary_stats.get('net_pnl', 0.0) >= 0 else ''}${summary_stats.get('net_pnl', 0.0):,.2f}
                </div>
            </div>
            <div class="card">
                <div class="card-title">Win Rate (%)</div>
                <div class="card-value">{summary_stats.get('win_rate', 0.0):.2f}%</div>
            </div>
            <div class="card">
                <div class="card-title">Profit Factor</div>
                <div class="card-value">{summary_stats.get('profit_factor', 0.0):.2f}</div>
            </div>
            <div class="card">
                <div class="card-title">Expectancy (USD)</div>
                <div class="card-value">${summary_stats.get('expectancy_usd', 0.0):,.2f}</div>
            </div>
            <div class="card">
                <div class="card-title">Max Drawdown</div>
                <div class="card-value" style="color: #ef4444;">-{summary_stats.get('max_drawdown_pct', 0.0):.2f}%</div>
            </div>
            <div class="card">
                <div class="card-title">Recovery Factor</div>
                <div class="card-value">{summary_stats.get('recovery_factor', 0.0):.2f}</div>
            </div>
            <div class="card">
                <div class="card-title">Ulcer Index</div>
                <div class="card-value">{summary_stats.get('ulcer_index', 0.0):.2f}</div>
            </div>
            <div class="card">
                <div class="card-title">Streaks (W / L)</div>
                <div class="card-value">{summary_stats.get('consecutive_wins', 0)} wins / {summary_stats.get('consecutive_losses', 0)} losses</div>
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
                    <th>Type</th>
                    <th>Entry Price</th>
                    <th>Exit Price</th>
                    <th>Qty</th>
                    <th>Status</th>
                    <th>Net Profit</th>
                    <th>Journal Stats</th>
                    <th>Journal Notes</th>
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
