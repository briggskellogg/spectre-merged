@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-enemy3.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before enemy3; the series stops >> logs\series-enemy3.txt & goto done)
echo %time% starting enemy3 >> logs\series-enemy3.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag enemy3 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/enemy-presentation.js:install-at-hit,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,dummy,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/enemy-presentation.js:remove,deathstatus,overlapcensus,leave > logs\runner-enemy3.out 2> logs\runner-enemy3.err
echo %time% finished enemy3 >> logs\series-enemy3.txt
if not exist logs\hands-off-enemy3.txt (echo %time% enemy3 did not start; the series stops >> logs\series-enemy3.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-enemy3.txt
