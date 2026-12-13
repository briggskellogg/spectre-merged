@echo off
rem A match map with three bodies, the attack side again: ONE unattended session, tag matchplay2b, on the staged test build v82 (the launch target stays v68).
rem The runner's match route with the probe mod\probe\match-play-2b.js (-MatchProbe): the menu, its facts and its travel word
rem travel-rounds99-Greenbelt_P (the game's own OpenLevel with the Defusal mode and ?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3
rem ?MaxRoundsPerRole=99?MaxRoundsPerMatch=99), the wait for the new world; then, in place of the watch, the stage list of
rem tools\read-matchplay2b.py PLAN (-MatchStages, which the session patch adds to the runner for this session only): the new call forms
rem tried alone, the score-goal stand-in, the bots asked 1 and stopped, the view read from the pawn, the cure by a standing Role 2,
rem three shots, walking to the bomb and into site A, the plant, two swaps, the bots watched, and only when the many-round options
rem read back as honoured the round after (round 1's preparation). TEST AIDS (in no start): the body moved, the view written.
rem Terms: terms.md here. The session never opens the buy menu or the sponsor menu and never throws the puck.
rem The second issue of matchplay2 (the bridge refused that probe for its size): the same stages, waits, pictures and guards;
rem the probe is the same code without its comment lines.
rem The session ends without leaving the map: the runner closes the client (the probe stops the list late by the terms' late rule).
rem Made by make_matchplay2b_cmd.py. It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,
rem and this command takes the patch out only when the runner has returned.
setlocal DisableDelayedExpansion
cd /d "%~dp0..\..\..\.."
set TAG=matchplay2b
set PATCH=tools\pending\match\play2b\session.patch
set SERIES=logs\series-%TAG%.txt
if exist logs\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)
rem Appended to, never overwritten: an earlier try's record stays above this try's separator line.
if not exist logs mkdir logs
echo ===== series started %date% %time% =====>> %SERIES%
rem Windows' own tasklist, find and fc by their full paths (other tools of the same names may be in front).
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)
for %%F in (%PATCH% tools\run-hands-off-session.ps1 tools\start-merged.ps1 tools\run-local-script.ps1 tools\launcher-build.ps1 mod\probe\match-play-2b.js mod\probe\screen-shot.js mod\candidate\match-admission-2.js mod\candidate\match-bots.js mod\candidate\match-input-focus.js mod\candidate\match-native-local.js mod\candidate\match-input-preferences.js tools\read-matchplay2b.py) do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)
rem The files the session depends on must be the ones this command was made for (SHA-256 taken by make_matchplay2b_cmd.py). Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$bad=@(); foreach($p in @('A1A74A3230BDF3D14932FE3AC346AEB777AEE70B07C34CF0FAB6813E2A1FCEF8|tools\run-hands-off-session.ps1','B4309B5B70C92E399A3B16B333FDE947E831E2F9B5687E4E75FFF956E980025A|tools\start-merged.ps1','413CDD850BBB2F19C6D27ED36CD941997F657B972B37B56361C8CE10044949B3|tools\run-local-script.ps1','00E2E6216AB9435F8235E85FB605B02F6791553087DE2A79931C57F53B307540|tools\launcher-build.ps1','7B72A7890A3F65D8FF5B64DB6ED05BC6B2AC190A955C4024BB86807C442136E1|mod\probe\match-play-2b.js','A0BC0C92A1E2EB8A8195B36F5947C4A3736BD4BAD66B78553168BC793347BD63|mod\probe\screen-shot.js','24E142D9F6FA8140A2406DAA66887914E9D4DBAF6A0A8B40C4ECB073311E7C7A|mod\candidate\match-admission-2.js','AAD9CCA01F8F5A90779403BBEE92E8710A3FAD76BD422D61047E413C77186E10|mod\candidate\match-bots.js','294E40941D83E3414D243F856C7EB65600A7D0D124EF183C1F08E1FD26C0D14B|mod\candidate\match-input-focus.js','92FBBE65B0F0F68595767F667A4269BED6EDCBC7C606A78141FDA513D3E04019|mod\candidate\match-native-local.js','59C9B0CF9980EA639D94E19B79DE788A513105DD6A3E400A511BE2BF25153AF1|mod\candidate\match-input-preferences.js','66D9CA1263F0D786C5387A2EB18222FD41F0265495727D19FEEF9DCF037DA85D|tools\read-matchplay2b.py')){ $h,$f=$p.Split('|'); if((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $h){ $bad+=$f } }; if($bad.Count){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('!!!!! these files differ from the state this command was made for: ' + ($bad -join ', ') + '; nothing is started'); exit 1 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('the 12 files the session depends on have the hashes this command was made for'); exit 0" || (echo !!!!! files the session depends on differ; see %SERIES% & goto done)
rem Build v82 must be registered (staged) and be the build made for the match sessions. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$r='runtime\native\build-v82.json'; $d='runtime\native\LocalRangeBridge-v82-candidate.dll'; $w='3AD304866183AF9383602BB3E4643E72999D39389770C6D89297ECE1BECB3A00'; if(!(Test-Path -LiteralPath $r) -or !(Test-Path -LiteralPath $d)){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value '!!!!! build v82 is not registered (runtime\native\build-v82.json or its DLL missing); nothing is started'; exit 1 }; $j=Get-Content -LiteralPath $r -Raw | ConvertFrom-Json; if($j.version -ne 82 -or $j.file -ne 'LocalRangeBridge-v82-candidate.dll' -or ([string]$j.sha256).ToUpper() -ne $w -or (Get-FileHash -LiteralPath $d -Algorithm SHA256).Hash -ne $w){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value '!!!!! runtime\native\build-v82.json or its DLL is not the build v82 made for the match sessions; nothing is started'; exit 1 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('build v82 is registered and its DLL is the one made for the match sessions (' + $w.Substring(0,12) + ')'); exit 0" || (echo !!!!! build v82 is not registered as made for the match sessions; see %SERIES% & goto done)
rem git, for the patch only: from PATH, else the usual install.
set "GIT=git"
where git > nul 2> nul || set "GIT=%ProgramFiles%\Git\cmd\git.exe"
"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)
rem The patch must not be in already, and must fit the runner as it is now. Both checks change nothing. core.autocrlf=false on every apply.
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)
"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\run-hands-off-session.ps1 as it is now; nothing is started >> %SERIES% & goto done)
rem The runner's output of an earlier try is kept under another name, not overwritten; files of an earlier try that this command writes go.
for %%F in (logs\range-bridge-%TAG%.txt logs\%TAG%-database-before.txt logs\%TAG%-database-after.txt) do if exist %%F del %%F
call :keep
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.
call :settings logs\%TAG%-settings-before.txt
call :candidates logs\%TAG%-candidate-before.txt
call :shots before
rem The local database folder: file times only (nothing is opened).
call :database before
rem The runner's and the launcher's hashes before the patch, and where the bridge's log ends now (every session appends to it).
call :hash logs\%TAG%-runner-before.txt
if errorlevel 1 (echo %time% the hashes of the runner and the launcher could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}" > logs\%TAG%-bridge-offset.txt
"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)
echo %time% session patch applied to tools\run-hands-off-session.ps1 >> %SERIES%
echo %time% starting %TAG% >> %SERIES%
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% -BuildVersion 82 -MatchExperiment -MatchProbe mod/probe/match-play-2b.js -MatchTravel travel-rounds99-Greenbelt_P -MatchStages script:mod/probe/match-play-2b.js:wait-read,script:mod/probe/match-play-2b.js:forms-wait,script:mod/probe/match-play-2b.js:goal-99,script:mod/candidate/match-admission-2.js:admit-bots1,until:mod/probe/match-play-2b.js:round3:150,script:mod/probe/match-play-2b.js:facts-f1,script:mod/probe/match-play-2b.js:rounds-check,bridge:recoverylocal,script:mod/candidate/match-input-focus.js,script:mod/candidate/match-native-local.js,script:mod/candidate/match-input-preferences.js,bridge:localpresentation,bridge:restoreweapons,script:mod/probe/match-play-2b.js:bodies-s1,script:mod/probe/screen-shot.js:shot-s-bodies,script:mod/probe/match-play-2b.js:forms-pawn,script:mod/candidate/match-bots.js:stop-b3,script:mod/candidate/match-bots.js:read-b3a,wait:5,script:mod/candidate/match-bots.js:read-b3b,until:mod/probe/match-play-2b.js:round4:60,script:mod/candidate/match-bots.js:stop-b4,script:mod/candidate/match-bots.js:read-b4a,wait:5,script:mod/candidate/match-bots.js:read-b4b,script:mod/probe/match-play-2b.js:view-v0,script:mod/probe/screen-shot.js:shot-v0-view,script:mod/probe/match-play-2b.js:turn-v0:4,script:mod/probe/screen-shot.js:shot-v0-turned,until:mod/probe/match-play-2b.js:result-turn-v0:6,script:mod/probe/screen-shot.js:follow-on,script:mod/probe/screen-shot.js:shot-c250-before,script:mod/probe/match-play-2b.js:cure-250:1,until:mod/probe/match-play-2b.js:result-cure-250:25,script:mod/probe/screen-shot.js:shot-c1000-before,script:mod/probe/match-play-2b.js:cure-1000:1,until:mod/probe/match-play-2b.js:result-cure-1000:25,script:mod/probe/screen-shot.js:shot-c1000e-before,script:mod/probe/match-play-2b.js:cure-1000-equip:1,until:mod/probe/match-play-2b.js:result-cure-1000-equip:25,mark:cure-end,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/match-play-2b.js:shoot-3:2,script:mod/probe/screen-shot.js:shot-e-shot,until:mod/probe/match-play-2b.js:result-shoot-3:8,script:mod/probe/match-play-2b.js:gate-bomb,script:mod/probe/match-play-2b.js:bomb-walk:3,script:mod/probe/screen-shot.js:shot-p-walk,until:mod/probe/match-play-2b.js:result-bomb-walk:10,script:mod/probe/match-play-2b.js:site-walk:3,script:mod/probe/screen-shot.js:shot-l-walk,until:mod/probe/match-play-2b.js:result-site-walk:8,script:mod/probe/screen-shot.js:shot-l-site,script:mod/probe/match-play-2b.js:equip-bomb:2,until:mod/probe/match-play-2b.js:result-equip-bomb:6,script:mod/probe/match-play-2b.js:plant:2,script:mod/probe/screen-shot.js:shot-l-during,until:mod/probe/match-play-2b.js:result-plant:14,script:mod/probe/screen-shot.js:shot-l-after,script:mod/probe/match-play-2b.js:plant-fire:2,script:mod/probe/screen-shot.js:shot-l-fire-during,until:mod/probe/match-play-2b.js:result-plant-fire:14,script:mod/probe/screen-shot.js:shot-l-fire-after,mark:plant-end,script:mod/probe/screen-shot.js:shot-l-planted,mark:bomb-end,script:mod/probe/match-play-2b.js:bots-watch,script:mod/probe/match-play-2b.js:swaps:1,until:mod/probe/match-play-2b.js:result-swaps:10,until:mod/probe/match-play-2b.js:result-bots-watch:14,script:mod/candidate/match-bots.js:stop-p1,script:mod/probe/match-play-2b.js:bots-travel:5,until:mod/probe/match-play-2b.js:result-bots-travel:8,mark:restop-end,script:mod/probe/match-play-2b.js:gate-rounds,until:mod/probe/match-play-2b.js:round5:70,script:mod/probe/match-play-2b.js:after5,script:mod/probe/screen-shot.js:shot-x-after5,until:mod/probe/match-play-2b.js:round1:40,script:mod/probe/match-play-2b.js:r1-read-a,script:mod/candidate/match-bots.js:stop-r1,script:mod/candidate/match-bots.js:read-r1a,script:mod/probe/screen-shot.js:shot-r1-before,bridge:recoverylocal,script:mod/candidate/match-input-focus.js:r1,script:mod/candidate/match-native-local.js:r1,script:mod/candidate/match-input-preferences.js:r1,bridge:localpresentation,bridge:restoreweapons,script:mod/probe/match-play-2b.js:r1-read-b,script:mod/probe/screen-shot.js:shot-r1-after,script:mod/candidate/match-bots.js:read-r1b,script:mod/probe/match-play-2b.js:view-r1,script:mod/probe/screen-shot.js:shot-r1-view,script:mod/probe/match-play-2b.js:turn-r1:4,script:mod/probe/screen-shot.js:shot-r1-turned,until:mod/probe/match-play-2b.js:result-turn-r1:6,script:mod/probe/match-play-2b.js:facts-r1,script:mod/candidate/match-bots.js:stop-r1z,mark:r-end,script:mod/probe/match-play-2b.js:end > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%

:restore
rem The patch comes out on every path after it may have gone in. The runner and the launcher count as restored only when their
rem hashes (64 hex characters each, checked) equal the ones taken before the patch.
call :hash logs\%TAG%-runner-now.txt
if errorlevel 1 goto nohashnow
"%SystemRoot%\System32\fc.exe" logs\%TAG%-runner-before.txt logs\%TAG%-runner-now.txt > nul && (echo %time% runner and launcher: tools\run-hands-off-session.ps1 and tools\start-merged.ps1 are byte for byte as before the session, the patch is not in >> %SERIES% & goto restored)
goto takeout
:nohashnow
echo %time% the hashes could not be taken after the session; git is asked whether the patch is in >> %SERIES%
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && goto takeout
echo %time% !!!!! the hashes could not be taken and git does not find the patch in the runner: the runner and the launcher are NOT proven unchanged >> %SERIES%
echo !!!!! THE RUNNER AND THE LAUNCHER ARE NOT PROVEN UNCHANGED; see %SERIES%
goto restored
:takeout
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R --check refused. The runner is NOT as before; restore it by hand before any other session >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
"%GIT%" -c core.autocrlf=false apply -R %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R failed. The runner is NOT as before >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
call :hash logs\%TAG%-runner-now.txt
if errorlevel 1 (echo %time% !!!!! the patch was reversed but the hashes could not be taken: the runner and the launcher are NOT proven unchanged >> %SERIES% & echo !!!!! THE RUNNER AND THE LAUNCHER ARE NOT PROVEN UNCHANGED; see %SERIES% & goto restored)
"%SystemRoot%\System32\fc.exe" logs\%TAG%-runner-before.txt logs\%TAG%-runner-now.txt > nul && (echo %time% session patch taken out; tools\run-hands-off-session.ps1 and tools\start-merged.ps1 are byte for byte as before the session >> %SERIES%) || (echo %time% !!!!! the session patch was reversed but the runner or the launcher DIFFERS from before the session: compare logs\%TAG%-runner-before.txt and -now.txt >> %SERIES% & echo !!!!! THE RUNNER OR THE LAUNCHER DIFFERS FROM BEFORE THE SESSION; see %SERIES%)
:restored
if not exist logs\hands-off-%TAG%.txt (echo %time% %TAG% did not start >> %SERIES% & goto done)
powershell -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\%TAG%-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-settings-before.txt logs\%TAG%-settings-after.txt > nul
if errorlevel 1 (echo %time% !!!!! SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\%TAG%-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :shots after
call :database after
rem Nothing under mod\candidate made, changed or removed by the session.
call :candidates logs\%TAG%-candidate-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-candidate-before.txt logs\%TAG%-candidate-after.txt > nul && (echo %time% mod\candidate holds the same files as before the session ^(names, sizes and SHA-256^) >> %SERIES%) || (echo %time% !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)
rem The bridge's log from the mark taken before the start to its end.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value 'bridge log: not there'; exit 1 }; $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); $b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\range-bridge-%TAG%.txt'),$b); Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('bridge log: {0} bytes written during this run copied to logs\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))"
rem The readings (file-only).
if not exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (echo %time% the reader was not run: Python was not found at %%LOCALAPPDATA%%\Programs\Python\Python312\python.exe >> %SERIES% & goto done)
set PYTHONIOENCODING=utf-8
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" -B tools\read-matchplay2b.py %TAG% > logs\%TAG%-readings.txt 2>&1
echo %time% reader exit %errorlevel% (readings in logs\%TAG%-readings.txt; 0 only when the session is complete by the terms and no line is marked) >> %SERIES%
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
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f=@(); foreach($d in 'Spectre\Saved\Config\WindowsClient','Spectre\Saved\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.Name }" > %1
exit /b 0

:backup
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-matchplay2b and compares each copy with its
rem original by SHA-256. Exit 0 only if at least one file was copied and all match. Nothing is overwritten (a new folder each time).
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); if(Test-Path -LiteralPath $t){ exit 4 }; $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; if(!(Test-Path -LiteralPath $o)){ New-Item -ItemType Directory -Path $o | Out-Null }; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:candidates
rem Every file under mod\candidate: SHA-256, size and path below mod\candidate, sorted, into %1. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath 'mod\candidate').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }" > %1
exit /b 0

