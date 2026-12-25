# RSC Strategy Bot

Local dashboard, backend, proxy gateway, and backtest workflow for the RSC strategy project.

## Start Locally

Run this from the project root:

```powershell
.\START_LOCAL_ONLY.bat
```

The launcher starts:

- Backend API: `http://localhost:8080`
- Frontend: `http://localhost:3005`
- Local gateway: `http://localhost:3004`

Open the app at:

```text
http://localhost:3004
```

## Development Mode

For code changes with hot reload:

```powershell
.\START_ALL_HOT_RELOAD.bat
```

This starts the bot worker, FastAPI backend, Next.js frontend, and local proxy gateway.

## Production Local Mode

For a local production build:

```powershell
.\START_ALL_PRODUCTION.bat
```

This builds the frontend first, then starts the local backend, frontend, and proxy gateway.

## Local Multiuser / LAN

For another device on the same Wi-Fi/LAN, use your laptop's local IP:

```text
http://YOUR-LAPTOP-IP:3004
```

Default admin login:

- Email: `admin@trading.local`
- Password: `Admin123!`

## Backtests

1. Download/update OHLC CSV data with `download_data.py`.
2. Run:

```powershell
python main_backtest.py
```

## Other Scripts

- `.\START_DASHBOARD.bat`
- `.\START_ALL_ONLINE.bat` now runs local multiuser mode
- `.\START_ALL_HOT_RELOAD.bat`
- `.\START_LOCAL_ONLY.bat`
- `.\deploy.bat`
- `.\upload_data.bat`
- `.\force_deploy.bat`
