# Offline dry run of the -MatchExperiment path of tools/run-hands-off-session.ps1 (block-1130, the patch
# tools/pending/block-1130/runner-match-experiment.patch). Nothing here starts or talks to a game: the two functions
# Invoke-MatchWord and Invoke-MatchExperiment are taken out of the runner file with the PowerShell parser and run
# against stand-ins (Say, Save, Snapshot-Recorder, Set-Silence, Invoke-ScriptStage, Invoke-GameScript, Test-GameAlive,
# Start-Sleep; Send-BridgeCommand and Start-Practice are stand-ins that count as a problem when called). The probe
# answers are written here from mod/probe/match-load.js's source; what the game really answers is not known from here.
# It reads the runner and mod/probe/match-load.js only and writes in a folder of its own under the temporary directory.
# Until the patch is applied, point it at a patched copy: -Runner <path>. Cases I to L were added by the second reader
# (the watch-gone look and the new-file report the second reading added to the patch). The last line is
# "match dry run finished: 0 problem(s)"; the exit code is the number of problems.
param([string]$Runner = (Join-Path (Split-Path $PSScriptRoot -Parent) 'run-hands-off-session.ps1'))
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$here = Join-Path ([IO.Path]::GetTempPath()) ("match-experiment-dry-run-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$logs = Join-Path $here 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$Tag = 'dry'; $captureTag = 'dry'
$errors = $null; $tokens = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Runner, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "runner does not parse: $($errors[0].Message)" }
foreach ($name in 'Invoke-MatchWord', 'Invoke-MatchExperiment') {
    $fn = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq $name }, $true)
    if (!$fn) { throw "function $name not found in the runner (is the patch applied, or -Runner a patched copy?)" }
    . ([scriptblock]::Create($fn.Extent.Text))
}
$script:problems = 0
function Check([bool]$Ok, [string]$Text) { if ($Ok) { Write-Host "ok   $Text" } else { $script:problems++; Write-Host "FAIL $Text" } }
# Stand-ins.
function Say([string]$Text) { [void]$script:said.Add($Text) }
function Save([string]$Name, [string]$Json) { [void]$script:saved.Add($Name) }
function Snapshot-Recorder([string]$Label) { }
function Set-Silence([string]$When) { [void]$script:said.Add("silence $When") }
function Invoke-ScriptStage([string]$Stage) { [void]$script:stages.Add($Stage) }
function Start-Sleep { param([int]$Seconds, [int]$Milliseconds) }
function Send-BridgeCommand([string]$Command) { [void]$script:bridge.Add($Command) }
function Start-Practice { [void]$script:bridge.Add('Start-Practice') }
function Test-GameAlive { return & $script:alive }
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    if ($Text -notmatch "global\.scriptStageWord='([^']*)'") { throw 'no word in the script text' }
    $word = $Matches[1]
    if ($Text -notmatch 'mod/probe/match-load.js' -and $Text -notmatch 'global\.matchLoad') { throw 'not the match-load probe' }
    [void]$script:words.Add($word)
    return & $script:answer $word
}
function Reset([scriptblock]$Answer, [scriptblock]$Alive = { $true }) {
    $script:said = New-Object System.Collections.ArrayList; $script:saved = New-Object System.Collections.ArrayList
    $script:stages = New-Object System.Collections.ArrayList; $script:bridge = New-Object System.Collections.ArrayList
    $script:words = New-Object System.Collections.ArrayList; $script:answer = $Answer; $script:alive = $Alive
    $script:scriptStages = 0; $script:polls = 0
}
$MatchTravel = 'travel'; $MatchLoadSeconds = 180; $MatchWatchSeconds = 0; $MatchPictures = 'series-6-25000-match'

