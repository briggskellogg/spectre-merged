# File-only build selection. Dot-sourcing never starts or inspects a process.
function Assert-LauncherBuild {
    param([string]$NativeDirectory, $Build)
    if (!$Build -or $Build.schema -ne 1 -or $Build.version -lt 1) { throw 'Invalid launcher build record.' }
    if ($Build.file -notmatch '^LocalRangeBridge-v([0-9]+)(?:-candidate)?\.dll$' -or [int]$Matches[1] -ne $Build.version) { throw 'Launcher build filename/version mismatch.' }
    foreach ($name in @('readiness','weaponEffects','firingPresentation')) {
        if ($Build.$name -isnot [bool]) { throw "Invalid build capability: $name" }
    }
    if (($Build.weaponEffects -and !$Build.readiness) -or ($Build.firingPresentation -and !$Build.weaponEffects)) { throw 'Incomplete launcher build capabilities.' }
    if ($Build.weaponEffects -and $Build.statusVersion -notmatch '^v[0-9]+$') { throw 'Missing native presentation status contract.' }
    $dll = Join-Path $NativeDirectory $Build.file
    if (!(Test-Path -LiteralPath $dll -PathType Leaf)) { throw 'The selected launcher build is missing.' }
    if ($Build.sha256 -notmatch '^[0-9a-fA-F]{64}$' -or (Get-FileHash -LiteralPath $dll -Algorithm SHA256).Hash -ne $Build.sha256) { throw 'The selected launcher build differs from its completed build record.' }
}

function Get-LatestLauncherBuild {
    param([string]$NativeDirectory, [int]$Version = 0)
    # Version 0 is the newest completed build. A specific version reads the
    # record kept beside it, so an earlier build stays one switch away.
    $record = if ($Version) { "build-v$Version.json" } else { 'latest-build.json' }
    $build = Get-Content -LiteralPath (Join-Path $NativeDirectory $record) -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    if ($Version -and $build.version -ne $Version) { throw 'The kept build record does not match the requested version.' }
    Assert-LauncherBuild $NativeDirectory $build
    return $build
}

function Register-LauncherBuild {
    param([string]$NativeDirectory, [int]$Version, [string]$File,
          [bool]$Readiness = $false, [bool]$WeaponEffects = $false,
          [bool]$FiringPresentation = $false, [string]$StatusVersion = '', [bool]$Lifecycle = $false, [bool]$Staged = $false)
    $build = [pscustomobject]@{
        schema=1; version=$Version; file=$File
        sha256=(Get-FileHash -LiteralPath (Join-Path $NativeDirectory $File) -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant()
        readiness=$Readiness; weaponEffects=$WeaponEffects; firingPresentation=$FiringPresentation
        statusVersion=$StatusVersion; completedUtc=[datetime]::UtcNow.ToString('o')
    }
    # In-process range lifecycle: the bridge runs the whole setup itself.
    if ($Lifecycle) { $build | Add-Member -NotePropertyName lifecycle -NotePropertyValue $true }
    Assert-LauncherBuild $NativeDirectory $build
    if ($Staged) {
        # A staged build is selectable by version for testing but does not become
        # the desktop launch target until Publish-LauncherBuild promotes it.
        [IO.File]::WriteAllText((Join-Path $NativeDirectory "build-v$Version.json"), ($build | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
        return
    }
    # Serialize publishers so an older comparison build cannot replace a newer
    # build completed at the same time. Release the lock on any failure.
    $lock = [IO.File]::Open((Join-Path $NativeDirectory 'launcher-build.lock'),'OpenOrCreate','ReadWrite','None')
    try {
        $manifest = Join-Path $NativeDirectory 'latest-build.json'
        if (Test-Path -LiteralPath $manifest) {
            $previous = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
            if ($previous.version -gt $Version) { return }
            # Keep the record being replaced so that build remains selectable.
            if ($previous.version -lt $Version) {
                $kept = Join-Path $NativeDirectory "build-v$($previous.version).json"
                if (!(Test-Path -LiteralPath $kept)) { Copy-Item -LiteralPath $manifest -Destination $kept }
            }
        }
        $pending = Join-Path $NativeDirectory ('latest-build.' + [guid]::NewGuid().ToString('N') + '.tmp')
        [IO.File]::WriteAllText($pending, ($build | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
        try {
            if (Test-Path -LiteralPath $manifest) { [IO.File]::Replace($pending,$manifest,[NullString]::Value) }
            else { [IO.File]::Move($pending,$manifest) }
        } finally { if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending } }
    } finally { $lock.Dispose() }
}

function Publish-LauncherBuild {
    param([string]$NativeDirectory, [int]$Version)
    # Promote a staged build to the desktop launch target. The DLL must still
    # match its record; an older build never replaces a newer target.
    $record = Join-Path $NativeDirectory "build-v$Version.json"
    $build = Get-Content -LiteralPath $record -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    if ($build.version -ne $Version) { throw 'The staged build record does not match the requested version.' }
    Assert-LauncherBuild $NativeDirectory $build
    $lock = [IO.File]::Open((Join-Path $NativeDirectory 'launcher-build.lock'),'OpenOrCreate','ReadWrite','None')
    try {
        $manifest = Join-Path $NativeDirectory 'latest-build.json'
        if (Test-Path -LiteralPath $manifest) {
            $previous = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
            if ($previous.version -gt $Version) { throw "The launch target is already v$($previous.version)." }
            if ($previous.version -lt $Version) {
                $kept = Join-Path $NativeDirectory "build-v$($previous.version).json"
                if (!(Test-Path -LiteralPath $kept)) { Copy-Item -LiteralPath $manifest -Destination $kept }
            }
        }
        Copy-Item -LiteralPath $record -Destination $manifest -Force
    } finally { $lock.Dispose() }
}
