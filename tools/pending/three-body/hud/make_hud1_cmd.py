"""Make tools/pending/three-body/hud/session.patch and run-hud1.cmd (session hud1), or check them.

The session (terms: terms.md here): three bodies, stage 16, two spectres on the HUD. The step
mod/candidate/three-body-hud-spectres.js (version 1, NOT in the launcher) sent as script stages, with the facts and new
forms of mod/probe/three-body-hud-facts-2.js and the driver mod/probe/three-body-hud-drive.js, by store4's route (the
staged test build v81, the launcher's in-game setup with the travel word), ONE range entry, no gate, no leave. The live
launcher (tools/start-merged.ps1, read here, read only) must be in the state of 2026-12-11 19:20: git blob e3e344d,
naming the paint step, the small step, the colours step and the candidate key step mod/candidate/three-body-puck-key-2.js
with its check text, not version 1 (mod/three-body-puck-key.js), and not naming the HUD step. In any other state nothing
is written.

session.patch is stage 3's session-runner.patch byte for byte (the runner's -ThreeBodies and 'threebody' stage; the same
bytes as store4's session4.patch), applied for this session only and taken out afterwards.

run-hud1.cmd, from store4's command (tools/pending/three-body/store/run-store4.cmd, made by make_store4_cmd.py, read
only): every guard of it kept. Changed: the tag, the header, the patch's path, the step's file (in the required files and
in its blob guards before and after the session) and its git blob (the full id, by git hash-object with
core.autocrlf=false: the bytes as they are), the guard that the launcher does not name the step (now the HUD step), the
probes in the required files, the reader (tools/read-hud1.py, in the required files and at the end) and its exit
sentence, the stage list (tools/read-hud1.py PLAN, checked here). The series line of the launcher state names the HUD step.

Asserted on the plan: one range entry, no gate, no leave; the F words before the N words, each once; the N words in
their order, each once, a picture between each carrier's write and its put-back; the gate after the N words and before
the install; a picture before the install; the step's words install, colour-shadow, mark-off, mark-on and remove once
each, in that order; the driver's swap three times, select once, put-away once, after the install and before the
remove; no word of the driver or the step outside its own; the command's longest line under 8,000 characters (cmd.exe
cuts at 8,191). Every replacement must match exactly the stated number of times.

The size rule: every script the session sends is at most 64,000 bytes (the bridge refuses over 65,534 UTF-8 bytes,
tools/run-local-script.ps1 line 13; the runner puts a line of its own in front of a stage script): every path
mod/.../<name>.js named anywhere in the command, and the scripts the runner sends by itself on this route. Over it,
nothing is written and --check fails.

usage: python make_hud1_cmd.py <project folder> [--check] [--sizes-root DIR]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same and the size rule holds.
  --sizes-root DIR  takes the scripts' sizes from DIR instead of the project folder (for the test of the rule)."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'hud1'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'hud')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'store', 'run-store4.cmd')
spec = importlib.util.spec_from_file_location('hud1_reader', os.path.join(root, 'tools', 'read-hud1.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
BLOB_PREFIX = 'e3e344d'
STEP_FILE = 'mod/candidate/three-body-hud-spectres.js'
FACTS_FILE = 'mod/probe/three-body-hud-facts-2.js'
DRIVE_FILE = 'mod/probe/three-body-hud-drive.js'
OLD_STEP_BLOB = '2b11f597e250f74bfea6fff3d9a003441ccb8a5b'
OLD_MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
                'step with its check text, and not version 1 of the key step, and does not name the store step (session patch: the runner only)')


def git_blob(path):
    with open(path, 'rb') as handle:
        data = handle.read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest(), data


# ---- 0. the live launcher and the step (read only)
blob, launcher_bytes = git_blob(os.path.join(root, 'tools', 'start-merged.ps1'))
launcher = launcher_bytes.decode('utf-8', 'replace')
state = {'blob e3e344d': blob.startswith(BLOB_PREFIX),
         'the paint step': "@('mod/candidate/three-body-puck-paint.js'," in launcher,
         'the small step': 'three-body-paint-root' in launcher,
         'the colours step': "@('mod/three-body-colours.js'," in launcher,
         'the candidate key step with its check text': ("@('mod/candidate/three-body-puck-key-2.js'," in launcher and CHECK_TEXT in launcher),
         'no version 1 of the key step': "@('mod/three-body-puck-key.js'," not in launcher,
         'no HUD step': 'three-body-hud' not in launcher}
if not all(state.values()):
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows: %s (live blob %s)'
             % (', '.join('%s %s' % (k, v) for k, v in state.items()), blob[:12]))
step_blob, step_bytes = git_blob(os.path.join(root, *STEP_FILE.split('/')))
step_text = step_bytes.decode('ascii')
assert "const STEP='three-body-hud-spectres',VERSION=1," in step_text and "const CHECK=STEP+':'+VERSION+':installed';" in step_text, 'the step is not version 1 with its check text'
assert "/^(install|state|remove|mark-on|mark-off)$/.test(raw)||/^colour-(none|shadow|image)$/.test(raw)" in step_text, 'the step does not take its words'
for path in (STEP_FILE, FACTS_FILE, DRIVE_FILE):
    with open(os.path.join(root, *path.split('/')), 'rb') as handle:
        data = handle.read()
    assert b'\r' not in data and all(ch < 128 for ch in data), path + ' is not ASCII with LF line ends'
with open(os.path.join(root, *FACTS_FILE.split('/')), encoding='ascii') as handle:
    facts_text = handle.read()
with open(os.path.join(root, *DRIVE_FILE.split('/')), encoding='ascii') as handle:
    drive_text = handle.read()
assert "word==='gate'" in facts_text and "global.threeBodyHudGate=" in facts_text and 'global.threeBodyHudGate' in step_text
assert reader.MADE_FOR.startswith('this command was made for a live launcher of git blob ' + BLOB_PREFIX + ' ') and 'does not name the HUD step' in reader.MADE_FOR
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch: stage 3's runner patch, byte for byte (the same bytes as store4's session4.patch)
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    patch = handle.read()
with open(os.path.join(root, 'tools', 'pending', 'three-body', 'store', 'session4.patch'), 'rb') as handle:
    assert handle.read() == patch, "store4's session4.patch is no longer stage 3's runner patch"
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n') and patch.count(b'diff --git ') == 1

# ---- 2. the plan
stages = reader.STAGES
HF, ST, D, S = reader.HF, reader.ST, reader.D, reader.S
assert HF == 'script:' + FACTS_FILE + ':' and ST == 'script:' + STEP_FILE + ':' and D == 'script:' + DRIVE_FILE + ':'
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
assert not [s for s in numbered if s.split(':')[1] not in (FACTS_FILE, DRIVE_FILE, STEP_FILE, 'mod/probe/screen-shot.js', 'mod/probe/three-body-facts.js')]
assert numbered[0] == reader.F + ':2' and [s for s in numbered if 'three-body-facts.js' in s] == [numbered[0]]
words = lambda prefix: [s.split(':')[2] for s in stages if s.startswith(prefix)]
fw = words(HF)
assert fw[:len(reader.FACT_WORDS)] == reader.FACT_WORDS
assert fw[len(reader.FACT_WORDS):] == reader.NEW_WORDS + ['f-parents', 'gate'], fw
for w in reader.NEW_WORDS:
    assert "word==='%s'" % w in facts_text or ("'%s'" % w in facts_text), 'the facts probe does not take ' + w
sw = words(ST)
assert [w for w in sw if w != 'state'] == ['install', 'colour-shadow', 'mark-off', 'mark-on', 'remove'], sw
dw = words(D)
for w in dw:
    assert w in ('fields', 'swap', 'select', 'put-away', 'tree', 'state') or re.match(r'^read-[a-z0-9-]+$', w), w
assert dw.count('swap') == 3 and dw.count('select') == 1 and dw.count('put-away') == 1 and dw.count('tree') == 1 and dw[0] == 'fields'
idx = lambda stage: [i for i, s in enumerate(stages) if s == stage]
gate_at, install_at, remove_at = idx(HF + 'gate')[0], idx(ST + 'install:2')[0], idx(ST + 'remove:2')[0]
first_n = idx(HF + reader.NEW_WORDS[0])[0]
assert max(idx(HF + w)[0] for w in reader.FACT_WORDS if w != 'f-parents') < first_n and idx(HF + 'f-parents')[0] < first_n
assert first_n < gate_at < idx(S + 'shot-before:1')[0] < install_at
for c in ('n-shadow', 'n-image'):
    k = idx(HF + c)[0]
    assert stages[k + 1] == S + 'shot-%s:1' % c and stages[k + 2] == HF + c + '-back'
acts = [i for i, s in enumerate(stages) if s in (D + 'swap:4', D + 'select:4', D + 'put-away:2')]
assert acts and install_at < min(acts) and max(acts) < remove_at
assert stages[remove_at:] == [ST + 'remove:2', ST + 'state', D + 'tree', S + 'shot-after:1', S + 'state', 'threebody']
assert reader.SHOTS == ['n-shadow', 'n-image', 'before', 'install', 'colour', 'b1', 'b2', 'b3', 'select', 'mark-off', 'after']
# The driver presses only these three actions (the terms' list for the film's captions); no Fire.
assert set(re.findall(r"const PUCK='(\w+)',SWAP='(\w+)',CANCEL='(\w+)';", drive_text)[0]) == set(['DualityEquipment', 'UseDualitySwap', 'AbilityCancel'])
assert "'Fire'" not in drive_text and 'FIRE' not in drive_text

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store4 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

HEADER = ['@echo off',
          'rem Three bodies, stage 16: two spectres on the HUD, tag ' + TAG + ', on the staged test build v81, by store4\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), ONE range entry, the paint step and',
          'rem the key step version 3 installed by the three-body start\'s own setup. Made for: ' + MADE_FOR + '.',
          'rem The session patch is stage 3\'s session-runner.patch alone (as store4\'s), applied for this session only and taken out',
          'rem afterwards (the runner, the launcher and the readiness step checked by their hashes).',
          'rem The step mod\\candidate\\three-body-hud-spectres.js (version 1, git blob ' + step_blob[:12] + ', NOT in the launcher) is sent as',
          'rem script stages after the facts and the new forms of mod\\probe\\three-body-hud-facts-2.js, each alone, and its gate.',
          'rem The driver mod\\probe\\three-body-hud-drive.js presses, by the engine\'s test input only: the swap key three times, the',
          'rem puck key twice, the cancel once. No Fire, no menu, no key binding, setting or saved file touched. The session ends',
          'rem without leaving the range: the runner closes the client. Terms: terms.md here. Made by make_hud1_cmd.py from',
          'rem tools\\pending\\three-body\\store\\run-store4.cmd.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


NOHUD = '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-hud" tools\\start-merged.ps1 > nul'
SBLOB = ('"%GIT%" -c core.autocrlf=false hash-object mod\\candidate\\three-body-hud-spectres.js 2> nul | "%SystemRoot%\\System32\\findstr.exe" /b /l /c:"'
         + step_blob + '" > nul')
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store4\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session4.patch\n', 'set PATCH=tools\\pending\\three-body\\hud\\session.patch\n')
swap('-before-store4 and', '-before-' + TAG + ' and')
swap('echo %time% ' + OLD_MADE_FOR + ' >> %SERIES%\n', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
# The required files: the store's probes and step replaced by this build's.
swap(' mod\\probe\\store-facts.js mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-store-2.js ',
     ' mod\\probe\\three-body-hud-facts-2.js mod\\probe\\three-body-hud-drive.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-hud-spectres.js ')
# The step's file in its two blob guards (one of them naming it twice), its blob, and the step's name in the guards' words.
swap('mod\\candidate\\three-body-store-2.js', 'mod\\candidate\\three-body-hud-spectres.js', 3)
swap(OLD_STEP_BLOB, step_blob, 3)
swap('git blob ' + OLD_STEP_BLOB[:12], 'git blob ' + step_blob[:12], 4)
swap('/c:"three-body-store" tools\\start-merged.ps1', '/c:"three-body-hud" tools\\start-merged.ps1')
swap('the store step', 'the HUD step', 11)
swap('The store step', 'The HUD step')
swap(' tools\\read-store4.py) do if not exist', ' tools\\read-hud1.py) do if not exist')
swap('" tools\\read-store4.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-hud1.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the ten trials as predicted)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the eight trials as predicted)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
assert text[start:end].count('mod/candidate/three-body-store-2.js:') == 34
text = text[:start] + ','.join(stages) + text[end:]
body = text.split('\n')
assert not [l for l in body if re.search(r'store', l.replace('restore', '')) and not l.startswith('rem ')], [l for l in body if re.search(r'store', l.replace('restore', '')) and not l.startswith('rem ')][:3]
assert not [l for l in body[len(HEADER):] if re.search(r'store', l.replace('restore', ''))], 'a line after the header names the store'
assert OLD_STEP_BLOB[:12] not in text and 'session4.patch' not in text and 'through-gate' not in text
# The guards of the store4 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\hud\\session.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'mod\\probe\\three-body-hud-facts-2.js mod\\probe\\three-body-hud-drive.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-hud-spectres.js tools\\read-three-body-stage1.py',
             ' tools\\read-hud1.py) do if not exist',
             'the live launcher names the paint step and the small step >>', 'after the session the live launcher names the paint step and the small step >>',
             'the live launcher names the candidate key step with its check text >>', 'the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^)',
             'the live launcher does not name the HUD step >>'):
    assert kept in text, kept
assert text.count(NOHUD) == 1 and text.count(SBLOB) == 2
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'tasklist.exe', 'the live launcher puts mod/three-body-colours.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names the candidate key step with its check text >>',
                             'the live launcher does not name version 1 of the key step >>', 'the live launcher does not name the HUD step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"',
                             'the live launcher is git blob ' + BLOB_PREFIX, 'the HUD step is git blob ' + step_blob[:12],
                             'apply -R --check %PATCH% > nul 2> nul && (echo', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1', 'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n',
                             'after the session the live launcher names the paint step and the small step >>',
                             'after the session the live launcher names the candidate key step with its check text >>',
                             'after the session the live launcher is git blob ' + BLOB_PREFIX, 'after the session the HUD step is git blob ' + step_blob[:12],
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

# ---- 4. the size rule: every script the session sends, at most SIZE_LIMIT bytes
SIZE_LIMIT = 64000
sizes_root = sys.argv[sys.argv.index('--sizes-root') + 1] if '--sizes-root' in sys.argv[2:] else root
with open(os.path.join(root, 'tools', 'run-hands-off-session.ps1'), encoding='utf-8-sig', errors='replace') as handle:
    runner = handle.read()
# The scripts the runner sends by itself on this route: the practice start, the picture pipeline's info, the frame probe.
RUNNER_SENDS = ['mod/probe/start-practice.js', 'mod/probe/shot-pipeline-info.js', 'mod/probe/frame-rate-start.js', 'mod/probe/frame-rate-collect.js']
for rel in RUNNER_SENDS:
    assert ("'" + rel + "'") in runner, rel
named = set(m.replace('\\', '/') for m in re.findall(r'mod[\\/][A-Za-z0-9._\\/-]+?\.js', text))
# Two paths are named only by the guard that they must NOT exist (this session sends neither): not sent, not sized.
absent_line = [l for l in text.split('\n') if 'IS THERE: this session sends neither setup step' in l]
assert len(absent_line) == 1
ABSENT = set(m.replace('\\', '/') for m in re.findall(r'mod[\\/][A-Za-z0-9._\\/-]+?\.js', absent_line[0]))
assert ABSENT == set(['mod/candidate/three-body-puck-key.js', 'mod/candidate/three-body-colours.js']), ABSENT
assert not [l for l in text.split('\n') if l not in absent_line and any(x.replace('/', '\\') in l or x in l for x in ABSENT)]
named -= ABSENT
sizes, size_bad = {}, []
for rel in sorted(named | set(RUNNER_SENDS)):
    try:
        sizes[rel] = os.path.getsize(os.path.join(sizes_root, rel.replace('/', os.sep)))
    except OSError:
        size_bad.append('%s cannot be read' % rel)
        continue
    if sizes[rel] > SIZE_LIMIT:
        size_bad.append('%s is %d bytes, over %d' % (rel, sizes[rel], SIZE_LIMIT))
largest = sorted(sizes.items(), key=lambda x: -x[1])[:3]
size_line = 'size rule: %d scripts sent, %s; the three largest: %s' % (
    len(sizes), 'all at most %d bytes' % SIZE_LIMIT if not size_bad else 'REFUSED: ' + '; '.join(size_bad),
    ', '.join('%s %d bytes' % (k, v) for k, v in largest))
print(size_line)
summary = ('launcher blob %s; HUD step blob %s; session.patch %d bytes; run-hud1.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script '
           'stages, %d of them the step\'s; %d pictures); the runner\'s own waits %d s'
           % (blob[:7], step_blob[:12], len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(sw), len(reader.SHOTS), waits))
if size_bad and not CHECK:
    sys.exit('STOPPED, nothing written: ' + size_line)
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-hud1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-hud1.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) and not size_bad else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-hud1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
