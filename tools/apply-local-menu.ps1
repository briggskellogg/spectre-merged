# Use the original feature flags; keep the stock map and mode definitions intact.
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$path=Join-Path $root 'runtime/backend/staticws/MtnConfigServiceRpc.GetConfigForClientV1Request.json'
$config=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
$flags=Get-Content -LiteralPath (Join-Path $root 'mod/local-menu-features.json') -Raw | ConvertFrom-Json
$changed=$false
foreach($flag in $flags.PSObject.Properties){
    $entry=@($config.config.features | Where-Object featureName -EQ $flag.Name)
    if($entry.Count -gt 1){throw "Duplicate menu flag: $($flag.Name)"}
    if($entry.Count -eq 0){
        $config.config.features+=@{featureName=$flag.Name; enabled=[bool]$flag.Value}
        $changed=$true
    } elseif($entry[0].enabled -ne [bool]$flag.Value){
        $entry[0].enabled=[bool]$flag.Value
        $changed=$true
    }
}
if($changed){
    $backup=Join-Path $root 'runtime/backups/menu-config-original.json'
    if(!(Test-Path -LiteralPath $backup)){Copy-Item -LiteralPath $path -Destination $backup}
    [IO.File]::WriteAllText($path,($config | ConvertTo-Json -Depth 40),[Text.UTF8Encoding]::new($false))
}
return $changed
