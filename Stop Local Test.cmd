@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\stop-client.ps1"
if errorlevel 1 goto failed
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\stop-local.ps1"
if errorlevel 1 goto failed
echo Spectre local test stopped. Files and saved profile are preserved.
exit /b 0
:failed
echo A project process could not be stopped. See the error above.
exit /b 1
