@echo off
title RSC Strategy Bot Launcher (LOCAL ONLY)
color 0F

:: Resolve canonical project root directory
for %%I in ("%~dp0..\..") do set "ROOT_DIR=%%~fI"

:: Detect local virtual environment Python
set "PY_CMD=python"
if exist "%ROOT_DIR%\dashboard\backend\.venv\Scripts\python.exe" (
    set "PY_CMD="%ROOT_DIR%\dashboard\backend\.venv\Scripts\python.exe""
)

echo.
echo  ================================================================================
echo   RSC STRATEGY BOT - LOCAL ONLY
echo  ================================================================================
echo.

:: ── Kill LISTENING processes on target ports ──────────────────────────────────
echo  [1/3] Stopping old services on ports 8080, 3005, 3004...

for /f "tokens=5" %%a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":8080 " 2^>nul') do (
    if NOT "%%a"=="0" taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3005 " 2^>nul') do (
    if NOT "%%a"=="0" taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":3004 " 2^>nul') do (
    if NOT "%%a"=="0" taskkill /F /PID %%a >nul 2>&1
)

echo  [1/3] Done.

:: ── Wait for ports to fully release ──────────────────────────────────────────
echo  [2/3] Waiting 5 seconds for OS to release ports...
timeout /t 5 /nobreak > nul
echo  [2/3] Ports released.

:: ── Start services in correct order ──────────────────────────────────────────
echo  [3/3] Starting all local services...

:: Low-RAM local defaults.
:: The previous launcher used production-sized pools (32/48/100 workers) plus
:: hot reload, which can freeze 8GB laptops when the worker resumes bots.
set "RSC_BACKEND_RELOAD=0"
set "RSC_EMBED_WORKER=0"
set "LIGHT_MODE=1"
set "WS_PRICE_INTERVAL_MS=5000"
set "WS_DASHBOARD_INTERVAL_S=20"
set "RSC_BACKTEST_MAX_WORKERS=2"
set "RSC_BACKTEST_POOL_WORKERS=4"
set "RSC_BACKTEST_MULTI_WORKERS=2"
set "RSC_BACKTEST_SYNC_POOL_WORKERS=6"
set "RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS=4"
set "RSC_BACKTEST_SYNC_BATCH_SIZE=10"
set "RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS=2"
set "RSC_PUBLIC_HTTP_POOL_SIZE=32"
set "RSC_BINANCE_KLINE_PAGE_PAUSE=0.05"

echo  [*] Bot Worker starting...
start "RSC Bot Worker - Continuous Execution" /D "%ROOT_DIR%\dashboard\backend" cmd /k "%PY_CMD% run_worker.py"
timeout /t 2 /nobreak > nul

echo  [*] Backend (FastAPI :8080) starting...
start "RSC Backend LIGHT - FastAPI :8080" /D "%ROOT_DIR%\dashboard\backend" cmd /k "set RSC_BACKEND_RELOAD=%RSC_BACKEND_RELOAD% && set RSC_EMBED_WORKER=%RSC_EMBED_WORKER% && set LIGHT_MODE=%LIGHT_MODE% && set WS_PRICE_INTERVAL_MS=%WS_PRICE_INTERVAL_MS% && set WS_DASHBOARD_INTERVAL_S=%WS_DASHBOARD_INTERVAL_S% && set RSC_BACKTEST_MAX_WORKERS=%RSC_BACKTEST_MAX_WORKERS% && set RSC_BACKTEST_POOL_WORKERS=%RSC_BACKTEST_POOL_WORKERS% && set RSC_BACKTEST_MULTI_WORKERS=%RSC_BACKTEST_MULTI_WORKERS% && set RSC_BACKTEST_SYNC_POOL_WORKERS=%RSC_BACKTEST_SYNC_POOL_WORKERS% && set RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS=%RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS% && set RSC_BACKTEST_SYNC_BATCH_SIZE=%RSC_BACKTEST_SYNC_BATCH_SIZE% && set RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS=%RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS% && set RSC_PUBLIC_HTTP_POOL_SIZE=%RSC_PUBLIC_HTTP_POOL_SIZE% && set RSC_BINANCE_KLINE_PAGE_PAUSE=%RSC_BINANCE_KLINE_PAGE_PAUSE% && %PY_CMD% run.py"
timeout /t 5 /nobreak > nul

echo  [*] Frontend (Next.js :3005) starting...
start "RSC Frontend LIGHT - Next.js :3005" /D "%ROOT_DIR%\dashboard\frontend" cmd /k "npm run dev:light"
timeout /t 2 /nobreak > nul

echo  [*] Proxy Gateway (:3004) starting...
start "RSC Unified Proxy Gateway :3004" /D "%ROOT_DIR%\dashboard\frontend" cmd /k "node run_proxy.js"
timeout /t 2 /nobreak > nul

:: ── Done ─────────────────────────────────────────────────────────────────────
echo  All local services launched successfully!
echo.
echo  ================================================================================
echo   LOCAL ONLY MODE IS ACTIVE
echo  ================================================================================
echo   Open in browser: http://localhost:3004
echo   Backend API    : http://localhost:8080
echo   Frontend React : http://localhost:3005
echo  ================================================================================
echo.
pause
