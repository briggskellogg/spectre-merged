@echo off
cd /d "%~dp0..\..\.."
echo block started %date% %time% > logs\block-timeslice.txt
git diff --quiet -- mod/configure-native-local.js
if errorlevel 1 (echo %time% mod/configure-native-local.js is already changed; the block stops >> logs\block-timeslice.txt & goto done)
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before tscontrol1; the block stops >> logs\block-timeslice.txt & goto done)
echo %time% starting tscontrol1 >> logs\block-timeslice.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag tscontrol1 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,move,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,aim,recoil,gate,hitsetup,leave,reenter,script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,gate,hitsetup,kitsthree,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,script:mod/probe/frame-cap.js:cap-120:2,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,leave > logs\runner-tscontrol1.out 2> logs\runner-tscontrol1.err
echo %time% finished tscontrol1 >> logs\block-timeslice.txt
if not exist logs\hands-off-tscontrol1.txt (echo %time% tscontrol1 did not start; the block stops >> logs\block-timeslice.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before timeslice1; the block stops >> logs\block-timeslice.txt & goto done)
git -c core.autocrlf=false apply tools\pending\v65-fixed-tick-movement-setup.patch >> logs\block-timeslice.txt 2>&1
if errorlevel 1 (echo %time% the patch did not apply; timeslice1 is skipped >> logs\block-timeslice.txt & goto done)
echo %time% patch applied >> logs\block-timeslice.txt
echo %time% starting timeslice1 >> logs\block-timeslice.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag timeslice1 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,move,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,aim,recoil,gate,hitsetup,leave,reenter,script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,gate,hitsetup,kitsthree,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,leave > logs\runner-timeslice1.out 2> logs\runner-timeslice1.err
echo %time% finished timeslice1 >> logs\block-timeslice.txt
git -c core.autocrlf=false apply -R tools\pending\v65-fixed-tick-movement-setup.patch >> logs\block-timeslice.txt 2>&1
if errorlevel 1 (echo %time% THE PATCH DID NOT COME OUT >> logs\block-timeslice.txt) else (echo %time% patch taken out >> logs\block-timeslice.txt)
:done
git diff --quiet -- mod/configure-native-local.js
if errorlevel 1 (echo %time% mod/configure-native-local.js differs from the committed file >> logs\block-timeslice.txt) else (echo %time% mod/configure-native-local.js is as committed >> logs\block-timeslice.txt)
echo %time% block finished >> logs\block-timeslice.txt
