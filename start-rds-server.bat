@echo off
:: Restore PM2 processes on Windows login
cd /d "%~dp0"
call pm2 resurrect >> "%~dp0pm2-startup.log" 2>&1
