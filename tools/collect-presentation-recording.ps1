param([Parameter(Mandatory=$true)][string]$OutputFile)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$samples=New-Object System.Collections.Generic.List[object]
$recording=$null
for($page=0;$page -lt 16;$page++){
    $text=& (Join-Path $PSScriptRoot 'run-local-script.ps1') -File (Join-Path $root 'mod/candidate/collect-original-presentation-page.js')
    $records=@($text | Where-Object {$_ -match '^\{.*\}$'} | ForEach-Object {$_ | ConvertFrom-Json})
    if($records.Count -ne 1){throw 'Observation page missing or truncated.'}
    $row=$records[0]
    if($row.pageOffset -ne $samples.Count -or $row.totalSamples -gt 300){throw 'Observation pages are out of order.'}
    if(!$recording){$recording=$row}
    if($row.startedMs -ne $recording.startedMs -or $row.totalSamples -ne $recording.totalSamples){throw 'Observation changed during collection.'}
    foreach($sample in $row.samples){$samples.Add($sample)}
    if($null -eq $row.nextOffset){
        if($samples.Count -ne $row.totalSamples){throw 'Observation is incomplete.'}
        $recording.samples=$samples.ToArray()
        $recording.PSObject.Properties.Remove('pageOffset')
        $recording.PSObject.Properties.Remove('nextOffset')
        $recording | ConvertTo-Json -Depth 16 | Set-Content -LiteralPath $OutputFile -Encoding utf8
        Write-Output "Collected $($samples.Count) original samples."
        return
    }
}
throw 'Observation exceeded its page limit.'
