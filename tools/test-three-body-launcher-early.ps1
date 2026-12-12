# Offline test of the launcher change tools/pending/three-body/stage13/launcher-early.patch (version 4 of the candidate
# key step, mod/candidate/three-body-puck-key-4.js, in its default mode cancel-early-ask, put into the three-body start's
# in-game setup list in the place of version 3, mod/candidate/three-body-puck-key-2.js, with the check text
# "check":"three-body-puck-key:4:cancel-early-ask:installed"). Made from tools/test-three-body-launcher-key.ps1 (stage
# 12's test, not changed). It changes nothing in the project folder: everything runs on copies in a scratch folder made
# under the system temp folder (or under -Scratch), removed at the end unless -Keep. It starts no game, no launcher, no
# runner, and sends nothing anywhere.
#
#  1. The patch: make_launcher_patch.py (stage 13), run on a scratch copy of the live launcher, gives the patch byte for
#     byte; the patch applies to a scratch copy and comes out again in reverse byte for byte; 8 lines added, 1 removed;
#     the generator refuses a launcher that already holds the change and a launcher without stage 12's key change (made
#     here by taking stage 12's launcher-key.patch out of a scratch copy).
#  2. The patched function, taken out of the patched copy with the PowerShell parser and run in scratch project
#     folders: the list gains exactly four lines before the readiness step (version 4 of the key step with its check
#     text, the colours step, the small step, the paint step); 44 lines become 48, 45 throw; no readiness step throws; a
#     missing step file is named; version 3's file missing changes nothing; the picture lines; odd folder names; the
#     same printed lines and the same small step as the live launcher's function, the same list but for the key step's
#     line. The launcher differs from the live one only in Add-ThreeBodySetupSteps and in the comment directly above it,
#     which keeps its lines and names version 4, the mode cancel-early-ask and the session.
#  3. Under node: the bridge's limits and the list read the way the bridge reads it (by the helper of the stage 10 test,
#     tools/test-three-body-launcher-paint.cjs, read only); and the key step the list names, run from the scratch
#     project in the stand-in engine of tools/test-three-body-puck-key.cjs (its makeGame taken from that file's text,
#     read only): the reply of the setup's install (no word) holds the list's check text, whole within the bridge's
#     reply bound, also at a second install (the bridge's retry); no reply holds it for another mode (cancel, cancel-early,
#     holster), an unknown word, an install that fails (two bodies; no range controller; outside a world) or version 3.
#  4. Planted faults: each a small change of the patched launcher's text, made in memory; each must fail a check.
# Parts 2 and 3 run on the patched launcher and again on every planted fault.
# The stand-in engine is not the game: this proves the function's and the step's own logic, nothing about the game's
# native code.
# Prints one line per check ("ok ..." or "FAILED ..."), one per fault, and last "N passed, M failed; F of T faults
# caught". Exit 0 only when nothing failed and every fault was caught.
# usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/test-three-body-launcher-early.ps1 [-Scratch <folder>] [-Keep] [-KeyStep <file>]
#   -KeyStep  the key step file to put into the scratch projects in place of mod/candidate/three-body-puck-key-4.js
#             (read only; for a rehearsal against another copy). Default: the project's own.
param([string]$Scratch = '', [switch]$Keep, [string]$KeyStep = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$rel = @{
    launcher = 'tools/start-merged.ps1'; patch = 'tools/pending/three-body/stage13/launcher-early.patch'
    generator = 'tools/pending/three-body/stage13/make_launcher_patch.py'; paintPatch = 'tools/pending/three-body/stage10/launcher-paint.patch'
    keyPatch = 'tools/pending/three-body/stage12/launcher-key.patch'
    bridge = 'tools/LocalRangeBridge.cpp'; paint = 'mod/candidate/three-body-puck-paint.js'; paintTest = 'tools/test-three-body-puck-paint.cjs'
    key = 'mod/candidate/three-body-puck-key-4.js'; v1 = 'mod/candidate/three-body-puck-key-2.js'; colours = 'mod/three-body-colours.js'
    keyTest = 'tools/test-three-body-puck-key.cjs'; sample = 'runtime/range-setup-manifest.txt'
    helper = 'tools/test-three-body-launcher-paint.cjs'; me = 'tools/test-three-body-launcher-early.ps1'
}
function Get-Live([string]$name) { Join-Path $root $rel[$name] }
$keyFile = if ($KeyStep) { (Resolve-Path -LiteralPath $KeyStep).ProviderPath } else { Get-Live 'key' }
$q = [char]34
$utf8 = New-Object Text.UTF8Encoding($false)
$names = 'alpha', 'beta', 'omega'
$picture = 'T_DualityPuck_BCL.png'
$readiness = 'mod/candidate/finish-practice-readiness.js'
$keyTarget = 'mod/candidate/three-body-puck-key-4.js'
# (stage 13) the key 'v1' of these tables is version 3 here: the step the change takes out of the list.
$v3Target = 'mod/candidate/three-body-puck-key-2.js'
# The text the setup looks for (the lead's D1 and D3), and the four lines before the readiness step (the FACTS of the
# task, written here, not read from the patch).
$keyCheck = "${q}check${q}:${q}three-body-puck-key:4:cancel-early-ask:installed${q}"
$v3Check = "${q}check${q}:${q}three-body-puck-key:3:cancel:installed${q}"
$wantLines = @(
    "S`t1`t$keyTarget`t$keyCheck",
    "S`t1`tmod/three-body-colours.js`t${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true",
    "S`t1`truntime/three-body-paint-root.js`t${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true",
    "S`t1`tmod/candidate/three-body-puck-paint.js`t${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")
$rootCheck = "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"
$paintCheck = "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true"

# ---- what must not change in the project folder (checked at the end)
function Get-LiveState {
    $s = [ordered]@{}
    foreach ($k in 'launcher', 'patch', 'generator', 'paintPatch', 'keyPatch', 'bridge', 'paint', 'paintTest', 'key', 'v1', 'colours', 'keyTest', 'sample', 'helper', 'me') {
        $p = Get-Live $k
        $s[$k] = if (Test-Path -LiteralPath $p -PathType Leaf) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } else { 'absent' }
    }
    $s['paint-root step'] = if (Test-Path -LiteralPath (Join-Path $root 'runtime/three-body-paint-root.js')) { (Get-FileHash -LiteralPath (Join-Path $root 'runtime/three-body-paint-root.js') -Algorithm SHA256).Hash } else { 'absent' }
    $s['stage12'] = ((Get-ChildItem -LiteralPath (Join-Path $root 'tools/pending/three-body/stage12') -Force | ForEach-Object { $_.Name + ':' + $_.Length }) -join ',')
    $s['stage13'] = ((Get-ChildItem -LiteralPath (Join-Path $root 'tools/pending/three-body/stage13') -Force | ForEach-Object { $_.Name + ':' + $_.Length }) -join ',')
    $s['tools pycache'] = [string](Test-Path -LiteralPath (Join-Path $root 'tools/__pycache__'))
    $s['stage12 pycache'] = [string](Test-Path -LiteralPath (Join-Path $root 'tools/pending/three-body/stage12/__pycache__'))
    $s['stage13 pycache'] = [string](Test-Path -LiteralPath (Join-Path $root 'tools/pending/three-body/stage13/__pycache__'))
    foreach ($b in $names) {
        $p = Join-Path $root "runtime/puck-textures/ready/$b/$picture"
        $s["ready $b"] = if (Test-Path -LiteralPath $p) { [string](Get-Item -LiteralPath $p).Length } else { 'absent' }
    }
    $s
}
$liveBefore = Get-LiveState