# A. The whole path: facts, travel, one poll while loading (no reply), a not-ready world, ready, watch, pictures,
#    three pages, stop, a last state, the pictures' state.
Reset {
    param($w)
    switch -regex ($w) {
        '^facts$' { return '{"word":"facts","facts":{}}' }
        '^travel$' { return '{"word":"travel","travel-asked":true,"travel":{"url":"/Game/Maps/Production/Greenbelt/Greenbelt_P?game=x"}}' }
        '^state$' { $script:polls++; if ($script:polls -eq 1) { throw 'The local game did not return a script result before the timeout.' }; if ($script:polls -eq 2) { return '{"word":"state","ready":0,"sees":{"level":"Greenbelt_P","knows-travel":0},"not-ready":"no game mode yet"}' }; return '{"word":"state","ready":1,"sees":{"level":"Greenbelt_P","knows-travel":0}}' }
        '^watch$' { return '{"word":"watch","started":true}' }
        '^collect-(\d)$' { $n = [int]$Matches[1]; return ('{{"word":"collect-{0}","page":{0},"pages":3,"done":{1},"items":[]}}' -f $n, $(if ($n -eq 2) { 'true' } else { 'false' })) }
        '^stop$' { return '{"word":"stop","removed":true}' }
    }
    return '{"error":"unexpected"}'
}
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel,state,state,state,watch,collect-0,collect-1,collect-2,stop,state') "A words in order: $($script:words -join ',')"
Check ($script:bridge.Count -eq 0) 'A no bridge command and no Practice request'
Check (($script:saved -join ',') -eq 'script-1-match-load-facts,script-2-match-load-travel,match-ready,script-3-match-load-watch,script-4-match-load-collect-0,script-5-match-load-collect-1,script-6-match-load-collect-2,script-7-match-load-stop,script-8-match-load-state') "A saved: $($script:saved -join ',')"
Check (($script:stages -join ',') -eq 'script:mod/probe/screen-shot.js:series-6-25000-match,script:mod/probe/screen-shot.js:state') "A pictures: $($script:stages -join ',')"
Check (@($script:said | Where-Object { $_ -like 'match: state *' }).Count -eq 2) 'A a state line only when the answer changes (the timeout prints nothing)'
Check (@($script:said | Where-Object { $_ -like 'match: the new world answered ready*on try 3' }).Count -eq 1) 'A ready on try 3'
Check ($script:said -contains 'silence match map') 'A the master volume is set again in the new world'
Check (@($script:said | Where-Object { $_ -like '*still running at the end of the match experiment' }).Count -eq 1) 'A the game is said to be alive at the end'

# B. The travel is refused: nothing after it.
Reset { param($w) if ($w -eq 'travel') { return '{"word":"travel","travel-asked":false,"refused":"the asset registry names no match map"}' }; return '{"word":"facts"}' }
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel') "B refused travel ends the experiment: $($script:words -join ',')"
Check (@($script:said | Where-Object { $_ -like 'match: no travel was made*' }).Count -eq 1) 'B says so'

# C. The menu comes back in a fresh realm twice: the travel did not reach the map; no watch.
Reset { param($w) switch ($w) { 'travel' { return '{"travel-asked":true}' } 'state' { return '{"word":"state","ready":0,"sees":{"level":"MainMenu","knows-travel":0},"not-ready":"still the main menu"}' } }; return '{}' }
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel,state,state') "C two fresh-menu answers end the wait: $($script:words -join ',')"
Check (@($script:said | Where-Object { $_ -like '*travel did not reach the map' }).Count -eq 1) 'C says the travel did not reach the map'
# C2. The old menu realm (it knows the travel) does not count as the menu coming back.
Reset { param($w) switch ($w) { 'travel' { return '{"travel-asked":true}' } 'state' { $script:polls++; if ($script:polls -le 3) { return '{"ready":0,"sees":{"level":"MainMenu","knows-travel":1},"not-ready":"still the main menu"}' }; return '{"ready":1}' } 'watch' { return '{"started":true}' } }; return '{"done":true}' }
Invoke-MatchExperiment
Check ($script:words -contains 'watch') 'C2 a menu realm that knows the travel is waited out'

# D. The game ends while the map loads.
Reset { param($w) if ($w -eq 'travel') { return '{"travel-asked":true}' }; return '{}' } { $script:words -notcontains 'travel' }
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel') "D no poll after the game ended: $($script:words -join ',')"
Check (@($script:said | Where-Object { $_ -like 'match: THE GAME ENDED while the match map was loading*' }).Count -eq 1) 'D says the game ended while loading'

