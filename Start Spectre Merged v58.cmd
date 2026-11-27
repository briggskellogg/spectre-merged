@echo off
setlocal
title Spectre Merged v58
echo Starting Spectre Merged with the earlier v58 build (the one from the night of November 26, before hit and kill sounds).
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -BuildVersion 58
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
