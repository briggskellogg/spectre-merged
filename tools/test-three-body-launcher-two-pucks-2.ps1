# Offline test of the launcher change tools/pending/three-body/stage15b/launcher.patch (stage 15, second issue: the three-body
# start's in-game setup list names the key step version 6, the two-pucks step version 2, the colours step version 3, the
# small root step and the paint step version 5, in the place of version 3 of the key step, the colours step version 2 and
# the paint step version 4; the factory's second order, mod/candidate/restore-local-puck-order-2.js, is not in it). Made
# from tools/test-three-body-launcher-two-pucks.ps1 (the first issue's test, not changed) by replacing the names, the
# check texts and the patch; one check and one fault added for the factory order. It changes nothing in the project
# folder: everything runs on copies in a scratch folder under the system temp folder (or -Scratch), removed at the end
# unless -Keep. It starts no game, no launcher, no runner, and sends nothing anywhere.
#
#  1. The patch: plain ASCII, LF only; one file; the three lines removed are the three old steps' lines; the four lines
#     added outside comments are the four new steps' lines (the small step's line unchanged); its index line names the
#     live launcher's blob; it applies to a scratch copy (git apply --check, git apply) and comes out again in reverse
#     byte for byte; the patched copy's blob is the one its index line names; the patched launcher names no factory order.
#  2. The patched function, taken out of the patched copy with the PowerShell parser and run in scratch project folders:
#     the list gains exactly five lines directly before the readiness step (the five steps with their check texts, flag
#     1, in that order); 43 lines become 48, 44 throw naming 48; no readiness step throws; each of the five step files
#     missing is named; the old steps' files missing change nothing; the launcher differs from the live one only inside
#     Add-ThreeBodySetupSteps and the comment directly above it.
#  3. Under node: the two-pucks step version 2 and the key step version 6, run from the scratch project in the stand-in
#     engine of tools/test-three-body-two-pucks.cjs (required as a module, read only; it has the two-body option; the key
#     step installed before the two-pucks step is the scratch project's version 6): the setup's install reply holds the
#     list's check text for each (also at a second install, the bridge's retry), within 8,191 bytes; an install with two
#     bodies holds neither. (The colours step's and the paint step's install replies are checked by their own tests.)
#  4. Planted faults: each a small change of the patched launcher's text, made in memory; each must fail a check of 2 or 3.
# The stand-in engine is not the game.
# Prints one line per check ("ok ..." or "FAILED ..."), one per fault, and last "N passed, M failed; F of T faults caught".
# Exit 0 only when nothing failed and every fault was caught.
# usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/test-three-body-launcher-two-pucks-2.ps1 [-Scratch <folder>] [-Keep]
param([string]$Scratch = '', [switch]$Keep)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$q = [char]34
$utf8 = New-Object Text.UTF8Encoding($false)
$readiness = 'mod/candidate/finish-practice-readiness.js'
$rel = @{ launcher = 'tools/start-merged.ps1'; patch = 'tools/pending/three-body/stage15b/launcher.patch'; standIn = 'tools/test-three-body-two-pucks.cjs'
    me = 'tools/test-three-body-launcher-two-pucks-2.ps1' }
function Get-Live([string]$name) { Join-Path $root $rel[$name] }
$steps = [ordered]@{
    'mod/candidate/three-body-puck-key-6.js' = "${q}check${q}:${q}three-body-puck-key:6:cancel:installed${q}"
    'mod/candidate/three-body-two-pucks-2.js' = "${q}check${q}:${q}three-body-two-pucks:2:installed${q}"
    'mod/candidate/three-body-colours-2.js' = "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"
    'runtime/three-body-paint-root.js' = "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"
    'mod/candidate/three-body-puck-paint-2.js' = "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true"
}
$wantLines = @($steps.Keys | ForEach-Object { "S`t1`t$_`t$($steps[$_])" })
$oldFiles = @('mod/candidate/three-body-puck-key-2.js', 'mod/three-body-colours.js', 'mod/candidate/three-body-puck-paint.js')
$L = @{
    key = '        @(''mod/candidate/three-body-puck-key-6.js'', "${q}check${q}:${q}three-body-puck-key:6:cancel:installed${q}"),'
    two = '        @(''mod/candidate/three-body-two-pucks-2.js'', "${q}check${q}:${q}three-body-two-pucks:2:installed${q}"),'
    order = '        @(''mod/candidate/restore-local-puck-order-2.js'', "${q}check${q}:${q}restore-local-puck-order:2:installed${q}"),'
    col = '        @(''mod/candidate/three-body-colours-2.js'', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"),'
    root = '        @($rootStep, "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"),'
    paint = '        @(''mod/candidate/three-body-puck-paint-2.js'', "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")'
    oldKey = '        @(''mod/candidate/three-body-puck-key-2.js'', "${q}check${q}:${q}three-body-puck-key:3:cancel:installed${q}"),'
    oldCol = '        @(''mod/three-body-colours.js'', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"),'
    oldPaint = '        @(''mod/candidate/three-body-puck-paint.js'', "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")'
}

