@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Clean Deploy RSC Strategy Bot to VPS

for %%I in ("%~dp0..\..") do set "ROOT_DIR=%%~fI"

set "VPS_HOST=84.235.255.107"
set "VPS_USER=ubuntu"
set "KEY_FILE=%ROOT_DIR%\vps_key.pem"
set "REMOTE_ZIP=/home/ubuntu/deploy.zip"
set "REMOTE_APP=/home/ubuntu/app"
set "COMMON_SSH_OPTS=-o StrictHostKeyChecking=no -o BatchMode=yes -o NumberOfPasswordPrompts=0 -o ConnectTimeout=20 -o ConnectionAttempts=2 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 -o LogLevel=ERROR"
set "SCP_OPTS=%COMMON_SSH_OPTS%"
set "SSH_OPTS=-n %COMMON_SSH_OPTS%"
for /f %%I in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMddHHmmss"') do set "DEPLOY_ID=%%I"
set "REMOTE_TMP=/tmp/rsc_deploy_%DEPLOY_ID%"
if /i "%~1"=="--no-pause" set "NO_PAUSE=1"

echo.
echo ================================================================================
echo  CLEAN DEPLOY TO LIVE VPS %VPS_HOST%
echo ================================================================================
echo.

:: ── Basic checks ──────────────────────────────────────────────────────────────
where python  >nul 2>nul || (echo [!] Python not found.  & if not defined NO_PAUSE pause & exit /b 1)
where ssh     >nul 2>nul || (echo [!] OpenSSH not found. & if not defined NO_PAUSE pause & exit /b 1)
where scp     >nul 2>nul || (echo [!] SCP not found.     & if not defined NO_PAUSE pause & exit /b 1)
if not exist "%KEY_FILE%" (echo [!] VPS key not found: %KEY_FILE% & if not defined NO_PAUSE pause & exit /b 1)

:: ── Generate remote helper scripts via Python (no quoting pain) ───────────────
echo [0/9] Generating remote helper scripts...
for /f "usebackq delims=" %%D in (`python "%ROOT_DIR%\scripts\deploy\make_deploy_scripts.py" %DEPLOY_ID%`) do set "SCRIPTS_DIR=%%D"
if %ERRORLEVEL% NEQ 0 (echo [!] Script generation failed. & if not defined NO_PAUSE pause & exit /b 1)
if not defined SCRIPTS_DIR (echo [!] Script dir not returned. & if not defined NO_PAUSE pause & exit /b 1)
echo     Scripts in: !SCRIPTS_DIR!

:: ── Upload helper scripts to /tmp on VPS ──────────────────────────────────────
echo     Uploading helper scripts to VPS /tmp...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "rm -rf %REMOTE_TMP% && mkdir -p %REMOTE_TMP%"
if %ERRORLEVEL% NEQ 0 (echo [!] Failed to prepare remote temp folder. & if not defined NO_PAUSE pause & exit /b 1)
scp %SCP_OPTS% -i "%KEY_FILE%" "!SCRIPTS_DIR!\step2.sh" "!SCRIPTS_DIR!\step4.sh" "!SCRIPTS_DIR!\step5.sh" "!SCRIPTS_DIR!\step6.sh" "!SCRIPTS_DIR!\step7.sh" "!SCRIPTS_DIR!\step8.sh" "!SCRIPTS_DIR!\step9.sh" %VPS_USER%@%VPS_HOST%:%REMOTE_TMP%/
if %ERRORLEVEL% NEQ 0 (echo [!] Failed to upload helper scripts. & if not defined NO_PAUSE pause & exit /b 1)
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "chmod +x %REMOTE_TMP%/*.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Failed to chmod helper scripts. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 1: Package ───────────────────────────────────────────────────────────
echo [1/9] Creating clean deploy.zip...
python "%ROOT_DIR%\scripts\deploy\make_deploy_zip.py"
if %ERRORLEVEL% NEQ 0 (echo [!] Packaging failed. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 2: Preflight ─────────────────────────────────────────────────────────
echo [2/9] Checking VPS prerequisites...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step2.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] VPS preflight failed. Docker Compose/unzip/curl missing. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 3: Upload deploy zip ─────────────────────────────────────────────────
echo [3/9] Uploading fresh package...
scp %SCP_OPTS% -i "%KEY_FILE%" "%ROOT_DIR%\deploy.zip" %VPS_USER%@%VPS_HOST%:%REMOTE_ZIP%.tmp
if %ERRORLEVEL% NEQ 0 (echo [!] Upload failed. & if not defined NO_PAUSE pause & exit /b 1)
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "mv %REMOTE_ZIP%.tmp %REMOTE_ZIP%"
if %ERRORLEVEL% NEQ 0 (echo [!] Upload finalization failed. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 4: Stop containers ───────────────────────────────────────────────────
echo [4/9] Stopping containers and aborting stuck backtests...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step4.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Failed while stopping containers. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 5: Extract ───────────────────────────────────────────────────────────
echo [5/9] Removing old app files and extracting new release...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step5.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Remote cleanup/extract failed. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 6: Build ─────────────────────────────────────────────────────────────
echo [6/9] Building fresh Docker images...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step6.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Docker build failed. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 7: Start ─────────────────────────────────────────────────────────────
echo [7/9] Starting database, cache, backend, worker, and frontend...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step7.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Container startup failed. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 8: Health check ──────────────────────────────────────────────────────
echo [8/9] Waiting for backend health check...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step8.sh"
if %ERRORLEVEL% NEQ 0 (echo [!] Health check failed. Logs above. & if not defined NO_PAUSE pause & exit /b 1)

:: ── Step 9: Final status ──────────────────────────────────────────────────────
echo [9/9] Final service status...
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "bash %REMOTE_TMP%/step9.sh"

:: ── Cleanup ───────────────────────────────────────────────────────────────────
ssh %SSH_OPTS% -i "%KEY_FILE%" %VPS_USER%@%VPS_HOST% "rm -rf %REMOTE_TMP%" 2>nul
if exist deploy.zip del deploy.zip
if exist "!SCRIPTS_DIR!" rd /s /q "!SCRIPTS_DIR!" 2>nul

echo.
echo ================================================================================
echo  DEPLOYMENT SUCCESSFUL
echo  Fresh code is live. Reload the site and start a new backtest.
echo ================================================================================
echo.
if not defined NO_PAUSE pause
