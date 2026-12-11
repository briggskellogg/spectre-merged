# Offline test of the launcher change tools/pending/three-body/stage10/launcher-paint.patch (the paint of the puck in
# hand put into the three-body start's in-game setup list). It changes nothing in the project folder: everything runs
# on copies in a scratch folder made under the system temp folder (or under -Scratch), removed at the end unless -Keep.
# It starts no game, no launcher, no runner, and sends nothing anywhere.
#
#  1. The patch: make_launcher_patch.py, run on a scratch copy of the live launcher, gives the patch byte for byte; the
#     patch applies to a scratch copy and comes out again in reverse byte for byte; the patched copy parses; it differs
#     from the live launcher only in Add-ThreeBodySetupSteps, in the comment directly above it and in one printed
#     sentence; the function is called once, by the same line as before, guarded by $threeBodyBatch.
#  2. The patched function, taken out of the patched copy with the PowerShell parser and run in scratch project
#     folders: the list gains exactly four lines before the readiness step; the bridge's limits (read from
#     tools/LocalRangeBridge.cpp by the helper); the file's bytes; the throws; the picture lines; odd folder names.
#  3. The small step it writes, under node: 'Aux' outside a world; both globals and its check text inside one.
#  4. The small step and then mod/candidate/three-body-puck-paint.js, under the stand-in engine of
#     tools/test-three-body-puck-paint.cjs (taken from that file's text, read only).
#  5. Planted faults: each a small change of the patched launcher's text, made in memory; each must fail a check.
# Parts 2 to 4 run on the patched launcher and again on every planted fault. The helper beside this file
# (test-three-body-launcher-paint.cjs) does the node side.
# Prints one line per check ("ok ..." or "FAILED ..."), one per fault, and last "N passed, M failed; F of T faults
# caught". Exit 0 only when nothing failed and every fault was caught.
# usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/test-three-body-launcher-paint.ps1 [-Scratch <folder>] [-Keep]
param([string]$Scratch = '', [switch]$Keep)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$rel = @{
    launcher = 'tools/start-merged.ps1'; patch = 'tools/pending/three-body/stage10/launcher-paint.patch'
    generator = 'tools/pending/three-body/stage10/make_launcher_patch.py'; bridge = 'tools/LocalRangeBridge.cpp'
    paint = 'mod/candidate/three-body-puck-paint.js'; paintTest = 'tools/test-three-body-puck-paint.cjs'
    key = 'mod/three-body-puck-key.js'; colours = 'mod/three-body-colours.js'; sample = 'runtime/range-setup-manifest.txt'
    helper = 'tools/test-three-body-launcher-paint.cjs'; me = 'tools/test-three-body-launcher-paint.ps1'
}
function Get-Live([string]$name) { Join-Path $root $rel[$name] }
$q = [char]34
$utf8 = New-Object Text.UTF8Encoding($false)
$names = 'alpha', 'beta', 'omega'
$picture = 'T_DualityPuck_BCL.png'
$readiness = 'mod/candidate/finish-practice-readiness.js'
# The four lines the change puts before the readiness step (the FACTS of the task, written here, not read from the patch).
$wantLines = @(
    "S`t1`tmod/three-body-puck-key.js`t${q}installed${q}:true",
    "S`t1`tmod/three-body-colours.js`t${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true",
    "S`t1`truntime/three-body-paint-root.js`t${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true",
    "S`t1`tmod/candidate/three-body-puck-paint.js`t${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")
$rootCheck = "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"
$paintCheck = "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true"
$oldSentence = "The puck's shell stays the game's green."

# ---- what must not change in the project folder (checked at the end)
function Get-LiveState {
    $s = [ordered]@{}
    foreach ($k in 'launcher', 'patch', 'generator', 'bridge', 'paint', 'paintTest', 'key', 'colours', 'sample', 'helper', 'me') {
        $p = Get-Live $k
        $s[$k] = if (Test-Path -LiteralPath $p -PathType Leaf) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } else { 'absent' }
    }
    $s['paint-root step'] = [string](Test-Path -LiteralPath (Join-Path $root 'runtime/three-body-paint-root.js'))
    $s['stage10'] = ((Get-ChildItem -LiteralPath (Join-Path $root 'tools/pending/three-body/stage10') -Force | ForEach-Object { $_.Name + ':' + $_.Length }) -join ',')
    $s['tools pycache'] = [string](Test-Path -LiteralPath (Join-Path $root 'tools/__pycache__'))
    foreach ($b in $names) {
        $p = Join-Path $root "runtime/puck-textures/ready/$b/$picture"
        $s["ready $b"] = if (Test-Path -LiteralPath $p) { [string](Get-Item -LiteralPath $p).Length } else { 'absent' }
    }
    $s
}
$liveBefore = Get-LiveState

