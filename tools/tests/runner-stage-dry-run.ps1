# Offline dry run of stage code in tools/run-hands-off-session.ps1. Nothing here starts or talks to a game:
# the stage bodies and helper functions are taken out of the real runner file with the PowerShell parser and
# run against stand-ins (Say, Save, Probe, Invoke-GameFile, Invoke-GameScript, Send-BridgeCommand, Start-Sleep,
# Start-Process are all replaced here). It works in a folder of its own under the temporary directory and
# reads the project only: the runner's text, the reader tools under tools/ and, where they exist, two saved
# recordings under logs/. What it proves is the runner's own bookkeeping: what is sent in which order, what
# is saved, what is printed for a given answer, and that what a stage installs it also removes. The answers
# are stand-ins written from the probes' source; what the game really answers is not known from here.
# The last line is "dry run finished: 0 problem(s)" when all is well; the exit code is the number of problems.
param([string]$Runner = (Join-Path (Split-Path $PSScriptRoot -Parent) 'run-hands-off-session.ps1'))
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$here = Join-Path ([IO.Path]::GetTempPath()) ("runner-stage-dry-run-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$logs = Join-Path $here 'logs'
$runtime = Join-Path $here 'runtime'
New-Item -ItemType Directory -Force -Path $logs, $runtime | Out-Null
$Tag = 'dry'
$utf8 = [Text.UTF8Encoding]::new($false)
$errors = $null; $tokens = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($Runner, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw "runner does not parse: $($errors[0].Message)" }
function Get-RunnerFunction([string]$Name) {
    $fn = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq $Name }, $true)
    if (!$fn) { throw "function $Name not found in the runner" }
    return $fn.Extent.Text
}
# The real helper functions, defined here from the runner's own text.
foreach ($name in 'Get-HitSummary', 'Get-ProbeSounds', 'Get-Counter', 'Copy-Shared', 'Get-Field', 'Get-List', 'Get-ShortName', 'Test-Json', 'Read-Saved', 'Get-GameValue', 'Get-GameObject',
    'Invoke-Reader', 'Get-AimTraceLines', 'Get-AbilityLines', 'Invoke-AbilityPass', 'Get-ServerFactLines', 'Invoke-ServerFacts', 'Get-CombatEventLines', 'Remove-AimChoice',
    'Send-KitSelect', 'Read-KitReport', 'Wait-KitSelection', 'Get-KitSelectionLine', 'Get-KitSlotEffect', 'Get-KitAbilityLines', 'Invoke-KitAbilityPass', 'Invoke-KitWalk',
    'ConvertTo-CensusLabel', 'Get-CensusWords', 'Start-CensusPhase', 'Get-CensusPart', 'Get-CensusLines', 'Save-CensusPhase', 'Close-CensusPhase', 'Wait-CensusDummy', 'Invoke-PresentationCensus',
    'Invoke-DeathPresentationStage') {
    . ([scriptblock]::Create((Get-RunnerFunction $name)))
}
# The runner's own way of finding python.
$pythonLine = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and $n.Left.Extent.Text -eq '$python' }, $true)
if (!$pythonLine) { throw 'the runner no longer sets $python' }
. ([scriptblock]::Create($pythonLine.Extent.Text))
$switch = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.SwitchStatementAst] -and @($n.Clauses | Where-Object { $_.Item1.Extent.Text -eq "'idle'" }).Count }, $true)
if (!$switch) { throw 'the stage switch was not found in the runner' }
function Get-StageBody([string]$Stage) {
    # The clause body without its own braces, so that creating a script block from it runs the statements.
    foreach ($clause in $switch.Clauses) { if ($clause.Item1.Extent.Text.Trim("'") -eq $Stage) { $text = $clause.Item2.Extent.Text; return $text.Substring(1, $text.Length - 2) } }
    throw "stage $Stage not found"
}
# Stand-ins for everything that would touch a game.
$script:said = New-Object System.Collections.ArrayList
$script:sent = New-Object System.Collections.ArrayList
$script:scripts = New-Object System.Collections.ArrayList
$script:actions = New-Object System.Collections.ArrayList     # files, bridge commands, probes, saves and removals, in order
$script:replies = @()
$script:onScript = $null
$script:onFile = $null
$script:onBridge = $null
$script:recording = ''
$script:bridgeLines = @()
function Say([string]$Text) { [void]$script:said.Add($Text) }
function Save([string]$Name, [string]$Json) { [void]$script:actions.Add("save:$Name"); [IO.File]::WriteAllText((Join-Path $logs "feel-$Tag-$Name.json"), $Json, $utf8) }
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    [void]$script:scripts.Add($Text)
    if ($script:onScript) { return (& $script:onScript $Text) }
    if ($script:replies.Count) { $reply = $script:replies[0]; $script:replies = @($script:replies | Select-Object -Skip 1); return $reply }
    return ''
}
function Probe([string]$Name, [string]$Config, [int]$DurationMs, [scriptblock]$During = $null) {
    [void]$script:said.Add("(probe $Name $Config)")
    [void]$script:actions.Add("probe:$Name $Config $DurationMs")
    if ($script:recording) { [IO.File]::WriteAllText((Join-Path $logs "feel-$Tag-$Name.json"), $script:recording, $utf8) }
}
function Send-BridgeCommand([string]$Command) { [void]$script:sent.Add($Command); [void]$script:actions.Add("bridge:$Command"); if ($script:onBridge) { & $script:onBridge $Command } }
function Get-BridgeLineCount { return 0 }
function Get-BridgeLines([int]$After, [string]$Pattern, [int]$Max = 60) { return @($script:bridgeLines | Where-Object { $_ -match $Pattern } | Select-Object -First $Max) }
function Start-Sleep { }
$script:spawned = $null
function Start-Process { param($FilePath, $ArgumentList, $WindowStyle, [switch]$PassThru, $RedirectStandardOutput, $RedirectStandardError) $script:spawned = $ArgumentList; return (New-Object psobject -Property @{ Id = 1 }) }
$bad = 0
function Reset-Run {
    $script:said.Clear(); $script:sent.Clear(); $script:scripts.Clear(); $script:actions.Clear()
    $script:replies = @(); $script:onScript = $null; $script:onFile = $null; $script:onBridge = $null; $script:recording = ''; $script:bridgeLines = @()
    Get-ChildItem -LiteralPath $logs | Remove-Item -Force
}
function Show-Said([int]$Width = 300) { foreach ($line in $script:said) { '      | ' + $(if ($line.Length -gt $Width) { $line.Substring(0, $Width) } else { $line }) } }
function Test-Said([string[]]$Patterns) { return @($Patterns | Where-Object { $pattern = $_; !@($script:said | Where-Object { $_ -like $pattern }).Count }) }
function Run-Stage([string]$Stage) {
    # A stage body may leave through 'break' as it does inside the runner's switch.
    $body = Get-StageBody $Stage
    foreach ($once in 1) { try { . ([scriptblock]::Create($body)) } catch { [void]$script:said.Add("THREW: $_") } }
}

function New-Recording([string[]]$Sounds, [int]$Told) {
    $events = @()
    $at = 700
    foreach ($s in $Sounds) { $events += [ordered]@{ at = $at; type = 'UISound'; event = "$s - <<UAkAudioEvent>>]"; returned = 12345 }; $at += 300 }
    for ($i = 0; $i -lt $Told; $i++) { $events += [ordered]@{ at = 700 + 900 * $i; type = 'hit-told'; victim = '[BP_SpectreAvatarState_C_1'; info = '{}' } }
    $rows = @(@(0, 12, 100, 50), @(5000, 6, 0, 0))
    return ([ordered]@{ collected = $true; total = 2; next = 2; columns = @('at', 'clip', 'hp', 'armor'); rows = $rows; events = $events; stopReason = 'duration' } | ConvertTo-Json -Depth 6 -Compress)
}
function Adapter([int]$Executions, [int]$Sent, [int]$Kills, [string]$Errors = '[]', [int]$Unmatched = 0) {
    return '{"version":3,"active":true,"hooked":true,"match":"name","components":' + (2 * $Executions) + ',"adds":' + (2 * $Executions) + ',"unmatched":' + $Unmatched + ',"executions":' + $Executions + ',"notAvatar":0,"notApplied":0,"sent":' + $Sent + ',"kills":' + $Kills + ',"noKillHandler":0,"otherShooters":0,"selfDamage":0,"noVictimPlayerState":0,"leftToGame":0,"unsolicited":0,"errors":' + $Errors + ',"recent":[{"at":1,"victim":"x","health":-20,"armor":0,"asked":[-26,0],"head":false,"limb":false,"kill":true,"brokeArmor":false,"lastLiving":[true,true],"killsThisRound":[7,7]}]}'
}

