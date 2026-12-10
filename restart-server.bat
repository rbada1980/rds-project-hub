@echo off
echo Restarting PM2 servers...
cd /d "%~dp0"
pm2 restart all
echo.
echo Done! Press any key to close.
pause
