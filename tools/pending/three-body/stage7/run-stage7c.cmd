@echo off
rem Three bodies, stage 7: ONE unattended session, tag threebody7c, on the staged test build v81, by stage 2's route
rem (the launcher's in-game setup with the travel word; the launch target stays v68) with stage 3's session-runner.patch
rem (the runner only). The live launcher puts mod\three-body-puck-key.js and mod\three-body-colours.js into the setup's
rem step list itself (checked read-only below; else nothing starts); this session sends no step and copies none.
rem The probe mod\probe\three-body-puck-textures.js takes the puck out, reads its materials, asks the engine to
rem hold the puck's textures at their full size (full-size; every name it uses INFERRED from UE 4.27), writes an
rem early copy under runtime\puck-textures\original-early, has the engine write the textures out as pictures under
rem runtime\puck-textures\original (outside the repository), puts back what full-size set, shows each slot its own
rem exported picture, then the pictures crosswise, and puts the game's materials back, with a picture of the screen
rem after each; then the
rem runner's gate throws the puck while the probe watches the thrown puck and the disc. Terms: terms.md here. Made by
rem make_stage7_cmd.py from ..\stage6\run-stage6-baseline.cmd. The patch is taken out again afterwards; the runner,
rem the launcher and the readiness step are checked by their hashes.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,
rem and this command takes the patch out only when the runner has returned.
setlocal DisableDelayedExpansion
cd /d "%~dp0..\..\..\.."
set TAG=threebody7c
set PATCH=tools\pending\three-body\stage3\session-runner.patch
set SERIES=logs\series-%TAG%.txt
if exist logs\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)
rem Appended to, never overwritten: an earlier try's record stays above this try's separator line.
if not exist logs mkdir logs
echo ===== series started %date% %time% =====>> %SERIES%
rem Windows' own tasklist, find and fc by their full paths (other tools of the same names may be in front).
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)
for %%F in (%PATCH% tools\run-hands-off-session.ps1 tools\start-merged.ps1 mod\candidate\finish-practice-readiness.js tools\three-body-practice.ps1 runtime\native\build-v81.json runtime\native\LocalRangeBridge-v81-candidate.dll mod\three-body-puck-key.js mod\three-body-colours.js mod\probe\three-body-facts.js mod\probe\three-body-key-walk.js mod\probe\three-body-colour-read.js mod\probe\three-body-puck-textures.js mod\probe\screen-shot.js mod\probe\through-gate.js tools\read-three-body-stage1.py tools\read-three-body-stage2.py tools\read-three-body-stage4.py tools\read-three-body-stage5.py tools\read-three-body-stage6.py tools\read-three-body-stage7.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
rem No copy of either step may be under mod\candidate: the setup installs the steps; nothing is overwritten, nothing is started.
for %%F in (mod\candidate\three-body-puck-key.js mod\candidate\three-body-colours.js) do if exist %%F (echo %time% !!!!! %%F IS THERE: this session sends no step and must not find a copy of one. Nothing is changed and nothing is started >> %SERIES% & echo !!!!! %%F is there; see %SERIES% & goto done)
rem The live launcher must put both steps into the setup's step list itself (this session sends no step). Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/three-body-puck-key.js'," tools\start-merged.ps1 > nul && "%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/three-body-colours.js'," tools\start-merged.ps1 > nul && (echo %time% the live launcher puts mod/three-body-puck-key.js and mod/three-body-colours.js into the setup's step list >> %SERIES%) || (echo %time% !!!!! the live launcher does not put both three-body steps into the setup's step list ^(tools\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the live launcher does not put both three-body steps; see %SERIES% & goto done)
rem git, for the patch only: from PATH, else the usual install.
set "GIT=git"
where git > nul 2> nul || set "GIT=%ProgramFiles%\Git\cmd\git.exe"
"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)
rem The patch must not be in already, and must fit the runner and the launcher as they are now. Both checks change nothing.
rem core.autocrlf=false on every apply: this machine's git sets it true for the whole system, and then git apply
rem writes the files back with CRLF line ends, so that they are no longer byte for byte the files they were (seen offline).
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner and the launcher, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)
"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\run-hands-off-session.ps1, tools\start-merged.ps1 and mod\candidate\finish-practice-readiness.js as they are now; nothing is started >> %SERIES% & goto done)
rem Copies of an earlier try under this tag would be taken for this session's: they go first.
for %%F in (logs\range-setup-result-%TAG%.txt logs\practice-readiness-%TAG%.json logs\range-bridge-%TAG%.txt) do if exist %%F del %%F
rem The runner's output of an earlier try is kept under another name, not overwritten.
call :keep
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.
call :settings logs\%TAG%-settings-before.txt
rem What mod\candidate holds before the run (names, sizes, SHA-256): compared with the same list after the run.
call :candidates logs\%TAG%-candidate-before.txt
rem The puck's pictures folders (runtime\puck-textures, outside the repository), made if not there; the owner's recoloured
rem pictures go into alpha, beta and omega later. What the folders hold before the run: names, sizes, times, never contents.
for %%D in (original original-early alpha beta omega) do if not exist runtime\puck-textures\%%D mkdir runtime\puck-textures\%%D
call :puckfiles logs\%TAG%-puck-textures-before.txt
call :shots before
rem The three files' hashes before the patch, and where the bridge's log ends now (it is appended to by every session).
call :hash logs\%TAG%-runner-before.txt
if errorlevel 1 (echo %time% the hashes of the runner, the launcher and the readiness step could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}" > logs\%TAG%-bridge-offset.txt
"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)
echo %time% session patch applied to tools\run-hands-off-session.ps1 >> %SERIES%
echo %time% starting %TAG% >> %SERIES%
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% -ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages threebody,script:mod/probe/three-body-facts.js:read:2,script:mod/probe/three-body-key-walk.js:state,script:mod/probe/three-body-colour-read.js:state,script:mod/probe/three-body-puck-textures.js:routines,script:mod/probe/three-body-puck-textures.js:take-out:3,script:mod/probe/three-body-puck-textures.js:read,script:mod/probe/three-body-puck-textures.js:page-2,script:mod/probe/screen-shot.js:shot-puck-original:1,script:mod/probe/three-body-puck-textures.js:full-size:8,script:mod/probe/three-body-puck-textures.js:export-early:6,script:mod/probe/three-body-puck-textures.js:export:2,script:mod/probe/three-body-puck-textures.js:full-size-off:2,script:mod/probe/three-body-puck-textures.js:apply-same:2,script:mod/probe/screen-shot.js:shot-puck-same:1,script:mod/probe/three-body-puck-textures.js:apply-swap:2,script:mod/probe/screen-shot.js:shot-puck-swapped:1,script:mod/probe/three-body-puck-textures.js:state,script:mod/probe/three-body-puck-textures.js:restore:2,script:mod/probe/screen-shot.js:shot-puck-restored:1,script:mod/probe/three-body-puck-textures.js:state,script:mod/probe/screen-shot.js:state,script:mod/probe/three-body-puck-textures.js:put-away:2,script:mod/probe/three-body-puck-textures.js:watch,gate,idle,script:mod/probe/three-body-puck-textures.js:watched,script:mod/probe/three-body-puck-textures.js:page-2,script:mod/probe/three-body-puck-textures.js:state,script:mod/probe/three-body-puck-textures.js:dispose,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-key-walk.js:state,script:mod/probe/three-body-colour-read.js:state,threebody,leave,reenter,script:mod/probe/three-body-facts.js:read,script:mod/probe/three-body-key-walk.js:state,script:mod/probe/three-body-colour-read.js:state,script:mod/probe/three-body-puck-textures.js:read,script:mod/probe/three-body-puck-textures.js:page-2,script:mod/probe/three-body-puck-textures.js:dispose,threebody,leave > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%