# ---- the 'script:' stage: what is sent and saved for a good name, and that other files are refused
. ([scriptblock]::Create((Get-RunnerFunction 'Invoke-ScriptStage')))
$scriptCases = @(
    @{ stage = 'script:mod/probe/sound-capture.js:start:2'; sent = 1; save = 'save:script-1-sound-capture-start'; say = 'script mod/probe/sound-capture.js (start) answered: {"word":"start"}' },
    @{ stage = 'script:mod/probe/sound-capture.js'; sent = 1; save = 'save:script-1-sound-capture'; say = 'script mod/probe/sound-capture.js answered: {"word":"start"}' },
    @{ stage = 'script:mod/restore-local-grenades.js'; sent = 0; save = ''; say = "script stage: 'mod/restore-local-grenades.js' is not a file under mod/probe or mod/candidate" },
    @{ stage = 'script:mod/probe/../restore-local-grenades.js'; sent = 0; save = ''; say = "script stage: 'mod/probe/../restore-local-grenades.js' is not a file under mod/probe or mod/candidate" },
    @{ stage = 'script:mod/probe/no-such-file.js'; sent = 0; save = ''; say = 'script stage: mod/probe/no-such-file.js not found' },
    @{ stage = 'script:mod/probe/sound-capture.js:bad word'; sent = 0; save = ''; say = "script stage: word 'bad word' refused" },
    @{ stage = 'script:mod/probe/sound-capture.js:stop:soon'; sent = 0; save = ''; say = "script stage: 'soon' is not a number of seconds" }
)
foreach ($case in $scriptCases) {
    Reset-Run
    $script:scriptStages = 0
    $script:replies = @('{"word":"start"}')
    try { Invoke-ScriptStage $case.stage } catch { [void]$script:said.Add("THREW: $_") }
    $text = if ($script:scripts.Count) { [string]$script:scripts[0] } else { '' }
    $wantLogs = 'String.fromCharCode(' + ((($logs.Replace('\', '/')).ToCharArray() | ForEach-Object { [int]$_ }) -join ',') + ')'
    $ok = ($script:scripts.Count -eq $case.sent) -and (@($script:said | Where-Object { $_ -eq $case.say }).Count -eq 1) -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count
    if ($case.sent) {
        $ok = $ok -and $text.StartsWith("if(typeof GWorld!=='undefined'){global.scriptStageWord='") -and $text.Contains("global.scriptStageTag='dry';") -and $text.Contains($wantLogs) -and $text.Contains('// PROBE, for an unattended test session only.') -and (@($script:actions | Where-Object { $_ -eq $case.save }).Count -eq 1)
    } else { $ok = $ok -and !@($script:actions | Where-Object { $_ -like 'save:*' }).Count }
    if (!$ok) { $bad++ }
    '{0} script stage, {1}' -f $(if ($ok) { 'ok  ' } else { 'BAD ' }), $case.stage
    if (!$ok) { Show-Said }
}

# ---- the collectors that run when a session ends: the engine's sound recordings and pictures go to logs/
foreach ($name in 'Collect-SoundCaptures', 'Collect-ScreenShots') { . ([scriptblock]::Create((Get-RunnerFunction $name))) }
Reset-Run
$captureFolder = Join-Path $here 'wwise'; $captureTag = 'dry'; $shotFolder = Join-Path $here 'screenshots'
New-Item -ItemType Directory -Force -Path $captureFolder, (Join-Path $shotFolder 'WindowsClient') | Out-Null
$Stages = @('script:mod/probe/sound-capture.js:start'); $MenuStageList = @('script:mod/probe/screen-shot.js:series-3-100')
$pcm = New-Object byte[] 8000
for ($i = 1000; $i -lt 1400; $i++) { $b = [BitConverter]::GetBytes([int16](8000 * [math]::Sin($i * 0.3))); $pcm[2 * $i] = $b[0]; $pcm[2 * $i + 1] = $b[1] }
$stream = New-Object IO.MemoryStream; $writer = New-Object IO.BinaryWriter $stream
$writer.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $writer.Write([int](36 + $pcm.Length)); $writer.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt ')); $writer.Write([int]16)
$writer.Write([int16]1); $writer.Write([int16]1); $writer.Write([int]8000); $writer.Write([int]16000); $writer.Write([int16]2); $writer.Write([int16]16)
$writer.Write([Text.Encoding]::ASCII.GetBytes('data')); $writer.Write([int]$pcm.Length); $writer.Write($pcm); $writer.Flush()
[IO.File]::WriteAllBytes((Join-Path $captureFolder 'smcapture-dry-a.wav'), $stream.ToArray())
[IO.File]::WriteAllBytes((Join-Path $captureFolder 'smcapture-other-a.wav'), $stream.ToArray())
try { Collect-SoundCaptures } catch { [void]$script:said.Add("THREW: $_") }
$ok = (Test-Path -LiteralPath (Join-Path $logs 'smcapture-dry-a.wav')) -and !(Test-Path -LiteralPath (Join-Path $captureFolder 'smcapture-dry-a.wav')) -and (Test-Path -LiteralPath (Join-Path $captureFolder 'smcapture-other-a.wav')) -and
    (Test-Path -LiteralPath (Join-Path $logs 'feel-dry-capture-a.json')) -and !(Test-Said @('sound recording: logs/smcapture-dry-a.wav (0 MB)', '*1 channels, 8000 Hz, 16-bit PCM, 0.50 s', '*1 onsets')).Count -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count
if (!$ok) { $bad++ }
'{0} collectors, a sound recording of this tag is moved to logs and read; another tag''s stays' -f $(if ($ok) { 'ok  ' } else { 'BAD ' })
if (!$ok) { Show-Said }
Reset-Run
try { Collect-SoundCaptures } catch { [void]$script:said.Add("THREW: $_") }
$ok = !(Test-Said @('sound recording: the run asked for one and no file was found')).Count
if (!$ok) { $bad++ }
'{0} collectors, a run that asked for a recording and got none says so' -f $(if ($ok) { 'ok  ' } else { 'BAD ' })
if (!$ok) { Show-Said }
Reset-Run
$old = Join-Path $shotFolder 'WindowsClient\ScreenShot00000.png'; [IO.File]::WriteAllText($old, 'the player''s own')
$shotsBefore = @{ $old = $true }
foreach ($n in 1, 2) { $file = Join-Path $shotFolder "WindowsClient\ScreenShot0000$n.png"; [IO.File]::WriteAllText($file, "picture $n"); (Get-Item -LiteralPath $file).LastWriteTimeUtc = [datetime]::UtcNow.AddSeconds(-10 + $n) }
try { Collect-ScreenShots } catch { [void]$script:said.Add("THREW: $_") }
$ok = (Test-Path -LiteralPath $old) -and ((Get-Content -LiteralPath (Join-Path $logs 'shot-dry-001.png') -Raw -ErrorAction SilentlyContinue) -eq 'picture 1') -and ((Get-Content -LiteralPath (Join-Path $logs 'shot-dry-002.png') -Raw -ErrorAction SilentlyContinue) -eq 'picture 2') -and
    !(Test-Said @('pictures: 2 moved to logs as shot-dry-001 to shot-dry-002*')).Count -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count
if (!$ok) { $bad++ }
'{0} collectors, new pictures are moved in the order written and the player''s own stays' -f $(if ($ok) { 'ok  ' } else { 'BAD ' })
if (!$ok) { Show-Said }
Reset-Run
try { Collect-ScreenShots } catch { [void]$script:said.Add("THREW: $_") }
$ok = !(Test-Said @('pictures: the run asked for some and none was written')).Count
if (!$ok) { $bad++ }
'{0} collectors, a run that asked for pictures and got none says so' -f $(if ($ok) { 'ok  ' } else { 'BAD ' })
if (!$ok) { Show-Said }

# ---- hitsetup: the verdict for a range of answers
$expected = 'S_HitMarker_Armor', 'S_HitMarker_Armor', 'S_Break_Armor', 'S_HitMarker_Armor', 'S_HitMarker_Body', 'S_HitMarker_Body', 'S_HUD_Kill_2ndBody', 'S_HUD_Kill_Trial_Epic_Kill1'
$script:feedbackRuns = 0
$cases = @(
    @{ name = 'all as expected'; want = 'PASS'; rec = (New-Recording $expected 6); before = (Adapter 0 0 0); after = (Adapter 6 6 1) },
    @{ name = 'second entry, counters start above zero'; want = 'PASS'; rec = (New-Recording $expected 6); before = (Adapter 3 3 1); after = (Adapter 9 9 2) },
    @{ name = 'a sound missing'; want = 'FAIL'; rec = (New-Recording ($expected | Select-Object -Skip 1) 6); before = (Adapter 0 0 0); after = (Adapter 6 6 1) },
    @{ name = 'sounds out of order'; want = 'FAIL'; rec = (New-Recording ($expected[1, 0, 3, 2, 4, 5, 6, 7]) 6); before = (Adapter 0 0 0); after = (Adapter 6 6 1) },
    @{ name = 'one hit not announced'; want = 'FAIL'; rec = (New-Recording $expected 6); before = (Adapter 0 0 0); after = (Adapter 6 5 1) },
    @{ name = 'no kill handled'; want = 'FAIL'; rec = (New-Recording $expected 6); before = (Adapter 0 0 0); after = (Adapter 6 6 0) },
    @{ name = 'an error recorded'; want = 'FAIL'; rec = (New-Recording $expected 6); before = (Adapter 0 0 0); after = (Adapter 6 6 1 '["notify: boom"]') },
    @{ name = 'an unmatched attribute'; want = 'FAIL'; rec = (New-Recording $expected 6); before = (Adapter 0 0 0); after = (Adapter 6 6 1 '[]' 1) },
    @{ name = 'adapter not installed by the setup'; want = 'FAIL'; rec = (New-Recording $expected 6); before = '{"installed":false}'; after = '{"installed":false}' },
    @{ name = 'no sounds at all'; want = 'FAIL'; rec = (New-Recording @() 0); before = (Adapter 0 0 0); after = (Adapter 0 0 0) },
    @{ name = 'no recording saved'; want = 'FAIL'; rec = ''; before = (Adapter 0 0 0); after = (Adapter 6 6 1) },
    @{ name = 'script calls failed'; want = 'FAIL'; rec = (New-Recording $expected 6); before = ''; after = '' }
)
foreach ($case in $cases) {
    Reset-Run
    $script:recording = $case.rec
    $script:replies = @($case.before, $case.after)
    Run-Stage 'hitsetup'
    $verdict = @($script:said | Where-Object { $_ -match '^damage feedback from the range setup' }) | Select-Object -Last 1
    $got = if ($verdict -match 'PASS -') { 'PASS' } elseif ($verdict -match 'FAIL -') { 'FAIL' } else { 'NONE' }
    $threw = @($script:said | Where-Object { $_ -like 'THREW*' })
    $ok = ($got -eq $case.want) -and !$threw.Count
    if (!$ok) { $bad++ }
    '{0} hitsetup, {1,-44} wanted {2} got {3}{4}' -f $(if ($ok) { 'ok  ' } else { 'BAD ' }), $case.name, $case.want, $got, $(if ($threw.Count) { '  ' + $threw[0] } else { '' })
    if (!$ok) { Show-Said }
}
"      feedback probes were named: feedback-1 .. feedback-$($script:feedbackRuns)"

# ---- dumps: the command lines it would send, against the bridge's 94-character limit
Reset-Run
Run-Stage 'dumps'
if (@($script:said | Where-Object { $_ -like 'THREW*' }).Count) { $bad++; 'BAD  dumps threw'; Show-Said }
foreach ($command in $script:sent) { '{0} dumps command, {1} characters: {2}' -f $(if ($command.Length -le 94) { 'ok  ' } else { $bad++; 'BAD ' }), $command.Length, $command }

# ---- leave: its script text is still one self-contained expression
$leave = Get-StageBody 'leave'
$match = [regex]::Match($leave, 'Invoke-GameScript "(\(function\(\)\{if\(typeof GWorld===''undefined''\)return ''Aux'';try\{const had=.*?\}\)\(\);)"')
if (!$match.Success) { 'BAD  leave script text not found'; $bad++ } else { "ok   leave script text found ($($match.Groups[1].Value.Length) characters)" }

# ---- gate twice in one run: the second crossing keeps its own files
function Invoke-GameFile([string]$Relative, [int]$Timeout = 20) {
    [void]$script:scripts.Add("file:$Relative"); [void]$script:actions.Add("file:$Relative")
    if ($script:onFile) { return (& $script:onFile $Relative) }
    if ($Relative -like '*through-gate*') { return '{"started":true,"points":13,"from":[910,-10050,90]}' }
    return '{"info":"' + $Relative + '"}'
}
function Test-GameAlive { return $true }
Reset-Run
$script:gateRuns = 0
foreach ($crossingNumber in 1, 2) {
    $script:replies = @('{"done":true,"why":"arrived","distance":397,"firstMeets":"nothing","swapped":true,"crossing":' + $crossingNumber + '}')
    Run-Stage 'gate'
}
$files = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-*gate*' | Sort-Object Name | ForEach-Object { $_.Name })
$want = 'feel-dry-after-gate-2.json', 'feel-dry-after-gate.json', 'feel-dry-gate-2.json', 'feel-dry-gate.json'
$kept = $files.Count -eq 4 -and ((Get-Content -LiteralPath (Join-Path $logs 'feel-dry-gate.json') -Raw) -match '"crossing":1') -and ((Get-Content -LiteralPath (Join-Path $logs 'feel-dry-gate-2.json') -Raw) -match '"crossing":2')
if ((($files | Sort-Object) -join '|') -eq (($want | Sort-Object) -join '|') -and $kept -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count) { "ok   gate: two crossings keep separate recordings: $($files -join ', ')" } else { $bad++; "BAD  gate files: $($files -join ', ') kept=$kept"; Show-Said 200 }

# ---- recoilmax only calls Probe with its configuration
Reset-Run
Run-Stage 'recoilmax'
if ($script:actions.Count -eq 1 -and $script:actions[0] -eq "probe:rapid-max {fire:'tap',shots:10,gapMs:188,durationMs:5200,sampleMs:1} 5200") { "ok   recoilmax: $($script:actions[0])" } else { $bad++; "BAD  recoilmax: $($script:actions -join ' / ')" }

# =====================================================================================================
# The stages added on November 27, 2026: aimtrace, -AimOriginalFirst, abilities, serverfacts, combatevents.
# =====================================================================================================
# What the stand-in game has installed. Every case must end with nothing extra and the adapter it began with.
$script:installed = New-Object System.Collections.ArrayList
$script:adapter = 'v3'
$script:gameValues = @{}          # global.<name> of the stand-in game, as parsed objects
$script:cut = @()                 # names whose whole value comes back cut, as a reply over 49,000 characters does
$script:fetched = New-Object System.Collections.ArrayList
$script:fileAnswers = @{}         # per case: a file's answer, or 'THROW'
function Get-StandInValue([string]$Expression) {
    # global.name, (global.name)['member'] and (global.name)['member'][i], as the runner's Get-GameObject asks.
    if ($Expression -notmatch "^\(?global\.(\w+)\)?(?:\['([^']+)'\])?(?:\[(\d+)\])?$") { return $null }
    [void]$script:fetched.Add($Expression)
    $name = $Matches[1]; $member = $Matches[2]; $index = $Matches[3]
    $value = $script:gameValues[$name]
    $text = ''
    # (No if-expressions around the values: an empty list would come out of one as nothing.)
    if ($member) { $property = $null; if ($null -ne $value) { $property = $value.PSObject.Properties[$member] }; $value = $null; if ($property) { $value = $property.Value } }
    if ($null -ne $index) { $value = @($value)[[int]$index] }
    $json = 'null'; if ($null -ne $value) { $json = ConvertTo-Json -InputObject $value -Depth 20 -Compress }
    $text = '{"v":' + $json + '}'
    if (!$member -and $script:cut -contains $name) { return $text.Substring(0, [Math]::Min(180, $text.Length - 2)) }
    return $text
}
function Answer-Script([string]$Text) {
    if ($Text -match 'try\{const v=(.*);return JSON\.stringify\(\{v:v===undefined') {
        $expression = $Matches[1]
        if ($expression -like '*localExplosionActors.report()*') { [void]$script:actions.Add('script:explosion candidate report'); if ($script:installed -notcontains 'explosion candidate') { return '{"v":null}' }; return '{"v":{"active":true,"watching":true,"seen":1,"bound":1,"exploded":1,"spawned":1,"handled":0,"classless":0,"foreign":0,"late":0,"meshrotation":0,"airburst":0,"mismatch":0,"noactor":0,"listening":0,"recent":[],"errors":[]}}' }
        if ($expression -like '*localCombatEvents.report()*') { [void]$script:actions.Add('script:combat candidate report'); if ($script:installed -notcontains 'combat candidate') { return '{"v":null}' }; return '{"v":' + $script:combatReport + '}' }
        return (Get-StandInValue $expression)
    }
    if ($Text -like '*slots:(t.slots*') { return '{"done":true,"why":"finished","slots":3,"errors":0}' }
    if ($Text -like '*global.localExplosionActors*' -and $Text -like '*s.dispose()*') { [void]$script:actions.Add('script:explosion candidate disposed'); $had = $script:installed -contains 'explosion candidate'; $script:installed.Remove('explosion candidate'); return '{"disposed":' + "$had".ToLower() + '}' }
    if ($Text -like '*global.localCombatEvents*' -and $Text -like '*s.dispose()*') { [void]$script:actions.Add('script:combat candidate disposed'); $had = $script:installed -contains 'combat candidate'; $script:installed.Remove('combat candidate'); return '{"disposed":' + "$had".ToLower() + '}' }
    if ($Text -like '*consumer:typeof s.onAnnounce*') { [void]$script:actions.Add('script:adapter state'); if ($script:adapter -eq 'none') { return '{"installed":false}' }; return '{"installed":true,"version":' + $script:adapter.Substring(1) + ',"active":true,"hooked":true,"consumer":"' + $(if ($script:adapter -eq 'v4') { 'object' } else { 'undefined' }) + '"}' }
    if ($Text -like '*global.localDamageFeedback*' -and $Text -like '*s.dispose()*') { [void]$script:actions.Add('script:adapter disposed'); $script:adapter = 'none'; return '{"disposed":true}' }
    return ''
}
function Answer-File([string]$Relative) {
    $leaf = Split-Path $Relative -Leaf
    if ($script:fileAnswers.ContainsKey($leaf)) {
        $answer = $script:fileAnswers[$leaf]
        if ($answer -is [array]) { $first = $answer[0]; $script:fileAnswers[$leaf] = if ($answer.Count -gt 2) { @($answer | Select-Object -Skip 1) } else { $answer[1] }; $answer = $first }
        if ($answer -eq 'THROW') { throw "stand-in: $leaf refused" }
        if ($answer -ne 'DEFAULT') { return $answer }
    }
    switch ($leaf) {
        'ability-check.js' {
            # The probe's result is there when the runner polls: first as the build is, then with an effect actor.
            $script:abilityPasses++
            $script:gameValues['probeAbility'] = (New-AbilityResult ($script:installed -contains 'explosion candidate')) | ConvertFrom-Json
            return '{"scheduled":true,"slots":3,"timers":34,"expected-ms":21200,"stand":{"dummy":"[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]","distance":397,"yaw-off":2}}'
        }
        'general-explosion-actors.js' { [void]$script:installed.Add('explosion candidate'); return '{"installed":true,"candidate":true,"everyProjectileClassExceptTheGrenadeFactorysThree":true,"watchSeconds":90}' }
        'explosion-actors-2.js' { [void]$script:installed.Add('explosion candidate'); return '{"installed":true,"candidate":2}' }
        'damage-feedback-v4.js' { $script:adapter = 'v4'; return '{"installed":true,"hooked":true,"match":"name"}' }
        'restore-local-damage-feedback.js' { $script:adapter = 'v3'; return '{"installed":true,"hooked":true,"match":"name"}' }
        'local-combat-events.js' { [void]$script:installed.Add('combat candidate'); return '{"installed":true,"reached":"player-state system","attached":true,"tags":["GameplayEvent.PlayerDamaged.Attacker","GameplayEvent.PlayerKilled.Killer"]}' }
        'server-facts.js' { [void]$script:installed.Add('server-facts wrappers'); return '{"armed":true,"before":{"kills":{"getter":0,"property":0}},"calls":{},"listeners":{"local-state":"bound"},"errors":[]}' }
        'server-facts-collect.js' {
            $had = $script:installed -contains 'server-facts wrappers'; $script:installed.Remove('server-facts wrappers')
            if (!$had) { return '{"collected":false,"error":"No server-facts probe was armed"}' }
            $script:gameValues['probeServer'] = ('{"done":true,' + $script:serverCollect.Substring(18)) | ConvertFrom-Json
            if ($script:cut -contains 'probeServer') { return $script:serverCollect.Substring(0, 400) }
            return $script:serverCollect
        }
    }
    return '{"info":"' + $Relative + '"}'
}
function New-AbilityResult([bool]$WithEffect) {
    # Written from mod/probe/ability-check.js: global.probeAbility after "finished", Guardian kit names from FIRST-PRINCIPLES.md.
    $overlaps = if ($WithEffect) { '[{"at":2300,"name":"[BP_ToxinCloud_C_2147470002 - <<ASpectreOverlapActor>>]"}]' } else { '[]' }
    return '{"done":true,"why":"finished","slots":[' +
        '{"index":0,"action":"PrimaryEquipment","heal":false,"steps":[[200,"read"],[350,"slot key pressed"]],' +
          '"before":{"at":200,"sponsor":"s","avatar":"a","item":"[BP_Equipment_ToxinGrenade_C_2147479000 - <<ASpectreEquipment>>]","count":2,"ability":"[GA_Guardian_Bee_ToxinGrenade_Instant_C_5 - <<X>>]","active":false,"state":{"running":false,"name":"None"},"dummy-health":100,"dummy-armor":50,"limit":2,"tags":{"total":1,"matter":[],"all":["A.B"]}},' +
          '"selected":{"at":1300,"count":2,"active":true,"state":{"running":true,"name":"Equipping"}},' +
          '"samples":[{"at":1700,"count":1,"active":true,"state":{"running":true,"name":"Throwing"},"projectiles":1},{"at":2200,"count":1,"active":false,"state":{"running":false,"name":"None"},"projectiles":1}],' +
          '"end":{"at":6900,"count":1,"active":false,"state":{"running":false,"name":"None"},"dummy-health":' + $(if ($WithEffect) { '82' } else { '100' }) + ',"limit":2},' +
          '"projectiles":[{"at":1700,"name":"[GAP_Guardian_Toxin_C_2147470001 - <<AAbilityProjectile>>]","role":3,"effect":"BP_ToxinCloud_C","owner":"o","factory-class":false,"exploded":true,"exploded-at":2100}],' +
          '"overlaps":' + $overlaps + ',"shields":[],"others":[],"calls":{"commit":1,"can-activate":0,"activate":"cannot count: x"},"new-actors":1},' +
        '{"index":1,"action":"SecondaryEquipment","heal":false,"steps":[],' +
          '"before":{"at":7200,"item":"[BP_Equipment_MedicShield_C_2147479001 - <<ASpectreEquipment>>]","count":1,"active":false,"state":"no state machine under the two names the script uses","dummy-health":100,"limit":1},' +
          '"selected":{"at":8300,"count":1,"active":true,"state":"no state machine under the two names the script uses"},"samples":[],' +
          '"end":{"at":13900,"count":0,"active":false,"state":"no state machine under the two names the script uses","dummy-health":100,"limit":1},' +
          '"projectiles":[],"overlaps":[],"shields":[{"at":8800,"name":"[BP_MedicShield_C_77 - <<AMedicShieldActor>>]"}],"others":["[BP_ShieldDecal_C_3 - <<AActor>>]"],"calls":{}},' +
        '{"index":2,"action":"TertiaryEquipment","heal":true,"steps":[],' +
          '"before":{"at":14200,"item":"[BP_Equipment_MedicHeal_C_2147479002 - <<ASpectreEquipment>>]","count":"unreadable: boom","active":false,"state":{"running":false,"name":"Idle"},"limit":1},' +
          '"selected":null,"samples":[{"at":15700,"active":false,"state":{"running":true,"name":"Targeting"}}],"end":null,' +
          '"projectiles":[],"overlaps":[],"shields":[],"others":[],"calls":{"commit":0}}' +
        '],"events":[{"at":1500,"slot":0,"tag":"GameplayEvent.Ability.Thrown","from":null,"to":null}],"errors":[],"held":[],"timers":34,' +
        '"stand":{"dummy":"[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]","distance":397,"yaw-off":2},"ms":21200}'
}
function New-ServerCollect([int]$Damaged, [int]$Killed, [bool]$Entry, [int]$SentAfter, [bool]$Adapter = $true) {
    # Written from mod/probe/server-facts.js and server-facts-collect.js: the collect file's answer.
    $events = @()
    for ($i = 0; $i -lt $Damaged; $i++) { $events += '{"at":' + (900 * ($i + 1)) + ',"on":"local-state","tag":"GameplayEvent.PlayerDamaged.Attacker","amount":-25,"to":"t","from":"f","tags":["Effect.Damage.Body"]}' }
    for ($i = 0; $i -lt $Killed; $i++) { $events += '{"at":5400,"on":"local-state","tag":"GameplayEvent.PlayerKilled.Killer","amount":0,"to":"t","from":null,"tags":[]}' }
    $entries = if ($Entry) { '[{"guid":"g","dealt":6,"taken":0,"dealtSum":-150,"dealtKill":true,"places":[0,0,0,0,0,0]}]' } else { '[]' }
    $adapterBefore = if ($Adapter) { '{"active":true,"sent":0,"kills":0,"executions":0}' } else { 'null' }
    $adapterAfter = if ($Adapter) { '{"active":true,"sent":' + $SentAfter + ',"kills":1,"executions":' + $SentAfter + '}' } else { 'null' }
    return '{"collected":true,"before":{"mode":{"name":"m"},"dummy":{"name":"d","health":100,"armor":50,"alive":true,"unlimitedHealth":false,"inPlayerArray":true,"inListedPlayerStates":false},' +
        '"kills":{"getter":0,"property":0},"killWrite":{"tried":true,"first":0,"afterWrite":1,"getterAfterWrite":0,"afterRestore":0,"sticks":true,"getterFollows":false,"restored":true},' +
        '"report":{"systems":2,"granted":14,"maps":[{"where":"player-state system, the granted class object","holder":"c","size":3,"entries":[]},{"where":"player-state system, a live instance","holder":"h","size":0,"entries":[]}]},"adapter":' + $adapterBefore + ',"events":null},' +
        '"during":{"calls":{"game-mode ReceiveKilled":{"state":"wrapped","count":1,"by":{"game-mode":1},"depth":1,"first":5300},"game-mode ProcessKillScore":{"state":"wrapped","count":0,"by":{}},' +
        '"local-state BP_HandleKill":{"state":"wrapped","count":0,"by":{}},"dummy-state BP_HandleKill":{"state":"shares the wrapper of: local-state BP_HandleKill","count":0,"by":{}},' +
        '"own-avatar AddOutgoingDamage":{"state":"could not be replaced from script","count":0,"by":{}}},"listeners":{"local-state":"bound","dummy-state":"bound"},"events":[' + ($events -join ',') + '],"dropped":0},' +
        '"after":{"at":9000,"kills":{"getter":0,"property":0},"dummy":{"health":0,"alive":false,"pawnDead":true,"playerState":"p"},"roundState":3,' +
        '"report":{"systems":2,"granted":14,"maps":[{"where":"player-state system, a live instance","holder":"h","size":' + $(if ($Entry) { 1 } else { 0 }) + ',"entries":' + $entries + '}]},"adapter":' + $adapterAfter + ',"events":null,' +
        '"removed":{"wrappers":3,"left":[],"listeners":2}},"errors":[]}'
}
function Start-Case([string]$Adapter = 'v3') {
    Reset-Run
    $script:installed.Clear(); $script:adapter = $Adapter; $script:gameValues = @{}; $script:cut = @(); $script:fetched.Clear(); $script:fileAnswers = @{}; $script:abilityPasses = 0
    $script:onScript = { param($text) Answer-Script $text }
    $script:onFile = { param($relative) Answer-File $relative }
    $script:recording = New-Recording $expected 6
}
function End-Case([string]$Label, [string[]]$WantActions, [string[]]$WantSaid, [string]$WantAdapter = 'v3', [string[]]$NotSaid = @()) {
    # The actions in order, the lines that must have been said, nothing thrown, nothing left installed.
    $problems = @()
    $got = $script:actions -join "`n"; $want = $WantActions -join "`n"
    if ($got -ne $want) {
        $problems += 'actions differ'
        for ($i = 0; $i -lt [Math]::Max($script:actions.Count, $WantActions.Count); $i++) { if ("$($script:actions[$i])" -ne "$($WantActions[$i])") { $problems += "  first difference at ${i}: got [$($script:actions[$i])] wanted [$($WantActions[$i])]"; break } }
    }
    foreach ($missing in (Test-Said $WantSaid)) { $problems += "not said: $missing" }
    foreach ($pattern in $NotSaid) { if (@($script:said | Where-Object { $_ -like $pattern }).Count) { $problems += "said, and should not have been: $pattern" } }
    foreach ($line in @($script:said | Where-Object { $_ -like 'THREW*' -or $_ -like '*summary failed*' })) { $problems += $line }
    if ($script:installed.Count) { $problems += "left installed: $($script:installed -join ', ')" }
    if ($script:adapter -ne $WantAdapter) { $problems += "adapter left as $($script:adapter), wanted $WantAdapter" }
    if ($problems.Count) { $script:bad++; "BAD  $Label"; foreach ($problem in $problems) { "       $problem" }; Show-Said 420 } else { "ok   $Label" }
}
$script:bad = $bad

# ---- aimtrace: command, then the probe; the trace copied per use; the two readers' lines printed
$traceFixture = Join-Path $PSScriptRoot 'fixtures/aim-trace-harness.tsv'
$aimRows = @(@(0, 0, -0.30), @(0.04, 0.01, -0.29), @(0.20, 0.10, -0.25), @(0.40, 0.30, -0.18), @(0.60, 0.25, -0.20), @(0.80, 0.70, -0.05), @(0.96, 0.99, -0.01), @(1, 1, 0))
$aimRecording = [ordered]@{ collected = $true; total = 8; next = 8; columns = @('viewAdsFrac', 'adsFrac', 'opticX'); rows = $aimRows; events = @(); stopReason = 'duration' } | ConvertTo-Json -Depth 6 -Compress
Start-Case
$script:aimTraces = 0
$script:recording = $aimRecording
$script:bridgeLines = @('Aim trace started frames=2000 calls=1', 'Server call from local x', 'Aim trace written rows=6 reason=full file=logs/aim-trace.tsv', 'Aim presentation: step-start copy installed components=2')
$script:onBridge = { param($command) if ($command -like 'aimtrace*') { $script:probeSeenAtCommand = @($script:actions | Where-Object { $_ -like 'probe:*' }).Count; Copy-Item -LiteralPath $traceFixture -Destination (Join-Path $logs 'aim-trace.tsv') -Force } }
Run-Stage 'aimtrace'
Run-Stage 'aimtrace'
$copies = @(Get-ChildItem -LiteralPath $logs -Filter 'aim-trace-dry-*.tsv' | Sort-Object Name | ForEach-Object { $_.Name }) -join ', '
End-Case 'aimtrace twice: the command immediately before each probe, both readers'' lines printed' @(
    'bridge:aimtrace 2000 calls', 'probe:aim-trace-1 {adsToggles:3,durationMs:4400,sampleMs:1} 4400',
    'bridge:aimtrace 2000 calls', 'probe:aim-trace-2 {adsToggles:3,durationMs:4400,sampleMs:1} 4400') @(
    '  bridge: Aim trace started frames=2000 calls=1', '  bridge: Aim trace written rows=6*', '  bridge: Aim presentation: step-start copy installed components=2',
    'aim trace 1: * bytes, saved as aim-trace-dry-1.tsv', 'aim trace 2: * bytes, saved as aim-trace-dry-2.tsv',
    '  trace: rows=6  rows with a read fault=0  call counting=yes', '  trace: flags (count; first frame after a step / other frames): NO-ADVANCE 0 (0 / 0); BACKWARD 0 (0 / 0); W-KNOCK 0 (0 / 0); NO-ENTRY 0; COPY!=X 0',
    '  trace: neither reading reproduces w on step frames*', '  trace: x advanced on every frame of every transition*',
    '  recording: dry-aim-trace-1: 4 frames inside aim transitions (1 runs, 8 rows); adsFrac backward on 1 of 4; opticX backward on 1 of 4',
    '  recording: dry-aim-trace-2: 4 frames inside aim transitions*') 'v3' @('*Server call from local*')
if ($copies -eq 'aim-trace-dry-1.tsv, aim-trace-dry-2.tsv') { "ok   aimtrace: copies kept per use: $copies" } else { $script:bad++; "BAD  aimtrace copies: [$copies]" }
"      | $(@($script:said | Where-Object { $_ -like '  recording:*' })[0])"
# No trace file appears (a bridge without the command), and the game ends while waiting: said, not thrown.
Start-Case
$script:aimTraces = 0
$script:alive = 2
function Test-GameAlive { $script:alive--; return ($script:alive -ge 0) }
Run-Stage 'aimtrace'
End-Case 'aimtrace with no trace written: said, the recording still counted' @('bridge:aimtrace 2000 calls', 'probe:aim-trace-1 {adsToggles:3,durationMs:4400,sampleMs:1} 4400') @(
    'aim trace 1: logs/aim-trace.tsv was not written within 40 s of the recording', '  recording: dry-aim-trace-1: no viewAdsFrac column in 2 rows; nothing counted')
function Test-GameAlive { return $true }

# ---- -AimOriginalFirst: written before the launcher starts, gone after 'reenter' and after the finally block's first statement
$aimChoice = Join-Path $runtime 'aim-presentation.txt'
$Stages = @('aimtrace', 'leave', 'reenter', 'aimtrace')
$isTop = { param($n) $n.Parent -and $n.Parent.Parent -and $n.Parent.Parent.Parent -eq $ast }
$writeIf = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.IfStatementAst] -and $n.Clauses[0].Item1.Extent.Text -eq '$AimOriginalFirst' -and $n.Extent.Text -like '*WriteAllText($aimChoice*' }, $true)
$launchLine = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and $n.Left.Extent.Text -eq '$launcher' }, $true)
$refusal = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.ThrowStatementAst] -and $n.Extent.Text -like '*full-screen application*' }, $true)
$mainTry = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.TryStatementAst] -and $n.Finally -and $n.Body.Extent.Text -like '*foreach (`$stage in `$Stages)*' }, $true)
if (!$writeIf -or !$launchLine -or !$refusal -or !$mainTry) { $script:bad++; "BAD  -AimOriginalFirst: a piece was not found (write $([bool]$writeIf), launcher $([bool]$launchLine), refusal $([bool]$refusal), main try $([bool]$mainTry))" } else {
    if ($refusal.Extent.StartOffset -lt $writeIf.Extent.StartOffset -and $writeIf.Extent.EndOffset -lt $launchLine.Extent.StartOffset) { 'ok   -AimOriginalFirst: the file is written after the refusals to start and before the launcher is started' } else { $script:bad++; 'BAD  -AimOriginalFirst: the write is not between the refusals and the launcher start' }
    # Written.
    Reset-Run; $AimOriginalFirst = $true
    Remove-Item -LiteralPath $aimChoice -ErrorAction SilentlyContinue
    . ([scriptblock]::Create($writeIf.Extent.Text))
    $content = if (Test-Path -LiteralPath $aimChoice) { [IO.File]::ReadAllText($aimChoice) } else { '(no file)' }
    if ($content -eq 'original' -and !(Test-Said @("aim presentation: wrote runtime/aim-presentation.txt containing 'original'*")).Count) { "ok   -AimOriginalFirst: file written, contains '$content', and said so" } else { $script:bad++; "BAD  -AimOriginalFirst write: content [$content]"; Show-Said }
    # 'reenter' when the menu did not come back: the file still goes.
    function Get-LogCount([string]$Pattern) { return $script:menuReady }
    function Start-Practice([int]$ExpectedLoads) { $script:choiceAtPractice = Test-Path -LiteralPath $aimChoice; [void]$script:actions.Add('practice started'); return $true }
    function Wait-LogCount([string]$Pattern, [int]$Count, [int]$Seconds) { return $true }
    function Set-Silence([string]$When, [switch]$Quiet) { }
    Reset-Run; $script:menuReady = 1
    Run-Stage 'reenter'
    $gone = !(Test-Path -LiteralPath $aimChoice)
    if ($gone -and !(Test-Said @('aim presentation (before the second range entry): runtime/aim-presentation.txt removed', 'reenter skipped: the menu did not come back')).Count -and $script:actions.Count -eq 0) { 'ok   -AimOriginalFirst: gone after a reenter that was skipped (the menu did not come back)' } else { $script:bad++; "BAD  -AimOriginalFirst, skipped reenter: gone=$gone actions=[$($script:actions -join ' / ')]"; Show-Said }
    # 'reenter' as it should go: removed before Practice is started again.
    [IO.File]::WriteAllText($aimChoice, 'original')
    Reset-Run; $script:menuReady = 2; $script:choiceAtPractice = $null
    Run-Stage 'reenter'
    $gone = !(Test-Path -LiteralPath $aimChoice)
    if ($gone -and $script:choiceAtPractice -eq $false -and $script:actions[0] -eq 'practice started' -and !(Test-Said @('aim presentation (before the second range entry): runtime/aim-presentation.txt removed', 'reenter: second range entry completed its in-game setup')).Count -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count) { 'ok   -AimOriginalFirst: gone after reenter, and already gone when Practice was started again' } else { $script:bad++; "BAD  -AimOriginalFirst, reenter: gone=$gone, file there when Practice started=$($script:choiceAtPractice)"; Show-Said }
    # The finally block: its first statement is the removal, and it removes.
    $first = $mainTry.Finally.Statements[0].Extent.Text
    [IO.File]::WriteAllText($aimChoice, 'original')
    Reset-Run
    . ([scriptblock]::Create($first))
    $gone = !(Test-Path -LiteralPath $aimChoice)
    if ($first -like "*Remove-AimChoice 'runner end'*" -and $gone -and !(Test-Said @('aim presentation (runner end): runtime/aim-presentation.txt removed')).Count) { 'ok   -AimOriginalFirst: the finally block begins with the removal, and the file is gone after it' } else { $script:bad++; "BAD  -AimOriginalFirst, finally: first statement [$first] gone=$gone"; Show-Said }
    # Again with nothing there: said once, nothing thrown.
    Reset-Run
    . ([scriptblock]::Create($first))
    if (!(Test-Said @('aim presentation (runner end): runtime/aim-presentation.txt was already gone')).Count) { 'ok   -AimOriginalFirst: a second removal says the file was already gone' } else { $script:bad++; 'BAD  -AimOriginalFirst: second removal'; Show-Said }
    # Without the switch: a file left by an earlier run is taken away at the start, and nothing is said when there is none.
    $AimOriginalFirst = $false
    [IO.File]::WriteAllText($aimChoice, 'original')
    Reset-Run
    . ([scriptblock]::Create($writeIf.Extent.Text))
    $gone = !(Test-Path -LiteralPath $aimChoice)
    $saidOnce = $script:said.Count
    . ([scriptblock]::Create($writeIf.Extent.Text))
    . ([scriptblock]::Create($first))
    if ($gone -and $saidOnce -eq 1 -and $script:said.Count -eq 1 -and $script:said[0] -eq 'aim presentation (start, left by an earlier run): runtime/aim-presentation.txt removed') { 'ok   without the switch: a file left behind is removed at the start; no file, nothing said' } else { $script:bad++; "BAD  without the switch: gone=$gone"; Show-Said }
    # The watchdog (what runs if the runner itself dies): takes the file away as well.
    . ([scriptblock]::Create((Get-RunnerFunction 'Start-Watchdog')))
    $launcher = New-Object psobject -Property @{ Id = 4242; StartTime = [datetime]::Now }
    $watch = { param([bool]$Keep, [bool]$Original)
        $script:game = New-Object psobject -Property @{ Id = 4343; StartTime = [datetime]::Now }; $script:watchdog = $null; $script:spawned = $null
        $KeepOpen = $Keep; $AimOriginalFirst = $Original
        Start-Watchdog
        if ($null -eq $script:spawned) { return '' }
        $command = @($script:spawned)[-1]
        $parseErrors = $null; $parseTokens = $null
        $null = [System.Management.Automation.Language.Parser]::ParseInput($command, [ref]$parseTokens, [ref]$parseErrors)
        if ($parseErrors.Count) { return "DOES NOT PARSE: $command" }
        return $command
    }
    $removal = "Remove-Item -LiteralPath '$aimChoice' -Force"
    $both = & $watch $false $true; $keep = & $watch $true $true; $plain = & $watch $false $false; $none = & $watch $true $false
    if ($both.Contains($removal) -and $both -like '*Stop-Process -Id*' -and $both.IndexOf($removal) -lt $both.IndexOf('Stop-Process') -and $keep.Contains($removal) -and $keep -notlike '*Stop-Process*' -and
        $plain -like 'Wait-Process -Id * Stop-Process -Id*' -and $plain -notlike '*Remove-Item*' -and $none -eq '' -and "$both$keep$plain" -notlike '*DOES NOT PARSE*') { 'ok   watchdog: removes the file first with -AimOriginalFirst (also under -KeepOpen), unchanged without it' } else { $script:bad++; 'BAD  watchdog command'; "       both:  $both"; "       keep:  $keep"; "       plain: $plain"; "       none:  [$none]" }
    $script:game = $null; $script:watchdog = $null
}
$AimOriginalFirst = $false

