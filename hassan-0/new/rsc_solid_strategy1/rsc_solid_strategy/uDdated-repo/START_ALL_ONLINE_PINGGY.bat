@echo off
title RSC Strategy Bot Launcher (Online Version via Pinggy)
color 0F

:: Detect local virtual environment Python
set "PY_CMD=python"
if exist "%~dp0dashboard\backend\.venv\Scripts\python.exe" (
    set "PY_CMD="%~dp0dashboard\backend\.venv\Scripts\python.exe""
)

echo.
echo  ================================================================================
echo   RSC STRATEGY BOT - UNIFIED LAUNCHER (ONLINE + MULTIUSER MODE VIA PINGGY)
echo  ================================================================================
echo.
echo  [*] Ports 8080, 3005, 3004 aur active tunnels ko clean kiya ja raha hai...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8080" 2^>nul') do taskkill /F /PID %%a 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3005" 2^>nul') do taskkill /F /PID %%a 2>nul
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3004" 2^>nul') do taskkill /F /PID %%a 2>nul
timeout /t 1 /nobreak > nul

echo  [*] Starting Backend  (http://localhost:8080) ...
echo  [*] Starting Frontend (http://localhost:3005) ...
echo  [*] Starting Proxy Gateway (http://localhost:3004) ...
echo  [*] Starting Pinggy Tunnel...
echo.

:: Start Backend in a new window
start "RSC Backend - FastAPI :8080" /D "%~dp0dashboard\backend" cmd /k "%PY_CMD% run.py"

:: Wait 3 seconds for backend to initialize
timeout /t 3 /nobreak > nul

:: Start Frontend in a new window
start "RSC Frontend - Next.js :3005" /D "%~dp0dashboard\frontend" cmd /k "(if exist .next rmdir /s /q .next) && npm run dev"

:: Start Unified Proxy Gateway in a new window
start "RSC Unified Proxy Gateway :3004" /D "%~dp0dashboard\frontend" cmd /k "node run_proxy.js"

:: Wait 4 seconds for servers to start before running Pinggy
timeout /t 4 /nobreak > nul

:: Start Pinggy Tunnel (Uses native Windows SSH - no login or installation required!)
start "RSC Pinggy Tunnel - Port 3004" cmd /k "echo Press ENTER if asked for a password (normally not required) && ssh -p 443 -o StrictHostKeyChecking=no -R0:127.0.0.1:3004 free.pinggy.io"

echo.
echo  ================================================================================
echo   BOOM! SAB KUCH EK SAATH CHAL GAYA HAI!
echo  ================================================================================
echo   [x] Gateway  : http://localhost:3004 (Local connection)
echo   [x] Backend  : http://localhost:8080
echo   [x] Frontend : http://localhost:3005
echo   [x] Pinggy   : Check the newly opened Pinggy window to get your public HTTPS link!
echo  ================================================================================
echo.
echo   ADMIN ^& MULTIUSER INSTRUCTIONS (ROMAN URDU):
echo   --------------------------------------------
echo   1. Apne Pinggy window mein jo HTTPS URL (e.g. https://xxxx.pinggy.link) dikhe,
echo      wo aapka main ONLINE dashboard link hai.
echo   2. Is link ko kisi bhi Laptop ya Mobile par open karke check kar sakte hain!
echo   3. Pehla login DEFAULT CEO Account se karein:
echo      - Email    : admin@trading.local
echo      - Password : Admin123!
echo   4. Naye users online link par ja kar register/sign-up kar sakte hain.
echo.
echo  ================================================================================
echo  [Servers band karne ke liye sabhi CMD windows ko close kar dein]
echo  ================================================================================
echo.
pause
