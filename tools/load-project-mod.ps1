param([switch]$NormalizeCommunityPatchPage, [switch]$CandidateWeaponEffects, [switch]$CandidateWeaponPresentation, $SelectedBuild = $null, [ValidateSet('UE4SS','PagePrimer','ObjectProbe','RangeBridge','FunctionProbe','InputTrace','ProjectileTrace','OpticProbe','InputMetadata')][string]$Module = 'UE4SS')
$ErrorActionPreference = 'Stop'
if ($CandidateWeaponEffects -and $Module -ne 'RangeBridge') { throw 'Weapon effects candidate requires the RangeBridge module.' }
if ($CandidateWeaponPresentation -and $Module -ne 'RangeBridge') { throw 'Weapon presentation candidate requires the RangeBridge module.' }
if ($CandidateWeaponPresentation -and $CandidateWeaponEffects) { throw 'Choose one weapon candidate.' }
$root = Split-Path $PSScriptRoot -Parent
if ($SelectedBuild) {
    if ($Module -ne 'RangeBridge' -or $CandidateWeaponEffects -or $CandidateWeaponPresentation) { throw 'Choose one RangeBridge build selection.' }
    . (Join-Path $PSScriptRoot 'launcher-build.ps1')
    Assert-LauncherBuild (Join-Path $root 'runtime/native') $SelectedBuild
}
$record = Get-Content -LiteralPath (Join-Path $root 'runtime/client-process.json') -Raw | ConvertFrom-Json
$game = Get-Process -Id $record.id
$expected = Join-Path $root 'runtime/client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'
if ($game.Path -ne $expected -or $game.StartTime.ToUniversalTime().Ticks -ne ([datetime]$record.started).ToUniversalTime().Ticks) { throw 'The recorded project client does not match.' }
$dll = Join-Path (Split-Path $expected -Parent) 'UE4SS.dll'
if ($Module -eq 'PagePrimer') { $dll = Join-Path $root 'runtime/native/LocalPagePrimer-v3.dll' }
if ($Module -eq 'ObjectProbe') { $dll = Join-Path $root 'runtime/native/LocalObjectProbe.dll' }
if ($Module -eq 'RangeBridge') { $dll = Join-Path $root 'runtime/native/LocalRangeBridge-v47.dll' }
if ($Module -eq 'RangeBridge' -and $CandidateWeaponEffects) { $dll = Join-Path $root 'runtime/native/LocalRangeBridge-v48-candidate.dll' }
if ($Module -eq 'RangeBridge' -and $CandidateWeaponPresentation) { $dll = Join-Path $root 'runtime/native/LocalRangeBridge-v49-candidate.dll' }
if ($Module -eq 'RangeBridge' -and $SelectedBuild) { $dll = Join-Path (Join-Path $root 'runtime/native') $SelectedBuild.file }
if ($Module -eq 'FunctionProbe') { $dll = Join-Path $root 'runtime/native/LocalFunctionProbe.dll' }
if ($Module -eq 'InputTrace') { $dll = Join-Path $root 'runtime/native/LocalInputTrace.dll' }
if ($Module -eq 'ProjectileTrace') { $dll = Join-Path $root 'runtime/native/LocalProjectileTrace.dll' }
if ($Module -eq 'OpticProbe') { $dll = Join-Path $root 'runtime/native/LocalOpticProbe.dll' }
if ($Module -eq 'InputMetadata') { $dll = Join-Path $root 'runtime/native/LocalInputMetadata.dll' }
$sha = [Security.Cryptography.SHA256]::Create()
$stream = [IO.File]::OpenRead($expected)
try { $digest = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') } finally { $stream.Dispose(); $sha.Dispose() }
if ($digest -ne '8119B255755D4B537B0ADCAA4EACB5D6CB8BF1AA6C16C684758CFC19D84ABD55') { throw 'Client build differs; this mod is only for the verified 173322 client.' }
if (!(Test-Path -LiteralPath $dll)) { throw 'Project mod DLL is missing.' }
if ($Module -eq 'RangeBridge' -and ($game.Modules | Where-Object ModuleName -Match '^LocalRangeBridge(?:-v\d+)?(?:-candidate)?\.dll$')) { throw 'A range bridge is already loaded. Restart the project client before changing recovery versions.' }
if ($game.Modules | Where-Object ModuleName -eq ([IO.Path]::GetFileName($dll))) { throw 'This project mod is already loaded.' }
if (![Environment]::Is64BitProcess) { throw 'Use 64-bit PowerShell.' }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class SpectreLocalModLoader {
 [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
 [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr GetModuleHandle(string name);
 [DllImport("kernel32.dll", CharSet=CharSet.Ansi, ExactSpelling=true)] public static extern IntPtr GetProcAddress(IntPtr module, string name);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr VirtualAllocEx(IntPtr p, IntPtr address, UIntPtr size, uint type, uint protect);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern bool WriteProcessMemory(IntPtr p, IntPtr address, byte[] data, UIntPtr size, out UIntPtr written);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern bool ReadProcessMemory(IntPtr p, IntPtr address, byte[] data, UIntPtr size, out UIntPtr read);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern bool VirtualProtectEx(IntPtr p, IntPtr address, UIntPtr size, uint protect, out uint previous);
 [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr CreateRemoteThread(IntPtr p, IntPtr attributes, UIntPtr stack, IntPtr start, IntPtr parameter, uint flags, out uint id);
 [DllImport("kernel32.dll")] public static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
 [DllImport("kernel32.dll")] public static extern bool GetExitCodeThread(IntPtr thread, out uint code);
 [DllImport("kernel32.dll")] public static extern bool VirtualFreeEx(IntPtr p, IntPtr address, UIntPtr size, uint type);
 [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
}
'@
$function = [SpectreLocalModLoader]::GetProcAddress([SpectreLocalModLoader]::GetModuleHandle('kernel32.dll'), 'LoadLibraryW')
if ($function -eq [IntPtr]::Zero) { throw 'LoadLibraryW was not found.' }
# Resolve the owning system module in both processes, including forwarded exports.
$owner = [Diagnostics.Process]::GetCurrentProcess().Modules | Where-Object { $function.ToInt64() -ge $_.BaseAddress.ToInt64() -and $function.ToInt64() -lt ($_.BaseAddress.ToInt64() + $_.ModuleMemorySize) } | Select-Object -First 1
$remoteOwner = $game.Modules | Where-Object { $_.ModuleName -eq $owner.ModuleName } | Select-Object -First 1
if (!$owner -or !$remoteOwner -or $owner.FileName -ne $remoteOwner.FileName) { throw 'System module identity could not be verified.' }
$remoteFunction = [IntPtr]($remoteOwner.BaseAddress.ToInt64() + $function.ToInt64() - $owner.BaseAddress.ToInt64())
$handle = [SpectreLocalModLoader]::OpenProcess(0x43A, $false, $game.Id)
if ($handle -eq [IntPtr]::Zero) { throw 'Could not open the project client.' }
$memory = [IntPtr]::Zero
$thread = [IntPtr]::Zero
$finished = $false
try {
    if ($NormalizeCommunityPatchPage) {
        $sha = [Security.Cryptography.SHA256]::Create()
        $stream = [IO.File]::OpenRead($expected)
        try { $digest = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') } finally { $stream.Dispose(); $sha.Dispose() }
        if ($digest -ne '8119B255755D4B537B0ADCAA4EACB5D6CB8BF1AA6C16C684758CFC19D84ABD55') { throw 'Client build differs; patch-page address is not applicable.' }
        # This address is from SpectrePatcher's published source for this verified build.
        # Remove only its temporary NOACCESS trap, after the startup hostname patch ran.
        $page = [IntPtr]($game.MainModule.BaseAddress.ToInt64() + 0x7680000)
        [uint32]$previous = 0
        if (![SpectreLocalModLoader]::VirtualProtectEx($handle, $page, [UIntPtr]::new([uint64]4096), 2, [ref]$previous)) { throw 'Could not make the community patch page readable.' }
        $hostBytes = New-Object byte[] 24
        [UIntPtr]$read = [UIntPtr]::Zero
        $readOk = [SpectreLocalModLoader]::ReadProcessMemory($handle, [IntPtr]($page.ToInt64() + 0xE90), $hostBytes, [UIntPtr]::new([uint64]24), [ref]$read)
        Write-Output "Patch-page diagnostic: previous=$previous readOk=$readOk bytes=$($read.ToUInt64()) data=$([BitConverter]::ToString($hostBytes))"
        if (!$readOk -or [Text.Encoding]::Unicode.GetString($hostBytes).TrimEnd([char]0) -ne 'astro-dev.uk') {
            [uint32]$ignored = 0
            [SpectreLocalModLoader]::VirtualProtectEx($handle, $page, [UIntPtr]::new([uint64]4096), $previous, [ref]$ignored) | Out-Null
            throw 'The expected community-patched hostname was not found; page protection restored.'
        }
        Write-Output "Verified community patch page made readable in this test process (previous protection 0x$($previous.ToString('X')))."
    }
    $bytes = [Text.Encoding]::Unicode.GetBytes($dll + [char]0)
    $byteCount = [UIntPtr]::new([uint64]$bytes.Length)
    $memory = [SpectreLocalModLoader]::VirtualAllocEx($handle, [IntPtr]::Zero, $byteCount, 0x3000, 4)
    if ($memory -eq [IntPtr]::Zero) { throw 'Could not allocate the DLL path.' }
    [UIntPtr]$written = [UIntPtr]::Zero
    if (![SpectreLocalModLoader]::WriteProcessMemory($handle, $memory, $bytes, $byteCount, [ref]$written) -or $written.ToUInt64() -ne $bytes.Length) { throw 'Could not write the DLL path.' }
    [uint32]$threadId = 0
    $thread = [SpectreLocalModLoader]::CreateRemoteThread($handle, [IntPtr]::Zero, [UIntPtr]::Zero, $remoteFunction, $memory, 0, [ref]$threadId)
    if ($thread -eq [IntPtr]::Zero) { throw 'Could not start the project mod loader.' }
    $finished = [SpectreLocalModLoader]::WaitForSingleObject($thread, 10000) -eq 0
    if (!$finished) { throw 'Mod loader did not return within ten seconds; inspect the project logs before retrying.' }
    [uint32]$result = 0
    [SpectreLocalModLoader]::GetExitCodeThread($thread, [ref]$result) | Out-Null
    if ($result -eq 0) { throw 'The project mod failed to load.' }
    Write-Output "Project mod loaded ($Module). Initialization details are in the project logs."
} finally {
    if ($memory -ne [IntPtr]::Zero -and ($finished -or $thread -eq [IntPtr]::Zero)) { [SpectreLocalModLoader]::VirtualFreeEx($handle, $memory, [UIntPtr]::Zero, 0x8000) | Out-Null }
    if ($thread -ne [IntPtr]::Zero) { [SpectreLocalModLoader]::CloseHandle($thread) | Out-Null }
    [SpectreLocalModLoader]::CloseHandle($handle) | Out-Null
}




