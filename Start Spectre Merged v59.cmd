@echo off
setlocal
title Spectre Merged v59
echo Starting Spectre Merged with the earlier v59 build (hit and kill sounds; before the November 27 fix for the sight shaking while aiming).
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -BuildVersion 59
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
