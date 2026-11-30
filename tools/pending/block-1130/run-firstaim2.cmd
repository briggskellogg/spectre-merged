@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\series-firstaim2.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before firstaim2; the series stops >> logs\series-firstaim2.txt & goto done)
echo %time% starting firstaim2 >> logs\series-firstaim2.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.head.ps1 -Tag firstaim2 -Stages script:mod/probe/frame-cap.js:cap-160:2,script:mod/probe/first-aim.js:list,script:mod/probe/first-aim.js:give-ar-heavy,script:mod/probe/first-aim.js:aimsoon-rifle:6,script:mod/probe/first-aim.js:collect,script:mod/probe/first-aim.js:collect-2,script:mod/probe/first-aim.js:collect-3,script:mod/probe/first-aim.js:collect-4,script:mod/probe/first-aim.js:snaps-1,script:mod/probe/first-aim.js:snaps-2,script:mod/probe/first-aim.js:dispose,leave,reenter,script:mod/probe/frame-cap.js:cap-160:2,script:mod/probe/first-aim-2.js:give-sniper-boltaction:2,script:mod/probe/first-aim-2.js:aimsoon-sniper:6,script:mod/probe/first-aim-2.js:collect,script:mod/probe/first-aim-2.js:collect-2,script:mod/probe/first-aim-2.js:collect-3,script:mod/probe/first-aim-2.js:collect-4,script:mod/probe/first-aim-2.js:snaps-1,script:mod/probe/first-aim-2.js:snaps-2,script:mod/probe/first-aim-2.js:aim-again:6,script:mod/probe/first-aim-2.js:collect,script:mod/probe/first-aim-2.js:collect-2,script:mod/probe/first-aim-2.js:collect-3,script:mod/probe/first-aim-2.js:collect-4,script:mod/probe/first-aim-2.js:snaps-1,script:mod/probe/first-aim-2.js:snaps-2,script:mod/probe/first-aim-2.js:dispose,leave > logs\runner-firstaim2.out 2> logs\runner-firstaim2.err
echo %time% finished firstaim2 >> logs\series-firstaim2.txt
if not exist logs\hands-off-firstaim2.txt (echo %time% firstaim2 did not start; the series stops >> logs\series-firstaim2.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\series-firstaim2.txt