# E. Never ready within the load time.
$MatchLoadSeconds = 1
Reset { param($w) if ($w -eq 'travel') { return '{"travel-asked":true}' }; if ($w -eq 'state') { return '{"ready":0,"sees":{"level":"Greenbelt_P","knows-travel":0},"not-ready":"no game mode yet"}' }; return '{}' }
Invoke-MatchExperiment
Check ($script:words -notcontains 'watch') 'E no watch when never ready'
Check (@($script:said | Where-Object { $_ -like 'match: the new world never answered ready*' }).Count -eq 1) 'E says never ready'
$MatchLoadSeconds = 180

# F. The watch does not start (not-ready at that moment); collect still runs and stops at the error answer.
Reset { param($w) switch -regex ($w) { '^travel$' { return '{"travel-asked":true}' } '^state$' { return '{"ready":1}' } '^watch$' { return '{"started":false,"not-ready":"no game mode yet"}' } '^collect' { return '{"error":"not watching in this world"}' } }; return '{}' }
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel,state,watch,collect-0,stop,state') "F collect stops at the error: $($script:words -join ',')"
Check (@($script:said | Where-Object { $_ -eq 'match: the watch did not start' }).Count -eq 1) 'F says the watch did not start'

# G. No pictures asked: screen-shot.js is not sent.
$MatchPictures = ''
Reset { param($w) switch -regex ($w) { '^travel$' { return '{"travel-asked":true}' } '^state$' { return '{"ready":1}' } '^watch$' { return '{"started":true}' } }; return '{"done":true}' }
Invoke-MatchExperiment
Check ($script:stages.Count -eq 0) 'G no picture stage when -MatchPictures is empty'

