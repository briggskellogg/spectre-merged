#!/usr/bin/env python3
"""Make tools/pending/three-body/stage13/launcher-early.patch from the launcher as it is now.

The patch makes the three-body start put version 4 of the candidate key step (mod/candidate/three-body-puck-key-4.js, its
default mode cancel-early-ask) into the in-game setup's step list in the place of version 3
(mod/candidate/three-body-puck-key-2.js, which stays on disk unchanged), with a check text that names the version and the
mode: "check":"three-body-puck-key:4:cancel-early-ask:installed". The comment above Add-ThreeBodySetupSteps keeps its
lines and gains a few saying so. Nothing else in the launcher changes (the two-body start, the step count, the colours
step, the small step and the paint step stay as stages 10 and 12 left them).

It refuses a launcher that already holds the change (it names three-body-puck-key-4, the new check text or the session
threebody13) and a launcher that does not hold stage 12's change (the line of version 3 with its check text
"check":"three-body-puck-key:3:cancel:installed", once) or stage 10's paint change (the paint step and the small step).
It changes no file the game loads: the changed launcher is written to a scratch folder and the difference is taken with
git; the one file it writes in the repository is the patch itself. Usage:

    python make_launcher_patch.py <repository root> <scratch folder>
"""
import io
import os
import subprocess
import sys

LAUNCHER = 'tools/start-merged.ps1'
PATCH = 'tools/pending/three-body/stage13/launcher-early.patch'
CHECK = 'three-body-puck-key:4:cancel-early-ask:installed'
CHECK_V3 = 'three-body-puck-key:3:cancel:installed'

# 1. The comment above the function: its last line (stage 12's), then the new lines.
OLD_COMMENT = ('# never satisfies the setup.\n'
               'function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {\n')
NEW_COMMENT = ('# never satisfies the setup.\n'
               '# From session threebody13 the puck key step is version 4 of the candidate, mod/candidate/three-body-puck-key-4.js,\n'
               '# in its default mode cancel-early-ask, in the place of version 3 (mod/candidate/three-body-puck-key-2.js, no longer\n'
               '# listed, unchanged on disk). At a counted press it cancels the puck\'s ability; at the first look that sees the cancel\n'
               '# taken effect with the puck still in hand it asks the game to take the puck out again and, in that same look,\n'
               '# chooses the other teammate, so that no other item comes into the hand between the two pucks (measured for the\n'
               '# early ask in threebody12: none in two trials) and the new take-out can begin in the new colour (measured in\n'
               '# threebody13). Its check text names version 4 and that mode.\n'
               'function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {\n')

# 2. The step list: the key step's line.
OLD_STEP = '''        @('mod/candidate/three-body-puck-key-2.js', "${q}check${q}:${q}''' + CHECK_V3 + '''${q}"),\n'''
NEW_STEP = '''        @('mod/candidate/three-body-puck-key-4.js', "${q}check${q}:${q}''' + CHECK + '''${q}"),\n'''

# Stage 10's paint change must be there (the patch is made against the launcher that holds it).
PAINT_LINES = ("        @($rootStep, \"${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true\"),\n",
               "        @('mod/candidate/three-body-puck-paint.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")\n")


def main():
    root, scratch = sys.argv[1], sys.argv[2]
    live = os.path.join(root, LAUNCHER)
    text = io.open(live, encoding='utf-8', newline='').read()
    if '\r' in text:
        sys.exit('the launcher has carriage returns: this script writes line feeds only')
    for word in ('three-body-puck-key-4', CHECK, 'threebody13'):
        if word in text:
            sys.exit('the launcher already holds the change: it names %s' % word)
    for line in PAINT_LINES:
        if text.count(line) != 1:
            sys.exit("the launcher does not hold stage 10's paint change (this line is not in it once): %s" % line.strip())
    if text.count(OLD_STEP) != 1:
        sys.exit("the launcher does not hold stage 12's key change (the line of version 3 with its check text is not in it once)")
    for name, anchor in (('comment and function head', OLD_COMMENT), ('key step line', OLD_STEP)):
        if text.count(anchor) != 1:
            sys.exit('%s: found %d times, wanted once' % (name, text.count(anchor)))
    new = text.replace(OLD_COMMENT, NEW_COMMENT).replace(OLD_STEP, NEW_STEP)
    if not all(ord(c) < 128 for c in NEW_COMMENT + NEW_STEP):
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
