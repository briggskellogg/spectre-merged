# Several pictures of an unattended run on one sheet, each scaled down with its caption, so that a sequence can be
# looked at as a whole. File-only: it reads pictures and writes one PNG.
#   powershell -File tools\make-contact-sheet.ps1 -Files logs\shot-x-001.png,logs\shot-x-002.png -Out logs\sheet.png [-Columns 4] [-TileWidth 480] [-Captions "a|b"]
# -Crop takes "x,y,width,height" as fractions of the picture (for example "0.35,0.3,0.3,0.4" for the middle), applied
# to every picture before scaling: for looking closely at the crosshair or at one place.
param([Parameter(Mandatory = $true)][string[]]$Files, [Parameter(Mandatory = $true)][string]$Out, [int]$Columns = 4, [int]$TileWidth = 480, [string]$Captions = '', [string]$Crop = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$Files = @($Files | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$labels = @($Captions -split '\|')
$cropBox = $null
if ($Crop) { $cropBox = @($Crop -split ',' | ForEach-Object { [double]::Parse($_, [Globalization.CultureInfo]::InvariantCulture) }); if ($cropBox.Count -ne 4) { throw '-Crop takes four numbers.' } }
$images = @()
# The engine's pictures carry an alpha channel that is 0 wherever the 3D scene is (only the interface is opaque), so
# drawn as they are they show the interface on black. The alpha is dropped here: the colours are what was on screen.
foreach ($file in $Files) {
    if (!(Test-Path -LiteralPath $file)) { continue }
    $loaded = New-Object Drawing.Bitmap ((Resolve-Path -LiteralPath $file).Path)
    $opaque = $loaded.Clone((New-Object Drawing.Rectangle 0, 0, $loaded.Width, $loaded.Height), [Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $loaded.Dispose()
    $images += , @($file, $opaque)
}
if (!$images.Count) { throw 'No picture found.' }
$first = $images[0][1]
$sourceWidth = if ($cropBox) { [int]($first.Width * $cropBox[2]) } else { $first.Width }
$sourceHeight = if ($cropBox) { [int]($first.Height * $cropBox[3]) } else { $first.Height }
$tileHeight = [int]($TileWidth * $sourceHeight / $sourceWidth)
$captionHeight = 18
$rows = [int][math]::Ceiling($images.Count / $Columns)
$sheet = New-Object Drawing.Bitmap ($Columns * $TileWidth), ($rows * ($tileHeight + $captionHeight))
$graphics = [Drawing.Graphics]::FromImage($sheet)
$graphics.Clear([Drawing.Color]::Black)
$graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$font = New-Object Drawing.Font('Consolas', 9)
for ($i = 0; $i -lt $images.Count; $i++) {
    $image = $images[$i][1]
    $x = ($i % $Columns) * $TileWidth; $y = [int][math]::Floor($i / $Columns) * ($tileHeight + $captionHeight)
    $source = if ($cropBox) { New-Object Drawing.Rectangle ([int]($image.Width * $cropBox[0])), ([int]($image.Height * $cropBox[1])), ([int]($image.Width * $cropBox[2])), ([int]($image.Height * $cropBox[3])) } else { New-Object Drawing.Rectangle 0, 0, $image.Width, $image.Height }
    $graphics.DrawImage($image, (New-Object Drawing.Rectangle $x, ($y + $captionHeight), $TileWidth, $tileHeight), $source, [Drawing.GraphicsUnit]::Pixel)
    $caption = if ($i -lt $labels.Count -and $labels[$i]) { $labels[$i] } else { [IO.Path]::GetFileNameWithoutExtension($images[$i][0]) }
    $graphics.DrawString($caption, $font, [Drawing.Brushes]::White, [single]($x + 3), [single]($y + 2))
    $image.Dispose()
}
$graphics.Dispose()
$target = [IO.Path]::GetFullPath($Out)
$sheet.Save($target, [Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()
"sheet of $($images.Count) pictures: $target"
