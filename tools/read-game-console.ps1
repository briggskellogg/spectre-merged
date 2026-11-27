# Copies the text in another process's console window to a file, read-only.
# The client opens a log console when started with -log; nothing else in this
# build writes the engine's log anywhere, so that console is the only place its
# own messages can be read. This must run as its own process: attaching to a
# console replaces the caller's.
param([Parameter(Mandatory=$true)][int]$ProcessId, [Parameter(Mandatory=$true)][string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -Namespace SpectreMerged -Name ConsoleReader -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint process);
[DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GetConsoleScreenBufferInfo(IntPtr handle, out Info info);
[DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool ReadConsoleOutputCharacterW(IntPtr handle, [Out] char[] text, uint length, Coord at, out uint read);
[DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
[StructLayout(LayoutKind.Sequential)] public struct Coord { public short X; public short Y; }
[StructLayout(LayoutKind.Sequential)] public struct Rect { public short Left, Top, Right, Bottom; }
[StructLayout(LayoutKind.Sequential)] public struct Info { public Coord Size; public Coord Cursor; public ushort Attributes; public Rect Window; public Coord Maximum; }
'@
$utf8 = [Text.UTF8Encoding]::new($false)
$null = [SpectreMerged.ConsoleReader]::FreeConsole()
if (![SpectreMerged.ConsoleReader]::AttachConsole([uint32]$ProcessId)) {
    [IO.File]::WriteAllText($Out, "no console could be attached for process $ProcessId (error $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))`n", $utf8)
    exit 1
}
try {
    # GENERIC_READ | GENERIC_WRITE, shared, OPEN_EXISTING: the active screen buffer.
    $handle = [SpectreMerged.ConsoleReader]::CreateFileW('CONOUT$', [uint32]3221225472, 3, [IntPtr]::Zero, 3, 0, [IntPtr]::Zero)
    if ($handle -eq [IntPtr]::new(-1)) { [IO.File]::WriteAllText($Out, "the console's screen buffer could not be opened`n", $utf8); exit 2 }
    $info = New-Object SpectreMerged.ConsoleReader+Info
    if (![SpectreMerged.ConsoleReader]::GetConsoleScreenBufferInfo($handle, [ref]$info)) { [IO.File]::WriteAllText($Out, "the console's size could not be read`n", $utf8); exit 3 }
    $width = [int]$info.Size.X
    $rows = [int]$info.Cursor.Y + 1
    $lines = New-Object System.Collections.Generic.List[string]
    $text = New-Object char[] ($width + 2)
    for ($row = 0; $row -lt $rows; $row++) {
        $at = New-Object SpectreMerged.ConsoleReader+Coord
        $at.X = 0; $at.Y = [int16]$row
        $read = [uint32]0
        if ([SpectreMerged.ConsoleReader]::ReadConsoleOutputCharacterW($handle, $text, [uint32]$width, $at, [ref]$read)) {
            $lines.Add([string]::new($text, 0, [Math]::Min([int]$read, $width)).TrimEnd())
        } else { $lines.Add('') }
    }
    $null = [SpectreMerged.ConsoleReader]::CloseHandle($handle)
    [IO.File]::WriteAllLines($Out, $lines, $utf8)
} finally { $null = [SpectreMerged.ConsoleReader]::FreeConsole() }