function Get-LiveState {
    $s = [ordered]@{}
    foreach ($k in 'launcher', 'patch', 'standIn', 'me') { $s[$k] = (Get-FileHash -LiteralPath (Get-Live $k) -Algorithm SHA256).Hash }
    foreach ($f in @($steps.Keys) + $oldFiles) { $p = Join-Path $root $f; $s[$f] = if (Test-Path -LiteralPath $p -PathType Leaf) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } else { 'absent' } }
    $s['stage15b'] = ((Get-ChildItem -LiteralPath (Join-Path $root 'tools/pending/three-body/stage15b') -Force | ForEach-Object { $_.Name + ':' + $_.Length }) -join ',')
    $s
}
$liveBefore = Get-LiveState
$base = if ($Scratch) { $Scratch } else { [IO.Path]::GetTempPath() }
$work = Join-Path $base ('tbl-two-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$work = (Resolve-Path -LiteralPath $work).ProviderPath
function Hide-Path([string]$t) { if ($null -eq $t) { return '' }; $t.Replace($work, '<scratch>').Replace($work.Replace('\', '/'), '<scratch>').Replace($root, '<project>').Replace($root.Replace('\', '/'), '<project>') }
$script:passed = 0; $script:failed = 0
function New-Check([string]$name, $ok, $detail = '') { [pscustomobject]@{ name = $name; ok = [bool]$ok; detail = [string]$detail } }
function Write-Check($c) {
    if ($c.ok) { $script:passed++; Write-Output ('ok ' + $c.name) }
    else { $script:failed++; Write-Output ('FAILED ' + $c.name + $(if ($c.detail) { ' -- ' + (Hide-Path $c.detail) } else { '' })) }
}
function Invoke-Native([string]$exe, [string[]]$argv, [string]$cwd) {
    $psi = New-Object Diagnostics.ProcessStartInfo
    $psi.FileName = $exe
    $psi.Arguments = (($argv | ForEach-Object { if ($_ -match '[\s"]' -or $_ -eq '') { $q + ($_ -replace '(\\*)"', '$1$1\"' -replace '(\\+)$', '$1$1') + $q } else { $_ } }) -join ' ')
    $psi.WorkingDirectory = $cwd; $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = $utf8; $psi.StandardErrorEncoding = $utf8
    $psi.EnvironmentVariables['GIT_CEILING_DIRECTORIES'] = $work
    $p = [Diagnostics.Process]::Start($psi)
    $stderr = $p.StandardError.ReadToEndAsync(); $stdout = $p.StandardOutput.ReadToEnd(); $p.WaitForExit()
    [pscustomobject]@{ code = $p.ExitCode; out = $stdout; err = $stderr.Result }
}
function Test-SameBytes([string]$a, [string]$b) {
    if (!(Test-Path -LiteralPath $a -PathType Leaf) -or !(Test-Path -LiteralPath $b -PathType Leaf)) { return $false }
    $x = [IO.File]::ReadAllBytes($a); $y = [IO.File]::ReadAllBytes($b)
    if ($x.Length -ne $y.Length) { return $false }
    for ($i = 0; $i -lt $x.Length; $i++) { if ($x[$i] -ne $y[$i]) { return $false } }
    $true
}
function Get-GitBlob([string]$file) { (Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'hash-object', '--no-filters', $file) $work).out.Trim() }
function Get-Shape([string]$text) {
    $tokens = $null; $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseInput($text, [ref]$tokens, [ref]$errors)
    $fns = @($ast.FindAll({ param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Add-ThreeBodySetupSteps' }, $true))
    $lines = $text.Split("`n")
    $s = [pscustomobject]@{ errors = @($errors).Count; fnCount = $fns.Count; fnText = $null; fnStart = 0; fnEnd = 0; commentStart = 0; lines = $lines; comment = '' }
    if ($fns.Count -eq 1) {
        $s.fnText = $fns[0].Extent.Text; $s.fnStart = $fns[0].Extent.StartLineNumber; $s.fnEnd = $fns[0].Extent.EndLineNumber
        $c = $s.fnStart - 1
        while ($c -ge 1 -and $lines[$c - 1] -match '^\s*#') { $c-- }
        $s.commentStart = $c + 1
        $s.comment = ($lines[($s.commentStart - 1)..($s.fnStart - 2)] -join "`n")
    }
    $s
}
function New-ListText([int]$count, [bool]$withReadiness = $true) {
    $l = [Collections.Generic.List[string]]::new()
    for ($i = 0; $i -lt $count - [int]$withReadiness; $i++) { $l.Add("S`t0`tmod/step-$i.js`t${q}installed${q}:true") }
    if ($withReadiness) { $l.Add("S`t1`t$readiness`t${q}ready${q}:true") }
    ($l -join "`n") + "`n"
}
function Split-List([string]$text) { $t = $text; if ($t.EndsWith("`n")) { $t = $t.Substring(0, $t.Length - 1) }; @($t.Split("`n") | Where-Object { $_ -ne '' }) }
$script:projectCount = 0
function New-Project([string[]]$without = @(), [string]$list = (New-ListText 40)) {
    $script:projectCount++
    $dir = Join-Path $work ('p' + $script:projectCount)
    foreach ($d in 'mod/candidate', 'mod/probe', 'runtime', 'tools') { [IO.Directory]::CreateDirectory((Join-Path $dir $d)) | Out-Null }
    foreach ($f in @($steps.Keys | Where-Object { $_ -notlike 'runtime/*' }) + $oldFiles) {
        if ($without -notcontains $f) { [IO.File]::WriteAllBytes((Join-Path $dir $f), [IO.File]::ReadAllBytes((Join-Path $root $f))) }
    }
    foreach ($b in 'alpha', 'beta', 'omega') { [IO.Directory]::CreateDirectory((Join-Path $dir "runtime/puck-textures/ready/$b")) | Out-Null; [IO.File]::WriteAllBytes((Join-Path $dir "runtime/puck-textures/ready/$b/T_DualityPuck_BCL.png"), [byte[]]@()) }
    [IO.File]::WriteAllBytes((Join-Path $dir 'runtime/range-setup-manifest.txt'), $utf8.GetBytes($list))
    $dir
}
$script:fnRunspace = [runspacefactory]::CreateRunspace(); $script:fnRunspace.Open()
function Invoke-Function([string]$fnText, [string]$listPath, [string]$projectRoot) {
    $r = [pscustomobject]@{ out = @(); err = $null }
    $ps = [powershell]::Create(); $ps.Runspace = $script:fnRunspace
    try {
        $body = "`$ErrorActionPreference = 'Stop'`n" + $fnText + "`ntry { Add-ThreeBodySetupSteps `$args[0] `$args[1] } catch { 'THROWN: ' + `$_.Exception.Message }`n"
        $null = $ps.AddScript($body, $true).AddArgument($listPath).AddArgument($projectRoot)
        $got = @($ps.Invoke() | ForEach-Object { [string]$_ })
        $thrown = @($got | Where-Object { $_.StartsWith('THROWN: ') })
        if ($thrown.Count) { $r.err = $thrown[0].Substring(8) }
        $r.out = @($got | Where-Object { !$_.StartsWith('THROWN: ') })
    } catch { $r.err = [string]$_.Exception.Message } finally { $ps.Dispose() }
    $r
}
function Get-Expected([string]$listText) {
    $in = [Collections.Generic.List[string]]::new()
    foreach ($l in (Split-List $listText)) { $in.Add($l) }
    $at = -1
    for ($i = 0; $i -lt $in.Count; $i++) { if (($in[$i] -split "`t")[2] -eq $readiness) { $at = $i } }
    for ($i = $wantLines.Count - 1; $i -ge 0; $i--) { $in.Insert($at, $wantLines[$i]) }
    @($in)
}
$nodeJs = @'
// Part of tools/test-three-body-launcher-two-pucks-2.ps1 (written to its scratch folder at run time): the two-pucks step's
// and the key step's install replies in the stand-in engine of tools/test-three-body-two-pucks.cjs (required as a module);
// the key step installed before the two-pucks step is the list's own (tasks.keyFile).
'use strict';
const fs = require('fs');
const tasks = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const T = require(tasks.standIn);
const out = [];
const check = (name, ok, detail) => out.push({ name, ok: !!ok, detail: ok ? '' : String(detail).slice(0, 200) });
const kept = r => typeof r === 'string' && Buffer.byteLength(r, 'utf8') <= 8191;
for (const it of tasks.items) {
  let src = null;
  try { src = fs.readFileSync(it.file, 'utf8'); } catch (e) { check('node [' + it.label + ']: the file the list names is there', false, e); continue; }
  const W = T.makeWorld();
  if (it.needsKey) W.run(fs.readFileSync(tasks.keyFile, 'utf8'), '');
  const a = String(W.ctx.JSON.stringify(W.run(src, '')));
  const b = String(W.ctx.JSON.stringify(W.run(src, '')));
  check('node [' + it.label + ']: the setup\'s install reply holds the list\'s check text, within 8,191 bytes, also at a second install', a.indexOf(it.check) >= 0 && b.indexOf(it.check) >= 0 && kept(a), a.slice(0, 160));
  const W2 = T.makeWorld({ bodies: 2 });
  const c = String(W2.ctx.JSON.stringify(W2.run(src, '')));
  check('node [' + it.label + ']: an install with two bodies does not hold it', c.indexOf(it.check) < 0, c.slice(0, 160));
}
process.stdout.write(JSON.stringify(out) + '\n');
'@
$nodeFile = Join-Path $work 'replies.cjs'
[IO.File]::WriteAllText($nodeFile, $nodeJs.Replace("`r`n", "`n"), $utf8)

function Invoke-Suite([string]$text, [string]$liveText) {
    $checks = [Collections.Generic.List[object]]::new()
    $add = { param($n, $o, $d) $checks.Add((New-Check $n $o $d)) }
    $s = Get-Shape $text; $live = Get-Shape $liveText
    & $add 'launcher: parses without error, Add-ThreeBodySetupSteps defined once' ($s.errors -eq 0 -and $s.fnCount -eq 1) "$($s.errors) errors, $($s.fnCount)"
    $zone = $false; $why = ''
    if ($s.fnCount -eq 1 -and $live.fnCount -eq 1) {
        $a = $s.lines; $b = $live.lines
        $zone = $s.commentStart -eq $live.commentStart
        for ($i = 0; $zone -and $i -lt $live.commentStart - 1; $i++) { if ($a[$i] -cne $b[$i]) { $zone = $false; $why = "line $($i + 1)" } }
        $tailA = $a.Count - $s.fnEnd; $tailB = $b.Count - $live.fnEnd
        if ($tailA -ne $tailB) { $zone = $false; $why = 'tail length' }
        for ($i = 1; $zone -and $i -le $tailA; $i++) { if ($a[$s.fnEnd - 1 + $i] -cne $b[$live.fnEnd - 1 + $i]) { $zone = $false; $why = "line $($s.fnEnd + $i) after the function" } }
    }
    & $add 'launcher: differs from the live one only in Add-ThreeBodySetupSteps and the comment directly above it' $zone $why
    & $add 'launcher: the live comment kept and the new one names twopucks2, the two-pucks step version 2 and 45 steps' ($s.comment.StartsWith($live.comment) -and $s.comment -match 'twopucks2' -and
        $s.comment -match 'mod/candidate/three-body-two-pucks-2\.js' -and $s.comment -match '45 setup steps') ''
    & $add 'launcher: no step line names the factory order (restore-local-puck-order is in no start)' ($null -ne $s.fnText -and $s.fnText -notmatch 'restore-local-puck-order') ''
    if ($s.fnCount -ne 1) { return $checks }
    $fn = $s.fnText
    $p = New-Project
    $list = Join-Path $p 'runtime/range-setup-manifest.txt'
    $before = [IO.File]::ReadAllText($list)
    $r = Invoke-Function $fn $list $p
    $got = Split-List ([IO.File]::ReadAllText($list))
    $want = Get-Expected $before
    & $add 'function [40 lines]: runs, 45 lines, the five lines exactly as said directly before the readiness step, every other line kept' (
        $null -eq $r.err -and $got.Count -eq 45 -and (($got -join "`n") -ceq ($want -join "`n"))) ("$($r.err) " + (@($got | Where-Object { $want -notcontains $_ }) -join ' / '))
    & $add 'function [40 lines]: no line names a replaced step' (@($got | Where-Object { $oldFiles -contains ($_ -split "`t")[2] }).Count -eq 0)
    & $add 'function [40 lines]: steps 39 to 44 (counted from 0) are the five steps and the readiness step' (
        $got.Count -eq 45 -and (($got[39..44] | ForEach-Object { ($_ -split "`t")[2] }) -join ',') -ceq ((@($steps.Keys) + $readiness) -join ',')) (($got[39..44] | ForEach-Object { ($_ -split "`t")[2] }) -join ',')
    $items = [Collections.Generic.List[object]]::new()
    foreach ($l in $got) {
        $f = $l -split "`t"
        if ($f[2] -eq 'mod/candidate/three-body-two-pucks-2.js') { $items.Add([ordered]@{ label = 'two-pucks'; file = (Join-Path $p $f[2]); check = $f[3]; needsKey = $true }) }
        if ($f[2] -like 'mod/candidate/three-body-puck-key*') { $items.Add([ordered]@{ label = 'key step'; file = (Join-Path $p $f[2]); check = $f[3]; needsKey = $false }) }
    }
    if ($items.Count -ne 2) { & $add 'function: the key step and the two-pucks step in the list' $false $items.Count }
    foreach ($n in 43, 44) {
        $p2 = New-Project -list (New-ListText $n)
        $l2 = Join-Path $p2 'runtime/range-setup-manifest.txt'; $b2 = [IO.File]::ReadAllText($l2)
        $r2 = Invoke-Function $fn $l2 $p2
        if ($n -eq 43) { & $add 'function [43 lines]: 48 lines, the bridge''s bound, are written' ($null -eq $r2.err -and (Split-List ([IO.File]::ReadAllText($l2))).Count -eq 48) $r2.err }
        else { & $add 'function [44 lines]: throws naming 48, the list left as it was' ($null -ne $r2.err -and $r2.err -match '48' -and [IO.File]::ReadAllText($l2) -ceq $b2) $r2.err }
    }
    $p3 = New-Project -list (New-ListText 30 $false)
    $l3 = Join-Path $p3 'runtime/range-setup-manifest.txt'; $b3 = [IO.File]::ReadAllText($l3)
    $r3 = Invoke-Function $fn $l3 $p3
    & $add 'function [no readiness step]: throws naming it, the list left as it was' ($null -ne $r3.err -and $r3.err -match 'readiness' -and [IO.File]::ReadAllText($l3) -ceq $b3) $r3.err
    foreach ($m in @($steps.Keys | Where-Object { $_ -notlike 'runtime/*' })) {
        $p4 = New-Project -without @($m)
        $l4 = Join-Path $p4 'runtime/range-setup-manifest.txt'; $b4 = [IO.File]::ReadAllText($l4)
        $r4 = Invoke-Function $fn $l4 $p4
        & $add "function [$m missing]: throws naming it, the list left as it was" ($null -ne $r4.err -and $r4.err.Contains($m) -and [IO.File]::ReadAllText($l4) -ceq $b4) $r4.err
    }
    $p5 = New-Project -without $oldFiles
    $l5 = Join-Path $p5 'runtime/range-setup-manifest.txt'; $b5 = [IO.File]::ReadAllText($l5)
    $r5 = Invoke-Function $fn $l5 $p5
    & $add 'function [the replaced steps'' files missing]: runs, the same five lines' ($null -eq $r5.err -and ((Split-List ([IO.File]::ReadAllText($l5))) -join "`n") -ceq ((Get-Expected $b5) -join "`n")) $r5.err
    $tf = Join-Path $work ('tasks-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [IO.File]::WriteAllText($tf, (ConvertTo-Json -InputObject ([ordered]@{ standIn = (Get-Live 'standIn'); keyFile = (Join-Path $p 'mod/candidate/three-body-puck-key-6.js'); items = @($items) }) -Depth 5), $utf8)
    $n = Invoke-Native 'node' @($nodeFile, $tf) $work
    $parsed = $null; try { $parsed = $n.out | ConvertFrom-Json } catch { }
    if ($n.code -ne 0 -or $null -eq $parsed -or @($parsed).Count -eq 0) { & $add 'node: ran and answered' $false ("exit $($n.code): " + $n.err.Trim()) }
    else { foreach ($c in @($parsed)) { & $add $c.name $c.ok $c.detail } }
    $checks
}

# ---- part 1: the patch
$liveText = $utf8.GetString([IO.File]::ReadAllBytes((Get-Live 'launcher')))
$patchBytes = [IO.File]::ReadAllBytes((Get-Live 'patch'))
$pt = [Text.Encoding]::ASCII.GetString($patchBytes)
Write-Check (New-Check 'patch: plain ASCII, LF only, ends in LF, one file (tools/start-merged.ps1)' (@($patchBytes | Where-Object { $_ -gt 126 -or ($_ -lt 32 -and $_ -ne 10) }).Count -eq 0 -and $pt.EndsWith("`n") -and
    @($pt.Split("`n") | Where-Object { $_ -match '^diff --git ' }).Count -eq 1 -and $pt.StartsWith('diff --git a/tools/start-merged.ps1 b/tools/start-merged.ps1')))
$plus = @($pt.Split("`n") | Where-Object { $_ -match '^\+' -and $_ -notmatch '^\+\+\+ ' -and $_ -notmatch '^\+#' })
$minus = @($pt.Split("`n") | Where-Object { $_ -match '^-' -and $_ -notmatch '^--- ' -and $_ -notmatch '^-#' })
Write-Check (New-Check 'patch: removes the three old steps'' lines and adds the four new ones (the small step''s line unchanged)' (
    ($minus -join "`n") -ceq (('-' + $L.oldKey), ('-' + $L.oldCol), ('-' + $L.oldPaint) -join "`n") -and ($plus -join "`n") -ceq (('+' + $L.key), ('+' + $L.two), ('+' + $L.col), ('+' + $L.paint) -join "`n")) (($minus + $plus) -join ' / '))
$app = Join-Path $work 'apply'
New-Item -ItemType Directory -Force -Path (Join-Path $app 'tools') | Out-Null
Copy-Item -LiteralPath (Get-Live 'launcher') -Destination (Join-Path $app 'tools/start-merged.ps1')
Invoke-Native 'git' @('init', '-q') $app | Out-Null
$appLauncher = Join-Path $app 'tools/start-merged.ps1'
$m = [regex]::Match($pt, '(?m)^index ([0-9a-f]+)\.\.([0-9a-f]+) ')
$liveBlob = Get-GitBlob $appLauncher
Write-Check (New-Check 'patch: its index line names the live launcher''s blob' ($m.Success -and $liveBlob.StartsWith($m.Groups[1].Value)) "$($m.Groups[1].Value) vs $liveBlob")
$c1 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', '--check', (Get-Live 'patch')) $app
$c2 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', (Get-Live 'patch')) $app
Write-Check (New-Check 'patch: git apply --check and git apply on a scratch copy' ($c1.code -eq 0 -and $c2.code -eq 0) ($c1.err + $c2.err).Trim())
$patchedBlob = Get-GitBlob $appLauncher
Write-Check (New-Check 'patch: its index line names the patched copy''s blob' ($m.Success -and $patchedBlob.StartsWith($m.Groups[2].Value)) "$($m.Groups[2].Value) vs $patchedBlob")
$patchedText = $utf8.GetString([IO.File]::ReadAllBytes($appLauncher))
$c3 = Invoke-Native 'git' @('-c', 'core.autocrlf=false', 'apply', '-R', (Get-Live 'patch')) $app
Write-Check (New-Check 'patch: git apply -R gives the live launcher back byte for byte' ($c3.code -eq 0 -and (Test-SameBytes $appLauncher (Get-Live 'launcher'))) $c3.err.Trim())
Write-Check (New-Check 'patch: the live launcher does not hold the change' ($liveText -notmatch 'three-body-two-pucks|three-body-puck-key-6|twopucks2|restore-local-puck-order' -and $liveText.Contains($L.oldKey) -and $liveText.Contains($L.oldPaint)))

# ---- parts 2 and 3
foreach ($c in (Invoke-Suite $patchedText $liveText)) { Write-Check $c }

# ---- part 4: planted faults
function Edit-Once([string]$t, [string]$from, [string]$to) {
    $i = $t.IndexOf($from, [StringComparison]::Ordinal)
    if ($i -lt 0 -or $t.IndexOf($from, $i + 1, [StringComparison]::Ordinal) -ge 0) { throw "the fault's anchor is not in the patched launcher exactly once: $from" }
    $t.Substring(0, $i) + $to + $t.Substring($i + $from.Length)
}
$faults = @(
    @('the patch not applied', { param($t) $liveText }),
    @('the two-pucks step line dropped', { param($t) Edit-Once $t ($L.two + "`n") '' }),
    @('the two-pucks step with version 1''s check text', { param($t) Edit-Once $t 'three-body-two-pucks:2:installed' 'three-body-two-pucks:1:installed' }),
    @('the two-pucks step version 1', { param($t) Edit-Once $t '@(''mod/candidate/three-body-two-pucks-2.js''' '@(''mod/candidate/three-body-two-pucks.js''' }),
    @('the key step version 3 kept', { param($t) Edit-Once $t $L.key $L.oldKey }),
    @('the key step with version 5''s check text', { param($t) Edit-Once $t ':6:cancel:installed' ':5:cancel:installed' }),
    @('the key step version 5', { param($t) Edit-Once $t '@(''mod/candidate/three-body-puck-key-6.js''' '@(''mod/candidate/three-body-puck-key-5.js''' }),
    @('the factory order put in the list', { param($t) Edit-Once $t ($L.two + "`n") ($L.two + "`n" + $L.order + "`n") }),
    @('the colours step of before', { param($t) Edit-Once $t $L.col $L.oldCol }),
    @('the paint step of before', { param($t) Edit-Once $t $L.paint $L.oldPaint }),
    @('the two-pucks step before the key step', { param($t) Edit-Once $t ($L.key + "`n" + $L.two) ($L.two + "`n" + $L.key) }),
    @('the two-pucks step''s path misspelled', { param($t) Edit-Once $t '@(''mod/candidate/three-body-two-pucks-2.js''' '@(''mod/candidate/three-body-two-puck-2.js''' }),
    @('the steps after the readiness step', { param($t) Edit-Once $t '$lines.Insert($at, ' '$lines.Insert($at + 1, ' }),
    @('the bound 49', { param($t) Edit-Once $t '-gt 48)' '-gt 49)' }),
    @('a change after the function', { param($t) Edit-Once $t 'the other half stays the game''s green.' 'the other half stays green.' }),
    @('the new comment without the session', { param($t) Edit-Once $t 'From session twopucks2 (stage 15, second issue)' 'From stage 15' })
)
$caught = 0; $fi = 0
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
$liveAfter = Get-LiveState
$changed = @($liveBefore.Keys | Where-Object { $liveBefore[$_] -ne $liveAfter[$_] })
Write-Check (New-Check 'project folder: the launcher, the patch, the stand-in, the step files and the stage15b folder as before' ($changed.Count -eq 0) ($changed -join ', '))
$script:fnRunspace.Dispose()
if ($Keep) { Write-Output 'kept: the scratch folder' } else { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
Write-Output "$script:passed passed, $script:failed failed; $caught of $($faults.Count) faults caught"
if ($script:failed -eq 0 -and $caught -eq $faults.Count) { exit 0 } else { exit 1 }
