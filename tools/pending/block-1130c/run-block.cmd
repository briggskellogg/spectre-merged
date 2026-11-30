@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\block-1130c.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before enemy1; the series stops >> logs\block-1130c.txt & goto done)
echo %time% starting enemy1 >> logs\block-1130c.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag enemy1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/enemy-presentation.js:install,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/enemy-presentation.js:remove,deathstatus,overlapcensus,leave > logs\runner-enemy1.out 2> logs\runner-enemy1.err
echo %time% finished enemy1 >> logs\block-1130c.txt
if not exist logs\hands-off-enemy1.txt (echo %time% enemy1 did not start; the series stops >> logs\block-1130c.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before enemy2; the series stops >> logs\block-1130c.txt & goto done)
echo %time% starting enemy2 >> logs\block-1130c.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag enemy2 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/enemy-presentation.js:install,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,dummy,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/enemy-presentation.js:remove,deathstatus,overlapcensus,leave > logs\runner-enemy2.out 2> logs\runner-enemy2.err
echo %time% finished enemy2 >> logs\block-1130c.txt
if not exist logs\hands-off-enemy2.txt (echo %time% enemy2 did not start; the series stops >> logs\block-1130c.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before matchload2; the series stops >> logs\block-1130c.txt & goto done)
echo %time% starting matchload2 >> logs\block-1130c.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag matchload2 -MatchExperiment -MatchTravel travel-level-long-Greenbelt_P -MatchLoadSeconds 180 -MatchWatchSeconds 150 -MatchPictures series-6-25000-match > logs\runner-matchload2.out 2> logs\runner-matchload2.err
echo %time% finished matchload2 >> logs\block-1130c.txt
if not exist logs\hands-off-matchload2.txt (echo %time% matchload2 did not start; the series stops >> logs\block-1130c.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before postcheck2; the series stops >> logs\block-1130c.txt & goto done)
echo %time% starting postcheck2 >> logs\block-1130c.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag postcheck2 -Stages gate,hitsetup,leave > logs\runner-postcheck2.out 2> logs\runner-postcheck2.err
echo %time% finished postcheck2 >> logs\block-1130c.txt
if not exist logs\hands-off-postcheck2.txt (echo %time% postcheck2 did not start; the series stops >> logs\block-1130c.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\block-1130c.txt
