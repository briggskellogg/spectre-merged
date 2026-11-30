@echo off
cd /d "%~dp0..\..\.."
echo block started %date% %time% > logs\block-1129.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before sprint1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting sprint1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag sprint1 -Stages move,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:collect-1,script:mod/probe/sprint-facts.js:collect-2,script:mod/probe/sprint-facts.js:stop,aim,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:collect-1,script:mod/probe/sprint-facts.js:collect-2,script:mod/probe/sprint-facts.js:stop,leave > logs\runner-sprint1.out 2> logs\runner-sprint1.err
echo %time% finished sprint1 >> logs\block-1129.txt
if not exist logs\hands-off-sprint1.txt (echo %time% sprint1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before deathfacts1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting deathfacts1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathfacts1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,deathstatus,overlapcensus,leave > logs\runner-deathfacts1.out 2> logs\runner-deathfacts1.err
echo %time% finished deathfacts1 >> logs\block-1129.txt
if not exist logs\hands-off-deathfacts1.txt (echo %time% deathfacts1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before deathpics1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting deathpics1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathpics1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/probe/death-pictures.js:start:6,hitsetup,script:mod/probe/death-pictures.js:state,script:mod/probe/death-pictures.js:stop,deathstatus,overlapcensus,leave > logs\runner-deathpics1.out 2> logs\runner-deathpics1.err
echo %time% finished deathpics1 >> logs\block-1129.txt
if not exist logs\hands-off-deathpics1.txt (echo %time% deathpics1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before killfacts1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting killfacts1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag killfacts1 -Stages gate,script:mod/probe/kill-facts.js:read,script:mod/probe/kill-facts.js:arm,hitsetup,script:mod/probe/kill-facts.js:read:3,script:mod/probe/kill-facts.js:read,script:mod/probe/kill-facts.js:report,script:mod/probe/kill-facts.js:stop,leave > logs\runner-killfacts1.out 2> logs\runner-killfacts1.err
echo %time% finished killfacts1 >> logs\block-1129.txt
if not exist logs\hands-off-killfacts1.txt (echo %time% killfacts1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before deathshow1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting deathshow1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathshow1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/dummy-client-copy.js:install-at-death,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/dummy-client-copy.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/dummy-client-copy.js:remove,deathstatus,overlapcensus,leave > logs\runner-deathshow1.out 2> logs\runner-deathshow1.err
echo %time% finished deathshow1 >> logs\block-1129.txt
if not exist logs\hands-off-deathshow1.txt (echo %time% deathshow1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before deathshow2; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting deathshow2 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathshow2 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/dummy-client-copy.js:install-from-start,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/dummy-client-copy.js:report,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/dummy-client-copy.js:remove,deathstatus,overlapcensus,leave > logs\runner-deathshow2.out 2> logs\runner-deathshow2.err
echo %time% finished deathshow2 >> logs\block-1129.txt
if not exist logs\hands-off-deathshow2.txt (echo %time% deathshow2 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before flinch1; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting flinch1 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag flinch1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/dummy-flinch.js:install,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/candidate/dummy-flinch.js:report,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/dummy-flinch.js:remove,deathstatus,overlapcensus,leave > logs\runner-flinch1.out 2> logs\runner-flinch1.err
echo %time% finished flinch1 >> logs\block-1129.txt
if not exist logs\hands-off-flinch1.txt (echo %time% flinch1 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before flinch2; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting flinch2 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag flinch2 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/dummy-client-copy.js:install-from-start,script:mod/candidate/dummy-flinch.js:install,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/candidate/dummy-flinch.js:report,script:mod/probe/hit-reaction-watch.js:stop,script:mod/candidate/dummy-flinch.js:remove,script:mod/candidate/dummy-client-copy.js:report,script:mod/candidate/dummy-client-copy.js:remove,deathstatus,overlapcensus,leave > logs\runner-flinch2.out 2> logs\runner-flinch2.err
echo %time% finished flinch2 >> logs\block-1129.txt
if not exist logs\hands-off-flinch2.txt (echo %time% flinch2 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
git -c core.autocrlf=false apply tools\pending\v65-actor-state-machines-setup.patch >> logs\block-1129.txt 2>&1
if errorlevel 1 (echo %time% the patch did not apply; the runs that need it are skipped >> logs\block-1129.txt & goto done)
echo %time% patch applied >> logs\block-1129.txt
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before asmsetup2; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting asmsetup2 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag asmsetup2 -MasterVolume 0.15 -Kits AugmentedReality,Momentum,Kit8 -KitPass setup -Stages gate,hitsetup,script:mod/probe/actor-machine-watch.js:start,script:mod/probe/sound-names.js:start,kits,script:mod/probe/actor-machine-watch.js:report:20,script:mod/candidate/actor-state-machines.js:report,script:mod/probe/actor-machine-watch.js:collect,script:mod/probe/sound-names.js:stop,script:mod/probe/actor-machine-watch.js:stop,script:mod/probe/machine-scan-cost.js:measure,soundsreport,overlapcensus,leave,reenter,gate,hitsetup,script:mod/candidate/actor-state-machines.js:report,script:mod/probe/machine-scan-cost.js:measure,soundsreport,overlapcensus,leave > logs\runner-asmsetup2.out 2> logs\runner-asmsetup2.err
echo %time% finished asmsetup2 >> logs\block-1129.txt
if not exist logs\hands-off-asmsetup2.txt (echo %time% asmsetup2 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before asmrecon2; the block stops >> logs\block-1129.txt & goto done)
echo %time% starting asmrecon2 >> logs\block-1129.txt
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag asmrecon2 -MasterVolume 0.15 -Kits Recon -KitPass asm -Stages gate,hitsetup,script:mod/probe/actor-machine-watch.js:start,script:mod/probe/sound-names.js:start,script:mod/probe/sound-capture.js:start-a:1,kits,script:mod/probe/actor-machine-watch.js:report:6,script:mod/probe/actor-machine-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/sound-names.js:stop,script:mod/probe/actor-machine-watch.js:stop,soundsreport,leave,reenter,gate,hitsetup,script:mod/candidate/actor-state-machines.js:install-glare-burst,script:mod/probe/actor-machine-watch.js:start,script:mod/probe/sound-names.js:start,script:mod/probe/sound-capture.js:start-b:1,kits,script:mod/probe/actor-machine-watch.js:report:6,script:mod/candidate/actor-state-machines.js:report,script:mod/probe/actor-machine-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/sound-names.js:stop,script:mod/probe/actor-machine-watch.js:stop,soundsreport,script:mod/candidate/actor-state-machines.js:remove,leave > logs\runner-asmrecon2.out 2> logs\runner-asmrecon2.err
echo %time% finished asmrecon2 >> logs\block-1129.txt
if not exist logs\hands-off-asmrecon2.txt (echo %time% asmrecon2 did not start; the block stops >> logs\block-1129.txt & goto done)
timeout /t 8 /nobreak > nul
:done
git -c core.autocrlf=false apply -R --check tools\pending\v65-actor-state-machines-setup.patch > nul 2>&1 && (git -c core.autocrlf=false apply -R tools\pending\v65-actor-state-machines-setup.patch >> logs\block-1129.txt 2>&1 & echo %time% patch taken out >> logs\block-1129.txt)
echo %time% block finished >> logs\block-1129.txt
