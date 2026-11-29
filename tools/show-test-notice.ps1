# A small notice in the top right corner of the screen while an unattended test session runs, so that someone who
# sits down at the computer does not start the game: the test's game holds the one local sign-in, and a second game
# cannot sign in until the test has ended (this happened on November 27, 2026).
# It never takes the keyboard or the foreground (shown without activation, click-through to nothing: it has no
# controls), stays above other windows, and closes by itself when the runner that started it ends, when the time
# limit is reached, or when it is clicked.
param([int]$ParentId = 0, [string]$Text = 'An automated Spectre Merged test is running.', [string]$Until = '', [int]$MaxMinutes = 45, [switch]$Once)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -WarningAction SilentlyContinue -ReferencedAssemblies System.Windows.Forms, System.Drawing -TypeDefinition @'
namespace SpectreMerged {
    public class NoticeForm : System.Windows.Forms.Form {
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override System.Windows.Forms.CreateParams CreateParams {
            get {
                System.Windows.Forms.CreateParams p = base.CreateParams;
                p.ExStyle |= 0x08000000 | 0x00000008 | 0x00000080;   // no activation, topmost, tool window (not in the taskbar)
                return p;
            }
        }
    }
}
'@
$form = New-Object SpectreMerged.NoticeForm
$form.FormBorderStyle = 'None'
$form.StartPosition = 'Manual'
$form.BackColor = [Drawing.Color]::FromArgb(32, 32, 36)
$form.Opacity = 0.93
$form.TopMost = $true
$form.ShowInTaskbar = $false
$label = New-Object Windows.Forms.Label
$label.ForeColor = [Drawing.Color]::White
$label.Font = New-Object Drawing.Font('Segoe UI', 11)
$label.AutoSize = $true
$label.MaximumSize = New-Object Drawing.Size(420, 0)
$label.Padding = New-Object Windows.Forms.Padding(14)
$lines = @($Text, 'Please do not start the game until this notice is gone.')
if ($Until) { $lines += "It should end at about $Until." }
$lines += '(Click to hide this notice. The test goes on.)'
$label.Text = $lines -join "`n"
$form.Controls.Add($label)
$form.ClientSize = $label.PreferredSize
$area = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$form.Location = New-Object Drawing.Point(($area.Right - $form.Width - 24), ($area.Top + 24))
$close = { $form.Close() }
$label.Add_Click($close); $form.Add_Click($close)
$began = [datetime]::UtcNow
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 1000
$timer.Add_Tick({
    $gone = $false
    if ($ParentId) { try { $null = [Diagnostics.Process]::GetProcessById($ParentId) } catch { $gone = $true } }
    if ($gone -or ([datetime]::UtcNow - $began).TotalMinutes -ge $MaxMinutes -or ($Once -and ([datetime]::UtcNow - $began).TotalSeconds -ge 3)) { $timer.Stop(); $form.Close() }
})
$timer.Start()
[Windows.Forms.Application]::Run($form)