# ---- abilities: census on, the probe as the build is, the candidate installed, the probe again, the report, the candidate out
Start-Case
Run-Stage 'abilities'
$asIs = Join-Path $logs 'feel-dry-abilities-as-is.json'; $with = Join-Path $logs 'feel-dry-abilities-with-candidate.json'
End-Case 'abilities: both passes, saved, summed up per slot, the candidate removed' @(
    'bridge:servercalls', 'file:mod/probe/ability-check.js', 'save:abilities-as-is', 'file:mod/candidate/general-explosion-actors.js',
    'file:mod/probe/ability-check.js', 'save:abilities-with-candidate', 'script:explosion candidate report', 'save:explosion-candidate', 'script:explosion candidate disposed') @(
    'abilities-as-is: ended (finished) after 21200 ms; 397 cm from the dummy, view 2 degrees off it; events 1 (GameplayEvent.Ability.Thrown); errors 0; inputs left held: none',
    '  slot 0 PrimaryEquipment: item BP_Equipment_ToxinGrenade; count 2 -> 1 (limit 2); projectile: yes (GAP_Guardian_Toxin, effect class BP_ToxinCloud_C, exploded: yes); effect actor: no; shield: no; active seen: yes; states: None > Equipping > Throwing > None; dummy health 100 -> 100; calls: commit 1, can-activate 0, activate cannot count: x',
    '  slot 1 SecondaryEquipment: item BP_Equipment_MedicShield; count 1 -> 0 (limit 1); projectile: no; effect actor: no; shield: yes (BP_MedicShield); active seen: yes; states: no state machine under the two names the; dummy health 100 -> 100; other new actors: BP_ShieldDecal',
    '  slot 2 TertiaryEquipment: item BP_Equipment_MedicHeal; count unreadable: boom ->  (limit 1); projectile: no; effect actor: no; shield: no; active seen: no; states: Idle > Targeting; dummy health  -> ; calls: commit 0',
    'abilities-with-candidate: ended (finished)*',
    '  slot 0 PrimaryEquipment: item BP_Equipment_ToxinGrenade; count 2 -> 1 (limit 2); projectile: yes (*); effect actor: yes (BP_ToxinCloud); *dummy health 100 -> 82*',
    'explosion-actor candidate: {"installed":true*', 'explosion-actor candidate after the pass: {"active":true*"spawned":1*', 'explosion-actor candidate removed: {"disposed":true}')
if ((Test-Path -LiteralPath $asIs) -and (Test-Path -LiteralPath $with) -and (Test-Json (Get-Content -LiteralPath $asIs -Raw)) -and (Get-Content -LiteralPath $with -Raw) -like '*BP_ToxinCloud_C_2147470002*' -and (Get-Content -LiteralPath $asIs -Raw) -notlike '*BP_ToxinCloud_C_2147470002*') { 'ok   abilities: the two saved results are whole and are the two passes' } else { $script:bad++; 'BAD  abilities: saved results' }
foreach ($line in @($script:said | Where-Object { $_ -like 'abilities-as-is:*' -or $_ -like '  slot *' } | Select-Object -First 4)) { '      | ' + $line }
# The result is too long for one reply: fetched member by member and slot by slot, and the same lines come out.
Start-Case
$script:cut = @('probeAbility')
Run-Stage 'abilities'
$parts = @($script:fetched | Where-Object { $_ -like '(global.probeAbility)*' }).Count
End-Case 'abilities with a result too long for one reply: put together from its parts' @(
    'bridge:servercalls', 'file:mod/probe/ability-check.js', 'save:abilities-as-is', 'file:mod/candidate/general-explosion-actors.js',
    'file:mod/probe/ability-check.js', 'save:abilities-with-candidate', 'script:explosion candidate report', 'save:explosion-candidate', 'script:explosion candidate disposed') @(
    'abilities-as-is: ended (finished) after 21200 ms; 397 cm from the dummy, view 2 degrees off it; events 1 (GameplayEvent.Ability.Thrown); errors 0; inputs left held: none',
    '  slot 0 PrimaryEquipment: item BP_Equipment_ToxinGrenade; count 2 -> 1 (limit 2); projectile: yes (GAP_Guardian_Toxin, effect class BP_ToxinCloud_C, exploded: yes); effect actor: no;*',
    '  slot 1 SecondaryEquipment: *shield: yes (BP_MedicShield)*', '  slot 2 TertiaryEquipment: *states: Idle > Targeting*',
    '  slot 0 PrimaryEquipment: *effect actor: yes (BP_ToxinCloud)*')
if ($parts -eq 24 -and (Get-Content -LiteralPath (Join-Path $logs 'feel-dry-abilities-as-is.json') -Raw) -like '*"inParts":true,"notFetched":`[`]}') { "ok   abilities in parts: $parts single fetches for the two passes, nothing missing" } else { $script:bad++; "BAD  abilities in parts: $parts fetches" }
# The probe refuses to start: nothing pressed, no candidate installed.
Start-Case
$script:fileAnswers['ability-check.js'] = '{"scheduled":false,"error":"Error: Original standalone range required"}'
Run-Stage 'abilities'
End-Case 'abilities when the probe is not scheduled: stops there, the candidate is never installed' @('bridge:servercalls', 'file:mod/probe/ability-check.js') @('abilities-as-is: the ability check was not scheduled; nothing was pressed')
# The second pass cannot be sent: the candidate still comes out.
Start-Case
$script:fileAnswers['ability-check.js'] = @('DEFAULT', 'THROW')
Run-Stage 'abilities'
End-Case 'abilities when the second pass cannot be sent: the candidate is still removed' @(
    'bridge:servercalls', 'file:mod/probe/ability-check.js', 'save:abilities-as-is', 'file:mod/candidate/general-explosion-actors.js', 'file:mod/probe/ability-check.js',
    'script:explosion candidate report', 'save:explosion-candidate', 'script:explosion candidate disposed') @('abilities-with-candidate: script error: stand-in: ability-check.js refused', 'explosion-actor candidate removed: {"disposed":true}')
