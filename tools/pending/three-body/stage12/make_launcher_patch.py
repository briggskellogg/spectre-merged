#!/usr/bin/env python3
"""Make tools/pending/three-body/stage12/launcher-key.patch from the launcher as it is now.

The patch makes the three-body start put the candidate key step (mod/candidate/three-body-puck-key-2.js, version 3, its
default mode cancel) into the in-game setup's step list in the place of version 1 (mod/three-body-puck-key.js), with a
check text that holds the version and the mode: "check":"three-body-puck-key:3:cancel:installed". The comment above
Add-ThreeBodySetupSteps gains a few lines saying so. Nothing else in the launcher changes (the two-body start, the step
count, the paint step and the small step stay as stage 10 left them).

It refuses a launcher that already holds the change (it names three-body-puck-key-2 or the check text) and a launcher
that does not hold stage 10's paint change (the paint step in the list and the small step). It changes no file the game
loads: the changed launcher is written to a scratch folder and the difference is taken with git; the one file it writes
in the repository is the patch itself. Usage:

    python make_launcher_patch.py <repository root> <scratch folder>
"""
import io
import os
import subprocess
import sys

LAUNCHER = 'tools/start-merged.ps1'
PATCH = 'tools/pending/three-body/stage12/launcher-key.patch'
CHECK = 'three-body-puck-key:3:cancel:installed'

# 1. The comment above the function: its last line, then the new lines.
OLD_COMMENT = ('# start says so. The paint step installs without them (it loads a picture when it first needs it).\n'
               'function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {\n')
NEW_COMMENT = ('# start says so. The paint step installs without them (it loads a picture when it first needs it).\n'
               '# The puck key step is the candidate mod/candidate/three-body-puck-key-2.js, version 3, in its default mode cancel\n'
               '# (session threebody12), in the place of version 1 (mod/three-body-puck-key.js, no longer listed). At a counted\n'
               '# press it cancels the puck\'s ability, chooses the other teammate once the puck is put away and asks the game to\n'
               '# take the puck out again, so that the game\'s own pull-out plays in the new colour. Measured in threebody11: mode\n'
               '# cancel met every criterion in its two trials (the replay ended 138 and 185 ms after the press); in between the\n'
               '# item in hand before the puck (the pistol) was in hand again for a moment (48 ms in the first trial). Its check\n'
               '# text holds the version and the mode, so that a reply of another version or mode, or of an install that failed,\n'
               '# never satisfies the setup.\n'
               'function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {\n')

# 2. The step list: the key step's line.
OLD_STEP = '''        @('mod/three-body-puck-key.js', "${q}installed${q}:true"),\n'''
NEW_STEP = '''        @('mod/candidate/three-body-puck-key-2.js', "${q}check${q}:${q}''' + CHECK + '''${q}"),\n'''

# Stage 10's paint change must be there (the patch is made against the launcher that holds it).
PAINT_LINES = ("        @($rootStep, \"${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true\"),\n",
               "        @('mod/candidate/three-body-puck-paint.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")\n")


def main():
    root, scratch = sys.argv[1], sys.argv[2]
    live = os.path.join(root, LAUNCHER)
    text = io.open(live, encoding='utf-8', newline='').read()
    if '\r' in text:
        sys.exit('the launcher has carriage returns: this script writes line feeds only')
    for word in ('three-body-puck-key-2', CHECK, 'threebody12'):
        if word in text:
            sys.exit('the launcher already holds the change: it names %s' % word)
    for line in PAINT_LINES:
        if text.count(line) != 1:
            sys.exit("the launcher does not hold stage 10's paint change (this line is not in it once): %s" % line.strip())
    for name, anchor in (('comment and function head', OLD_COMMENT), ('key step line', OLD_STEP)):
        if text.count(anchor) != 1:
            sys.exit('%s: found %d times, wanted once' % (name, text.count(anchor)))
    new = text.replace(OLD_COMMENT, NEW_COMMENT).replace(OLD_STEP, NEW_STEP)
    if not all(ord(c) < 128 for c in new.replace(text, '')):
        sys.exit('the change is not ASCII')
    os.makedirs(scratch, exist_ok=True)
    changed = os.path.join(scratch, 'start-merged.ps1')
    io.open(changed, 'w', encoding='utf-8', newline='').write(new)
    run = subprocess.run(['git', '-c', 'core.autocrlf=false', 'diff', '--no-index', '--no-color', '--',
                          LAUNCHER, changed], cwd=root, capture_output=True)
    if run.returncode != 1:
        sys.exit('git diff --no-index: exit %d: %s' % (run.returncode, run.stderr.decode('utf-8', 'replace')))
    out = []
    header = True
    for line in run.stdout.split(b'\n'):
        if header and line.startswith(b'diff --git '):
            line = b'diff --git a/' + LAUNCHER.encode() + b' b/' + LAUNCHER.encode()
        elif header and line.startswith(b'--- '):
            line = b'--- a/' + LAUNCHER.encode()
        elif header and line.startswith(b'+++ '):
            line = b'+++ b/' + LAUNCHER.encode()
        elif line.startswith(b'@@'):
            header = False
        out.append(line)
    target = os.path.join(root, PATCH)
    io.open(target, 'wb').write(b'\n'.join(out))
    print('written %s (%d bytes); the changed launcher is %s' % (PATCH, os.path.getsize(target), changed))


if __name__ == '__main__':
    main()
