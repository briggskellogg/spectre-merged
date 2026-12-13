"""Make tools/pending/three-body/store/session5.patch and run-storestart1.cmd (session storestart1), or check them.

The session (terms: terms5.md here): the three-body store in a start of its own. The launcher's new switch
-ThreeBodyStore (launcher.patch here) puts the store step mod/candidate/three-body-store-2.js into the three-body setup
list; the runner (runner5.patch here: stage 3's runner patch, -ThreeBodyStore passed on, -ReenterWithoutAim) starts the
launcher with it; two range entries; the buy menu closed only by mod/probe/store-close-hold.js under its hold of the
save call. The live launcher (tools/start-merged.ps1, read here, read only) must be in the state store4 was made for:
git blob e3e344d, naming the paint step, the small step and the candidate key step with its check text, not version 1,
and not naming the store step. The live runner must be the blob runner5.patch was made against. Otherwise nothing is
written.

session5.patch: runner5.patch followed by launcher.patch, byte for byte. Asserted: each one file, LF, ASCII; each index
line names the live file's blob; runner5.patch holds every line stage 3's runner patch adds and removes, and adds only
the lines named here besides; launcher.patch adds and removes only the code lines named here (comment lines aside).

run-storestart1.cmd, from store4's command (run-store4.cmd here, read only): every guard of it kept. Changed: the tag,
the header, the patch's name, the reader, the required files (the hold probe added), a blob guard of the hold probe
before and after the session, the line said after the patch is applied, a guard once the patch is in (the patched
launcher must name the store step with its check text and its switch, else the patch comes out and nothing starts), a
guard after the session (the live launcher no longer names the store step), the runner's switches, the stage list
(tools/read-storestart1.py PLAN, checked here).

The size rule: every script the session sends must be at most 64,000 bytes (the bridge's sender refuses over 65,534
UTF-8 bytes, tools/run-local-script.ps1 line 13; the runner puts one line of its own in front of a stage script): every
mod/.../*.js named in the command and the scripts the runner sends by itself (its menu frame probe, the practice start,
the range info, the aim probe pair). Over the limit: nothing is written, and --check fails.

usage: python make_storestart1_cmd.py <project folder> [--check] [--sizes-root DIR]
  --check       writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
                only when both are the same and the size rule holds.
  --sizes-root  reads the scripts' sizes under DIR instead of the project folder (for the offline test only)."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'storestart1'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'store')
src = os.path.join(here, 'run-store4.cmd')
spec = importlib.util.spec_from_file_location('storestart1_reader', os.path.join(root, 'tools', 'read-storestart1.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
BLOB_PREFIX = 'e3e344d'
STEP_FILE = 'mod/candidate/three-body-store-2.js'
STEP_BLOB = '2b11f597e250f74bfea6fff3d9a003441ccb8a5b'
HOLD_FILE = 'mod/probe/store-close-hold.js'
STORE4_MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
                   'step with its check text, and not version 1 of the key step, and does not name the store step (session patch: the runner only)')


def git_blob(path):
    with open(path, 'rb') as handle:
        data = handle.read()
    return hashlib.sha1(b'blob %d\0' % len(data) + data).hexdigest(), data


# ---- 0. the live launcher, the live runner, the store step and the hold probe (read only)
blob, launcher_bytes = git_blob(os.path.join(root, 'tools', 'start-merged.ps1'))
launcher = launcher_bytes.decode('utf-8', 'replace')
state = {'blob e3e344d': blob.startswith(BLOB_PREFIX),
         'the paint step': "@('mod/candidate/three-body-puck-paint.js'," in launcher,
         'the small step': 'three-body-paint-root' in launcher,
         'the colours step': "@('mod/three-body-colours.js'," in launcher,
         'the candidate key step with its check text': ("@('mod/candidate/three-body-puck-key-2.js'," in launcher and CHECK_TEXT in launcher),
         'no version 1 of the key step': "@('mod/three-body-puck-key.js'," not in launcher,
         'no store step': 'three-body-store' not in launcher,
         'no store switch': 'ThreeBodyStore' not in launcher}
if not all(state.values()):
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows: %s (live blob %s)'
             % (', '.join('%s %s' % (k, v) for k, v in state.items()), blob[:12]))
runner_blob, runner_bytes = git_blob(os.path.join(root, 'tools', 'run-hands-off-session.ps1'))
step_blob, step_bytes = git_blob(os.path.join(root, *STEP_FILE.split('/')))
assert step_blob == STEP_BLOB, 'the store step is not the version 2 file store4 ran (%s)' % step_blob[:12]
hold_blob, hold_bytes = git_blob(os.path.join(root, *HOLD_FILE.split('/')))
assert b'\r' not in hold_bytes and all(ch < 128 for ch in hold_bytes), 'the hold probe is not LF and ASCII'
hold_text = hold_bytes.decode('ascii')
assert "const PROBE='store-close-hold',VERSION=1" in hold_text
assert "const WORDS=['hold-try-set','hold-try-read','hold-on','close','hold-state','hold-off'];" in hold_text
assert "global.scriptStageWord='';" in hold_text, 'the hold probe does not clear the word'
assert reader.MADE_FOR.startswith('this command was made for a live launcher of git blob ' + BLOB_PREFIX + ' ')
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch: runner5.patch, then launcher.patch
parts = []
for name, target in (('runner5.patch', b'tools/run-hands-off-session.ps1'), ('launcher.patch', b'tools/start-merged.ps1')):
    with open(os.path.join(here, name), 'rb') as handle:
        data = handle.read()
    assert data.startswith(b'diff --git a/' + target + b' b/' + target + b'\n'), name
    assert data.endswith(b'\n') and b'\r' not in data and all(ch < 128 for ch in data), name
    assert data.count(b'diff --git ') == 1, name
    parts.append(data)


def index_of(data):
    m = re.search(rb'\nindex ([0-9a-f]{7,40})\.\.([0-9a-f]{7,40}) ', data)
    return m.group(1).decode() if m else None


assert index_of(parts[0]) and runner_blob.startswith(index_of(parts[0])), 'runner5.patch was not made against the live runner (%s, live %s)' % (index_of(parts[0]), runner_blob[:12])
assert index_of(parts[1]) and blob.startswith(index_of(parts[1])), 'launcher.patch was not made against the live launcher (%s, live %s)' % (index_of(parts[1]), blob[:12])


def changed(data):
    rows = data.split(b'\n')
    return ([l for l in rows if l.startswith(b'+') and not l.startswith(b'+++')], [l for l in rows if l.startswith(b'-') and not l.startswith(b'---')])


with open(os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch'), 'rb') as handle:
    stage3 = handle.read()
a3, r3 = changed(stage3)
a5, r5 = changed(parts[0])
param_old = [l for l in r3 if l.startswith(b'-      [string]$Kits')]
AIM_OLD = b"-                    Probe 'aim-reentry' \"{adsToggles:2,durationMs:3600,sampleMs:1}\" 3600"
assert len(param_old) == 1 and r5 == r3 + [AIM_OLD], 'runner5.patch does not remove exactly what stage 3\'s runner patch removes, and the aim probe line'
param3 = [l for l in a3 if l.startswith(b'+      [string]$Kits')]
assert len(param3) == 1 and param3[0].endswith(b'[switch]$ThreeBodies,')
extra = [l for l in a5 if l not in a3]
assert extra == [param3[0] + b' [switch]$ThreeBodyStore, [switch]$ReenterWithoutAim,',
                 b"+# The three-body store (tools/pending/three-body/store/runner5.patch, applied only for one session): the launcher's own",
                 b"+# -ThreeBodyStore switch, passed as the start file passes it (the launcher refuses it without -ThreeBodies).",
                 b"+if ($ThreeBodyStore) { $arguments += '-ThreeBodyStore' }",
                 b"+                    # -ReenterWithoutAim (runner5.patch): no aim recording at the second entry; that probe presses AltFire.",
                 b"+                    if ($ReenterWithoutAim) { Say 'reenter: no aim recording (-ReenterWithoutAim; it would press AltFire)' }",
                 b"+                    else { Probe 'aim-reentry' \"{adsToggles:2,durationMs:3600,sampleMs:1}\" 3600 }"], extra
assert [l for l in a3 if l not in a5] == param3, 'runner5.patch drops a line of stage 3\'s runner patch'
al, rl = changed(parts[1])
assert [l for l in rl if not l.startswith(b'-#')] == [
    b'-      [switch]$ThreeBodies)',
    b'-function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {',
    b"-        if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime 'range-setup-manifest.txt') $root }"], rl
assert [l for l in al if not l.startswith(b'+#')] == [
    b'+      [switch]$ThreeBodies, [switch]$ThreeBodyStore)',
    b"+if ($ThreeBodyStore -and !$ThreeBodies) { throw 'The three-body store (-ThreeBodyStore) requires -ThreeBodies.' }",
    b"+if ($ThreeBodyStore -and !$threeBodyBatch) { throw 'The three-body store (-ThreeBodyStore) requires the in-game setup route (build v81 or newer).' }",
    b"+if ($ThreeBodyStore) { Write-Output '" + reader.STORE_SENTENCE.encode() + b"' }",
    b'+function Add-ThreeBodySetupSteps([string]$Path, [string]$Root, [switch]$Store) {',
    b"+    if ($Store) { $steps += , @('mod/candidate/three-body-store-2.js', \"${q}check${q}:${q}three-body-store:2:installed${q}\") }",
    b"+        if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime 'range-setup-manifest.txt') $root -Store:$ThreeBodyStore }"], al
assert reader.STORE_CHECK_TEXT == '"check":"three-body-store:2:installed"'
patch = b''.join(parts)

# ---- 2. the plan
stages = reader.STAGES
SF, SM, ST, H, S = reader.SF, reader.SM, reader.ST, reader.H, reader.S
assert ST == 'script:' + STEP_FILE + ':' and H == 'script:' + HOLD_FILE + ':'
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    # the runner's own rules for a script stage (tools/run-hands-off-session.ps1 336-338)
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert [s for s in stages if not s.startswith('script:')] == ['threebody', 'idle', 'threebody', 'leave', 'reenter', 'threebody', 'idle', 'threebody'], \
    [s for s in stages if not s.startswith('script:')]
assert stages[0] == 'threebody' and stages[-1] == 'threebody'
assert not [s for s in numbered if s.split(':')[1] not in ('mod/probe/store-facts.js', 'mod/probe/store-menu-2.js', 'mod/probe/screen-shot.js',
                                                          'mod/probe/three-body-facts.js', STEP_FILE, HOLD_FILE)]
leave = stages.index('leave')
first, second = stages[:leave], stages[leave:]
assert [s for s in numbered if 'three-body-facts' in s] == [reader.F + ':2'] * 2 and numbered[0] == reader.F + ':2'
assert second[:7] == ['leave', 'reenter', 'threebody', reader.F + ':2', 'idle', SM + 'state', ST + 'state']
assert set(s.split(':')[2] for s in stages if s.startswith(SF)) <= set(['hud-1', 'hud-2'])
menu_words = [s.split(':')[2] for s in stages if s.startswith(SM)]
assert set(menu_words) <= set(['state', 'open-buy', 'place-read'] + ['buy-brief-%d' % n for n in range(1, 11)]), sorted(set(menu_words))
assert menu_words.count('open-buy') == 4
step_words = [s.split(':')[2] for s in stages if s.startswith(ST)]
for w in step_words:
    assert w in ('state', 'remove') or re.match(r'^(select|click)-(alpha|beta|omega)$', w) or re.match(r'^(buy|press)-weapon_[a-z0-9_]+$', w), w
# The session never installs the step itself: the setup does, at both entries.
assert 'install' not in step_words and step_words.count('remove') == 1 and stages.index(ST + 'remove:2') > leave
assert not [s for s in stages if s.startswith(ST + 'try-')]
hold_words = [s.split(':')[2] for s in stages if s.startswith(H)]
assert set(hold_words) <= set(['hold-try-set', 'hold-try-read', 'hold-on', 'close', 'hold-state', 'hold-off'])
assert not [s for s in second if s.startswith(H)], 'no hold word after the leave'
idx = lambda st: [i for i, s in enumerate(stages) if s == st]
opens = idx(SM + 'open-buy:2')
closes = idx(H + 'close:2')
assert len(closes) == reader.CLOSES == 3 and len(opens) == 4
# The tries first: hold-try-set, hold-try-read, then the hold alone, all before the first opening and the first close.
ht = [i for i, s in enumerate(stages) if s.startswith(H)][:5]
assert [stages[i].split(':')[2] for i in ht] == ['hold-try-set', 'hold-try-read', 'hold-on', 'hold-state', 'hold-off'] and ht[-1] < opens[0] and ht == list(range(ht[0], ht[0] + 5))
# Every close: right after a hold-on; followed by hold-state, the step's state and hold-off; the menu open before it.
for c in closes:
    assert stages[c - 1] == H + 'hold-on' and stages[c + 1:c + 4] == [H + 'hold-state', ST + 'state', H + 'hold-off'], c
    assert max(o for o in opens if o < c) > max([x for x in closes if x < c] or [-1]), 'a close without an opening before it'
# Every opening after the first comes after a close (the menu is never opened twice without a close between).
for o in opens[1:]:
    assert max(c for c in closes if c < o) > max(x for x in opens if x < o)
# The first world ends with the menu closed: the last close after the last opening before the leave; then only reads.
assert max(o for o in opens if o < leave) < closes[-1] < leave
assert first[closes[-1] + 3:] == [H + 'hold-off', S + 'shot-closed-3:1', H + 'hold-state', S + 'state', SM + 'state', 'threebody'], first[closes[-1] + 3:]
# The last script stage before the leave clears the word (the menu probe does: mod/probe/store-menu-2.js 97).
assert [s for s in first if s.startswith('script:')][-1] == SM + 'state'
# The second world: one opening, never closed; the removal on the open menu; the end.
assert [o for o in opens if o > leave] == [opens[-1]] and not [c for c in closes if c > leave]
assert stages[-6:] == [ST + 'remove:2', ST + 'state', SM + 'place-read', S + 'shot-removed:1', S + 'state', 'threebody']
# Every buy word of the plan, its select before it, a state after it; the press before its buy.
for body, gun, how in reader.ORDER_OF_BODIES:
    c, sel, b = idx(ST + 'click-' + body)[0], idx(ST + 'select-' + body)[0], idx(ST + 'buy-' + gun + ':2')[0]
    assert c + 1 == sel < b and stages[b + 1] == ST + 'state'
    if how == 'press':
        assert idx(ST + 'press-' + gun + ':2') == [b - 1]
mb = idx(ST + 'buy-' + reader.MORE[1] + ':2')
assert len(mb) == 1 and stages[mb[0] - 1] == ST + 'select-' + reader.MORE[0] and stages[mb[0] + 1] == ST + 'state' and closes[1] < mb[0] < closes[2]
assert sorted(w[4:] for w in step_words if w.startswith('buy-')) == sorted([g for _b, g, _h in reader.ORDER_OF_BODIES] + [reader.MORE[1]])
assert all(g in reader.PRICE for g in [g for _b, g, _h in reader.ORDER_OF_BODIES] + [reader.MORE[1]])
# Every buy inside an opening (after an opening, before the next close).
for i, s in enumerate(stages):
    if s.startswith(ST + 'buy-') or s.startswith(ST + 'press-') or s.startswith(ST + 'click-') or s.startswith(ST + 'select-'):
        assert max(o for o in opens if o < i) > max([c for c in closes if c < i] or [-1]), s
# The brief pages right after the first opening; every reading's pages together and in order.
brief = [i for i, s in enumerate(stages) if s.startswith(SM + 'buy-brief-')]
assert brief == list(range(opens[0] + 1, opens[0] + 1 + reader.BRIEF_PAGES))
ROLES = [r for _, r in reader.PLAN]
for label, roles, kind in reader.GROUPS:
    p = [ROLES.index(r) for r in roles]
    assert p == list(range(p[0], p[0] + len(roles))), label
assert reader.SHOTS_FIRST == ['opened', 'closed-1', 'reopened-1', 'beta', 'omega', 'alpha', 'closed-2', 'reopened-2', 'more', 'closed-3']
assert reader.SHOTS_SECOND == ['entry-2', 'removed']
assert ROLES.index('shots-first') < leave and ROLES.index('shots-end') == len(ROLES) - 2

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the store4 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
HEADER = ['@echo off',
          'rem Three bodies, the store in a start of its own: tag ' + TAG + ', on the staged test build v81, the launcher\'s in-game setup with the',
          'rem travel word, TWO range entries. Made for: ' + MADE_FOR + '.',
          'rem The session patch session5.patch is runner5.patch (stage 3\'s runner patch, -ThreeBodyStore passed on, -ReenterWithoutAim)',
          'rem followed by launcher.patch (the launcher\'s -ThreeBodyStore switch: the store step in the three-body setup list),',
          'rem applied for this session only and taken out afterwards (the runner, the launcher and the readiness step checked by their',
          'rem hashes). The setup installs the store step (mod\\candidate\\three-body-store-2.js, git blob ' + step_blob[:12] + ') at both',
          'rem entries; the session never sends it to install. The buy menu is opened by its key\'s routine and closed ONLY by',
          'rem mod\\probe\\store-close-hold.js (git blob ' + hold_blob[:12] + ') under its hold of the save call (the menu\'s OnExit calls',
          'rem SaveIfDirty): the hold tried alone first, then three closes. It changes the money and the bodies\' guns in memory only.',
          'rem The session ends with the menu open after the removal: the runner closes the client. Terms: terms5.md here. Made by',
          'rem make_storestart1_cmd.py from run-store4.cmd here.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


HBLOB = ('"%GIT%" -c core.autocrlf=false hash-object mod\\probe\\store-close-hold.js 2> nul | "%SystemRoot%\\System32\\findstr.exe" /b /l /c:"'
         + hold_blob + '" > nul')
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=store4\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\store\\session4.patch\n', 'set PATCH=tools\\pending\\three-body\\store\\session5.patch\n')
swap('-before-store4 and', '-before-' + TAG + ' and')
swap('echo %time% ' + STORE4_MADE_FOR + ' >> %SERIES%\n', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
swap(' mod\\candidate\\three-body-store-2.js tools\\read-three-body-stage1.py', ' mod\\candidate\\three-body-store-2.js mod\\probe\\store-close-hold.js tools\\read-three-body-stage1.py')
swap(' tools\\read-store4.py) do if not exist', ' tools\\read-storestart1.py) do if not exist')
swap('" tools\\read-store4.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-storestart1.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the ten trials as predicted)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer pass: R complete and the ' + str(len(reader.TRIALS)) + ' trials as predicted)')
swap('rem The live launcher must not name the store step: this session sends it as script stages. Read only.\n',
     'rem The live launcher must not name the store step before the patch: the session patch puts it in for this session only. Read only.\n')
# The hold probe's blob, before the patch (after the store step's) and after the session (after the store step's).
before_step = text.index('rem The patch must not be in already')
swap(text[before_step:before_step + len('rem The patch must not be in already')],
     'rem The hold probe must be the file this command was made for: git blob ' + hold_blob + '. Read only.\n'
     + HBLOB + ' && (echo %time% the hold probe is git blob ' + hold_blob[:12] + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! the hold probe is NOT git blob '
     + hold_blob[:12] + ' ^(mod\\probe\\store-close-hold.js changed since this command was made, or missing^); nothing is started >> %SERIES% & echo !!!!! the hold probe '
     'is not the file this command was made for; see %SERIES% & goto done)\nrem The patch must not be in already')
swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%\n',
     'echo %time% session patch applied to tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 >> %SERIES%\n'
     'rem The patched launcher must name the store step with its check text and its switch (else the patch comes out). Read only.\n'
     + FS + '"@(\'mod/candidate/three-body-store-2.js\'," tools\\start-merged.ps1 > nul && ' + FS + '"three-body-store:2:installed" tools\\start-merged.ps1 > nul && '
     + FS + '"[switch]$ThreeBodyStore)" tools\\start-merged.ps1 > nul && (echo %time% the patched launcher names the store step with its check text and its switch >> %SERIES%) || '
     '(echo %time% !!!!! the patched launcher does NOT name the store step with its check text and its switch ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% '
     '& echo !!!!! the patched launcher does not name the store step; see %SERIES% & goto restore)\n')
after_step = 'rem After the session the store step must be the same blob. Read only.\n'
k = text.index(after_step)
k_end = text.index('\n', k + len(after_step)) + 1
swap(text[k:k_end], text[k:k_end]
     + 'rem After the session the hold probe must be the same blob, and the live launcher must no longer name the store step. Read only.\n'
     + HBLOB + ' && (echo %time% after the session the hold probe is git blob ' + hold_blob[:12] + ' ^(the full id checked^) >> %SERIES%) || (echo %time% !!!!! after the '
     'session the hold probe is NOT git blob ' + hold_blob[:12] + ' >> %SERIES% & echo !!!!! after the session the hold probe is not the file this command was made for; see %SERIES%)\n'
     + FS + '"three-body-store" tools\\start-merged.ps1 > nul && (echo %time% !!!!! after the session the live launcher NAMES the store step ^(tools\\start-merged.ps1^) >> %SERIES% '
     '& echo !!!!! after the session the live launcher names the store step; see %SERIES%) || (echo %time% after the session the live launcher does not name the store step >> %SERIES%)\n')
swap('-File tools\\run-hands-off-session.ps1 -Tag %TAG% -ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ',
     '-File tools\\run-hands-off-session.ps1 -Tag %TAG% -ThreeBodies -ThreeBodyStore -ReenterWithoutAim -BuildVersion 81 -IdleSeconds 5 -Stages ')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',threebody'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert not [l for l in text.split('\n') if 'store4' in l and not l.startswith('rem ')], [l for l in text.split('\n') if 'store4' in l and not l.startswith('rem ')][:3]
assert 'read-store4.py' not in text and 'session4.patch' not in text and STORE4_MADE_FOR not in text and 'through-gate' not in text
assert 'three-body-store.js' not in text
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'logs\\range-setup-result-%TAG%-entry-*.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\store\\session5.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell', 'echo stop> logs\\%TAG%-setup-watch-stop.txt',
             '-ThreeBodies -ThreeBodyStore -ReenterWithoutAim -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'mod\\probe\\store-menu-2.js mod\\probe\\screen-shot.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-store-2.js mod\\probe\\store-close-hold.js',
             ' tools\\read-storestart1.py) do if not exist',
             'the live launcher names the paint step and the small step >>', 'after the session the live launcher names the paint step and the small step >>',
             'the live launcher names the candidate key step with its check text >>', 'the live launcher is git blob ' + BLOB_PREFIX + ' ^(the full id checked^)',
             'the live launcher does not name the store step >>', 'the store step is git blob ' + step_blob[:12],
             'the patched launcher names the store step with its check text and its switch', 'after the session the live launcher does not name the store step'):
    assert kept in text, kept
assert text.count(HBLOB) == 2 and text.count(step_blob) == 3
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'tasklist.exe', 'the live launcher puts mod/three-body-colours.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names the candidate key step with its check text >>',
                             'the live launcher does not name version 1 of the key step >>', 'the live launcher does not name the store step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"',
                             'the live launcher is git blob ' + BLOB_PREFIX, 'the store step is git blob ' + step_blob[:12], 'the hold probe is git blob ' + hold_blob[:12],
                             'apply -R --check %PATCH% > nul 2> nul && (echo', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'the patched launcher names the store step with its check text and its switch',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1', 'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n',
                             'after the session the live launcher names the paint step and the small step >>',
                             'after the session the live launcher names the candidate key step with its check text >>',
                             'after the session the live launcher is git blob ' + BLOB_PREFIX, 'after the session the store step is git blob ' + step_blob[:12],
                             'after the session the hold probe is git blob ' + hold_blob[:12], 'after the session the live launcher does not name the store step',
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

# ---- 4. the size rule: every script the session sends, at most SIZE_LIMIT bytes
SIZE_LIMIT = 64000
sizes_root = sys.argv[sys.argv.index('--sizes-root') + 1] if '--sizes-root' in sys.argv[2:] else root
runner_text = runner_bytes.decode('utf-8', 'replace')
RUNNER_SENDS = ['mod/probe/frame-rate-start.js', 'mod/probe/frame-rate-collect.js', 'mod/probe/start-practice.js', 'mod/probe/shot-pipeline-info.js',
                'mod/probe/feel-probe-start.js', 'mod/probe/feel-probe-collect.js']
for rel in RUNNER_SENDS:
    assert ("'" + rel + "'") in runner_text, rel
# The two files the command requires to be ABSENT (its guard: no copy of a setup step under mod\candidate) are not sent.
ABSENT = ['mod/candidate/three-body-puck-key.js', 'mod/candidate/three-body-colours.js']
assert 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F' in text
named = set(m.replace('\\', '/') for m in re.findall(r'mod[\\/][A-Za-z0-9._\\/-]+?\.js', text)) - set(ABSENT)
size_bad, sizes = [], {}
for rel in sorted(named | set(RUNNER_SENDS)):
    try:
        sizes[rel] = os.path.getsize(os.path.join(sizes_root, *rel.split('/')))
    except OSError:
        size_bad.append('%s cannot be read' % rel)
        continue
    if sizes[rel] > SIZE_LIMIT:
        size_bad.append('%s is %d bytes, over %d' % (rel, sizes[rel], SIZE_LIMIT))
largest = sorted(sizes.items(), key=lambda x: -x[1])[:3]
size_line = 'size rule: %d scripts, %s; the three largest: %s' % (
    len(sizes), 'all at most %d bytes' % SIZE_LIMIT if not size_bad else 'REFUSED: ' + '; '.join(size_bad), ', '.join('%s %d bytes' % (k, v) for k, v in largest))
assert HOLD_FILE in sizes and STEP_FILE in sizes
print(size_line)
waits = sum(5 for s in stages if s == 'idle') + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
summary = ('launcher blob %s; runner blob %s; store step blob %s; hold probe blob %s; session5.patch %d bytes; run-storestart1.cmd %d bytes, %d lines, longest %d '
           'characters; %d stages (%d script stages, %d of the hold probe, %d of the step; %d pictures); the runner\'s own waits %d s'
           % (blob[:7], runner_blob[:7], step_blob[:12], hold_blob[:12], len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered),
              len(hold_words), len(step_words), len(reader.SHOTS), waits))
if size_bad and not CHECK:
    sys.exit('STOPPED, nothing written: ' + size_line)
if CHECK:
    same = []
    for name, data in (('session5.patch', patch), ('run-storestart1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session5.patch %s, run-storestart1.cmd %s, size rule %s; %s' % (
        'the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', 'holds' if not size_bad else 'REFUSED', summary))
    sys.exit(0 if all(same) and not size_bad else 1)
with open(os.path.join(here, 'session5.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-storestart1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
