@echo off
:: ═══════════════════════════════════════════════════════════════
::  RDS Hub — PUSH ONLINE (run on the OLD PC where code is edited)
::  Double-click. Sends code to GitHub → Vercel updates the online site.
::  Then run update-server.bat on the new offline PC.
:: ═══════════════════════════════════════════════════════════════
cd /d "%~dp0"
set MSG=%*
if "%MSG%"=="" set MSG=update
git add -A
git commit -m "%MSG%"
git push origin main
echo.
echo ═══════════════════════════════════════════════════
echo  Pushed. Online site updates in about 2 minutes.
echo  Now run update-server.bat on the new offline PC.
echo ═══════════════════════════════════════════════════
pause
