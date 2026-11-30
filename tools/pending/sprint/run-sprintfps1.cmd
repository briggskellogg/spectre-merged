@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-sprintfps1.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before sprintfps1; the series stops >> logs\series-sprintfps1.txt & goto done)
echo %time% starting sprintfps1 >> logs\series-sprintfps1.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.head.ps1 -Tag sprintfps1 -Stages move,script:mod/probe/frame-cap.js:cap-120:2,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,script:mod/probe/frame-cap.js:cap-160:2,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,script:mod/probe/frame-cap.js:cap-180:2,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,script:mod/probe/frame-cap.js:cap-240:2,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,leave > logs\runner-sprintfps1.out 2> logs\runner-sprintfps1.err
echo %time% finished sprintfps1 >> logs\series-sprintfps1.txt
if not exist logs\hands-off-sprintfps1.txt (echo %time% sprintfps1 did not start; the series stops >> logs\series-sprintfps1.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-sprintfps1.txt
