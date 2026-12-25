#!/bin/bash

# Resolve canonical project root directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
ROOT_DIR="$SCRIPT_DIR"

# Load Node Version Manager (NVM) if present
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
    . "$NVM_DIR/nvm.sh"
    nvm use default >/dev/null 2>&1 || nvm use 22 >/dev/null 2>&1 || nvm use stable >/dev/null 2>&1
fi

# Detect Python virtual env
PY_CMD="python3"
if [ -f "$ROOT_DIR/dashboard/backend/.venv/bin/python" ]; then
    PY_CMD="$ROOT_DIR/dashboard/backend/.venv/bin/python"
elif [ -f "$ROOT_DIR/.venv/bin/python" ]; then
    PY_CMD="$ROOT_DIR/.venv/bin/python"
fi

echo "================================================================================"
echo " Starting RSC Strategy Bot Stack (LOCAL ONLY)"
echo " Using Python Command: $PY_CMD"
echo "================================================================================"
echo ""

# ── Kill LISTENING processes on target ports ──────────────────────────────────
echo "[1/3] Stopping old services on ports 8080, 3005, 3004..."
for port in 8080 3005 3004; do
    PID=$(lsof -t -i:$port 2>/dev/null)
    if [ ! -z "$PID" ]; then
        echo "Killing process $PID on port $port..."
        kill -9 $PID 2>/dev/null
    fi
done
echo "[1/3] Done."

# ── Wait for ports to fully release ──────────────────────────────────────────
echo "[2/3] Waiting 2 seconds for OS to release ports..."
sleep 2

# ── Start services in correct order ──────────────────────────────────────────
echo "[3/3] Starting all local services..."

# Low-RAM local defaults.
export RSC_BACKEND_RELOAD=0
export RSC_EMBED_WORKER=0
export LIGHT_MODE=1
export WS_PRICE_INTERVAL_MS=5000
export WS_DASHBOARD_INTERVAL_S=20
export RSC_BACKTEST_MAX_WORKERS=2
export RSC_BACKTEST_POOL_WORKERS=4
export RSC_BACKTEST_MULTI_WORKERS=2
export RSC_BACKTEST_SYNC_POOL_WORKERS=6
export RSC_BACKTEST_MAX_CONCURRENT_DOWNLOADS=4
export RSC_BACKTEST_SYNC_BATCH_SIZE=10
export RSC_BACKTEST_MAX_CONCURRENT_SIMULATIONS=2
export RSC_PUBLIC_HTTP_POOL_SIZE=32
export RSC_BINANCE_KLINE_PAGE_PAUSE=0.05

# Store background PIDs
PIDS=()

cleanup() {
    echo -e "\nStopping all services..."
    for pid in "${PIDS[@]}"; do
        if kill -0 $pid 2>/dev/null; then
            kill $pid 2>/dev/null
        fi
    done
    exit 0
}

# Trap Ctrl+C (SIGINT) and SIGTERM to clean up background processes
trap cleanup SIGINT SIGTERM

# Create logs directory if it doesn't exist
mkdir -p "$ROOT_DIR/logs"

# 1. Bot Worker
echo "[*] Starting Bot Worker... (logging to logs/worker.log)"
cd "$ROOT_DIR/dashboard/backend"
$PY_CMD run_worker.py > "$ROOT_DIR/logs/worker.log" 2>&1 &
PIDS+=($!)
sleep 2

# 2. Backend
echo "[*] Starting Backend (FastAPI :8080)... (logging to logs/backend.log)"
$PY_CMD run.py > "$ROOT_DIR/logs/backend.log" 2>&1 &
PIDS+=($!)
sleep 3

# 3. Frontend
echo "[*] Starting Frontend (Next.js :3005)... (logging to logs/frontend.log)"
cd "$ROOT_DIR/dashboard/frontend"
npm run dev:light > "$ROOT_DIR/logs/frontend.log" 2>&1 &
PIDS+=($!)
sleep 2

# 4. Proxy Gateway
echo "[*] Starting Proxy Gateway (:3004)... (logging to logs/proxy.log)"
node run_proxy.js > "$ROOT_DIR/logs/proxy.log" 2>&1 &
PIDS+=($!)

echo "================================================================================"
echo " ALL LOCAL SERVICES LAUNCHED SUCCESSFULLY!"
echo "================================================================================"
echo " Main Local Gateway : http://localhost:3004"
echo " Next.js Frontend   : http://localhost:3005"
echo " FastAPI Backend    : http://localhost:8080"
echo "================================================================================"
echo " Press Ctrl+C to stop all services."
echo "================================================================================"

# Wait for background jobs to keep the script alive
wait
