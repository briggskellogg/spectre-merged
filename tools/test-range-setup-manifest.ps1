# File-only checks of the in-game range setup manifest. No game is launched.
# Verifies what the bridge's manifest reader requires, that every script exists,
# that each success condition names a key the script actually returns, and that
# the manifest covers every setup step of the step-by-step launcher path.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot 'range-setup-manifest.ps1')
function Require($Value, [string]$Message) { if (!$Value) { throw $Message } }

$path = Join-Path ([IO.Path]::GetTempPath()) ('range-setup-manifest-' + [guid]::NewGuid().ToString('N') + '.txt')
try {
    Write-RangeSetupManifest $path
    $bytes = [IO.File]::ReadAllBytes($path)
    Require ($bytes[0] -ne 0xEF) 'Manifest must not start with a byte-order mark.'
    $lines = @([IO.File]::ReadAllText($path) -split "`n" | Where-Object { $_ })
    Require ($lines.Count -gt 0 -and $lines.Count -le 48) 'Manifest step count is outside the bridge limit.'
    $bridge = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'LocalRangeBridge.cpp') -Raw
    $scripts = 0; $commands = 0
    foreach ($line in $lines) {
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
    # Every script and native command the step-by-step path runs after travel
    # must also be in the manifest, in the same relative order.
    $launcher = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'start-merged.ps1') -Raw
    $legacy = $launcher.Substring($launcher.IndexOf('$null = Send-LocalCommand ''range'''))
    $legacy = $legacy.Substring(0, $legacy.IndexOf('$session.state=''range'''))
    # The recovery mode is sent through a variable; NativeLocal is 'recoverylocal'.
    $expected = [regex]::Matches($legacy, "Run-Mod '([^']+)'|Send-LocalCommand '([^']+)'|Send-LocalCommand (\`$command)") | ForEach-Object {
        if ($_.Groups[1].Success) { 'mod/' + $_.Groups[1].Value } elseif ($_.Groups[2].Success) { $_.Groups[2].Value } else { 'recoverylocal' }
    } | Where-Object { $_ -notin @('range','mod/startup-status.js') }
    $actual = $lines | ForEach-Object { ($_ -split "`t")[2] }
    Require (($expected -join '|') -eq ($actual -join '|')) ("Manifest differs from the step-by-step path.`nexpected: " + ($expected -join ', ') + "`nactual:   " + ($actual -join ', '))
    Write-Output "PASS: $($lines.Count) setup steps ($scripts scripts, $commands native), bridge limits, script presence, returned keys and parity with the step-by-step path. No game launched."
} finally {
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
}