:shots
rem How many files the engine's own pictures folder holds (the runner moves this run's pictures out of it). Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('pictures folder %1 the run: {0} files' -f $n)"
exit /b 0

:database
rem The newest last-write time and the file count under runtime\postgres-data into logs\<tag>-database-%1.txt; after the run
rem also every file written after the 'before' list was made (time and path below the folder). File times only: nothing is
rem opened. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='runtime\postgres-data'; $o='logs\%TAG%-database-%1.txt'; if(!(Test-Path -LiteralPath $p)){ Set-Content -LiteralPath $o -Encoding ascii -Value 'database folder %1 the run: not there'; exit 0 }; $b=(Resolve-Path -LiteralPath $p).Path; $f=@(Get-ChildItem -LiteralPath $b -Recurse -File -Force -ErrorAction SilentlyContinue); $n=$f | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1; $l=@(('database folder %1 the run: newest {0} ({1}), {2} files' -f $(if($n){$n.LastWriteTimeUtc.ToString('o')}else{'none'}),$(if($n){$n.FullName.Substring($b.Length)}else{''}),$f.Count)); if('%1' -eq 'after' -and (Test-Path -LiteralPath 'logs\%TAG%-database-before.txt')){ $m=(Get-Item -LiteralPath 'logs\%TAG%-database-before.txt').LastWriteTimeUtc; $l+=@($f | Where-Object { $_.LastWriteTimeUtc -gt $m } | Sort-Object FullName | ForEach-Object { '  ' + $_.LastWriteTimeUtc.ToString('o') + '  ' + $_.FullName.Substring($b.Length) }) }; Set-Content -LiteralPath $o -Encoding ascii -Value $l"
exit /b 0

:hash
rem The SHA-256 of the runner and the launcher into %1, one line each. Exit 0 only if the file then holds two lines of 64 hex
rem characters each followed by the file's name; otherwise there is no proof.
if exist %1 del %1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$o=@(); foreach($f in 'tools\run-hands-off-session.ps1','tools\start-merged.ps1'){ $h=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash; if($h -cnotmatch '^[0-9A-F]{64}$'){ exit 1 }; $o+=($h+'  '+$f) }; [IO.File]::WriteAllText((Join-Path (Get-Location) '%1'), (($o -join [Environment]::NewLine) + [Environment]::NewLine), [Text.Encoding]::ASCII); $r=@(Get-Content -LiteralPath '%1'); if($r.Count -ne 2){ exit 1 }; foreach($l in $r){ if($l -cnotmatch '^[0-9A-F]{64}  [a-z]+.'){ exit 1 } }; exit 0"
exit /b %errorlevel%
