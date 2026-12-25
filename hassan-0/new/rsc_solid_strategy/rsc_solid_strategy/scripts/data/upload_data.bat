@echo off
title Uploading local candle cache to VPS
echo.
echo  ================================================================================
echo   COMPRESSING AND UPLOADING LOCAL CANDLE CACHE TO LIVE SERVER (84.235.255.107)
echo  ================================================================================
echo.

:: 1. Create clean data_upload.zip using Python
echo  [*] Packaging local candle database (this may take a minute)...
python make_data_zip.py
if %ERRORLEVEL% NEQ 0 (
    echo [!] Failed to create data_upload.zip.
    pause
    exit /b
)

:: 2. Upload zip file to VPS via SCP
echo  [*] Uploading data_upload.zip to VPS (this might take a few minutes depending on connection)...
scp -o StrictHostKeyChecking=no -i "%~dp0vps_key.pem" data_upload.zip ubuntu@84.235.255.107:/home/ubuntu/data_upload.zip
if %ERRORLEVEL% NEQ 0 (
    echo [!] Upload failed. Check connection or vps_key.pem permissions.
    if exist data_upload.zip del data_upload.zip
    pause
    exit /b
)

:: 3. Run remote extraction via SSH
echo  [*] Extracting database files on VPS...
ssh -o StrictHostKeyChecking=no -i "%~dp0vps_key.pem" ubuntu@84.235.255.107 "mkdir -p /home/ubuntu/app/data && unzip -o /home/ubuntu/data_upload.zip -d /home/ubuntu/app && rm -f /home/ubuntu/data_upload.zip"
if %ERRORLEVEL% NEQ 0 (
    echo [!] Remote extraction failed.
    if exist data_upload.zip del data_upload.zip
    pause
    exit /b
)

:: 4. Clean up local zip file
if exist data_upload.zip del data_upload.zip
echo.
echo  ================================================================================
echo   SUCCESS! CACHE SYNCED! YOUR SERVER NOW HAS ALL HISTORICAL CANDLES!
echo   YOUR BACKTESTS ON SERVER WILL NOW RUN AT MAXIMUM SPEED!
echo  ================================================================================
echo.
pause
