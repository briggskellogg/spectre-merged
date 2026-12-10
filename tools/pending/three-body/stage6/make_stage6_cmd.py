"""Make tools/pending/three-body/stage6/run-stage6.cmd and run-stage6-baseline.cmd from stage 3's command
(../stage3/run-stage3.cmd): every guard, the patch-in and patch-out proof by the hashes of the runner, the launcher and
the readiness step, the series file, the settings backup and checks, the pictures-folder count, the copies of the
readiness reply, the setup result and the bridge log, all kept as they are. Changed: the tag, the header's words, the
patch (stage6\\session.patch for threebody6; the baseline keeps stage3\\session-runner.patch), the required files, the
stage list (tools/read-three-body-stage6.py STAGES and STAGES_BASE, the lists the reader reads replies by), the reader;
added: a refusal if a copy of either step is under mod\\candidate, and a listing of mod\\candidate (names, sizes,
SHA-256) before and after the run, compared, with its line in the series file. No step is copied anywhere.
The script stage numbers are checked against the reader's (written out below and compared with its own).
Every replacement must match exactly the stated number of times.

usage: python make_stage6_cmd.py <project folder>"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage6')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'run-stage3.cmd')
spec = importlib.util.spec_from_file_location('stage6_reader', os.path.join(root, 'tools', 'read-three-body-stage6.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'stage 3 command is not CRLF throughout'
original = original.replace('\r\n', '\n')

F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
L = 'script:mod/probe/three-body-look.js:'
# The script stage numbers as the terms list them (terms.md, "The stage list"), written out here and compared with
# the reader's own lists and numbers.
WANT_MAIN = {1: F + ':2', 2: KW + 'state', 3: CR + 'state', 4: CR + 'markers', 5: CR + 'watch', 6: KW + 'walk:12', 7: KW + 'state',
             8: CR + 'watched', 9: CR + 'state', 10: F, 11: CR + 'watch', 12: L + 'start', 13: KW + 'arm', 14: L + 'collect', 15: L + 'hand',
             16: L + 'flight', 17: L + 'disc', 18: CR + 'watched', 19: L + 'stop', 20: CR + 'state', 21: F, 22: KW + 'state', 23: CR + 'markers',
             24: F, 25: KW + 'state', 26: CR + 'state', 27: CR + 'markers', 28: CR + 'watch', 29: KW + 'choose-by-key:10', 30: KW + 'state', 31: F,
             32: L + 'start', 33: L + 'collect', 34: L + 'hand', 35: L + 'flight', 36: L + 'disc', 37: CR + 'watched', 38: L + 'stop',
             39: CR + 'state', 40: F, 41: KW + 'state', 42: CR + 'markers'}
ROLES_MAIN = {'facts-first': 1, 'key-state-1': 2, 'colours-state-1': 3, 'markers-1': 4, 'watch-walk': 5, 'walk': 6, 'walk-state': 7,
              'watched-walk': 8, 'colours-after-walk': 9, 'facts-after-walk': 10, 'watch-A': 11, 'look-start-A': 12, 'arm': 13,
              'collect-A': 14, 'hand-A': 15, 'flight-A': 16, 'disc-A': 17, 'watched-A': 18, 'look-stop-A': 19, 'state-A': 20,
              'facts-after-A': 21, 'arm-state': 22, 'markers-after-1': 23, 'facts-entry-2': 24, 'key-state-2': 25, 'colours-state-2': 26,
              'markers-2': 27, 'watch-B': 28, 'choose': 29, 'choose-state': 30, 'facts-after-key': 31, 'look-start-B': 32, 'collect-B': 33,
              'hand-B': 34, 'flight-B': 35, 'disc-B': 36, 'watched-B': 37, 'look-stop-B': 38, 'state-B': 39, 'facts-after-B': 40,
              'key-after-gate': 41, 'markers-after-2': 42}
WANT_BASE = {1: F + ':2', 2: KW + 'state', 3: CR + 'state', 4: CR + 'markers', 5: F, 6: KW + 'state', 7: CR + 'state'}
ROLES_BASE = {'facts-first': 1, 'key-state-1': 2, 'colours-state-1': 3, 'markers-1': 4, 'facts-entry-2': 5, 'key-state-2': 6, 'colours-state-2': 7}


def check(stages, want, roles, numbers):
    numbered = [s for s in stages if s.startswith('script:')]
    assert len(numbered) == len(want), (len(numbered), len(want))
    for n, s in want.items():
        assert numbered[n - 1] == s, (n, numbered[n - 1], s)
    assert numbers == roles, sorted(set(numbers.items()) ^ set(roles.items()))
    assert all(',' not in s and ' ' not in s for s in stages)
    assert not [s for s in stages if ':install' in s or ':dispose' in s or 'mod/candidate/' in s]
    assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('frames') == 1
    return numbered


main_numbered = check(reader.STAGES, WANT_MAIN, ROLES_MAIN, reader.NUMBERS_MAIN)
base_numbered = check(reader.STAGES_BASE, WANT_BASE, ROLES_BASE, reader.NUMBERS_BASE)
S = reader.STAGES
# The arm runs right before the first gate, with no wait of its own (as in run-stage4b.cmd); one gate per entry.
assert S[S.index(KW + 'arm') + 1] == 'gate'
assert S.count('gate') == 2 and S.index('gate') < S.index('reenter') < len(S) - 1 - S[::-1].index('gate')
# The stages before 'frames' are the same in both lists (the frames measured at the same moment of the entry).
assert S[:S.index('frames') + 1] == reader.STAGES_BASE[:reader.STAGES_BASE.index('frames') + 1]

COMMON_FILES = ('tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
                'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\probe\\three-body-facts.js '
                'mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js mod\\probe\\frame-rate-start.js mod\\probe\\frame-rate-collect.js '
                'tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py '
                'tools\\read-three-body-stage6.py')


def make(tag, patch, patched_files, stages, header, extra_files, exit_text, out_name):
    text = original

    def swap(old, new, times=1):
        nonlocal text
        assert text.count(old) == times, (text.count(old), old[:80])
        text = text.replace(old, new)
    swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(header) + '\n')
    swap('set TAG=threebody3\n', 'set TAG=%s\n' % tag)
    swap('set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n', 'set PATCH=%s\n' % patch)
    swap('-before-threebody3', '-before-%s' % tag)
    a = text.index('for %%F in (%PATCH% ') + len('for %%F in (%PATCH% ')
    b = text.index(') do if not exist %%F (echo %time% %%F is missing', a)
    text = text[:a] + COMMON_FILES + extra_files + text[b:]
    swap('rem git, for the patch only: from PATH, else the usual install.\n',
         'rem No copy of either step may be under mod\\candidate: the setup installs the steps; nothing is overwritten, nothing is started.\n'
         'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F (echo %time% !!!!! %%F IS THERE: this session sends no step and must not find a copy of one. Nothing is changed and nothing is started >> %SERIES% & echo !!!!! %%F is there; see %SERIES% & goto done)\n'
         'rem git, for the patch only: from PATH, else the usual install.\n')
    swap('call :settings logs\\%TAG%-settings-before.txt\n',
         'call :settings logs\\%TAG%-settings-before.txt\n'
         'rem What mod\\candidate holds before the run (names, sizes, SHA-256): compared with the same list after the run.\n'
         'call :candidates logs\\%TAG%-candidate-before.txt\n')
    swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js >> %SERIES%\n',
         'echo %%time%% session patch applied to %s >> %%SERIES%%\n' % patched_files)
    swap('call :shots after\n',
         'call :shots after\n'
         'rem Nothing under mod\\candidate made, changed or removed by the session.\n'
         'call :candidates logs\\%TAG%-candidate-after.txt\n'
         '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt > nul && (echo %time% mod\\candidate holds the same files as before the session ^(names, sizes and SHA-256^): no file made, changed or removed by the session >> %SERIES%) || (echo %time% !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)\n')
    swap('" tools\\read-three-body-stage3.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage6.py %TAG% > logs\\%TAG%-readings.txt')
    swap('(readings in logs\\%TAG%-readings.txt; 0 only for an outcome A to D with no line marked)',
         '(readings in logs\\%%TAG%%-readings.txt; %s)' % exit_text)
    swap(':shots\n',
         ':candidates\n'
         'rem Every file under mod\\candidate: SHA-256, size and path below mod\\candidate, sorted, into %1. Read only.\n'
         'powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=(Resolve-Path -LiteralPath \'mod\\candidate\').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { \'{0}  {1,10}  {2}\' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }" > %1\n'
         'exit /b 0\n'
         '\n'
         ':shots\n')
    start = text.index(' -Stages ') + len(' -Stages ')
    end = text.index(' > logs\\runner-%TAG%.out', start)
    assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
    text = text[:start] + ','.join(stages) + text[end:]
    assert 'threebody3' not in text, [l for l in text.split('\n') if 'threebody3' in l][:3]
    assert 'three-body-choice' not in text and 'read-three-body-stage3' not in text
    # The guards of run-stage3.cmd, kept.
    for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo',
                 'apply --check %PATCH% 2>> %SERIES% ||', ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt',
                 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt', 'call :backup', 'call :settings logs\\%TAG%-settings-after.txt',
                 'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'call :shots before', 'core.autocrlf=false'):
        assert kept in text, kept
    assert all(ord(ch) < 128 for ch in text) and '\t' not in text
    longest = max(len(l) for l in text.split('\n'))
    assert longest < 8000, longest
    with io.open(os.path.join(here, out_name), 'w', encoding='ascii', newline='') as handle:
        handle.write(text.replace('\n', '\r\n'))
    scripts = sum(1 for s in stages if s.startswith('script:'))
    print('written %s: %d lines, longest %d characters, %d stages (%d script stages)' % (out_name, text.count('\n'), longest, len(stages), scripts))


TAIL = ['rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
        'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
        'rem and this command takes the patch out only when the runner has returned.']
make('threebody6', 'tools\\pending\\three-body\\stage6\\session.patch', 'tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1', reader.STAGES,
     ['@echo off',
      'rem Three bodies, stage 6: ONE unattended session, tag threebody6, on the staged test build v81, by stage 2\'s route',
      'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). The finished start: the launcher,',
      'rem patched for this one session (stage6\\session.patch: the runner\'s three-body stage and the launcher change of',
      'rem launcher-steps.patch), puts mod\\three-body-puck-key.js and mod\\three-body-colours.js into the setup\'s step list',
      'rem before the readiness step, and the game installs both on every range entry (42 steps). This session sends no step,',
      'rem copies none and makes no file under mod\\candidate (listed before and after). Probes read the steps\' state at',
      'rem each entry, drive the puck key as in threebody4b and read the colours around it; the runner\'s frames stage',
      'rem measures the frames while the range is idle (compare run-stage6-baseline.cmd). Terms: terms.md here. Made by',
      'rem make_stage6_cmd.py from ..\\stage3\\run-stage3.cmd. The patch is taken out again afterwards; the runner, the',
      'rem launcher and the readiness step are checked by their hashes.'] + TAIL,
     ' mod\\three-body-puck-key.js mod\\three-body-colours.js mod\\probe\\three-body-look.js mod\\probe\\through-gate.js',
     '0 only for the answer Y with no line marked', 'run-stage6.cmd')
make('threebody6base', 'tools\\pending\\three-body\\stage3\\session-runner.patch', 'tools\\run-hands-off-session.ps1', reader.STAGES_BASE,
     ['@echo off',
      'rem Three bodies, stage 6, the baseline: ONE short unattended session, tag threebody6base, on the staged test build v81,',
      'rem by stage 2\'s route with stage 3\'s session-runner.patch (the runner only): forty setup steps, neither three-body',
      'rem step. Only so that the frames threebody6 measures while the range is idle can be compared with the same stage',
      'rem without the two steps. Probes read that neither step is present at each entry. Terms: terms.md here. Made by',
      'rem make_stage6_cmd.py from ..\\stage3\\run-stage3.cmd. The patch is taken out again afterwards; the runner, the',
      'rem launcher and the readiness step are checked by their hashes.'] + TAIL,
     '', '0 only for the answer Z with no line marked', 'run-stage6-baseline.cmd')
