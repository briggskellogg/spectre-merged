@echo off
setlocal
title Spectre Merged - Paint the Pucks
echo Paints the puck in the three-body Practice: the top half and its light take the colour of the body the puck will move.
echo Start it together with "Start Spectre Merged - Three Bodies.cmd" and leave this window open. It changes nothing in the game files.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\paint-three-body-pucks.ps1" -Word on -Wait
echo.
pause
