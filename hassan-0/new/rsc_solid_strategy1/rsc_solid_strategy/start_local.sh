#!/usr/bin/env bash

# RSC Strategy Bot Launcher (Linux/OSX)
echo "================================================================================"
echo " RSC STRATEGY BOT - LOCAL RUNNER"
echo "================================================================================"

# 1. Stop existing services on target ports
echo "[1/4] Checking and stopping old services on ports 8080, 3005, 3004..."
for port in 8080 3005 3004; do
  pid=$(lsof -t -i:$port 2>/dev/null)
  if [ ! -z "$pid" ]; then
    echo "Killing process $pid listening on port $port..."
    kill -9 $pid 2>/dev/null
  fi
done
echo "[1/4] Ports cleared."

# Create logs directory
mkdir -p logs

# 2. Detect python environment
PY_CMD="python3"
if [ -f "dashboard/backend/.venv/bin/python" ]; then
  PY_CMD="$(pwd)/dashboard/backend/.venv/bin/python"
  echo "[2/4] Using virtual environment python: $PY_CMD"
else
  echo "[2/4] Using system python: $PY_CMD (no virtual environment found at dashboard/backend/.venv)"
fi

# 3. Environment Variables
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

# 4. Start Services
echo "[3/4] Starting services..."

echo " -> Starting Bot Worker (logging to logs/worker.log)..."
cd dashboard/backend
$PY_CMD run_worker.py > ../../logs/worker.log 2>&1 &
WORKER_PID=$!
cd ../..
sleep 1

echo " -> Starting Backend (logging to logs/backend.log)..."
cd dashboard/backend
$PY_CMD run.py > ../../logs/backend.log 2>&1 &
BACKEND_PID=$!
cd ../..
sleep 3

echo " -> Starting Frontend Next.js (logging to logs/frontend.log)..."
cd dashboard/frontend
npm run dev:light > ../../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
cd ../..
sleep 1

echo " -> Starting Proxy Gateway (logging to logs/proxy.log)..."
cd dashboard/frontend
node run_proxy.js > ../../logs/proxy.log 2>&1 &
PROXY_PID=$!
cd ../..
sleep 1

echo "================================================================================"
echo " All services started successfully!"
echo " PIDs: Worker=$WORKER_PID, Backend=$BACKEND_PID, Frontend=$FRONTEND_PID, Proxy=$PROXY_PID"
echo "================================================================================"
echo " Open in your browser: http://localhost:3004"
echo "================================================================================"
echo " To view logs:  tail -f logs/backend.log"
echo " To stop:       kill $WORKER_PID $BACKEND_PID $FRONTEND_PID $PROXY_PID"
echo "================================================================================"

# Keep running to allow stopping with Ctrl+C
trap "echo 'Stopping all services...'; kill $WORKER_PID $BACKEND_PID $FRONTEND_PID $PROXY_PID 2>/dev/null; exit" INT TERM EXIT
wait