# ---- scratch
$base = if ($Scratch) { $Scratch } else { [IO.Path]::GetTempPath() }
$work = Join-Path $base ('tbl-paint-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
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
        commentStart = 0; callLine = 0; callText = $null; guarded = $false; lines = $lines }
    if ($fns.Count -eq 1) {
        $shape.fnText = $fns[0].Extent.Text; $shape.fnStart = $fns[0].Extent.StartLineNumber; $shape.fnEnd = $fns[0].Extent.EndLineNumber
        $c = $shape.fnStart - 1
        while ($c -ge 1 -and $lines[$c - 1] -match '^\s*#') { $c-- }
        $shape.commentStart = $c + 1
    }
    if ($calls.Count -eq 1) {
        $call = $calls[0]
        $shape.callLine = $call.Extent.StartLineNumber; $shape.callText = $lines[$shape.callLine - 1]
        # CommandAst -> PipelineAst -> StatementBlockAst -> IfStatementAst, one clause, no else, condition $threeBodyBatch,
        # the call the clause's only statement.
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
foreach ($k in 'key', 'colours', 'paint') { $liveBytes[$k] = [IO.File]::ReadAllBytes((Get-Live $k)) }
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
if (!$sampleText -or $sampleText -notmatch [regex]::Escape($readiness)) { $sampleText = New-ListText 40; $sampleFrom = 'built here (40 lines)' }
$script:projectCount = 0
function New-Project([string]$leaf, [string[]]$pictures = $names, [string[]]$without = @(), [string]$list = $sampleText) {
    $script:projectCount++
    $parent = Join-Path $work ('p' + $script:projectCount)
    $dir = Join-Path $parent $leaf
    # Not New-Item: its -Path would read [ and ] in a folder name as a wildcard.
    [IO.Directory]::CreateDirectory((Join-Path $dir 'mod/candidate')) | Out-Null
    [IO.Directory]::CreateDirectory((Join-Path $dir 'runtime')) | Out-Null
    $files = @{ key = 'mod/three-body-puck-key.js'; colours = 'mod/three-body-colours.js'; paint = 'mod/candidate/three-body-puck-paint.js' }
    foreach ($k in $files.Keys) { if ($without -notcontains $k) { [IO.File]::WriteAllBytes((Join-Path $dir $files[$k]), $liveBytes[$k]) } }
    foreach ($b in $pictures) {
        [IO.Directory]::CreateDirectory((Join-Path $dir "runtime/puck-textures/ready/$b")) | Out-Null
        [IO.File]::WriteAllBytes((Join-Path $dir "runtime/puck-textures/ready/$b/$picture"), [byte[]]@())   # a stand-in, empty
    }
    [IO.File]::WriteAllBytes((Join-Path $dir 'runtime/range-setup-manifest.txt'), $utf8.GetBytes($list))
    $dir
}
# The function runs in a runspace of its own ($ErrorActionPreference 'Stop', as the launcher sets it), so that no
# variable of this test can stand in for one the function should set itself (a script run with -File keeps its
# variables in the global scope, which a module or a child scope would still see).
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

# ---- parts 1 (structure, against the live launcher), 2, 3 and 4 on one launcher text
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
    # Where it differs from the live launcher.
    $zoneOk = $false; $zoneWhy = ''
    if ($s.fnCount -eq 1 -and $live.fnCount -eq 1) {
        $a = $s.lines; $b = $live.lines
        $headSame = ($s.commentStart -eq $live.commentStart)
        for ($i = 0; $headSame -and $i -lt $live.commentStart - 1; $i++) { if ($a[$i] -cne $b[$i]) { $headSame = $false; $zoneWhy = "line $($i + 1) before the comment" } }
        $tailA = $a.Count - $s.fnEnd; $tailB = $b.Count - $live.fnEnd
        $diffs = @()
        if ($tailA -eq $tailB) { for ($i = 1; $i -le $tailA; $i++) { if ($a[$s.fnEnd - 1 + $i] -cne $b[$live.fnEnd - 1 + $i]) { $diffs += $i } } }
        else { $zoneWhy = "after the function: $tailA lines vs $tailB" }
        $sentenceOk = $false
        if ($diffs.Count -eq 1) {
            $na = $a[$s.fnEnd - 1 + $diffs[0]]; $nb = $b[$live.fnEnd - 1 + $diffs[0]]
            $k = $nb.IndexOf($oldSentence)
            if ($k -ge 0 -and $nb -match '^\s*if \(\$threeBodyBatch\) \{ Write-Output "') {
                $pre = $nb.Substring(0, $k); $post = $nb.Substring($k + $oldSentence.Length)
                $mid = if ($na.StartsWith($pre) -and $na.EndsWith($post) -and $na.Length -ge $pre.Length + $post.Length) { $na.Substring($pre.Length, $na.Length - $pre.Length - $post.Length) } else { $null }
                $sentenceOk = $null -ne $mid -and $mid -notmatch '["`$]' -and $mid -match 'top half' -and $mid -match "the other half stays the game's green\.$"
            }
            if (!$sentenceOk) { $zoneWhy = 'the one changed line after the function is not the printed sentence changed as said' }
        } elseif ($tailA -eq $tailB) { $zoneWhy = "$($diffs.Count) lines changed after the function (wanted 1, the sentence)" }
        $zoneOk = $headSame -and $sentenceOk
    }
    & $add 'launcher: differs from the live one only in Add-ThreeBodySetupSteps, the comment directly above it and the one printed sentence' $zoneOk $zoneWhy
    if ($s.fnCount -ne 1) { & $add 'function: taken out of the launcher' $false 'not found once'; return $checks }
    $fn = $s.fnText
    $tasks = [Collections.Generic.List[object]]::new()
    $tasks.Add([ordered]@{ kind = 'limits'; bridge = (Get-Live 'bridge') })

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
    & $add 'function [sample]: the four lines puck key, colours, small step, paint step, exactly as said, directly before the readiness step, every other line kept in order' (
        ($got -join "`n") -ceq ($want -join "`n")) (@($got | Where-Object { $want -notcontains $_ }) -join ' / ')
    & $add 'function [sample]: the file is UTF-8 without a byte order mark' (!($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF))
    & $add 'function [sample]: LF line ends only, no CR' ($bytes -notcontains 13)
    & $add 'function [sample]: ends in exactly one LF' ($after.EndsWith("`n") -and !$after.EndsWith("`n`n"))
    & $add 'function [sample]: no empty line' (@($after.TrimEnd("`n").Split("`n") | Where-Object { $_ -eq '' }).Count -eq 0)
    & $add 'function [sample]: nothing printed when all three pictures exist' ($r.out.Count -eq 0) ($r.out -join ' / ')
    $small = Join-Path $p 'runtime/three-body-paint-root.js'
    & $add 'function [sample]: the small step is written at runtime/three-body-paint-root.js' (Test-Path -LiteralPath $small -PathType Leaf)
    $tasks.Add([ordered]@{ kind = 'manifest'; label = 'sample'; file = $list; project = $p; lines = $inCount + 4
        targets = @('mod/three-body-puck-key.js', 'mod/three-body-colours.js', 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js') })
    $lineOf = @{}
    foreach ($l in $got) { $f = $l -split "`t"; if ($f.Count -ge 4) { $lineOf[$f[2]] = $f[3] } }
    $rc = if ($lineOf.ContainsKey('runtime/three-body-paint-root.js')) { $lineOf['runtime/three-body-paint-root.js'] } else { $rootCheck }
    $pc = if ($lineOf.ContainsKey('mod/candidate/three-body-puck-paint.js')) { $lineOf['mod/candidate/three-body-puck-paint.js'] } else { $paintCheck }
    & $add 'function [sample]: the small step''s and the paint step''s check texts name their step' ($rc -ceq $rootCheck -and $pc -ceq $paintCheck) "$rc / $pc"
    $folder = $p.Replace('\', '/').TrimEnd('/')
    if (Test-Path -LiteralPath $small -PathType Leaf) {
        $tasks.Add([ordered]@{ kind = 'small'; label = 'sample'; file = $small; folder = $folder; check = $rc })
        $tasks.Add([ordered]@{ kind = 'paint'; label = 'sample'; file = $small; folder = $folder; check = $pc; smallCheck = $rc; full = $true
            paint = (Get-Live 'paint'); standIn = (Get-Live 'paintTest'); rootDir = $root })
    }

    # 2b. the bound of 48
    foreach ($n in 44, 45) {
        $p = New-Project 'proj' -list (New-ListText $n)
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        if ($n -eq 44) {
            & $add 'function [44 lines]: 48 lines, the bridge''s bound, are written' ($null -eq $r.err -and (Split-List ([IO.File]::ReadAllText($list))).Count -eq 48) $r.err
            $tasks.Add([ordered]@{ kind = 'manifest'; label = '48 lines'; file = $list; project = $p; lines = 48; targets = @() })
        } else {
            & $add 'function [45 lines]: a list that would pass 48 lines throws, naming 48, and the list is left as it was' (
                $null -ne $r.err -and $r.err -match '48' -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
        }
    }
    # 2c. no readiness step
    $p = New-Project 'proj' -list (New-ListText 30 $false)
    $list = Join-Path $p 'runtime/range-setup-manifest.txt'
    $before = [IO.File]::ReadAllText($list)
    $r = Invoke-Function $fn $list $p
    & $add 'function [no readiness step]: throws, naming the readiness step, and the list is left as it was' (
        $null -ne $r.err -and $r.err -match 'readiness' -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
    # 2d. a step file missing
    foreach ($m in @(@('key', 'mod/three-body-puck-key.js'), @('colours', 'mod/three-body-colours.js'), @('paint', 'mod/candidate/three-body-puck-paint.js'))) {
        $p = New-Project 'proj' -without @($m[0])
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        & $add "function [$($m[1]) missing]: throws, naming it, and the list is left as it was" (
            $null -ne $r.err -and $r.err.Contains($m[1]) -and [IO.File]::ReadAllText($list) -ceq $before) $r.err
    }
    # 2e. pictures missing
    $cases = @(@('alpha'), @('beta'), @('omega'), @('alpha', 'beta', 'omega'))
    foreach ($missing in $cases) {
        $p = New-Project 'proj' -pictures @($names | Where-Object { $missing -notcontains $_ })
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $r = Invoke-Function $fn $list $p
        $named = @($r.out | ForEach-Object { $line = $_; @($names | Where-Object { $line -match "\b$_\b" }) -join '+' })
        $ok = $null -eq $r.err -and $r.out.Count -eq $missing.Count -and (($named -join ',') -ceq ($missing -join ','))
        $ok = $ok -and @($r.out | Where-Object { $_ -notmatch 'T_DualityPuck_BCL\.png' -or $_ -notmatch 'game''s green' }).Count -eq 0
        $got = Split-List ([IO.File]::ReadAllText($list))
        $ok2 = $null -eq $r.err -and (($got -join "`n") -ceq ((Get-Expected $before) -join "`n"))
        & $add "function [no picture for $($missing -join ', ')]: one printed line for each such body, in order, and no other" $ok ($r.out -join ' / ')
        & $add "function [no picture for $($missing -join ', ')]: still the four steps" $ok2 $r.err
    }
    # 2f. folder names
    $odd = [ordered]@{
        'spaces' = @('proj with spaces', $false)
        'trailing slash' = @('proj-trail', $true)
        'outside ASCII' = @(('proj-' + [char]0x00E9 + [char]0x4E2D + [char]0xD834 + [char]0xDD1E), $false)
        'apostrophe' = @('it''s proj', $false)
        'dollar sign' = @('proj$x$(1)', $false)
        'brackets' = @('proj[1]', $false)
        'everything' = @(('a''b $c [d] ' + [char]0x00FC), $true)
    }
    foreach ($k in $odd.Keys) {
        $leaf = $odd[$k][0]
        $p = New-Project $leaf
        $list = Join-Path $p 'runtime/range-setup-manifest.txt'
        $before = [IO.File]::ReadAllText($list)
        $given = if ($odd[$k][1]) { $p + '\' } else { $p }
        $r = Invoke-Function $fn $list $given
        $got = Split-List ([IO.File]::ReadAllText($list))
        & $add "function [folder: $k]: runs, the four steps, nothing printed" ($null -eq $r.err -and $r.out.Count -eq 0 -and (($got -join "`n") -ceq ((Get-Expected $before) -join "`n"))) ($r.err + ' ' + ($r.out -join ' / '))
        $small = Join-Path $p 'runtime/three-body-paint-root.js'
        $folder = $p.Replace('\', '/')
        if (Test-Path -LiteralPath $small -PathType Leaf) {
            $tasks.Add([ordered]@{ kind = 'small'; label = "folder: $k"; file = $small; folder = $folder; check = $rc })
            $tasks.Add([ordered]@{ kind = 'paint'; label = "folder: $k"; file = $small; folder = $folder; check = $pc; smallCheck = $rc; full = $false
                paint = (Get-Live 'paint'); standIn = (Get-Live 'paintTest'); rootDir = $root })
        } else { & $add "function [folder: $k]: the small step is written" $false }
    }

    # 3 and 4: node
    $taskFile = Join-Path $work ('tasks-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [IO.File]::WriteAllText($taskFile, (ConvertTo-Json -InputObject @($tasks) -Depth 6), $utf8)
    $n = Invoke-Native 'node' @((Get-Live 'helper'), $taskFile) $work
    $parsed = $null
    try { $parsed = $n.out | ConvertFrom-Json } catch { }
    if ($n.code -ne 0 -or $null -eq $parsed) { & $add 'node helper: ran and answered' $false ("exit $($n.code): " + $n.err.Trim()) }
    else { foreach ($c in @($parsed)) { & $add $c.name $c.ok $c.detail } }
    $checks
}

# ---- planted faults: each a small change of the patched launcher's text
function Edit-Once([string]$t, [string]$from, [string]$to) {
    $i = $t.IndexOf($from, [StringComparison]::Ordinal)
    if ($i -lt 0 -or $t.IndexOf($from, $i + 1, [StringComparison]::Ordinal) -ge 0) { throw "the fault's anchor is not in the patched launcher exactly once: $from" }
    $t.Substring(0, $i) + $to + $t.Substring($i + $from.Length)
}
$L_COL = '        @(''mod/three-body-colours.js'', "${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true"),'
$L_ROOT = '        @($rootStep, "${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"),'
$L_PAINT = '        @(''mod/candidate/three-body-puck-paint.js'', "${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")'
$W_SMALL = '    [IO.File]::WriteAllText((Join-Path $Root $rootStep), $rootText, [Text.UTF8Encoding]::new($false))'
$W_LIST = '[IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))'
$PIC_IF = 'if (!(Test-Path -LiteralPath (Join-Path $Root "runtime/puck-textures/ready/$body/T_DualityPuck_BCL.png") -PathType Leaf)) {'
$NEW_TAIL = 'The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; the other half stays the game''s green.'
$faults = @(
    @('the two new steps in the wrong order (paint step before the small step)', { param($t) Edit-Once $t ($L_ROOT + "`n" + $L_PAINT) ($L_PAINT + ",`n" + $L_ROOT.TrimEnd(',')) }),
    @('the paint step before the colours step', { param($t) Edit-Once $t ($L_COL + "`n" + $L_ROOT + "`n" + $L_PAINT) ($L_PAINT + ",`n" + $L_COL + "`n" + $L_ROOT.TrimEnd(',')) }),
    @('the steps after the readiness step', { param($t) Edit-Once $t '$lines.Insert($at, ' '$lines.Insert($at + 1, ' }),
    @('the wait flag 0', { param($t) Edit-Once $t '(@(''S'', ''1'', $steps[$i][0]' '(@(''S'', ''0'', $steps[$i][0]' }),
    @('the paint step''s check text without the step''s name', { param($t) Edit-Once $t '"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true")' '"${q}installed${q}:true")' }),
    @('the small step''s check text without the step''s name', { param($t) Edit-Once $t '"${q}step${q}:${q}three-body-paint-root${q},${q}installed${q}:true"),' '"${q}installed${q}:true"),' }),
    @('the folder not in character codes', { param($t) Edit-Once $t 'global.threeBodyPaintRoot=String.fromCharCode($codes);' 'global.threeBodyPaintRoot=''$($Root.Replace([char]92,[char]47).TrimEnd([char]47))'';' }),
    @('backslashes kept in the folder', { param($t) Edit-Once $t '$Root.Replace(''\'', ''/'').TrimEnd(''/'')' '$Root.TrimEnd(''\'')' }),
    @('the trailing slash kept', { param($t) Edit-Once $t '$Root.Replace(''\'', ''/'').TrimEnd(''/'')' '$Root.Replace(''\'', ''/'')' }),
    @('no ''Aux'' line', { param($t) Edit-Once $t '(function(){`n if(typeof GWorld===''undefined'')return ''Aux'';`n' '(function(){`n' }),
    @('''aux'' in place of ''Aux''', { param($t) Edit-Once $t 'return ''Aux'';' 'return ''aux'';' }),
    @('the light global missing', { param($t) Edit-Once $t ' global.threeBodyPaintLight=''emissive-top'';`n' '' }),
    @('the light global misspelled', { param($t) Edit-Once $t 'global.threeBodyPaintLight=' 'global.threeBodyPaintLigth=' }),
    @('the light value misspelled', { param($t) Edit-Once $t 'threeBodyPaintLight=''emissive-top''' 'threeBodyPaintLight=''emissive_top''' }),
    @('another light mode (emissive, both halves)', { param($t) Edit-Once $t 'threeBodyPaintLight=''emissive-top''' 'threeBodyPaintLight=''emissive''' }),
    @('the small step not written', { param($t) Edit-Once $t ($W_SMALL + "`n") '' }),
    @('the small step written with a byte order mark', { param($t) Edit-Once $t $W_SMALL $W_SMALL.Replace('::new($false)', '::new($true)') }),
    @('the small step''s reply misnames it', { param($t) Edit-Once $t 'step:''three-body-paint-root''' 'step:''three-body-paint-roots''' }),
    @('the paint step''s path misspelled', { param($t) Edit-Once $t '@(''mod/candidate/three-body-puck-paint.js''' '@(''mod/candidate/three-body-puck-pain.js''' }),
    @('the picture line printed for bodies that have their picture (alpha''s picture asked for every body)', { param($t) Edit-Once $t $PIC_IF $PIC_IF.Replace('ready/$body/', 'ready/alpha/') }),
    @('the picture line printed when the picture is there', { param($t) Edit-Once $t $PIC_IF $PIC_IF.Replace('if (!(Test-Path', 'if ((Test-Path') }),
    @('the picture asked for under the other half''s name', { param($t) Edit-Once $t $PIC_IF $PIC_IF.Replace('BCL.png', 'BCL_02.png') }),
    @('the bound 49 in place of 48', { param($t) Edit-Once $t '-gt 48)' '-gt 49)' }),
    @('no throw without the readiness step (appended at the end)', { param($t) Edit-Once $t '{ throw ''Three bodies: the readiness step is not in the setup step list.'' }' '{ $at = $lines.Count }' }),
    @('the missing step not named', { param($t) Edit-Once $t 'throw "Three bodies: the setup step $($step[0]) is missing."' 'throw "Three bodies: a setup step is missing."' }),
    @('the list written with a byte order mark', { param($t) Edit-Once $t $W_LIST $W_LIST.Replace('::new($false)', '::new($true)') }),
    @('the list written with CR LF', { param($t) Edit-Once $t $W_LIST $W_LIST.Replace('-join "`n") + "`n"', '-join "`r`n") + "`r`n"') }),
    @('the call no longer guarded by $threeBodyBatch', { param($t) Edit-Once $t 'if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root }' 'Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root' }),
    @('a change outside the function (the build bound)', { param($t) Edit-Once $t '$selectedBuild.version -ge 81)' '$selectedBuild.version -ge 80)' }),
    @('the printed sentence not changed', { param($t) Edit-Once $t $NEW_TAIL $oldSentence }),
    @('the codes joined with semicolons', { param($t) Edit-Once $t '{ [int]$_ }) -join '',''' '{ [int]$_ }) -join '';''' }),
    @('the function leans on a variable it does not set ($q; this test sets one of that name)', { param($t) Edit-Once $t "function Add-ThreeBodySetupSteps([string]`$Path, [string]`$Root) {`n    `$q = [char]34`n" "function Add-ThreeBodySetupSteps([string]`$Path, [string]`$Root) {`n" }),
    @('the patch not applied (the live launcher as it is)', { param($t) $liveText })
)

# ---- part 1: the patch itself
$liveText = $utf8.GetString([IO.File]::ReadAllBytes((Get-Live 'launcher')))
$patchBytes = [IO.File]::ReadAllBytes((Get-Live 'patch'))
$gen = Join-Path $work 'gen'
New-Item -ItemType Directory -Force -Path (Join-Path $gen 'tools/pending/three-body/stage10') | Out-Null
Copy-Item -LiteralPath (Get-Live 'launcher') -Destination (Join-Path $gen 'tools/start-merged.ps1')
$genOut = Join-Path $work 'gen-out'
$g = Invoke-Native 'python' @('-B', (Get-Live 'generator'), $gen, $genOut) $work
$madePatch = Join-Path $gen 'tools/pending/three-body/stage10/launcher-paint.patch'
Write-Check (New-Check 'patch: make_launcher_patch.py on a scratch copy of the live launcher exits 0' ($g.code -eq 0) ($g.err.Trim()))
Write-Check (New-Check 'patch: what it makes is launcher-paint.patch byte for byte' (Test-SameBytes $madePatch (Get-Live 'patch')))
$pt = [Text.Encoding]::ASCII.GetString($patchBytes)
Write-Check (New-Check 'patch: plain ASCII, LF only, ends in LF' (@($patchBytes | Where-Object { $_ -gt 126 -or ($_ -lt 32 -and $_ -ne 10 -and $_ -ne 9) }).Count -eq 0 -and $pt.EndsWith("`n")))
$plus = @($pt.Split("`n") | Where-Object { $_ -match '^\+' -and $_ -notmatch '^\+\+\+ ' }).Count
$minus = @($pt.Split("`n") | Where-Object { $_ -match '^-' -and $_ -notmatch '^--- ' }).Count
Write-Check (New-Check "patch: 21 lines added, 2 removed, one file (tools/start-merged.ps1)" ($plus -eq 21 -and $minus -eq 2 -and @($pt.Split("`n") | Where-Object { $_ -match '^diff --git ' }).Count -eq 1 -and $pt.StartsWith('diff --git a/tools/start-merged.ps1 b/tools/start-merged.ps1')) "+$plus -$minus")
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
$gen2 = Join-Path $work 'gen2'
New-Item -ItemType Directory -Force -Path (Join-Path $gen2 'tools/pending/three-body/stage10') | Out-Null
Copy-Item -LiteralPath $patchedCopy -Destination (Join-Path $gen2 'tools/start-merged.ps1')
$g2 = Invoke-Native 'python' @('-B', (Get-Live 'generator'), $gen2, (Join-Path $work 'gen2-out')) $work
Write-Check (New-Check 'patch: the generator refuses a launcher that already holds the change' ($g2.code -ne 0 -and !(Test-Path -LiteralPath (Join-Path $gen2 'tools/pending/three-body/stage10/launcher-paint.patch'))) ($g2.err.Trim()))
Write-Check (New-Check 'patch: the live launcher does not hold the change (not applied)' ($liveText -notmatch 'three-body-puck-paint|three-body-paint-root|threeBodyPaint'))

# ---- parts 1 (structure), 2, 3, 4 on the patched copy
foreach ($c in (Invoke-Suite $patchedText $liveText)) { Write-Check $c }

# ---- part 5: the planted faults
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
Write-Check (New-Check 'project folder: the live files, the stage10 folder, runtime/three-body-paint-root.js, tools/__pycache__ and the ready pictures (sizes) as before' ($changed.Count -eq 0) ($changed -join ', '))

$script:fnRunspace.Dispose()
if ($Keep) { Write-Output "kept: the scratch folder $(Split-Path $work -Leaf) under the temp folder (or -Scratch)" }
else { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
Write-Output "$script:passed passed, $script:failed failed; $caught of $($faults.Count) faults caught"
if ($script:failed -eq 0 -and $caught -eq $faults.Count) { exit 0 } else { exit 1 }
