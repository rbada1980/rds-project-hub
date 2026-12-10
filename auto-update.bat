@echo off
:: ═══════════════════════════════════════════════════════════════
::  RDS Hub — AUTO UPDATE (runs on the NEW offline server PC)
::  Scheduled every 10 min. Only rebuilds/restarts when GitHub has new code.
::  Log: auto-update.log
:: ═══════════════════════════════════════════════════════════════
cd /d "%~dp0"
git fetch origin main >nul 2>&1
if errorlevel 1 exit /b 0

for /f %%i in ('git rev-parse HEAD') do set LOCAL=%%i
for /f %%i in ('git rev-parse origin/main') do set REMOTE=%%i
if "%LOCAL%"=="%REMOTE%" exit /b 0

echo [%date% %time%] New code found: %LOCAL% -> %REMOTE% >> auto-update.log
git reset --hard origin/main >> auto-update.log 2>&1
call npm install --no-audit --no-fund >> auto-update.log 2>&1
call npm run build >> auto-update.log 2>&1
if errorlevel 1 (
  echo [%date% %time%] BUILD FAILED - server not restarted >> auto-update.log
  exit /b 1
)
call pm2 restart rds-hub >> auto-update.log 2>&1
echo [%date% %time%] Update complete >> auto-update.log
exit /b 0