:restore
rem The patch comes out on every path after it may have gone in. The runner, the launcher and the readiness step count as restored only
rem when their three hashes (64 hex characters each, checked) equal the ones taken before the patch.
call :hash logs\%TAG%-runner-now.txt
if errorlevel 1 goto nohashnow
"%SystemRoot%\System32\fc.exe" logs\%TAG%-runner-before.txt logs\%TAG%-runner-now.txt > nul && (echo %time% runner and launcher: tools\run-hands-off-session.ps1, tools\start-merged.ps1 and mod\candidate\finish-practice-readiness.js are byte for byte as before the session, the patch is not in >> %SERIES% & goto restored)
goto takeout
:nohashnow
echo %time% the three files' hashes could not be taken after the session; git is asked whether the patch is in >> %SERIES%
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && goto takeout
echo %time% !!!!! the three files' hashes could not be taken and git does not find the patch in them: the runner, the launcher and the readiness step are NOT proven unchanged >> %SERIES%
echo !!!!! THE RUNNER, THE LAUNCHER AND THE READINESS STEP ARE NOT PROVEN UNCHANGED; see %SERIES%
goto restored
:takeout
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R --check refused. The runner, the launcher and the readiness step are NOT as before; restore them by hand before any other session >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
"%GIT%" -c core.autocrlf=false apply -R %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R failed. The runner, the launcher and the readiness step are NOT as before >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
call :hash logs\%TAG%-runner-now.txt
if errorlevel 1 (echo %time% !!!!! the patch was reversed but the three files' hashes could not be taken: the runner, the launcher and the readiness step are NOT proven unchanged >> %SERIES% & echo !!!!! THE RUNNER, THE LAUNCHER AND THE READINESS STEP ARE NOT PROVEN UNCHANGED; see %SERIES% & goto restored)
"%SystemRoot%\System32\fc.exe" logs\%TAG%-runner-before.txt logs\%TAG%-runner-now.txt > nul && (echo %time% session patch taken out; tools\run-hands-off-session.ps1, tools\start-merged.ps1 and mod\candidate\finish-practice-readiness.js are byte for byte as before the session >> %SERIES%) || (echo %time% !!!!! the session patch was reversed but the runner, the launcher or the readiness step DIFFERS from before the session: compare logs\%TAG%-runner-before.txt and -now.txt >> %SERIES% & echo !!!!! THE RUNNER OR THE LAUNCHER DIFFERS FROM BEFORE THE SESSION; see %SERIES%)
:restored
if not exist logs\hands-off-%TAG%.txt (echo %time% %TAG% did not start >> %SERIES% & goto done)
powershell -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\%TAG%-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-settings-before.txt logs\%TAG%-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\%TAG%-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :shots after
rem Nothing under mod\candidate made, changed or removed by the session.
call :candidates logs\%TAG%-candidate-after.txt
call :puckfiles logs\%TAG%-puck-textures-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-candidate-before.txt logs\%TAG%-candidate-after.txt > nul && (echo %time% mod\candidate holds the same files as before the session ^(names, sizes and SHA-256^): no file made, changed or removed by the session >> %SERIES%) || (echo %time% !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)
rem Shared files the game route writes without a mark of their session: kept under the tag ONLY if written during this run.
call :newer logs\practice-readiness-latest.json logs\practice-readiness-%TAG%.json
if errorlevel 1 (echo %time% logs\practice-readiness-latest.json was NOT written during this run, so the launcher's readiness step did not finish in it >> %SERIES%) else (echo %time% the readiness reply written during this run is copied to logs\practice-readiness-%TAG%.json >> %SERIES%)
call :newer logs\range-setup-result.txt logs\range-setup-result-%TAG%.txt
if errorlevel 1 (echo %time% !!!!! logs\range-setup-result.txt was NOT written during this run: the in-game setup did not run >> %SERIES%) else (echo %time% the in-game setup's result file written during this run is copied to logs\range-setup-result-%TAG%.txt >> %SERIES%)
rem The bridge's log from the mark taken before the start to its end.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value 'bridge log: not there'; exit 1 }; $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); $b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\range-bridge-%TAG%.txt'),$b); Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('bridge log: {0} bytes written during this run copied to logs\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))"
rem The readings as one table (file-only).
if not exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (echo %time% the reader was not run: Python was not found at %%LOCALAPPDATA%%\Programs\Python\Python312\python.exe >> %SERIES% & goto done)
set PYTHONIOENCODING=utf-8
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" tools\read-three-body-stage7.py %TAG% > logs\%TAG%-readings.txt 2>&1
echo %time% reader exit %errorlevel% (readings in logs\%TAG%-readings.txt; 0 only for the answer Y with no line marked) >> %SERIES%
:done
echo %time% series finished >> %SERIES%
endlocal
exit /b 0

:keep
rem Renames logs\runner-<tag>.out and .err of an earlier try to runner-<tag>-earlier-<n>.out/.err (n = first free number).
if not exist logs\runner-%TAG%.out if not exist logs\runner-%TAG%.err exit /b 0
set N=0
:keepnext
set /a N+=1
if exist logs\runner-%TAG%-earlier-%N%.out goto keepnext
if exist logs\runner-%TAG%-earlier-%N%.err goto keepnext
if exist logs\runner-%TAG%.out ren logs\runner-%TAG%.out runner-%TAG%-earlier-%N%.out
if exist logs\runner-%TAG%.err ren logs\runner-%TAG%.err runner-%TAG%-earlier-%N%.err
echo %time% an earlier try's runner output was kept as logs\runner-%TAG%-earlier-%N%.out/.err>> %SERIES%
exit /b 0

:settings
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f=@(); foreach($d in 'Spectre\Saved\Config\WindowsClient','Spectre\Saved\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName }" > %1
exit /b 0

:backup
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-threebody7c and
rem compares each copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:candidates
rem Every file under mod\candidate: SHA-256, size and path below mod\candidate, sorted, into %1. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath 'mod\candidate').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }" > %1
exit /b 0

:puckfiles
rem Names, sizes and last-write times of the files under runtime\puck-textures into %1; never a picture's contents. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath 'runtime\puck-textures').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0,10}  {1}  {2}' -f $_.Length, $_.LastWriteTimeUtc.ToString('o'), $_.FullName.Substring($b.Length) }" > %1
exit /b 0

