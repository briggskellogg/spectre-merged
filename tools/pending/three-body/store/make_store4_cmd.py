"""Make tools/pending/three-body/store/session4.patch and run-store4.cmd (session store4), or check them.

The session: the three-body buy menu's fix after store3: the step mod/candidate/three-body-store-2.js (version 2, NOT in
the launcher) sent as script stages, the buy menu opened and its rows read by mod/probe/store-menu-2.js, the hud pages
of mod/probe/store-facts.js, by store3's route, ONE range entry, no gate, no leave. First five try words, each alone;
then the install BEFORE the buy menu's first opening (the order of real use), the game's own opening, panels, three
buys, a replacement, remove; then on the menu still open a second install, a sidearm by a press, remove. The live
launcher (tools/start-merged.ps1, read here, read only) must be in the state of 2026-12-11 19:20: git blob e3e344d,
naming the paint step, the small step and the candidate key step mod/candidate/three-body-puck-key-2.js with its check
text, not version 1 (mod/three-body-puck-key.js), and not naming the store step. In any other state nothing is written.

session4.patch is store3's session3.patch byte for byte (stage 3's session-runner.patch alone: the runner's
-ThreeBodies and 'threebody' stage), applied for this session only and taken out afterwards.

run-store4.cmd, from store3's command (run-store3.cmd here, made by make_store3_cmd.py, read only): every guard of it
kept. Changed: the tag, the header, the patch's name, the store step's file (mod\\candidate\\three-body-store-2.js, in
the required files and in its blob guards before and after the session) and its git blob (the full id, by git
hash-object with core.autocrlf=false: the bytes as they are), the reader (tools/read-store4.py, in the required files
and at the end) and its exit sentence, the stage list (tools/read-store4.py PLAN, checked here). The series line of the
launcher state it was made for is store3's, unchanged.

Asserted on the plan: one range entry, no gate, no leave, no reenter (the buy menu is never closed: its OnExit calls the
save game's SaveIfDirty, bundle 117136-117146; the runner's end closes the client); no word close-buy, no sponsor word,
no tab word, no trial or place word of the menu probe other than place-read; the five tries first of the step's words,
each once, before the install and before open-buy; the install before open-buy; the buy menu opened once; its brief
reading's pages together right after it; a state of the step before and after the opening; the row read after the
opening, after each remove and after the second install; the step's words install and remove twice each, in turn; after
the second remove's state only the row reading, a picture, the picture list and the end; every buy word of a gun of the
plan, a state after each; the press words before their buy words; the command's longest line under 8,000 characters
(cmd.exe cuts at 8,191). Every replacement must match exactly the stated number of times.

usage: python make_store4_cmd.py <project folder> [--check]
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
TAG = 'store4'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'store')
src = os.path.join(here, 'run-store3.cmd')
spec = importlib.util.spec_from_file_location('store4_reader', os.path.join(root, 'tools', 'read-store4.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
BLOB_PREFIX = 'e3e344d'
STEP_FILE = 'mod/candidate/three-body-store-2.js'
OLD_STEP_BLOB = '9ed10fe40d9b864c519d1148d1548921cbeadd04'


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
assert "const STEP='three-body-store',VERSION=2," in step_text and \
    "const CHECK=STEP+':'+VERSION+':installed';" in step_text, 'the store step is not version 2 with its check text'
assert b'\r' not in step_bytes and all(ch < 128 for ch in step_bytes)
for w in ('press-', 'click-', 'select-', 'buy-'):
    assert "word.indexOf('%s')===0" % w in step_text, 'the store step does not take the word ' + w
assert '/^try-(%s)$/.test(raw)' % '|'.join(t[4:] for t in reader.TRIES) in step_text, 'the store step does not take the five try words'
assert step_blob != OLD_STEP_BLOB
assert reader.MADE_FOR.startswith('this command was made for a live launcher of git blob ' + BLOB_PREFIX + ' ')
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch: store3's, byte for byte (stage 3's runner patch alone)
with open(os.path.join(here, 'session3.patch'), 'rb') as handle:
    patch = handle.read()
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    assert handle.read() == patch, "store3's session3.patch is no longer stage 3's runner patch"
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n') and patch.count(b'diff --git ') == 1

# ---- 2. the plan
stages = reader.STAGES
SF, SM, ST, S = reader.SF, reader.SM, reader.ST, reader.S
assert ST == 'script:' + STEP_FILE + ':'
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
assert menu_words.count('open-buy') == 1 and menu_words.count('state') == 1 and menu_words.count('place-read') == 4
step_words = [s.split(':')[2] for s in stages if s.startswith(ST)]
for w in step_words:
    assert w in ('install', 'state', 'remove') or w in reader.TRIES or re.match(r'^(select|click)-(alpha|beta|omega)$', w) or \
        re.match(r'^(buy|press)-weapon_[a-z0-9_]+$', w), w
assert step_words[:len(reader.TRIES)] == reader.TRIES and all(step_words.count(t) == 1 for t in reader.TRIES)
assert step_words.count('install') == 2 and step_words.count('remove') == 2 and step_words[len(reader.TRIES)] == 'install' and step_words[-2:] == ['remove', 'state']
ir = [w for w in step_words if w in ('install', 'remove')]
assert ir == ['install', 'remove', 'install', 'remove'], ir
planned = [g for _b, g, _h in reader.ORDER_OF_BODIES] + [reader.REPLACE[1], reader.SIDEARM[1]]
assert sorted(set(w[4:] for w in step_words if w.startswith('buy-'))) == sorted(planned) and all(g in reader.PRICE for g in planned)
assert [w[6:] for w in step_words if w.startswith('press-')] == [reader.ORDER_OF_BODIES[0][1], reader.SIDEARM[1]]
assert [w[6:] for w in step_words if w.startswith('click-')] == [b for b, _g, _h in reader.ORDER_OF_BODIES]
idx = lambda prefix: [i for i, s in enumerate(stages) if s.startswith(prefix)]
open_at = idx(SM + 'open-buy')[0]
installs, removes = idx(ST + 'install'), idx(ST + 'remove')
tries_at = [idx(ST + t)[0] for t in reader.TRIES]
reads = idx(SM + 'place-read')
assert stages.index('idle') < idx(SM + 'state')[0] < tries_at[0] and tries_at == list(range(tries_at[0], tries_at[0] + len(reader.TRIES)))
assert tries_at[-1] + 1 == installs[0] and stages[installs[0] + 1] == ST + 'state' and stages[installs[0] + 2] == SM + 'open-buy:2'
assert installs[0] < open_at < reads[0] < removes[0] < reads[1] < installs[1] < reads[2] < removes[1] < reads[3]
assert reader.FIRST_STEP == tries_at[0]
# The brief pages together, right after open-buy; then the step's state, the row, a picture.
brief = idx(SM + 'buy-brief-')
assert brief == list(range(open_at + 1, open_at + 1 + reader.BRIEF_PAGES)) and [stages[i].split(':')[2] for i in brief] == ['buy-brief-%d' % n for n in range(1, reader.BRIEF_PAGES + 1)]
assert stages[brief[-1] + 1:brief[-1] + 4] == [ST + 'state', SM + 'place-read', S + 'shot-panels:1']
# Every select word before its body's buy; the press before the same gun's buy word; a state after every buy word.
for body, gun, how in reader.ORDER_OF_BODIES:
    c, sel, b = idx(ST + 'click-' + body)[0], idx(ST + 'select-' + body)[0], idx(ST + 'buy-' + gun)[0]
    assert c + 1 == sel < b and stages[b + 1] == ST + 'state'
    if how == 'press':
        assert idx(ST + 'press-' + gun) == [b - 1]
r = idx(ST + 'buy-' + reader.REPLACE[1])[0]
assert stages[r - 1] == ST + 'select-' + reader.REPLACE[0] and stages[r + 1] == ST + 'state' and r < removes[0]
sa = idx(ST + 'buy-' + reader.SIDEARM[1])[0]
assert stages[sa - 2:sa + 2] == [ST + 'select-' + reader.SIDEARM[0], ST + 'press-' + reader.SIDEARM[1] + ':2', ST + 'buy-' + reader.SIDEARM[1] + ':2', ST + 'state']
assert installs[1] < sa < removes[1]
# Part 2 on the open menu: between the first remove's row reading and the second install only a picture.
assert stages[removes[0]:installs[1] + 4] == [ST + 'remove:2', ST + 'state', SM + 'place-read', S + 'shot-after:1', ST + 'install:2', ST + 'state', SM + 'place-read',
                                             S + 'shot-panels-2:1']
# After the second remove's state only the row reading, a picture, the picture list and the end.
assert stages[removes[1]:] == [ST + 'remove:2', ST + 'state', SM + 'place-read', S + 'shot-after-2:1', S + 'state', 'threebody']
# Every reading's pages together and in order.
ROLES = [r for _, r in reader.PLAN]
for label, roles, kind in reader.GROUPS:
    p = [ROLES.index(r) for r in roles]
    assert p == list(range(p[0], p[0] + len(roles))), label
assert reader.SHOTS == ['panels', 'beta', 'omega', 'alpha', 'replace', 'after', 'panels-2', 'sidearm', 'after-2']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store3 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
HEADER = ['@echo off',
          'rem Three bodies, the store: the three-body buy menu\'s session after the fix, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step and',
          'rem the key step version 3 installed by the three-body start\'s own setup. Made for: ' + MADE_FOR + '.',
          'rem The session patch is store3\'s (stage 3\'s session-runner.patch alone), applied for this session only and taken out',
          'rem afterwards (the runner, the launcher and the readiness step checked by their hashes).',
          'rem The step mod\\candidate\\three-body-store-2.js (version 2, git blob ' + step_blob[:12] + ', NOT in the launcher) is sent as',
          'rem script stages: five try words first, each alone; then install BEFORE the buy menu\'s first opening; then the probe',
          'rem mod\\probe\\store-menu-2.js opens the buy menu by its key\'s routine (once) and reads it; it is NEVER closed (closing it',
          'rem runs the save game\'s SaveIfDirty). Then for beta, omega and alpha: the panel\'s click routine, select, one gun each',
          'rem (beta\'s by a press through the cell\'s button first), alpha\'s gun replaced, remove; then on the open menu install',
          'rem again, beta\'s sidearm by a press, remove. It changes the money and the bodies\' guns in memory only. The session ends',
          'rem without leaving the range: the runner closes the client. Terms: terms4.md here. Made by make_store4_cmd.py from',
          'rem run-store3.cmd here.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


NOSTORE = FS + '"three-body-store" tools\\start-merged.ps1 > nul'
SBLOB = ('"%GIT%" -c core.autocrlf=false hash-object mod\\candidate\\three-body-store-2.js 2> nul | "%SystemRoot%\\System32\\findstr.exe" /b /l /c:"'
         + step_blob + '" > nul')
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store3\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session3.patch\n', 'set PATCH=tools\\pending\\three-body\\store\\session4.patch\n')
swap('-before-store3 and', '-before-' + TAG + ' and')
# The store step's file: in the required files and in its two blob guards, one of them naming it twice (the stage list is
# written below).
swap('mod\\candidate\\three-body-store.js', 'mod\\candidate\\three-body-store-2.js', 4)
swap(OLD_STEP_BLOB, step_blob, 3)
swap('git blob ' + OLD_STEP_BLOB[:12], 'git blob ' + step_blob[:12], 4)
swap(' tools\\read-store3.py) do if not exist', ' tools\\read-store4.py) do if not exist')
swap('" tools\\read-store3.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-store4.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the six trials as predicted)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the ten trials as predicted)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
assert text[start:end].count('mod/candidate/three-body-store.js:') == 20
text = text[:start] + ','.join(stages) + text[end:]
assert not [l for l in text.split('\n') if 'store3' in l and not l.startswith('rem ')], [l for l in text.split('\n') if 'store3' in l and not l.startswith('rem ')][:3]
assert 'read-store3.py' not in text and 'session3.patch' not in text and 'through-gate' not in text
assert 'three-body-store.js' not in text and OLD_STEP_BLOB[:12] not in text
# The guards of the store3 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\store\\session4.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-store-2.js tools\\read-three-body-stage1.py',
             ' tools\\read-store4.py) do if not exist',
             'the live launcher names the paint step and the small step >>', 'after the session the live launcher names the paint step and the small step >>',
             'the live launcher names the candidate key step with its check text >>', 'the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^)',
             'the live launcher does not name the store step >>'):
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
summary = ('launcher blob %s; store step blob %s; session4.patch %d bytes; run-store4.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script '
           'stages, %d of them the step\'s; %d pictures); the runner\'s own waits %d s'
           % (blob[:7], step_blob[:12], len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(step_words), len(reader.SHOTS), waits))
if CHECK:
    same = []
    for name, data in (('session4.patch', patch), ('run-store4.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session4.patch %s, run-store4.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session4.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-store4.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
