@echo off
setlocal DisableDelayedExpansion
rem Class session abil3: Pinnacle and Morrgen measured to the end, Monark's two open points (tools\pending\abilities\abil3\terms.md). ONE unattended session.
rem Without an argument it runs on the build the owner's shortcut runs (the newest completed build) and its tag is
rem abil3. With a build number as the first argument, for example 81, the runner is given -BuildVersion 81 and the
rem tag is abil3-v81; every file this command writes is named by the tag. No -Force, no -Visible, no -Overwrite.
rem Run it without an argument: v68, the owner's usual build, as abil2a and abil2b ran (terms.md, its head).
rem It uses the runner's own 'gate', 'idle' and 'leave' stages and sends through its own 'script:' stage: the picture
rem probe, the sound capture, mod\probe\abil3-forms.js (each read the trials need, alone, first), mod\probe\ability-measure-kit.js
rem with the range's own sponsor request mod\probe\kit-select.js, and mod\probe\ability-measure3-run.js (one use per trial, then its
rem record in up to four pages). No patch goes into the runner or the launcher for this session.
rem -MasterVolume 0.3: the sound capture records what the game plays, so the game is AUDIBLE in the room at that volume
rem for the length of the session. The saved volume setting is not touched by that.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch (one build).
rem HOW TO START IT: as a detached process with no time cap, for example from PowerShell
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"LIVE-FOLDER\tools\pending\abilities\abil3\run-abil3.cmd"' -WindowStyle Minimized
rem   Start-Process -FilePath cmd.exe -ArgumentList '/c','"LIVE-FOLDER\tools\pending\abilities\abil3\run-abil3.cmd" 81' -WindowStyle Minimized
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself (a time
rem cap, a closed window or a killed process skips that; the fresh copy this command makes first is then what there
rem is). Nothing here waits for a key.
cd /d "%~dp0..\..\..\.."
set "SESSION=abil3"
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
for %%F in (mod\probe\ability-measure3-run.js mod\probe\abil3-forms.js mod\probe\ability-measure-kit.js mod\probe\kit-select.js mod\probe\screen-shot.js mod\probe\sound-capture.js tools\run-hands-off-session.ps1 tools\start-merged.ps1 tools\range-setup-manifest.ps1 mod\restore-local-sponsors.js mod\restore-local-grenades.js mod\restore-local-explosion-actors.js mod\restore-local-hidden-grasp.js mod\restore-local-siphon-wave.js mod\restore-local-dummy-lifecycle.js tools\read-abil3.py tools\read-ability-measure2.py tools\read-sound-capture.py tools\pending\abilities\abil3\make_abil3_cmd.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
if defined BUILDARG if not exist runtime\native\build-v%BUILD%.json (echo %time% runtime\native\build-v%BUILD%.json is missing, so build v%BUILD% is not kept; the series stops >> %SERIES% & goto done)
rem The files this session depends on, by SHA-256 as when this command was made (make_abil3_cmd.py). Read only.
call :hashes before
if errorlevel 1 (echo %time% a file this session depends on is not the one the terms were written for; the series stops >> %SERIES% & goto done)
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
"%PS%" -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% %BUILDARG% -IdleSeconds 3 -MasterVolume 0.3 -Stages gate,idle,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/sound-capture.js:start-classes,script:mod/probe/ability-measure3-run.js:abilities,script:mod/probe/abil3-forms.js:try,script:mod/probe/ability-measure-kit.js:kit-pinnacle,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure3-run.js:fresh-dummy-splinter-grenade:11,script:mod/probe/ability-measure3-run.js:use-splinter-grenade:19,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-flash-front:19,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-flash-back:19,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-adrena-full:26,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-adrena-early:17,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-morrgen,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure3-run.js:fresh-dummy-meltdown:11,script:mod/probe/ability-measure3-run.js:use-meltdown:32,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-hidden-grasp:27,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-monark,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure3-run.js:use-siphon-wave:17,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure3-run.js:use-forcefield:32,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure-kit.js:kit-morrgen,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure3-run.js:use-smoke-underhand:28,script:mod/probe/ability-measure3-run.js:collect-1,script:mod/probe/ability-measure3-run.js:collect-2,script:mod/probe/ability-measure3-run.js:collect-3,script:mod/probe/ability-measure3-run.js:collect-4,script:mod/probe/ability-measure-kit.js:restore,script:mod/probe/kit-select.js::3,script:mod/probe/ability-measure-kit.js:report,script:mod/probe/ability-measure3-run.js:state,script:mod/probe/sound-capture.js:stop,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,leave > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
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
call :hashes after
if errorlevel 1 (echo %time% A FILE THIS SESSION DEPENDS ON CHANGED DURING THE RUN: see the line above >> %SERIES%)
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
"%PY%" tools\read-abil3.py %TAG% > logs\%TAG%-readings.txt 2>&1
set READER_EXIT=%errorlevel%
echo %time% the reader wrote logs\%TAG%-readings.txt, exit code %READER_EXIT%: 0 means complete by the terms (every stage ran and every trial was read), 1 means lines marked !! there >> %SERIES%
goto done
:nopython
echo %time% PYTHON NOT FOUND at %PY%: no readings were written; run tools\read-abil3.py %TAG% by hand >> %SERIES%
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

:hashes
rem %1 is before or after. Exit 0 only if every file is there with the hash written here.
"%PS%" -NoProfile -ExecutionPolicy Bypass -Command "$bad=@(); foreach($p in @('mod\probe\ability-measure3-run.js=323FFB7130CA37390B3DB21F051B3D846341DA49B90E0C2701BD9D6B8459D56C','mod\probe\abil3-forms.js=2E7F198C3C19D5D3C12E851AAA015DF8453CC59A07A1B46F9F48B10C1C444479','mod\probe\ability-measure-kit.js=73CD5D4B3A1C27B0FD33CB3E285F0918FD10DD87630553E6A7E7EAD2619C0380','mod\probe\kit-select.js=5C948F72BC6163D559BAE4807F6381EB884DC41B720B16F427874C7C649391C5','mod\probe\screen-shot.js=A0BC0C92A1E2EB8A8195B36F5947C4A3736BD4BAD66B78553168BC793347BD63','mod\probe\sound-capture.js=BD22AEB1F43756E94FB261DE65AE402465D7EA95464B55AA84FB906958DB2893','tools\run-hands-off-session.ps1=A1A74A3230BDF3D14932FE3AC346AEB777AEE70B07C34CF0FAB6813E2A1FCEF8','tools\start-merged.ps1=B4309B5B70C92E399A3B16B333FDE947E831E2F9B5687E4E75FFF956E980025A','tools\range-setup-manifest.ps1=1D91B5E348BD8735D4B6E839ACD6D0BAD3D8C8B06F0D2130CB2A04E0B160BF64','mod\restore-local-sponsors.js=84566D942783E4AD61B9A902494D7C5A8730201A18863E023046867C19CC477A','mod\restore-local-grenades.js=7C04B6BF05336EBBC2D42D1D920B170991BAC19463C1F10AF841FD961303C2A1','mod\restore-local-explosion-actors.js=43ECCB2CD6F5BACCC2B7AFEC66C905CC8691FFC90D124BC7E1B9C2D60030D674','mod\restore-local-hidden-grasp.js=159B093B895926C517E88474E1FC59A1DC4FAD51CE27EB8DF4D6E9C34D23FD32','mod\restore-local-siphon-wave.js=D9DBD56FEC56E6891747FF0710FA428982767C01E6AA5D211AB20D36AAE62B7B','mod\restore-local-dummy-lifecycle.js=A626A6DB8E05024CDE26AC4FE6A971937C2C74B05F5F7876A62CDB180BCD4F9B','tools\read-abil3.py=6CFBF17CFBB1DA213A7D2E75FBD358B46B763957C3D3EEA8BECD86FD9BB097C9','tools\read-ability-measure2.py=F54E6F862D7C49109F133F82DC0DC6D1BE5BE73744C6ECFC34C278D86FC54F42','tools\read-sound-capture.py=2C63069EAA79343572BA9CACF6CB4A782AC25301164BEF81F76A76E9CF49E1CA','tools\pending\abilities\abil3\make_abil3_cmd.py=41FF45A93CDD55A62762872AEDE62803754EFD9EB8F56260038259A09DE0CF24')){ $f,$h=$p.Split('='); if(!(Test-Path -LiteralPath $f) -or (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $h){ $bad+=$f } }; if($bad.Count){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('%1: not as when the command was made: '+($bad -join ', ')); exit 1 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value '%1: the 19 files this session depends on are as when the command was made'; exit 0"
exit /b %errorlevel%
