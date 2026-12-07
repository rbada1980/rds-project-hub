@echo off
echo Fixing Supabase RLS for clients table...
cd /d "%~dp0"
node fix-clients-rls.mjs > fix-clients-rls-output.txt 2>&1
type fix-clients-rls-output.txt
pause
