"""Make tools/pending/three-body/stage15b/session.patch and run-twopucks2.cmd (session twopucks2, stage 15, second
issue), or check them.

session.patch: the runner change of stage 3 (../stage3/session-runner.patch, the runner only) followed by the launcher
change of this stage (launcher.patch here: the three-body setup list names the key step version 6, the two-pucks step
version 2, the colours step version 3, the small root step and the paint step version 5, in the place of version 3 of the
key step, the colours step version 2 and the paint step version 4), byte for byte, one after the other. Neither is
changed here. The live launcher (tools/start-merged.ps1, read only) must hold stage 10's paint change and stage 12's key
change (version 3 with its check text) and must name neither the two-pucks step nor the factory order step; the
launcher patch's index line must name the live launcher's blob; else nothing is written.

run-twopucks2.cmd, from the first issue's command (../stage15/run-twopucks1.cmd, read only): every guard of it kept.
Changed: the tag, the header, the patch, the required files (this stage's reader and the new files), the five steps'
names and check texts in the patched-launcher check, the factory order step added to the "still names a replaced step"
check (it must be in no setup list), the reader, and the stage list (tools/read-three-body-stage15b.py PLAN, checked
here: four entries, three reenters, a gate in entries 2 and 3 only, the factory order step's words in entry 4 only).

The size rule (the script sender, tools/run-local-script.ps1, refuses a script over 65,534 bytes; matchplay2 ended in
37 s on that): every script the session sends must be at most 64,000 bytes, or the check fails and nothing is
written. Counted: every mod/... file named in the stage list, the five steps of the setup list and the readiness step,
the small root step, and the scripts the runner sends by itself on this route (RUNNER_SENDS: the frame-rate pair at the
menu, the practice start, the gate probe; a superset where it is not certain which the route sends).

Asserted on the plan: every trial has its start, the pages of rows the reader names, its summary and its end right after
it; the runner's wait after a start between 12 and 30 s; the words sent to setup steps are only 'key-state' (the key
step), 'state' (the paint step), the two-pucks step's own words and the order step's own words; no install word of the
key step, the paint step or the colours step; no stage names a store, buy or sponsor file; the command's longest line
under 8,000 characters (cmd.exe cuts at 8,191). Every replacement must match exactly the stated number of times.

usage: python make_twopucks2_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here, and checks
           the sizes; exit 0 only when both are the same and every size is within the rule."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'twopucks2'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage15b')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage15', 'run-twopucks1.cmd')
spec = importlib.util.spec_from_file_location('stage15b_reader', os.path.join(root, 'tools', 'read-three-body-stage15b.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_V3 = 'three-body-puck-key:3:cancel:installed'
V3_LINE = "@('mod/candidate/three-body-puck-key-2.js',"
FIVE_OLD = ["@('mod/candidate/three-body-puck-key-5.js',", 'three-body-puck-key:5:cancel:installed', "@('mod/candidate/three-body-two-pucks.js',",
            'three-body-two-pucks:1:installed']
FIVE_NEW = ["@('mod/candidate/three-body-puck-key-6.js',", 'three-body-puck-key:6:cancel:installed', "@('mod/candidate/three-body-two-pucks-2.js',",
            'three-body-two-pucks:2:installed']
SIZE_LIMIT = 64000
SETUP_SENDS = ['mod/candidate/three-body-puck-key-6.js', 'mod/candidate/three-body-two-pucks-2.js', 'mod/candidate/three-body-colours-2.js',
               'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint-2.js', 'mod/candidate/finish-practice-readiness.js']
RUNNER_SENDS = ['mod/probe/frame-rate-start.js', 'mod/probe/frame-rate-collect.js', 'mod/probe/start-practice.js', 'mod/probe/through-gate.js']

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher_bytes = handle.read()
launcher = launcher_bytes.decode('utf-8', 'replace')
names_paint = "@('mod/candidate/three-body-puck-paint.js'," in launcher
names_root = 'three-body-paint-root' in launcher
names_v3 = V3_LINE in launcher and CHECK_V3 in launcher
names_two = 'three-body-two-pucks' in launcher
names_order = 'restore-local-puck-order' in launcher
if not (names_paint and names_root and names_v3) or names_two or names_order:
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows (names the paint step %s, the small step %s, '
             'version 3 of the key step with its check text %s, the two-pucks step %s, the factory order step %s; wanted yes, yes, yes, no, no)'
             % (names_paint, names_root, names_v3, names_two, names_order))
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
LAUNCHER_PATCH = os.path.join(here, 'launcher.patch')
parts = []
for path, target in ((RUNNER_PATCH, b'tools/run-hands-off-session.ps1'), (LAUNCHER_PATCH, b'tools/start-merged.ps1')):
    with open(path, 'rb') as handle:
        data = handle.read()
    assert data.startswith(b'diff --git a/' + target + b' b/' + target + b'\n'), path
    assert data.endswith(b'\n') and b'\r' not in data, path
    assert data.count(b'diff --git ') == 1, path
    assert all(ch < 128 for ch in data), path
    parts.append(data)
blob = hashlib.sha1(b'blob %d\0' % len(launcher_bytes) + launcher_bytes).hexdigest()
m = re.search(rb'\nindex ([0-9a-f]{7,40})\.\.([0-9a-f]{7,40}) ', parts[1])
assert m and blob.startswith(m.group(1).decode()), 'launcher.patch was not made against the live launcher (its index line %s, the live blob %s)' % (
    m.group(1) if m else None, blob[:12])
added = [l for l in parts[1].split(b'\n') if l.startswith(b'+') and not l.startswith(b'+++')]
removed = [l for l in parts[1].split(b'\n') if l.startswith(b'-') and not l.startswith(b'---')]
assert [l for l in removed if not l.startswith(b'-#')] == [
    b"-        @('mod/candidate/three-body-puck-key-2.js', \"${q}check${q}:${q}" + CHECK_V3.encode() + b"${q}\"),",
    b"-        @('mod/three-body-colours.js', \"${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true\"),",
    b"-        @('mod/candidate/three-body-puck-paint.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")"], removed
code_added = [l for l in added if not l.startswith(b'+#')]
assert code_added == [
    b"+        @('mod/candidate/three-body-puck-key-6.js', \"${q}check${q}:${q}three-body-puck-key:6:cancel:installed${q}\"),",
    b"+        @('mod/candidate/three-body-two-pucks-2.js', \"${q}check${q}:${q}three-body-two-pucks:2:installed${q}\"),",
    b"+        @('mod/candidate/three-body-colours-2.js', \"${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true\"),",
    b"+        @('mod/candidate/three-body-puck-paint-2.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")"], code_added
assert b'restore-local-puck-order' not in b'\n'.join(code_added)
patch = b''.join(parts)

# ---- 2. the plan
stages = reader.STAGES
D, TP, K, PAINT, CR, F, SS, ORD = reader.D, reader.TP, reader.K, reader.PAINT, reader.CR, reader.F, reader.SS, reader.ORD
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle', 'gate', 'leave', 'reenter'])
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 3 and stages.count('gate') == 2 and stages.count('leave') == 4
r1, r2, r3 = [i for i, s in enumerate(stages) if s == 'reenter']
g1, g2 = [i for i, s in enumerate(stages) if s == 'gate']
assert r1 < g1 < r2 < g2 < r3, 'one gate in entry 2 and one in entry 3, none in entries 1 and 4'
words = {}
for s in numbered:
    q = s.split(':')
    words.setdefault(q[1], set()).add(q[2] if len(q) > 2 else '')
assert words[K.split(':')[1]] == set(['key-state']) and words[PAINT.split(':')[1]] == set(['state']), words
assert words[TP.split(':')[1]] <= set(['pucks-state', 'pucks-remove', 'pucks-install', 'pucks-hold-on', 'pucks-hold-off'])
assert words[ORD.split(':')[1]] == set(['order-on', 'order-state', 'order-off'])
assert words[SS.split(':')[1]] == set(['follow-on', 'follow-off', 'state']), words[SS.split(':')[1]]
order_at = [i for i, s in enumerate(stages) if s.startswith(ORD)]
assert order_at and min(order_at) > r3, 'the factory order step only in entry 4'
assert not [s for s in stages if re.search(r'three-body-colours|three-body-puck-key-2|three-body-puck-key-4|three-body-puck-key-5|three-body-puck-key\.js|'
                                           r'three-body-puck-paint\.js|paint-root|three-body-two-pucks\.js|two-pucks-drive\.js', s)]
assert not [s for s in stages if re.search(r'\b(store|buy|sponsor|shop)', s, re.I)]
assert set(words) == set(['mod/probe/three-body-facts.js', 'mod/probe/three-body-colour-read.js', 'mod/probe/three-body-two-pucks-drive-2.js',
                          'mod/candidate/three-body-two-pucks-2.js', 'mod/candidate/three-body-puck-key-6.js', 'mod/candidate/three-body-puck-paint-2.js',
                          'mod/probe/screen-shot.js', 'mod/candidate/restore-local-puck-order-2.js']), sorted(words)
starts = [i for i, s in enumerate(stages) if s.startswith(D + 'start-')]
labels = []
for i in starts:
    mm = re.match(r'^start-([a-z0-9]+):(\d+)$', stages[i][len(D):])
    assert mm, stages[i]
    t, wait = mm.group(1), int(mm.group(2))
    labels.append(t)
    assert wait == reader.WAIT[t] and 12 <= wait <= 30, stages[i]
    pages = reader.PAGES[t]
    assert stages[i + 1:i + 1 + pages] == [D + 'rows-%s-%d' % (t, p) for p in range(1, pages + 1)], t
    assert stages[i + 1 + pages:i + 3 + pages] == [D + 'trial-' + t, D + 'end-' + t], t
assert labels == reader.TRIALS == ['g1', 'c2', 'e1', 'e2', 't2', 'e3', 't6', 'z1', 'o1'], labels
assert len([s for s in stages if s.startswith(D)]) == sum(3 + reader.PAGES[t] for t in labels) + 4
idx = dict(zip(labels, starts))
assert stages[idx['g1'] - 3:idx['g1']] == [D + 'fields', TP + 'pucks-remove', 'idle']
assert stages[idx['c2'] - 2:idx['c2']] == [TP + 'pucks-install', SS + 'follow-on']
assert stages[idx['e3'] - 1] == TP + 'pucks-hold-off' and stages[idx['e3'] + 3 + reader.PAGES['e3']] == TP + 'pucks-hold-on'
assert stages[idx['z1'] - 1] == TP + 'pucks-remove' and stages[idx['z1'] + 3 + reader.PAGES['z1']] == TP + 'pucks-state'
assert stages[idx['o1'] - 1] == ORD + 'order-on' and stages[idx['o1'] + 3 + reader.PAGES['o1']:idx['o1'] + 5 + reader.PAGES['o1']] == [ORD + 'order-state', ORD + 'order-off']
for tt in ('c2', 't2'):
    assert stages[idx[tt] + 3 + reader.PAGES[tt]:idx[tt] + 5 + reader.PAGES[tt]] == [SS + 'state', SS + 'follow-off'], tt
assert [s for s in stages if s.startswith(SS)] == [SS + 'follow-on', SS + 'state', SS + 'follow-off'] * 2
assert sorted(reader.PICTURES) == ['c2', 't2']
assert stages[idx['t2'] - 5:idx['t2']] == ['idle', 'gate', 'idle', D + 'fields', SS + 'follow-on'] and stages[idx['e3'] - 5:idx['e3'] - 1] == ['idle', 'gate', 'idle', D + 'fields']
for i, s in enumerate(stages):
    if s == 'leave':
        assert stages[i - 1] == 'threebody', i
for i in (0, r1, r2, r3):
    assert stages[i + 1].startswith(F) and stages[i + 2:i + 6] == [TP + 'pucks-state', K, PAINT, CR + 'state'], stages[i:i + 6]

# ---- 3. the size rule
sizes, size_bad = {}, []
sent = sorted(set(s.split(':')[1] for s in numbered) | set(SETUP_SENDS) | set(RUNNER_SENDS))
for rel in sent:
    try:
        sizes[rel] = os.path.getsize(os.path.join(root, rel.replace('/', os.sep)))
    except OSError:
        size_bad.append('%s cannot be read' % rel)
        continue
    if sizes[rel] > SIZE_LIMIT:
        size_bad.append('%s is %d bytes, over %d (the script sender refuses over 65,534)' % (rel, sizes[rel], SIZE_LIMIT))
biggest = max(sizes.items(), key=lambda kv: kv[1]) if sizes else ('none', 0)

# ---- 4. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the first issue\'s command is not CRLF throughout'
text = original.replace('\r\n', '\n')

REQUIRED_OLD = ('tools\\read-three-body-stage15.py mod\\candidate\\three-body-puck-key-5.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-two-pucks.js '
                'mod\\candidate\\three-body-colours-2.js mod\\candidate\\three-body-puck-paint-2.js mod\\probe\\three-body-two-pucks-drive.js)')
REQUIRED_NEW = ('tools\\read-three-body-stage15b.py mod\\candidate\\three-body-puck-key-6.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-two-pucks-2.js '
                'mod\\candidate\\three-body-colours-2.js mod\\candidate\\three-body-puck-paint-2.js mod\\probe\\three-body-two-pucks-drive-2.js '
                'mod\\candidate\\restore-local-puck-order-2.js mod\\restore-local-puck.js)')
HEADER = ['@echo off',
          'rem Three bodies, stage 15, second issue: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s',
          'rem route (the launcher\'s in-game setup with the travel word; the launch target stays v68). Made for: ' + MADE_FOR + '.',
          'rem The session patch is stage 3\'s session-runner.patch followed by stage15b\'s launcher.patch (the three-body setup',
          'rem list names the key step version 6, the two-pucks step version 2, the colours step version 3, the small step and the',
          'rem paint step version 5, 45 steps), applied for this session only and taken out afterwards (the runner, the launcher',
          'rem and the readiness step checked by their hashes). The start\'s own setup installs the five steps at each of four',
          'rem range entries. The factory order step (mod\\candidate\\restore-local-puck-order-2.js) is in no setup list: the',
          'rem session sends it its own words in entry 4 only. The driver mod\\probe\\three-body-two-pucks-drive-2.js makes every',
          'rem press of the trials through the engine\'s test input, each on its state: DualityEquipment (the puck), Fire,',
          'rem UseDualitySwap (the swap) and AbilityCancel; the runner\'s gate stage (entries 2 and 3) presses DualityEquipment, Fire',
          'rem and UseDualitySwap and moves by the MoveForward and MoveRight axes. Test aids: the driver writes the view for its',
          'rem sweep and its aims (X away from close objects, Y 6 m or more from X\'s landing) and toward the discs before each of',
          'rem five pictures of the picture probe (mod\\probe\\screen-shot.js, following only around c2 and t2), written back after.',
          'rem The buy and sponsor menus are never opened. Terms: terms.md here. Made by make_twopucks2_cmd.py from',
          'rem ..\\stage15\\run-twopucks1.cmd. The lead films the game window beside it (record-game-window.ps1); not part of this.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
TWO = FS + '"three-body-two-pucks" tools\\start-merged.ps1 > nul'
ORDER = FS + '"restore-local-puck-order" tools\\start-merged.ps1 > nul'
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=twopucks1\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage15\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\stage15b\\session.patch\n')
swap('-before-twopucks1 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap('rem patch puts the five steps of stage 15 in for this session only. Read only.\n', 'rem patch puts the five steps of stage15b in for this session only. Read only.\n')
for a, b in zip(FIVE_OLD, FIVE_NEW):
    swap(FS + '"' + a + '"', FS + '"' + b + '"')
swap('the five steps of stage 15 with their check texts', 'the five steps of stage 15b with their check texts', 3)
swap('rem The patched launcher must name the five steps of stage 15b with their check texts, and no longer the line of a step they replace. Read only.\n',
     'rem The patched launcher must name the five steps of stage 15b with their check texts, and no longer the line of a step they replace; it must\n'
     'rem not name the factory order step (in no setup list). Read only.\n')
swap(FS + '"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul) && (echo %time% !!!!! the patched launcher still names a replaced step',
     FS + '"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul || ' + ORDER + ') && (echo %time% !!!!! the patched launcher still names a replaced step')
swap('" tools\\read-three-body-stage15.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage15b.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert [l for l in text.split('\n') if 'twopucks1' in l] == ['rem ..\\stage15\\run-twopucks1.cmd. The lead films the game window beside it (record-game-window.ps1); not part of this.']
assert 'read-three-body-stage15.py' not in text and 'stage15\\session.patch' not in text and 'three-body-two-pucks-drive.js' not in text
assert 'three-body-puck-key-5' not in text and 'three-body-two-pucks.js' not in text and 'two-pucks:1:' not in text
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             'set PATCH=tools\\pending\\three-body\\stage15b\\session.patch\n', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell',
             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'the live launcher names version 3 of the key step with its check text >>', 'the live launcher NAMES the two-pucks step',
             'the patched launcher names the five steps of stage 15b with their check texts', 'the patched launcher still names a replaced step',
             'the patched launcher no longer names a replaced step', 'after the session the live launcher does not name the two-pucks step',
             'after the session the live launcher names version 3 of the key step with its check text',
             'after the session the live launcher names the paint step and the small step'):
    assert kept in text, kept
assert text.count(TWO) == 2 and text.count(ORDER) == 1 and all(text.count(FS + '"' + b + '"') == 1 for b in FIVE_NEW)
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'the live launcher puts mod/candidate/three-body-puck-key-2.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names version 3 of the key step with its check text >>',
                             'the live launcher does not name the two-pucks step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'the patched launcher names the five steps of stage 15b with their check texts', 'the patched launcher no longer names a replaced step',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'after the session the live launcher does not name the two-pucks step',
                             'after the session the live launcher names version 3 of the key step with its check text',
                             'after the session the live launcher names the paint step and the small step', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    row = max(text.split('\n'), key=len)
    sys.exit('STOPPED, nothing written: line %d of the command is %d characters, over %d (cmd.exe cuts a line at 8,191): %s ... %s'
             % (text.split('\n').index(row) + 1, longest, LIMIT, row[:60], row[-60:]))
command = text.replace('\n', '\r\n').encode('ascii')
total = sum(5 for s in stages if s == 'idle') + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
pictures = sum(len(v) for v in reader.PICTURES.values())
summary = ('session.patch %d bytes; run-twopucks2.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d trials, %d pictures by the driver, '
           '2 gates, 4 entries); the runner\'s own waits %d s; %d scripts sent, the largest %s at %d bytes (limit %d)'
           % (len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(labels), pictures, total, len(sizes), biggest[0], biggest[1], SIZE_LIMIT))
if size_bad:
    print('SIZE RULE FAILED: ' + '; '.join(size_bad))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-twopucks2.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-twopucks2.cmd %s, sizes %s; %s' % (
        'the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', 'within the rule' if not size_bad else 'OVER THE RULE', summary))
    sys.exit(0 if all(same) and not size_bad else 1)
if size_bad:
    sys.exit('STOPPED, nothing written: the size rule')
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-twopucks2.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
