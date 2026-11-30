@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-sprintfacts2.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before sprintfacts2; the series stops >> logs\series-sprintfacts2.txt & goto done)
echo %time% starting sprintfacts2 >> logs\series-sprintfacts2.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag sprintfacts2 -Stages move,script:mod/probe/sprint-speed-facts.js:start,sprint,script:mod/probe/sprint-speed-facts.js:collect-0,script:mod/probe/sprint-speed-facts.js:collect-1,script:mod/probe/sprint-speed-facts.js:collect-2,script:mod/probe/sprint-speed-facts.js:stop,aim,script:mod/probe/sprint-speed-facts.js:start,sprint,script:mod/probe/sprint-speed-facts.js:collect-0,script:mod/probe/sprint-speed-facts.js:collect-1,script:mod/probe/sprint-speed-facts.js:collect-2,script:mod/probe/sprint-speed-facts.js:stop,leave > logs\runner-sprintfacts2.out 2> logs\runner-sprintfacts2.err
echo %time% finished sprintfacts2 >> logs\series-sprintfacts2.txt
if not exist logs\hands-off-sprintfacts2.txt (echo %time% sprintfacts2 did not start; the series stops >> logs\series-sprintfacts2.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-sprintfacts2.txt