# I. (second reading) The watch's world goes during the wait: the first quiet look (10th second) answers without an
#    active watch: it is saved as match-watch-gone, said, the wait ends, and the pages are asked at once.
$MatchPictures = ''; $MatchWatchSeconds = 30
Reset { param($w) switch -regex ($w) { '^travel$' { return '{"travel-asked":true}' } '^state$' { $script:polls++; if ($script:polls -eq 1) { return '{"word":"state","ready":1,"sees":{"level":"Greenbelt_P"}}' }; return '{"word":"state","ready":0,"sees":{"level":"MainMenu","knows-travel":0},"not-ready":"still the main menu"}' } '^watch$' { return '{"word":"watch","started":true}' } '^collect' { return '{"word":"collect","error":"not watching in this world"}' } }; return '{}' }
$t0 = [datetime]::UtcNow
Invoke-MatchExperiment
Check (([datetime]::UtcNow - $t0).TotalSeconds -lt 20) 'I the wait ends at the first look, not after the watch time'
Check (($script:words -join ',') -eq 'facts,travel,state,watch,state,collect-0,stop,state') "I words: $($script:words -join ',')"
Check ($script:saved -contains 'match-watch-gone') 'I the look is saved as match-watch-gone'
Check (@($script:said | Where-Object { $_ -like 'match: the watch is no longer running*still the main menu*' }).Count -eq 1) 'I says the watch is no longer running, with the answer'
# J. The watch keeps running: the looks find it active; nothing is saved for them and the wait lasts the watch time.
$MatchWatchSeconds = 1
Reset { param($w) switch -regex ($w) { '^travel$' { return '{"travel-asked":true}' } '^state$' { return '{"word":"state","ready":1,"sees":{"level":"Greenbelt_P"},"watch":{"active":true,"why":"","rows":5}}' } '^watch$' { return '{"word":"watch","started":true}' } }; return '{"done":true}' }
Invoke-MatchExperiment
Check ($script:saved -notcontains 'match-watch-gone') 'J an active watch is not taken for gone'
Check (@($script:words | Where-Object { $_ -eq 'state' }).Count -ge 2) "J the looks were made ($(@($script:words | Where-Object { $_ -eq 'state' }).Count - 2) looks)"
Check ((($script:words | Select-Object -Last 2) -join ',') -eq 'stop,state') 'J the pages, stop and the last state follow'
# K. A watch that did not start is not looked after (its absence is no news): the wait runs its time, no gone file.
Reset { param($w) switch -regex ($w) { '^travel$' { return '{"travel-asked":true}' } '^state$' { return '{"word":"state","ready":1}' } '^watch$' { return '{"word":"watch","started":false}' } '^collect' { return '{"error":"not watching in this world"}' } }; return '{}' }
Invoke-MatchExperiment
Check ($script:saved -notcontains 'match-watch-gone') 'K no look and no gone file when the watch did not start'
Check (($script:words -join ',') -eq 'facts,travel,state,watch,collect-0,stop,state') "K words: $($script:words -join ',')"
$MatchWatchSeconds = 0
# L. (second reading) New files in the player's saved folders: listed at the start and named at the end, under the switch only.
$fn = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Get-SavedFolderFiles' }, $true)
Check ([bool]$fn) 'L Get-SavedFolderFiles exists'
if ($fn) {
    . ([scriptblock]::Create($fn.Extent.Text))
    $fakeLocal = Join-Path $here 'local'
    New-Item -ItemType Directory -Force -Path (Join-Path $fakeLocal 'Spectre\Saved\Config\WindowsClient'), (Join-Path $fakeLocal 'Spectre\Saved\SaveGames') | Out-Null
    [IO.File]::WriteAllText((Join-Path $fakeLocal 'Spectre\Saved\Config\WindowsClient\GameUserSettings.ini'), 'x')
    $realLocal = $env:LOCALAPPDATA
    try {
        $env:LOCALAPPDATA = $fakeLocal
        $before = @(Get-SavedFolderFiles)
        [IO.File]::WriteAllText((Join-Path $fakeLocal 'Spectre\Saved\SaveGames\MatchSlot.sav'), 'y')
        $new = @(Get-SavedFolderFiles | Where-Object { $before -notcontains $_ } | ForEach-Object { Split-Path $_ -Leaf })
    } finally { $env:LOCALAPPDATA = $realLocal }
    Check ($before.Count -eq 1 -and ($new -join ',') -eq 'MatchSlot.sav') "L a new save file is named: before $($before.Count), new '$($new -join ',')'"
}
$listing = @($ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.CommandAst] -and $n.GetCommandName() -eq 'Get-SavedFolderFiles' }, $true))
$guarded = @($listing | Where-Object { $p = $_.Parent; $in = $false; while ($p) { if ($p -is [System.Management.Automation.Language.IfStatementAst] -and $p.Clauses[0].Item1.Extent.Text -eq '$MatchExperiment') { $in = $true; break }; $p = $p.Parent }; $in })
Check ($listing.Count -eq 2 -and $guarded.Count -eq 2) "L both listings (start and end) run only under -MatchExperiment ($($guarded.Count) of $($listing.Count))"
$report = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.IfStatementAst] -and $n.Clauses[0].Item1.Extent.Text -eq '$MatchExperiment' -and $n.Clauses[0].Item2.Extent.Text -match 'NEW FILES' }, $true)
Check ([bool]$report) 'L the end report sits inside if ($MatchExperiment) { ... }'
$fin = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.TryStatementAst] -and $n.Finally -and $n.Finally.Extent.Text -match 'saved settings unchanged' }, $true)
Check ($fin -and $report -and $fin.Finally.Extent.StartOffset -lt $report.Extent.StartOffset -and $report.Extent.EndOffset -le $fin.Finally.Extent.EndOffset) 'L the end report is in the runner''s finally block'

