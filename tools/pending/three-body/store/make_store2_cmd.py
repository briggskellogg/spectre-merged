"""Make tools/pending/three-body/store/session2.patch and run-store2.cmd (session store2), or check them.

The session: the store probe's second short session (mod/probe/store-menu-2.js; the hud pages of mod/probe/store-facts.js),
by store1's route, ONE range entry, no gate, no leave. The live launcher (tools/start-merged.ps1, read here, read only)
must be in the state of 2026-12-11 19:20: git blob e3e344d, naming the paint step, the small step and the candidate key
step mod/candidate/three-body-puck-key-2.js with its check text "check":"three-body-puck-key:3:cancel:installed", and no
longer version 1 (mod/three-body-puck-key.js). In any other state nothing is written.

session2.patch is store1's session.patch byte for byte (stage 3's session-runner.patch alone: the runner's -ThreeBodies
and 'threebody' stage), applied for this session only and taken out afterwards.

run-store2.cmd, from store1's command (run-store1.cmd here, made by make_store1_cmd.py, read only): every guard of it
kept (the refusal of a second start and of a running game, the required files, the refusal of a copy of either setup
step under mod\\candidate, the colours step and the paint step in the live launcher, the ready folder, the patch-in and
patch-out proof by the hashes of the runner, the launcher and the readiness step, the settings backup and checks, the
mod\\candidate and runtime\\puck-textures listings before and after, the root file's lines, the setup watch, the copies of
the readiness reply, the setup result and the bridge log). Changed: the tag, the header, the patch's name, the series
line of the launcher state it was made for, the required files (the probe version 2, the candidate key step and the
store2 reader in; the probe version 1, the gate's probe and the store1 reader out), the stage list (tools/read-store2.py
PLAN, checked here), the reader and its exit sentence. Added: before the session, the live launcher's git blob (the
full id, by git hash-object with core.autocrlf=false: the bytes as they are), the candidate key step with its check
text, and no version 1 (else nothing starts); after the session, the candidate key step with its check text and the
blob again (said in the series file; the patch holds the runner only, so the launcher must not change).

Asserted on the plan: one range entry, no gate, no leave, no reenter (the buy menu is never closed: its OnExit calls
the save game's SaveIfDirty, bundle 117136-117146; the runner's end closes the client); no word close-buy, no sponsor
word, no tab word; the buy menu opened once, before the trials; its brief reading's pages together right after it;
store-facts only its hud pages; the trials last, in the order give, pair, place-add, place-read, place-remove,
place-check, each once; a picture between place-read and place-remove; after place-check only a picture, the picture
list and the end; the command's longest line under 8,000 characters (cmd.exe cuts at 8,191). Every replacement must
match exactly the stated number of times.

usage: python make_store2_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same (so the files are what this generator makes for the launcher as it is now)."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'store2'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'store')
src = os.path.join(here, 'run-store1.cmd')
spec = importlib.util.spec_from_file_location('store2_reader', os.path.join(root, 'tools', 'read-store2.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
BLOB_PREFIX = 'e3e344d'

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher_bytes = handle.read()
launcher = launcher_bytes.decode('utf-8', 'replace')
blob = hashlib.sha1(b'blob %d\0' % len(launcher_bytes) + launcher_bytes).hexdigest()
state = {'blob e3e344d': blob.startswith(BLOB_PREFIX),
         'the paint step': "@('mod/candidate/three-body-puck-paint.js'," in launcher,
         'the small step': 'three-body-paint-root' in launcher,
         'the colours step': "@('mod/three-body-colours.js'," in launcher,
         'the candidate key step with its check text': ("@('mod/candidate/three-body-puck-key-2.js'," in launcher and CHECK_TEXT in launcher),
         'no version 1 of the key step': "@('mod/three-body-puck-key.js'," not in launcher}
if not all(state.values()):
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows: %s (live blob %s)'
             % (', '.join('%s %s' % (k, v) for k, v in state.items()), blob[:12]))
assert reader.MADE_FOR.startswith('this command was made for a live launcher of git blob ' + BLOB_PREFIX + ' ')
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch: store1's, byte for byte (stage 3's runner patch alone)
with open(os.path.join(here, 'session.patch'), 'rb') as handle:
    patch = handle.read()
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    assert handle.read() == patch, "store1's session.patch is no longer stage 3's runner patch"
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
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle'])
assert stages[0] == 'threebody' and stages[-1] == 'threebody' and stages.count('threebody') == 2
assert not [s for s in numbered if s.split(':')[1] not in ('mod/probe/store-facts.js', 'mod/probe/store-menu-2.js', 'mod/probe/screen-shot.js', 'mod/probe/three-body-facts.js')]
assert numbered[0] == reader.F + ':2' and [s for s in numbered if 'three-body-facts' in s] == [numbered[0]]
assert set(s.split(':')[2] for s in stages if s.startswith(SF)) <= set(['hud-1', 'hud-2'])
menu_words = [s.split(':')[2] for s in stages if s.startswith(SM)]
assert set(menu_words) <= set(['state', 'open-buy', 'trial-give', 'trial-pair', 'place-add', 'place-read', 'place-remove', 'place-check'] +
                              ['buy-brief-%d' % n for n in range(1, 11)]), sorted(set(menu_words))
idx = lambda w: [i for i, s in enumerate(stages) if s.startswith(SM + w)]
ORDER = ['state', 'open-buy', 'trial-give', 'trial-pair', 'place-add', 'place-read', 'place-remove', 'place-check']
for w in ORDER:
    assert len([x for x in menu_words if x == w]) == 1, w
pos = [idx(w)[0] for w in ORDER]
assert pos == sorted(pos), pos
assert stages.index('idle') < pos[0]
# The brief pages together, right after open-buy; nothing before the first trial opens or changes anything else.
brief = idx('buy-brief-')
assert brief == list(range(pos[1] + 1, pos[1] + 1 + reader.BRIEF_PAGES)) and [stages[i].split(':')[2] for i in brief] == ['buy-brief-%d' % n for n in range(1, reader.BRIEF_PAGES + 1)]
assert reader.FIRST_TRIAL == pos[2]
# The trials last: after the first, only trial and place words, hud pages, pictures and the end.
assert all(s.startswith(SF) or s.startswith(SM + 'trial-') or s.startswith(SM + 'place-') or s.startswith(S) or s == 'threebody' for s in stages[reader.FIRST_TRIAL:])
# A picture between place-read and place-remove; after place-check only a picture, the picture list and the end.
assert stages[pos[5] + 1] == S + 'shot-place:1' and pos[6] == pos[5] + 2
assert stages[pos[7] + 1:] == [S + 'shot-after:1', S + 'state', 'threebody']
# Every reading's pages together and in order.
ROLES = [r for _, r in reader.PLAN]
for label, roles, kind in reader.GROUPS:
    p = [ROLES.index(r) for r in roles]
    assert p == list(range(p[0], p[0] + len(roles))), label
assert reader.SHOTS == ['buy', 'give', 'pair', 'place', 'after']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store1 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
REQUIRED_OLD = ('mod\\probe\\three-body-facts.js mod\\probe\\store-facts.js mod\\probe\\store-menu.js mod\\probe\\screen-shot.js mod\\probe\\through-gate.js '
                'tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py '
                'tools\\read-store1.py) do if not exist')
REQUIRED_NEW = ('mod\\probe\\three-body-facts.js mod\\probe\\store-facts.js mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js '
                'tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py '
                'tools\\read-store2.py) do if not exist')
HEADER = ['@echo off',
          'rem Three bodies, the store: the probe\'s SECOND short session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step and',
          'rem the key step version 3 installed by the three-body start\'s own setup. Made for: ' + MADE_FOR + '.',
          'rem The session patch is store1\'s (stage 3\'s session-runner.patch alone), applied for this session only and taken out',
          'rem afterwards (the runner, the launcher and the readiness step checked by their hashes).',
          'rem The probe mod\\probe\\store-menu-2.js opens the buy menu by its key\'s routine, reads its sixteen gun cells and the two',
          'rem body panels, and NEVER closes it (closing it runs the save game\'s SaveIfDirty). Then, last, three trials: one gun',
          'rem given to omega, one purchase of a pair, and a third body panel put into the row of the two, read, pictured and',
          'rem taken out again. The session ends without leaving the range: the runner closes the client. Terms: terms2.md here.',
          'rem Made by make_store2_cmd.py from run-store1.cmd here.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


KEY2 = FS + '"@(\'mod/candidate/three-body-puck-key-2.js\'," tools\\start-merged.ps1 > nul && ' + FS + '"' + CHECK_TEXT + '" tools\\start-merged.ps1 > nul'
V1 = FS + '"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1 > nul'
BLOB = '"%GIT%" -c core.autocrlf=false hash-object tools\\start-merged.ps1 2> nul | "%SystemRoot%\\System32\\findstr.exe" /b /l /c:"' + blob + '" > nul'
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store1\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\store\\session2.patch\n')
swap('-before-store1 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap('echo %time% this command was made for a live launcher that names the paint step and the small step (session patch: the runner only) >> %SERIES%\n',
     'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
# Before the session: after the paint step's guard, the candidate key step with its check text, and no version 1.
lines = text.split('\n')
paint = [l for l in lines if l.startswith(FS + '"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && ') and 'nothing is started' in l]
assert len(paint) == 1
swap(paint[0] + '\n',
     paint[0] + '\n'
     'rem The live launcher must name the candidate key step with its check text and no longer version 1 (the state of 2026-12-11\n'
     'rem 19:20 this command was made for). Read only.\n'
     + KEY2 + ' && (echo %time% the live launcher names the candidate key step with its check text >> %SERIES%) || (echo %time% !!!!! the live launcher does NOT '
     'name the candidate key step with its check text ^(tools\\start-merged.ps1^): this command was made for a launcher that names it; nothing is started >> %SERIES% '
     '& echo !!!!! the live launcher does not name the candidate key step; see %SERIES% & goto done)\n'
     + V1 + ' && (echo %time% !!!!! the live launcher NAMES version 1 of the key step ^(tools\\start-merged.ps1^): this command was made for a launcher that does not; '
     'nothing is started >> %SERIES% & echo !!!!! the live launcher names version 1 of the key step; see %SERIES% & goto done) || '
     '(echo %time% the live launcher does not name version 1 of the key step >> %SERIES%)\n')
# Once git is found: the launcher's blob, the full id (the bytes as they are).
gitline = '"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)\n'
swap(gitline, gitline +
     'rem The live launcher must be the file this command was made for: git blob ' + blob + ' (git hash-object with core.autocrlf=false\n'
     'rem hashes the bytes as they are). Read only.\n'
     + BLOB + ' && (echo %time% the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! the live launcher is NOT git blob '
     + BLOB_PREFIX + ' ^(tools\\start-merged.ps1 changed since this command was made^); nothing is started >> %SERIES% & echo !!!!! the live launcher is not the file this '
     'command was made for; see %SERIES% & goto done)\n')
# After the session: the candidate key step and the blob again (said; the runner's and launcher's hashes are compared above).
after = [l for l in text.split('\n') if 'after the session the live launcher names the paint step and the small step >> %SERIES%' in l]
assert len(after) == 1
swap(after[0] + '\n', after[0] + '\n'
     'rem After the session the live launcher must still name the candidate key step with its check text and be the same blob. Read only.\n'
     + KEY2 + ' && (echo %time% after the session the live launcher names the candidate key step with its check text >> %SERIES%) || (echo %time% !!!!! after the '
     'session the live launcher does NOT name the candidate key step with its check text ^(tools\\start-merged.ps1^) >> %SERIES% & echo !!!!! after the session the '
     'live launcher does not name the candidate key step; see %SERIES%)\n'
     + BLOB + ' && (echo %time% after the session the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! after the '
     'session the live launcher is NOT git blob ' + BLOB_PREFIX + ' >> %SERIES% & echo !!!!! after the session the live launcher is not the file this command was made for; '
     'see %SERIES%)\n')
# The colours step's guard: its words said the key-step line is not checked; here it is (above).
swap("rem The live launcher must put the colours step into the setup's step list itself (this session sends no step). Its key-step line\n"
     "rem is not checked: another stage may change it, and this session sends nothing to a key step. Read only.\n",
     "rem The live launcher must put the colours step into the setup's step list itself (this session sends no step). Its key-step line\n"
     "rem is checked below: this command was made for the launcher of 2026-12-11 19:20. Read only.\n")
swap("into the setup's step list ^(its key-step line is not checked^) >> %SERIES%", "into the setup's step list ^(its key-step line is checked below^) >> %SERIES%")
swap('" tools\\read-store1.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-store2.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only when R is complete; the trials are judged apart)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the three trials as predicted)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert not [l for l in text.split('\n') if 'store1' in l and not l.startswith('rem ')], [l for l in text.split('\n') if 'store1' in l and not l.startswith('rem ')][:3]
assert 'read-store1.py' not in text and 'store-menu.js' not in text and 'through-gate' not in text
# The guards of the store1 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\store\\session2.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n', 'mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js',
             'the live launcher names the paint step and the small step >>', 'after the session the live launcher names the paint step and the small step >>'):
    assert kept in text, kept
assert text.count(KEY2) == 2 and text.count(V1) == 1 and text.count(BLOB) == 2
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'tasklist.exe', 'the live launcher puts mod/three-body-colours.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names the candidate key step with its check text >>',
                             'the live launcher does not name version 1 of the key step >>', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"',
                             'the live launcher is git blob ' + BLOB_PREFIX, 'apply -R --check %PATCH% > nul 2> nul && (echo', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1', 'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n',
                             'after the session the live launcher names the paint step and the small step >>',
                             'after the session the live launcher names the candidate key step with its check text >>',
                             'after the session the live launcher is git blob ' + BLOB_PREFIX, 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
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
summary = ('launcher blob %s; session2.patch %d bytes; run-store2.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d of them '
           'before the first trial; %d pictures); the runner\'s own waits %d s'
           % (blob[:7], len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len([s for s in stages[:reader.FIRST_TRIAL] if s.startswith('script:')]),
              len(reader.SHOTS), waits))
if CHECK:
    same = []
    for name, data in (('session2.patch', patch), ('run-store2.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session2.patch %s, run-store2.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session2.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-store2.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
