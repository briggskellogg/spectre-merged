# File-only checks of the in-game range setup manifest. No game is launched.
# Verifies what the bridge's manifest reader requires, that every script exists,
# that each success condition names a key the script actually returns, that the
# manifest without a version covers every setup step of the step-by-step
# launcher path, and that a later build's list differs from it only by the steps
# limited to that build.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot 'range-setup-manifest.ps1')
function Require($Value, [string]$Message) { if (!$Value) { throw $Message } }

$bridge = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'LocalRangeBridge.cpp') -Raw
function Read-Manifest([int]$BuildVersion) {
    $path = Join-Path ([IO.Path]::GetTempPath()) ('range-setup-manifest-' + [guid]::NewGuid().ToString('N') + '.txt')
    try {
        if ($BuildVersion) { Write-RangeSetupManifest $path $BuildVersion } else { Write-RangeSetupManifest $path }
        $bytes = [IO.File]::ReadAllBytes($path)
        Require ($bytes[0] -ne 0xEF) 'Manifest must not start with a byte-order mark.'
        return ,@([IO.File]::ReadAllText($path) -split "`n" | Where-Object { $_ })
    } finally {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
}
function Test-Lines($Lines) {
    Require ($Lines.Count -gt 0 -and $Lines.Count -le 48) 'Manifest step count is outside the bridge limit.'
    $scripts = 0; $commands = 0
    foreach ($line in $Lines) {
        Require ($line.Length -lt 511) "Manifest line too long: $line"
        $fields = $line -split "`t"
        Require ($fields.Count -ge 3 -and $fields.Count -le 5) "Unexpected field count: $line"
        Require ($fields[0] -in @('S','C')) "Unknown step kind: $line"
        Require ($fields[1] -in @('0','1')) "Unknown retry flag: $line"
        Require ($fields[2].Length -lt 160 -and $fields[2] -notmatch '\.\.|:') "Unsafe or long target: $line"
        foreach ($check in $fields[3..($fields.Count - 1)]) { if ($fields.Count -gt 3) { Require ($check.Length -gt 0 -and $check.Length -lt 96) "Bad success condition: $line" } }
        if ($fields[0] -eq 'S') {
            $scripts++
            Require ($fields.Count -ge 4) "Script step has no success condition: $line"
            $file = Join-Path $root $fields[2]
            Require (Test-Path -LiteralPath $file -PathType Leaf) "Script missing: $($fields[2])"
            Require ((Get-Item -LiteralPath $file).Length -le 65534) "Script exceeds the bridge size limit: $($fields[2])"
            $source = Get-Content -LiteralPath $file -Raw
            foreach ($check in $fields[3..($fields.Count - 1)]) {
                foreach ($key in [regex]::Matches($check, '"(\w+)":') | ForEach-Object { $_.Groups[1].Value }) {
                    Require ($source -match ('\b' + [regex]::Escape($key) + '\b')) "Script $($fields[2]) never returns '$key'."
                }
            }
        } else {
            $commands++
            Require ($bridge.Contains('":' + $fields[2] + '"')) "Bridge has no native command '$($fields[2])'."
        }
    }
    return "$($Lines.Count) setup steps ($scripts scripts, $commands native)"
}

$base = Read-Manifest 0
$summary = Test-Lines $base
# Every script and native command the step-by-step path runs after travel
# must also be in the manifest, in the same relative order.
$launcher = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'start-merged.ps1') -Raw
$legacy = $launcher.Substring($launcher.IndexOf('$null = Send-LocalCommand ''range'''))
$legacy = $legacy.Substring(0, $legacy.IndexOf('$session.state=''range'''))
# The recovery mode is sent through a variable; NativeLocal is 'recoverylocal'.
$expected = [regex]::Matches($legacy, "Run-Mod '([^']+)'|Send-LocalCommand '([^']+)'|Send-LocalCommand (\`$command)") | ForEach-Object {
    if ($_.Groups[1].Success) { 'mod/' + $_.Groups[1].Value } elseif ($_.Groups[2].Success) { $_.Groups[2].Value } else { 'recoverylocal' }
} | Where-Object { $_ -notin @('range','mod/startup-status.js') }
$actual = $base | ForEach-Object { ($_ -split "`t")[2] }
Require (($expected -join '|') -eq ($actual -join '|')) ("Manifest differs from the step-by-step path.`nexpected: " + ($expected -join ', ') + "`nactual:   " + ($actual -join ', '))

# Builds up to v58 keep exactly that list.
foreach ($version in 51, 58) {
    Require (((Read-Manifest $version) -join "`n") -ceq ($base -join "`n")) "The list for v$version differs from the list those builds passed with."
}
# From v59 one step is added, directly after the dummy's own step and before the
# step that installs the leave handler which removes it again.
$feedback = 'mod/restore-local-damage-feedback.js'
foreach ($version in 59, 60) {
    $later = Read-Manifest $version
    $laterSummary = Test-Lines $later
    $targets = @($later | ForEach-Object { ($_ -split "`t")[2] })
    $at = [array]::IndexOf($targets, $feedback)
    Require ($at -gt 0 -and $targets[$at - 1] -eq 'mod/restore-local-dummy-lifecycle.js') "v${version}: the damage feedback step must follow the dummy's step."
    Require ($at -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the damage feedback step must come before the leave handler's step."
    Require ((@($later | Where-Object { ($_ -split "`t")[2] -ne $feedback }) -join "`n") -ceq ($base -join "`n")) "v${version}: the list differs from the earlier one by more than the damage feedback step."
    Require ($later[$at] -ceq ("S`t0`t$feedback`t" + '"installed":true' + "`t" + '"hooked":true')) "v${version}: unexpected damage feedback step: $($later[$at])"
}
# The leave handler removes what that step installs.
$navigation = Get-Content -LiteralPath (Join-Path $root 'mod/restore-local-navigation.js') -Raw
Require ($navigation.Contains('if(global.localDamageFeedback){global.localDamageFeedback.dispose();global.localDamageFeedback=null;}')) 'The leave handler does not remove the damage feedback adapter.'
# The launcher passes the selected build's version to the list.
Require ($launcher.Contains("Write-RangeSetupManifest (Join-Path `$runtime 'range-setup-manifest.txt') ([int]`$selectedBuild.version)")) 'The launcher does not pass the build version to the setup list.'
Write-Output "PASS: $summary without a version and for v51 to v58; from v59 $laterSummary; bridge limits, script presence, returned keys, parity with the step-by-step path, removal on leaving. No game launched."