# The candidate refuses: no second pass, and the removal is still asked for.
Start-Case
$script:fileAnswers['general-explosion-actors.js'] = 'THROW'
Run-Stage 'abilities'
End-Case 'abilities when the candidate refuses: no second pass' @('bridge:servercalls', 'file:mod/probe/ability-check.js', 'save:abilities-as-is', 'file:mod/candidate/general-explosion-actors.js', 'script:explosion candidate report', 'script:explosion candidate disposed') @(
    'abilities: the candidate is not installed; no second pass', 'explosion-actor candidate removed: {"disposed":false}')

# ---- serverfacts: armed, six shots, collected at once, both saved, the facts printed
$shots = "{aimDummy:true,watchSounds:true,fire:'tap',shots:6,gapMs:900,durationMs:6400} 6400"
Start-Case
$script:serverCollect = New-ServerCollect 0 0 $false 6
Run-Stage 'serverfacts'
End-Case 'serverfacts: armed, shots, collected, saved, printed' @('file:mod/probe/server-facts.js', 'save:server-arm', "probe:server-shots $shots", 'file:mod/probe/server-facts-collect.js', 'save:server-collect') @(
    'server-shots: rounds 12 -> 6; dummy health 100 -> 0 (lowest 0), armour 50 -> 0; damage notifications 6; interface sounds 8 *',
    'server-collect: calls counted: game-mode ReceiveKilled x1 (game-mode 1) | watched, count 0: game-mode ProcessKillScore, local-state BP_HandleKill, dummy-state BP_HandleKill | not watched: own-avatar AddOutgoingDamage `[could not be replaced from script`]',
    '  events heard: 0; listeners: local-state bound, dummy-state bound',
    '  kill count: getter 0 -> 0, property 0 -> 0; a script write to it: sticks True, getter follows False, restored True; dummy before: health 100, armour 50, unlimited health False, in the player array True, among the listed player states False; dummy after: alive False, health 0, dead flag True',
    '  taken out again: 3 wrappers, 2 listeners; left in place: none; probe errors: 0')
foreach ($line in @($script:said | Where-Object { $_ -like 'server-collect:*' -or $_ -like '  events heard*' -or $_ -like '  kill count*' -or $_ -like '  taken out*' })) { '      | ' + $line }
# The collection is too long for one reply.
Start-Case
$script:serverCollect = New-ServerCollect 6 1 $true 6
$script:cut = @('probeServer')
Run-Stage 'serverfacts'
End-Case 'serverfacts with a collection too long for one reply: fetched in parts' @('file:mod/probe/server-facts.js', 'save:server-arm', "probe:server-shots $shots", 'file:mod/probe/server-facts-collect.js', 'save:server-collect') @(
    'server facts (server-collect): the answer came back cut (400 chars); fetching it in parts',
    'server-collect: calls counted: game-mode ReceiveKilled x1 (game-mode 1) |*',
    '  events heard: 7: GameplayEvent.PlayerDamaged.Attacker on local-state x6; GameplayEvent.PlayerKilled.Killer on local-state x1; listeners: local-state bound, dummy-state bound',
    '  taken out again: 3 wrappers, 2 listeners; left in place: none; probe errors: 0')
# Arming refused: no shots, and the collect file is still sent.
Start-Case
$script:fileAnswers['server-facts.js'] = '{"armed":false,"error":"Error: Original standalone range required"}'
Run-Stage 'serverfacts'
End-Case 'serverfacts when arming is refused: no shots, the collect file still sent' @('file:mod/probe/server-facts.js', 'save:server-arm', 'file:mod/probe/server-facts-collect.js', 'save:server-collect') @(
    'server facts (server-arm): NOT ARMED, no shots fired: {"armed":false*', 'server facts (server-collect): {"collected":false,"error":"No server-facts probe was armed"}')

# ---- combatevents: adapter copy, candidate, armed, shots, collected, report, pass lines; then both out and the setup's adapter back
$combatWant = @('script:adapter state', 'file:mod/candidate/damage-feedback-v4.js', 'file:mod/candidate/local-combat-events.js', 'file:mod/probe/server-facts.js', 'save:combat-arm',
    "probe:combat-shots $shots", 'file:mod/probe/server-facts-collect.js', 'save:combat-collect', 'script:combat candidate report', 'save:combat-events',
    'script:combat candidate disposed', 'file:mod/restore-local-damage-feedback.js', 'script:adapter state')
$reportGood = '{"version":1,"active":true,"reached":"player-state system","seen":6,"noAmount":0,"noAvatars":0,"tagsFromFlags":0,"damageSent":6,"killSent":1,"tagsAsked":12,"tagsPlaced":12,"answers":[true,true,true,true,true,true,true],"recent":[],"errors":[],"attached":true}'
Start-Case
$script:serverCollect = New-ServerCollect 6 1 $true 6
$script:combatReport = $reportGood
Run-Stage 'combatevents'
End-Case 'combatevents: everything in order, three PASS lines, both candidates out, the v3 adapter back' $combatWant @(
    'damage feedback adapter before the candidates: {"installed":true,"version":3,*', 'damage feedback adapter, candidate copy: {"installed":true*', 'combat events candidate: {"installed":true,"reached":"player-state system","attached":true*',
    'combat events, damage event: PASS - combat report on a live instance: 1 map(s) with 0 entries before, 1 map(s) after; an entry with 6 damage records summing -150; candidate sent 6, adapter announced 6',
    'combat events, delivery to the player state: PASS - GameplayEvent.PlayerDamaged.Attacker heard 6 times for 6 announced hits; GameplayEvent.PlayerKilled.Killer heard 1 times (candidate sent 1)',
    'combat events, kill shot: PASS - the entry''s kill-shot flag is True',
    'combat events, candidate: reached player-state system; seen 6, no amount 0, no avatars 0, tags from flags 0; attached True; errors 0',
    'combat events candidate removed: {"disposed":true}', 'damage feedback adapter of the range setup sent again: {"installed":true,"hooked":true,"match":"name"}', 'damage feedback adapter now: {"installed":true,"version":3,*') 'v3' @('*FAIL*', '*sent and nothing received*')
foreach ($line in @($script:said | Where-Object { $_ -like 'combat events*' })) { '      | ' + $line }
# The events are sent and nothing receives them.
Start-Case
$script:serverCollect = New-ServerCollect 0 0 $false 6
$script:combatReport = $reportGood.Replace('"tagsPlaced":12', '"tagsPlaced":0').Replace('[true,true,true,true,true,true,true]', '[false,false]')
Run-Stage 'combatevents'
End-Case 'combatevents when nothing receives the events: three FAIL lines and the hint, clean-up as before' $combatWant @(
    'combat events, damage event: FAIL - *no entry with damage dealt; candidate sent 6, adapter announced 6', 'combat events, delivery to the player state: FAIL - GameplayEvent.PlayerDamaged.Attacker heard 0 times for 6 announced hits; GameplayEvent.PlayerKilled.Killer heard 0 times (candidate sent 1)',
    'combat events, kill shot: FAIL - no entry to read it from', 'combat events: sent and nothing received - tags asked 12, placed 0; the delivery call answered: False, False') 'v3' @('*PASS*')
# One hit announced and not sent on: the counts differ.
Start-Case
$script:serverCollect = New-ServerCollect 5 1 $true 6
$script:combatReport = $reportGood.Replace('"damageSent":6', '"damageSent":5')
Run-Stage 'combatevents'
End-Case 'combatevents when one announced hit is not sent on: damage and delivery FAIL, kill shot PASS' $combatWant @(
    'combat events, damage event: FAIL - *candidate sent 5, adapter announced 6', 'combat events, delivery to the player state: FAIL - *heard 5 times for 6 announced hits*', 'combat events, kill shot: PASS - *')
# The candidate does not attach: no shots, and the session is still put back.
Start-Case
$script:fileAnswers['local-combat-events.js'] = 'THROW'
Run-Stage 'combatevents'
End-Case 'combatevents when the candidate refuses: no shots, the adapter copy replaced by the setup''s again' @('script:adapter state', 'file:mod/candidate/damage-feedback-v4.js', 'file:mod/candidate/local-combat-events.js',
    'script:combat candidate disposed', 'file:mod/restore-local-damage-feedback.js', 'script:adapter state') @('combat events candidate: script error: stand-in: local-combat-events.js refused', 'combatevents: the candidate is not installed and attached; no shots fired', 'combat events candidate removed: {"disposed":false}')
# The adapter copy does not install: the candidate is not sent.
Start-Case
$script:fileAnswers['damage-feedback-v4.js'] = '{"installed":false,"hooked":false,"reason":"x"}'
Run-Stage 'combatevents'
End-Case 'combatevents when the adapter copy does not install: the candidate is not sent' @('script:adapter state', 'file:mod/candidate/damage-feedback-v4.js', 'script:combat candidate disposed', 'file:mod/restore-local-damage-feedback.js', 'script:adapter state') @(
    'combat events candidate: not sent (the adapter copy is not installed)')
# No adapter was installed before the stage: none is left behind.
Start-Case 'none'
$script:serverCollect = New-ServerCollect 6 1 $true 6
$script:combatReport = $reportGood
Run-Stage 'combatevents'
End-Case 'combatevents in a session without an adapter: the copy is removed, nothing is installed in its place' (@($combatWant | Select-Object -First 11) + @('script:adapter disposed')) @(
    'damage feedback adapter before the candidates: {"installed":false}', 'damage feedback adapter copy removed (none was installed before): {"disposed":true}', 'combat events, damage event: PASS - *') 'none'

# ---- kits: every sponsor selected through mod/probe/kit-select.js, walked by mod/probe/kit-abilities.js, the start put back
# The stand-in game: the nine sponsors of logs/sponsor-catalog-v43a.txt, the session started with Sponsor_Soldier.
$kitAssets = @('Sponsor_Guardian', 'Sponsor_Soldier', 'Sponsor_AreaControl', 'Sponsor_AugmentedReality', 'Sponsor_Recon', 'Sponsor_Momentum', 'Sponsor_Lookout', 'Sponsor_Kit8', 'Sponsor_Remnant')
$kitDisplays = @('Bloom Technologies', 'Pinnacle International', 'Morrgen United', 'Ghostlink Collective', 'Umbra Reconnaissance', 'Vector Dynamics', 'Ryker Industries', 'Muu Robotics', 'Monark Tactical')
function New-KitReport {
    # Written from mod/probe/kit-select.js: what report() returns for the sponsor last asked for.
    $req = $script:kitRequested
    $complete = ($null -ne $req) -and ($script:kitNeverComplete -notcontains $req)
    $missing = @()
    if ($null -eq $req) { $missing = @('nothing requested') } elseif (!$complete) { $missing = @('the stand-in has not initialized it') }
    $asset = $null; if ($null -ne $req) { $asset = $kitAssets[$req] }
    $short = 'None'; if ($asset) { $short = $asset -replace '^Sponsor_', '' }
    $bodies = @(0, 1 | ForEach-Object { [ordered]@{ avatar = "[BP_SpectreAvatarState_C_$_]"; items = @(0, 1, 2 | ForEach-Object { [ordered]@{ slot = @('primary', 'secondary', 'tertiary')[$_]; item = "[BP_${short}_Item$($_)_C_7 - <<X>>]"; 'item-class' = "BP_${short}_Item$($_)_C"; count = 2 } }) } })
    $sponsors = @(for ($i = 0; $i -lt $kitAssets.Count; $i++) { [ordered]@{ index = $i; asset = $kitAssets[$i]; display = $kitDisplays[$i] } })
    $call = 'made'; if ($null -eq $req) { $call = $null }
    $report = [ordered]@{ requested = $asset; 'requested-index' = $req; 'since-ms' = 300; call = $call; 'player-sponsor' = $asset; 'is-player-sponsor' = $complete; pending = $null; 'pending-cleared' = $true;
        initialized = $(if ($complete) { $asset } else { $null }); 'initialized-is-it' = $complete; 'stand-in' = 'installed'; 'stand-in-errors' = @(); granted = @(); bodies = $bodies; 'classes-match' = $complete; complete = $complete; missing = $missing; errors = @();
        first = [ordered]@{ at = 1; sponsors = $sponsors; random = @($kitAssets | Select-Object -First 7); start = $kitAssets[$script:kitStart]; 'start-index' = $script:kitStart; 'game-mode' = '[BP_RangeMode_C_1]'; 'uses-sponsors' = $true }; calls = 1 }
    return ($report | ConvertTo-Json -Depth 10 -Compress)
}
function New-KitResult([int]$Index, [bool]$Done, [string]$Held = '') {
    # Written from mod/probe/kit-abilities.js: global.probeKit after "finished". Slot 0 throws a projectile that explodes
    # (by its event) and leaves an effect actor; slot 1 puts a tag on the dummy that goes again; slot 2 shows nothing.
    $short = $kitAssets[$Index] -replace '^Sponsor_', ''
    $slot = { param($i, $action, $extra) '{"index":' + $i + ',"action":"' + $action + '","heal":false,"steps":[],' +
        '"before":{"at":' + (200 + 7000 * $i) + ',"item":"[BP_' + $short + '_Item' + $i + '_C_7 - <<X>>]","count":2,"active":false,"state":{"running":false,"name":"None","machine-at":0},"dummy-health":100,"dummy-armor":50,"limit":2,"heal-effects":null},' +
        '"selected":{"at":' + (1300 + 7000 * $i) + ',"count":2,"active":true,"state":{"running":true,"name":"Equipping","machine-at":0}},' +
        '"samples":[{"at":' + (1700 + 7000 * $i) + ',"count":1,"active":true,"state":{"running":true,"name":"Throwing","machine-at":0},"dummy-health":100}],' +
        '"end":{"at":' + (6900 + 7000 * $i) + ',"count":1,"active":false,"state":{"running":false,"name":"None","machine-at":0},"dummy-health":100,"dummy-armor":50,"limit":2},' +
        '"what":{"item-class":"BP_' + $short + '_Item' + $i + '_C","ability-class":"GA_' + $short + $i + '_C","item-chain":["Object"],"ability-chain":["GA_' + $short + $i + '_C","JS_GrenadeAbility","JS_SpectreAbility","USpectreAbility"]},' +
        '"charges":{"before":2,"after-key":2,"after-taps":1,"end":1,"stack-cost":1},"count-changes":[[1500,1]],"tags-at-start":{"self":["Cheat.UnlimitedHealth"],"dummy":["Cheat.UnlimitedHealth"]},' +
        '"tag-changes-dropped":0,"new-classes-dropped":0,"new-actors":2,"others":[],"calls":{"commit":1,"can-activate":0,"activate":0},"left-at":' + (1450 + 7000 * $i) + ',' + $extra + '}' }
    $slots = @(
        (& $slot 0 'PrimaryEquipment' ('"setup":{"consumes":false,"projectile-class":"GAP_' + $short + '_Toxin_C","projectile-defaults":{"effect":"BP_ToxinCloud_C","without-rotation":false,"mesh-rotation":false,"fuse":1.5},"placed":null,"placement-target":null},' +
            '"projectiles":[{"at":1700,"name":"[GAP_' + $short + '_Toxin_C_2147470001 - <<AAbilityProjectile>>]","role":3,"effect":"BP_ToxinCloud_C","without-rotation":false,"mesh-rotation":false,"owner":"o","fuse":1.5,"life":0,"factory-class":false,"chain":["GAP_X_C","JS_GrenadeProjectile","JS_BaseProjectile"],"exploded":true,"exploded-at":2100,"event-at":2100,"exploded-by":"event","where":{"x":350,"y":0,"z":0},"destroyed-at":2100,"drift-max":3,"drift-at":1800,"drift-reads":4},' +
            '{"at":1800,"name":"[GAP_' + $short + '_Shard_C_2147470003 - <<AAbilityProjectile>>]","role":3,"effect":"BP_ShardField_C","exploded":true,"exploded-at":2300,"exploded-by":"flag","drift-error":"TypeError: x"}],' +
            '"overlaps":[{"at":2150,"name":"[BP_ToxinCloud_C_2147470002 - <<ASpectreOverlapActor>>]"}],"shields":[],"tag-changes":[{"at":1300,"side":"self","added":["Ability.Status.Throw"],"removed":[]},{"at":2200,"side":"self","added":[],"removed":["Ability.Status.Throw"]}],"new-classes":{"GAP_' + $short + '_Toxin_C":1,"BP_ToxinCloud_C":1}')),
        (& $slot 1 'SecondaryEquipment' ('"setup":{"consumes":true,"projectile-class":null,"placed":"BP_' + $short + '_Wall_C","placement-target":"BP_' + $short + '_Target_C"},"projectiles":[],"overlaps":[],"shields":[],"tag-changes":[{"at":8700,"side":"dummy","added":["Status.Debuff.Flashed"],"removed":[]},{"at":9000,"side":"dummy","added":[],"removed":["Status.Debuff.Flashed"]}],"new-classes":{}')),
        (& $slot 2 'TertiaryEquipment' ('"projectiles":[{"at":15700,"name":"[GAP_' + $short + '_Mine_C_2147470009 - <<AAbilityProjectile>>]","role":3,"effect":"none","exploded":null,"flag-last-read":false}],"overlaps":[],"shields":[],"tag-changes":[],"new-classes":{"BP_' + $short + '_Deployed_C":1}')))
    $why = ''; if ($Done) { $why = 'finished' }; if ($Held) { $why = 'an input could not be released' }
    $heldJson = '[]'; if ($Held) { $heldJson = '["' + $Held + '"]' }
    return '{"done":' + "$Done".ToLower() + ',"why":"' + $why + '","slots":[' + ($slots -join ',') + '],"events":[],"errors":[],"held":' + $heldJson + ',"timers":40,' +
        '"roles":{"pawn":2,"avatar":2,"player-state":2,"controller":2,"avatar-states":2},' +
        '"stand":{"dummy":"[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]","distance":352,"yaw-off":1,"body":"[BP_Spectre_Pawn_FT_C_1]"},"ms":21200,' +
        '"listeners":{"added":4,"removed":2,"left-on-destroyed":2,"left-on-pending-kill":0,"not-removed":[]},"body-now":null}'
}
function Answer-KitScript([string]$Text) {
    if ($Text -match 'global\.kitSelectConfig=(\{[^\r\n]*?\});') {
        $config = $Matches[1]
        [void]$script:actions.Add("kitselect:$config")
        if ($script:kitListFails -and $config -eq '{list:true}') { return '{"requested":null,"complete":false,"error":"Error: Original standalone range required"}' }
        if ($config -match '^\{index:(\d+)\}$') { $script:kitRequested = [int]$Matches[1] } elseif ($config -eq '{restore:true}') { $script:kitRequested = $script:kitStart }
        return (New-KitReport)
    }
    if ($Text -like '*global.kitSelect.report()*') { return '{"v":' + (New-KitReport) + '}' }
    if ($Text -like '*t.stop(*') { [void]$script:actions.Add('script:kit probe stopped'); return '{"stopped":true,"held":[]}' }
    if ($Text -like '*const t=global.probeKit*') {
        if ($script:kitNotDone -contains $script:kitRequested) { return '{"done":false,"why":"","slots":3,"errors":0}' }
        return '{"done":true,"why":"finished","slots":3,"errors":0}'
    }
    return (Answer-Script $Text)
}
function Answer-KitFile([string]$Relative) {
    if ((Split-Path $Relative -Leaf) -ne 'kit-abilities.js') { return (Answer-File $Relative) }
    if ($script:kitNoStart -contains $script:kitRequested) { return '{"scheduled":false,"error":"Error: The possessed body is not one of the player''s two bodies"}' }
    $heldNow = ''; if ($script:kitHeld -contains $script:kitRequested) { $heldNow = 'AbilityConfirm' }
    $script:gameValues['probeKit'] = (New-KitResult $script:kitRequested ($script:kitNotDone -notcontains $script:kitRequested) $heldNow) | ConvertFrom-Json
    return '{"scheduled":true,"slots":3,"timers":40,"expected-ms":21200,"stand":{"dummy":"d","distance":352,"yaw-off":1,"body":"b"}}'
}
function Start-KitCase([int[]]$NeverComplete = @(), [int[]]$NoStart = @(), [int[]]$NotDone = @(), [bool]$ListFails = $false, [int[]]$Held = @()) {
    Start-Case
    $script:kitRequested = $null; $script:kitStart = 1
    $script:kitNeverComplete = $NeverComplete; $script:kitNoStart = $NoStart; $script:kitNotDone = $NotDone; $script:kitListFails = $ListFails; $script:kitHeld = $Held
    $script:onScript = { param($text) Answer-KitScript $text }
    $script:onFile = { param($relative) Answer-KitFile $relative }
    $script:bridgeLines = @('Server call census bound controller and 2 bodies ok=1', 'Server call from local BP_SpectreShootingRangeController_C_1: Server_DryRunExample flags=220cc0 absorbed by the engine (left as is)')
}
function Get-KitWant([int[]]$Indices, [string]$Pass = 'asis', [int[]]$Selected = @(), [int[]]$Started = @(), [int[]]$Stopped = @(), [switch]$Candidate) {
    # The actions in order: census on, the list, per sponsor its selection (and, when it completes, the probe; a probe
    # not done in time is stopped; with -Candidate the candidate's report read and saved), the start put back.
    $want = @('bridge:servercalls', 'kitselect:{list:true}', "save:kit-$Pass-sponsors")
    foreach ($i in $Indices) {
        $want += "kitselect:{index:$i}"; $want += "save:kit-$Pass-$($kitAssets[$i])-select"
        if ($Selected -contains $i) {
            $want += 'file:mod/probe/kit-abilities.js'
            if ($Stopped -contains $i) { $want += 'script:kit probe stopped' }
            if ($Started -contains $i) { $want += "save:kit-$Pass-$($kitAssets[$i])" }
            if ($Candidate) { $want += 'script:explosion candidate report'; $want += "save:kit-$Pass-$($kitAssets[$i])-candidate" }
        }
    }
    return ($want + @('kitselect:{restore:true}', "save:kit-$Pass-restore"))
}
$script:bad = $bad
$Kits = ''; $KitPass = 'asis'
# The default order: Soldier, Guardian, AreaControl, then the others in the game state's order.
$all = @(1, 0, 2, 3, 4, 5, 6, 7, 8)
Start-KitCase
Run-Stage 'kits'
$files = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-kit-asis-Sponsor_*.json' | Where-Object { $_.Name -notlike '*-select.json' } | ForEach-Object { $_.Name })
End-Case 'kits: all nine selected, walked, saved and summed up; the starting sponsor put back' (Get-KitWant $all 'asis' $all $all) @(
    'kits (asis): 9 sponsors in the game state list: Sponsor_Guardian (Bloom Technologies), Sponsor_Soldier (Pinnacle International), *, Sponsor_Remnant (Monark Tactical); the game mode''s random selection: Sponsor_Guardian, *; the session started with Sponsor_Soldier',
    'kit Guardian (asis): selecting Sponsor_Guardian (index 0)',
    '  selection: requested Sponsor_Guardian (call: made); the player state names it: yes; loading cleared: yes; the stand-in initialized it: yes; body 0: BP_Guardian_Item0_C 2, BP_Guardian_Item1_C 2, BP_Guardian_Item2_C 2; body 1: *; classes match the sponsor''s granted list: yes; stand-in errors: none',
    '  kit-asis-Sponsor_Guardian: ended (finished) after 21200 ms; 352 cm from the dummy, view 1 degrees off it; events 0; errors 0; inputs left held: none; projectile listeners added 4, removed 2, left on destroyed ones 2, on pending-kill ones 0',
    '    roles: body 2, its avatar state 2, player state 2, controller 2; avatar states 2',
    '    slot 0 PrimaryEquipment: item BP_Guardian_Item0_C (ability GA_Guardian0_C, script classes GA_Guardian0_C > JS_GrenadeAbility > JS_SpectreAbility); set-up: takes a charge no, throws GAP_Guardian_Toxin_C (effect BP_ToxinCloud_C, fuse 1.5, without rotation no, mesh rotation no); charges 2 -> 2 -> 1 -> 1 (cost 1, limit 2); projectiles: GAP_Guardian_Toxin exploded yes (event), event yes +650 ms after left, effect BP_ToxinCloud_C appeared: yes, destroyed, drift 3 cm; GAP_Guardian_Shard exploded yes (flag), event no, effect BP_ShardField_C appeared: no; effect actor: yes (BP_ToxinCloud); shield: no; new actor classes: GAP_Guardian_Toxin_C x1, BP_ToxinCloud_C x1; tags on self: came Ability.Status.Throw; went Ability.Status.Throw; tags on the dummy: no change; activation seen: yes; states: None > Equipping > Throwing > None; dummy health 100 -> 100; calls: commit 1, can-activate 0, activate 0; effect: yes (effect actor)',
    '    slot 1 SecondaryEquipment: item BP_Guardian_Item1_C (ability GA_Guardian1_C, script classes *); set-up: takes a charge yes, places BP_Guardian_Wall_C, target BP_Guardian_Target_C; charges *projectiles: none; effect actor: no; shield: no; new actor classes: none; tags on self: no change; tags on the dummy: came Status.Debuff.Flashed; went Status.Debuff.Flashed;*effect: yes (tag on the dummy)',
    '    slot 2 TertiaryEquipment: *projectiles: GAP_Guardian_Mine exploded no, event no, effect none; *new actor classes: BP_Guardian_Deployed_C x1;*effect: none seen',
    '  server calls first absorbed during this kit: Server_DryRunExample',
    'kit Remnant (asis): selecting Sponsor_Remnant (index 8)',
    'kits (asis): starting sponsor Sponsor_Soldier put back: yes',
    'kits (asis): order: Soldier, Guardian, AreaControl, AugmentedReality, Recon, Momentum, Lookout, Kit8, Remnant',
    'kits (asis): walked 9 of 9: Soldier 2/3, Guardian 2/3, AreaControl 2/3, AugmentedReality 2/3, Recon 2/3, Momentum 2/3, Lookout 2/3, Kit8 2/3, Remnant 2/3; slots with an effect: 18 of 27 (counted: *') 'v3' @('*NOT COMPLETE*', '*not walked*', '*REFUSED*')
