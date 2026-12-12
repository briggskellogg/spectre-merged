@echo off
rem Match facts, session matchfacts1: ONE unattended session on the staged test build v81 (the three-body start's
rem in-game setup with the travel word; the owner's own start stays v68). Read only: nothing in the game is changed
rem beyond the range entry, the runner's own leave back to the main menu, and ONE travel to a match map.
rem Part A, in the practice range with the three bodies: mod\probe\match-facts.js 'range' reads the controller, each
rem body's role, HasAuthority, fixed-tick authority and avatar state, the bomb sites, the team starts, the plant
rem ability and whether the bomb's class resolves by its path. Then the runner's 'leave' (the range's own Leave Match).
rem Part B, from the main menu: mod\probe\match-load-2.js calls the engine's OpenLevel once with Greenbelt_P, the
rem Defusal mode and the option MaxRoundsPerRole=1 (the route matchload2 measured, plus that option); no admission
rem write, so the match must not start: the mode waits for six players and gives up after about 120 s.
rem mod\probe\match-facts.js 'map-1' to 'map-5' read the mode, the state, the teams, the team starts, the bomb sites
rem and the owner's pawn over about 160 s; map-5 comes after the give-up. The runner then closes the client.
rem The session patch is stage 3's runner patch alone (the runner's -ThreeBodies and 'threebody' stage), applied for
rem this session only and taken out afterwards (checked by hashes). Terms: terms.md here. Made by make_matchfacts1_cmd.py.
rem It is started only on the owner's go-ahead; one go-ahead covers this one launch.
rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,
rem and this command takes the patch out only when the runner has returned.
setlocal DisableDelayedExpansion
cd /d "%~dp0..\..\..\.."
set TAG=matchfacts1
set PATCH=tools\pending\match\facts1\session.patch
set SERIES=logs\series-%TAG%.txt
if exist logs\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)
rem Appended to, never overwritten: an earlier try's record stays above this try's separator line.
if not exist logs mkdir logs
echo ===== series started %date% %time% =====>> %SERIES%
rem Windows' own tasklist, find and fc by their full paths (other tools of the same names may be in front).
"%SystemRoot%\System32\tasklist.exe" | "%SystemRoot%\System32\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)
for %%F in (%PATCH% tools\run-hands-off-session.ps1 tools\start-merged.ps1 mod\candidate\finish-practice-readiness.js tools\three-body-practice.ps1 mod\candidate\three-body-puck-key-2.js mod\three-body-colours.js mod\candidate\three-body-puck-paint.js runtime\native\build-v81.json runtime\native\LocalRangeBridge-v81-candidate.dll mod\probe\match-facts.js mod\probe\match-load-2.js mod\probe\match-load.js tools\read-matchfacts1.py) do if not exist %%F (echo %time% %%F is missing; nothing is started >> %SERIES% & echo %%F is missing; see %SERIES% & goto done)
rem Every file the session depends on must be the one this command was made for (SHA-256 written at generation). Read only.
call :expect before
if errorlevel 1 (echo %time% !!!!! a file the session depends on is not the one this command was made for ^(see logs\%TAG%-files-before.txt^); nothing is changed and nothing is started >> %SERIES% & echo !!!!! a file the session depends on differs; see %SERIES% & goto done)
echo %time% the files the session depends on are the ones this command was made for >> %SERIES%
rem git, for the patch only: from PATH, else the usual install.
set "GIT=git"
where git > nul 2> nul || set "GIT=%ProgramFiles%\Git\cmd\git.exe"
"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)
rem The patch must not be in already, and must fit the runner as it is now. Both checks change nothing. core.autocrlf=false
rem on every apply: this machine's git sets it true for the whole system, and git apply would then write CRLF line ends.
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)
"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\run-hands-off-session.ps1 as it is now; nothing is started >> %SERIES% & goto done)
rem Copies of an earlier try under this tag would be taken for this session's: they go first.
for %%F in (logs\range-setup-result-%TAG%.txt logs\practice-readiness-%TAG%.json logs\range-bridge-%TAG%.txt logs\%TAG%-database-before.txt logs\%TAG%-database-after.txt logs\%TAG%-files-after.txt) do if exist %%F del %%F
rem The runner's output of an earlier try is kept under another name, not overwritten.
call :keep
rem A fresh copy of the owner's saved settings (key bindings among them), kept in runtime\player-settings.
call :backup
if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)
rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.
call :settings logs\%TAG%-settings-before.txt
rem What mod\candidate holds before the run (names, sizes, SHA-256): compared with the same list after the run.
call :candidates logs\%TAG%-candidate-before.txt
rem The local database folder: the newest file time and the number of files, read from the file list only (the database
rem itself is not opened). After the run the same, and the files written during the run by name. Reported only.
call :database before
rem The three files' hashes before the patch, and where the bridge's log ends now (it is appended to by every session).
call :hash logs\%TAG%-runner-before.txt
if errorlevel 1 (echo %time% the hashes of the runner, the launcher and the readiness step could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}" > logs\%TAG%-bridge-offset.txt
"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)
echo %time% session patch applied to tools\run-hands-off-session.ps1 >> %SERIES%
echo %time% starting %TAG% >> %SERIES%
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag %TAG% -ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages threebody,script:mod/probe/match-facts.js:range,leave,script:mod/probe/match-load-2.js:travel-level-long-Greenbelt_P-rounds1:30,script:mod/probe/match-facts.js:map-1:30,script:mod/probe/match-facts.js:map-2:30,script:mod/probe/match-facts.js:map-3:30,script:mod/probe/match-facts.js:map-4:36,script:mod/probe/match-facts.js:map-5 > logs\runner-%TAG%.out 2> logs\runner-%TAG%.err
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
"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R --check refused. The runner is NOT as before; restore it by hand before any other session >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
"%GIT%" -c core.autocrlf=false apply -R %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R failed. The runner is NOT as before >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)
call :hash logs\%TAG%-runner-now.txt
if errorlevel 1 (echo %time% !!!!! the patch was reversed but the three files' hashes could not be taken: the runner, the launcher and the readiness step are NOT proven unchanged >> %SERIES% & echo !!!!! THE RUNNER, THE LAUNCHER AND THE READINESS STEP ARE NOT PROVEN UNCHANGED; see %SERIES% & goto restored)
"%SystemRoot%\System32\fc.exe" logs\%TAG%-runner-before.txt logs\%TAG%-runner-now.txt > nul && (echo %time% session patch taken out; tools\run-hands-off-session.ps1, tools\start-merged.ps1 and mod\candidate\finish-practice-readiness.js are byte for byte as before the session >> %SERIES%) || (echo %time% !!!!! the session patch was reversed but the runner, the launcher or the readiness step DIFFERS from before the session: compare logs\%TAG%-runner-before.txt and -now.txt >> %SERIES% & echo !!!!! THE RUNNER, THE LAUNCHER OR THE READINESS STEP DIFFERS; see %SERIES%)
:restored
rem Every file the session depends on, as before (the same SHA-256 as at generation). Read only.
call :expect after
if errorlevel 1 (echo %time% !!!!! a file the session depends on DIFFERS after the session ^(see logs\%TAG%-files-after.txt^) >> %SERIES% & echo !!!!! a file the session depends on differs after the session; see %SERIES%) else (echo %time% the files the session depends on are as before >> %SERIES%)
if not exist logs\hands-off-%TAG%.txt (echo %time% %TAG% did not start >> %SERIES% & goto done)
powershell -NoProfile -Command "Start-Sleep -Seconds 8"
rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.
call :settings logs\%TAG%-settings-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-settings-before.txt logs\%TAG%-settings-after.txt > nul
if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\%TAG%-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)
call :database after
rem Nothing under mod\candidate made, changed or removed by the session.
call :candidates logs\%TAG%-candidate-after.txt
"%SystemRoot%\System32\fc.exe" logs\%TAG%-candidate-before.txt logs\%TAG%-candidate-after.txt > nul && (echo %time% mod\candidate holds the same files as before the session ^(names, sizes and SHA-256^) >> %SERIES%) || (echo %time% !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)
rem Shared files the game route writes without a mark of their session: kept under the tag ONLY if written during this run.
call :newer logs\practice-readiness-latest.json logs\practice-readiness-%TAG%.json
if errorlevel 1 (echo %time% logs\practice-readiness-latest.json was NOT written during this run >> %SERIES%) else (echo %time% the readiness reply written during this run is copied to logs\practice-readiness-%TAG%.json >> %SERIES%)
call :newer logs\range-setup-result.txt logs\range-setup-result-%TAG%.txt
if errorlevel 1 (echo %time% !!!!! logs\range-setup-result.txt was NOT written during this run: the in-game setup did not run >> %SERIES%) else (echo %time% the in-game setup's result file written during this run is copied to logs\range-setup-result-%TAG%.txt >> %SERIES%)
rem The bridge's log from the mark taken before the start to its end.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='logs\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value 'bridge log: not there'; exit 1 }; $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); $b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\range-bridge-%TAG%.txt'),$b); Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('bridge log: {0} bytes written during this run copied to logs\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))"
rem The readings as one table (file-only).
if not exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (echo %time% the reader was not run: Python was not found at %%LOCALAPPDATA%%\Programs\Python\Python312\python.exe >> %SERIES% & goto done)
set PYTHONIOENCODING=utf-8
"%LOCALAPPDATA%\Programs\Python\Python312\python.exe" tools\read-matchfacts1.py %TAG% > logs\%TAG%-readings.txt 2>&1
echo %time% reader exit %errorlevel% (readings in logs\%TAG%-readings.txt; 0 only when every read was answered: the facts are findings either way) >> %SERIES%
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
rem Copies every file of the two settings folders to runtime\player-settings\<date-time>-before-<tag> and
rem compares each copy with its original by SHA-256. Exit 0 only if at least one file was copied and all match.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=Join-Path 'runtime\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); $n=0; foreach($d in 'Config\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\Saved' $d); if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; New-Item -ItemType Directory -Force -Path $o | Out-Null; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value ('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0"
exit /b %errorlevel%

