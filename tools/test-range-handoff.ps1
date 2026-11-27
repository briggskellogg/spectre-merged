# File-only checks of how the launcher reads the range state the bridge hands it.
# No game is launched. The bridge writes runtime/range-lifecycle.json.tmp and then
# replaces runtime/range-lifecycle.json with it (MoveFileExA with replace), without
# looking at the result. This test takes the launcher's own Read-RangeLifecycle out of
# start-merged.ps1 and runs it against real files, including the case measured on
# November 27, 2026: the replace refused because something had the old file open.
$ErrorActionPreference = 'Stop'
function Require($Value, [string]$Message) { if (!$Value) { throw $Message } }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class RangeHandoffNative {
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool MoveFileExA(string existing, string replacement, int flags);
}
'@
$launcherPath = Join-Path $PSScriptRoot 'start-merged.ps1'
$errors = $null; $tokens = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($launcherPath, [ref]$tokens, [ref]$errors)
Require (!$errors.Count) 'start-merged.ps1 does not parse.'
$function = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Read-RangeLifecycle' }, $true)
Require $function 'start-merged.ps1 has no Read-RangeLifecycle.'
. ([scriptblock]::Create($function.Extent.Text))

$runtime = Join-Path ([IO.Path]::GetTempPath()) ('range-handoff-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $runtime | Out-Null
$json = Join-Path $runtime 'range-lifecycle.json'
$tmp = "$json.tmp"
$mine = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'; $other = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
$request = "${mine}:rangebatch"
function State([string]$Session, [string]$Name, [int]$Step = 26) { return '{"session":"' + $Session + '","state":"' + $Name + '","step":' + $Step + ',"total":26,"waitMs":1,"setupMs":2,"detail":""}' }
function Put([string]$Path, [string]$Text) { if ($null -eq $Text) { Remove-Item -LiteralPath $Path -ErrorAction SilentlyContinue } else { [IO.File]::WriteAllText($Path, $Text) } }
function Check([string]$What, $JsonText, $TmpText, $WantState, [bool]$WantPending) {
    Put $json $JsonText; Put $tmp $TmpText
    $script:lifecycleFromPending = $null
    $life = Read-RangeLifecycle $request
    $got = if ($life) { $life.state } else { $null }
    Require ($got -eq $WantState) "${What}: expected state '$WantState', got '$got'."
    Require ($script:lifecycleFromPending -eq $WantPending) "${What}: expected fromPending=$WantPending, got $($script:lifecycleFromPending)."
    $script:checks++
}
$script:checks = 0
try {
    Check 'only the state file' (State $mine 'range') $null 'range' $false
    Check 'replace refused on leaving: state file old, pending copy newer' (State $mine 'range') (State $mine 'leaving') 'leaving' $true
    Check 'replace refused on the first range report' (State $mine 'loading' 0) (State $mine 'range') 'range' $true
    Check 'replace refused on a failed setup' (State $mine 'loading' 0) (State $mine 'failed' 7) 'failed' $true
    Check 'replace refused when the range ended by itself' (State $mine 'range') (State $mine 'left') 'left' $true
    Check 'state file newer than a leftover pending copy' (State $mine 'leaving') (State $mine 'range') 'leaving' $false
    Check 'same state in both' (State $mine 'range') (State $mine 'range') 'range' $false
    Check 'state file from an earlier request, pending copy from this one' (State $other 'leaving') (State $mine 'loading' 0) 'loading' $true
    Check 'pending copy from an earlier request is ignored' (State $mine 'range') (State $other 'leaving') 'range' $false
    Check 'both from an earlier request' (State $other 'range') (State $other 'leaving') $null $false
    Check 'neither file exists' $null $null $null $false
    Check 'only a pending copy' $null (State $mine 'loading' 0) 'loading' $true
    Check 'pending copy half written' (State $mine 'range') '{"session":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","state":"lea' 'range' $false
    Check 'state file half written, pending copy whole' '{"session":"aaaaaaaa' (State $mine 'leaving') 'leaving' $true
    Check 'empty files' '' '' $null $false
    Check 'a state name the launcher does not know ranks below every known one' (State $mine 'range') (State $mine 'something-new') 'range' $false
    # The step and total of the chosen record are the ones the launcher prints.
    Put $json (State $mine 'loading' 0); Put $tmp (State $mine 'failed' 7)
    $life = Read-RangeLifecycle $request
    Require ($life.step -eq 7 -and $life.total -eq 26) 'The chosen record must carry its own step and total.'; $script:checks++

    # The real sequence. A reader holds the state file the way Get-Content does while the
    # bridge replaces it: the replace is refused, the pending copy stays, and the launcher
    # still sees the new state.
    Put $json (State $mine 'range'); Put $tmp (State $mine 'leaving')
    $holder = [IO.FileStream]::new($json, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
    try {
        $moved = [RangeHandoffNative]::MoveFileExA($tmp, $json, 1)
        Require (!$moved) 'Expected Windows to refuse the replace while the state file is open; it did not on this machine.'
        Require (Test-Path -LiteralPath $tmp) 'The pending copy should still be there after a refused replace.'
        $life = Read-RangeLifecycle $request
        Require ($life.state -eq 'leaving' -and $script:lifecycleFromPending) 'With the replace refused the launcher must still see "leaving", from the pending copy.'
    } finally { $holder.Dispose() }
    $script:checks++
    # The launcher's own reader must never be what stops the bridge: while a handle opened the
    # way Read-RangeLifecycle opens files holds the PENDING copy, the bridge can still move it.
    Put $json $null; Put $tmp (State $mine 'range')
    $reader = [IO.FileStream]::new($tmp, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
    try { $moved = [RangeHandoffNative]::MoveFileExA($tmp, $json, 1) } finally { $reader.Dispose() }
    Require $moved 'A reader of the pending copy opened with delete sharing must not stop the bridge moving it.'
    Require ((Read-RangeLifecycle $request).state -eq 'range' -and !$script:lifecycleFromPending) 'After a successful move the state comes from the state file.'
    $script:checks++
    # The function's own way of opening is the delete-sharing one (so the check above is about the real code).
    Require ($function.Extent.Text.Contains('[IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete')) 'Read-RangeLifecycle must open both files with delete sharing.'
    # With the next state the bridge writes the pending copy again; nothing holds the file now, so the replace works.
    Put $tmp (State $mine 'leaving')
    Require ([RangeHandoffNative]::MoveFileExA($tmp, $json, 1)) 'The replace should work once nothing has the state file open.'
    Require ((Read-RangeLifecycle $request).state -eq 'leaving' -and !$script:lifecycleFromPending) 'After a successful replace the state comes from the state file.'
    $script:checks++
    # Reading while another process keeps writing and replacing never throws and never goes backwards.
    Put $json (State $mine 'loading' 0); Put $tmp $null
    $rank = @{ loading = 1; range = 2; leaving = 3 }
    $highest = 0
    foreach ($next in 'range', 'leaving') {
        Put $tmp (State $mine $next)
        for ($i = 0; $i -lt 25; $i++) {
            if ($i -eq 12) { $null = [RangeHandoffNative]::MoveFileExA($tmp, $json, 1) }
            $life = Read-RangeLifecycle $request
            Require ($life -and $rank[$life.state] -ge $highest) "The state went backwards: $($life.state)."
            $highest = $rank[$life.state]
        }
    }
    Require ($highest -eq 3) 'The last state was not reached.'; $script:checks++

    # The launcher side of a new request: the old pending copy is removed with the old state file, and a
    # leave that had to use the pending copy says so.
    $launcher = Get-Content -LiteralPath $launcherPath -Raw
    Require ($launcher.Contains("Remove-Item -LiteralPath (Join-Path `$runtime 'range-lifecycle.json.tmp') -ErrorAction SilentlyContinue")) 'The launcher does not clear an old pending copy before a new request.'
    Require ($launcher -match 'if \(\$script:lifecycleFromPending\) \{ Write-Output ') 'The launcher does not say when it continued from the pending copy.'
    Write-Output "PASS: $($script:checks) checks of the launcher's reading of the range state: pending copy used when the replace was refused, earlier requests ignored, half-written files skipped, never backwards, the reader never blocks the bridge. No game launched."
} finally {
    Remove-Item -LiteralPath $runtime -Recurse -Force -ErrorAction SilentlyContinue
}
