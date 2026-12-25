@echo off
:: Forward execution to scripts/deploy/force_deploy.bat
call "%~dp0scripts\deploy\force_deploy.bat" %*