:shots
rem How many files the engine's own pictures folder holds (the runner moves this run's pictures out of it). Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0

:hash
rem The SHA-256 of the runner, the launcher and the readiness step into %1, one line each. Exit 0 only if the file then holds three
rem lines of 64 hex characters each followed by the file's name; otherwise there is no proof.
if exist %1 del %1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$o=@(); foreach($f in 'tools\run-hands-off-session.ps1','tools\start-merged.ps1','mod\candidate\finish-practice-readiness.js'){ $h=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash; if($h -cnotmatch '^[0-9A-F]{64}$'){ exit 1 }; $o+=($h+'  '+$f) }; [IO.File]::WriteAllText((Join-Path (Get-Location) '%1'), (($o -join [Environment]::NewLine) + [Environment]::NewLine), [Text.Encoding]::ASCII); $r=@(Get-Content -LiteralPath '%1'); if($r.Count -ne 3){ exit 1 }; foreach($l in $r){ if($l -cnotmatch '^[0-9A-F]{64}  [a-z]+.'){ exit 1 } }; exit 0"
exit /b %errorlevel%

:newer
rem Copies %1 to %2 only if %1 was written after the settings list of the start. Exit 0 if copied.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s='%1'; $m='logs\%TAG%-settings-before.txt'; if((Test-Path -LiteralPath $s) -and (Test-Path -LiteralPath $m) -and ((Get-Item -LiteralPath $s).LastWriteTimeUtc -gt (Get-Item -LiteralPath $m).LastWriteTimeUtc)){ Copy-Item -LiteralPath $s -Destination '%2' -Force; exit 0 } else { exit 1 }"
exit /b %errorlevel%
