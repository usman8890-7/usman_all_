@echo off
title Force Clean Deploying RSC Strategy Bot to VPS
echo.
echo  ================================================================================
echo   FORCE CLEAN DEPLOYING TO LIVE SERVER (84.235.255.107) - ZERO DATA LOSS
echo  ================================================================================
echo.

:: 1. Create clean deploy.zip using Python
echo  [*] Packaging project (excluding heavy directories)...
python make_deploy_zip.py
if %ERRORLEVEL% NEQ 0 (
    echo [!] Failed to create zip file. Please check Python installation.
    pause
    exit /b
)

:: 2. Upload zip file to VPS via SCP
echo  [*] Uploading deploy.zip to VPS...
scp -o StrictHostKeyChecking=no -i "%~dp0vps_key.pem" deploy.zip ubuntu@84.235.255.107:/home/ubuntu/deploy.zip
if %ERRORLEVEL% NEQ 0 (
    echo [!] Upload failed. Check connection or vps_key.pem permissions.
    pause
    exit /b
)

:: 3. Run remote FORCE CLEAN deployment via SSH
echo  [*] Running hard-rebuild and clean deployment on VPS...
ssh -o StrictHostKeyChecking=no -i "%~dp0vps_key.pem" ubuntu@84.235.255.107 "if [ -d '/home/ubuntu/app' ] && [ -f '/home/ubuntu/app/docker-compose.yml' ]; then cd /home/ubuntu/app && docker compose down; fi && docker rm -f rsc_redis rsc_postgres rsc_backend rsc_arq_worker rsc_frontend 2>/dev/null || true && mkdir -p /home/ubuntu/app/data && find /home/ubuntu/app -mindepth 1 -maxdepth 1 ! -name data -exec rm -rf {} + && unzip -o /home/ubuntu/deploy.zip -d /home/ubuntu/app && chmod +x /home/ubuntu/app/*.sh && cd /home/ubuntu/app && docker compose build --no-cache && docker compose up --force-recreate -d"
if %ERRORLEVEL% NEQ 0 (
    echo [!] Remote force deployment failed.
    pause
    exit /b
)

:: 4. Clean up local zip file
del deploy.zip
echo.
echo  ================================================================================
echo   BOOM! FORCE CLEAN DEPLOYMENT SUCCESSFUL!
echo   YOUR LIVE SERVER HAS BEEN COMPLETELY RESET AND REBUILT WITH LATEST CODE!
echo  ================================================================================
echo.
pause
