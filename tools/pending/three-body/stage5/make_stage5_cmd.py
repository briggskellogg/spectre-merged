"""Make tools/pending/three-body/stage5/run-stage5.cmd from stage 3's command: the same guards, the same session
patch (stage3/session-runner.patch, the runner part only) and the same proofs; another tag, the stage list
(tools/read-three-body-stage5.py PLAN, the one list the reader reads replies by), the reader, the required files,
and the session copy of the step (the runner's script stage sends only files under mod/probe or mod/candidate).
Every replacement must match exactly the stated number of times. usage: make_stage5_cmd.py <project root>"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'run-stage3.cmd')
dst_dir = os.path.join(root, 'tools', 'pending', 'three-body', 'stage5')
spec = importlib.util.spec_from_file_location('stage5_reader', os.path.join(root, 'tools', 'read-three-body-stage5.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
stages = reader.STAGES
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\r\n' in text and '\n' not in text.replace('\r\n', ''), 'stage 3 command is not CRLF throughout'
text = text.replace('\r\n', '\n')


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 5: ONE unattended session, tag threebody5, on the staged test build v81, by stage 2\'s route',
    'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). On it one step:',
    'rem mod\\three-body-colours.js colours the puck\'s glow and effects in the colour of the body the puck will move and',
    'rem names the waiting bodies\' own markers alpha, beta, omega; three throws through the gate, one from each body.',
    'rem The runner sends script stages only from mod\\probe and mod\\candidate, so for this one session a copy of the step',
    'rem is put at mod\\candidate\\three-body-colours.js, checked byte for byte, and deleted again when the runner returns.',
    'rem The launcher and the readiness step are the ones kept in the live folder; only the runner is patched for this',
    'rem one session (stage 3\'s session-runner.patch) and the patch is taken out again afterwards; both steps are checked',
    'rem by the hashes of the runner, the launcher and the readiness step. Terms: terms.md here.',
    'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch and the step\'s copy out only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody3\n', 'set TAG=threebody5\n')
swap('set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n',
     'set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\nset STEPCOPY=mod\\candidate\\three-body-colours.js\n')
swap('-before-threebody3', '-before-threebody5')
swap(' tools\\read-three-body-stage3.py mod\\probe\\three-body-choice.js) do if not exist',
     ' tools\\read-three-body-stage5.py mod\\three-body-colours.js mod\\probe\\three-body-colour-read.js) do if not exist')
swap('rem git, for the patch only: from PATH, else the usual install.\n',
     'rem The session copy of the step must not be there already (an earlier try closed early): nothing is overwritten.\n'
     'if exist %STEPCOPY% (echo %time% !!!!! %STEPCOPY% IS THERE ALREADY, left by an earlier try or put there by someone else. Compare it with mod\\three-body-colours.js and delete it by hand. Nothing is changed and nothing is started >> %SERIES% & echo !!!!! %STEPCOPY% is there already; see %SERIES% & goto done)\n'
     'rem git, for the patch only: from PATH, else the usual install.\n')
swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js >> %SERIES%\n',
     'echo %time% session patch applied to tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js >> %SERIES%\n'
     'rem The step for this session only, where the runner\'s script stage can send it from. Deleted under :restore on every path.\n'
     'copy /y /b mod\\three-body-colours.js %STEPCOPY% > nul 2>> %SERIES% || (echo %time% the step could not be copied to %STEPCOPY%; nothing is started >> %SERIES% & goto restore)\n'
     '"%SystemRoot%\\System32\\fc.exe" /b mod\\three-body-colours.js %STEPCOPY% > nul || (echo %time% the copy of the step at %STEPCOPY% differs from mod\\three-body-colours.js; nothing is started >> %SERIES% & goto restore)\n'
     'echo %time% the step copied for this session to %STEPCOPY%, byte for byte as mod\\three-body-colours.js >> %SERIES%\n')
swap(':restore\n',
     ':restore\n'
     'rem The session copy of the step goes first, on every path after it may have been made.\n'
     'if exist %STEPCOPY% del /f %STEPCOPY%\n'
     'if exist %STEPCOPY% (echo %time% !!!!! THE SESSION COPY OF THE STEP COULD NOT BE DELETED: delete %STEPCOPY% by hand before any other session >> %SERIES% & echo !!!!! THE SESSION COPY OF THE STEP COULD NOT BE DELETED; see %SERIES%) else (echo %time% %STEPCOPY% is not there: the session copy of the step is gone >> %SERIES%)\n')
swap('" tools\\read-three-body-stage3.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage5.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for an outcome A to D with no line marked)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer C with no line marked)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
assert all(',' not in s and ' ' not in s for s in stages)
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody3' not in text, [l for l in text.split('\n') if 'threebody3' in l][:3]
assert 'three-body-choice' not in text
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
os.makedirs(dst_dir, exist_ok=True)
with io.open(os.path.join(dst_dir, 'run-stage5.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
scripts = sum(1 for s in stages if s.startswith('script:'))
print('written run-stage5.cmd: %d lines, longest %d characters, %d stages (%d script stages)' % (text.count('\n'), longest, len(stages), scripts))
