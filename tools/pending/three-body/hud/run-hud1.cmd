@echo off
rem Three bodies, stage 16: two spectres on the HUD, tag hud1, on the staged test build v81, by store4's route
rem (the launcher's in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step and
rem the key step version 3 installed by the three-body start's own setup. Made for: this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key step with its check text, and not version 1 of the key step, and does not name the HUD step (session patch: the runner only).
rem The session patch is stage 3's session-runner.patch alone (as store4's), applied for this session only and taken out
rem afterwards (the runner, the launcher and the readiness step checked by their hashes).
rem The step mod\candidate\three-body-hud-spectres.js (version 1, git blob 5d7a9efe7f07, NOT in the launcher) is sent as
rem script stages after the facts and the new forms of mod\probe\three-body-hud-facts-2.js, each alone, and its gate.
rem The driver mod\probe\three-body-hud-drive.js presses, by the engine's test input only: the swap key three times, the
rem puck key twice, the cancel once. No Fire, no menu, no key binding, setting or saved file touched. The session ends
rem without leaving the range: the runner closes the client. Terms: terms.md here. Made by make_hud1_cmd.py from
rem tools\pending\three-body\store\run-store4.cmd.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,
rem and this command takes the patch out only when the runner has returned.
setlocal DisableDelayedExpansion
cd /d "%~dp0..\..\..\.."
set TAG=hud1
set PATCH=tools\pending\three-body\hud\session.patch
set SERIES=logs\series-%TAG%.txt
if exist logs\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)
rem Appended to, never overwritten: an earlier try's record stays above this try's separator line.
if not exist logs mkdir logs
echo ===== series started %date% %time% =====>> %SERIES%
echo %time% this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key step with its check text, and not version 1 of the key step, and does not name the HUD step (session patch: the runner only) >> %SERIES%
rem Windows' own tasklist, find and fc by their full paths (other tools of the same names may be in front).
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)
for %%F in (%PATCH% tools\run-hands-off-session.ps1 tools\start-merged.ps1 mod\candidate\finish-practice-readiness.js tools\three-body-practice.ps1 runtime\native\build-v81.json runtime\native\LocalRangeBridge-v81-candidate.dll mod\three-body-colours.js mod\candidate\three-body-puck-paint.js runtime\puck-textures\ready\alpha\T_DualityPuck_BCL.png runtime\puck-textures\ready\beta\T_DualityPuck_BCL.png runtime\puck-textures\ready\omega\T_DualityPuck_BCL.png mod\probe\three-body-facts.js mod\probe\three-body-hud-facts-2.js mod\probe\three-body-hud-drive.js mod\probe\screen-shot.js mod\candidate\three-body-puck-key-2.js mod\candidate\three-body-hud-spectres.js tools\read-three-body-stage1.py tools\read-three-body-stage2.py tools\read-three-body-stage4.py tools\read-three-body-stage5.py tools\read-three-body-stage6.py tools\read-hud1.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
rem No copy of either step may be under mod\candidate: the setup installs the steps; nothing is overwritten, nothing is started.
for %%F in (mod\candidate\three-body-puck-key.js mod\candidate\three-body-colours.js) do if exist %%F (echo %time% !!!!! %%F IS THERE: this session sends neither setup step and must not find a copy of one. Nothing is changed and nothing is started >> %SERIES% & echo !!!!! %%F is there; see %SERIES% & goto done)
rem The live launcher must put the colours step into the setup's step list itself (this session sends no step). Its key-step line
rem is checked below: this command was made for the launcher of 2026-12-11 19:20. Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/three-body-colours.js'," tools\start-merged.ps1 > nul && (echo %time% the live launcher puts mod/three-body-colours.js into the setup's step list ^(its key-step line is checked below^) >> %SERIES%) || (echo %time% !!!!! the live launcher does not put mod/three-body-colours.js into the setup's step list ^(tools\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the live launcher does not put the colours step; see %SERIES% & goto done)
rem The live launcher must name the paint step and the small step (this command was made so: the setup installs them). Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/candidate/three-body-puck-paint.js'," tools\start-merged.ps1 > nul && "%SystemRoot%\System32\findstr.exe" /l /c:"three-body-paint-root" tools\start-merged.ps1 > nul && (echo %time% the live launcher names the paint step and the small step >> %SERIES%) || (echo %time% !!!!! the live launcher does NOT name the paint step and the small step ^(tools\start-merged.ps1^): this command was made for a launcher that names them; nothing is started >> %SERIES% & echo !!!!! the live launcher does not name the paint step; see %SERIES% & goto done)
rem The live launcher must name the candidate key step with its check text and no longer version 1 (the state of 2026-12-11
rem 19:20 this command was made for). Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/candidate/three-body-puck-key-2.js'," tools\start-merged.ps1 > nul && "%SystemRoot%\System32\findstr.exe" /l /c:"three-body-puck-key:3:cancel:installed" tools\start-merged.ps1 > nul && (echo %time% the live launcher names the candidate key step with its check text >> %SERIES%) || (echo %time% !!!!! the live launcher does NOT name the candidate key step with its check text ^(tools\start-merged.ps1^): this command was made for a launcher that names it; nothing is started >> %SERIES% & echo !!!!! the live launcher does not name the candidate key step; see %SERIES% & goto done)
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/three-body-puck-key.js'," tools\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES version 1 of the key step ^(tools\start-merged.ps1^): this command was made for a launcher that does not; nothing is started >> %SERIES% & echo !!!!! the live launcher names version 1 of the key step; see %SERIES% & goto done) || (echo %time% the live launcher does not name version 1 of the key step >> %SERIES%)
rem The live launcher must not name the HUD step: this session sends it as script stages. Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"three-body-hud" tools\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES the HUD step ^(tools\start-merged.ps1^): this command was made for a launcher that does not; nothing is started >> %SERIES% & echo !!!!! the live launcher names the HUD step; see %SERIES% & goto done) || (echo %time% the live launcher does not name the HUD step >> %SERIES%)
rem The other half of the puck keeps the game's colour unless the owner painted it: a ready picture of it without the owner's
rem copy beside it (runtime\puck-textures\<body>) stops everything. Read only.
for %%B in (alpha beta omega) do if exist runtime\puck-textures\ready\%%B\T_DualityPuck_BCL_02.png if not exist runtime\puck-textures\%%B\T_DualityPuck_BCL_02.png (echo %time% !!!!! runtime\puck-textures\ready\%%B\T_DualityPuck_BCL_02.png is there without the owner's copy ^(runtime\puck-textures\%%B^): these terms do not hold; nothing is started >> %SERIES% & echo !!!!! a ready picture of the other half without the owner's copy; see %SERIES% & goto done)
echo %time% the ready folder holds no picture of the other half without the owner's copy >> %SERIES%
rem git, for the patch only: from PATH, else the usual install.
set "GIT=git"
where git > nul 2> nul || set "GIT=%ProgramFiles%\Git\cmd\git.exe"
"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)
rem The live launcher must be the file this command was made for: git blob e3e344d3b29282ab9a5f26bb07178b57ba9cfe30 (git hash-object with core.autocrlf=false
rem hashes the bytes as they are). Read only.
"%GIT%" -c core.autocrlf=false hash-object tools\start-merged.ps1 2> nul | "%SystemRoot%\System32\findstr.exe" /b /l /c:"e3e344d3b29282ab9a5f26bb07178b57ba9cfe30" > nul && (echo %time% the live launcher is git blob e3e344d ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! the live launcher is NOT git blob e3e344d ^(tools\start-merged.ps1 changed since this command was made^); nothing is started >> %SERIES% & echo !!!!! the live launcher is not the file this command was made for; see %SERIES% & goto done)
rem The HUD step must be the file this command was made for: git blob 5d7a9efe7f0710df39eed08288fa402b4c0732a5 (git hash-object with
rem core.autocrlf=false hashes the bytes as they are). Read only.
"%GIT%" -c core.autocrlf=false hash-object mod\candidate\three-body-hud-spectres.js 2> nul | "%SystemRoot%\System32\findstr.exe" /b /l /c:"5d7a9efe7f0710df39eed08288fa402b4c0732a5" > nul && (echo %time% the HUD step is git blob 5d7a9efe7f07 ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! the HUD step is NOT git blob 5d7a9efe7f07 ^(mod\candidate\three-body-hud-spectres.js changed since this command was made, or missing^); nothing is started >> %SERIES% & echo !!!!! the HUD step is not the file this command was made for; see %SERIES% & goto done)
rem The patch must not be in already, and must fit the runner and the launcher as they are now. Both checks change nothing.
rem core.autocrlf=false on every apply: this machine's git sets it true for the whole system, and then git apply
rem writes the files back with CRLF line ends, so that they are no longer byte for byte the files they were (seen offline).
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)
"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\run-hands-off-session.ps1 as it is now; nothing is started >> %SERIES% & goto done)
rem Copies of an earlier try under this tag would be taken for this session's: they go first.
for %%F in (logs\range-setup-result-%TAG%.txt logs\practice-readiness-%TAG%.json logs\range-bridge-%TAG%.txt logs\%TAG%-setup-watch.txt logs\%TAG%-setup-watch-stop.txt logs\range-setup-result-%TAG%-entry-*.txt) do if exist %%F del %%F
rem The runner's output of an earlier try is kept under another name, not overwritten.
call :keep
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.
call :settings logs\%TAG%-settings-before.txt
rem What mod\candidate holds before the run (names, sizes, SHA-256): compared with the same list after the run.
call :candidates logs\%TAG%-candidate-before.txt
rem What the puck's pictures folders (runtime\puck-textures, outside the repository) hold before the run: names, sizes, times,
rem never contents. The session writes nothing there; the list after the run must be the same.
call :puckfiles logs\%TAG%-puck-textures-before.txt
rem runtime\three-body-paint-root.js (the launcher writes it at every three-body start; it holds this machine's folder):
rem there or not, its size and time, never its contents. Read only.
call :rootfile before
call :shots before
rem The three files' hashes before the patch, and where the bridge's log ends now (it is appended to by every session).
call :hash logs\%TAG%-runner-before.txt
if errorlevel 1 (echo %time% the hashes of the runner, the launcher and the readiness step could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}" > logs\%TAG%-bridge-offset.txt
"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)
echo %time% session patch applied to tools\run-hands-off-session.ps1 >> %SERIES%
rem The in-game setup writes logs\range-setup-result.txt anew at every range entry, and the runner's copy keeps only the last.
rem A watcher (started here, in the background) copies each finished version (unchanged for 3 s) to
rem logs\range-setup-result-%TAG%-entry-N.txt and writes its own lines to logs\%TAG%-setup-watch.txt. It reads the result
rem file only (shared, as the bridge-log copy below reads the bridge log), and ends when logs\%TAG%-setup-watch-stop.txt
rem appears (written right after the runner returns) or after 1800 s.
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-setup-result.txt'; $stop='logs\%TAG%-setup-watch-stop.txt'; $log='logs\%TAG%-setup-watch.txt'; $seen=[datetime]::MinValue; if(Test-Path -LiteralPath $p){ $seen=(Get-Item -LiteralPath $p).LastWriteTimeUtc }; Add-Content -LiteralPath $log -Encoding ascii -Value ('watch started; the result file before the run written ' + $seen.ToString('o')); $n=0; $end=[datetime]::UtcNow.AddSeconds(1800); while(!(Test-Path -LiteralPath $stop) -and [datetime]::UtcNow -lt $end){ Start-Sleep -Milliseconds 500; if(!(Test-Path -LiteralPath $p)){ continue }; $t=(Get-Item -LiteralPath $p).LastWriteTimeUtc; if($t -le $seen -or ([datetime]::UtcNow - $t).TotalSeconds -lt 3){ continue }; $b=$null; try{ $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $b=New-Object byte[] ($s.Length); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() } } catch { continue }; if((Get-Item -LiteralPath $p).LastWriteTimeUtc -ne $t){ continue }; $n++; [IO.File]::WriteAllBytes((Join-Path (Get-Location) ('logs\range-setup-result-%TAG%-entry-' + $n + '.txt')),$b); $seen=$t; Add-Content -LiteralPath $log -Encoding ascii -Value ('copy {0}: {1} bytes, the result file written {2}' -f $n,$b.Length,$t.ToString('o')) }; Add-Content -LiteralPath $log -Encoding ascii -Value ('watch ended: {0} copies{1}' -f $n,$(if(Test-Path -LiteralPath $stop){''}else{' (TIME LIMIT)'}))"
echo %time% the setup watch is started >> %SERIES%
echo %time% starting %TAG% >> %SERIES%
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% -ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages threebody,script:mod/probe/three-body-facts.js:read:2,idle,script:mod/probe/three-body-hud-drive.js:fields,script:mod/probe/three-body-hud-facts-2.js:f-wrapper,script:mod/probe/three-body-hud-facts-2.js:f-parents,script:mod/probe/three-body-hud-facts-2.js:f-tree-1,script:mod/probe/three-body-hud-facts-2.js:f-tree-2,script:mod/probe/three-body-hud-facts-2.js:f-tree-3,script:mod/probe/three-body-hud-facts-2.js:f-tree-4,script:mod/probe/three-body-hud-facts-2.js:f-widgets,script:mod/probe/three-body-hud-facts-2.js:f-bodies,script:mod/probe/three-body-hud-facts-2.js:n-owner,script:mod/probe/three-body-hud-facts-2.js:n-desired,script:mod/probe/three-body-hud-facts-2.js:n-outer,script:mod/probe/three-body-hud-facts-2.js:n-portrait-index,script:mod/probe/three-body-hud-facts-2.js:n-bound,script:mod/probe/three-body-hud-facts-2.js:n-make,script:mod/probe/three-body-hud-facts-2.js:n-set,script:mod/probe/three-body-hud-facts-2.js:n-release,script:mod/probe/three-body-hud-facts-2.js:n-opacity,script:mod/probe/three-body-hud-facts-2.js:n-shadow,script:mod/probe/screen-shot.js:shot-n-shadow:1,script:mod/probe/three-body-hud-facts-2.js:n-shadow-back,script:mod/probe/three-body-hud-facts-2.js:n-image,script:mod/probe/screen-shot.js:shot-n-image:1,script:mod/probe/three-body-hud-facts-2.js:n-image-back,script:mod/probe/three-body-hud-facts-2.js:n-add,script:mod/probe/three-body-hud-facts-2.js:f-parents,script:mod/probe/three-body-hud-facts-2.js:gate,script:mod/probe/screen-shot.js:shot-before:1,script:mod/candidate/three-body-hud-spectres.js:install:2,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:read-install,script:mod/probe/screen-shot.js:shot-install:1,script:mod/candidate/three-body-hud-spectres.js:colour-shadow,script:mod/probe/three-body-hud-drive.js:read-colour,script:mod/probe/screen-shot.js:shot-colour:1,script:mod/probe/three-body-hud-drive.js:swap:4,script:mod/probe/three-body-hud-drive.js:state,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:read-b1,script:mod/probe/screen-shot.js:shot-b1:1,script:mod/probe/three-body-hud-drive.js:swap:4,script:mod/probe/three-body-hud-drive.js:state,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:read-b2,script:mod/probe/screen-shot.js:shot-b2:1,script:mod/probe/three-body-hud-drive.js:swap:4,script:mod/probe/three-body-hud-drive.js:state,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:read-b3,script:mod/probe/screen-shot.js:shot-b3:1,script:mod/probe/three-body-hud-drive.js:select:4,script:mod/probe/three-body-hud-drive.js:state,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:read-select,script:mod/probe/screen-shot.js:shot-select:1,script:mod/candidate/three-body-hud-spectres.js:mark-off,script:mod/probe/three-body-hud-drive.js:read-mark-off,script:mod/probe/screen-shot.js:shot-mark-off:1,script:mod/candidate/three-body-hud-spectres.js:mark-on,script:mod/probe/three-body-hud-drive.js:put-away:2,script:mod/probe/three-body-hud-drive.js:state,script:mod/candidate/three-body-hud-spectres.js:remove:2,script:mod/candidate/three-body-hud-spectres.js:state,script:mod/probe/three-body-hud-drive.js:tree,script:mod/probe/screen-shot.js:shot-after:1,script:mod/probe/screen-shot.js:state,threebody > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%
echo stop> logs\%TAG%-setup-watch-stop.txt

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
rem After the session the live launcher must still name the paint step and the small step (the patch held the runner only). Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/candidate/three-body-puck-paint.js'," tools\start-merged.ps1 > nul && "%SystemRoot%\System32\findstr.exe" /l /c:"three-body-paint-root" tools\start-merged.ps1 > nul && (echo %time% after the session the live launcher names the paint step and the small step >> %SERIES%) || (echo %time% !!!!! after the session the live launcher does NOT name the paint step and the small step ^(tools\start-merged.ps1^) >> %SERIES% & echo !!!!! after the session the live launcher does not name the paint step; see %SERIES%)
rem After the session the live launcher must still name the candidate key step with its check text and be the same blob. Read only.
"%SystemRoot%\System32\findstr.exe" /l /c:"@('mod/candidate/three-body-puck-key-2.js'," tools\start-merged.ps1 > nul && "%SystemRoot%\System32\findstr.exe" /l /c:"three-body-puck-key:3:cancel:installed" tools\start-merged.ps1 > nul && (echo %time% after the session the live launcher names the candidate key step with its check text >> %SERIES%) || (echo %time% !!!!! after the session the live launcher does NOT name the candidate key step with its check text ^(tools\start-merged.ps1^) >> %SERIES% & echo !!!!! after the session the live launcher does not name the candidate key step; see %SERIES%)
"%GIT%" -c core.autocrlf=false hash-object tools\start-merged.ps1 2> nul | "%SystemRoot%\System32\findstr.exe" /b /l /c:"e3e344d3b29282ab9a5f26bb07178b57ba9cfe30" > nul && (echo %time% after the session the live launcher is git blob e3e344d ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! after the session the live launcher is NOT git blob e3e344d >> %SERIES% & echo !!!!! after the session the live launcher is not the file this command was made for; see %SERIES%)
rem After the session the HUD step must be the same blob. Read only.
"%GIT%" -c core.autocrlf=false hash-object mod\candidate\three-body-hud-spectres.js 2> nul | "%SystemRoot%\System32\findstr.exe" /b /l /c:"5d7a9efe7f0710df39eed08288fa402b4c0732a5" > nul && (echo %time% after the session the HUD step is git blob 5d7a9efe7f07 ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! after the session the HUD step is NOT git blob 5d7a9efe7f07 >> %SERIES% & echo !!!!! after the session the HUD step is not the file this command was made for; see %SERIES%)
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
call :rootfile after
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
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" tools\read-hud1.py %TAG% > logs\%TAG%-readings.txt 2>&1
echo %time% reader exit %errorlevel% (readings in logs\%TAG%-readings.txt; 0 only for the answer pass: R complete and the eight trials as predicted) >> %SERIES%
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
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-hud1 and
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

:rootfile
rem Whether runtime\three-body-paint-root.js is there, its size and last-write time, into the series file; never its contents.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='runtime\three-body-paint-root.js'; $v='not there'; if(Test-Path -LiteralPath $p){ $i=Get-Item -LiteralPath $p; $v=('there, {0} bytes, written {1}' -f $i.Length,$i.LastWriteTimeUtc.ToString('o')) }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('runtime\three-body-paint-root.js %1 the run: ' + $v)"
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
