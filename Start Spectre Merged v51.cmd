@echo off
setlocal
title Spectre Merged v51
echo Starting Spectre Merged with the earlier v51 build (the one from November 26, before the frame pacing change).
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -BuildVersion 51
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
