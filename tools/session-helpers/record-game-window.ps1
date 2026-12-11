# Films the game's window during an unattended test session, so that short clips can be cut from it afterwards.
# It is no part of any session command: the lead starts it beside a session, as a process of its own, and it ends by
# itself when the game closes, when the stop file appears or at the time cap.
#
# Methods (ffmpeg must be on the path; nothing is downloaded):
#   window   ffmpeg's gfxcapture on the game's own window, by its handle. It takes that window only, wherever it is:
#            an unattended session parks its test window off the screen and behind everything, where no capture of
#            the screen sees it (MEASURED in the session threebody10: the screen methods got nothing, this one a
#            clear picture, with 0.18 of a processor core beside the game's 1.08).
#   ddagrab  the primary screen by desktop duplication, when the game's window fills it.
#   gdigrab  the rectangle of the window's client area on the desktop.
#   auto     window when this ffmpeg has gfxcapture; else ddagrab when the window fills the primary screen, else gdigrab.
# With a screen method whatever covers the game's rectangle is in the picture; with window nothing else is.
# A picture wider than 1280 is scaled to 1280 wide. It writes logs\video-<tag>.mkv (a file that can be read while it
# grows) and adds to logs\video-<tag>.txt (logs is not in the repository). It changes nothing in the game and sends
# nothing to it. -PrintOnly shows what would be recorded and records nothing.
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9-]{1,40}$')][string]$Tag,
    [int]$WaitSeconds = 240,
    [int]$MaxSeconds = 1200,
    [int]$Fps = 30,
    [int]$SmallSettleSeconds = 45,
    [ValidateSet('auto', 'window', 'gdigrab', 'ddagrab')][string]$Method = 'auto',
    [switch]$PrintOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$logs = Join-Path $root 'logs'
$video = Join-Path $logs "video-$Tag.mkv"
$note = Join-Path $logs "video-$Tag.txt"
$stop = Join-Path $logs "video-$Tag-stop.txt"
function Write-Note([string]$text) { Add-Content -LiteralPath $note -Encoding ascii -Value ("{0} {1}" -f (Get-Date).ToString('HH:mm:ss.fff'), $text) }

$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
if (!$ffmpeg) { Write-Output 'NOT RECORDED: ffmpeg is not on the path.'; exit 1 }
if ((Test-Path -LiteralPath $video) -and !$PrintOnly) { Write-Output "NOT RECORDED: logs\video-$Tag.mkv exists already."; exit 1 }
if ($Method -eq 'auto' -or $Method -eq 'window') {
    $hasWindow = [bool](@(& $ffmpeg.Source -hide_banner -filters 2>$null) -match '\sgfxcapture\s')
    if ($Method -eq 'window' -and !$hasWindow) { Write-Output 'NOT RECORDED: this ffmpeg has no gfxcapture.'; exit 1 }
    if ($Method -eq 'auto' -and $hasWindow) { $Method = 'window' }
}

Add-Type -Namespace Win -Name Rect -MemberDefinition @'
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
[StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
[DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder name, int max);
'@
[void][Win.Rect]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms
$primary = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds

function Get-GameArea {
    $game = @(Get-Process -Name 'SpectreClient*' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero })
    if ($game.Count -ne 1) { return $null }
    $h = $game[0].MainWindowHandle
    if (![Win.Rect]::IsWindowVisible($h)) { return $null }
    $name = New-Object System.Text.StringBuilder 256
    [void][Win.Rect]::GetClassName($h, $name, 256)
    $r = New-Object Win.Rect+RECT
    if (![Win.Rect]::GetClientRect($h, [ref]$r)) { return $null }
    $p = New-Object Win.Rect+POINT
    if (![Win.Rect]::ClientToScreen($h, [ref]$p)) { return $null }
    $w = ($r.Right - $r.Left) - (($r.Right - $r.Left) % 2)
    $t = ($r.Bottom - $r.Top) - (($r.Bottom - $r.Top) % 2)
    if ($w -lt 640 -or $t -lt 360) { return $null }
    return [pscustomobject]@{ Id = $game[0].Id; Handle = $h.ToInt64(); Class = $name.ToString(); X = $p.X; Y = $p.Y; W = $w; H = $t }
}
function Test-Fills($a) {
    return ($a.X -eq $primary.X -and $a.Y -eq $primary.Y -and $a.W -eq ($primary.Width - $primary.Width % 2) -and $a.H -eq ($primary.Height - $primary.Height % 2))
}

