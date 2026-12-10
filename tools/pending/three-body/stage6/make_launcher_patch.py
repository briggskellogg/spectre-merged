#!/usr/bin/env python3
"""Make tools/pending/three-body/stage6/launcher-steps.patch from the launcher as it is now.

The patch makes the three-body start put the two three-body steps into the in-game setup's step list.
It changes nothing in the live folder: the changed launcher is written to a scratch folder and the
difference is taken with git. Usage:

    python make_launcher_patch.py <repository root> <scratch folder>
"""
import io
import os
import subprocess
import sys

LAUNCHER = 'tools/start-merged.ps1'
PATCH = 'tools/pending/three-body/stage6/launcher-steps.patch'

ANCHOR_FUNCTION = ('if ($threeBodyBatch) { Write-Output "Three bodies through the in-game setup '
                   '(build v$($selectedBuild.version), travel word threebodies)." }\n')
FUNCTION = r'''# Three bodies: the two steps of the three-body range (the puck key's choice of the other teammate; the puck's
# colours and the bodies' names) go into the in-game setup's step list directly before the readiness step. The
# game then installs them on every range entry while the player's input is still held, and the bridge tries each
# again every tick for up to ten seconds (flag 1) until its reply holds the step's check text, as it does for the
# readiness step; a step that never installs stops the setup with its reply in logs/range-setup-result.txt.
# The step list for two bodies (tools/range-setup-manifest.ps1) is not changed by this.
function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {
    $q = [char]34
    # The colour step's check holds the step's name: a reply of that step that did not install can carry
    # "installed":true inside its report, and the bridge looks for the check text anywhere in the reply.
    $steps = @(
        @('mod/three-body-puck-key.js', "${q}installed${q}:true"),
        @('mod/three-body-colours.js', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true")
    )
    foreach ($step in $steps) { if (!(Test-Path -LiteralPath (Join-Path $Root $step[0]) -PathType Leaf)) { throw "Three bodies: the setup step $($step[0]) is missing." } }
    $lines = [Collections.Generic.List[string]]::new()
    foreach ($line in [IO.File]::ReadAllLines($Path)) { if ($line) { $lines.Add($line) } }
    $at = -1
    for ($i = 0; $i -lt $lines.Count; $i++) { if (($lines[$i] -split "`t")[2] -eq 'mod/candidate/finish-practice-readiness.js') { $at = $i } }
    if ($at -lt 0) { throw 'Three bodies: the readiness step is not in the setup step list.' }
    for ($i = $steps.Count - 1; $i -ge 0; $i--) { $lines.Insert($at, (@('S', '1', $steps[$i][0], $steps[$i][1]) -join "`t")) }
    if ($lines.Count -gt 48) { throw "Three bodies: $($lines.Count) setup steps; the bridge takes 48." }
    [IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))
}
'''

ANCHOR_CALL = ("        Write-RangeSetupManifest (Join-Path $runtime 'range-setup-manifest.txt') "
               "([int]$selectedBuild.version)\n")
CALL = "        if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime 'range-setup-manifest.txt') $root }\n"

OLD_SENTENCE = ('Swapping and the puck go round the three bodies; puck colours, labels and the choice of the '
                'other teammate are not in yet." }')
NEW_SENTENCE = ("Swapping and the puck go round the three bodies. With the puck out, the puck key again switches "
                "the puck to the other teammate. The puck's arcs and trail and the waiting bodies' markers show "
                "the colour of the body: alpha yellow, beta blue, omega red. The puck's shell stays the game's "
                'green." }')


def main():
    root, scratch = sys.argv[1], sys.argv[2]
    live = os.path.join(root, LAUNCHER)
    text = io.open(live, encoding='utf-8', newline='').read()
    if '\r' in text:
        sys.exit('the launcher has carriage returns: this script writes line feeds only')
    for name, anchor in (('function anchor', ANCHOR_FUNCTION), ('call anchor', ANCHOR_CALL),
                         ('sentence', OLD_SENTENCE)):
        if text.count(anchor) != 1:
            sys.exit('%s: found %d times, wanted once' % (name, text.count(anchor)))
    if 'Add-ThreeBodySetupSteps' in text:
        sys.exit('the launcher already has Add-ThreeBodySetupSteps')
    if '$root' not in text:
        sys.exit('the launcher has no $root')
    new = text.replace(ANCHOR_FUNCTION, ANCHOR_FUNCTION + FUNCTION)
    new = new.replace(ANCHOR_CALL, ANCHOR_CALL + CALL)
    new = new.replace(OLD_SENTENCE, NEW_SENTENCE)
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