if ($files.Count -eq 9 -and $script:kitRequested -eq 1) { "ok   kits: nine recordings saved, and the last selection asked for is the starting sponsor" } else { $script:bad++; "BAD  kits: $($files.Count) recordings, last selection $($script:kitRequested)" }
foreach ($line in @($script:said | Where-Object { $_ -like 'kits (asis)*' -or $_ -like '    slot *' } | Select-Object -First 6)) { '      | ' + $(if ($line.Length -gt 300) { $line.Substring(0, 300) + ' ...' } else { $line }) }
# One sponsor's selection never completes: what was missing is said, nothing is pressed for it, the walk goes on.
Start-KitCase -NeverComplete @(2)
Run-Stage 'kits'
End-Case 'kits with one selection that does not complete: said, skipped, the walk goes on, the start put back' (Get-KitWant $all 'asis' @(1, 0, 3, 4, 5, 6, 7, 8) @(1, 0, 3, 4, 5, 6, 7, 8)) @(
    'kit AreaControl (asis): selection NOT COMPLETE after 15 s - missing: the stand-in has not initialized it; nothing pressed for this kit, the walk goes on',
    '  selection: requested Sponsor_AreaControl (call: made); the player state names it: no; *the stand-in initialized it: no;*',
    'kit AugmentedReality (asis): selecting Sponsor_AugmentedReality (index 3)', 'kits (asis): starting sponsor Sponsor_Soldier put back: yes',
    'kits (asis): walked 8 of 9: Soldier 2/3, Guardian 2/3, AugmentedReality 2/3, *; slots with an effect: 16 of 24; not walked: AreaControl (selection timed out) (counted:*')
# A probe that does not start: said, the walk goes on.
Start-KitCase -NoStart @(5)
Run-Stage 'kits'
End-Case 'kits with a probe that does not start: nothing pressed for that kit, the walk goes on' (Get-KitWant $all 'asis' $all @(0, 1, 2, 3, 4, 6, 7, 8)) @(
    '  kit-asis-Sponsor_Momentum: {"scheduled":false,"error":*', '  kit-asis-Sponsor_Momentum: the kit ability check was not scheduled; nothing was pressed',
    'kit Lookout (asis): selecting Sponsor_Lookout (index 6)', 'kits (asis): starting sponsor Sponsor_Soldier put back: yes',
    'kits (asis): walked 8 of 9: *; not walked: Momentum (probe did not start) (counted:*')
# A probe that does not finish: the walk stops there, and the starting sponsor is still put back.
Start-KitCase -NotDone @(3)
Run-Stage 'kits'
End-Case 'kits with a probe that does not finish: stopped through its handle, the walk stops, the start is still put back' (Get-KitWant @(1, 0, 2, 3) 'asis' @(1, 0, 2, 3) @(1, 0, 2, 3) @(3)) @(
    '  kit-asis-Sponsor_AugmentedReality: NOT DONE after 45 s ({"done":false*) - its timers may still press inputs', '  kit-asis-Sponsor_AugmentedReality: stop asked for: {"stopped":true,"held":`[`]}', '  kit-asis-Sponsor_AugmentedReality: NOT FINISHED after 21200 ms*',
    'kits (asis): the walk stops after AugmentedReality because its probe did not finish', 'kits (asis): starting sponsor Sponsor_Soldier put back: yes',
    'kits (asis): walked 4 of 9: Soldier 2/3, Guardian 2/3, AreaControl 2/3, AugmentedReality 2/3; slots with an effect: 8 of 12; not walked: the rest (a probe did not finish) (counted:*') 'v3' @('kit Recon (asis): selecting*')
# -Kits and -KitPass: only the sponsors named by fragment (any case), in the order of the fragments; the label in names and lines.
Start-KitCase
$Kits = 'recon, GUARD ,nomatch'; $KitPass = 'v2!'
Run-Stage 'kits'
End-Case 'kits with -Kits and -KitPass: two sponsors in the order given, the unmatched fragment said, the label used' (Get-KitWant @(4, 0) 'v2' @(4, 0) @(4, 0)) @(
    'kits (v2): no sponsor matches ''nomatch''', 'kit Guardian (v2): selecting Sponsor_Guardian (index 0)', 'kit Recon (v2): selecting Sponsor_Recon (index 4)', 'kits (v2): order: Recon, Guardian',
    'kits (v2): walked 2 of 2: Recon 2/3, Guardian 2/3; slots with an effect: 4 of 6 (counted:*')
if ((Test-Path -LiteralPath (Join-Path $logs 'feel-dry-kit-v2-Sponsor_Recon.json')) -and !(Test-Path -LiteralPath (Join-Path $logs 'feel-dry-kit-v2-Sponsor_Soldier.json'))) { 'ok   kits: the files carry the pass label' } else { $script:bad++; 'BAD  kits: file names with the pass label' }
$Kits = ''; $KitPass = 'asis'
# A kit's result too long for one reply: put together member by member and slot by slot, the same lines come out.
Start-KitCase
$script:cut = @('probeKit')
$Kits = 'guard'
Run-Stage 'kits'
$parts = @($script:fetched | Where-Object { $_ -like '(global.probeKit)*' }).Count
End-Case 'kits with a result too long for one reply: fetched in parts' (Get-KitWant @(0) 'asis' @(0) @(0)) @(
    '  kit-asis-Sponsor_Guardian: ended (finished) after 21200 ms; *projectile listeners added 4, removed 2*', '    slot 1 SecondaryEquipment: *effect: yes (tag on the dummy)',
    'kits (asis): walked 1 of 1: Guardian 2/3; slots with an effect: 2 of 3 (counted:*')
if ($parts -eq 15 -and (Get-Content -LiteralPath (Join-Path $logs 'feel-dry-kit-asis-Sponsor_Guardian.json') -Raw) -like '*"inParts":true,"notFetched":`[`]}') { "ok   kits in parts: $parts single fetches, nothing missing" } else { $script:bad++; "BAD  kits in parts: $parts fetches" }
$Kits = ''
# A fragment that matches several: those in the game state's order, each sponsor once, after the ones named before.
Start-KitCase
$Kits = 'Remnant,re'
Run-Stage 'kits'
End-Case 'kits with -Kits ''Remnant,re'': Remnant first, then every other match once, in the game state''s order' (Get-KitWant @(8, 2, 3, 4) 'asis' @(8, 2, 3, 4) @(8, 2, 3, 4)) @(
    'kits (asis): order: Remnant, AreaControl, AugmentedReality, Recon', 'kits (asis): walked 4 of 4: Remnant 2/3, AreaControl 2/3, AugmentedReality 2/3, Recon 2/3;*') 'v3' @('*no sponsor matches*')
$Kits = ''
# A probe that could not release an input: nothing more is walked on top of it, the start is still put back.
Start-KitCase -Held @(0)
Run-Stage 'kits'
End-Case 'kits with an input left held: the walk stops after that kit, the start is still put back' (Get-KitWant @(1, 0) 'asis' @(1, 0) @(1, 0)) @(
    '  kit-asis-Sponsor_Guardian: ended (an input could not be released) after 21200 ms; *inputs left held: AbilityConfirm;*',
    'kits (asis): the walk stops after Guardian because its probe could not release an input (AbilityConfirm)', 'kits (asis): starting sponsor Sponsor_Soldier put back: yes',
    'kits (asis): walked 2 of 9: Soldier 2/3, Guardian 2/3; *not walked: the rest (an input could not be released)*') 'v3' @('kit AreaControl (asis): selecting*')
# ---- kitsfix: the second candidate installed, the same walk labelled 'fix', its report after each kit, the candidate out
$fixWant = @('file:mod/candidate/explosion-actors-2.js') + (Get-KitWant $all 'fix' $all $all -Candidate) + @('script:explosion candidate disposed')
Start-KitCase
Run-Stage 'kitsfix'
$fixFiles = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-kit-fix-Sponsor_*-candidate.json' | ForEach-Object { $_.Name })
End-Case 'kitsfix: installs, walks every kit as ''fix'', prints and saves the report after each, removes the candidate' $fixWant @(
    'explosion-actor candidate 2: {"installed":true*', 'kits (fix): order: Soldier, Guardian, AreaControl, *', 'kit Soldier (fix): selecting Sponsor_Soldier (index 1)',
    '  kit-fix-Sponsor_Soldier: ended (finished)*', '  explosion-actor candidate after Soldier: {"active":true,*', '  explosion-actor candidate after Remnant: {"active":true,*',
    'kits (fix): starting sponsor Sponsor_Soldier put back: yes', 'kits (fix): walked 9 of 9: Soldier 2/3, *', 'explosion-actor candidate removed: {"disposed":true}')
if ($fixFiles.Count -eq 9 -and (Test-Path -LiteralPath (Join-Path $logs 'feel-dry-kit-fix-Sponsor_Guardian.json')) -and (Test-Json (Get-Content -LiteralPath (Join-Path $logs 'feel-dry-kit-fix-Sponsor_Guardian-candidate.json') -Raw))) { "ok   kitsfix: nine candidate reports saved as feel-dry-kit-fix-<Sponsor>-candidate.json" } else { $script:bad++; "BAD  kitsfix files: $($fixFiles -join ', ')" }
$long = @($script:said | Where-Object { $_ -like '  explosion-actor candidate after *' } | Where-Object { $_.Length -gt 560 })
if (!$long.Count) { 'ok   kitsfix: each report line is cut at 500 characters' } else { $script:bad++; "BAD  kitsfix: a report line of $($long[0].Length) characters" }
# The report is long: cut at 500 characters in the line, whole in the file.
Start-KitCase
$Kits = 'soldier'
$script:fileAnswers['explosion-actors-2.js'] = '{"installed":true,"candidate":2}'
$longReport = '{"v":{"recent":"' + ('z' * 900) + '"}}'
$script:onScript = { param($text) if ($text -like '*localExplosionActors.report()*') { [void]$script:actions.Add('script:explosion candidate report'); return $longReport }; if ($text -like '*global.localExplosionActors*' -and $text -like '*s.dispose()*') { [void]$script:actions.Add('script:explosion candidate disposed'); return '{"disposed":true}' }; Answer-KitScript $text }
Run-Stage 'kitsfix'
$line = @($script:said | Where-Object { $_ -like '  explosion-actor candidate after Soldier: *' })
$file = Join-Path $logs 'feel-dry-kit-fix-Sponsor_Soldier-candidate.json'
if ($line.Count -eq 1 -and $line[0].Length -eq ('  explosion-actor candidate after Soldier: '.Length + 500) -and (Get-Content -LiteralPath $file -Raw).Length -gt 900) { 'ok   kitsfix: a long report is cut to 500 characters in the line and kept whole in the file' } else { $script:bad++; "BAD  kitsfix long report: [$($line -join ' / ')]" }
$Kits = ''
# The candidate does not install (here: the file is refused, as when it is not there yet): no walk, removal still asked for.
foreach ($answer in 'THROW', '{"installed":false,"error":"Error: Original standalone range required"}') {
    Start-KitCase
    $script:fileAnswers['explosion-actors-2.js'] = $answer
    Run-Stage 'kitsfix'
    End-Case "kitsfix when the candidate does not install ($(if ($answer -eq 'THROW') { 'file refused' } else { 'it says installed:false' })): no walk, nothing selected, the removal still sent" @('file:mod/candidate/explosion-actors-2.js', 'script:explosion candidate disposed') @(
        'kitsfix: the candidate is not installed; no walk', 'explosion-actor candidate removed: {"disposed":false}') 'v3' @('kits (fix)*', '*selecting*')
}
# A kit's probe throws on the runner side in the middle of the walk: the candidate still comes out, the start is still put back.
Start-KitCase
$Kits = 'soldier'
function Get-KitSlotEffect($Slot) { throw 'stand-in: summary refused' }
Run-Stage 'kitsfix'
. ([scriptblock]::Create((Get-RunnerFunction 'Get-KitSlotEffect')))
$problems = @()
if (!@($script:said | Where-Object { $_ -like 'kitsfix: *summary refused*' }).Count) { $problems += 'the failure was not said' }
if (!@($script:said | Where-Object { $_ -eq 'kits (fix): starting sponsor Sponsor_Soldier put back: yes' }).Count) { $problems += 'the start was not put back' }
if ($script:actions[-1] -ne 'script:explosion candidate disposed' -or $script:installed.Count) { $problems += "last action [$($script:actions[-1])], installed [$($script:installed -join ', ')]" }
if (!$problems.Count) { 'ok   kitsfix when the walk throws: said, the start put back, the candidate removed last' } else { $script:bad++; "BAD  kitsfix when the walk throws: $($problems -join '; ')"; Show-Said 200 }
$Kits = ''
# ---- the slot effect: a heal effect already on the body before the slot key is not this slot's effect
$healCases = @(
    @{ name = 'none before, one after'; slot = '{"before":{"heal-effects":0},"selected":{"heal-effects":1},"end":{"heal-effects":0}}'; want = 'heal effect' },
    @{ name = 'one before, one after (left from earlier)'; slot = '{"before":{"heal-effects":1},"selected":{"heal-effects":1},"end":{"heal-effects":1}}'; want = '' },
    @{ name = 'one before, two after'; slot = '{"before":{"heal-effects":1},"selected":{"heal-effects":2},"end":{"heal-effects":0}}'; want = 'heal effect' },
    @{ name = 'unreadable before, one after'; slot = '{"before":{"heal-effects":"unreadable: x"},"selected":null,"end":{"heal-effects":1}}'; want = 'heal effect' },
    @{ name = 'no heal'; slot = '{"before":{"heal-effects":null},"selected":{"heal-effects":null},"end":{"heal-effects":null}}'; want = '' })
