@echo off
setlocal
rem Three bodies, stage 0: the reading run. ONE unattended session, tag threebody0, on the build the owner's
rem shortcut runs (the newest completed build; no -BuildVersion, no -Force, no -Visible). It sends three reading
rem probes (mod\probe\three-body-*.js) and the picture probe through the runner's own 'script:' stage, and uses the
rem runner's own 'puck', 'gate', 'idle', 'leave' and 'reenter' stages. What it does and does not change: terms.md here.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem HOW TO START IT: as a detached process with no time cap, for example from PowerShell
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"<live folder>\tools\pending\three-body\stage0\run-stage0.cmd"' -WindowStyle Minimized
rem The runner puts the saved settings back only when it ends by itself: a time cap, a closed window or a killed
rem process skips that (the fresh copy this command makes first is then what there is). Nothing here waits for a key.
cd /d "%~dp0..\..\..\.."
rem Windows' own PowerShell, tasklist, find and fc by their full paths: started from a shell that has other tools of
rem the same names in front, a check would otherwise fail without saying so.
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "SERIES=logs\series-threebody0.txt"
if exist logs\hands-off-threebody0.txt (echo A run tagged threebody0 exists already: logs\hands-off-threebody0.txt. Nothing is started. & exit /b 1)
rem An earlier attempt that never reached a transcript keeps its records: the series log is appended to (each attempt
rem begins with a '====' line; the reader reads the last one), and this command's other files are moved to a free name.
echo ==== attempt started %date% %time% >> %SERIES%
call :keep logs\runner-threebody0.out
call :keep logs\runner-threebody0.err
call :keep logs\threebody0-settings-before.txt
call :keep logs\threebody0-settings-after.txt
call :keep logs\range-setup-result-threebody0.txt
call :keep logs\threebody0-readings.txt
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before threebody0; the series stops >> %SERIES% & goto done)
for %%F in (mod\probe\three-body-facts.js mod\probe\three-body-look.js mod\probe\three-body-keys.js mod\probe\screen-shot.js tools\run-hands-off-session.ps1) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings. Read only
rem on the settings' side. Without it nothing is started: if the runner is killed, this copy is what there is.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. Read only. This list is also the time mark of the start.
call :settings logs\threebody0-settings-before.txt
call :shots before
echo %time% starting threebody0 >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag threebody0 -IdleSeconds 5 -Stages script:mod/probe/three-body-facts.js:read:2,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-facts.js:members,script:mod/probe/three-body-keys.js:run:40,script:mod/probe/three-body-keys.js:state:20,script:mod/probe/three-body-keys.js:state:22,script:mod/probe/three-body-keys.js:collect,script:mod/probe/three-body-keys.js:rows-1,script:mod/probe/three-body-keys.js:rows-2,script:mod/probe/three-body-keys.js:rows-3,script:mod/probe/three-body-keys.js:rows-4,script:mod/probe/three-body-keys.js:stop,script:mod/probe/three-body-facts.js:read,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/three-body-look.js:start,script:mod/probe/screen-shot.js:series-24-400-puck,puck,idle,script:mod/probe/screen-shot.js:halt,script:mod/probe/three-body-look.js:collect,script:mod/probe/three-body-look.js:hand,script:mod/probe/three-body-look.js:flight,script:mod/probe/three-body-look.js:disc,script:mod/probe/three-body-look.js:materials-1,script:mod/probe/three-body-look.js:materials-2,script:mod/probe/three-body-look.js:materials-3,script:mod/probe/three-body-look.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,script:mod/probe/three-body-facts.js:read,leave,reenter,script:mod/probe/three-body-facts.js:read,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/three-body-look.js:start,gate,idle,script:mod/probe/three-body-look.js:collect,script:mod/probe/three-body-look.js:hand,script:mod/probe/three-body-look.js:flight,script:mod/probe/three-body-look.js:disc,script:mod/probe/three-body-look.js:materials-1,script:mod/probe/three-body-look.js:materials-2,script:mod/probe/three-body-look.js:materials-3,script:mod/probe/three-body-look.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-facts.js:slots,leave > logs\runner-threebody0.out 2> logs\runner-threebody0.err
set RUNNER_EXIT=%errorlevel%
echo %time% the runner returned, exit code %RUNNER_EXIT% >> %SERIES%
if not exist logs\hands-off-threebody0.txt goto notstarted
rem The runner's own lines on how the session went and ended, copied from its transcript (read only there).
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$l=@(Get-Content -LiteralPath 'logs\hands-off-threebody0.txt' | Where-Object { $_ -match 'reenter: |session threebody0 (completed|stopped)|game exit code|no game process|saved settings (unchanged|changed)|could not restore' }); if(!$l.Count){ $l=@('the transcript holds no line on how the session ended') }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ($l | ForEach-Object { 'runner: ' + $_ })"
"%PS%" -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\threebody0-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\threebody0-settings-before.txt logs\threebody0-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\threebody0-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :shots after
rem What each of the range's setup steps answered, kept under the tag: ONLY if the shared file was written during
rem this run (it carries no mark of its session; an older one would report an earlier session's steps).
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$s='logs\range-setup-result.txt'; $m='logs\threebody0-settings-before.txt'; if((Test-Path -LiteralPath $s) -and (Test-Path -LiteralPath $m) -and ((Get-Item -LiteralPath $s).LastWriteTimeUtc -gt (Get-Item -LiteralPath $m).LastWriteTimeUtc)){ Copy-Item -LiteralPath $s -Destination 'logs\range-setup-result-threebody0.txt' -Force; exit 0 } else { exit 1 }"
if errorlevel 1 (echo %time% logs\range-setup-result.txt was NOT written during this run and is not copied: the setup steps of this session are not established >> %SERIES%) else (echo %time% the setup result written during this run is copied to logs\range-setup-result-threebody0.txt >> %SERIES%)
rem The readings as one table (file-only), and the reader's exit code.
set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY%" goto nopython
set PYTHONIOENCODING=utf-8
"%PY%" tools\read-three-body-stage0.py threebody0 > logs\threebody0-readings.txt 2>&1
set READER_EXIT=%errorlevel%
echo %time% the reader wrote logs\threebody0-readings.txt, exit code %READER_EXIT%: 0 means every reading of the terms is there, 1 means lines marked !! there >> %SERIES%
goto done
:nopython
echo %time% PYTHON NOT FOUND at %PY%: no readings were written; run tools\read-three-body-stage0.py threebody0 by hand >> %SERIES%
goto done
:notstarted
echo %time% threebody0 did not start: no transcript. The last lines of the runner's error output follow >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$e='logs\runner-threebody0.err'; $l=@(); if(Test-Path -LiteralPath $e){ $l=@(Get-Content -LiteralPath $e -Tail 12) }; if(!$l.Count){ $l=@('the error output is empty') }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ($l | ForEach-Object { 'runner error: ' + $_ })"
:done
echo %time% series finished >> %SERIES%
endlocal
exit /b 0

:keep
rem Moves a file of an earlier attempt to <name>.earlier-<n>, the first n not taken. Only files this command writes.
if not exist "%~1" exit /b 0
set /a KEEP_N=0
:keepnext
set /a KEEP_N+=1
if exist "%~1.earlier-%KEEP_N%" goto keepnext
move /y "%~1" "%~1.earlier-%KEEP_N%" > nul
echo %time% kept from an earlier attempt: %~1 is now %~1.earlier-%KEEP_N% >> %SERIES%
exit /b 0

:settings
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$f=@(); foreach($d in 'Spectre\Saved\Config\WindowsClient','Spectre\Saved\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName }" > %1
exit /b 0

:backup
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-threebody0 and
rem compares each copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmm')+'-before-threebody0'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:shots
rem How many files the engine's own pictures folder holds (the runner moves this run's pictures out of it). Read only.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath 'logs\series-threebody0.txt' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0
