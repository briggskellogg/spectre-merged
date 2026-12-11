@echo off
setlocal
title Spectre Merged - Pucks Back to Green
echo Gives the puck in the running three-body Practice back to the game (the green puck).
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\paint-three-body-pucks.ps1" -Word off
echo.
pause