# ---- scratch
$base = if ($Scratch) { $Scratch } else { [IO.Path]::GetTempPath() }
$work = Join-Path $base ('tbl-early-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$work = (Resolve-Path -LiteralPath $work).ProviderPath
function Hide-Path([string]$t) {
    if ($null -eq $t) { return '' }
    $t.Replace($work, '<scratch>').Replace($work.Replace('\', '/'), '<scratch>').Replace($root, '<project>').Replace($root.Replace('\', '/'), '<project>')
}

$script:passed = 0
$script:failed = 0
function Write-Check($c) {
    if ($c.ok) { $script:passed++; Write-Output ('ok ' + $c.name) }
    else { $script:failed++; Write-Output ('FAILED ' + $c.name + $(if ($c.detail) { ' -- ' + (Hide-Path $c.detail) } else { '' })) }
}
function New-Check([string]$name, $ok, $detail = '') { [pscustomobject]@{ name = $name; ok = [bool]$ok; detail = [string]$detail } }

function Invoke-Native([string]$exe, [string[]]$argv, [string]$cwd) {
    $psi = New-Object Diagnostics.ProcessStartInfo
    $psi.FileName = $exe
    $psi.Arguments = (($argv | ForEach-Object { if ($_ -match '[\s"]' -or $_ -eq '') { $q + ($_ -replace '(\\*)"', '$1$1\"' -replace '(\\+)$', '$1$1') + $q } else { $_ } }) -join ' ')
    $psi.WorkingDirectory = $cwd
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = $utf8
    $psi.StandardErrorEncoding = $utf8
    $psi.EnvironmentVariables['PYTHONIOENCODING'] = 'utf-8'
    $psi.EnvironmentVariables['PYTHONDONTWRITEBYTECODE'] = '1'
    $psi.EnvironmentVariables['GIT_CEILING_DIRECTORIES'] = $work
    $p = [Diagnostics.Process]::Start($psi)
    $stderr = $p.StandardError.ReadToEndAsync()
    $stdout = $p.StandardOutput.ReadToEnd()
    $p.WaitForExit()
    [pscustomobject]@{ code = $p.ExitCode; out = $stdout; err = $stderr.Result }
}
function Test-SameBytes([string]$a, [string]$b) {
    if (!(Test-Path -LiteralPath $a -PathType Leaf) -or !(Test-Path -LiteralPath $b -PathType Leaf)) { return $false }
    $x = [IO.File]::ReadAllBytes($a); $y = [IO.File]::ReadAllBytes($b)
    if ($x.Length -ne $y.Length) { return $false }
    for ($i = 0; $i -lt $x.Length; $i++) { if ($x[$i] -ne $y[$i]) { return $false } }
    $true
}
function Get-GitBlob([string]$file) {
    $r = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'hash-object', '--no-filters', $file) $work
    $r.out.Trim()
}

# ---- the parsed launcher: the function, its call, the comment above it
function Get-Shape([string]$text) {
    $tokens = $null; $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseInput($text, [ref]$tokens, [ref]$errors)
    $fns = @($ast.FindAll({ param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Add-ThreeBodySetupSteps' }, $true))
    $calls = @($ast.FindAll({ param($n) $n -is [Management.Automation.Language.CommandAst] -and $n.GetCommandName() -eq 'Add-ThreeBodySetupSteps' }, $true))
    $lines = $text.Split("`n")
    $shape = [pscustomobject]@{ errors = @($errors).Count; fnCount = $fns.Count; callCount = $calls.Count; fnText = $null; fnStart = 0; fnEnd = 0
        commentStart = 0; callLine = 0; callText = $null; guarded = $false; lines = $lines; comment = '' }
    if ($fns.Count -eq 1) {
        $shape.fnText = $fns[0].Extent.Text; $shape.fnStart = $fns[0].Extent.StartLineNumber; $shape.fnEnd = $fns[0].Extent.EndLineNumber
        $c = $shape.fnStart - 1
        while ($c -ge 1 -and $lines[$c - 1] -match '^\s*#') { $c-- }
        $shape.commentStart = $c + 1
        $shape.comment = ($lines[($shape.commentStart - 1)..($shape.fnStart - 2)] -join "`n")
    }
    if ($calls.Count -eq 1) {
        $call = $calls[0]
        $shape.callLine = $call.Extent.StartLineNumber; $shape.callText = $lines[$shape.callLine - 1]
        $pipe = $call.Parent; $block = if ($pipe) { $pipe.Parent } else { $null }; $if = if ($block) { $block.Parent } else { $null }
        $shape.guarded = ($pipe -is [Management.Automation.Language.PipelineAst]) -and $pipe.PipelineElements.Count -eq 1 -and
            ($block -is [Management.Automation.Language.StatementBlockAst]) -and $block.Statements.Count -eq 1 -and
            ($if -is [Management.Automation.Language.IfStatementAst]) -and $if.Clauses.Count -eq 1 -and $null -eq $if.ElseClause -and
            $if.Clauses[0].Item1.Extent.Text -eq '$threeBodyBatch' -and [object]::ReferenceEquals($if.Clauses[0].Item2, $block)
        $shape.guarded = $shape.guarded -and $fns.Count -eq 1 -and $call.Extent.StartOffset -gt $fns[0].Extent.EndOffset
    }
    $shape
}

# ---- scratch project folders
$liveBytes = @{}
foreach ($k in 'v1', 'colours', 'paint') { $liveBytes[$k] = [IO.File]::ReadAllBytes((Get-Live $k)) }
$liveBytes['key'] = [IO.File]::ReadAllBytes($keyFile)
$sampleText = $null
$sampleFrom = 'built here'
if (Test-Path -LiteralPath (Get-Live 'sample') -PathType Leaf) {
    $sampleText = $utf8.GetString([IO.File]::ReadAllBytes((Get-Live 'sample')))
    $sampleFrom = 'runtime/range-setup-manifest.txt (read only)'
}
function New-ListText([int]$count, [bool]$withReadiness = $true) {
    $l = [Collections.Generic.List[string]]::new()
    for ($i = 0; $i -lt $count - [int]$withReadiness; $i++) { $l.Add("S`t0`tmod/step-$i.js`t${q}installed${q}:true") }
    if ($withReadiness) { $l.Add("S`t1`t$readiness`t${q}ready${q}:true") }
    ($l -join "`n") + "`n"
}
# The list as the launcher has it before the function runs: the steps of the three-body start already added by an
# earlier run are not in it (the launcher writes the list anew each start); a sample holding them is not used.
if (!$sampleText -or $sampleText -notmatch [regex]::Escape($readiness) -or $sampleText -match 'three-body-') { $sampleText = New-ListText 40; $sampleFrom = 'built here (40 lines)' }
$script:projectCount = 0
$stepFiles = [ordered]@{ key = $keyTarget; v1 = $v3Target; colours = 'mod/three-body-colours.js'; paint = 'mod/candidate/three-body-puck-paint.js' }
function New-Project([string]$leaf, [string[]]$pictures = $names, [string[]]$without = @(), [string]$list = $sampleText) {
    $script:projectCount++
    $parent = Join-Path $work ('p' + $script:projectCount)
    $dir = Join-Path $parent $leaf
    [IO.Directory]::CreateDirectory((Join-Path $dir 'mod/candidate')) | Out-Null
    [IO.Directory]::CreateDirectory((Join-Path $dir 'runtime')) | Out-Null
    foreach ($k in $stepFiles.Keys) { if ($without -notcontains $k) { [IO.File]::WriteAllBytes((Join-Path $dir $stepFiles[$k]), $liveBytes[$k]) } }
    foreach ($b in $pictures) {
        [IO.Directory]::CreateDirectory((Join-Path $dir "runtime/puck-textures/ready/$b")) | Out-Null
        [IO.File]::WriteAllBytes((Join-Path $dir "runtime/puck-textures/ready/$b/$picture"), [byte[]]@())   # a stand-in, empty
    }
    [IO.File]::WriteAllBytes((Join-Path $dir 'runtime/range-setup-manifest.txt'), $utf8.GetBytes($list))
    $dir
}
# The function runs in a runspace of its own, so that no variable of this test can stand in for one it should set.
$script:fnRunspace = [runspacefactory]::CreateRunspace()
$script:fnRunspace.Open()
function Invoke-Function([string]$fnText, [string]$listPath, [string]$projectRoot) {
    $r = [pscustomobject]@{ out = @(); err = $null }
    $ps = [powershell]::Create()
    $ps.Runspace = $script:fnRunspace
    try {
        $body = "`$ErrorActionPreference = 'Stop'`n" + $fnText + "`ntry { Add-ThreeBodySetupSteps `$args[0] `$args[1] } catch { 'THROWN: ' + `$_.Exception.Message }`n"
        $null = $ps.AddScript($body, $true).AddArgument($listPath).AddArgument($projectRoot)
        $got = @($ps.Invoke() | ForEach-Object { [string]$_ })
        $thrown = @($got | Where-Object { $_.StartsWith('THROWN: ') })
        if ($thrown.Count) { $r.err = $thrown[0].Substring(8) }
        $r.out = @($got | Where-Object { !$_.StartsWith('THROWN: ') })
        if (!$r.err -and $ps.Streams.Error.Count) { $r.err = [string]$ps.Streams.Error[0] }
    } catch { $r.err = [string]$_.Exception.Message }
    finally { $ps.Dispose() }
    $r
}
function Split-List([string]$text) {
    $t = $text
    if ($t.EndsWith("`n")) { $t = $t.Substring(0, $t.Length - 1) }
    @($t.Split("`n") | Where-Object { $_ -ne '' })
}
function Get-Expected([string]$listText) {
    $in = [Collections.Generic.List[string]]::new()
    foreach ($l in (Split-List $listText)) { $in.Add($l) }
    $at = -1
    for ($i = 0; $i -lt $in.Count; $i++) { if (($in[$i] -split "`t")[2] -eq $readiness) { $at = $i } }
    for ($i = 3; $i -ge 0; $i--) { $in.Insert($at, $wantLines[$i]) }
    @($in)
}

# ---- the key step under node (this test's own code, written to the scratch folder at run time)
$keyJs = @'
// Part of tools/test-three-body-launcher-early.ps1 (written to its scratch folder at run time). For each task: the key
// step file the list names, run in the stand-in engine of tools/test-three-body-puck-key.cjs (its makeGame taken from
// that file's text, read only); prints one JSON array of checks.
'use strict';
const vm = require('vm'), fs = require('fs');
const out = [];
const check = (name, ok, detail) => out.push({ name, ok: !!ok, detail: ok || detail === undefined ? '' : String(detail).slice(0, 240) });
const tasks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const T = fs.readFileSync(tasks.keyTest, 'utf8');
const A = 'function event()', B = '\n  return g;\n}\n';
const a = T.indexOf(A), m = T.indexOf('function makeGame(opt = {})'), b = m < 0 ? -1 : T.indexOf(B, m);
if (a < 0 || m < a || b < 0 || T.indexOf(A, a + 1) >= 0) { check('key step stand-in: makeGame found once in the version 1 test', false, 'not found'); process.stdout.write(JSON.stringify(out) + '\n'); process.exit(0); }
const body = T.slice(a, b + B.length);
const engine = src => new Function('vm', 'STEP', 'WALK', '"use strict";\n' + body + '\nreturn { makeGame };')(vm, src, '');
const OUTPUT = 8192;
const kept = r => typeof r === 'string' && r !== 'Aux' && Buffer.byteLength(r, 'utf8') <= OUTPUT - 1;
for (const t of tasks.items) {
  const P = 'key step [' + t.label + ']: ';
  let src = null;
  try { src = fs.readFileSync(t.file, 'utf8'); } catch (e) { check(P + 'the file the list names is there', false, String(e)); continue; }
  const run = (opt, word, pre) => {
    const { makeGame } = engine(src);
    const g = makeGame(opt || {});
    if (pre) pre(g.ctx);
    if (word !== null) g.ctx.scriptStageWord = word;
    try { return { g, r: String(vm.runInContext(src, g.ctx)) }; } catch (e) { return { g, r: 'THREW ' + e }; }
  };
  const holds = r => typeof r === 'string' && r.indexOf(t.check) >= 0;
  const x = run({}, null);
  let d = null; try { d = JSON.parse(x.r); } catch (e) { }
  check(P + 'the setup\'s install (no word) answers with the list\'s check text, whole within the bridge\'s reply bound (' + (OUTPUT - 1) + ' bytes)',
    holds(x.r) && kept(x.r), x.r.slice(0, 160));
  check(P + 'that reply: installed, version 4, mode cancel-early-ask, word null',
    !!d && d.installed === true && d.version === 4 && d.mode === 'cancel-early-ask' && d.word === null, x.r.slice(0, 160));
  check(P + 'the check text is exactly the one the brief gave', t.check === '"check":"three-body-puck-key:4:cancel-early-ask:installed"', t.check);
  let again = null; try { again = String(vm.runInContext(src, x.g.ctx)); } catch (e) { again = 'THREW ' + e; }
  check(P + 'a second install in the same world (the bridge retries) answers with it again', holds(again) && kept(again), again.slice(0, 160));
  for (const [lab, opt, word, pre] of [['another mode (pullout-holster)', {}, 'pullout-holster'], ['the early mode of version 3 (pullout-cancel-early)', {}, 'pullout-cancel-early'],
    ['version 3\'s default mode (pullout-cancel)', {}, 'pullout-cancel'],
    ['an unknown word (pullout-bogus)', {}, 'pullout-bogus'], ['two bodies (the install fails)', { bodies: 2 }, null],
    ['no range controller (the install fails)', {}, null, c => { c.LocalRangeController = undefined; }], ['outside a world', {}, null, c => { delete c.GWorld; }]]) {
    const y = run(opt, word, pre);
    check(P + 'no reply holds the check text: ' + lab, !holds(y.r), y.r.slice(0, 160));
  }
  const v1 = engine(fs.readFileSync(tasks.v1, 'utf8')).makeGame({});
  let r1 = ''; try { r1 = String(vm.runInContext(fs.readFileSync(tasks.v1, 'utf8'), v1.ctx)); } catch (e) { r1 = 'THREW ' + e; }
  check(P + 'version 3\'s install reply (no word, the file the change takes out of the list) does not hold it', !holds(r1) && r1.indexOf('three-body-puck-key:3:cancel:installed') >= 0, r1.slice(0, 120));
}
process.stdout.write(JSON.stringify(out).replace(/[^\x00-\x7e]/g, c => '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4)) + '\n');
'@
$keyJsFile = Join-Path $work 'key-step-check.cjs'
[IO.File]::WriteAllText($keyJsFile, $keyJs.Replace("`r`n", "`n"), $utf8)

# ---- parts 1 (structure, against the live launcher), 2 and 3 on one launcher text
function Invoke-Suite([string]$text, [string]$liveText) {
    $checks = [Collections.Generic.List[object]]::new()
    $add = { param($n, $o, $d) $checks.Add((New-Check $n $o $d)) }
    $s = Get-Shape $text
    $live = Get-Shape $liveText
    & $add 'launcher: parses without error' ($s.errors -eq 0) "$($s.errors) errors"
    & $add 'launcher: Add-ThreeBodySetupSteps defined exactly once' ($s.fnCount -eq 1) $s.fnCount
    & $add 'launcher: Add-ThreeBodySetupSteps called exactly once, after its definition, guarded by $threeBodyBatch alone' ($s.callCount -eq 1 -and $s.guarded) "calls $($s.callCount), guarded $($s.guarded)"
    $shift = ($s.fnEnd - $live.fnEnd)
    & $add 'launcher: the call is the same line as before (the same text; the same place once the lines added above it are counted)' (
        $s.callCount -eq 1 -and $s.callText -ceq $live.callText -and ($s.callLine - $shift) -eq $live.callLine) "line $($s.callLine) (shift $shift) vs $($live.callLine)"
    $zoneOk = $false; $zoneWhy = ''
    if ($s.fnCount -eq 1 -and $live.fnCount -eq 1) {
        $a = $s.lines; $b = $live.lines
        $headSame = ($s.commentStart -eq $live.commentStart)
        if (!$headSame) { $zoneWhy = "the comment starts at line $($s.commentStart), was $($live.commentStart)" }
        for ($i = 0; $headSame -and $i -lt $live.commentStart - 1; $i++) { if ($a[$i] -cne $b[$i]) { $headSame = $false; $zoneWhy = "line $($i + 1) before the comment" } }
        $tailA = $a.Count - $s.fnEnd; $tailB = $b.Count - $live.fnEnd
        $tailSame = $tailA -eq $tailB
        if ($tailSame) { for ($i = 1; $i -le $tailA; $i++) { if ($a[$s.fnEnd - 1 + $i] -cne $b[$live.fnEnd - 1 + $i]) { $tailSame = $false; $zoneWhy = "line $($s.fnEnd + $i) after the function"; break } } }
        else { $zoneWhy = "after the function: $tailA lines vs $tailB" }
        $zoneOk = $headSame -and $tailSame
    }
    & $add 'launcher: differs from the live one only in Add-ThreeBodySetupSteps and the comment directly above it' $zoneOk $zoneWhy
    & $add 'launcher: the live comment kept, and the comment above the function names version 4, its file, the mode cancel-early-ask and the session' (
        $s.comment.StartsWith($live.comment) -and $s.comment.Length -gt $live.comment.Length -and $s.comment -match 'version 4 of the candidate, mod/candidate/three-body-puck-key-4\.js' -and $s.comment -match 'default mode cancel-early-ask' -and $s.comment -match 'threebody13') ''
    if ($s.fnCount -ne 1) { & $add 'function: taken out of the launcher' $false 'not found once'; return $checks }
    $fn = $s.fnText
    $tasks = [Collections.Generic.List[object]]::new()
    $tasks.Add([ordered]@{ kind = 'limits'; bridge = (Get-Live 'bridge') })
    $keyItems = [Collections.Generic.List[object]]::new()

    # 2a. the sample list, all three pictures
    $p = New-Project 'proj'
    $list = Join-Path $p 'runtime/range-setup-manifest.txt'
    $before = [IO.File]::ReadAllText($list)
    $r = Invoke-Function $fn $list $p
    & $add "function [sample, $sampleFrom]: runs without throwing" ($null -eq $r.err) $r.err
    $bytes = [IO.File]::ReadAllBytes($list)
    $after = $utf8.GetString($bytes)
    $want = Get-Expected $before
    $got = Split-List $after
    $inCount = (Split-List $before).Count
    & $add "function [sample]: $inCount lines become $($inCount + 4)" ($got.Count -eq $inCount + 4) "$($got.Count) lines"
    & $add 'function [sample]: the four lines candidate key step (its check text), colours, small step, paint step, exactly as said, directly before the readiness step, every other line kept in order' (
        ($got -join "`n") -ceq ($want -join "`n")) (@($got | Where-Object { $want -notcontains $_ }) -join ' / ')
    & $add 'function [sample]: no line names version 3 (mod/candidate/three-body-puck-key-2.js) or version 1 (mod/three-body-puck-key.js)' (@($got | Where-Object { @($v3Target, 'mod/three-body-puck-key.js') -contains ($_ -split "`t")[2] }).Count -eq 0)
    & $add 'function [sample]: the file is UTF-8 without a byte order mark' (!($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF))
    & $add 'function [sample]: LF line ends only, no CR' ($bytes -notcontains 13)
    & $add 'function [sample]: ends in exactly one LF' ($after.EndsWith("`n") -and !$after.EndsWith("`n`n"))
    & $add 'function [sample]: nothing printed when all three pictures exist' ($r.out.Count -eq 0) ($r.out -join ' / ')
    $small = Join-Path $p 'runtime/three-body-paint-root.js'
    & $add 'function [sample]: the small step is written at runtime/three-body-paint-root.js' (Test-Path -LiteralPath $small -PathType Leaf)
    $tasks.Add([ordered]@{ kind = 'manifest'; label = 'sample'; file = $list; project = $p; lines = $inCount + 4
        targets = @($keyTarget, 'mod/three-body-colours.js', 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js') })
    $lineOf = @{}
    foreach ($l in $got) { $f = $l -split "`t"; if ($f.Count -ge 4) { $lineOf[$f[2]] = $f[3] } }
    $kc = if ($lineOf.ContainsKey($keyTarget)) { $lineOf[$keyTarget] } else { $null }
    & $add 'function [sample]: version 4''s line carries the check text "check":"three-body-puck-key:4:cancel-early-ask:installed"' ($kc -ceq $keyCheck) $kc
    $keyLine = @($got | Where-Object { ($_ -split "`t")[2] -like '*three-body-puck-key*' })
    foreach ($kl in $keyLine) {
        $f = $kl -split "`t"
        $keyItems.Add([ordered]@{ label = 'sample: ' + $f[2]; file = (Join-Path $p $f[2]); check = $(if ($f.Count -ge 4) { $f[3] } else { '' }) })
    }
    if ($keyLine.Count -eq 0) { & $add 'function [sample]: a key step line in the list' $false }
    $rc = if ($lineOf.ContainsKey('runtime/three-body-paint-root.js')) { $lineOf['runtime/three-body-paint-root.js'] } else { $rootCheck }
    $pc = if ($lineOf.ContainsKey('mod/candidate/three-body-puck-paint.js')) { $lineOf['mod/candidate/three-body-puck-paint.js'] } else { $paintCheck }
    & $add 'function [sample]: the small step''s and the paint step''s check texts as stage 10' ($rc -ceq $rootCheck -and $pc -ceq $paintCheck) "$rc / $pc"
    $folder = $p.Replace('\', '/').TrimEnd('/')
    if (Test-Path -LiteralPath $small -PathType Leaf) {
        $tasks.Add([ordered]@{ kind = 'small'; label = 'sample'; file = $small; folder = $folder; check = $rc })
        $tasks.Add([ordered]@{ kind = 'paint'; label = 'sample'; file = $small; folder = $folder; check = $pc; smallCheck = $rc; full = $false
            paint = (Get-Live 'paint'); standIn = (Get-Live 'paintTest'); rootDir = $root })
    }
    # 2b. the same printed lines and the same small step as the live launcher's function (all pictures, then none)
    foreach ($which in 'all', 'none') {
        $pics = if ($which -eq 'all') { $names } else { @() }
        $pa = New-Project 'proj' -pictures $pics; $pb = New-Project 'proj' -pictures $pics
        $ra = Invoke-Function $fn (Join-Path $pa 'runtime/range-setup-manifest.txt') $pa
        $rb = Invoke-Function $live.fnText (Join-Path $pb 'runtime/range-setup-manifest.txt') $pb
        $sa = Join-Path $pa 'runtime/three-body-paint-root.js'; $sb = Join-Path $pb 'runtime/three-body-paint-root.js'
        $smallSame = (Test-Path -LiteralPath $sa) -and (Test-Path -LiteralPath $sb)
        if ($smallSame) {
            # the folder is in character codes: compared with the codes set aside, and the codes decoded against each folder
            $ta = [IO.File]::ReadAllText($sa); $tb = [IO.File]::ReadAllText($sb)
            $codesA = [regex]::Match($ta, 'fromCharCode\(([0-9,]+)\)').Groups[1].Value
            $codesB = [regex]::Match($tb, 'fromCharCode\(([0-9,]+)\)').Groups[1].Value
            $decA = if ($codesA) { -join ($codesA.Split(',') | ForEach-Object { [char][int]$_ }) } else { '' }
            $smallSame = $codesA.Length -gt 0 -and $ta.Replace($codesA, '<codes>') -ceq $tb.Replace($codesB, '<codes>') -and $decA -ceq $pa.Replace('\', '/').TrimEnd('/')
        }
        $la = Split-List ([IO.File]::ReadAllText((Join-Path $pa 'runtime/range-setup-manifest.txt')))
        $lb = Split-List ([IO.File]::ReadAllText((Join-Path $pb 'runtime/range-setup-manifest.txt')))
        $onlyKey = $la.Count -eq $lb.Count
        for ($i = 0; $onlyKey -and $i -lt $la.Count; $i++) {
            if ($la[$i] -cne $lb[$i] -and !($la[$i] -ceq $wantLines[0] -and $lb[$i] -ceq "S`t1`t$v3Target`t$v3Check")) { $onlyKey = $false }
        }
        & $add "function [$which pictures]: against the live function: the same printed lines, the same small step (its folder aside), the same list but for the key step's line" (
            $null -eq $ra.err -and $null -eq $rb.err -and (($ra.out -join "`n") -ceq ($rb.out -join "`n")) -and $smallSame -and $onlyKey) ("$($ra.err) $($rb.err) " + ($ra.out -join ' / '))
    }
    # 2c. the bound of 48
    foreach ($n in 44, 45) {
        $p = New-Project 'proj' -list (New-ListText $n)
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        if ($n -eq 44) {
            & $add 'function [44 lines]: 48 lines, the bridge''s bound, are written' ($null -eq $r.err -and (Split-List ([IO.File]::ReadAllText($list))).Count -eq 48) $r.err
            $tasks.Add([ordered]@{ kind = 'manifest'; label = '48 lines'; file = $list; project = $p; lines = 48; targets = @($keyTarget) })
        } else {
            & $add 'function [45 lines]: a list that would pass 48 lines throws, naming 48, and the list is left as it was' (
                $null -ne $r.err -and $r.err -match '48' -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
        }
    }
    # 2d. no readiness step
    $p = New-Project 'proj' -list (New-ListText 30 $false)
    $list = Join-Path $p 'runtime/range-setup-manifest.txt'
    $before = [IO.File]::ReadAllText($list)
    $r = Invoke-Function $fn $list $p
    & $add 'function [no readiness step]: throws, naming the readiness step, and the list is left as it was' (
        $null -ne $r.err -and $r.err -match 'readiness' -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
    # 2e. a step file missing
    foreach ($m in @(@('key', $keyTarget), @('colours', 'mod/three-body-colours.js'), @('paint', 'mod/candidate/three-body-puck-paint.js'))) {
        $p = New-Project 'proj' -without @($m[0])
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        & $add "function [$($m[1]) missing]: throws, naming it, and the list is left as it was" (
            $null -ne $r.err -and $r.err.Contains($m[1]) -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
    }
    $p = New-Project 'proj' -without @('v1')
    $list = Join-Path $p 'runtime/range-setup-manifest.txt'
    $before = [IO.File]::ReadAllText($list)
    $r = Invoke-Function $fn $list $p
    $got = Split-List ([IO.File]::ReadAllText($list))
    & $add 'function [version 3''s file missing]: runs, the four steps, nothing printed (version 3 is not needed)' (
        $null -eq $r.err -and $r.out.Count -eq 0 -and (($got -join "`n") -ceq ((Get-Expected $before) -join "`n"))) $r.err
    # 2f. pictures missing
    foreach ($missing in @(@('beta'), @('alpha', 'beta', 'omega'))) {
        $p = New-Project 'proj' -pictures @($names | Where-Object { $missing -notcontains $_ })
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        $named = @($r.out | ForEach-Object { $line = $_; @($names | Where-Object { $line -match "\b$_\b" }) -join '+' })
        $ok = $null -eq $r.err -and $r.out.Count -eq $missing.Count -and (($named -join ',') -ceq ($missing -join ','))
        $got = Split-List ([IO.File]::ReadAllText($list))
        $ok = $ok -and (($got -join "`n") -ceq ((Get-Expected $before) -join "`n"))
        & $add "function [no picture for $($missing -join ', ')]: one printed line for each such body, in order, and still the four steps" $ok ("$($r.err) " + ($r.out -join ' / '))
    }
    # 2g. folder names
    $odd = [ordered]@{
        'spaces' = @('proj with spaces', $false)
        'trailing slash' = @('proj-trail', $true)
        'outside ASCII' = @(('proj-' + [char]0x00E9 + [char]0x4E2D), $false)
        'apostrophe, dollar, brackets' = @('it''s $x [1]', $false)
    }
    foreach ($k in $odd.Keys) {
        $p = New-Project $odd[$k][0]
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $given = if ($odd[$k][1]) { $p + '\' } else { $p }
        $r = Invoke-Function $fn $list $given
        $got = Split-List ([IO.File]::ReadAllText($list))
        & $add "function [folder: $k]: runs, the four steps, nothing printed" ($null -eq $r.err -and $r.out.Count -eq 0 -and (($got -join "`n") -ceq ((Get-Expected $before) -join "`n"))) ($r.err + ' ' + ($r.out -join ' / '))
        $kl = @($got | Where-Object { ($_ -split "`t")[2] -eq $keyTarget })
        if ($kl.Count -eq 1) { $keyItems.Add([ordered]@{ label = "folder: $k"; file = (Join-Path $p $keyTarget); check = ($kl[0] -split "`t")[3] }) }
    }

    # 3. node: the bridge's limits and the lists (the stage 10 helper), the key step (this test's code)
    $taskFile = Join-Path $work ('tasks-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [IO.File]::WriteAllText($taskFile, (ConvertTo-Json -InputObject @($tasks) -Depth 6), $utf8)
    $n = Invoke-Native 'node' @((Get-Live 'helper'), $taskFile) $work
    $parsed = $null
    try { $parsed = $n.out | ConvertFrom-Json } catch { }
    if ($n.code -ne 0 -or $null -eq $parsed) { & $add 'node helper (stage 10): ran and answered' $false ("exit $($n.code): " + $n.err.Trim()) }
    else { foreach ($c in @($parsed)) { & $add $c.name $c.ok $c.detail } }
    $keyTaskFile = Join-Path $work ('keytasks-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [IO.File]::WriteAllText($keyTaskFile, (ConvertTo-Json -InputObject ([ordered]@{ keyTest = (Get-Live 'keyTest'); v1 = (Get-Live 'v1'); items = @($keyItems) }) -Depth 6), $utf8)
    $n = Invoke-Native 'node' @($keyJsFile, $keyTaskFile) $work
    $parsed = $null
    try { $parsed = $n.out | ConvertFrom-Json } catch { }
    if ($n.code -ne 0 -or $null -eq $parsed -or @($parsed).Count -eq 0) { & $add 'node (the key step): ran and answered' $false ("exit $($n.code): " + $n.err.Trim()) }
    else { foreach ($c in @($parsed)) { & $add $c.name $c.ok $c.detail } }
    $checks
}

# ---- planted faults: each a small change of the patched launcher's text
function Edit-Once([string]$t, [string]$from, [string]$to) {
    $i = $t.IndexOf($from, [StringComparison]::Ordinal)
    if ($i -lt 0 -or $t.IndexOf($from, $i + 1, [StringComparison]::Ordinal) -ge 0) { throw "the fault's anchor is not in the patched launcher exactly once: $from" }
    $t.Substring(0, $i) + $to + $t.Substring($i + $from.Length)
}
$L_KEY = '        @(''mod/candidate/three-body-puck-key-4.js'', "${q}check${q}:${q}three-body-puck-key:4:cancel-early-ask:installed${q}"),'
$L_V1 = '        @(''mod/candidate/three-body-puck-key-2.js'', "${q}check${q}:${q}three-body-puck-key:3:cancel:installed${q}"),'
$L_COL = '        @(''mod/three-body-colours.js'', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"),'
$L_ROOT = '        @($rootStep, "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"),'
$L_PAINT = '        @(''mod/candidate/three-body-puck-paint.js'', "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")'
$W_LIST = '[IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))'
$C_HEAD = '# From session threebody13 the puck key step is version 4 of the candidate, mod/candidate/three-body-puck-key-4.js,'
$faults = @(
    @('the patch not applied (the live launcher as it is: version 3)', { param($t) $liveText }),
    @('version 3 kept beside version 4', { param($t) Edit-Once $t $L_KEY ($L_V1 + "`n" + $L_KEY) }),
    @('version 4 with version 3''s check text', { param($t) Edit-Once $t ':4:cancel-early-ask:installed' ':3:cancel:installed' }),
    @('version 3 with version 4''s check text', { param($t) Edit-Once $t $L_KEY $L_KEY.Replace('mod/candidate/three-body-puck-key-4.js', 'mod/candidate/three-body-puck-key-2.js') }),
    @('version 4 with version 1''s check text', { param($t) Edit-Once $t $L_KEY '        @(''mod/candidate/three-body-puck-key-4.js'', "${q}installed${q}:true"),' }),
    @('the check text naming mode cancel', { param($t) Edit-Once $t ':4:cancel-early-ask:installed' ':4:cancel:installed' }),
    @('the check text naming mode cancel-early', { param($t) Edit-Once $t ':4:cancel-early-ask:installed' ':4:cancel-early:installed' }),
    @('the check text naming version 3 with the new mode', { param($t) Edit-Once $t ':4:cancel-early-ask:installed' ':3:cancel-early-ask:installed' }),
    @('the check text without its field name', { param($t) Edit-Once $t '"${q}check${q}:${q}three-body-puck-key' '"${q}three-body-puck-key' }),
    @('the check text with a space after the colon', { param($t) Edit-Once $t '${q}check${q}:${q}three-body' '${q}check${q}: ${q}three-body' }),
    @('the check text without its closing quote', { param($t) Edit-Once $t 'cancel-early-ask:installed${q}"),' 'cancel-early-ask:installed"),' }),
    @('the check text in single quotes (no variable expanded)', { param($t) Edit-Once $t $L_KEY $L_KEY.Replace('"${q}check${q}:${q}three-body-puck-key:4:cancel-early-ask:installed${q}"', '''${q}check${q}:${q}three-body-puck-key:4:cancel-early-ask:installed${q}''') }),
    @('version 4''s path misspelled', { param($t) Edit-Once $t '@(''mod/candidate/three-body-puck-key-4.js''' '@(''mod/candidate/three-body-puck-key-5.js''' }),
    @('version 4''s path under mod/probe', { param($t) Edit-Once $t '@(''mod/candidate/three-body-puck-key-4.js''' '@(''mod/probe/three-body-puck-key-4.js''' }),
    @('the key step after the colours step', { param($t) Edit-Once $t ($L_KEY + "`n" + $L_COL) ($L_COL + "`n" + $L_KEY) }),
    @('the key step after the paint step', { param($t) Edit-Once $t ($L_KEY + "`n" + $L_COL + "`n" + $L_ROOT + "`n" + $L_PAINT) ($L_COL + "`n" + $L_ROOT + "`n" + $L_PAINT + ",`n" + $L_KEY.TrimEnd(',')) }),
    @('the key step line dropped', { param($t) Edit-Once $t ($L_KEY + "`n") '' }),
    @('the paint step dropped', { param($t) Edit-Once $t ($L_ROOT + "`n" + $L_PAINT) $L_ROOT.TrimEnd(',') }),
    @('the steps after the readiness step', { param($t) Edit-Once $t '$lines.Insert($at, ' '$lines.Insert($at + 1, ' }),
    @('the wait flag 0', { param($t) Edit-Once $t '(@(''S'', ''1'', $steps[$i][0]' '(@(''S'', ''0'', $steps[$i][0]' }),
    @('the bound 49 in place of 48', { param($t) Edit-Once $t '-gt 48)' '-gt 49)' }),
    @('no throw without the readiness step (appended at the end)', { param($t) Edit-Once $t '{ throw ''Three bodies: the readiness step is not in the setup step list.'' }' '{ $at = $lines.Count }' }),
    @('the missing step not named', { param($t) Edit-Once $t 'throw "Three bodies: the setup step $($step[0]) is missing."' 'throw "Three bodies: a setup step is missing."' }),
    @('the list written with a byte order mark', { param($t) Edit-Once $t $W_LIST $W_LIST.Replace('::new($false)', '::new($true)') }),
    @('the list written with CR LF', { param($t) Edit-Once $t $W_LIST $W_LIST.Replace('-join "`n") + "`n"', '-join "`r`n") + "`r`n"') }),
    @('the call no longer guarded by $threeBodyBatch', { param($t) Edit-Once $t 'if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root }' 'Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root' }),
    @('a change outside the function (the build bound)', { param($t) Edit-Once $t '$selectedBuild.version -ge 81)' '$selectedBuild.version -ge 80)' }),
    @('a change after the function (the paint sentence)', { param($t) Edit-Once $t 'the other half stays the game''s green.' 'the other half stays green.' }),
    @('the new comment''s first line left out', { param($t) Edit-Once $t ($C_HEAD + "`n") '' }),
    @('the live comment''s last line changed', { param($t) Edit-Once $t "# never satisfies the setup.`n# From session" "# never satisfies it.`n# From session" }),
    @('the function leans on a variable it does not set ($q; this test sets one of that name)', { param($t) Edit-Once $t "function Add-ThreeBodySetupSteps([string]`$Path, [string]`$Root) {`n    `$q = [char]34`n" "function Add-ThreeBodySetupSteps([string]`$Path, [string]`$Root) {`n" })
)

# ---- part 1: the patch itself
$liveText = $utf8.GetString([IO.File]::ReadAllBytes((Get-Live 'launcher')))
$patchBytes = [IO.File]::ReadAllBytes((Get-Live 'patch'))
$gen = Join-Path $work 'gen'
New-Item -ItemType Directory -Force -Path (Join-Path $gen 'tools/pending/three-body/stage13') | Out-Null
Copy-Item -LiteralPath (Get-Live 'launcher') -Destination (Join-Path $gen 'tools/start-merged.ps1')
$genOut = Join-Path $work 'gen-out'
$g = Invoke-Native 'python' @('-B', (Get-Live 'generator'), $gen, $genOut) $work
$madePatch = Join-Path $gen 'tools/pending/three-body/stage13/launcher-early.patch'
Write-Check (New-Check 'patch: make_launcher_patch.py on a scratch copy of the live launcher exits 0' ($g.code -eq 0) ($g.err.Trim()))
Write-Check (New-Check 'patch: what it makes is launcher-early.patch byte for byte' (Test-SameBytes $madePatch (Get-Live 'patch')))
$pt = [Text.Encoding]::ASCII.GetString($patchBytes)
Write-Check (New-Check 'patch: plain ASCII, LF only, ends in LF' (@($patchBytes | Where-Object { $_ -gt 126 -or ($_ -lt 32 -and $_ -ne 10 -and $_ -ne 9) }).Count -eq 0 -and $pt.EndsWith("`n")))
$plusLines = @($pt.Split("`n") | Where-Object { $_ -match '^\+' -and $_ -notmatch '^\+\+\+ ' })
$minusLines = @($pt.Split("`n") | Where-Object { $_ -match '^-' -and $_ -notmatch '^--- ' })
Write-Check (New-Check 'patch: 8 lines added, 1 removed, one file (tools/start-merged.ps1)' ($plusLines.Count -eq 8 -and $minusLines.Count -eq 1 -and @($pt.Split("`n") | Where-Object { $_ -match '^diff --git ' }).Count -eq 1 -and $pt.StartsWith('diff --git a/tools/start-merged.ps1 b/tools/start-merged.ps1')) "+$($plusLines.Count) -$($minusLines.Count)")
Write-Check (New-Check 'patch: the line removed is version 3''s, the one line added outside comments is version 4''s' ($minusLines.Count -eq 1 -and $minusLines[0] -ceq ('-' + $L_V1) -and
        @($plusLines | Where-Object { $_ -notmatch '^\+#' }).Count -eq 1 -and @($plusLines | Where-Object { $_ -notmatch '^\+#' })[0] -ceq ('+' + $L_KEY)) ($minusLines + $plusLines -join ' / '))
$app = Join-Path $work 'apply'
New-Item -ItemType Directory -Force -Path (Join-Path $app 'tools') | Out-Null
Copy-Item -LiteralPath (Get-Live 'launcher') -Destination (Join-Path $app 'tools/start-merged.ps1')
Invoke-Native 'git' @('init', '-q') $app | Out-Null
$appLauncher = Join-Path $app 'tools/start-merged.ps1'
$m = [regex]::Match($pt, '(?m)^index ([0-9a-f]+)\.\.([0-9a-f]+) ')
$liveBlob = Get-GitBlob $appLauncher
Write-Check (New-Check 'patch: made against the live launcher as it is (its index line names the live launcher''s blob)' ($m.Success -and $liveBlob.StartsWith($m.Groups[1].Value)) "$($m.Groups[1].Value) vs $liveBlob")
$c1 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', '--check', (Get-Live 'patch')) $app
$c2 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', (Get-Live 'patch')) $app
Write-Check (New-Check 'patch: git apply --check and git apply on a scratch copy of the live launcher' ($c1.code -eq 0 -and $c2.code -eq 0) ($c1.err + $c2.err).Trim())
Write-Check (New-Check 'patch: the applied copy is the generator''s changed launcher byte for byte' (Test-SameBytes $appLauncher (Join-Path $genOut 'start-merged.ps1')))
$patchedBlob = Get-GitBlob $appLauncher
Write-Check (New-Check 'patch: its index line names the patched copy''s blob' ($m.Success -and $patchedBlob.StartsWith($m.Groups[2].Value)) "$($m.Groups[2].Value) vs $patchedBlob")
$patchedText = $utf8.GetString([IO.File]::ReadAllBytes($appLauncher))
$patchedCopy = Join-Path $work 'patched-start-merged.ps1'
[IO.File]::WriteAllBytes($patchedCopy, [IO.File]::ReadAllBytes($appLauncher))
$c3 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', '-R', (Get-Live 'patch')) $app
Write-Check (New-Check 'patch: git apply -R gives the live launcher back byte for byte' ($c3.code -eq 0 -and (Test-SameBytes $appLauncher (Get-Live 'launcher'))) $c3.err.Trim())
# the generator's refusals
$gen2 = Join-Path $work 'gen2'
New-Item -ItemType Directory -Force -Path (Join-Path $gen2 'tools/pending/three-body/stage13') | Out-Null
Copy-Item -LiteralPath $patchedCopy -Destination (Join-Path $gen2 'tools/start-merged.ps1')
$g2 = Invoke-Native 'python' @('-B', (Get-Live 'generator'), $gen2, (Join-Path $work 'gen2-out')) $work
Write-Check (New-Check 'patch: the generator refuses a launcher that already holds the change, and writes no patch' ($g2.code -ne 0 -and !(Test-Path -LiteralPath (Join-Path $gen2 'tools/pending/three-body/stage13/launcher-early.patch'))) ($g2.err.Trim()))
$gen3 = Join-Path $work 'gen3'
New-Item -ItemType Directory -Force -Path (Join-Path $gen3 'tools/pending/three-body/stage13') | Out-Null
Copy-Item -LiteralPath (Get-Live 'launcher') -Destination (Join-Path $gen3 'tools/start-merged.ps1')
Invoke-Native 'git' @('init', '-q') $gen3 | Out-Null
$c4 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', '-R', (Get-Live 'keyPatch')) $gen3
$noKey = $utf8.GetString([IO.File]::ReadAllBytes((Join-Path $gen3 'tools/start-merged.ps1')))
Write-Check (New-Check 'patch: stage 12''s launcher-key.patch comes out of a scratch copy (a launcher with version 1, without stage 12''s key change)' ($c4.code -eq 0 -and $noKey -notmatch 'three-body-puck-key-2' -and $noKey -match 'three-body-puck-paint') $c4.err.Trim())
$g3 = Invoke-Native 'python' @('-B', (Get-Live 'generator'), $gen3, (Join-Path $work 'gen3-out')) $work
Write-Check (New-Check 'patch: the generator refuses a launcher without stage 12''s key change, and writes no patch' ($g3.code -ne 0 -and $g3.err -match 'stage 12' -and !(Test-Path -LiteralPath (Join-Path $gen3 'tools/pending/three-body/stage13/launcher-early.patch'))) ($g3.err.Trim()))
Write-Check (New-Check 'patch: the live launcher does not hold the change (not applied) and holds stage 10''s paint change and stage 12''s key change' ($liveText -notmatch 'three-body-puck-key-4|three-body-puck-key:4' -and $liveText.Contains($L_PAINT) -and $liveText.Contains($L_V1)))
Write-Check (New-Check "key step: the file put into the scratch projects ($(if ($KeyStep) { 'given by -KeyStep' } else { $rel['key'] })) is version 4 with the default cancel-early-ask" (
        $utf8.GetString($liveBytes['key']) -match "DEFAULT_MODE='cancel-early-ask'" -and $utf8.GetString($liveBytes['key']) -match 'VERSION=4\b'))

# ---- parts 1 (structure), 2, 3 on the patched copy
foreach ($c in (Invoke-Suite $patchedText $liveText)) { Write-Check $c }

# ---- part 4: the planted faults
$caught = 0
$fi = 0
foreach ($f in $faults) {
    $fi++
    $label = "fault $fi ($($f[0]))"
    try { $t = & $f[1] $patchedText } catch { Write-Output ("FAILED $label not planted: " + $_.Exception.Message); continue }
    if ($t -ceq $patchedText) { Write-Output "FAILED $label not planted: the text did not change"; continue }
    $res = @(Invoke-Suite $t $liveText)
    $bad = @($res | Where-Object { !$_.ok })
    if ($bad.Count) { $caught++; Write-Output ("ok $label caught by $($bad.Count) checks, first: " + $bad[0].name) }
    else { Write-Output "FAILED $label not caught ($($res.Count) checks passed)" }
}

# ---- nothing changed in the project folder
$liveAfter = Get-LiveState
$changed = @($liveBefore.Keys | Where-Object { $liveBefore[$_] -ne $liveAfter[$_] })
Write-Check (New-Check 'project folder: the live files, the stage12 and stage13 folders, runtime/three-body-paint-root.js, the pycache folders and the ready pictures (sizes) as before' ($changed.Count -eq 0) ($changed -join ', '))

$script:fnRunspace.Dispose()
if ($Keep) { Write-Output "kept: the scratch folder $(Split-Path $work -Leaf) under the temp folder (or -Scratch)" }
else { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
Write-Output "$script:passed passed, $script:failed failed; $caught of $($faults.Count) faults caught"
if ($script:failed -eq 0 -and $caught -eq $faults.Count) { exit 0 } else { exit 1 }
