"""Make tools/pending/three-body/store/session3.patch and run-store3.cmd (session store3), or check them.

The session: the three-body buy menu's first test ("pick a body, then any gun"): the step
mod/candidate/three-body-store.js (version 1, NOT in the launcher) sent as script stages, the buy menu opened and its rows
read by mod/probe/store-menu-2.js, the hud pages of mod/probe/store-facts.js, by store2's route, ONE range entry, no gate,
no leave. The live launcher (tools/start-merged.ps1, read here, read only) must be in the state of 2026-12-11 19:20: git
blob e3e344d, naming the paint step, the small step and the candidate key step mod/candidate/three-body-puck-key-2.js with
its check text "check":"three-body-puck-key:3:cancel:installed", not version 1 (mod/three-body-puck-key.js), and not
naming the store step. In any other state nothing is written.

session3.patch is store2's session2.patch byte for byte (stage 3's session-runner.patch alone: the runner's -ThreeBodies
and 'threebody' stage), applied for this session only and taken out afterwards.

run-store3.cmd, from store2's command (run-store2.cmd here, made by make_store2_cmd.py, read only): every guard of it
kept (the refusal of a second start and of a running game, the required files, the refusal of a copy of either setup
step under mod\\candidate, the colours step, the paint step, the candidate key step and no version 1 in the live
launcher, the launcher's blob before and after, the ready folder, the patch-in and patch-out proof by the hashes of the
runner, the launcher and the readiness step, the settings backup and checks, the mod\\candidate and runtime\\puck-textures
listings before and after, the root file's lines, the setup watch, the copies of the readiness reply, the setup result
and the bridge log). Changed: the tag, the header, the patch's name, the series line of the launcher state it was made
for, the required files (the store step and the store3 reader in, the store2 reader out), the stage list
(tools/read-store3.py PLAN, checked here), the reader and its exit sentence. Added: before the session, the live launcher
does not name the store step, and the store step is the git blob this command was made for (the full id, by git
hash-object with core.autocrlf=false: the bytes as they are); after the session, the store step's blob again.

Asserted on the plan: one range entry, no gate, no leave, no reenter (the buy menu is never closed: its OnExit calls the
save game's SaveIfDirty, bundle 117136-117146; the runner's end closes the client); no word close-buy, no sponsor word,
no tab word, no trial or place word of the menu probe other than place-read; the buy menu opened once, before the step;
its brief reading's pages together right after it; the row read before the install, after it and after the remove;
the step's words install first and remove last of its words, each once; after the step's state of the removal only the
row reading, a picture, the picture list and the end; every buy word of a gun of the plan; the command's longest line
under 8,000 characters (cmd.exe cuts at 8,191). Every replacement must match exactly the stated number of times.

usage: python make_store3_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same (so the files are what this generator makes for the launcher and the step as
           they are now)."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'store3'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'store')
src = os.path.join(here, 'run-store2.cmd')
spec = importlib.util.spec_from_file_location('store3_reader', os.path.join(root, 'tools', 'read-store3.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
BLOB_PREFIX = 'e3e344d'
STEP_FILE = 'mod/candidate/three-body-store.js'


def git_blob(path):
    with open(path, 'rb') as handle:
        data = handle.read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest(), data


# ---- 0. the live launcher and the store step (read only)
blob, launcher_bytes = git_blob(os.path.join(root, 'tools', 'start-merged.ps1'))
launcher = launcher_bytes.decode('utf-8', 'replace')
state = {'blob e3e344d': blob.startswith(BLOB_PREFIX),
         'the paint step': "@('mod/candidate/three-body-puck-paint.js'," in launcher,
         'the small step': 'three-body-paint-root' in launcher,
         'the colours step': "@('mod/three-body-colours.js'," in launcher,
         'the candidate key step with its check text': ("@('mod/candidate/three-body-puck-key-2.js'," in launcher and CHECK_TEXT in launcher),
         'no version 1 of the key step': "@('mod/three-body-puck-key.js'," not in launcher,
         'no store step': 'three-body-store' not in launcher}
if not all(state.values()):
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows: %s (live blob %s)'
             % (', '.join('%s %s' % (k, v) for k, v in state.items()), blob[:12]))
step_blob, step_bytes = git_blob(os.path.join(root, *STEP_FILE.split('/')))
step_text = step_bytes.decode('ascii')
assert "const STEP='three-body-store',VERSION=1," in step_text and \
    "const CHECK=STEP+':'+VERSION+':installed';" in step_text, 'the store step is not version 1 with its check text'
assert b'\r' not in step_bytes and all(ch < 128 for ch in step_bytes)
for w in ('press-', 'click-', 'select-', 'buy-'):
    assert "word.indexOf('%s')===0" % w in step_text, 'the store step does not take the word ' + w
assert reader.MADE_FOR.startswith('this command was made for a live launcher of git blob ' + BLOB_PREFIX + ' ')
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch: store2's, byte for byte (stage 3's runner patch alone)
with open(os.path.join(here, 'session2.patch'), 'rb') as handle:
    patch = handle.read()
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    assert handle.read() == patch, "store2's session2.patch is no longer stage 3's runner patch"
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n') and patch.count(b'diff --git ') == 1

# ---- 2. the plan
stages = reader.STAGES
SF, SM, ST, S = reader.SF, reader.SM, reader.ST, reader.S
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    # the runner's own rules for a script stage (tools/run-hands-off-session.ps1 336-338)
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle'])
assert stages[0] == 'threebody' and stages[-1] == 'threebody' and stages.count('threebody') == 2 and stages.count('idle') == 1
assert not [s for s in numbered if s.split(':')[1] not in ('mod/probe/store-facts.js', 'mod/probe/store-menu-2.js', 'mod/probe/screen-shot.js',
                                                          'mod/probe/three-body-facts.js', STEP_FILE)]
assert numbered[0] == reader.F + ':2' and [s for s in numbered if 'three-body-facts' in s] == [numbered[0]]
assert set(s.split(':')[2] for s in stages if s.startswith(SF)) <= set(['hud-1', 'hud-2'])
menu_words = [s.split(':')[2] for s in stages if s.startswith(SM)]
assert set(menu_words) <= set(['state', 'open-buy', 'place-read'] + ['buy-brief-%d' % n for n in range(1, 11)]), sorted(set(menu_words))
assert menu_words.count('open-buy') == 1 and menu_words.count('state') == 1 and menu_words.count('place-read') == 3
step_words = [s.split(':')[2] for s in stages if s.startswith(ST)]
for w in step_words:
    assert w in ('install', 'state', 'remove') or re.match(r'^(select|click)-(alpha|beta|omega)$', w) or re.match(r'^(buy|press)-weapon_[a-z0-9_]+$', w), w
assert step_words.count('install') == 1 and step_words.count('remove') == 1 and step_words[0] == 'install' and step_words[-2:] == ['remove', 'state']
planned = [g for _b, g, _h in reader.ORDER_OF_BODIES] + [reader.REPLACE[1]]
assert sorted(set(w[4:] for w in step_words if w.startswith('buy-'))) == sorted(planned) and all(g in reader.PRICE for g in planned)
assert [w[6:] for w in step_words if w.startswith('press-')] == [reader.ORDER_OF_BODIES[0][1]]
assert [w[6:] for w in step_words if w.startswith('click-')] == [b for b, _g, _h in reader.ORDER_OF_BODIES]
idx = lambda prefix: [i for i, s in enumerate(stages) if s.startswith(prefix)]
open_at, install_at, remove_at = idx(SM + 'open-buy')[0], idx(ST + 'install')[0], idx(ST + 'remove')[0]
reads = idx(SM + 'place-read')
assert stages.index('idle') < idx(SM + 'state')[0] < open_at < reads[0] < install_at < reads[1] < remove_at < reads[2]
assert reader.FIRST_STEP == install_at
# The brief pages together, right after open-buy; then the row before, a picture, the install.
brief = idx(SM + 'buy-brief-')
assert brief == list(range(open_at + 1, open_at + 1 + reader.BRIEF_PAGES)) and [stages[i].split(':')[2] for i in brief] == ['buy-brief-%d' % n for n in range(1, reader.BRIEF_PAGES + 1)]
assert stages[brief[-1] + 1] == SM + 'place-read' and stages[brief[-1] + 2] == S + 'shot-buy:1' and stages[brief[-1] + 3] == ST + 'install:2'
# Every select word before its body's buy; the press before the same gun's buy word; a state after every buy word.
for body, gun, how in reader.ORDER_OF_BODIES:
    c, sel, b = idx(ST + 'click-' + body)[0], idx(ST + 'select-' + body)[0], idx(ST + 'buy-' + gun)[0]
    assert c + 1 == sel < b and stages[b + 1] == ST + 'state'
    if how == 'press':
        assert idx(ST + 'press-' + gun) == [b - 1]
r = idx(ST + 'buy-' + reader.REPLACE[1])[0]
assert stages[r - 1] == ST + 'select-' + reader.REPLACE[0] and stages[r + 1] == ST + 'state'
# After the step's state of the removal only the row reading, a picture, the picture list and the end.
assert stages[remove_at:] == [ST + 'remove:2', ST + 'state', SM + 'place-read', S + 'shot-after:1', S + 'state', 'threebody']
# Every reading's pages together and in order.
ROLES = [r for _, r in reader.PLAN]
for label, roles, kind in reader.GROUPS:
    p = [ROLES.index(r) for r in roles]
    assert p == list(range(p[0], p[0] + len(roles))), label
assert reader.SHOTS == ['buy', 'panels', 'beta', 'omega', 'alpha', 'replace', 'after']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store2 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
REQUIRED_OLD = 'mod\\candidate\\three-body-puck-key-2.js tools\\read-three-body-stage1.py'
REQUIRED_NEW = 'mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-store.js tools\\read-three-body-stage1.py'
HEADER = ['@echo off',
          'rem Three bodies, the store: the three-body buy menu\'s FIRST session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step and',
          'rem the key step version 3 installed by the three-body start\'s own setup. Made for: ' + MADE_FOR + '.',
          'rem The session patch is store2\'s (stage 3\'s session-runner.patch alone), applied for this session only and taken out',
          'rem afterwards (the runner, the launcher and the readiness step checked by their hashes).',
          'rem The probe mod\\probe\\store-menu-2.js opens the buy menu by its key\'s routine and reads it; it is NEVER closed (closing',
          'rem it runs the save game\'s SaveIfDirty). The step mod\\candidate\\three-body-store.js (git blob ' + step_blob[:12] + ', NOT in the launcher)',
          'rem is sent as script stages: install (three body panels), then for beta, omega and alpha: the panel\'s click routine,',
          'rem select, one gun each (beta\'s by a press through the cell\'s button first), then alpha\'s gun replaced, then remove. It',
          'rem changes the money and the bodies\' guns in memory only. The session ends without leaving the range: the runner closes',
          'rem the client. Terms: terms3.md here. Made by make_store3_cmd.py from run-store2.cmd here.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


NOSTORE = FS + '"three-body-store" tools\\start-merged.ps1 > nul'
SBLOB = ('"%GIT%" -c core.autocrlf=false hash-object mod\\candidate\\three-body-store.js 2> nul | "%SystemRoot%\\System32\\findstr.exe" /b /l /c:"'
         + step_blob + '" > nul')
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store2\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session2.patch\n', 'set PATCH=tools\\pending\\three-body\\store\\session3.patch\n')
swap('-before-store2 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap(' tools\\read-store2.py) do if not exist', ' tools\\read-store3.py) do if not exist')
swap('echo %time% ' + reader.MADE_FOR.replace(', and does not name the store step', '') + ' >> %SERIES%\n', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
# Before the session: after the guard of version 1, the store step not in the launcher.
v1 = [l for l in text.split('\n') if l.startswith(FS + '"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1 > nul && ')]
assert len(v1) == 1
swap(v1[0] + '\n', v1[0] + '\n'
     'rem The live launcher must not name the store step: this session sends it as script stages. Read only.\n'
     + NOSTORE + ' && (echo %time% !!!!! the live launcher NAMES the store step ^(tools\\start-merged.ps1^): this command was made for a launcher that does not; '
     'nothing is started >> %SERIES% & echo !!!!! the live launcher names the store step; see %SERIES% & goto done) || '
     '(echo %time% the live launcher does not name the store step >> %SERIES%)\n')
# Once git is found, after the launcher's blob: the store step's blob, the full id (the bytes as they are).
lb = [l for l in text.split('\n') if l.startswith('"%GIT%" -c core.autocrlf=false hash-object tools\\start-merged.ps1 ') and 'nothing is started' in l]
assert len(lb) == 1
swap(lb[0] + '\n', lb[0] + '\n'
     'rem The store step must be the file this command was made for: git blob ' + step_blob + ' (git hash-object with\n'
     'rem core.autocrlf=false hashes the bytes as they are). Read only.\n'
     + SBLOB + ' && (echo %time% the store step is git blob ' + step_blob[:12] + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! the store step is NOT git blob '
     + step_blob[:12] + ' ^(mod\\candidate\\three-body-store.js changed since this command was made, or missing^); nothing is started >> %SERIES% & echo !!!!! the store step is '
     'not the file this command was made for; see %SERIES% & goto done)\n')
# After the session: the store step's blob again (said).
la = [l for l in text.split('\n') if l.startswith('"%GIT%" -c core.autocrlf=false hash-object tools\\start-merged.ps1 ') and 'after the session' in l]
assert len(la) == 1
swap(la[0] + '\n', la[0] + '\n'
     'rem After the session the store step must be the same blob. Read only.\n'
     + SBLOB + ' && (echo %time% after the session the store step is git blob ' + step_blob[:12] + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! after the '
     'session the store step is NOT git blob ' + step_blob[:12] + ' >> %SERIES% & echo !!!!! after the session the store step is not the file this command was made for; '
     'see %SERIES%)\n')
swap('" tools\\read-store2.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-store3.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the three trials as predicted)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the six trials as predicted)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert not [l for l in text.split('\n') if 'store2' in l and not l.startswith('rem ')], [l for l in text.split('\n') if 'store2' in l and not l.startswith('rem ')][:3]
assert 'read-store2.py' not in text and 'session2.patch' not in text and 'through-gate' not in text
# The guards of the store2 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\store\\session3.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-store.js tools\\read-three-body-stage1.py',
             ' tools\\read-store3.py) do if not exist',
             'the live launcher names the paint step and the small step >>', 'after the session the live launcher names the paint step and the small step >>',
             'the live launcher names the candidate key step with its check text >>', 'the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^)'):
    assert kept in text, kept
assert text.count(NOSTORE) == 1 and text.count(SBLOB) == 2
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'tasklist.exe', 'the live launcher puts mod/three-body-colours.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names the candidate key step with its check text >>',
                             'the live launcher does not name version 1 of the key step >>', 'the live launcher does not name the store step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"',
                             'the live launcher is git blob ' + BLOB_PREFIX, 'the store step is git blob ' + step_blob[:12],
                             'apply -R --check %PATCH% > nul 2> nul && (echo', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1', 'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n',
                             'after the session the live launcher names the paint step and the small step >>',
                             'after the session the live launcher names the candidate key step with its check text >>',
                             'after the session the live launcher is git blob ' + BLOB_PREFIX, 'after the session the store step is git blob ' + step_blob[:12],
                             'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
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
summary = ('launcher blob %s; store step blob %s; session3.patch %d bytes; run-store3.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script '
           'stages, %d of them the step\'s; %d pictures); the runner\'s own waits %d s'
           % (blob[:7], step_blob[:12], len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(step_words), len(reader.SHOTS), waits))
if CHECK:
    same = []
    for name, data in (('session3.patch', patch), ('run-store3.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session3.patch %s, run-store3.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session3.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-store3.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
