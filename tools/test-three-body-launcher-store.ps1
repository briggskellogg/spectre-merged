# Offline test of the launcher change tools/pending/three-body/store/launcher.patch (the three-body store in a start of
# its own: a switch -ThreeBodyStore, off by default and refused without -ThreeBodies or off the in-game setup route, that
# puts the store step mod/candidate/three-body-store-2.js with its check text into the in-game setup's step list after
# the three-body steps, before the readiness step). Made after tools/test-three-body-launcher-two-pucks.ps1 (not
# changed). It changes nothing in the project folder: everything runs on copies in a scratch folder under the system temp
# folder (or -Scratch), removed at the end unless -Keep. It starts no game, no launcher, no runner, and sends nothing.
#
#  1. The patch: plain ASCII, LF only; one file; its lines outside comments exactly the ones said; its index line names
#     the live launcher's blob; it applies to a scratch copy (git apply --check, git apply) and comes out again in
#     reverse byte for byte; the patched copy's blob is the one its index line names.
#  2. The patched launcher (each check also run on every planted fault):
#     - undone hunk by hunk in memory, it is the live launcher byte for byte (nothing else changed);
#     - its parameter -ThreeBodyStore is a switch with no default (off), the other parameters as the live ones;
#     - the patched Add-ThreeBodySetupSteps, taken out with the PowerShell parser and run in scratch project folders
#       beside the live one: without -Store its list, its small root step and its output are byte for byte the live
#       function's (also with the store step's file missing, also without the puck pictures); with -Store the list is
#       the live one with exactly one line more, the store step with its check text, flag 1, directly after the
#       three-body steps and before the readiness step (45 of 45 from a list of 40); the bound of 48 kept; the store
#       step's file missing is named;
#     - the launcher's own call of the function (its if statement in the try block, taken out and run in a scratch
#       folder): with the switch off the list is the live call's byte for byte; with it on, the store line is in;
#     - the launcher's own refusal lines (its top-level statements that name -ThreeBodyStore, taken out and run for every
#       combination of -ThreeBodies, -ThreeBodyStore and the setup route): with the switch off they say and do nothing;
#       with it on and no -ThreeBodies they throw naming -ThreeBodies; off the setup route they throw naming it; else
#       they say the reader's store sentence (tools/read-storestart1.py, STORE_SENTENCE); they stand after the route is
#       decided and before the startup lock is taken.
#  3. The start file tools/pending/three-body/store/Start Spectre Merged - Three Bodies Store.cmd: CRLF, ASCII; the
#     three-body start's lines with the switch added to its run line, its title and one echo line more.
#  4. Planted faults: each a small change of the patched launcher's text, made in memory; each must fail a check of 2,
#     and each but the change outside the patch a check other than the undoing one (a check of what the text does).
# Prints one line per check ("ok ..." or "FAILED ..."), one per fault, and last "N passed, M failed; F of T faults caught".
# Exit 0 only when nothing failed and every fault was caught.
# usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/test-three-body-launcher-store.ps1 [-Scratch <folder>] [-Keep]
param([string]$Scratch = '', [switch]$Keep)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$q = [char]34
$utf8 = New-Object Text.UTF8Encoding($false)
$readiness = 'mod/candidate/finish-practice-readiness.js'
$storeStep = 'mod/candidate/three-body-store-2.js'
$storeCheck = "${q}check${q}:${q}three-body-store:2:installed${q}"
$storeLine = "S`t1`t$storeStep`t$storeCheck"
$rel = @{ launcher = 'tools/start-merged.ps1'; patch = 'tools/pending/three-body/store/launcher.patch'; me = 'tools/test-three-body-launcher-store.ps1'
    reader = 'tools/read-storestart1.py'; start = 'tools/pending/three-body/store/Start Spectre Merged - Three Bodies Store.cmd'; start0 = 'Start Spectre Merged - Three Bodies.cmd' }
