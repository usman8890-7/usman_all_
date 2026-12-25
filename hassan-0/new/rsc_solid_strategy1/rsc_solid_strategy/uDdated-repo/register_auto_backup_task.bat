@echo off
title Register RSC VPS Auto Backup Task
echo ==========================================
echo  REGISTERING HOURLY AUTO BACKUP TASK
echo ==========================================
echo.

:: Path to the powershell script
set "SCRIPT_PATH=C:\Users\Hassan Ali\Desktop\rsc_solid_strategy\auto_backup.ps1"

:: Create the scheduled task to run hourly (every 1 hour)
schtasks /create /tn "RSC_VPS_Auto_Backup" /tr "powershell.exe -NoProfile -ExecutionPolicy Bypass -File '%SCRIPT_PATH%'" /sc HOURLY /mo 1 /f

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ==========================================
    echo  SUCCESS: Task registered successfully!
    echo  It will now run automatically every hour.
    echo ==========================================
) else (
    echo.
    echo ==========================================
    echo  ERROR: Failed to register task.
    echo  Please run this batch file as Administrator (Right click -> Run as Administrator).
    echo ==========================================
)
pause
