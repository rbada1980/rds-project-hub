@echo off
setlocal
:: ============================================================
::  RDS Project Hub - first-time setup for an employee PC
::  Just double-click this file (do NOT run as administrator).
::  1) trusts the RDS office certificate (asks for admin once)
::  2) turns the offline-site proxy ON for YOUR Windows account
:: ============================================================
echo.
echo  RDS Project Hub - first-time setup
echo  ----------------------------------
if not exist "%~dp0RDS-Local-CA.crt" (
  echo  ERROR: RDS-Local-CA.crt must be in the same folder as this file.
  pause
  exit /b 1
)

echo  [1/2] Installing the RDS office certificate...
echo        (Windows will ask for administrator permission - click Yes)
PowerShell -NoProfile -Command "$p=Start-Process -FilePath certutil -ArgumentList '-addstore','Root','\"%~dp0RDS-Local-CA.crt\"' -Verb RunAs -Wait -PassThru -WindowStyle Hidden; exit $p.ExitCode"
if %errorlevel% NEQ 0 (
  echo  ERROR: certificate install failed or was cancelled.
  pause
  exit /b 1
)
echo        done.

echo  [2/2] Turning the offline-site proxy ON...
call "%~dp0\2-USE-OFFLINE-SITE.bat" silent

echo.
echo  ============================================================
echo   SETUP COMPLETE.
echo   Close the browser completely, open it again, then go to:
echo      https://192.168.0.159:8443
echo.
echo   To switch later, double-click:
echo      2-USE-OFFLINE-SITE.bat   (offline site)
echo      3-USE-ONLINE-SITE.bat    (online website)
echo  ============================================================
echo.
pause