foreach ($case in $healCases) {
    $got = Get-KitSlotEffect ($case.slot | ConvertFrom-Json)
    if ($got -eq $case.want) { "ok   slot effect, heal $($case.name): [$got]" } else { $script:bad++; "BAD  slot effect, heal $($case.name): got [$got] wanted [$($case.want)]" }
}
# The sponsor list cannot be read: nothing is selected, so nothing is put back either.
Start-KitCase -ListFails $true
Run-Stage 'kits'
End-Case 'kits when the sponsor list cannot be read: nothing selected, nothing put back' @('bridge:servercalls', 'kitselect:{list:true}', 'save:kit-asis-sponsors') @(
    'kits (asis): the sponsor list could not be read; nothing was selected: {"requested":null,"complete":false,"error":"Error: Original standalone range required"}') 'v3' @('*put back*')

# ---- presentation: the census installed, the bridge's cue census on, the phases marked, walked, fetched in parts and
# saved, the kits walked with a phase each, the report read and the census removed whatever happened.
# The stand-in census, written from mod/probe/presentation-census.js: mark, page, report and dispose answer as it does.
$script:censusRecords = @{}       # per phase: how many records the stand-in census holds (default 2)
$script:censusPageFails = @()     # "<kind> <phase> <from>" parts that do not arrive
$script:censusMarkFails = @()     # labels the stand-in census does not take
$script:censusInstall = ''        # the install reply ('' = the default, 'THROW' = the file is refused)
$script:censusPhases = New-Object System.Collections.ArrayList
function New-CensusPage([string]$Kind, [string]$Phase, [int]$From, [int]$Max) {
    $count = 2; if ($script:censusRecords.ContainsKey($Phase)) { $count = $script:censusRecords[$Phase] }
    $summary = [ordered]@{ label = $Phase; at = 10; calls = $count + 6; records = $count; dropped = 0; distinct = 2; 'tally-dropped' = 0 }
    if ($Kind -eq 'records') {
        $items = @(for ($i = $From; $i -lt [Math]::Min($From + $Max, $count); $i++) { [ordered]@{ at = 100 + $i; phase = $Phase; entry = 'audio-ui-sound'; event = "S_Test_$i"; owner = 'none'; count = 1; returned = 'object AkComponent' } })
        $total = $count
    } else {
        $all = @([ordered]@{ entry = 'audio-ui-sound'; event = 'S_HitMarker_Armor'; owner = 'none'; count = 3; first = 100; returned = @('object AkComponent') },
            [ordered]@{ entry = 'vision-play-sound'; event = 'Footstep_Run'; owner = 'VisionManagerViewableComponent on BP_Spectre_Pawn_FT_C'; count = 5; first = 120; returned = @('value 0') })
        $items = @($all | Select-Object -Skip $From -First $Max)
        $total = $all.Count
    }
    return ([ordered]@{ kind = $Kind; total = $total; from = $From; next = $From + $items.Count; items = $items; phase = $summary } | ConvertTo-Json -Depth 8 -Compress)
}
function Answer-CensusScript([string]$Text) {
    $installed = $script:installed -contains 'presentation census'
    if ($Text -like '*presentationCensus.page(*' -and $Text -match "page\('(\w+)','([a-z0-9-]+)',(\d+),(\d+)\)") {
        $kind = $Matches[1]; $phase = $Matches[2]; $from = [int]$Matches[3]; $max = [int]$Matches[4]
        [void]$script:actions.Add("script:census page $kind $phase $from")
        if (!$installed) { return '{"v":null}' }
        if ($script:censusPageFails -contains "$kind $phase $from") { return '' }
        if ($script:censusPhases -notcontains $phase) { return '{"v":{"error":"no such phase"}}' }
        return '{"v":' + (New-CensusPage $kind $phase $from $max) + '}'
    }
    if ($Text -like '*presentationCensus.report()*') {
        [void]$script:actions.Add('script:census report')
        if (!$installed) { return '{"v":null}' }
        return '{"v":{"active":true,"version":1,"at":90000,"limit":600,"kept":180,"dropped":0,"open":"after-kit-areacontrol","phases":[],"entries":{},"never-called":["audio-post-global-sound","pawn-hit-reaction"],"not-reachable":[],"errors":[]}}'
    }
    if ($Text -like '*s.mark(*' -and $Text -match "s\.mark\('([a-z0-9-]+)'\)") {
        $label = $Matches[1]
        [void]$script:actions.Add("script:census mark $label")
        if (!$installed -or $script:censusMarkFails -contains $label) { return '{"marked":false,"error":"no active census"}' }
        [void]$script:censusPhases.Add($label)
        return '{"marked":true,"phase":"' + $label + '","at":1}'
    }
    if ($Text -like '*global.presentationCensus*' -and $Text -like '*s.dispose()*') {
        [void]$script:actions.Add('script:census disposed')
        if (!$installed) { return '{"disposed":false,"error":"no census"}' }
        $script:installed.Remove('presentation census')
        return '{"disposed":true,"restored":52,"left":[]}'
    }
    if ($Text -like '*BP_Spectre_Bot_ShootingRange_Dummy_C_*' -and $Text -like '*getHealth()*') { [void]$script:actions.Add('script:dummy health'); return '{"v":100}' }
    return (Answer-KitScript $Text)
}
function Answer-CensusFile([string]$Relative) {
    if ((Split-Path $Relative -Leaf) -ne 'presentation-census.js') { return (Answer-KitFile $Relative) }
    if ($script:censusInstall -eq 'THROW') { throw 'stand-in: presentation-census.js refused' }
    if ($script:censusInstall) { return $script:censusInstall }
    [void]$script:installed.Add('presentation census')
    return '{"installed":true,"version":1,"watched":52,"entries":{"audio-play-sound":"wrapped","audio-update-looping-sound":"wrapped, tallied only","ak-stop-actor":"not replaceable","spectre-audio-state":"not reachable: ReferenceError: x"},"not-reachable":[{"label":"state-animation-operations","note":"script classes with no script body (bundle 72453-72530)"}],"phase":"start"}'
}
function Start-CensusCase {
    Start-KitCase
    $script:censusRecords = @{ pistol = 130 }; $script:censusPageFails = @(); $script:censusMarkFails = @(); $script:censusInstall = ''; $script:censusPhases.Clear()
    $script:onScript = { param($text) Answer-CensusScript $text }
    $script:onFile = { param($relative) Answer-CensusFile $relative }
    $script:bridgeLines = @('Cue census started: next 48 effect cue requests and 96 handled cues are logged', 'Cue census handled tag=GameplayCue.Weapon.Impact on=BP_Spectre_Bot_ShootingRange_Dummy_C_1 event=0',
        'Server call census bound controller and 2 bodies ok=1', 'Server call from local BP_SpectreShootingRangeController_C_1: Server_DryRunExample flags=220cc0 absorbed by the engine (left as is)')
}
function Get-CensusPhaseWant([string]$Phase, [string]$Next, [int]$Records = 2) {
    # A phase closed: the next one marked, then the parts of this one, then the save.
    $want = @()
    if ($Next) { $want += "script:census mark $Next" }
    for ($from = 0; $from -lt [Math]::Max($Records, 1); $from += 100) { $want += "script:census page records $Phase $from" }
    return ($want + @("script:census page tally $Phase 0", "save:census-$Phase"))
}
function Get-CensusWant([switch]$NoPistol, [switch]$NoKits) {
    $want = @('file:mod/probe/presentation-census.js', 'save:census-install', 'bridge:cuecensus', 'script:census mark stand') + (Get-CensusPhaseWant 'stand' 'pause-after-stand')
    $want += 'script:census mark pistol'
    if (!$NoPistol) {
        $want += "probe:census-pistol {aimDummy:true,watchSounds:true,fire:'tap',shots:6,gapMs:900,durationMs:7200} 7200"
        $want += (Get-CensusPhaseWant 'pistol' 'respawn' 130) + @('script:dummy health') + (Get-CensusPhaseWant 'respawn' 'pause-after-respawn')
    }
    $want += @('script:census mark reload', "probe:census-reload {script:[{at:700,action:'Reload',event:0},{at:800,action:'Reload',event:1}],durationMs:5000} 5000") + (Get-CensusPhaseWant 'reload' 'pause-after-reload')
    if (!$NoKits) {
        $want += @('bridge:servercalls', 'kitselect:{list:true}', 'save:kit-census-sponsors')
        $previous = ''
        foreach ($kit in @(@(1, 'Soldier'), @(0, 'Guardian'), @(2, 'AreaControl'))) {
            $label = "kit-$($kit[1].ToLower())"
            if ($previous) { $want += Get-CensusPhaseWant $previous "after-$previous" }
            $want += @("script:census mark $label", "kitselect:{index:$($kit[0])}", "save:kit-census-$($kitAssets[$kit[0]])-select", 'file:mod/probe/kit-abilities.js', "save:kit-census-$($kitAssets[$kit[0]])")
            $previous = $label
        }
        $want += (Get-CensusPhaseWant $previous "after-$previous") + @('kitselect:{restore:true}', 'save:kit-census-restore') + (Get-CensusPhaseWant "after-$previous" '')
    }
    return ($want + @('script:census report', 'save:census-report', 'script:census disposed'))
}
$script:bad = $bad
Start-CensusCase
Run-Stage 'presentation'
$pistolFile = Join-Path $logs 'feel-dry-census-pistol.json'
$pistolSaved = $null; if (Test-Path -LiteralPath $pistolFile) { $pistolSaved = Get-Content -LiteralPath $pistolFile -Raw | ConvertFrom-Json }
$censusFiles = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-census-*.json' | ForEach-Object { $_.Name } | Sort-Object)
End-Case 'presentation: installed, cue census on, every phase marked, fetched in parts and saved, the kits walked one phase each, the census removed' (Get-CensusWant) @(
    'census: installed; 52 entry points watched; not watched: ak-stop-actor (not replaceable); spectre-audio-state (not reachable: ReferenceError: x)',
    'census: not reachable from a script sent into the range: state-animation-operations (script classes with no script body (bundle 72453-72530))',
    '  bridge: Cue census started: next 48 effect cue requests and 96 handled cues are logged',
    'census stand: 8 calls asked to play; 2 records kept; 2 distinct',
    '    3 x interface sound: S_HitMarker_Armor, from none; came back: object AkComponent',
    '    5 x vision manager sound by name: Footstep_Run, from VisionManagerViewableComponent on BP_Spectre_Pawn_FT_C; came back: value 0',
    'census pistol: 136 calls asked to play; 130 records kept; 2 distinct', 'census-pistol: rounds 12 -> 6; dummy health 100 -> 0 (lowest 0), armour 50 -> 0; damage notifications 6; interface sounds 8 *',
    'census respawn: a dummy stands with health 100 (after 0 s of waiting)', 'census reload: 8 calls asked to play*', 'census kit-soldier: 8 calls*', 'census kit-guardian: 8 calls*', 'census kit-areacontrol: 8 calls*',
    'census after-kit-areacontrol: 8 calls*', 'kits (census): starting sponsor Sponsor_Soldier put back: yes', 'kits (census): walked 3 of 3: Soldier 2/3, Guardian 2/3, AreaControl 2/3;*',
    '  bridge: Cue census handled tag=GameplayCue.Weapon.Impact on=BP_Spectre_Bot_ShootingRange_Dummy_C_1 event=0',
    'census: 180 records kept in all, 0 not kept (the limit is 600); census errors: 0',
    'census: watched and never asked for during the whole census: audio-post-global-sound, pawn-hit-reaction',
    'census removed: {"disposed":true,"restored":52,"left":`[`]}') 'v3' @('*NOT MARKED*', '*NOT FETCHED*', '*NOT INSTALLED*', '*failed*')
$wantFiles = @('feel-dry-census-after-kit-areacontrol.json', 'feel-dry-census-install.json', 'feel-dry-census-kit-areacontrol.json', 'feel-dry-census-kit-guardian.json', 'feel-dry-census-kit-soldier.json',
    'feel-dry-census-pistol.json', 'feel-dry-census-reload.json', 'feel-dry-census-report.json', 'feel-dry-census-respawn.json', 'feel-dry-census-stand.json')
# (Get-List is assigned before it is counted: wrapped in @() it would be one list inside another.)
$pistolRecords = Get-List $pistolSaved 'records'; $pistolTally = Get-List $pistolSaved 'tally'; $pistolMissing = Get-List $pistolSaved 'notFetched'
if (($censusFiles -join '|') -eq ($wantFiles -join '|') -and $pistolRecords.Count -eq 130 -and $pistolRecords[129].event -eq 'S_Test_129' -and $pistolTally.Count -eq 2 -and $pistolMissing.Count -eq 0 -and (Get-Field (Get-Field $pistolSaved 'summary') 'calls') -eq 136) {
    'ok   presentation: one whole file per phase; the pistol phase put together from two parts (130 records), its tally and summary kept'
} else { $script:bad++; "BAD  presentation files: [$($censusFiles -join ', ')], pistol records $($pistolRecords.Count)" }
foreach ($line in @($script:said | Where-Object { $_ -like 'census *' -or $_ -like '    * x *' } | Select-Object -First 6)) { '      | ' + $line }
# A part that does not arrive: said, what arrived is still saved, the walk goes on.
Start-CensusCase
$script:censusPageFails = @('records pistol 100')
Run-Stage 'presentation'
$pistolSaved = Get-Content -LiteralPath (Join-Path $logs 'feel-dry-census-pistol.json') -Raw | ConvertFrom-Json
# The part is asked for (so it is among the actions); its answer does not come.
End-Case 'presentation when a part does not arrive: named in the file and the line, the rest saved, the walk goes on' (Get-CensusWant) @(
    'census pistol: 136 calls asked to play; 130 records kept; 2 distinct; NOT FETCHED: records from 100', 'kits (census): walked 3 of 3:*', 'census removed: {"disposed":true*')
$pistolRecords = Get-List $pistolSaved 'records'; $pistolMissing = Get-List $pistolSaved 'notFetched'
if ($pistolRecords.Count -eq 100 -and $pistolMissing.Count -eq 1 -and "$($pistolMissing[0])" -eq 'records from 100') { 'ok   presentation: the part that did not arrive is named in the saved file, the 100 records that came are kept' } else { $script:bad++; "BAD  presentation: the missing part in the saved file ($($pistolRecords.Count) records, missing [$($pistolMissing -join ', ')])" }
# The pistol phase is not taken: no shots, the reload and the kits still walked, the census removed.
Start-CensusCase
$script:censusMarkFails = @('pistol')
Run-Stage 'presentation'
End-Case 'presentation when the pistol phase is not marked: no shots fired, the rest walked' (Get-CensusWant -NoPistol) @(
    'census: phase pistol NOT MARKED: {"marked":false,"error":"no active census"}', 'census: the pistol phase was not marked; its shots are not fired', 'kits (census): walked 3 of 3:*', 'census removed: {"disposed":true*') 'v3' @('*census-pistol:*')
# The first mark is not taken: nothing walked, the report and the removal still sent.
Start-CensusCase
$script:censusMarkFails = @('stand')
Run-Stage 'presentation'
End-Case 'presentation when the first mark is not taken: nothing walked, the census still removed' @('file:mod/probe/presentation-census.js', 'save:census-install', 'bridge:cuecensus', 'script:census mark stand', 'script:census report', 'save:census-report', 'script:census disposed') @(
    'presentation: the census did not take its first mark; nothing was walked', 'census removed: {"disposed":true*') 'v3' @('*kits (census)*')
# The census does not install, or its file is refused: nothing walked, nothing pressed; the removal is still sent.
foreach ($answer in '{"installed":false,"error":"Error: standalone required","taken-out":0,"left":[]}', 'THROW') {
    Start-CensusCase
    $script:censusInstall = $answer
    Run-Stage 'presentation'
    $first = @('file:mod/probe/presentation-census.js'); if ($answer -ne 'THROW') { $first += 'save:census-install' }
    End-Case "presentation when the census $(if ($answer -eq 'THROW') { 'file is refused' } else { 'says installed:false' }): nothing walked, the removal still sent" ($first + @('script:census report', 'script:census disposed')) @(
        'census: NOT INSTALLED - nothing was walked: *', 'census: no report arrived', 'census removed: {"disposed":false,"error":"no census"}') 'v3' @('*kits (census)*', '*bridge: Cue census*')
}
# The kit walk throws on the runner side: the starting sponsor is put back and the census still removed.
Start-CensusCase
function Get-KitSlotEffect($Slot) { throw 'stand-in: summary refused' }
Run-Stage 'presentation'
. ([scriptblock]::Create((Get-RunnerFunction 'Get-KitSlotEffect')))
$problems = @()
if (!@($script:said | Where-Object { $_ -like 'presentation: *summary refused*' }).Count) { $problems += 'the failure was not said' }
if (!@($script:said | Where-Object { $_ -eq 'kits (census): starting sponsor Sponsor_Soldier put back: yes' }).Count) { $problems += 'the start was not put back' }
if ($script:actions[-1] -ne 'script:census disposed' -or $script:installed.Count) { $problems += "last action [$($script:actions[-1])], installed [$($script:installed -join ', ')]" }
if (!$problems.Count) { 'ok   presentation when the kit walk throws: said, the start put back, the census removed last' } else { $script:bad++; "BAD  presentation when the kit walk throws: $($problems -join '; ')"; Show-Said 200 }
# The kit hook is optional: without it the walk is as before (the 'kits' cases above), and the phase labels are cleaned.
$labels = @((ConvertTo-CensusLabel 'Kit-AreaControl'), (ConvertTo-CensusLabel 'a b/c'), (ConvertTo-CensusLabel ''), (ConvertTo-CensusLabel ('x' * 50)))
if (($labels -join '|') -eq ('kit-areacontrol|abc|phase|' + ('x' * 40))) { "ok   census labels: $($labels[0]), $($labels[1]), $($labels[2]), 40 characters at most" } else { $script:bad++; "BAD  census labels: $($labels -join ' | ')" }
# ---- overlapcensus (v63): the command, the bridge's one line read back, saved with fixed field names in a fixed order
$censusFields = @('census', 'instances', 'on-bridge-table', 'on-image-table', 'on-other-table', 'image-table-template', 'image-table-range-world',
    'image-table-elsewhere', 'unreadable', 'range-configured', 'armed', 'classes-on-bridge-wrapper', 'classes-on-game-wrapper',
    'constructions-seen', 'constructions-moved', 'constructions-template', 'constructions-off-thread', 'constructions-unarmed', 'sort-declines')
