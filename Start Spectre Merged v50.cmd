@echo off
setlocal
title Spectre Merged v50
echo Starting Spectre Merged with the earlier v50 build (step-by-step range setup).
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -BuildVersion 50
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
