$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$source = Join-Path $root 'mod/backend-news.json'
# Keep upstream attribution in files, while removing promotional news and its bug-report links.
foreach ($relative in @('runtime/backend/staticws', 'upstream/PragmaBackend-current/Processors/staticws')) {
    $directory = Join-Path $root $relative
    if (Test-Path -LiteralPath $directory) {
        Copy-Item -LiteralPath $source -Destination (Join-Path $directory 'MtnNewsServiceRpc.GetNewsPlayerV1Request.json') -Force
    }
}