function New-CensusLine([int]$RangeWorld) {
    return "Overlap census: instances=20 on-bridge-table=12 on-image-table=7 on-other-table=1 image-table-template=5 image-table-range-world=$RangeWorld image-table-elsewhere=1 unreadable=0 range-configured=1 armed=1 classes-on-bridge-wrapper=3 classes-on-game-wrapper=0 constructions-seen=15 constructions-moved=11 constructions-template=3 constructions-off-thread=1 constructions-unarmed=0 sort-declines=18"
}
function Test-CensusCase([string]$Label, [string[]]$Lines, [int]$Uses, [string[]]$WantActions, [string[]]$WantSaid, [hashtable]$WantFiles) {
    Reset-Run
    $script:overlapCensuses = 0
    $script:bridgeLines = $Lines
    for ($i = 0; $i -lt $Uses; $i++) { Run-Stage 'overlapcensus' }
    $problems = @()
    if (($script:actions -join '|') -ne ($WantActions -join '|')) { $problems += "actions: $($script:actions -join ' / ')" }
    foreach ($missing in (Test-Said $WantSaid)) { $problems += "not said: $missing" }
    foreach ($line in @($script:said | Where-Object { $_ -like 'THREW*' })) { $problems += $line }
    foreach ($name in $WantFiles.Keys) {
        $file = Join-Path $logs "feel-dry-$name.json"
        if (!(Test-Path -LiteralPath $file)) { $problems += "no file feel-dry-$name.json"; continue }
        $text = [IO.File]::ReadAllText($file)
        if ($text -ne $WantFiles[$name]) { $problems += "feel-dry-$name.json is $text" }
        $parsed = $null; try { $parsed = $text | ConvertFrom-Json } catch { $problems += "feel-dry-$name.json is not JSON" }
        if ($parsed -and (@($parsed.PSObject.Properties | ForEach-Object { $_.Name }) -join ',') -ne ($censusFields -join ',')) { $problems += "feel-dry-$name.json field names differ" }
    }
    $extra = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-overlap-census-*.json' | Where-Object { !$WantFiles.ContainsKey($_.BaseName.Substring(9)) })
    if ($extra.Count) { $problems += "unexpected files: $(($extra | ForEach-Object { $_.Name }) -join ', ')" }
    if ($problems.Count) { $script:bad++; "BAD  overlapcensus, $Label"; foreach ($p in $problems) { "       $p" }; Show-Said 300 } else { "ok   overlapcensus, $Label" }
}
$json0 = '{"census":1,"instances":20,"on-bridge-table":12,"on-image-table":7,"on-other-table":1,"image-table-template":5,"image-table-range-world":0,"image-table-elsewhere":1,"unreadable":0,"range-configured":1,"armed":1,"classes-on-bridge-wrapper":3,"classes-on-game-wrapper":0,"constructions-seen":15,"constructions-moved":11,"constructions-template":3,"constructions-off-thread":1,"constructions-unarmed":0,"sort-declines":18}'
Test-CensusCase 'the line read back: saved, the judged number holds' @('Command=abc:overlapcensus', (New-CensusLine 0)) 1 @('bridge:overlapcensus', 'save:overlap-census-1') @(
    'overlap census 1: 20 instances; on this bridge''s table 12; on an image table 7 (templates and default objects 5, in the range world 0, elsewhere 1); on another table 1; constructions moved 11 of 15 seen (1 off the game thread); sort declines 18',
    'overlap census 1: instances in the range world still on an image table: 0 (must be 0: holds)') @{ 'overlap-census-1' = $json0 }
Test-CensusCase 'a component in the range world still on an image table: called out, and the bridge''s named instances said' @((New-CensusLine 3),
    'Overlap instance in the range world still on an image table 1 of 3: object=1d0 name=FlashOverlapComponent class=SpectreOverlapComponent outer=1e0 outer-name=JS_Flash_C_0') 1 @('bridge:overlapcensus', 'save:overlap-census-1') @(
    'overlap census 1: instances in the range world still on an image table: 3 - MUST BE 0',
    'overlap census 1: bridge: Overlap instance in the range world still on an image table 1 of 3: object=1d0 name=FlashOverlapComponent class=SpectreOverlapComponent outer=1e0 outer-name=JS_Flash_C_0') @{ 'overlap-census-1' = $json0.Replace('"image-table-range-world":0', '"image-table-range-world":3') }
Test-CensusCase 'review 2: no range configured: 0 is not called a pass' @((New-CensusLine 0).Replace('range-configured=1', 'range-configured=0')) 1 @('bridge:overlapcensus', 'save:overlap-census-1') @(
    'overlap census 1: instances in the range world still on an image table: 0, NOT JUDGED: no range was configured at this census') @{ 'overlap-census-1' = $json0.Replace('"range-configured":1', '"range-configured":0') }
Test-CensusCase 'review 2: unreadable objects: 0 is not called a pass' @((New-CensusLine 0).Replace('unreadable=0', 'unreadable=2')) 1 @('bridge:overlapcensus', 'save:overlap-census-1') @(
    'overlap census 1: instances in the range world still on an image table: 0, NOT JUDGED: 2 objects could not be read') @{ 'overlap-census-1' = $json0.Replace('"unreadable":0', '"unreadable":2') }
Test-CensusCase 'used twice in a run: two files, numbered' @((New-CensusLine 0)) 2 @('bridge:overlapcensus', 'save:overlap-census-1', 'bridge:overlapcensus', 'save:overlap-census-2') @(
    'overlap census 2: instances in the range world still on an image table: 0 (must be 0: holds)') @{ 'overlap-census-1' = $json0; 'overlap-census-2' = $json0.Replace('"census":1', '"census":2') }
Test-CensusCase 'a bridge without the command: said, nothing saved' @('Command=abc:overlapcensus') 1 @('bridge:overlapcensus') @(
    'overlap census 1: the bridge logged no census line (a bridge before v63, or the log was not readable)') @{}
Test-CensusCase 'the census not taken: the bridge''s reason said, nothing saved' @('Overlap census not taken: the class objects at game+8e53a08 and game+8e4e8c8 could not be read') 1 @('bridge:overlapcensus') @(
    'overlap census 1: Overlap census not taken: the class objects at game+8e53a08 and game+8e4e8c8 could not be read') @{}
Test-CensusCase 'a line without some fields: saved with null, the missing ones named' @('Overlap census: instances=4 on-bridge-table=4') 1 @('bridge:overlapcensus', 'save:overlap-census-1') @(
    'overlap census 1: not in the line: on-image-table, on-other-table, image-table-template, image-table-range-world, image-table-elsewhere, unreadable, range-configured, armed, classes-on-bridge-wrapper, classes-on-game-wrapper, constructions-seen, constructions-moved, constructions-template, constructions-off-thread, constructions-unarmed, sort-declines',
    'overlap census 1: instances in the range world still on an image table: NOT IN THE LINE') @{ 'overlap-census-1' = '{"census":1,"instances":4,"on-bridge-table":4,"on-image-table":null,"on-other-table":null,"image-table-template":null,"image-table-range-world":null,"image-table-elsewhere":null,"unreadable":null,"range-configured":null,"armed":null,"classes-on-bridge-wrapper":null,"classes-on-game-wrapper":null,"constructions-seen":null,"constructions-moved":null,"constructions-template":null,"constructions-off-thread":null,"constructions-unarmed":null,"sort-declines":null}' }
# ---- deathon, deathoff, deathstatus (v64): the command, the bridge's status line read back, saved with fixed field names
$deathFields = @('status', 'on', 'installed', 'pending', 'rings', 'remembered', 'passed-off', 'passed-inside', 'passed-not-qualified', 'passed-repeat',
    'passed-full', 'passed-other-thread', 'other-entries', 'calls', 'routine-calls', 'routine-rang', 'bridge-event-calls', 'plain-event-calls',
    'dropped', 'installs', 'refusals', 'removals', 'setup-attempts', 'setup-outcome', 'setup-opt-out', 'word', 'reason')
function New-DeathLine([int]$On, [int]$Rings, [string]$Reason) {
    return "Death presentation status: on=$On installed=$On pending=0 rings=$Rings remembered=1 passed-off=0 passed-inside=1 passed-not-qualified=0 passed-repeat=0 passed-full=0 passed-other-thread=0 other-entries=41 calls=1 routine-calls=1 routine-rang=1 bridge-event-calls=0 plain-event-calls=0 dropped=0 installs=1 refusals=0 removals=0; reason: $Reason"
}
function Test-DeathCase([string]$Label, [string[]]$Stages, [string[]]$Lines, [string[]]$WantActions, [string[]]$WantSaid, [hashtable]$WantFiles, [string[]]$NotSaid = @()) {
    Reset-Run
    $script:deathStatuses = 0; $script:deathMark = $null
    $script:bridgeLines = $Lines
    foreach ($stage in $Stages) { Run-Stage $stage }
    $problems = @()
    if (($script:actions -join '|') -ne ($WantActions -join '|')) { $problems += "actions: $($script:actions -join ' / ')" }
    foreach ($missing in (Test-Said $WantSaid)) { $problems += "not said: $missing" }
    foreach ($line in @($script:said | Where-Object { $_ -like 'THREW*' -or $_ -match '^death(on|off|status): ' })) { $problems += $line }
    foreach ($pattern in $NotSaid) { if (@($script:said | Where-Object { $_ -like $pattern }).Count) { $problems += "said, and should not be: $pattern" } }
    foreach ($name in $WantFiles.Keys) {
        $file = Join-Path $logs "feel-dry-$name.json"
        if (!(Test-Path -LiteralPath $file)) { $problems += "no file feel-dry-$name.json"; continue }
        $text = [IO.File]::ReadAllText($file)
        if ($text -ne $WantFiles[$name]) { $problems += "feel-dry-$name.json is $text" }
        $parsed = $null; try { $parsed = $text | ConvertFrom-Json } catch { $problems += "feel-dry-$name.json is not JSON" }
        if ($parsed -and (@($parsed.PSObject.Properties | ForEach-Object { $_.Name }) -join ',') -ne ($deathFields -join ',')) { $problems += "feel-dry-$name.json field names differ" }
    }
    $extra = @(Get-ChildItem -LiteralPath $logs -Filter 'feel-dry-death-status-*.json' | Where-Object { !$WantFiles.ContainsKey($_.BaseName.Substring(9)) })
    if ($extra.Count) { $problems += "unexpected files: $(($extra | ForEach-Object { $_.Name }) -join ', ')" }
    if ($problems.Count) { $script:bad++; "BAD  death stages, $Label"; foreach ($p in $problems) { "       $p" }; Show-Said 300 } else { "ok   death stages, $Label" }
}
$deathJson = '{"status":1,"on":1,"installed":1,"pending":0,"rings":2,"remembered":1,"passed-off":0,"passed-inside":1,"passed-not-qualified":0,"passed-repeat":0,"passed-full":0,"passed-other-thread":0,"other-entries":41,"calls":1,"routine-calls":1,"routine-rang":1,"bridge-event-calls":0,"plain-event-calls":0,"dropped":0,"installs":1,"refusals":0,"removals":0,"setup-attempts":null,"setup-outcome":null,"setup-opt-out":null,"word":"on","reason":"on"}'
Test-DeathCase 'deathon: the command sent, the line read back and saved, the bridge''s own lines said' @('deathon') @(
    'Command=abc:deathpresentation on', 'Death presentation proof: dummy=1d0 class=BP_Spectre_Bot_ShootingRange_Dummy_C (1e0) dummies in the range world=1',
    'Death presentation installed: event graph 2a0 +0x108 now this bridge''s doorbell 7ff0 (was game+3bb9ad0), entry 0x10c, dummy class BP_Spectre_Bot_ShootingRange_Dummy_C',
    (New-DeathLine 1 2 'on')) @('bridge:deathpresentation on', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation proof: dummy=1d0 class=BP_Spectre_Bot_ShootingRange_Dummy_C (1e0) dummies in the range world=1',
    'death presentation 1: bridge: Death presentation installed: event graph 2a0 +0x108 now this bridge''s doorbell 7ff0 (was game+3bb9ad0), entry 0x10c, dummy class BP_Spectre_Bot_ShootingRange_Dummy_C',
    'death presentation 1 (on): on 1, installed 1; rings 2 (remembered 1, passed inside the bridge''s call 1, not qualifying 0, while off 0, repeats 0); deferred calls 1: the death routine 1, it made the event call 1, the bridge made it 0, plain event calls 0, dropped 0; pending 0; reason: on') @{ 'death-status-1' = $deathJson } @('*NOT INSTALLED*', '*: bridge: Death presentation status:*')
Test-DeathCase 'deathon refused: said NOT INSTALLED with the reason, the differences said, the file saved' @('deathon') @(
    'Death presentation proof differs: the override''s flags are 0x8020800, not 0x8080800',
    'Death presentation not installed: 1 differences; nothing written, the piece stays off',
    (New-DeathLine 0 0 'refused: the override''s flags are 0x8020800, not 0x8080800')) @('bridge:deathpresentation on', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation proof differs: the override''s flags are 0x8020800, not 0x8080800',
    'death presentation 1: NOT INSTALLED - the range runs as v63 (refused: the override''s flags are 0x8020800, not 0x8080800)') @{
    'death-status-1' = $deathJson.Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"rings":2', '"rings":0').Replace('"reason":"on"', '"reason":"refused: the override''s flags are 0x8020800, not 0x8080800"') }
Test-DeathCase 'deathon, deathstatus, deathoff: three files, numbered, each with its word' @('deathon', 'deathstatus', 'deathoff') @((New-DeathLine 1 2 'on')) @(
    'bridge:deathpresentation on', 'save:death-status-1', 'bridge:deathpresentation status', 'save:death-status-2', 'bridge:deathpresentation off', 'save:death-status-3') @(
    'death presentation 3 (off): on 1, installed 1*') @{ 'death-status-1' = $deathJson; 'death-status-2' = $deathJson.Replace('"status":1', '"status":2').Replace('"word":"on"', '"word":"status"');
    'death-status-3' = $deathJson.Replace('"status":1', '"status":3').Replace('"word":"on"', '"word":"off"') }
Test-DeathCase 'a reason with quotes and backslashes is saved without them' @('deathstatus') @((New-DeathLine 0 0 'off (a "quoted" \ word)')) @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1 (status): on 0, installed 0*') @{ 'death-status-1' = $deathJson.Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"rings":2', '"rings":0').Replace('"word":"on"', '"word":"status"').Replace('"reason":"on"', '"reason":"off (a quoted  word)"') }
Test-DeathCase 'the bridge''s colon lines, rings, calls and a game fault are said (review)' @('deathstatus') @(
    'Death presentation: already on', 'Death presentation: tick stopped after exception=c0000005',
    'Death presentation ring 1: pawn=1d0 index=7 entry=0x10c outcome=remembered for the next timer tick (the graph does not run now)',
    'Death presentation call 1: ring=1 pawn=1d0 index=7 delay=31 ms outcome=the death routine ran and made the event call (the graph ran once, inside it)',
    'ProcessEvent exception=c0000005', 'Server call census bound controller and 2 bodies ok=1',
    (New-DeathLine 1 2 'on')) @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation: already on', 'death presentation 1: bridge: Death presentation: tick stopped after exception=c0000005',
    'death presentation 1: bridge: Death presentation ring 1: pawn=1d0 index=7 entry=0x10c outcome=remembered*',
    'death presentation 1: bridge: Death presentation call 1: ring=1 pawn=1d0 index=7 delay=31 ms outcome=the death routine ran*',
    'death presentation 1: bridge: ProcessEvent exception=c0000005') @{ 'death-status-1' = $deathJson.Replace('"word":"on"', '"word":"status"') } @(
    '*: bridge: Server call census*', '*: bridge: Death presentation status:*')
Test-DeathCase 'a bridge without the command: said, nothing saved' @('deathon') @('Command=abc:deathpresentation on') @('bridge:deathpresentation on') @(
    'death presentation 1 (on): the bridge logged no status line (a bridge before v64, or the log was not readable)') @{}
Test-DeathCase 'a line without some fields: saved with null, the missing ones named' @('deathstatus') @('Death presentation status: on=0 installed=0; reason: off') @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: not in the line: pending, rings, remembered, passed-off, passed-inside, passed-not-qualified, passed-repeat, passed-full, passed-other-thread, other-entries, calls, routine-calls, routine-rang, bridge-event-calls, plain-event-calls, dropped, installs, refusals, removals') @{
    'death-status-1' = '{"status":1,"on":0,"installed":0,"pending":null,"rings":null,"remembered":null,"passed-off":null,"passed-inside":null,"passed-not-qualified":null,"passed-repeat":null,"passed-full":null,"passed-other-thread":null,"other-entries":null,"calls":null,"routine-calls":null,"routine-rang":null,"bridge-event-calls":null,"plain-event-calls":null,"dropped":null,"installs":null,"refusals":null,"removals":null,"setup-attempts":null,"setup-outcome":null,"setup-opt-out":null,"word":"status","reason":"off"}' }
