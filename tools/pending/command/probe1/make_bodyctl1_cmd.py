"""Make tools/pending/command/probe1/session.patch and run-bodyctl1.cmd (session bodyctl1), or check them.

The session asks whether a body the player is not in can be made to move, look and shoot by the game's own AI
controller (mod/probe/body-control.js), in the three-body range, by the route of the store session store1 (the staged
test build v81, the launcher's in-game setup with the travel word, ONE range entry, no 'leave'). Terms: terms.md here.

The live launcher (tools/start-merged.ps1, read here, read only) must name the paint step, the small step and the
colours step, as for store1; in any other state nothing is written. Its key-step line is not checked (another stage
may change it; this session sends nothing to a key step). The session patch is stage 3's session-runner.patch alone
(the runner's -ThreeBodies and 'threebody' stage), byte for byte, applied for this session only.

run-bodyctl1.cmd is made from ../../three-body/store/run-store1.cmd (read only), every guard of it kept (the refusal
of a second start and of a running game, the required files, the refusal of a copy of either setup step under
mod\\candidate, the launcher guards, the ready folder, the patch-in and patch-out proof by the hashes of the runner,
the launcher and the readiness step, the settings backup and checks, the mod\\candidate and runtime\\puck-textures
listings before and after, the root file's lines, the setup watch, the copies of the readiness reply, the setup result
and the bridge log). Changed: the header, the tag, the patch's path, the required files, the stage list
(tools/read-bodyctl1.py PLAN, checked here), the reader and its exit sentence. Every replacement must match exactly the
stated number of times.

Asserted on the plan: one range entry, no 'leave', no 'gate', no 'reenter'; the probe's words in the order of the
terms (facts first; the three move trials, each followed by its report; the hold before look and shoot and unhold;
release after unhold and before every swap and the puck; final last of the probe); the runner's wait after a move
longer than the trial's 3 s; the hold's words inside the hold's own deadline of 40 s by the runner's waits and a
round trip of at most 2 s a script stage; a picture after each trial; the command's longest line under 8,000
characters (cmd.exe cuts at 8,191).

usage: python make_bodyctl1_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same."""
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'bodyctl1'
here = os.path.join(root, 'tools', 'pending', 'command', 'probe1')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'store', 'run-store1.cmd')
spec = importlib.util.spec_from_file_location('bodyctl1_reader', os.path.join(root, 'tools', 'read-bodyctl1.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher = handle.read().decode('utf-8', 'replace')
if not ("@('mod/candidate/three-body-puck-paint.js'," in launcher and 'three-body-paint-root' in launcher and "@('mod/three-body-colours.js'," in launcher):
    sys.exit('STOPPED, nothing written: the live launcher does not name the paint step, the small step and the colours step; '
             'this generator makes the command for that state only')

# ---- 1. the session patch: stage 3's runner patch alone
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    patch = handle.read()
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n') and patch.count(b'diff --git ') == 1

# ---- 2. the plan
stages = reader.STAGES
B, S = reader.B, reader.S
numbered = [s for s in stages if s.startswith('script:')]
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
    assert q[1] in ('mod/probe/body-control.js', 'mod/probe/screen-shot.js'), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle'])
assert stages[0] == 'threebody' and stages[-1] == 'threebody' and stages.count('threebody') == 2
words = [s.split(':')[2] for s in stages if s.startswith(B)]
assert len(words) == len(set(words)), 'every word of the probe once'
pos = {w: i for i, w in enumerate(words)}
order = ['facts', 'move-a', 'report-a', 'move-b', 'report-b', 'move-c', 'report-c', 'hold', 'look', 'report-d', 'shoot', 'report-e', 'unhold',
         'release', 'who-1', 'swap-1', 'report-swap-1', 'who-2', 'swap-2', 'report-swap-2', 'who-3', 'puck', 'report-puck', 'who-4', 'final']
assert words == order, words
waits = {s.split(':')[2]: int(s.split(':')[3]) for s in stages if s.startswith(B) and len(s.split(':')) == 4}
assert all(waits.get('move-' + t, 0) >= 4 for t in 'abc'), 'the wait after a move longer than its 3 s'
assert waits.get('look', 0) >= 3 and waits.get('shoot', 0) >= 3 and waits.get('swap-1', 0) >= 4 and waits.get('swap-2', 0) >= 4 and waits.get('puck', 0) >= 6
i_hold, i_unhold = stages.index(B + 'hold:1'), stages.index(B + 'unhold:1')
held = stages[i_hold:i_unhold + 1]
held_wait = sum(int(s.split(':')[3]) for s in held if s.startswith('script:') and len(s.split(':')) == 4)
held_trips = sum(1 for s in held if s.startswith('script:'))
assert held_wait + 2 * held_trips < 40, ('the hold may outlast its deadline', held_wait, held_trips)
for t in 'abc':
    assert stages[stages.index(B + 'report-' + t) + 1] == S + 'shot-%s:1' % t
assert reader.SHOTS == ['shot-start', 'shot-a', 'shot-b', 'shot-c', 'shot-hold', 'shot-d', 'shot-e', 'shot-release', 'shot-swap-1', 'shot-swap-2', 'shot-puck']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store1 command is not CRLF throughout'
text = original.replace('\r\n', '\n')
REQUIRED_OLD = ('for %%F in (%PATCH% tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
                'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-colours.js '
                'mod\\candidate\\three-body-puck-paint.js runtime\\puck-textures\\ready\\alpha\\T_DualityPuck_BCL.png runtime\\puck-textures\\ready\\beta\\T_DualityPuck_BCL.png '
                'runtime\\puck-textures\\ready\\omega\\T_DualityPuck_BCL.png mod\\probe\\three-body-facts.js mod\\probe\\store-facts.js mod\\probe\\store-menu.js '
                'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\read-three-body-stage1.py '
                'tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-store1.py)')
REQUIRED_NEW = ('for %%F in (%PATCH% tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
                'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-colours.js '
                'mod\\candidate\\three-body-puck-paint.js mod\\candidate\\three-body-puck-key-2.js runtime\\puck-textures\\ready\\alpha\\T_DualityPuck_BCL.png '
                'runtime\\puck-textures\\ready\\beta\\T_DualityPuck_BCL.png runtime\\puck-textures\\ready\\omega\\T_DualityPuck_BCL.png '
                'mod\\probe\\body-control.js mod\\probe\\screen-shot.js tools\\read-bodyctl1.py)')
HEADER = ['@echo off',
          'rem Body control: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by the store session\'s route (the',
          'rem launcher\'s in-game setup with the travel word; the launch target stays v68), ONE three-body range entry, no leave.',
          'rem The session patch is stage 3\'s session-runner.patch alone (the runner\'s -ThreeBodies and \'threebody\' stage), applied for',
          'rem this session only and taken out afterwards (the runner, the launcher and the readiness step checked by their hashes).',
          'rem The probe mod\\probe\\body-control.js: the game\'s AI controller (the range dummy\'s own class, one for the session) takes',
          'rem beta, asks one move, lets go (A); the same at role 3, put back (B); on omega in the way that moved (C); holds beta for a',
          'rem look at the dummy (D), one shot by the bot shot routine (E) and the reads of whose state the body has (F); lets go and',
          'rem removes the controller; then two swaps and one puck throw by the game\'s own inputs, each followed by who holds which',
          'rem body; then the end state against the start. It takes over the view and the inputs: never with a player at the controls.',
          'rem The session ends without leaving the range: the runner closes the client. Terms: terms.md here.',
          'rem Made by make_bodyctl1_cmd.py from ..\\..\\three-body\\store\\run-store1.cmd.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store1\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session.patch\n', 'set PATCH=tools\\pending\\command\\probe1\\session.patch\n')
swap('-before-store1 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap('" tools\\read-store1.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-bodyctl1.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only when R is complete; the trials are judged apart)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for ANSWER Y)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
code = '\n'.join(l for l in text.split('\n') if not l.startswith('rem '))
assert 'store1' not in code and 'store-facts' not in code and 'store-menu' not in code, [l for l in code.split('\n') if 'store1' in l or 'store-' in l][:3]
# The guards of the store1 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\command\\probe1\\session.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'mod\\probe\\body-control.js mod\\probe\\screen-shot.js tools\\read-bodyctl1.py)',
             '/c:"three-body-paint-root" tools\\start-merged.ps1'):
    assert kept in text, kept
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
runner_line = [l for l in text.split('\n') if '-File tools\\run-hands-off-session.ps1 -Tag' in l][0]
assert all(' %s' % f not in runner_line for f in ('-Force', '-Visible', '-Overwrite', '-KeepOpen', '-DirectRange')), 'a runner switch the rules forbid'
o = [text.index(x) for x in ('echo ===== series started', 'the live launcher puts mod/three-body-colours.js', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not',
                             'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%', 'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    sys.exit('STOPPED, nothing written: the longest line of the command is %d characters, over %d' % (longest, LIMIT))
command = text.replace('\n', '\r\n').encode('ascii')
total_wait = sum(5 for s in stages if s == 'idle') + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
summary = ('session.patch %d bytes; run-bodyctl1.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d pictures); '
           'the runner\'s own waits %d s; the hold %d s of waits in %d script stages'
           % (len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(reader.SHOTS), total_wait, held_wait, held_trips))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-bodyctl1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-bodyctl1.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-bodyctl1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
