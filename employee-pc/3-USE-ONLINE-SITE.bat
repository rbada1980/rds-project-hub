@echo off
:: Turns the office proxy OFF -> online website opens, offline site does not.
set KEY=HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings
reg add "%KEY%" /v ProxyEnable /t REG_DWORD /d 0 /f >nul
powershell -NoProfile -Command "$s='[DllImport(\"wininet.dll\")] public static extern bool InternetSetOption(IntPtr h,int o,IntPtr b,int l);';$t=Add-Type -MemberDefinition $s -Name W -Namespace N -PassThru;$t::InternetSetOption([IntPtr]::Zero,39,[IntPtr]::Zero,0)|Out-Null;$t::InternetSetOption([IntPtr]::Zero,37,[IntPtr]::Zero,0)|Out-Null"
echo.
echo  Proxy is OFF. Close the browser fully, reopen it, then open:
echo     https://hub-rdsprojects.com
echo.
pause
