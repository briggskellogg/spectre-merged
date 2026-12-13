@echo off
setlocal
title Spectre Merged - Three Bodies Store
echo Starting Spectre Merged with three bodies and the three-body store in Practice (test build v81, the in-game setup).
echo In the range open the buy menu, click a body, then choose any gun for it.
echo Open Practice and choose Start. Keep this window open while playing.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-merged.ps1" -ThreeBodies -ThreeBodyStore -BuildVersion 81
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See SPECTRE-MERGED.md and the logs folder.
pause
exit /b 1
