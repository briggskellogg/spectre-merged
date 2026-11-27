@echo off
setlocal
echo Starting Spectre Merged main menu and local Practice support.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1"
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See the logs folder and LOCAL-PLAY.md.
exit /b 1