# M. (block-1130c) The -MatchTravel check takes the probe's route words and still refuses others.
$check = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.BinaryExpressionAst] -and $n.Left.Extent.Text -eq '$MatchTravel' -and $n.Operator -eq 'Inotmatch' }, $true)
Check ([bool]$check) 'M the -MatchTravel check exists'
if ($check) {
    $pattern = $check.Right.Value
    foreach ($ok in 'travel', 'travel-guess', 'travel-Greenbelt_P', 'travel-level-long-Greenbelt_P', 'travel-console-long-Greenbelt_P', 'travel-level-short-Greenbelt_P', 'travel-console-short-Metro_P') { Check ($ok -match $pattern) "M accepted: $ok" }
    foreach ($bad in 'travel-level-Greenbelt_P', 'travel-open-long-Greenbelt_P', 'travel-level-long-Greenbelt', "travel-level-long-Green';x", 'facts', 'travel-level-long-') { Check ($bad -notmatch $pattern) "M refused: $bad" }
}
# M2. A route word passes through to the probe unchanged and is saved under its own name.
$MatchTravel = 'travel-level-long-Greenbelt_P'
Reset { param($w) switch -regex ($w) { '^travel-level-long-Greenbelt_P$' { return '{"word":"travel-level-long-Greenbelt_P","travel-asked":true}' } '^state$' { return '{"ready":1}' } '^watch$' { return '{"started":true}' } }; return '{"done":true}' }
Invoke-MatchExperiment
Check ((($script:words | Select-Object -First 2) -join ',') -eq 'facts,travel-level-long-Greenbelt_P') "M2 the route word is sent: $(($script:words | Select-Object -First 2) -join ',')"
Check ($script:saved -contains 'script-2-match-load-travel-level-long-Greenbelt_P') 'M2 its reply is saved under its own name'
Check ($script:words -contains 'watch') 'M2 the path goes on as for travel'
# N. (block-1130c) The menu realm that asked the travel keeps answering: six answers in a row end the wait; no watch.
Reset { param($w) switch -regex ($w) { '^travel' { return '{"travel-asked":true}' } '^state$' { return '{"word":"state","ready":0,"sees":{"level":"MainMenu","knows-travel":1},"not-ready":"still the main menu"}' } }; return '{}' }
Invoke-MatchExperiment
Check (($script:words -join ',') -eq 'facts,travel-level-long-Greenbelt_P,state,state,state,state,state,state') "N six same-realm answers end the wait: $($script:words -join ',')"
Check (@($script:said | Where-Object { $_ -like 'match: the menu that asked the travel still answers*the engine did not take the travel' }).Count -eq 1) 'N says the engine did not take the travel'
# N2. Answers that time out (the load running) break the run of same-realm answers.
Reset { param($w) switch -regex ($w) { '^travel' { return '{"travel-asked":true}' } '^state$' { $script:polls++; if ($script:polls -le 5) { return '{"ready":0,"sees":{"level":"MainMenu","knows-travel":1},"not-ready":"still the main menu"}' }; if ($script:polls -le 8) { throw 'The local game did not return a script result before the timeout.' }; return '{"ready":1}' } '^watch$' { return '{"started":true}' } }; return '{"done":true}' }
Invoke-MatchExperiment
Check ($script:words -contains 'watch') 'N2 five same-realm answers, then a load, then ready: the watch runs'
$MatchTravel = 'travel'

# H. The runner's top level: the branch holds the Practice request, the range wait and the stage loop.
$if = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.IfStatementAst] -and $n.Clauses[0].Item1.Extent.Text -eq '$MatchExperiment' -and $n.ElseClause }, $true)
Check ([bool]$if) 'H the branch if ($MatchExperiment) { ... } else { ... } exists'
if ($if) {
    $else = $if.ElseClause.Extent.Text
    Check (($else -match 'Start-Practice 1') -and ($else -match "Wait-Log 'practice range loaded'") -and ($else -match 'foreach \(\$stage in \$Stages\)')) 'H the else holds the Practice request, the range wait and the stage loop'
    Check ($if.Clauses[0].Item2.Extent.Text.Trim() -eq '{ Invoke-MatchExperiment }') 'H the match branch only calls Invoke-MatchExperiment'
}
foreach ($name in 'Invoke-MatchWord', 'Invoke-MatchExperiment') {
    $t = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq $name }, $true).Extent.Text
    foreach ($bad in 'Send-BridgeCommand', 'Start-Practice', 'LeaveMatch', 'rangebatch', 'deathstatus', 'overlapcensus', 'local-practice-request', 'LocalRange') { Check ($t -notmatch [regex]::Escape($bad)) "H $name does not use $bad" }
}
Remove-Item -LiteralPath $here -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "match dry run finished: $($script:problems) problem(s)"
exit $script:problems
