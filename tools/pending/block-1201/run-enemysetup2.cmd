@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-enemysetup2.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before enemysetup2; the series stops >> logs\series-enemysetup2.txt & goto done)
findstr /c:"mod/restore-local-enemy-presentation.js" tools\range-setup-manifest.ps1 > nul || (echo %time% the setup patch is not applied; the series stops >> logs\series-enemysetup2.txt & goto done)
echo %time% starting enemysetup2 >> logs\series-enemysetup2.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag enemysetup2 -Stages gate,deathstatus,hitsetup,dummy,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,dummy,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,deathstatus,overlapcensus,leave > logs\runner-enemysetup2.out 2> logs\runner-enemysetup2.err
echo %time% finished enemysetup2 >> logs\series-enemysetup2.txt
if not exist logs\hands-off-enemysetup2.txt (echo %time% enemysetup2 did not start; the series stops >> logs\series-enemysetup2.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-enemysetup2.txt
