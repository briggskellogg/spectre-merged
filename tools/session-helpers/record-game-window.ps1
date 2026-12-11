# Records the screen area of the game's window during an unattended test session, so that short clips can be cut
# from it afterwards. It is no part of any session command: the lead starts it beside a session, as a process of its
# own, and it ends by itself when the game closes, when the stop file appears or at the time cap.
#
# It captures only the rectangle of the game window's client area, never more: with ffmpeg's gdigrab on the desktop
# (an offset and a size), or, when the window fills the primary screen, with ffmpeg's ddagrab on that screen (the
# desktop duplication a full-screen window needs). A picture wider than 1920 is scaled to 1280 wide. It writes
# logs\video-<tag>.mkv (a file that can be read while it grows) and logs\video-<tag>.txt (logs is not in the
# repository). Whatever covers that rectangle while it runs is in the picture: sessions run with the game in front.
# It changes nothing in the game and sends nothing to it. ffmpeg must be on the path; nothing is downloaded.
# -PrintOnly shows what would be recorded and records nothing.
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9-]{1,40}$')][string]$Tag,
    [int]$WaitSeconds = 240,
    [int]$MaxSeconds = 1200,
    [int]$Fps = 30,
    [ValidateSet('auto', 'gdigrab', 'ddagrab')][string]$Method = 'auto',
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

Add-Type -Namespace Win -Name Rect -MemberDefinition @'
[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
[StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
[DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
'@
[void][Win.Rect]::SetProcessDPIAware()

function Get-GameArea {
    $game = @(Get-Process -Name 'SpectreClient*' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero })
    if ($game.Count -ne 1) { return $null }
    $h = $game[0].MainWindowHandle
    if (![Win.Rect]::IsWindowVisible($h)) { return $null }
    $r = New-Object Win.Rect+RECT
    if (![Win.Rect]::GetClientRect($h, [ref]$r)) { return $null }
    $p = New-Object Win.Rect+POINT
    if (![Win.Rect]::ClientToScreen($h, [ref]$p)) { return $null }
    $w = ($r.Right - $r.Left) - (($r.Right - $r.Left) % 2)
    $t = ($r.Bottom - $r.Top) - (($r.Bottom - $r.Top) % 2)
    if ($w -lt 640 -or $t -lt 360) { return $null }
    return [pscustomobject]@{ Id = $game[0].Id; X = $p.X; Y = $p.Y; W = $w; H = $t }
}

$until = (Get-Date).AddSeconds($WaitSeconds)
$area = $null; $same = 0; $last = ''
while ((Get-Date) -lt $until -or $WaitSeconds -le 0) {
    $now = Get-GameArea
    $key = if ($now) { "$($now.Id) $($now.X) $($now.Y) $($now.W) $($now.H)" } else { '' }
    if ($key -and $key -eq $last) { $same++ } else { $same = 0 }
    $last = $key
    # the same window in the same place at three looks a second apart: the game's window has settled
    if ($same -ge 2) { $area = $now; break }
    if ($WaitSeconds -le 0) { break }
    Start-Sleep -Seconds 1
}
if (!$area) { Write-Output 'NOT RECORDED: no single game window of a usable size appeared.'; exit 1 }

Add-Type -AssemblyName System.Windows.Forms
$primary = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$fills = ($area.X -eq $primary.X -and $area.Y -eq $primary.Y -and $area.W -eq ($primary.Width - $primary.Width % 2) -and $area.H -eq ($primary.Height - $primary.Height % 2))
if ($Method -eq 'auto') { $Method = $(if ($fills) { 'ddagrab' } else { 'gdigrab' }) }
if ($Method -eq 'ddagrab' -and !$fills) { Write-Output 'NOT RECORDED: ddagrab was asked for, but the game window does not fill the primary screen.'; exit 1 }
$scale = $(if ($area.W -gt 1920) { 'scale=1280:-2' } else { $null })
if ($Method -eq 'ddagrab') {
    $filters = (@('hwdownload', 'format=bgra', $scale) | Where-Object { $_ }) -join ','
    $arguments = @('-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', "ddagrab=output_idx=0:framerate=${Fps}:draw_mouse=0",
        '-vf', $filters, '-t', "$MaxSeconds", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-y', "`"$video`"")
} else {
    $arguments = @('-hide_banner', '-loglevel', 'error', '-f', 'gdigrab', '-framerate', "$Fps", '-draw_mouse', '0',
        '-offset_x', "$($area.X)", '-offset_y', "$($area.Y)", '-video_size', "$($area.W)x$($area.H)", '-i', 'desktop')
    if ($scale) { $arguments += @('-vf', $scale) }
    $arguments += @('-t', "$MaxSeconds", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-y', "`"$video`"")
}
if ($PrintOnly) {
    Write-Output ("WOULD RECORD: the game window's area {0}x{1} at ({2},{3}), {4} pictures a second, at most {5} s, by {7}{8}, into logs\video-{6}.mkv" -f $area.W, $area.H, $area.X, $area.Y, $Fps, $MaxSeconds, $Tag, $Method, $(if ($scale) { ', scaled to 1280 wide' } else { '' }))
    exit 0
}
if (Test-Path -LiteralPath $stop) { Remove-Item -LiteralPath $stop -Confirm:$false }
$info = New-Object System.Diagnostics.ProcessStartInfo
$info.FileName = $ffmpeg.Source
$info.Arguments = ($arguments -join ' ')
$info.UseShellExecute = $false
$info.RedirectStandardInput = $true
$info.CreateNoWindow = $true
$recorder = [System.Diagnostics.Process]::Start($info)
Write-Note ("recording started by {6}: the area {0}x{1} at ({2},{3}), {4} pictures a second, at most {5} s" -f $area.W, $area.H, $area.X, $area.Y, $Fps, $MaxSeconds, $Method)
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
