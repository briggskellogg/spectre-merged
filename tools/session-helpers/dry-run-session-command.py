"""Dry run of a session command in scratch copies with a stand-in for the runner. NOTHING of the game is started:
the command's runner line is rewritten to call the stand-in, and the run is refused unless exactly one line was
rewritten and the real runner's name no longer follows -File anywhere in the scratch command.
usage: dry_s2b.py <live root> <scratch> <command relative to the root> <patch relative to the root> <tag> <mode> [mode ...]"""
import hashlib
import os
import shutil
import subprocess
import sys

live, scratch, command_rel, patch_rel, tag = sys.argv[1:6]
modes = sys.argv[6:]
pristine = os.path.join(scratch, 's2check', 'pristine')
fake = os.path.join(scratch, 's2check', 'fakelad')
BS = chr(92)
FILES = ['tools/run-hands-off-session.ps1', 'tools/start-merged.ps1', 'mod/candidate/finish-practice-readiness.js']
REAL = '-File tools' + BS + 'run-hands-off-session.ps1 -Tag'
STAND = '-File tools' + BS + 'standin-runner.ps1 -Tag'
STEP = 'mod' + BS + 'candidate' + BS + 'finish-practice-readiness.js'
EXTRA = """    'stephunk' {
        # Change a line inside a hunk of the patched readiness step: the reverse patch no longer fits.
        $b = [IO.File]::ReadAllText('%s')
        [IO.File]::WriteAllText('%s', $b.Replace("ready:false", "ready:null"))
        exit 0
    }
    'stepother' {
        # Change a line far from every hunk of the readiness step: the reverse patch fits, the hash differs.
        $b = [IO.File]::ReadAllText('%s')
        [IO.File]::WriteAllText('%s', $b.Replace("Inactive Practice avatar is hidden", "Inactive Practice avatar is hidden."))
        exit 0
    }
""" % (STEP, STEP, STEP, STEP)


def digest(root):
    out = []
    for name in FILES:
        with open(os.path.join(root, name), 'rb') as handle:
            out.append(hashlib.sha256(handle.read()).hexdigest()[:12])
    return out


def text_of(path):
    with open(path, 'r', encoding='utf-8', errors='replace') as handle:
        return handle.read()


