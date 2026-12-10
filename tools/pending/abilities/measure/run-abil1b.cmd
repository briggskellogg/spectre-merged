@echo off
setlocal DisableDelayedExpansion
rem Ability measuring, session abil1b: the thrown objects and Pulsefinder (tools\pending\abilities\measure\terms.md). ONE unattended session.
rem Without an argument it runs on the build the owner's shortcut runs (the newest completed build) and its tag is
rem abil1b. With a build number as the first argument, for example 81, the runner is given -BuildVersion 81 and the
rem tag is abil1b-v81; every file this command writes is named by the tag. No -Force, no -Visible, no -Overwrite.
rem The order of the terms: first without an argument (v68), then with 81 (the staged test build v81).
rem It uses the runner's own 'gate', 'idle' and 'leave' stages and sends through its own 'script:' stage: the picture
rem probe, the sound capture, mod\probe\ability-measure-kit.js with the range's own sponsor request
rem mod\probe\kit-select.js, and mod\probe\ability-measure-run.js (one use per ability, then its record in up to four
rem pages). No patch goes into the runner or the launcher for this session.
rem -MasterVolume 0.3: the sound capture records what the game plays, so the game is AUDIBLE in the room at that volume
rem for the length of the session. The saved volume setting is not touched by that.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch (one build).
rem HOW TO START IT: as a detached process with no time cap, for example from PowerShell
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"LIVE-FOLDER\tools\pending\abilities\measure\run-abil1b.cmd"' -WindowStyle Minimized
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"LIVE-FOLDER\tools\pending\abilities\measure\run-abil1b.cmd" 81' -WindowStyle Minimized
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself (a time
rem cap, a closed window or a killed process skips that; the fresh copy this command makes first is then what there
rem is). Nothing here waits for a key.
cd /d "%~dp0..\..\..\.."
set "SESSION=abil1b"
set "BUILD=%~1"
set "TAG=%SESSION%"
set "BUILDARG="
set "BUILDTEXT=the newest completed build"
if "%BUILD%"=="" goto tagset
echo(%BUILD%| "%SystemRoot%\System32\findstr.exe" /r /x "[1-9][0-9]*" > nul || (echo The first argument must be a build number such as 81, or nothing for the newest completed build. Nothing is started. & exit /b 2)
set "TAG=%SESSION%-v%BUILD%"
set "BUILDARG=-BuildVersion %BUILD%"
set "BUILDTEXT=v%BUILD%"
:tagset
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist logs mkdir logs
set "SERIES=logs\series-%TAG%.txt"
if exist logs\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)
rem Appended to, never overwritten: an earlier attempt's record stays above this attempt's separator line.
echo ==== attempt started %date% %time%, tag %TAG%, build %BUILDTEXT% >> %SERIES%
rem The runner removes logs\feel-TAG-*.json, shot-TAG-*.png and blackbox-TAG-*.bin of an earlier run before it
rem starts (READ tools\run-hands-off-session.ps1 130, 131, 142). For the tag %SESSION% those patterns also take in the
rem files of a run tagged %SESSION%-vN. So the run without an argument is refused while such files exist.
if defined BUILDARG goto noclash
for %%F in (logs\feel-%SESSION%-v*-*.json logs\shot-%SESSION%-v*-*.png logs\blackbox-%SESSION%-v*.bin) do (echo %time% %%F belongs to a run with a build number and the runner started with the tag %TAG% would delete it; nothing is started >> %SERIES% & echo %%F would be deleted by the runner; see %SERIES%. Nothing is started. & goto done)
:noclash
rem Windows' own tasklist, find, findstr and fc by their full paths (other tools of the same names may be in front).
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)
for %%F in (mod\probe\ability-measure-run.js mod\probe\ability-measure-kit.js mod\probe\kit-select.js mod\probe\screen-shot.js mod\probe\sound-capture.js tools\run-hands-off-session.ps1 tools\start-merged.ps1 tools\read-ability-measure.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
if defined BUILDARG if not exist runtime\native\build-v%BUILD%.json (echo %time% runtime\native\build-v%BUILD%.json is missing, so build v%BUILD% is not kept; the series stops >> %SERIES% & goto done)
rem Files of an earlier attempt under this tag are kept under another name, never overwritten and never taken for this run's.
call :keep logs\runner-%TAG%.out
call :keep logs\runner-%TAG%.err
call :keep logs\%TAG%-settings-before.txt
call :keep logs\%TAG%-settings-after.txt
call :keep logs\%TAG%-bridge-offset.txt
call :keep logs\range-bridge-%TAG%.txt
call :keep logs\range-setup-result-%TAG%.txt
call :keep logs\practice-readiness-%TAG%.json
call :keep logs\%TAG%-readings.txt
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings. Read only
rem on the settings' side. Without it nothing is started.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start. Read only.
call :settings logs\%TAG%-settings-before.txt
call :shots before
rem Where the bridge's log ends now (every session appends to it): the part written during this run is copied after it.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}" > logs\%TAG%-bridge-offset.txt
echo %time% starting %TAG% on %BUILDTEXT% >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% %BUILDARG% -IdleSeconds 3 -MasterVolume 0.3 -Stages gate,idle,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/sound-capture.js:start-thrown,script:mod/probe/ability-measure-run.js:abilities,script:mod/probe/ability-measure-kit.js:kit-muu,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-patches:21,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-dazzler:14,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-umbra,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-recon-wing:16,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-glare-burst:16,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-pulsefinder:39,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-pinnacle,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-splinter-grenade:15,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-ryker,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-wave-scan:23,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-run.js:use-arc-sentry:17,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-vector,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-nano-sphere:17,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-morrgen,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-meltdown:18,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-ghostlink,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:use-dead-zone:20,script:mod/probe/ability-measure-run.js:collect-1,script:mod/probe/ability-measure-run.js:collect-2,script:mod/probe/ability-measure-run.js:collect-3,script:mod/probe/ability-measure-run.js:collect-4,script:mod/probe/ability-measure-kit.js:restore,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure-run.js:state,script:mod/probe/sound-capture.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,leave > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
set RUNNER_EXIT=%errorlevel%
echo %time% the runner returned, exit code %RUNNER_EXIT% >> %SERIES%
if not exist logs\hands-off-%TAG%.txt goto notstarted
rem The runner's own lines on how the session went and ended, copied from its transcript (read only there).
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$l=@(Get-Content -LiteralPath 'logs\hands-off-%TAG%.txt' | Where-Object { $_ -match 'gate result|session %TAG% (starting|completed|stopped)|game exit code|no game process|saved settings (unchanged|changed)|could not restore|sound recording' }); if(!$l.Count){ $l=@('the transcript holds no line on how the session ended') }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ($l | ForEach-Object { 'runner: ' + $_ })"
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "if(Select-String -LiteralPath 'logs\hands-off-%TAG%.txt' -SimpleMatch -Pattern 'ENDED BY ITSELF','the game had already ended' -Quiet){ exit 1 } else { exit 0 }"
if errorlevel 1 (echo %time% !!!!! THE GAME ENDED BY ITSELF: run python tools\read-crash-dump.py latest before any cause is named >> %SERIES% & echo !!!!! THE GAME ENDED BY ITSELF: run python tools\read-crash-dump.py latest before any cause is named)
"%PS%" -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\%TAG%-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-settings-before.txt logs\%TAG%-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\%TAG%-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :shots after
rem Shared files the launcher writes without a mark of their session: kept under the tag ONLY if written during this run.
call :newer logs\range-setup-result.txt logs\range-setup-result-%TAG%.txt
if errorlevel 1 (echo %time% logs\range-setup-result.txt was NOT written during this run and is not copied >> %SERIES%) else (echo %time% the setup result written during this run is copied to logs\range-setup-result-%TAG%.txt >> %SERIES%)
call :newer logs\practice-readiness-latest.json logs\practice-readiness-%TAG%.json
if errorlevel 1 (echo %time% logs\practice-readiness-latest.json was NOT written during this run and is not copied >> %SERIES%) else (echo %time% the readiness reply written during this run is copied to logs\practice-readiness-%TAG%.json >> %SERIES%)
rem The bridge's log from the mark taken before the start to its end, as tools\pending\three-body\stage2\run-stage2.cmd does it.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value 'bridge log: not there'; exit 1 }; $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); $b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\range-bridge-%TAG%.txt'),$b); Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('bridge log: {0} bytes written during this run copied to logs\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))"
rem The readings, one line per ability and reading, and the reader's exit code.
set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not exist "%PY%" goto nopython
set PYTHONIOENCODING=utf-8
"%PY%" tools\read-ability-measure.py %TAG% > logs\%TAG%-readings.txt 2>&1
set READER_EXIT=%errorlevel%
echo %time% the reader wrote logs\%TAG%-readings.txt, exit code %READER_EXIT%: 0 means every reading is there and valid, 1 means lines marked !! there >> %SERIES%
goto done
:nopython
echo %time% PYTHON NOT FOUND at %PY%: no readings were written; run tools\read-ability-measure.py %TAG% by hand >> %SERIES%
goto done
:notstarted
echo %time% %TAG% did not start: no transcript. The last lines of the runner's error output follow >> %SERIES%
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$e='logs\runner-%TAG%.err'; $l=@(); if(Test-Path -LiteralPath $e){ $l=@(Get-Content -LiteralPath $e -Tail 12) }; if(!$l.Count){ $l=@('the error output is empty') }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ($l | ForEach-Object { 'runner error: ' + $_ })"
:done
echo %time% series finished >> %SERIES%
endlocal
exit /b 0

:keep
rem Moves a file of an earlier attempt to NAME.earlier-N, the first N not taken. Only files this command writes.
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
rem Copies every file of the two settings folders to runtime\player-settings\DATE-TIME-before-TAG and compares each
rem copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:shots
rem How many files the engine's own pictures folder holds (the runner moves this run's pictures out of it). Read only.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0

:newer
rem Copies %1 to %2 only if %1 was written after the settings list of the start. Exit 0 if copied.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$s='%1'; $m='logs\%TAG%-settings-before.txt'; if((Test-Path -LiteralPath $s) -and (Test-Path -LiteralPath $m) -and ((Get-Item -LiteralPath $s).LastWriteTimeUtc -gt (Get-Item -LiteralPath $m).LastWriteTimeUtc)){ Copy-Item -LiteralPath $s -Destination '%2' -Force; exit 0 } else { exit 1 }"
exit /b %errorlevel%
