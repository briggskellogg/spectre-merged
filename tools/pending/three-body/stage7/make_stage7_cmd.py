"""Make tools/pending/three-body/stage7/run-stage7.cmd from stage 6's baseline command (../stage6/run-stage6-baseline.cmd):
every guard of it kept as it is (the refusal of a second start and of a running game, the required files, the refusal
of a step copy under mod\\candidate, the patch-in and patch-out proof by the hashes of the runner, the launcher and the
readiness step, the series file, the settings backup and checks, the mod\\candidate listing before and after, the
pictures-folder count, the copies of the readiness reply, the setup result and the bridge log). The patch stays stage 3's
session-runner.patch (the runner only). Changed: the tag, the header's words, the required files, the stage list
(tools/read-three-body-stage7.py PLAN, the list the reader reads replies by), the reader and its exit words. Added: a
read-only check that the live launcher puts both three-body steps into the setup's step list (else nothing starts);
the folders runtime\\puck-textures\\original, alpha, beta, omega made if not there; a listing of the files under
runtime\\puck-textures (names, sizes, times; never contents) before and after the run.
Every replacement must match exactly the stated number of times.
With no suffix and with suffix b it makes run-stage7.cmd and run-stage7b.cmd as they were (the reader's PLAN). Any other
suffix (the third try, c: tag threebody7c) takes the reader's PLAN2 (full-size, export-early, export, full-size-off,
apply-same and its picture before the swap), makes runtime\\puck-textures\\original-early as well, and says so in the
header; everything else as for b.

usage: python make_stage7_cmd.py <project folder> [suffix]"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
# A repeat of the session with a corrected probe needs a tag of its own (a tag that has a transcript cannot be used
# again): an optional second argument, lower-case letters or digits, is added to the tag and to the command's file name.
suffix = sys.argv[2] if len(sys.argv) > 2 else ''
assert len(suffix) <= 4 and all(ch in 'abcdefghijklmnopqrstuvwxyz0123456789' for ch in suffix), suffix
TAG = 'threebody7' + suffix
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage7')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage6', 'run-stage6-baseline.cmd')
spec = importlib.util.spec_from_file_location('stage7_reader', os.path.join(root, 'tools', 'read-three-body-stage7.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the baseline command is not CRLF throughout'
original = original.replace('\r\n', '\n')

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
# The script stage numbers as the terms list them (terms.md, "The stage list"), written out here and compared with the
# reader's own list and numbers.
WANT = {1: F + ':2', 2: KW + 'state', 3: CR + 'state', 4: P + 'routines', 5: P + 'take-out:3', 6: P + 'read', 7: P + 'page-2',
        8: S + 'shot-puck-original:1', 9: P + 'export:2', 10: P + 'apply-swap:2', 11: S + 'shot-puck-swapped:1', 12: P + 'state',
        13: P + 'restore:2', 14: S + 'shot-puck-restored:1', 15: P + 'state', 16: S + 'state', 17: P + 'put-away:2', 18: P + 'watch',
        19: P + 'watched', 20: P + 'page-2', 21: P + 'state', 22: P + 'dispose', 23: F, 24: KW + 'state', 25: CR + 'state',
        26: F, 27: KW + 'state', 28: CR + 'state', 29: P + 'read', 30: P + 'page-2', 31: P + 'dispose'}
ROLES = {'facts-first': 1, 'key-state-1': 2, 'colours-state-1': 3, 'routines': 4, 'take-out': 5, 'read': 6, 'read-page-2': 7,
         'shot-original': 8, 'export': 9, 'swap': 10, 'shot-swapped': 11, 'state-swapped': 12, 'restore': 13, 'shot-restored': 14,
         'state-restored': 15, 'shots': 16, 'put-away': 17, 'watch': 18, 'watched': 19, 'watched-page-2': 20, 'state-after-gate': 21,
         'dispose-1': 22, 'facts-after-gate': 23, 'key-after-gate': 24, 'colours-after-gate': 25, 'facts-entry-2': 26, 'key-state-2': 27,
         'colours-state-2': 28, 'read-2': 29, 'read-2-page-2': 30, 'dispose-2': 31}

# The third try and every later suffix (terms.md, "After threebody7b"): the reader's PLAN2. Before the export: full-size
# (8 s), export-early (6 s); after it: full-size-off, apply-same and its picture; from apply-swap on PLAN's list renumbered.
SECOND = suffix not in ('', 'b')
WANT2 = {1: F + ':2', 2: KW + 'state', 3: CR + 'state', 4: P + 'routines', 5: P + 'take-out:3', 6: P + 'read', 7: P + 'page-2',
         8: S + 'shot-puck-original:1', 9: P + 'full-size:8', 10: P + 'export-early:6', 11: P + 'export:2', 12: P + 'full-size-off:2',
         13: P + 'apply-same:2', 14: S + 'shot-puck-same:1', 15: P + 'apply-swap:2', 16: S + 'shot-puck-swapped:1', 17: P + 'state',
         18: P + 'restore:2', 19: S + 'shot-puck-restored:1', 20: P + 'state', 21: S + 'state', 22: P + 'put-away:2', 23: P + 'watch',
         24: P + 'watched', 25: P + 'page-2', 26: P + 'state', 27: P + 'dispose', 28: F, 29: KW + 'state', 30: CR + 'state',
         31: F, 32: KW + 'state', 33: CR + 'state', 34: P + 'read', 35: P + 'page-2', 36: P + 'dispose'}
ROLES2 = {'facts-first': 1, 'key-state-1': 2, 'colours-state-1': 3, 'routines': 4, 'take-out': 5, 'read': 6, 'read-page-2': 7,
          'shot-original': 8, 'full-size': 9, 'export-early': 10, 'export': 11, 'full-size-off': 12, 'same': 13, 'shot-same': 14,
          'swap': 15, 'shot-swapped': 16, 'state-swapped': 17, 'restore': 18, 'shot-restored': 19, 'state-restored': 20, 'shots': 21,
          'put-away': 22, 'watch': 23, 'watched': 24, 'watched-page-2': 25, 'state-after-gate': 26, 'dispose-1': 27,
          'facts-after-gate': 28, 'key-after-gate': 29, 'colours-after-gate': 30, 'facts-entry-2': 31, 'key-state-2': 32,
          'colours-state-2': 33, 'read-2': 34, 'read-2-page-2': 35, 'dispose-2': 36}
if SECOND:
    WANT, ROLES = WANT2, ROLES2
stages = reader.STAGES2 if SECOND else reader.STAGES
numbered = [s for s in stages if s.startswith('script:')]
assert len(numbered) == len(WANT), (len(numbered), len(WANT))
for n, s in WANT.items():
    assert numbered[n - 1] == s, (n, numbered[n - 1], s)
numbers = reader.NUMBERS2 if SECOND else reader.NUMBERS
assert numbers == ROLES, sorted(set(numbers.items()) ^ set(ROLES.items()))
if SECOND:
    # From apply-swap on, PLAN2 is PLAN's list unchanged; before it, PLAN's list with the five new stages put in.
    first = reader.STAGES
    i1, i2 = first.index(P + 'apply-swap:2'), stages.index(P + 'apply-swap:2')
    assert stages[i2:] == first[i1:], 'PLAN2 from apply-swap on is not PLAN'
    new = [P + 'full-size:8', P + 'export-early:6', P + 'full-size-off:2', P + 'apply-same:2', S + 'shot-puck-same:1']
    assert [s for s in stages[:i2] if s not in new] == first[:i1], 'PLAN2 before apply-swap is not PLAN with the new stages'
    assert stages.index(P + 'full-size:8') < stages.index(P + 'export-early:6') < stages.index(P + 'export:2') < stages.index(P + 'full-size-off:2') < stages.index(P + 'apply-same:2')
assert all(',' not in s and ' ' not in s for s in stages)
# The runner splits a stage at ':' into file, word and seconds and refuses a word outside [A-Za-z0-9._-]
# (tools/run-hands-off-session.ps1 332-338): no word may carry a ':' of its own.
for s in numbered:
    parts = s.split(':')
    assert len(parts) <= 4 and all(c.isalnum() or c in '._-' for c in (parts[2] if len(parts) > 2 else '')), s
    assert len(parts) < 4 or parts[3].isdigit(), s
# No step is sent: no install or dispose of a step, nothing from mod/candidate (the probe's own 'dispose' word is the probe's).
assert not [s for s in stages if 'mod/candidate/' in s or ':install' in s or 'three-body-colours.js' in s or 'three-body-puck-key.js' in s]
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 1
# The picture of each look comes right after the word that makes it; the watch right before the gate; the puck put away first.
for word, shot in (('read', 'shot-puck-original:1'), ('apply-swap:2', 'shot-puck-swapped:1'), ('restore:2', 'shot-puck-restored:1')):
    i = stages.index(S + shot)
    assert P + word in stages[:i], (word, shot)
if SECOND:
    assert stages[stages.index(S + 'shot-puck-same:1') - 1] == P + 'apply-same:2'
assert stages[stages.index('gate') - 1] == P + 'watch' and stages[stages.index('gate') - 2] == P + 'put-away:2'
assert stages.index(P + 'restore:2') < stages.index(P + 'put-away:2') < stages.index('gate') < stages.index('reenter')

REQUIRED = ('tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
            'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-puck-key.js mod\\three-body-colours.js '
            'mod\\probe\\three-body-facts.js mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js mod\\probe\\three-body-puck-textures.js '
            'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py '
            'tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-three-body-stage7.py')

HEADER = ['@echo off',
          'rem Three bodies, stage 7: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68) with stage 3\'s session-runner.patch',
          'rem (the runner only). The live launcher puts mod\\three-body-puck-key.js and mod\\three-body-colours.js into the setup\'s',
          'rem step list itself (checked read-only below; else nothing starts); this session sends no step and copies none.',
          'rem The probe mod\\probe\\three-body-puck-textures.js takes the puck out, reads its materials, has the engine write its',
          'rem textures out as pictures under runtime\\puck-textures\\original (outside the repository), shows the exported pictures',
          'rem crosswise on the puck in hand and puts the game\'s materials back, with a picture of the screen after each; then the',
          'rem runner\'s gate throws the puck while the probe watches the thrown puck and the disc. Terms: terms.md here. Made by',
          'rem make_stage7_cmd.py from ..\\stage6\\run-stage6-baseline.cmd. The patch is taken out again afterwards; the runner,',
          'rem the launcher and the readiness step are checked by their hashes.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']
if SECOND:
    # The third try: the same header, with what the probe does before the export said in its place.
    assert HEADER[8].startswith('rem runner\'s gate throws the puck'), HEADER[8]
    HEADER[5:8] = ['rem The probe mod\\probe\\three-body-puck-textures.js takes the puck out, reads its materials, asks the engine to',
                   'rem hold the puck\'s textures at their full size (full-size; every name it uses INFERRED from UE 4.27), writes an',
                   'rem early copy under runtime\\puck-textures\\original-early, has the engine write the textures out as pictures under',
                   'rem runtime\\puck-textures\\original (outside the repository), puts back what full-size set, shows each slot its own',
                   'rem exported picture, then the pictures crosswise, and puts the game\'s materials back, with a picture of the screen',
                   'rem after each; then the']
FOLDERS = 'original original-early alpha beta omega' if SECOND else 'original alpha beta omega'

text = original


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody6base\n', 'set TAG=' + TAG + '\n')
swap('-before-threebody6base and', '-before-' + TAG + ' and')
a = text.index('for %%F in (%PATCH% ') + len('for %%F in (%PATCH% ')
b = text.index(') do if not exist %%F (echo %time% %%F is missing', a)
text = text[:a] + REQUIRED + text[b:]
swap('rem git, for the patch only: from PATH, else the usual install.\n',
     'rem The live launcher must put both steps into the setup\'s step list itself (this session sends no step). Read only.\n'
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1 > nul && "%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1 > nul && (echo %time% the live launcher puts mod/three-body-puck-key.js and mod/three-body-colours.js into the setup\'s step list >> %SERIES%) || (echo %time% !!!!! the live launcher does not put both three-body steps into the setup\'s step list ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the live launcher does not put both three-body steps; see %SERIES% & goto done)\n'
     'rem git, for the patch only: from PATH, else the usual install.\n')
swap('call :candidates logs\\%TAG%-candidate-before.txt\n',
     'call :candidates logs\\%TAG%-candidate-before.txt\n'
     'rem The puck\'s pictures folders (runtime\\puck-textures, outside the repository), made if not there; the owner\'s recoloured\n'
     'rem pictures go into alpha, beta and omega later. What the folders hold before the run: names, sizes, times, never contents.\n'
     'for %%D in (' + FOLDERS + ') do if not exist runtime\\puck-textures\\%%D mkdir runtime\\puck-textures\\%%D\n'
     'call :puckfiles logs\\%TAG%-puck-textures-before.txt\n')
swap('call :candidates logs\\%TAG%-candidate-after.txt\n',
     'call :candidates logs\\%TAG%-candidate-after.txt\n'
     'call :puckfiles logs\\%TAG%-puck-textures-after.txt\n')
swap('" tools\\read-three-body-stage6.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage7.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer Z with no line marked)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)')
swap(':shots\n',
     ':puckfiles\n'
     'rem Names, sizes and last-write times of the files under runtime\\puck-textures into %1; never a picture\'s contents. Read only.\n'
     'powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath \'runtime\\puck-textures\').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { \'{0,10}  {1}  {2}\' -f $_.Length, $_.LastWriteTimeUtc.ToString(\'o\'), $_.FullName.Substring($b.Length) }" > %1\n'
     'exit /b 0\n'
     '\n'
     ':shots\n')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody6' not in text, [l for l in text.split('\n') if 'threebody6' in l][:3]
assert 'read-three-body-stage6.py %TAG%' not in text
# The guards of the baseline command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo',
             'apply --check %PATCH% 2>> %SERIES% ||', ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt',
             'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt', 'call :backup', 'call :settings logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'call :shots before', 'call :shots after', 'core.autocrlf=false',
             'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages '):
    assert kept in text, kept
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
with io.open(os.path.join(here, 'run-stage7%s.cmd' % suffix), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage7%s.cmd: %d lines, longest %d characters, %d stages (%d script stages)' % (suffix, text.count('\n'), longest, len(stages), len(numbered)))
