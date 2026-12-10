@echo off
setlocal
rem Ability measuring, session abil1b: the thrown objects (tools\pending\abilities\measure\terms.md). ONE unattended session on the
rem build the owner's shortcut runs (the newest completed build; no -BuildVersion, no -Force, no -Visible). It uses the
rem runner's own 'gate', 'idle' and 'leave' stages and sends through its own 'script:' stage: the picture probe, the
rem sound capture, mod\probe\ability-measure-kit.js with the range's own sponsor request mod\probe\kit-select.js, and
rem mod\probe\ability-measure-run.js (one use per ability, then its record in up to four pages).
rem -MasterVolume 0.3: the sound capture records what the game plays, so the game is AUDIBLE in the room at that volume
rem for the length of the session. The saved volume setting is not touched by that.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem HOW TO START IT: as a detached process with no time cap, for example from PowerShell
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"<live folder>\tools\pending\abilities\measure\run-abil1b.cmd"' -WindowStyle Minimized
rem The runner puts the saved settings back only when it ends by itself: a time cap, a closed window or a killed
rem process skips that (the fresh copy this command makes first is then what there is). Nothing here waits for a key.
cd /d "%~dp0..\..\..\.."
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "SERIES=logs\series-abil1b.txt"
if exist logs\hands-off-abil1b.txt (echo A run tagged abil1b exists already: logs\hands-off-abil1b.txt. Nothing is started. & exit /b 1)
echo ==== attempt started %date% %time% >> %SERIES%
call :keep logs\runner-abil1b.out
call :keep logs\runner-abil1b.err
call :keep logs\abil1b-settings-before.txt
call :keep logs\abil1b-settings-after.txt
call :keep logs\range-setup-result-abil1b.txt
call :keep logs\abil1b-readings.txt
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before abil1b; the series stops >> %SERIES% & goto done)
for %%F in (mod\probe\ability-measure-run.js mod\probe\ability-measure-kit.js mod\probe\kit-select.js mod\probe\screen-shot.js mod\probe\sound-capture.js tools\run-hands-off-session.ps1 tools\read-ability-measure.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings. Read only
rem on the settings' side. Without it nothing is started.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. Read only.
call :settings logs\abil1b-settings-before.txt
call :shots before
echo %time% starting abil1b >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag abil1b -IdleSeconds 3 -MasterVolume 0.3 -Stages gate,idle,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/sound-capture.js:start-thrown,script:mod/probe/ability-measure-run.js:abilities,script:mod/probe/ability-measure-kit.js:kit-vector,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-nano-sphere:17,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-muu,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-patches:21,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-dazzler:14,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-umbra,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-recon-wing:16,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-glare-burst:16,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-pinnacle,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-splinter-grenade:15,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-morrgen,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-meltdown:18,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-ghostlink,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-dead-zone:20,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-ryker,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-wave-scan:23,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-arc-sentry:17,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:restore,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:state,script:mod/probe/sound-capture.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,leave > logs\runner-abil1b.out 2> logs\runner-abil1b.err
set RUNNER_EXIT=%errorlevel%
echo %time% the runner returned, exit code %RUNNER_EXIT% >> %SERIES%
if not exist logs\hands-off-abil1b.txt goto notstarted
rem The runner's own lines on how the session went and ended, copied from its transcript (read only there).
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$l=@(Get-Content -LiteralPath 'logs\hands-off-abil1b.txt' | Where-Object { $_ -match 'gate result|session abil1b (completed|stopped)|game exit code|no game process|saved settings (unchanged|changed)|could not restore|sound recording' }); if(!$l.Count){ $l=@('the transcript holds no line on how the session ended') }; Add-Content -LiteralPath 'logs\series-abil1b.txt' -Encoding ascii -Value ($l | ForEach-Object { 'runner: ' + $_ })"
"%PS%" -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\abil1b-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\abil1b-settings-before.txt logs\abil1b-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\abil1b-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :shots after
rem What each of the range's setup steps answered, kept under the tag: ONLY if the shared file was written during this run.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$s='logs\range-setup-result.txt'; $m='logs\abil1b-settings-before.txt'; if((Test-Path -LiteralPath $s) -and (Test-Path -LiteralPath $m) -and ((Get-Item -LiteralPath $s).LastWriteTimeUtc -gt (Get-Item -LiteralPath $m).LastWriteTimeUtc)){ Copy-Item -LiteralPath $s -Destination 'logs\range-setup-result-abil1b.txt' -Force; exit 0 } else { exit 1 }"
if errorlevel 1 (echo %time% logs\range-setup-result.txt was NOT written during this run and is not copied >> %SERIES%) else (echo %time% the setup result written during this run is copied to logs\range-setup-result-abil1b.txt >> %SERIES%)
rem The readings, one line per ability and reading, and the reader's exit code.
set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY%" goto nopython
set PYTHONIOENCODING=utf-8
"%PY%" tools\read-ability-measure.py abil1b > logs\abil1b-readings.txt 2>&1
set READER_EXIT=%errorlevel%
echo %time% the reader wrote logs\abil1b-readings.txt, exit code %READER_EXIT%: 0 means every reading is there and valid, 1 means lines marked !! there >> %SERIES%
goto done
:nopython
echo %time% PYTHON NOT FOUND at %PY%: no readings were written; run tools\read-ability-measure.py abil1b by hand >> %SERIES%
goto done
:notstarted
echo %time% abil1b did not start: no transcript. The last lines of the runner's error output follow >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$e='logs\runner-abil1b.err'; $l=@(); if(Test-Path -LiteralPath $e){ $l=@(Get-Content -LiteralPath $e -Tail 12) }; if(!$l.Count){ $l=@('the error output is empty') }; Add-Content -LiteralPath 'logs\series-abil1b.txt' -Encoding ascii -Value ($l | ForEach-Object { 'runner error: ' + $_ })"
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
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-abil1b and compares each
rem copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmm')+'-before-abil1b'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath 'logs\series-abil1b.txt' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:shots
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath 'logs\series-abil1b.txt' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0