:candidates
rem Every file under mod\candidate: SHA-256, size and path below mod\candidate, sorted, into %1. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath 'mod\candidate').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }" > %1
exit /b 0

:database
rem The newest last-write time and the file count under runtime\postgres-data into logs\<tag>-database-%1.txt; after the run
rem also every file written after the 'before' list was made (time and path below the folder). File times only: nothing is
rem opened. Read only.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='runtime\postgres-data'; $o='logs\%TAG%-database-%1.txt'; if(!(Test-Path -LiteralPath $p)){ Set-Content -LiteralPath $o -Encoding ascii -Value 'database folder %1 the run: not there'; exit 0 }; $b=(Resolve-Path -LiteralPath $p).Path; $f=@(Get-ChildItem -LiteralPath $b -Recurse -File -Force -ErrorAction SilentlyContinue); $n=$f | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1; $l=@(('database folder %1 the run: newest {0} ({1}), {2} files' -f $(if($n){$n.LastWriteTimeUtc.ToString('o')}else{'none'}),$(if($n){$n.FullName.Substring($b.Length)}else{''}),$f.Count)); if('%1' -eq 'after' -and (Test-Path -LiteralPath 'logs\%TAG%-database-before.txt')){ $m=(Get-Item -LiteralPath 'logs\%TAG%-database-before.txt').LastWriteTimeUtc; $l+=@($f | Where-Object { $_.LastWriteTimeUtc -gt $m } | Sort-Object FullName | ForEach-Object { '  ' + $_.LastWriteTimeUtc.ToString('o') + '  ' + $_.FullName.Substring($b.Length) }) }; Set-Content -LiteralPath $o -Encoding ascii -Value $l"
exit /b 0

