#!/usr/bin/env python3
"""Make tools/pending/three-body/stage10/launcher-paint.patch from the launcher as it is now.

The patch makes the three-body start put the paint of the puck in hand into the in-game setup's step list: a small
step the launcher writes at every start (runtime/three-body-paint-root.js: the project folder and the light mode as
two globals), then mod/candidate/three-body-puck-paint.js as it is. It changes no file the game loads: the changed
launcher is written to a scratch folder and the difference is taken with git; the one file it writes in the
repository is the patch itself. Usage:

    python make_launcher_patch.py <repository root> <scratch folder>
"""
import io
import os
import subprocess
import sys

LAUNCHER = 'tools/start-merged.ps1'
PATCH = 'tools/pending/three-body/stage10/launcher-paint.patch'

# 1. The comment above the function: what is new, and why the small step is written here.
OLD_COMMENT = '# The step list for two bodies (tools/range-setup-manifest.ps1) is not changed by this.\n'
NEW_COMMENT = OLD_COMMENT + r'''# The paint of the puck in hand goes in too, after the colours (session threebody10). The paint step
# (mod/candidate/three-body-puck-paint.js) takes the project folder and the light mode from two globals, and a
# small step written here at every start sets them first: runtime/three-body-paint-root.js, the folder spelled in
# character codes because the engine rewrites reflected names in script text, string literals included. It holds
# this machine's folder, so it is made here and stays out of the repository. The pictures are
# runtime/puck-textures/ready/<body>/T_DualityPuck_BCL.png; a body without one keeps the game's puck, and the
# start says so. The paint step installs without them (it loads a picture when it first needs it).
'''

# 2. Inside the function, before the step list: write the small step, name the bodies without a picture.
OLD_HEAD = 'function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {\n    $q = [char]34\n'
NEW_HEAD = OLD_HEAD + r'''    # The step that hands the paint step its folder and its light mode (see above).
    $rootStep = 'runtime/three-body-paint-root.js'
    $codes = ($Root.Replace('\', '/').TrimEnd('/').ToCharArray() | ForEach-Object { [int]$_ }) -join ','
    $rootText = "(function(){`n if(typeof GWorld==='undefined')return 'Aux';`n global.threeBodyPaintRoot=String.fromCharCode($codes);`n global.threeBodyPaintLight='emissive-top';`n return JSON.stringify({step:'three-body-paint-root',installed:true,length:global.threeBodyPaintRoot.length});`n})();`n"
    [IO.File]::WriteAllText((Join-Path $Root $rootStep), $rootText, [Text.UTF8Encoding]::new($false))
    foreach ($body in 'alpha', 'beta', 'omega') {
        if (!(Test-Path -LiteralPath (Join-Path $Root "runtime/puck-textures/ready/$body/T_DualityPuck_BCL.png") -PathType Leaf)) {
            Write-Output "Three bodies: no puck picture for $body (runtime\puck-textures\ready\$body\T_DualityPuck_BCL.png); its puck keeps the game's green."
        }
    }
'''

# 3. The step list: the two new steps after the colours.
OLD_STEPS = ('''        @('mod/three-body-colours.js', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true")\n'''
             '''    )\n''')
NEW_STEPS = ('''        @('mod/three-body-colours.js', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"),\n'''
             '''        @($rootStep, "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"),\n'''
             '''        @('mod/candidate/three-body-puck-paint.js', "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")\n'''
             '''    )\n''')

# 4. The sentence the launcher prints when the range is loaded.
OLD_SENTENCE = "The puck's shell stays the game's green.\" }"
NEW_SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck "
                "will move; the other half stays the game's green.\" }")


def main():
    root, scratch = sys.argv[1], sys.argv[2]
    live = os.path.join(root, LAUNCHER)
    text = io.open(live, encoding='utf-8', newline='').read()
    if '\r' in text:
        sys.exit('the launcher has carriage returns: this script writes line feeds only')
    for name, anchor in (('comment', OLD_COMMENT), ('function head', OLD_HEAD), ('step list', OLD_STEPS),
                         ('sentence', OLD_SENTENCE)):
        if text.count(anchor) != 1:
            sys.exit('%s: found %d times, wanted once' % (name, text.count(anchor)))
    for word in ('three-body-puck-paint', 'three-body-paint-root', 'threeBodyPaint'):
        if word in text:
            sys.exit('the launcher already names %s' % word)
    new = text.replace(OLD_COMMENT, NEW_COMMENT).replace(OLD_HEAD, NEW_HEAD)
    new = new.replace(OLD_STEPS, NEW_STEPS).replace(OLD_SENTENCE, NEW_SENTENCE)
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
