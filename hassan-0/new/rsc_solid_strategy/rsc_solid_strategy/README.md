# RSC Strategy Bot — Enterprise Trading Platform & Backtest Suite

Professional algorithmic trading bot platform, Smart Money Concepts (SMC) backtesting engine, FastAPI backend, Next.js frontend, and deployment suite.

## 🚀 Quick Start (Root Launcher Commands)

Execute all primary workflows directly from the project root directory:

| Task | Command | Description |
|---|---|---|
| **Local Application Launch** | `.\START_LOCAL_ONLY.bat` | Launches Backend (:8080), Frontend (:3005), Proxy Gateway (:3004), and Bot Worker. |
| **Standard Clean Deployment** | `.\deploy.bat` | Packages project and deploys to live VPS (`84.235.255.107`). |
| **Forced Clean Rebuild Deploy** | `.\force_deploy.bat` | Hard rebuilds Docker containers & deploys to live VPS with 0 data loss. |

---

## 📁 Repository Directory Layout

```text
rsc_solid_strategy/
├── docs/                 # Documentation, guides, CSV logic files
├── scripts/
│   ├── deploy/           # Deploy scripts (deploy.bat, force_deploy.bat, make_deploy_zip.py)
│   ├── runner/           # Service launchers (START_LOCAL_ONLY.bat, start_local.sh)
│   ├── backtest/         # Backtest suite (main_backtest.py, run_modular_backtests.py)
│   ├── backup/           # Database backup & restore scripts (auto_backup.ps1, backup_db.sh)
│   └── data/             # Market data utilities (download_data.py, make_data_zip.py)
├── tools/                # Production audit & balance reconciliation tools
├── dashboard/            # FastAPI Backend, SMC Strategy Math Engine, React Frontend
├── deploy.bat            # [ROOT SHORTCUT] Standard VPS deployment wrapper
├── force_deploy.bat      # [ROOT SHORTCUT] Forced VPS rebuild deployment wrapper
└── START_LOCAL_ONLY.bat  # [ROOT SHORTCUT] 1-Click local launcher wrapper
```

---

## 🛠️ Complete Command Reference Guide

### 1. Local Application Launcher
- **Launch Local Stack**:
  ```powershell
  .\START_LOCAL_ONLY.bat
  ```
- Access URLs:
  - **Main Local Gateway**: `http://localhost:3004`
  - **Frontend Next.js**: `http://localhost:3005`
  - **Backend FastAPI**: `http://localhost:8080`

### 2. Live VPS Deployment Commands
- **Standard Clean Deploy**:
  ```powershell
  .\deploy.bat
  ```
- **Forced Rebuild Deploy (Preserves DB Data)**:
  ```powershell
  .\force_deploy.bat
  ```

### 3. Backtest Suite Commands
- **Run Primary SMC Backtest**:
  ```powershell
  python scripts/backtest/main_backtest.py
  ```
- **Run Modular Multi-Coin Backtests**:
  ```powershell
  python scripts/backtest/run_modular_backtests.py
  ```
- **Run Validation & Parity Suite**:
  ```powershell
  python scripts/backtest/run_validation_backtests.py
  ```

### 4. Database & Audit Tools
- **Reconcile Paper Balances**:
  ```powershell
  python tools/reconcile_paper_balance.py
  ```
- **Run Production Audit**:
  ```powershell
  python tools/audit_strategy3_production.py
  ```
