@echo off
:: Silent sync for Task Scheduler — no pause, logs to file
cd /d "%~dp0"
node sync.cjs >> "%~dp0sync-auto.log" 2>&1