function Get-Live([string]$name) { Join-Path $root $rel[$name] }
# the files the live function needs (its three-body steps), and the store step
$stepFiles = @('mod/candidate/three-body-puck-key-2.js', 'mod/three-body-colours.js', 'mod/candidate/three-body-puck-paint.js', $storeStep)
# the patch's lines outside comments, exactly
$wantPlus = @(
    '+      [switch]$ThreeBodies, [switch]$ThreeBodyStore)',
    '+if ($ThreeBodyStore -and !$ThreeBodies) { throw ''The three-body store (-ThreeBodyStore) requires -ThreeBodies.'' }',
    '+if ($ThreeBodyStore -and !$threeBodyBatch) { throw ''The three-body store (-ThreeBodyStore) requires the in-game setup route (build v81 or newer).'' }',
    '+if ($ThreeBodyStore) { Write-Output ''The three-body store is in the setup: in the range open the buy menu, click a body, then choose any gun for it.'' }',
    '+function Add-ThreeBodySetupSteps([string]$Path, [string]$Root, [switch]$Store) {',
    '+    if ($Store) { $steps += , @(''mod/candidate/three-body-store-2.js'', "${q}check${q}:${q}three-body-store:2:installed${q}") }',
    '+        if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root -Store:$ThreeBodyStore }')
$wantMinus = @(
    '-      [switch]$ThreeBodies)',
    '-function Add-ThreeBodySetupSteps([string]$Path, [string]$Root) {',
    '-        if ($threeBodyBatch) { Add-ThreeBodySetupSteps (Join-Path $runtime ''range-setup-manifest.txt'') $root }')

