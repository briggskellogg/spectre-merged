@echo off
rem Three bodies, stage 0: the reading run. ONE unattended session, tag threebody0, on the build the owner's
rem shortcut runs (the newest completed build; no -BuildVersion, no -Force, no -Visible). It sends three reading
rem probes (mod\probe\three-body-*.js) and the picture probe through the runner's own 'script:' stage, and uses the
rem runner's own 'puck', 'gate', 'idle', 'leave' and 'reenter' stages. What it does and does not change: terms.md here.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself.
cd /d "%~dp0..\..\..\.."
if exist logs\hands-off-threebody0.txt (echo A run tagged threebody0 exists already: logs\hands-off-threebody0.txt. Nothing is started. & exit /b 1)
echo series started %date% %time% > logs\series-threebody0.txt
rem Windows' own tasklist, find and fc by their full paths: started from a shell that has other tools of the same
rem names in front, the check for a running game would otherwise fail without saying so.
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before threebody0; the series stops >> logs\series-threebody0.txt & goto done)
for %%F in (mod\probe\three-body-facts.js mod\probe\three-body-look.js mod\probe\three-body-keys.js mod\probe\screen-shot.js tools\run-hands-off-session.ps1) do if not exist %%F (echo %time% %%F is missing; the series stops >> logs\series-threebody0.txt & goto done)
rem A file of an earlier try under this tag would be taken for this session's: the command's own copy goes first.
if exist logs\range-setup-result-threebody0.txt del logs\range-setup-result-threebody0.txt
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings. Read only
rem on the settings' side. Without it nothing is started: if the runner is killed, this copy is what there is.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> logs\series-threebody0.txt & goto done)
rem The same files: names, sizes and hashes before the run. Read only. This list is also the time mark of the start.
call :settings logs\threebody0-settings-before.txt
call :shots before
echo %time% starting threebody0 >> logs\series-threebody0.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag threebody0 -IdleSeconds 5 -Stages script:mod/probe/three-body-facts.js:read:2,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-facts.js:members,script:mod/probe/three-body-keys.js:run:40,script:mod/probe/three-body-keys.js:state:20,script:mod/probe/three-body-keys.js:state:22,script:mod/probe/three-body-keys.js:collect,script:mod/probe/three-body-keys.js:rows-1,script:mod/probe/three-body-keys.js:rows-2,script:mod/probe/three-body-keys.js:rows-3,script:mod/probe/three-body-keys.js:rows-4,script:mod/probe/three-body-keys.js:stop,script:mod/probe/three-body-facts.js:read,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/three-body-look.js:start,script:mod/probe/screen-shot.js:series-24-400-puck,puck,idle,script:mod/probe/screen-shot.js:halt,script:mod/probe/three-body-look.js:collect,script:mod/probe/three-body-look.js:hand,script:mod/probe/three-body-look.js:flight,script:mod/probe/three-body-look.js:disc,script:mod/probe/three-body-look.js:materials-1,script:mod/probe/three-body-look.js:materials-2,script:mod/probe/three-body-look.js:materials-3,script:mod/probe/three-body-look.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,script:mod/probe/three-body-facts.js:read,leave,reenter,script:mod/probe/three-body-facts.js:read,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/three-body-look.js:start,gate,idle,script:mod/probe/three-body-look.js:collect,script:mod/probe/three-body-look.js:hand,script:mod/probe/three-body-look.js:flight,script:mod/probe/three-body-look.js:disc,script:mod/probe/three-body-look.js:materials-1,script:mod/probe/three-body-look.js:materials-2,script:mod/probe/three-body-look.js:materials-3,script:mod/probe/three-body-look.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-facts.js:slots,leave > logs\runner-threebody0.out 2> logs\runner-threebody0.err
echo %time% finished threebody0 >> logs\series-threebody0.txt
if not exist logs\hands-off-threebody0.txt (echo %time% threebody0 did not start >> logs\series-threebody0.txt & goto done)
powershell -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\threebody0-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\threebody0-settings-before.txt logs\threebody0-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\threebody0-settings-before.txt and -after.txt >> logs\series-threebody0.txt) else (echo %time% saved settings files are byte for byte as before the run >> logs\series-threebody0.txt)
call :shots after
rem What each of the range's setup steps answered, kept under the tag: ONLY if the shared file was written during
rem this run (it carries no mark of its session; an older one would report an earlier session's steps).
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s='logs\range-setup-result.txt'; $m='logs\threebody0-settings-before.txt'; if((Test-Path -LiteralPath $s) -and (Test-Path -LiteralPath $m) -and ((Get-Item -LiteralPath $s).LastWriteTimeUtc -gt (Get-Item -LiteralPath $m).LastWriteTimeUtc)){ Copy-Item -LiteralPath $s -Destination 'logs\range-setup-result-threebody0.txt' -Force; exit 0 } else { exit 1 }"
if errorlevel 1 (echo %time% logs\range-setup-result.txt was NOT written during this run and is not copied: the setup steps of this session are not established >> logs\series-threebody0.txt) else (echo %time% the setup result written during this run is copied to logs\range-setup-result-threebody0.txt >> logs\series-threebody0.txt)
rem The readings as one table (file-only).
if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (set PYTHONIOENCODING=utf-8& "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" tools\read-three-body-stage0.py threebody0 > logs\threebody0-readings.txt 2>&1)
:done
echo %time% series finished >> logs\series-threebody0.txt
exit /b 0

:settings
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f=@(); foreach($d in 'Spectre\Saved\Config\WindowsClient','Spectre\Saved\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName }" > %1
exit /b 0

:backup
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-threebody0 and
rem compares each copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmm')+'-before-threebody0'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:shots
rem How many files the engine's own pictures folder holds (the runner moves this run's pictures out of it). Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0