$until = (Get-Date).AddSeconds($WaitSeconds)
$area = $null; $same = 0; $last = ''
while ($true) {
    $now = Get-GameArea
    # window: the engine's own window (not the small picture shown while the game loads, a window of another class),
    # the same handle and size at three looks a second apart; its place does not matter and may change.
    # screen methods: a window that fills the primary screen counts after three looks; a smaller one only after
    # $SmallSettleSeconds more looks in the same place.
    if ($Method -eq 'window') {
        $key = if ($now -and $now.Class -eq 'UnrealWindow') { "$($now.Id) $($now.Handle) $($now.W) $($now.H)" } else { '' }
        $need = 2
    } else {
        $key = if ($now) { "$($now.Id) $($now.X) $($now.Y) $($now.W) $($now.H)" } else { '' }
        $need = $(if ($now -and (Test-Fills $now)) { 2 } else { $SmallSettleSeconds })
    }
    if ($key -and $key -eq $last) { $same++ } else { $same = 0 }
    $last = $key
    if ($key -and $same -ge $need) { $area = $now; break }
    if ((Get-Date) -ge $until) { break }
    Start-Sleep -Seconds 1
}
if (!$area) { Write-Output 'NOT RECORDED: no single game window of a usable size appeared.'; exit 1 }

$scale = $(if ($area.W -gt 1280) { 'scale=1280:-2' } else { $null })
$encode = @('-t', "$MaxSeconds", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-y', "`"$video`"")
if ($Method -eq 'window') {
    $filters = (@("gfxcapture=hwnd=$($area.Handle):max_framerate=${Fps}:capture_cursor=0", 'hwdownload', 'format=bgra', $scale) | Where-Object { $_ }) -join ','
    $arguments = @('-hide_banner', '-loglevel', 'error', '-filter_complex', "`"$filters`"") + $encode
} else {
    $fills = Test-Fills $area
    if ($Method -eq 'auto') { $Method = $(if ($fills) { 'ddagrab' } else { 'gdigrab' }) }
    if ($Method -eq 'ddagrab' -and !$fills) { Write-Output 'NOT RECORDED: ddagrab was asked for, but the game window does not fill the primary screen.'; exit 1 }
    if ($Method -eq 'ddagrab') {
        $filters = (@('hwdownload', 'format=bgra', $scale) | Where-Object { $_ }) -join ','
        $arguments = @('-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', "ddagrab=output_idx=0:framerate=${Fps}:draw_mouse=0", '-vf', $filters) + $encode
    } else {
        $arguments = @('-hide_banner', '-loglevel', 'error', '-f', 'gdigrab', '-framerate', "$Fps", '-draw_mouse', '0',
            '-offset_x', "$($area.X)", '-offset_y', "$($area.Y)", '-video_size', "$($area.W)x$($area.H)", '-i', 'desktop')
        if ($scale) { $arguments += @('-vf', $scale) }
        $arguments += $encode
    }
}
$what = "by {0}: the game window's area {1}x{2} at ({3},{4}), {5} pictures a second, at most {6} s{7}" -f $Method, $area.W, $area.H, $area.X, $area.Y, $Fps, $MaxSeconds, $(if ($scale) { ', scaled to 1280 wide' } else { '' })
if ($PrintOnly) { Write-Output "WOULD RECORD $what, into logs\video-$Tag.mkv"; exit 0 }
if (Test-Path -LiteralPath $stop) { Remove-Item -LiteralPath $stop -Confirm:$false }
$info = New-Object System.Diagnostics.ProcessStartInfo
$info.FileName = $ffmpeg.Source
$info.Arguments = ($arguments -join ' ')
$info.UseShellExecute = $false
$info.RedirectStandardInput = $true
$info.CreateNoWindow = $true
$recorder = [System.Diagnostics.Process]::Start($info)
Write-Note "recording started $what"
while (!$recorder.HasExited) {
    Start-Sleep -Milliseconds 500
    $gone = !(Get-Process -Id $area.Id -ErrorAction SilentlyContinue)
    if ($gone -or (Test-Path -LiteralPath $stop)) {
        Write-Note ($(if ($gone) { 'the game has closed' } else { 'the stop file is there' }) + ': ending the recording')
        try { $recorder.StandardInput.Write('q'); $recorder.StandardInput.Flush() } catch { }
        if (!$recorder.WaitForExit(15000)) { $recorder.Kill(); Write-Note 'the recorder did not end by itself and was stopped' }
        break
    }
}
$recorder.WaitForExit()
$size = if (Test-Path -LiteralPath $video) { (Get-Item -LiteralPath $video).Length } else { 0 }
Write-Note ("recording ended: exit {0}, {1} bytes" -f $recorder.ExitCode, $size)
Write-Output ("RECORDED: logs\video-{0}.mkv, {1} bytes, recorder exit {2}" -f $Tag, $size, $recorder.ExitCode)
exit $(if ($size -gt 0) { 0 } else { 1 })
