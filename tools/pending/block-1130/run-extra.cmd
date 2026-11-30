@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-extra.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before sprintrifle1; the series stops >> logs\series-extra.txt & goto done)
echo %time% starting sprintrifle1 >> logs\series-extra.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.head.ps1 -Tag sprintrifle1 -Stages script:mod/probe/first-aim.js:list,move,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:collect-1,script:mod/probe/sprint-facts.js:collect-2,script:mod/probe/sprint-facts.js:stop,leave,reenter,script:mod/probe/first-aim-2.js:give-sniper-boltaction:3,script:mod/probe/first-aim-2.js:state,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:collect-1,script:mod/probe/sprint-facts.js:collect-2,script:mod/probe/sprint-facts.js:stop,leave > logs\runner-sprintrifle1.out 2> logs\runner-sprintrifle1.err
echo %time% finished sprintrifle1 >> logs\series-extra.txt
if not exist logs\hands-off-sprintrifle1.txt (echo %time% sprintrifle1 did not start; the series stops >> logs\series-extra.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before firstaim1; the series stops >> logs\series-extra.txt & goto done)
echo %time% starting firstaim1 >> logs\series-extra.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.head.ps1 -Tag firstaim1 -Stages script:mod/probe/first-aim.js:list,script:mod/probe/first-aim.js:give-ar-heavy,script:mod/probe/first-aim.js:aimsoon-rifle:6,script:mod/probe/first-aim.js:collect,script:mod/probe/first-aim.js:collect-2,script:mod/probe/first-aim.js:collect-3,script:mod/probe/first-aim.js:collect-4,script:mod/probe/first-aim.js:snaps-1,script:mod/probe/first-aim.js:snaps-2,script:mod/probe/first-aim.js:dispose,leave,reenter,script:mod/probe/first-aim-2.js:give-sniper-boltaction:2,script:mod/probe/first-aim-2.js:aimsoon-sniper:6,script:mod/probe/first-aim-2.js:collect,script:mod/probe/first-aim-2.js:collect-2,script:mod/probe/first-aim-2.js:collect-3,script:mod/probe/first-aim-2.js:collect-4,script:mod/probe/first-aim-2.js:snaps-1,script:mod/probe/first-aim-2.js:snaps-2,script:mod/probe/first-aim-2.js:aim-again:6,script:mod/probe/first-aim-2.js:collect,script:mod/probe/first-aim-2.js:collect-2,script:mod/probe/first-aim-2.js:collect-3,script:mod/probe/first-aim-2.js:collect-4,script:mod/probe/first-aim-2.js:snaps-1,script:mod/probe/first-aim-2.js:snaps-2,script:mod/probe/first-aim-2.js:dispose,leave > logs\runner-firstaim1.out 2> logs\runner-firstaim1.err
echo %time% finished firstaim1 >> logs\series-extra.txt
if not exist logs\hands-off-firstaim1.txt (echo %time% firstaim1 did not start; the series stops >> logs\series-extra.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-extra.txt
