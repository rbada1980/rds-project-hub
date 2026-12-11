@echo off
:: Turns the office proxy ON -> offline site opens, online site does not.
set KEY=HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings
reg add "%KEY%" /v ProxyEnable /t REG_DWORD /d 1 /f >nul
reg add "%KEY%" /v ProxyServer /t REG_SZ /d "192.168.0.159:3128" /f >nul
reg add "%KEY%" /v ProxyOverride /t REG_SZ /d "" /f >nul
reg delete "%KEY%" /v AutoConfigURL /f >nul 2>&1
powershell -NoProfile -Command "$s='[DllImport(\"wininet.dll\")] public static extern bool InternetSetOption(IntPtr h,int o,IntPtr b,int l);';$t=Add-Type -MemberDefinition $s -Name W -Namespace N -PassThru;$t::InternetSetOption([IntPtr]::Zero,39,[IntPtr]::Zero,0)|Out-Null;$t::InternetSetOption([IntPtr]::Zero,37,[IntPtr]::Zero,0)|Out-Null"
if /i "%~1"=="silent" exit /b 0
echo.
echo  Proxy is ON. Close the browser fully, reopen it, then open:
echo     https://192.168.0.159:8443
echo.
pause
