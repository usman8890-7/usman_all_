# 🚀 RSC Strategy Bot — Updated Terminal Commands Guide

This guide contains all updated commands for launching local services, deploying to VPS, running backtests, downloading data, and database utilities after the enterprise repository restructuring.

---

## 💻 1. Local App Launchers (Run from Project Root)

| Command | Action | Output URLs |
|---|---|---|
| `.\START_LOCAL_ONLY.bat` | Starts Backend, Frontend, Proxy, & Worker | Gateway: `http://localhost:3004`<br>Frontend: `http://localhost:3005`<br>Backend: `http://localhost:8080` |

---

## 🚢 2. Live VPS Deployment Commands (Run from Project Root)

| Command | Action | Target VPS |
|---|---|---|
| `.\deploy.bat` | Standard clean deployment | `ubuntu@84.235.255.107` |
| `.\force_deploy.bat` | Hard rebuild & recreate containers (Preserves DB Data) | `ubuntu@84.235.255.107` |

---

## 📥 3. Download OHLC Market Data
```bash
python scripts/data/download_data.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT 15m 30
```

---

## 📊 4. Backtest Engine Commands

### Run Strategy 1: SMC Holy Combo (`--strategies 1`)
```bash
python scripts/backtest/main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 1
```

### Run Strategy 2: Liquidity Sweep Reversal (`--strategies 2`)
```bash
python scripts/backtest/main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 2
```

### Run Strategy 3: Mean Reversion (`--strategies 3`)
```bash
python scripts/backtest/main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies 3
```

### Run All Strategies Combined (`--strategies all`)
```bash
python scripts/backtest/main_backtest.py BTCUSDT ETHUSDT AVAXUSDT TRXUSDT XRPUSDT --timeframe 15m --strategies all
```

---

## 🛠️ 5. Database & Audit Tools

### Reconcile Paper Trading Balances
```bash
python tools/reconcile_paper_balance.py
```

### Clean Corrupt Database Balances
```bash
python tools/clean_db_balances.py
```

### Audit Production Strategy 3
```bash
python tools/audit_strategy3_production.py
```