# v65: the three setup fields read back and saved; the attempt's own lines said; a v64 line said to have none.
function New-DeathLine65([int]$On, [int]$Attempts, [string]$Outcome, [int]$OptOut, [string]$Reason) {
    return "Death presentation status: on=$On installed=$On pending=0 rings=0 remembered=0 passed-off=0 passed-inside=0 passed-not-qualified=0 passed-repeat=0 passed-full=0 passed-other-thread=0 other-entries=12 calls=0 routine-calls=0 routine-rang=0 bridge-event-calls=0 plain-event-calls=0 dropped=0 installs=$On refusals=$($Attempts - $On) removals=0 setup-attempts=$Attempts setup-outcome=$Outcome setup-opt-out=$OptOut; reason: $Reason"
}
$deathJson65 = '{"status":1,"on":1,"installed":1,"pending":0,"rings":0,"remembered":0,"passed-off":0,"passed-inside":0,"passed-not-qualified":0,"passed-repeat":0,"passed-full":0,"passed-other-thread":0,"other-entries":12,"calls":0,"routine-calls":0,"routine-rang":0,"bridge-event-calls":0,"plain-event-calls":0,"dropped":0,"installs":1,"refusals":2,"removals":0,"setup-attempts":3,"setup-outcome":"on","setup-opt-out":0,"word":"status","reason":"on"}'
Test-DeathCase 'v65: on by itself after the setup: the setup fields saved, the attempt''s lines said' @('deathstatus') @(
    'Death presentation proof differs: no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world (0 objects so named, 0 unreadable)',
    'Death presentation at range setup: attempt 1, 0 ms after the setup: refused, not ready (no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world (0 objects so named, 0 unreadable)); tried again in 1 s, until 30 s after the setup',
    'Death presentation installed: event graph 2a0 +0x108 now this bridge''s doorbell 7ff0 (was game+3bb9ad0), entry 0x10c, dummy class BP_Spectre_Bot_ShootingRange_Dummy_C',
    'Death presentation at range setup: attempt 3, 2004 ms after the setup: on', 'Death presentation at range setup: on after 3 attempts, 2004 ms',
    (New-DeathLine65 1 3 'on' 0 'on')) @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation at range setup: attempt 1, 0 ms after the setup: refused, not ready (*',
    'death presentation 1: bridge: Death presentation at range setup: on after 3 attempts, 2004 ms',
    'death presentation 1: bridge: Death presentation installed: event graph 2a0*',
    'death presentation 1: at range setup: attempts 3, outcome on, opt-out file not seen',
    'death presentation 1 (status): on 1, installed 1*') @{ 'death-status-1' = $deathJson65 } @('*not in the line*', '*before v65*', '*NOT INSTALLED*')
Test-DeathCase 'v65: the opt-out file seen: saved and said' @('deathstatus') @(
    'Death presentation at range setup: off: switched off by runtime/death-presentation.txt',
    (New-DeathLine65 0 0 'opt-out' 1 'off (switched off by runtime/death-presentation.txt)')) @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation at range setup: off: switched off by runtime/death-presentation.txt',
    'death presentation 1: at range setup: attempts 0, outcome opt-out, opt-out file seen (first word off)') @{
    'death-status-1' = $deathJson65.Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"installs":1,"refusals":2', '"installs":0,"refusals":0').Replace('"setup-attempts":3,"setup-outcome":"on","setup-opt-out":0', '"setup-attempts":0,"setup-outcome":"opt-out","setup-opt-out":1').Replace('"reason":"on"', '"reason":"off (switched off by runtime/death-presentation.txt)"') } @('*not in the line*', '*before v65*')
Test-DeathCase 'v65: gave up; then deathoff: two files, the outcome of each' @('deathstatus', 'deathoff') @(
    'Death presentation at range setup: off: still not ready 30000 ms after the setup (the live dummy does not qualify: pawn+0x518 is null) after 30 attempts',
    (New-DeathLine65 0 30 'gave-up' 0 'refused: the live dummy does not qualify: pawn+0x518 is null')) @('bridge:deathpresentation status', 'save:death-status-1', 'bridge:deathpresentation off', 'save:death-status-2') @(
    'death presentation 1: bridge: Death presentation at range setup: off: still not ready 30000 ms after the setup (*',
    'death presentation 1: at range setup: attempts 30, outcome gave-up, opt-out file not seen', 'death presentation 2: at range setup: attempts 30, outcome gave-up, opt-out file not seen') @{
    'death-status-1' = $deathJson65.Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"installs":1,"refusals":2', '"installs":0,"refusals":30').Replace('"setup-attempts":3,"setup-outcome":"on"', '"setup-attempts":30,"setup-outcome":"gave-up"').Replace('"reason":"on"', '"reason":"refused: the live dummy does not qualify: pawn+0x518 is null"');
    'death-status-2' = $deathJson65.Replace('"status":1', '"status":2').Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"installs":1,"refusals":2', '"installs":0,"refusals":30').Replace('"setup-attempts":3,"setup-outcome":"on"', '"setup-attempts":30,"setup-outcome":"gave-up"').Replace('"word":"status"', '"word":"off"').Replace('"reason":"on"', '"reason":"refused: the live dummy does not qualify: pawn+0x518 is null"') }
Test-DeathCase 'v65: a v64 line has no setup fields: said once, saved as null' @('deathstatus') @((New-DeathLine 0 0 'off (off by default at every range setup)')) @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: at range setup: no setup fields in the line (a bridge before v65)') @{
    'death-status-1' = $deathJson.Replace('"on":1,"installed":1', '"on":0,"installed":0').Replace('"rings":2', '"rings":0').Replace('"word":"on"', '"word":"status"').Replace('"reason":"on"', '"reason":"off (off by default at every range setup)"') } @('*: at range setup: attempts*', '*not in the line*')
# Many "not ready" attempts (29 with the proof's 7 lines each, 203 lines) before the one that switches it on: every
# 'at range setup' line is said, the final one too, and the lines left out are counted (review of v65).
$manyLines = @()
for ($i = 1; $i -le 29; $i++) {
    $manyLines += 'Death presentation proof: dummy=1d0 class=BP_Spectre_Bot_ShootingRange_Dummy_C (1e0) dummies in the range world=1'
    $manyLines += 'Death presentation proof: override +0x108=game+3bb9ad0 event-graph +0x108=game+3bb9ad0'
    $manyLines += 'Death presentation proof: the death routine''s name at game+8d339c0 is OnDeathBP'
    $manyLines += 'Death presentation proof: death function=1f0 outer=200 (SpectrePlayerPawn) flags=0x80401 parms=0 +0xf8=0 +0x108=game+36c3f00; dummy +0xc50=210 avatar +0x6d8=220 +0x518=0'
    $manyLines += 'Death presentation proof differs: the live dummy does not qualify: pawn+0x518 is null'
    $manyLines += 'Death presentation not installed: 1 differences; nothing written, the piece stays off'
    $manyLines += "Death presentation at range setup: attempt $i, $(($i - 1) * 1000) ms after the setup: refused, not ready (the live dummy does not qualify: pawn+0x518 is null); tried again in 1 s, until 30 s after the setup"
}
$manyLines += 'Death presentation installed: event graph 2a0 +0x108 now this bridge''s doorbell 7ff0 (was game+3bb9ad0), entry 0x10c, dummy class BP_Spectre_Bot_ShootingRange_Dummy_C'
$manyLines += 'Death presentation at range setup: attempt 30, 29016 ms after the setup: on'
$manyLines += 'Death presentation at range setup: on after 30 attempts, 29016 ms'
$manyLines += (New-DeathLine65 1 30 'on' 0 'on')
Test-DeathCase 'v65: 29 "not ready" attempts with all their proof lines, then on: the final line is said' @('deathstatus') $manyLines @('bridge:deathpresentation status', 'save:death-status-1') @(
    'death presentation 1: bridge: Death presentation at range setup: attempt 1, 0 ms after the setup: refused, not ready (*',
    'death presentation 1: bridge: Death presentation at range setup: attempt 29, 28000 ms after the setup: refused, not ready (*',
    'death presentation 1: bridge: Death presentation at range setup: attempt 30, 29016 ms after the setup: on',
    'death presentation 1: bridge: Death presentation at range setup: on after 30 attempts, 29016 ms',
    'death presentation 1: bridge: not said: 0 ''at range setup'' lines and 95 other lines (they are in logs/range-bridge.log)',
    'death presentation 1: at range setup: attempts 30, outcome on, opt-out file not seen') @{
    'death-status-1' = $deathJson65.Replace('"refusals":2', '"refusals":29').Replace('"setup-attempts":3', '"setup-attempts":30') } @('*not in the line*', '*before v65*')
# The first use says the bridge's lines from its start in this process (the first setup's attempt), not those of an
# earlier process; the second use only what came after the first. The runner's own two log readers, a log file here.
. ([scriptblock]::Create((Get-RunnerFunction 'Get-BridgeLineCount')))
. ([scriptblock]::Create((Get-RunnerFunction 'Get-BridgeLines')))
Reset-Run
$script:deathStatuses = 0; $script:deathMark = $null
$bridgeLog = Join-Path $logs 'range-bridge.log'
[IO.File]::WriteAllLines($bridgeLog, [string[]]@(
    '[1/100] Bridge initialized windowThread=1 windowProc=0 error=0 recorder=1', '[1/150] Death presentation at range setup: on after 1 attempts, 9 ms',
    '[2/200] Bridge initialized windowThread=2 windowProc=0 error=0 recorder=1', '[2/250] Death presentation proof: dummy=1d0 class=x',
    '[2/260] Death presentation at range setup: attempt 1, 4 ms after the setup: on', '[2/261] Death presentation at range setup: on after 1 attempts, 4 ms'), $utf8)
$script:onBridge = { param($c) [IO.File]::AppendAllText($bridgeLog, "[2/300] Command=abc:$c`r`n" + '[2/301] ' + (New-DeathLine65 1 1 'on' 0 'on') + "`r`n", $utf8) }
Run-Stage 'deathstatus'
[IO.File]::AppendAllText($bridgeLog, "[2/400] Death presentation ring 1: pawn=1d0 index=7 entry=0x10c outcome=remembered for the next timer tick (the graph does not run now)`r`n", $utf8)
Run-Stage 'deathstatus'
$first = @($script:said | Where-Object { $_ -like 'death presentation 1: bridge: *' })
$second = @($script:said | Where-Object { $_ -like 'death presentation 2: bridge: *' })
$wantFirst = @('death presentation 1: bridge: Death presentation proof: dummy=1d0 class=x', 'death presentation 1: bridge: Death presentation at range setup: attempt 1, 4 ms after the setup: on',
    'death presentation 1: bridge: Death presentation at range setup: on after 1 attempts, 4 ms')
$wantSecond = @('death presentation 2: bridge: Death presentation ring 1: pawn=1d0 index=7 entry=0x10c outcome=remembered for the next timer tick (the graph does not run now)')
if ((($first -join '|') -eq ($wantFirst -join '|')) -and (($second -join '|') -eq ($wantSecond -join '|')) -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count) {
    'ok   death stages, v65: the first use says the lines since the bridge''s start in this process (not an earlier one''s), the second only what followed'
} else { $script:bad++; 'BAD  death stages, first use from the bridge''s start'; "       first: $($first -join ' / ')"; "       second: $($second -join ' / ')"; Show-Said 300 }
# The stand-ins back for whatever follows.
function Get-BridgeLineCount { return 0 }
function Get-BridgeLines([int]$After, [string]$Pattern, [int]$Max = 60) { return @($script:bridgeLines | Where-Object { $_ -match $Pattern } | Select-Object -First $Max) }

$bad = $script:bad

# ---- the real Probe function against a real paged recording (only where that recording is on disk)
. ([scriptblock]::Create((Get-RunnerFunction 'Probe')))
$probeSource = '/* probe */'; $collectSource = '/* collect */'
$real = Join-Path $root 'logs'
function Save([string]$Name, [string]$Json) { [IO.File]::WriteAllText((Join-Path $logs "feel-$Tag-$Name.json"), $Json, $utf8); [void]$script:said.Add("saved feel-$Tag-$Name.json ($($Json.Length) chars)") }
if ((Test-Path -LiteralPath (Join-Path $real 'feel-hits1-hits-head.json')) -and (Test-Path -LiteralPath (Join-Path $real 'feel-hits1-hits-head.p1.json'))) {
    $page0 = Get-Content -LiteralPath (Join-Path $real 'feel-hits1-hits-head.json') -Raw
    $page1 = Get-Content -LiteralPath (Join-Path $real 'feel-hits1-hits-head.p1.json') -Raw
    Reset-Run
    $script:replies = @('{"started":true}', $page0, $page1)
    try { Probe 'paged' "{aimDummy:true}" 10 } catch { "Probe THREW: $_"; $bad++ }
    $line = @($script:said | Where-Object { $_ -like 'probe paged:*' })
    $summary = Get-HitSummary 'paged'
    $pagesSaved = (Test-Path -LiteralPath (Join-Path $logs 'feel-dry-paged.json')) -and (Test-Path -LiteralPath (Join-Path $logs 'feel-dry-paged.p1.json'))
    if ($pagesSaved -and $line.Count -eq 1 -and $line[0] -eq 'probe paged: 376 rows, ended by: duration' -and $summary -match '^paged: rounds 5 -> 2; dummy health 100 ->  \(lowest 0\), armour 50 -> ; damage notifications 0; interface sounds 5 ') { "ok   real Probe: both pages saved, '$($line[0])'" } else { $bad++; "BAD  real Probe: pages=$pagesSaved line=[$($line -join ' / ')]"; "      | $summary" }
} else { '     real Probe against logs/feel-hits1-hits-head: skipped, the recording is not on disk' }
# A probe cut short is called out.
Reset-Run
$script:replies = @('{"started":true}', '{"collected":true,"total":2,"next":2,"from":0,"cfg":{},"stopReason":"player-input-detected","events":[],"columns":["at","clip","hp","armor"],"rows":[[0,12,100,50],[40,12,100,50]]}')
try { Probe 'cut' "{}" 10 } catch { "Probe THREW: $_"; $bad++ }
$line = @($script:said | Where-Object { $_ -like 'probe cut:*' })
if ($line.Count -eq 1 -and $line[0] -eq 'probe cut: 2 rows, ended by: player-input-detected - NOT A FULL RECORDING') { "ok   a probe cut short is called out: '$($line[0])'" } else { $bad++; "BAD  cut probe line: [$($line -join ' / ')]" }
# A probe that never starts, and one whose collection returns nothing: said, not thrown.
Reset-Run; $script:replies = @('{"started":false,"error":"x"}')
try { Probe 'nostart' "{}" 10 } catch { "Probe THREW: $_"; $bad++ }
if ($script:said.Count -eq 1 -and $script:said[0] -like 'probe nostart did not start:*') { 'ok   a probe that does not start says so' } else { $bad++; "BAD  nostart: $($script:said -join ' / ')" }
Reset-Run; $script:replies = @('{"started":true}', '')
try { Probe 'empty' "{}" 10 } catch { "Probe THREW: $_"; $bad++ }
if (@($script:said | Where-Object { $_ -like 'probe empty: no result from row 0' }).Count) { 'ok   a probe with nothing to collect says so' } else { $bad++; "BAD  empty: $($script:said -join ' / ')" }


# ---- leave with the hand-off file held open on purpose. The stand-in for the game does what the bridge does
# on leaving: write the pending copy, then try to replace the state file with it.
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DryRunNative {
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool MoveFileExA(string existing, string replacement, int flags);
}
'@
. ([scriptblock]::Create((Get-RunnerFunction 'Get-HandoffState')))
$stateFile = Join-Path $runtime 'range-lifecycle.json'
$lobbyState = '/* lobby */'
$launcher = New-Object psobject -Property @{ HasExited = $false }
$launcher | Add-Member -MemberType ScriptMethod -Name Refresh -Value { }
function Set-Silence([string]$When, [switch]$Quiet) { }
$script:alive = 0
function Test-GameAlive { $script:alive--; return ($script:alive -ge 0) }
$script:menuReady = 1
function Get-LogCount([string]$Pattern) { if ($Pattern -eq 'Main menu ready') { return $script:menuReady } if ($Pattern -like '*pending copy*') { return $script:pendingTotal } return 0 }
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    [void]$script:scripts.Add($Text)
    if ($Text -like '*LeaveMatch*') {
        # The bridge's side of leaving.
        [IO.File]::WriteAllText("$stateFile.tmp", '{"session":"s","state":"leaving"}')
        $script:replaced = [DryRunNative]::MoveFileExA("$stateFile.tmp", $stateFile, 1)
        # The launcher goes on either way and prints its ready line.
        $script:menuReady++
        if (!$script:replaced) { $script:pendingTotal++ }
        return '{"left":true,"damageFeedback":"removed by the leave handler"}'
    }
    return '{"menu":true}'
}
$leaveBody = Get-StageBody 'leave'
function Run-Leave([bool]$Hold, [string]$Label, [string[]]$Expect, [bool]$WantReplaced) {
    $script:said.Clear(); $script:alive = 3; $script:replaced = $null
    [IO.File]::WriteAllText($stateFile, '{"session":"s","state":"range"}'); Remove-Item -LiteralPath "$stateFile.tmp" -ErrorAction SilentlyContinue
    $HoldHandoff = $Hold
    try { . ([scriptblock]::Create($leaveBody)) } catch { [void]$script:said.Add("THREW: $_") }
    $missing = @($Expect | Where-Object { $line = $_; !@($script:said | Where-Object { $_ -like $line }).Count })
    # Whatever happened, nothing may still hold the state file afterwards.
    [IO.File]::WriteAllText("$stateFile.tmp", '{"session":"s","state":"loading"}')
    $free = [DryRunNative]::MoveFileExA("$stateFile.tmp", $stateFile, 1)
    $ok = !$missing.Count -and $free -and ($script:replaced -eq $WantReplaced) -and !@($script:said | Where-Object { $_ -like 'THREW*' }).Count
    if (!$ok) { $script:bad++ }
    '{0} leave, {1}: bridge replace {2}; state file free afterwards: {3}{4}' -f $(if ($ok) { 'ok  ' } else { 'BAD ' }), $Label, $(if ($script:replaced) { 'succeeded' } else { 'refused' }), $free, $(if ($missing.Count) { "; MISSING: $($missing -join ' | ')" })
    if (!$ok) { Show-Said 170 }
}
$script:bad = $bad; $script:leaves = 0; $script:menuReady = 1; $script:pendingTotal = 0
Run-Leave $true 'first leave with the state file held' @('hand-off: the state file is held open on purpose during this leave', "hand-off: state file says 'range', pending copy says 'leaving' (state file still held open)", 'hand-off: the launcher says it continued from the pending copy', 'menu return: launcher reports the main menu ready again', 'leave: {"left":true,"damageFeedback":"removed by the leave handler"}') $false
Run-Leave $true 'second leave (the hold applies to the first only)' @("hand-off: state file says 'leaving', pending copy says 'no file'", 'hand-off: the launcher read the state file itself (no pending-copy line for this leave)', 'menu return: launcher reports the main menu ready again') $true
$script:leaves = 0; $script:menuReady = 1
Run-Leave $false 'no hold asked for' @("hand-off: state file says 'leaving', pending copy says 'no file'", 'menu return: launcher reports the main menu ready again') $true
$bad = $script:bad
Remove-Item -LiteralPath $here -Recurse -Force -ErrorAction SilentlyContinue
"dry run finished: $bad problem(s)"
exit $bad
