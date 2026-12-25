# SMC Trading Dashboard — Startup Guide

## 1. Start the Backend (FastAPI)

```powershell
cd SMC_Trading_Dashboard\backend

# Install dependencies (first time only)
pip install -r requirements.txt

# Start the API server
python run.py
```

Backend runs at: **http://localhost:8080**
API docs at: **http://localhost:8080/docs**

---

## 2. Start the Frontend (Next.js)

```powershell
cd SMC_Trading_Dashboard\frontend

# Start the development server
npm run dev
```

Frontend runs at: **http://localhost:3005**

---

## 3. Pages

| URL | Page |
|-----|------|
| `http://localhost:3005/dashboard` | Live Trading Dashboard |
| `http://localhost:3005/backtest` | Strategy Backtesting Engine |
| `http://localhost:3005/backtest-long` | Long-Only Optimizer |

---

## 4. Features

### Dashboard Page
- API manager with Demo/Testnet/Live mode toggle
- Spot vs Futures market toggle
- Multi-coin timeframe matrix
- Live positions with close/modify inline actions
- Bot deployment factory (start/stop/delete bots)
- Real-time PnL counter (USD + R:R)
- Monthly trade history ledger

### Backtesting Pages
- Custom date range picker
- Direction filter: Both / Long Only / Short Only
- Sequential vs concurrent trade simulation
- Maker/taker fee deduction
- Daily P&L bar chart
- Export to PDF and CSV

### 6 Themes (click sidebar color swatches)
1. Pure Crystal White
2. Pitch Dark / Void Black
3. Cyber Cyberpunk
4. Clean Institutional (default)
5. Terminal Stealth
6. Royal Amethyst

---

## 5. Environment

Copy `backend/.env.example` to `backend/.env` and configure:
- `DATABASE_URL` — PostgreSQL DSN (optional, SQLite used by default)
- `REDIS_URL` — Redis URL (optional, in-memory fallback used)
- `SECRET_KEY` — Change in production
