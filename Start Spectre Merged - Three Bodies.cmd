@echo off
setlocal
title Spectre Merged - Three Bodies
echo Starting Spectre Merged with three bodies in Practice (test build v81, the in-game setup).
echo Open Practice and choose Start. Keep this window open while playing.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -ThreeBodies -BuildVersion 81
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
