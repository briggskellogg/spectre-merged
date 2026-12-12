"""Make tools/pending/three-body/store/session.patch and run-store1.cmd (session store1), or check them.

The session reads what the game's store shows with three bodies (mod/probe/store-facts.js, mod/probe/store-menu.js),
by stage 10's route with the paint step in the three-body start. The live launcher (tools/start-merged.ps1, read here,
read only) must already name the paint step and the small step (the state stage 10's change was kept in, "kept"):
the session patch is then stage 3's session-runner.patch alone (the runner's -ThreeBodies and 'threebody' stage),
applied for this session only. In any other launcher state nothing is written.

The launcher's key-step line is NOT checked (another stage may change it today): the command keeps no guard on it,
and nothing here depends on it. The launcher's hash is taken by the command at run time, before the patch and after
it is taken out, and compared; it is not written into anything here.

run-store1.cmd, from stage 10's command (../stage10/run-stage10.cmd, made by its generator, read only): every guard
of it kept (the refusal of a second start and of a running game, the required files, the refusal of a copy of either
setup step under mod\\candidate, the ready folder, the patch-in and patch-out proof by the hashes of the runner, the
launcher and the readiness step, the settings backup and checks, the mod\\candidate and runtime\\puck-textures listings
before and after, the root file's lines, the setup watch, the copies of the readiness reply, the setup result and the
bridge log) but the launcher's key-step line; the turns for the kept state as stage 11's generator makes them. Changed:
the tag, the header, the patch, the required files (the two store probes and the store reader in; the probes and the
reader stage 10 used and this session does not, out), the colours guard alone in place of the key-and-colours guard,
the stage list (tools/read-store1.py PLAN, checked here), the reader and its exit sentence; added: the series line of
the launcher state it was made for.

Asserted on the plan: one range entry and no 'leave' (the buy menu is never closed: its OnExit calls the save game's
SaveIfDirty, bundle 117145; the runner's end closes the client); no word close-buy; the sponsor menu opened and closed
before the gate, the buy menu opened once after it, before the trials, and nothing opens a screen after it; the
trials last, in the order make, give, pair, each once; every reading's pages together and in order; the pictures of
the read answer before the first trial; the command's longest line under 8,000 characters (cmd.exe cuts at 8,191).
Every replacement must match exactly the stated number of times.

usage: python make_store1_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same."""
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'store1'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'store')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage10', 'run-stage10.cmd')
spec = importlib.util.spec_from_file_location('store1_reader', os.path.join(root, 'tools', 'read-store1.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher = handle.read().decode('utf-8', 'replace')
names_paint = "@('mod/candidate/three-body-puck-paint.js'," in launcher
names_root = 'three-body-paint-root' in launcher
if not (names_paint and names_root):
    sys.exit("STOPPED, nothing written: the live launcher does not name both the paint step in @('mod/candidate/three-body-puck-paint.js', "
             'and the small step; this generator makes the command for that state only')
if "@('mod/three-body-colours.js'," not in launcher:
    sys.exit('STOPPED, nothing written: the live launcher does not put the colours step into the setup')

# ---- 1. the session patch: stage 3's runner patch alone
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
with open(RUNNER_PATCH, 'rb') as handle:
    patch = handle.read()
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n') and patch.count(b'diff --git ') == 1

# ---- 2. the plan
stages = reader.STAGES
SF, SM, S = reader.SF, reader.SM, reader.S
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle', 'gate'])
assert stages[0] == 'threebody' and stages[-1] == 'threebody' and stages.count('gate') == 1 and 'leave' not in stages and 'reenter' not in stages
assert not [s for s in numbered if s.split(':')[1] not in ('mod/probe/store-facts.js', 'mod/probe/store-menu.js', 'mod/probe/screen-shot.js', 'mod/probe/three-body-facts.js')]
menu_words = [s.split(':')[2] for s in stages if s.startswith(SM)]
assert 'close-buy' not in menu_words
assert set(menu_words) <= set(['state', 'open-buy', 'tab-sidearm', 'tab-primary', 'open-sponsor', 'close-sponsor', 'trial-make', 'trial-give', 'trial-pair'] +
                              ['%s-%d' % (k, n) for k in ('buy-parts', 'buy-brief', 'sponsor-parts') for n in range(1, 21)]), sorted(set(menu_words))
idx = lambda w: [i for i, s in enumerate(stages) if s.startswith(SM + w)]
for w in ('open-sponsor', 'close-sponsor', 'open-buy', 'tab-sidearm', 'tab-primary', 'trial-make', 'trial-give', 'trial-pair'):
    assert len(idx(w)) == 1, w
i_gate = stages.index('gate')
assert idx('open-sponsor')[0] < idx('close-sponsor')[0] < i_gate < idx('open-buy')[0] < idx('tab-sidearm')[0] < idx('tab-primary')[0] < idx('trial-make')[0] < idx('trial-give')[0] < idx('trial-pair')[0]
# The sponsor menu's parts only while it is open; the buy menu's only after it is open.
assert all(idx('open-sponsor')[0] < i < idx('close-sponsor')[0] for i in idx('sponsor-parts-'))
assert all(i > idx('open-buy')[0] for i in idx('buy-parts-') + idx('buy-brief-'))
# The trials last: nothing but readings, pictures and the end after the first; the read answer ends before it.
assert reader.FIRST_TRIAL == idx('trial-make')[0] and reader.R_PLAN == reader.PLAN[:reader.FIRST_TRIAL]
assert all(s.startswith(SF) or s.startswith(SM + 'trial-') or s.startswith(SM + 'buy-brief-') or s.startswith(S) or s == 'threebody' for s in stages[reader.FIRST_TRIAL:])
# Every reading's pages together and in order.
ROLES = [r for _, r in reader.PLAN]
for label, roles, kind in reader.groups():
    pos = [ROLES.index(r) for r in roles]
    assert pos == list(range(pos[0], pos[0] + len(roles))), label
# The pictures of the read answer before the first trial, the picture list read right before it.
assert reader.R_SHOTS == ['nomenu1', 'sponsor', 'nomenu2', 'buy-primary', 'buy-sidearm'] and stages[reader.FIRST_TRIAL - 1] == S + 'state'
assert reader.SHOTS == reader.R_SHOTS + ['give', 'pair']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 10 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

MADE_FOR = reader.MADE_FOR
REQUIRED_OLD = ('for %%F in (%PATCH% tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
                'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-puck-key.js mod\\three-body-colours.js '
                'mod\\candidate\\three-body-puck-paint.js runtime\\puck-textures\\ready\\alpha\\T_DualityPuck_BCL.png runtime\\puck-textures\\ready\\beta\\T_DualityPuck_BCL.png '
                'runtime\\puck-textures\\ready\\omega\\T_DualityPuck_BCL.png mod\\probe\\three-body-facts.js mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js '
                'mod\\probe\\three-body-puck-textures.js mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\check-puck-textures.py tools\\read-three-body-stage1.py '
                'tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-three-body-stage10.py)')
REQUIRED_NEW = ('for %%F in (%PATCH% tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
                'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-colours.js '
                'mod\\candidate\\three-body-puck-paint.js runtime\\puck-textures\\ready\\alpha\\T_DualityPuck_BCL.png runtime\\puck-textures\\ready\\beta\\T_DualityPuck_BCL.png '
                'runtime\\puck-textures\\ready\\omega\\T_DualityPuck_BCL.png mod\\probe\\three-body-facts.js mod\\probe\\store-facts.js mod\\probe\\store-menu.js '
                'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\read-three-body-stage1.py '
                'tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-store1.py)')
HEADER = ['@echo off',
          'rem Three bodies, the store: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step',
          'rem installed by the three-body start\'s own setup. Made for: ' + MADE_FOR + '.',
          'rem The session patch is stage 3\'s session-runner.patch alone (the launcher already holds stage 10\'s change), applied',
          'rem for this session only and taken out afterwards (the runner, the launcher and the readiness step checked by their',
          'rem hashes). The launcher\'s key-step line is not checked: another stage may change it.',
          'rem The probes mod\\probe\\store-facts.js and mod\\probe\\store-menu.js read the bodies, their guns, the money, the',
          'rem catalog, the sponsors and the HUD\'s store; the sponsor menu is opened, read, pictured and closed by its own key\'s',
          'rem routine; the throw through the gate puts another body in control; the buy menu is opened by its key\'s routine,',
          'rem read and pictured on both tabs, and NEVER closed (closing it runs the save game\'s SaveIfDirty). Then, last, three',
          'rem trials: a body panel and a gun button made and let go; one gun given to omega; one purchase of a pair.',
          'rem The session ends without leaving the range: the runner closes the client. Terms: terms.md here.',
          'rem Made by make_store1_cmd.py from ..\\stage10\\run-stage10.cmd.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody10\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage10\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\store\\session.patch\n')
swap('-before-threebody10 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap('echo ===== series started %date% %time% =====>> %SERIES%\n',
     'echo ===== series started %date% %time% =====>> %SERIES%\n'
     'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
lines = text.split('\n')
keyguard = [l for l in lines if l.startswith('"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/three-body-puck-key.js\',"')]
assert len(keyguard) == 1
swap('rem The live launcher must put both steps into the setup\'s step list itself (this session sends no step). Read only.\n' + keyguard[0] + '\n',
     'rem The live launcher must put the colours step into the setup\'s step list itself (this session sends no step). Its key-step line\n'
     'rem is not checked: another stage may change it, and this session sends nothing to a key step. Read only.\n'
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1 > nul && (echo %time% the live launcher puts '
     'mod/three-body-colours.js into the setup\'s step list ^(its key-step line is not checked^) >> %SERIES%) || (echo %time% !!!!! the live launcher does not put '
     'mod/three-body-colours.js into the setup\'s step list ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the live launcher does not put '
     'the colours step; see %SERIES% & goto done)\n')
NOT_NAMED_REM = 'rem The live launcher must not name the paint step before the session: the session patch puts it in for this session only. Read only.\n'
lines = text.split('\n')
refuse = [l for l in lines if l.startswith('"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES')]
patched = [l for l in lines if 'the patched launcher names the paint step and the small step' in l and l.startswith('"%SystemRoot%')]
after = [l for l in lines if l.startswith('"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! after the session')]
assert len(refuse) == len(patched) == len(after) == 1
NAMED = ('"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && '
         '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-paint-root" tools\\start-merged.ps1 > nul')
swap(NOT_NAMED_REM + refuse[0] + '\n',
     'rem The live launcher must name the paint step and the small step (this command was made so: the setup installs them). Read only.\n'
     + NAMED + ' && (echo %time% the live launcher names the paint step and the small step >> %SERIES%) || '
     '(echo %time% !!!!! the live launcher does NOT name the paint step and the small step ^(tools\\start-merged.ps1^): this command was made for a launcher that names '
     'them; nothing is started >> %SERIES% & echo !!!!! the live launcher does not name the paint step; see %SERIES% & goto done)\n')
swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 >> %SERIES%\n'
     'rem The patched launcher must name the paint step and the small step now (the setup installs them). Read only.\n' + patched[0] + '\n',
     'echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%\n')
swap('rem After the session the launcher must not name the paint step (the patch is out). Read only.\n' + after[0] + '\n',
     'rem After the session the live launcher must still name the paint step and the small step (the patch held the runner only). Read only.\n'
     + NAMED + ' && (echo %time% after the session the live launcher names the paint step and the small step >> %SERIES%) || '
     '(echo %time% !!!!! after the session the live launcher does NOT name the paint step and the small step ^(tools\\start-merged.ps1^) >> %SERIES% '
     '& echo !!!!! after the session the live launcher does not name the paint step; see %SERIES%)\n')
swap('the session patch does not fit tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js as they are now',
     'the session patch does not fit tools\\run-hands-off-session.ps1 as it is now')
swap('THE SESSION PATCH IS ALREADY IN the runner and the launcher,', 'THE SESSION PATCH IS ALREADY IN the runner,')
swap('" tools\\read-three-body-stage10.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-store1.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)',
     '(readings in logs\\%TAG%-readings.txt; 0 only when R is complete; the trials are judged apart)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody10' not in text, [l for l in text.split('\n') if 'threebody10' in l][:3]
assert 'read-three-body-stage10.py' not in text and 'stage10\\session.patch' not in text and "/c:\"@('mod/three-body-puck-key.js'," not in text
# The guards of the stage 10 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\store\\session.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n', 'mod\\probe\\store-facts.js mod\\probe\\store-menu.js'):
    assert kept in text, kept
assert 'the patched launcher' not in text and 'does not name the paint step >>' not in text and text.count(NAMED) == 2
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'the live launcher puts mod/three-body-colours.js', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not',
                             'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%', 'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    row = max(text.split('\n'), key=len)
    sys.exit('STOPPED, nothing written: line %d of the command is %d characters, over %d (cmd.exe cuts a line at 8,191): %s ... %s'
             % (text.split('\n').index(row) + 1, longest, LIMIT, row[:60], row[-60:]))
command = text.replace('\n', '\r\n').encode('ascii')
waits = sum(5 for s in stages if s == 'idle') + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
r_numbered = [s for s, _ in reader.R_PLAN if s.startswith('script:')]
summary = ('launcher state kept; session.patch %d bytes; run-store1.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d of them '
           'before the first trial; %d pictures, %d of them before the first trial); the runner\'s own waits %d s'
           % (len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(r_numbered), len(reader.SHOTS), len(reader.R_SHOTS), waits))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-store1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-store1.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-store1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
