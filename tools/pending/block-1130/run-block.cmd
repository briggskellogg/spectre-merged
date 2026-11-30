@echo off
cd /d "%~dp0..\..\..\"
echo series started %date% %time% > logs\block-1130.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before rangefacts1; the series stops >> logs\block-1130.txt & goto done)
echo %time% starting rangefacts1 >> logs\block-1130.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag rangefacts1 -Stages gate,script:mod/probe/match-range-facts.js:read,script:mod/candidate/dummy-move-switch.js:start:11,script:mod/candidate/dummy-move-switch.js:collect,script:mod/candidate/dummy-move-switch.js:stop:4,script:mod/candidate/dummy-move-switch.js:collect,script:mod/candidate/other-body-ai-move.js:try:4,script:mod/candidate/other-body-ai-move.js:report,script:mod/candidate/other-body-ai-move.js:release,swap,swap,script:mod/probe/match-range-facts.js:read,leave > logs\runner-rangefacts1.out 2> logs\runner-rangefacts1.err
echo %time% finished rangefacts1 >> logs\block-1130.txt
if not exist logs\hands-off-rangefacts1.txt (echo %time% rangefacts1 did not start; the series stops >> logs\block-1130.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before matchload1; the series stops >> logs\block-1130.txt & goto done)
echo %time% starting matchload1 >> logs\block-1130.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag matchload1 -MatchExperiment -MatchTravel travel -MatchLoadSeconds 180 -MatchWatchSeconds 150 -MatchPictures series-6-25000-match > logs\runner-matchload1.out 2> logs\runner-matchload1.err
echo %time% finished matchload1 >> logs\block-1130.txt
if not exist logs\hands-off-matchload1.txt (echo %time% matchload1 did not start; the series stops >> logs\block-1130.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before postcheck1; the series stops >> logs\block-1130.txt & goto done)
echo %time% starting postcheck1 >> logs\block-1130.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag postcheck1 -Stages gate,hitsetup,leave > logs\runner-postcheck1.out 2> logs\runner-postcheck1.err
echo %time% finished postcheck1 >> logs\block-1130.txt
if not exist logs\hands-off-postcheck1.txt (echo %time% postcheck1 did not start; the series stops >> logs\block-1130.txt & goto done)
timeout /t 8 /nobreak > nul
:done
echo %time% series finished >> logs\block-1130.txt
