@echo off
setlocal
title Spectre Merged
echo Starting Spectre Merged main menu with the newest completed build.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1"
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