:expect
rem The SHA-256 of every file the session depends on against the value written at generation, into logs\<tag>-files-%1.txt
rem (one line each: OK or DIFFERS). Exit 0 only if every file is there and equal.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$bad=0; $l=@(); foreach($e in @('A1A74A3230BDF3D14932FE3AC346AEB777AEE70B07C34CF0FAB6813E2A1FCEF8 tools\run-hands-off-session.ps1','B4309B5B70C92E399A3B16B333FDE947E831E2F9B5687E4E75FFF956E980025A tools\start-merged.ps1','7FB5608D08CADBE33E0FCE8D4E687526876B66E0EDB74140126404940911E144 mod\candidate\finish-practice-readiness.js','4131BE918429F40BE2445EEF9261A2C8DB4119916EA56BBB0AF7D6D553ED4EEF tools\three-body-practice.ps1','38950FC8EF8B8D884BB623630EF7DD7312363A2F21C11458926CCA0ADBEC5FC7 mod\candidate\three-body-puck-key-2.js','073ED380A39DB618FF6EFEC6636A7E51A0B9E3184498875B28EADAD169A4DBE6 mod\three-body-colours.js','6B54320971F52EE97F8B6F0D0FE4EE7050EED32B06F8F6A4848B711A1587AB44 mod\candidate\three-body-puck-paint.js','A1E517DEC61B103BB1D6981F55501901DE2C362D38E2138D225C7E7EF1BE5460 runtime\native\build-v81.json','35DB333ED10FFFBB3D9038EA2FA962EA4109B3D28991ED7C6FB056411D6EB787 runtime\native\LocalRangeBridge-v81-candidate.dll','16575E887B21E73E0FEB0AAD3E802B7FC7250A4D53F1C362C58F815F370D82F3 mod\probe\match-facts.js','DE4B5BD54D4F0C236F3D28BEFE2F7D834C47E47F62EFE13114FC47C4051D0733 mod\probe\match-load-2.js','3B5A2C18CD8722582D6D32A3EB37E4DF595FECD2634C01CAD8847DC88E4B615A mod\probe\match-load.js','50CD7742A8C1814F6D64D725D97862B34BF0C726F4529B901EAD65C6E28BCFFB tools\read-matchfacts1.py')){ $h,$f=$e.Split(' ',2); $now=''; if(Test-Path -LiteralPath $f){ $now=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash }; if($now -ceq $h){ $l+=('OK       '+$h+'  '+$f) } else { $bad++; $l+=('DIFFERS  '+$h+'  '+$f+'  now '+$(if($now){$now}else{'not there'})) } }; Set-Content -LiteralPath 'logs\%TAG%-files-%1.txt' -Encoding ascii -Value $l; if($bad){ exit 1 }; exit 0"
exit /b %errorlevel%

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