live_now = digest(live)
print('live files: %s' % ' '.join(live_now))
for spec in modes:
    mode, _, pre = spec.partition('+')
    work = os.path.join(scratch, 's2b', 'w-' + spec.replace('+', '-'))
    if os.path.isdir(work):
        shutil.rmtree(work)
    shutil.copytree(pristine, work)
    for name in FILES + [command_rel, patch_rel]:
        os.makedirs(os.path.dirname(os.path.join(work, name)), exist_ok=True)
        shutil.copyfile(os.path.join(live, name), os.path.join(work, name))
    for name in os.listdir(os.path.join(live, 'tools')):
        # check-puck-textures.py: the stage 7 reader loads it by path to read the exported files' enlargement.
        if name.startswith('read-three-body-') or name in ('launcher-build.ps1', 'check-puck-textures.py'):
            shutil.copyfile(os.path.join(live, 'tools', name), os.path.join(work, 'tools', name))
    for name in os.listdir(os.path.join(live, 'mod', 'probe')):
        if name.startswith('three-body-'):
            shutil.copyfile(os.path.join(live, 'mod', 'probe', name), os.path.join(work, 'mod', 'probe', name))
    for name in os.listdir(os.path.join(live, 'mod')):
        if name.startswith('three-body-') and name.endswith('.js'):
            shutil.copyfile(os.path.join(live, 'mod', name), os.path.join(work, 'mod', name))
    # A candidate step that a session sends by the runner's script stage (stage 8: the paint step), as it is live.
    paint = os.path.join('mod', 'candidate', 'three-body-puck-paint.js')
    if os.path.exists(os.path.join(live, paint)):
        os.makedirs(os.path.dirname(os.path.join(work, paint)), exist_ok=True)
        shutil.copyfile(os.path.join(live, paint), os.path.join(work, paint))
    # The ready pictures a command asks for: placeholders under the same names (a line of text, not a picture), and
    # only those the command names (stage 9 names the top half's three and refuses a ready picture of the other half
    # without the owner's copy); a placeholder of the scratch tree that the command does not name is taken out of the
    # scratch copy. The puck's pictures themselves are never copied out of runtime/puck-textures.
    with open(os.path.join(live, command_rel), 'r', encoding='ascii', newline='') as handle:
        command_text = handle.read()
    asks_ready = ('runtime' + BS + 'puck-textures' + BS + 'ready') in command_text
    if asks_ready:
        for body_name in ('alpha', 'beta', 'omega'):
            for texture in ('T_DualityPuck_BCL', 'T_DualityPuck_BCL_02'):
                target = os.path.join(work, 'runtime', 'puck-textures', 'ready', body_name, texture + '.png')
                named = BS.join(['runtime', 'puck-textures', 'ready', body_name, texture + '.png']) + ' ' in command_text
                if not named:
                    if os.path.exists(target):
                        os.remove(target)
                    continue
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with open(target, 'w', encoding='ascii', newline='') as handle:
                    handle.write('placeholder for a dry run: not a picture\n')
    # Modes that change the scratch tree's placeholders before the command runs (after a '+'): stray02 puts a ready
    # placeholder of the other half for alpha without the owner's copy (stage 9 must refuse); owner02 puts both that and
    # the owner's copy beside it (stage 9 must go on); noready takes the top half's ready placeholder of beta away (the
    # command's list of required files must stop it).
    def placeholder(*parts):
        target = os.path.join(work, 'runtime', 'puck-textures', *parts)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'w', encoding='ascii', newline='') as handle:
            handle.write('placeholder for a dry run: not a picture\n')
    if pre in ('stray02', 'owner02'):
        placeholder('ready', 'alpha', 'T_DualityPuck_BCL_02.png')
    if pre == 'owner02':
        placeholder('alpha', 'T_DualityPuck_BCL_02.png')
    if pre == 'noready':
        os.remove(os.path.join(work, 'runtime', 'puck-textures', 'ready', 'beta', 'T_DualityPuck_BCL.png'))
    for name in os.listdir(os.path.join(work, 'logs')):
        if tag in name:
            os.remove(os.path.join(work, 'logs', name))
    command = os.path.join(work, command_rel)
    with open(command, 'r', encoding='ascii', newline='') as handle:
        body = handle.read()
    count = body.count(REAL)
    body = body.replace(REAL, STAND)
    if count != 1 or 'run-hands-off-session.ps1 -Tag' in body or body.count(STAND) != 1:
        raise SystemExit('REFUSED: the runner line was rewritten %d times; nothing is run' % count)
    # The command itself stops while a game process runs (the owner may be playing during a dry run). In every mode
    # but 'guard' the one line that looks for a game process is rewritten to look for a name no process has; the mode
    # 'guard' keeps the real line, so it shows the command's own stop when a game process is running.
    guard_real = 'find.exe" /i "Spectre"'
    if mode != 'guard':
        guards = body.count(guard_real)
        if guards != 1:
            raise SystemExit('REFUSED: the game-process guard was found %d times; nothing is run' % guards)
        body = body.replace(guard_real, 'find.exe" /i "NoProcessHasThisNameInADryRun"')
    with open(command, 'w', encoding='ascii', newline='') as handle:
        handle.write(body)
    stand = os.path.join(work, 'tools', 'standin-runner.ps1')
    source = text_of(stand)
    assert source.count("    default { exit 0 }") == 1
    source = source.replace("    default { exit 0 }", EXTRA + "    default { exit 0 }")
    assert source.count("$inL = $launcher -match 'threeBodyBatch'") == 1 and source.count("launcher=$inL;") == 1
    source = source.replace("$inL = $launcher -match 'threeBodyBatch'",
                            "$inL = $launcher -match 'threeBodyBatch'\n$inS = ([IO.File]::ReadAllText('%s')) -match 'ready:false'" % STEP)
    source = source.replace("launcher=$inL;", "launcher=$inL step=$inS copy=$(Test-Path (Join-Path 'mod' 'candidate/three-body-puck-key.js')) / $(Test-Path (Join-Path 'mod' 'candidate/three-body-colours.js'));")
    with open(stand, 'w', encoding='utf-8', newline='') as handle:
        handle.write(source)
    assert digest(work) == live_now, 'the scratch copies differ from the live files'
    if pre == 'patchin':
        subprocess.run(['git', '-c', 'core.autocrlf=false', 'apply', patch_rel], cwd=work, check=True)
    env = dict(os.environ)
    env['STANDIN_MODE'] = mode
    env['LOCALAPPDATA'] = fake
    run = subprocess.run([os.path.join(os.environ['SystemRoot'], 'System32', 'cmd.exe'), '/c', command], cwd=work, env=env,
                         capture_output=True, timeout=600)
    after = digest(work)
    print('== %-12s cmd exit %d | the three files as live after the command: %s' % (spec, run.returncode, 'yes' if after == live_now else 'NO'))
    series = os.path.join(work, 'logs', 'series-%s.txt' % tag)
    if os.path.exists(series):
        for row in text_of(series).splitlines():
            if any(word in row for word in ('session patch', 'byte for byte', '!!!!!', 'did not start', 'finished ' + tag, 'stops', 'could not', 'reader exit',
                                            'is missing', 'other half')):
                print('   ' + row.strip()[:235])
    print('   step copy left in mod/candidate after the command: %s' % os.path.exists(os.path.join(work, 'mod', 'candidate', 'three-body-puck-key.js')) or os.path.exists(os.path.join(work, 'mod', 'candidate', 'three-body-colours.js')))
    transcript = os.path.join(work, 'logs', 'hands-off-%s.txt' % tag)
    if os.path.exists(transcript):
        rows = text_of(transcript).splitlines()
        print('   transcript (%d lines): %s' % (len(rows), rows[0][:60] + ' ... ' + rows[0][-78:] if rows else ''))
    live_after = digest(live)
    if live_after != live_now:
        raise SystemExit('THE LIVE FILES CHANGED DURING THE DRY RUN: %s' % ' '.join(live_after))
print('live files after all dry runs: unchanged')
