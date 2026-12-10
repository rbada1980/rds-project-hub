@echo off
:: ═══════════════════════════════════════════════════════════════
::  RDS Hub — ONE-CLICK UPDATE (run on the NEW offline server PC)
::  Right-click → Run as administrator
::  Pulls latest code from GitHub, rebuilds the app, restarts server
:: ═══════════════════════════════════════════════════════════════
cd /d "%~dp0"
echo.
echo [1/4] Getting latest code from GitHub...
git pull origin main
if errorlevel 1 (
  echo.
  echo  !! git pull failed. Check internet / GitHub login, then run again.
  pause
  exit /b 1
)
echo.
echo [2/4] Installing any new packages...
call npm install --no-audit --no-fund
echo.
echo [3/4] Building the app...
call npm run build
if errorlevel 1 (
  echo.
  echo  !! Build failed. Send a screenshot to Ramesh.
  pause
  exit /b 1
)
echo.
echo [4/4] Restarting server...
call pm2 restart rds-hub
echo.
echo ═══════════════════════════════════════════════════
echo  Update complete. Press Ctrl+Shift+R in the browser.
echo ═══════════════════════════════════════════════════
pause