function Get-LiveState {
    $s = [ordered]@{}
    foreach ($k in 'launcher', 'patch', 'me', 'reader', 'start', 'start0') { $s[$k] = (Get-FileHash -LiteralPath (Get-Live $k) -Algorithm SHA256).Hash }
    foreach ($f in $stepFiles + $readiness) { $p = Join-Path $root $f; $s[$f] = if (Test-Path -LiteralPath $p -PathType Leaf) { (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } else { 'absent' } }
    $s['store-folder'] = ((Get-ChildItem -LiteralPath (Join-Path $root 'tools/pending/three-body/store') -Force | Where-Object { $_.Name -match '^(launcher\.patch|Start .*\.cmd)$' } | ForEach-Object { $_.Name + ':' + $_.Length }) -join ',')
    $s
}
$liveBefore = Get-LiveState
$base = if ($Scratch) { $Scratch } else { [IO.Path]::GetTempPath() }
$work = Join-Path $base ('tbl-store-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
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
function Read-Text([string]$p) { if (Test-Path -LiteralPath $p -PathType Leaf) { $utf8.GetString([IO.File]::ReadAllBytes($p)) } else { '<absent>' } }

# ---- the parts of a launcher text, by the PowerShell parser
function Get-Shape([string]$text) {
    $tokens = $null; $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseInput($text, [ref]$tokens, [ref]$errors)
    $fns = @($ast.FindAll({ param($n) $n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Add-ThreeBodySetupSteps' }, $true))
    $calls = @($ast.FindAll({ param($n) $n -is [Management.Automation.Language.IfStatementAst] -and $n.Clauses.Count -eq 1 -and $n.Clauses[0].Item1.Extent.Text -eq '$threeBodyBatch' -and
                $n.Clauses[0].Item2.Extent.Text -match 'Add-ThreeBodySetupSteps' }, $true))
    $top = @($ast.EndBlock.Statements)
    $named = @(); $batchAt = -1; $lockAt = -1
    for ($i = 0; $i -lt $top.Count; $i++) {
        $t = $top[$i].Extent.Text
        if ($top[$i] -isnot [Management.Automation.Language.FunctionDefinitionAst] -and $t -match '\$ThreeBodyStore' -and $t -notmatch 'merged-startup\.lock') { $named += , @($i, $t) }
        if ($batchAt -lt 0 -and $t -match '^\$threeBodyBatch = ') { $batchAt = $i }
        if ($lockAt -lt 0 -and $t -match 'merged-startup\.lock') { $lockAt = $i }
    }
    $params = @()
    if ($ast.ParamBlock) { $params = @($ast.ParamBlock.Parameters | ForEach-Object { [pscustomobject]@{ name = $_.Name.VariablePath.UserPath; type = $_.StaticType.Name; default = $(if ($_.DefaultValue) { $_.DefaultValue.Extent.Text } else { $null }) } }) }
    [pscustomobject]@{ errors = @($errors).Count; fnCount = $fns.Count; fnText = $(if ($fns.Count -eq 1) { $fns[0].Extent.Text } else { $null })
        callCount = $calls.Count; callText = $(if ($calls.Count -eq 1) { $calls[0].Extent.Text } else { $null }); named = $named; batchAt = $batchAt; lockAt = $lockAt; params = $params }
}
# ---- the patch undone hunk by hunk in a text (each hunk's new side must be there exactly once)
$patchText = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes((Get-Live 'patch')))
$hunks = [Collections.Generic.List[object]]::new()
$cur = $null
foreach ($l in $patchText.Split("`n")) {
    if ($l.StartsWith('@@')) { $cur = [pscustomobject]@{ old = [Collections.Generic.List[string]]::new(); new = [Collections.Generic.List[string]]::new() }; $hunks.Add($cur); continue }
    if ($null -eq $cur -or $l -eq '') { continue }
    $c = $l.Substring(0, 1); $rest = $l.Substring(1)
    if ($c -eq ' ') { $cur.old.Add($rest); $cur.new.Add($rest) } elseif ($c -eq '-') { $cur.old.Add($rest) } elseif ($c -eq '+') { $cur.new.Add($rest) }
}
function Undo-Patch([string]$text) {
    $t = $text
    foreach ($h in $hunks) {
        $from = ($h.new -join "`n") + "`n"; $to = ($h.old -join "`n") + "`n"
        $i = $t.IndexOf($from, [StringComparison]::Ordinal)
        if ($i -lt 0 -or $t.IndexOf($from, $i + 1, [StringComparison]::Ordinal) -ge 0) { return $null }
        $t = $t.Substring(0, $i) + $to + $t.Substring($i + $from.Length)
    }
    $t
}

# ---- scratch projects and the function run in a runspace
function New-ListText([int]$count, [bool]$withReadiness = $true) {
    $l = [Collections.Generic.List[string]]::new()
    for ($i = 0; $i -lt $count - [int]$withReadiness; $i++) { $l.Add("S`t0`tmod/step-$i.js`t${q}installed${q}:true") }
    if ($withReadiness) { $l.Add("S`t1`t$readiness`t${q}ready${q}:true") }
    ($l -join "`n") + "`n"
}
function Split-List([string]$text) { $t = $text; if ($t.EndsWith("`n")) { $t = $t.Substring(0, $t.Length - 1) }; @($t.Split("`n") | Where-Object { $_ -ne '' }) }
$script:projectCount = 0
function New-Project([string[]]$without = @(), [string]$list = (New-ListText 40), [bool]$pictures = $true) {
    $script:projectCount++
    $dir = Join-Path $work ('p' + $script:projectCount)
    foreach ($d in 'mod/candidate', 'runtime') { [IO.Directory]::CreateDirectory((Join-Path $dir $d)) | Out-Null }
    foreach ($f in $stepFiles) { if ($without -notcontains $f) { [IO.File]::WriteAllBytes((Join-Path $dir $f), [IO.File]::ReadAllBytes((Join-Path $root $f))) } }
    if ($pictures) { foreach ($b in 'alpha', 'beta', 'omega') { [IO.Directory]::CreateDirectory((Join-Path $dir "runtime/puck-textures/ready/$b")) | Out-Null; [IO.File]::WriteAllBytes((Join-Path $dir "runtime/puck-textures/ready/$b/T_DualityPuck_BCL.png"), [byte[]]@()) } }
    [IO.File]::WriteAllBytes((Join-Path $dir 'runtime/range-setup-manifest.txt'), $utf8.GetBytes($list))
    $dir
}
$script:fnRunspace = [runspacefactory]::CreateRunspace(); $script:fnRunspace.Open()
# runs $fnText, then $call with $args[0] the list, $args[1] the project, $args[2] the switch; reports output, error, list, root step
function Invoke-In([string]$fnText, [string]$call, [string]$project, [bool]$store) {
    $listPath = Join-Path $project 'runtime/range-setup-manifest.txt'
    $r = [pscustomobject]@{ out = @(); err = $null; list = $null; rootStep = $null }
    $ps = [powershell]::Create(); $ps.Runspace = $script:fnRunspace
    try {
        $body = "`$ErrorActionPreference = 'Stop'`n" + $fnText + "`n`$list = `$args[0]; `$root = `$args[1]; `$runtime = Join-Path `$root 'runtime'; `$threeBodyBatch = `$true; `$ThreeBodyStore = [switch]`$args[2]`n" +
            "try {`n" + $call + "`n} catch { 'THROWN: ' + `$_.Exception.Message }`n"
        $null = $ps.AddScript($body, $true).AddArgument($listPath).AddArgument($project).AddArgument($store)
        $got = @($ps.Invoke() | ForEach-Object { [string]$_ })
        $thrown = @($got | Where-Object { $_.StartsWith('THROWN: ') })
        if ($thrown.Count) { $r.err = $thrown[0].Substring(8) }
        $r.out = @($got | Where-Object { !$_.StartsWith('THROWN: ') })
    } catch { $r.err = [string]$_.Exception.Message } finally { $ps.Dispose() }
    $r.list = Read-Text $listPath
    $r.rootStep = (Read-Text (Join-Path $project 'runtime/three-body-paint-root.js')).Replace($project.Replace('\', '/'), '<project>')
    $r
}
# the same run of the live and of the patched text in two fresh projects made alike; the root step's folder made alike
function Compare-Run($live, $patched, [string]$liveCall, [string]$patchedCall, [bool]$store, [string[]]$without = @(), [string]$list = (New-ListText 40), [bool]$pictures = $true) {
    $pa = New-Project $without $list $pictures; $pb = New-Project $without $list $pictures
    $a = Invoke-In $live $liveCall $pa $false
    $b = Invoke-In $patched $patchedCall $pb $store
    $a.rootStep = (Read-Text (Join-Path $pa 'runtime/three-body-paint-root.js'))
    $b.rootStep = (Read-Text (Join-Path $pb 'runtime/three-body-paint-root.js'))
    # the small step spells the project folder in character codes: put the other project's codes in to compare
    $codes = { param($p) ($p.Replace('\', '/').TrimEnd('/').ToCharArray() | ForEach-Object { [int]$_ }) -join ',' }
    $b.rootStep = $b.rootStep.Replace((& $codes $pb), (& $codes $pa))
    $o = [pscustomobject]@{ live = $a; patched = $b; outLive = (($a.out | ForEach-Object { $_.Replace($pa, '<p>') }) -join "`n"); outPatched = (($b.out | ForEach-Object { $_.Replace($pb, '<p>') }) -join "`n") }
    $o
}
function Get-StoreSentence {
    $m = [regex]::Match((Read-Text (Get-Live 'reader')), "(?m)^STORE_SENTENCE = '([^']*)'")
    if ($m.Success) { $m.Groups[1].Value } else { '<the reader names no store sentence>' }
}
$storeSentence = Get-StoreSentence

function Invoke-Suite([string]$text, [string]$liveText) {
    $checks = [Collections.Generic.List[object]]::new()
    $add = { param($n, $o, $d) $checks.Add((New-Check $n $o $d)) }
    $s = Get-Shape $text; $live = Get-Shape $liveText
    & $add 'launcher: parses without error, Add-ThreeBodySetupSteps defined once, called once in its if statement' ($s.errors -eq 0 -and $s.fnCount -eq 1 -and $s.callCount -eq 1) "$($s.errors) errors, $($s.fnCount) functions, $($s.callCount) calls"
    $undone = Undo-Patch $text
    & $add 'launcher: undone hunk by hunk it is the live launcher byte for byte (nothing else changed)' ($null -ne $undone -and $undone -ceq $liveText) $(if ($null -eq $undone) { 'a hunk not found once' } else { 'differs' })
    $pNames = @($s.params | ForEach-Object { $_.name }); $lNames = @($live.params | ForEach-Object { $_.name })
    $sw = @($s.params | Where-Object { $_.name -eq 'ThreeBodyStore' })
    & $add 'launcher: -ThreeBodyStore a switch with no default (off), last; the other parameters as the live ones' (
        ($pNames -join ',') -ceq (($lNames + 'ThreeBodyStore') -join ',') -and $sw.Count -eq 1 -and $sw[0].type -eq 'SwitchParameter' -and $null -eq $sw[0].default) (($pNames -join ',') + ' / ' + $(if ($sw.Count) { "$($sw[0].type) default $($sw[0].default)" }))
    if ($s.fnCount -ne 1 -or $live.fnCount -ne 1) { return $checks }
    $fnCall = 'Add-ThreeBodySetupSteps $list $root'
    # without the switch: the patched function as the live one, byte for byte
    foreach ($v in @(@('40 lines', @(), (New-ListText 40), $true), @('40 lines, the store step''s file missing', @($storeStep), (New-ListText 40), $true),
            @('40 lines, no puck pictures', @(), (New-ListText 40), $false), @('44 lines (48 after)', @(), (New-ListText 44), $true), @('no readiness step', @(), (New-ListText 30 $false), $true))) {
        $c = Compare-Run $live.fnText $s.fnText $fnCall $fnCall $false $v[1] $v[2] $v[3]
        & $add "function without -Store [$($v[0])]: list, small root step, output and error the live function's, byte for byte" (
            $c.live.list -ceq $c.patched.list -and $c.live.rootStep -ceq $c.patched.rootStep -and $c.outLive -ceq $c.outPatched -and "$($c.live.err)" -ceq "$($c.patched.err)") ("live: $($c.live.err) / patched: $($c.patched.err)")
    }
    # with the switch: the live list and one line more, directly after the three-body steps, before the readiness step
    $c = Compare-Run $live.fnText $s.fnText $fnCall ($fnCall + ' -Store') $true
    $lv = Split-List $c.live.list; $pt = Split-List $c.patched.list
    $want = [Collections.Generic.List[string]]::new(); foreach ($l in $lv) { $want.Add($l) }
    $ra = -1; for ($i = 0; $i -lt $want.Count; $i++) { if (($want[$i] -split "`t")[2] -eq $readiness) { $ra = $i } }
    if ($ra -ge 0) { $want.Insert($ra, $storeLine) }
    & $add 'function with -Store [40 lines]: runs; the live list with the store line (its check text, flag 1) directly before the readiness step' (
        $null -eq $c.patched.err -and (($pt -join "`n") -ceq ($want -join "`n"))) ("$($c.patched.err) " + (@($pt | Where-Object { $lv -notcontains $_ }) -join ' / '))
    & $add 'function with -Store [40 lines]: 45 lines; step 43 the store step, 44 the readiness step; 39 to 42 the live three-body steps' (
        $pt.Count -eq 45 -and ($pt[43] -split "`t")[2] -eq $storeStep -and ($pt[44] -split "`t")[2] -eq $readiness -and (($pt[39..42]) -join "`n") -ceq (($lv[39..42]) -join "`n")) ($pt.Count)
    & $add 'function with -Store [40 lines]: the small root step and the output as without it' ($c.live.rootStep -ceq $c.patched.rootStep -and $c.outLive -ceq $c.outPatched) ''
    $c2 = Compare-Run $live.fnText $s.fnText $fnCall ($fnCall + ' -Store') $true @() (New-ListText 43)
    & $add 'function with -Store [43 lines]: 48 lines, the bridge''s bound, are written' ($null -eq $c2.patched.err -and (Split-List $c2.patched.list).Count -eq 48) $c2.patched.err
    $c3 = Compare-Run $live.fnText $s.fnText $fnCall ($fnCall + ' -Store') $true @() (New-ListText 44)
    & $add 'function with -Store [44 lines]: throws naming 49 and 48, the list left as it was' ($null -ne $c3.patched.err -and $c3.patched.err -match '49 setup steps' -and $c3.patched.err -match '48' -and $c3.patched.list -ceq (New-ListText 44)) $c3.patched.err
    $c4 = Compare-Run $live.fnText $s.fnText $fnCall ($fnCall + ' -Store') $true @($storeStep)
    & $add 'function with -Store [the store step''s file missing]: throws naming it, the list left as it was' ($null -ne $c4.patched.err -and $c4.patched.err.Contains($storeStep) -and $c4.patched.list -ceq (New-ListText 40)) $c4.patched.err
    # the launcher's own call, in its if statement
    if ($s.callCount -eq 1 -and $live.callCount -eq 1) {
        $k0 = Compare-Run $live.fnText $s.fnText $live.callText $s.callText $false
        & $add 'the launcher''s own call with -ThreeBodyStore off: the list and output the live call''s, byte for byte' ($null -eq $k0.patched.err -and $k0.live.list -ceq $k0.patched.list -and $k0.outLive -ceq $k0.outPatched) $k0.patched.err
        $k1 = Compare-Run $live.fnText $s.fnText $live.callText $s.callText $true
        $kp = Split-List $k1.patched.list
        & $add 'the launcher''s own call with -ThreeBodyStore on: 45 lines, the store line at 43, the readiness step last' ($null -eq $k1.patched.err -and $kp.Count -eq 45 -and $kp[43] -ceq $storeLine -and ($kp[44] -split "`t")[2] -eq $readiness) "$($k1.patched.err) $($kp.Count)"
    }
    # the refusal lines
    $nt = @($s.named | ForEach-Object { $_[1] })
    & $add 'refusal: the top-level lines that name -ThreeBodyStore stand after the route is decided and before the startup lock' (
        $nt.Count -ge 1 -and $s.batchAt -ge 0 -and $s.lockAt -gt 0 -and @($s.named | Where-Object { $_[0] -le $s.batchAt -or $_[0] -ge $s.lockAt }).Count -eq 0) "$($nt.Count) lines, at $(@($s.named | ForEach-Object { $_[0] }) -join ','); route $($s.batchAt), lock $($s.lockAt)"
    foreach ($combo in @(@($false, $false, $false), @($true, $false, $false), @($true, $true, $false), @($false, $true, $false), @($false, $false, $true), @($false, $true, $true), @($true, $false, $true), @($true, $true, $true))) {
        $tb = $combo[0]; $batch = $combo[1]; $st = $combo[2]
        $ps = [powershell]::Create(); $ps.Runspace = $script:fnRunspace
        $out = @(); $err = $null
        try {
            $body = "`$ErrorActionPreference = 'Stop'`n`$ThreeBodies = [switch]`$args[0]; `$threeBodyBatch = [bool]`$args[1]; `$ThreeBodyStore = [switch]`$args[2]`ntry {`n" + ($nt -join "`n") + "`n} catch { 'THROWN: ' + `$_.Exception.Message }`n"
            $null = $ps.AddScript($body, $true).AddArgument($tb).AddArgument($batch).AddArgument($st)
            $got = @($ps.Invoke() | ForEach-Object { [string]$_ })
            $th = @($got | Where-Object { $_.StartsWith('THROWN: ') }); if ($th.Count) { $err = $th[0].Substring(8) }
            $out = @($got | Where-Object { !$_.StartsWith('THROWN: ') })
        } catch { $err = [string]$_.Exception.Message } finally { $ps.Dispose() }
        $name = "refusal [-ThreeBodies $tb, setup route $batch, -ThreeBodyStore $st]"
        if (!$st) { & $add ($name + ': says nothing, throws nothing') ($null -eq $err -and $out.Count -eq 0) "$err $($out -join ' / ')" }
        elseif (!$tb) { & $add ($name + ': throws naming -ThreeBodies, says nothing') ($null -ne $err -and $err.Contains('requires -ThreeBodies') -and $out.Count -eq 0) "$err" }
        elseif (!$batch) { & $add ($name + ': throws naming the in-game setup route') ($null -ne $err -and $err.Contains('in-game setup route') -and $out.Count -eq 0) "$err" }
        else { & $add ($name + ': says the reader''s store sentence once, throws nothing') ($null -eq $err -and $out.Count -eq 1 -and $out[0] -ceq $storeSentence) "$err $($out -join ' / ')" }
    }
    $checks
}

# ---- part 1: the patch
$liveText = $utf8.GetString([IO.File]::ReadAllBytes((Get-Live 'launcher')))
$patchBytes = [IO.File]::ReadAllBytes((Get-Live 'patch'))
$pt = $patchText
Write-Check (New-Check 'patch: plain ASCII, LF only, ends in LF, one file (tools/start-merged.ps1)' (@($patchBytes | Where-Object { $_ -gt 126 -or ($_ -lt 32 -and $_ -ne 10) }).Count -eq 0 -and $pt.EndsWith("`n") -and
    @($pt.Split("`n") | Where-Object { $_ -match '^diff --git ' }).Count -eq 1 -and $pt.StartsWith('diff --git a/tools/start-merged.ps1 b/tools/start-merged.ps1')))
$plus = @($pt.Split("`n") | Where-Object { $_ -match '^\+' -and $_ -notmatch '^\+\+\+ ' -and $_ -notmatch '^\+#' })
$minus = @($pt.Split("`n") | Where-Object { $_ -match '^-' -and $_ -notmatch '^--- ' -and $_ -notmatch '^-#' })
Write-Check (New-Check 'patch: outside comments it removes three lines and adds seven, exactly the ones said; it removes no comment line' (
    ($minus -join "`n") -ceq ($wantMinus -join "`n") -and ($plus -join "`n") -ceq ($wantPlus -join "`n") -and @($pt.Split("`n") | Where-Object { $_ -match '^-#' }).Count -eq 0) (($minus + $plus) -join ' / '))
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
Write-Check (New-Check 'patch: the live launcher does not hold the change' ($liveText -notmatch 'ThreeBodyStore|three-body-store'))

# ---- part 2
foreach ($c in (Invoke-Suite $patchedText $liveText)) { Write-Check $c }

# ---- part 3: the start file
$sb = [IO.File]::ReadAllBytes((Get-Live 'start')); $s0 = [IO.File]::ReadAllBytes((Get-Live 'start0'))
$st = [Text.Encoding]::ASCII.GetString($sb); $st0 = [Text.Encoding]::ASCII.GetString($s0)
$crlf = { param($t, $b) @($b | Where-Object { $_ -gt 126 }).Count -eq 0 -and $t.EndsWith("`r`n") -and ($t.Replace("`r`n", '')).IndexOf("`n") -lt 0 -and ($t.Replace("`r`n", '')).IndexOf("`r") -lt 0 }
Write-Check (New-Check 'start file: ASCII, CRLF only, ends in CRLF' (& $crlf $st $sb))
$a0 = @($st0.Split(@("`r`n"), [StringSplitOptions]::None)); $a1 = @($st.Split(@("`r`n"), [StringSplitOptions]::None))
$run0 = @($a0 | Where-Object { $_ -match '^powershell\.exe ' }); $run1 = @($a1 | Where-Object { $_ -match '^powershell\.exe ' })
$wantRun = if ($run0.Count -eq 1) { $run0[0].Replace(' -ThreeBodies -BuildVersion 81', ' -ThreeBodies -ThreeBodyStore -BuildVersion 81') } else { '<none>' }
Write-Check (New-Check 'start file: its one run line is the three-body start''s with -ThreeBodyStore after -ThreeBodies' ($run1.Count -eq 1 -and $run1[0] -ceq $wantRun -and $run1[0] -cne $run0[0]) ($run1 -join ' / '))
$rest0 = @($a0 | Where-Object { $_ -notmatch '^(title |echo Starting |powershell\.exe )' }); $rest1 = @($a1 | Where-Object { $_ -notmatch '^(title |echo Starting |powershell\.exe )' -and $_ -cne 'echo In the range open the buy menu, click a body, then choose any gun for it.' })
Write-Check (New-Check 'start file: every other line the three-body start''s, in order, and one echo line more (the store sentence)' (($rest1 -join "`n") -ceq ($rest0 -join "`n") -and $a1.Count -eq $a0.Count + 1 -and
    $st.Contains("`r`necho In the range open the buy menu, click a body, then choose any gun for it.`r`n")) '')

# ---- part 4: planted faults
function Edit-Once([string]$t, [string]$from, [string]$to) {
    $i = $t.IndexOf($from, [StringComparison]::Ordinal)
    if ($i -lt 0 -or $t.IndexOf($from, $i + 1, [StringComparison]::Ordinal) -ge 0) { throw "the fault's anchor is not in the patched launcher exactly once: $from" }
    $t.Substring(0, $i) + $to + $t.Substring($i + $from.Length)
}
$faults = @(
    @('the patch not applied', { param($t) $liveText }),
    @('the store line always added', { param($t) Edit-Once $t 'if ($Store) { $steps +=' 'if ($true) { $steps +=' }),
    @('the store step with version 1''s check text', { param($t) Edit-Once $t 'three-body-store:2:installed${q}") }' 'three-body-store:1:installed${q}") }' }),
    @('the store step''s path misspelled', { param($t) Edit-Once $t '@(''mod/candidate/three-body-store-2.js''' '@(''mod/candidate/three-body-store.js''' }),
    @('the store step first in the list', { param($t) Edit-Once $t 'if ($Store) { $steps += , @(''mod/candidate/three-body-store-2.js'', "${q}check${q}:${q}three-body-store:2:installed${q}") }' 'if ($Store) { $steps = @(, @(''mod/candidate/three-body-store-2.js'', "${q}check${q}:${q}three-body-store:2:installed${q}")) + $steps }' }),
    @('the call without the switch', { param($t) Edit-Once $t ' $root -Store:$ThreeBodyStore }' ' $root }' }),
    @('the call always with the store', { param($t) Edit-Once $t ' $root -Store:$ThreeBodyStore }' ' $root -Store }' }),
    @('no refusal without -ThreeBodies', { param($t) Edit-Once $t "if (`$ThreeBodyStore -and !`$ThreeBodies) { throw 'The three-body store (-ThreeBodyStore) requires -ThreeBodies.' }`n" '' }),
    @('no refusal off the setup route', { param($t) Edit-Once $t "if (`$ThreeBodyStore -and !`$threeBodyBatch) { throw 'The three-body store (-ThreeBodyStore) requires the in-game setup route (build v81 or newer).' }`n" '' }),
    @('the switch on by default', { param($t) Edit-Once $t '[switch]$ThreeBodyStore)' '[switch]$ThreeBodyStore = $true)' }),
    @('the store sentence changed', { param($t) Edit-Once $t 'then choose any gun for it.'' }' 'then choose a gun.'' }' }),
    @('the refusal after the startup lock', { param($t) $x = Edit-Once $t "if (`$ThreeBodyStore -and !`$ThreeBodies) { throw 'The three-body store (-ThreeBodyStore) requires -ThreeBodies.' }`n" ''
        Edit-Once $x "`$runtime = Join-Path `$root 'runtime'`n" ("`$runtime = Join-Path `$root 'runtime'`n`$lock = [IO.File]::Open((Join-Path `$runtime 'merged-startup.lock'), 'OpenOrCreate', 'ReadWrite', 'None'); if (`$ThreeBodyStore -and !`$ThreeBodies) { throw 'The three-body store (-ThreeBodyStore) requires -ThreeBodies.' }`n") }),
    @('the bound 49', { param($t) Edit-Once $t '-gt 48)' '-gt 49)' }),
    @('a change outside the patch', { param($t) Edit-Once $t 'Three-body Practice selected.' 'Three-body Practice chosen.' }),
    @('the readiness step''s place taken by the store', { param($t) Edit-Once $t '$lines.Insert($at, ' '$lines.Insert($at + 1, ' })
)
$caught = 0; $fi = 0
foreach ($f in $faults) {
    $fi++
    $label = "fault $fi ($($f[0]))"
    try { $t = & $f[1] $patchedText } catch { Write-Output ("FAILED $label not planted: " + $_.Exception.Message); continue }
    if ($t -ceq $patchedText) { Write-Output "FAILED $label not planted: the text did not change"; continue }
    $res = @(Invoke-Suite $t $liveText)
    $bad = @($res | Where-Object { !$_.ok })
    $doing = @($bad | Where-Object { $_.name -notlike 'launcher: undone hunk by hunk*' })
    $needDoing = $f[0] -ne 'a change outside the patch'
    if ($bad.Count -and (!$needDoing -or $doing.Count)) { $caught++; Write-Output ("ok $label caught by $($bad.Count) checks, first: " + $(if ($doing.Count) { $doing[0].name } else { $bad[0].name })) }
    elseif ($bad.Count) { Write-Output "FAILED $label caught only by the undoing check" }
    else { Write-Output "FAILED $label not caught ($($res.Count) checks passed)" }
}
$liveAfter = Get-LiveState
$changed = @($liveBefore.Keys | Where-Object { $liveBefore[$_] -ne $liveAfter[$_] })
Write-Check (New-Check 'project folder: the launcher, the patch, the reader, both start files and the step files as before' ($changed.Count -eq 0) ($changed -join ', '))
$script:fnRunspace.Dispose()
if ($Keep) { Write-Output 'kept: the scratch folder' } else { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
Write-Output "$script:passed passed, $script:failed failed; $caught of $($faults.Count) faults caught"
if ($script:failed -eq 0 -and $caught -eq $faults.Count) { exit 0 } else { exit 1 }
