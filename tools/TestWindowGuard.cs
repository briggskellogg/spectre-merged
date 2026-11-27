// Keeps an unattended test client out of the way. Every top-level window of
// the test process is moved off screen and behind everything (its log console
// is hidden instead), none is left as the active window, and the game window
// is labelled as an automated test once asked. It only ever touches windows
// that belong to the one process it was given, plus re-activating the window
// the person was using, and it generates no input.
//
// What was learned the hard way (November 27, 2026):
//  - Hiding or minimizing another process's active window from outside does not
//    hand activation back; Windows decides that from the calling thread's queue.
//  - Joining the window's input queue and activating the person's window works
//    for an ordinary window whose thread is handling messages, and is refused
//    while that thread is busy loading.
//  - The client's log console is owned by the console host, not by the thread
//    Windows reports for it, so that route never works for it: for 18 seconds
//    in one run the console kept the keyboard.
//  - A window asked to minimize ITSELF (a posted system command) does give the
//    foreground back, and Windows picks the right window to receive it.
//  - Only a window already titled "Spectre..." may be relabelled: the bridge
//    finds the game window by that prefix, and a relabelled console made it
//    attach to the wrong window.
// Compiled by Windows PowerShell's Add-Type, so this is C# 5.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace SpectreMerged {
    public static class TestWindowGuard {
        delegate bool EnumProc(IntPtr window, IntPtr parameter);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr parameter);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window, int command);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Rect rect);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SetWindowText(IntPtr window, string text);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int capacity);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int capacity);
        [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
        [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr window);
        [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
        [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
        [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
        [StructLayout(LayoutKind.Sequential)] struct Rect { public int Left, Top, Right, Bottom; }

        const int Park = -16000;            // far outside any monitor arrangement
        const int SW_HIDE = 0, SW_SHOWNOACTIVATE = 4;
        const uint SWP_NOSIZE = 0x0001, SWP_NOACTIVATE = 0x0010, SWP_ASYNCWINDOWPOS = 0x4000;
        const uint WM_SYSCOMMAND = 0x0112;
        static readonly IntPtr SC_MINIMIZE = new IntPtr(0xF020);
        static readonly IntPtr HWND_BOTTOM = new IntPtr(1);
        const string ConsoleClass = "ConsoleWindowClass";

        static volatile bool running;
        static Thread thread;
        static string executable;
        static volatile string label;
        static volatile int processId;
        static IntPtr lastOther = IntPtr.Zero;   // the window the person was last using
        static readonly object gate = new object();
        static readonly List<string> events = new List<string>();
        static readonly Stopwatch clock = new Stopwatch();
        static readonly Dictionary<IntPtr, long> askedToMinimize = new Dictionary<IntPtr, long>();
        static readonly HashSet<IntPtr> seen = new HashSet<IntPtr>();

        // Counters the runner reports. FocusedMilliseconds is how long, in total, a
        // window of the test process was observed as the active window.
        public static int Moves, FocusTakes, WindowsSeen, ConsolesHidden, MinimizeRequests;
        public static long FocusedMilliseconds;

        public static int ProcessId { get { return processId; } }

        public static void Start(string executablePath, string windowLabel) {
            lock (gate) {
                if (running) return;
                executable = executablePath; label = String.IsNullOrEmpty(windowLabel) ? null : windowLabel; processId = 0; lastOther = IntPtr.Zero;
                Moves = 0; FocusTakes = 0; WindowsSeen = 0; ConsolesHidden = 0; MinimizeRequests = 0; FocusedMilliseconds = 0;
                askedToMinimize.Clear(); seen.Clear();
                lock (events) { events.Clear(); }
                clock.Restart();
                running = true;
                thread = new Thread(Run);
                thread.IsBackground = true;
                thread.Name = "TestWindowGuard";
                thread.Start();
            }
        }

        // Applied only to a window whose title already begins with "Spectre".
        public static void SetLabel(string windowLabel) { label = String.IsNullOrEmpty(windowLabel) ? null : windowLabel; }

        public static void Stop() {
            lock (gate) { running = false; }
            Thread t = thread;
            if (t != null) t.Join(2000);
        }

        public static string[] Events() { lock (events) { return events.ToArray(); } }

        static void Note(string text) {
            lock (events) { if (events.Count < 120) events.Add(String.Format("{0,8:0.00}s {1}", clock.Elapsed.TotalSeconds, text)); }
        }

        static int FindProcess() {
            string name = System.IO.Path.GetFileNameWithoutExtension(executable);
            foreach (Process p in Process.GetProcessesByName(name)) {
                try {
                    if (String.Equals(p.MainModule.FileName, executable, StringComparison.OrdinalIgnoreCase)) return p.Id;
                } catch (Exception) {
                } finally { p.Dispose(); }
            }
            return 0;
        }

        static bool Alive(int id) {
            try { using (Process p = Process.GetProcessById(id)) { return !p.HasExited; } }
            catch (Exception) { return false; }
        }

        static void Run() {
            int sinceCheck = 0;
            Stopwatch sweep = Stopwatch.StartNew();
            while (running) {
                try {
                    if (processId == 0) {
                        processId = FindProcess();
                        if (processId != 0) Note("test process " + processId + " found");
                        else { Thread.Sleep(120); continue; }
                    }
                    if (++sinceCheck >= 40) {
                        sinceCheck = 0;
                        if (!Alive(processId)) { Note("test process " + processId + " ended"); processId = 0; continue; }
                    }
                    long since = sweep.ElapsedMilliseconds; sweep.Restart();
                    Sweep((uint)processId, Math.Min(since, 250));
                } catch (Exception e) { Note("guard error: " + e.Message); }
                Thread.Sleep(40);
            }
        }

        static string Text(IntPtr window, bool className) {
            StringBuilder text = new StringBuilder(160);
            if (className) GetClassName(window, text, text.Capacity); else GetWindowText(window, text, text.Capacity);
            return text.ToString();
        }

        // Ordinary windows only. No input is generated: the guard joins the window's
        // input queue for the moment it takes to activate the other window.
        static bool GiveFocusBack(IntPtr window, uint windowThread) {
            IntPtr target = lastOther != IntPtr.Zero && IsWindow(lastOther) && IsWindowVisible(lastOther) && !IsIconic(lastOther) ? lastOther : GetShellWindow();
            if (target == IntPtr.Zero) return false;
            uint me = GetCurrentThreadId();
            bool attached = AttachThreadInput(me, windowThread, true);
            try { SetForegroundWindow(target); }
            finally { if (attached) AttachThreadInput(me, windowThread, false); }
            return GetForegroundWindow() != window;
        }

        // Asks a window to minimize itself, at most every 600 ms. Done by the
        // window's own thread, this is what makes Windows activate another window.
        static void AskToMinimize(IntPtr window, string what) {
            long now = clock.ElapsedMilliseconds, last;
            if (askedToMinimize.TryGetValue(window, out last) && now - last < 600) return;
            askedToMinimize[window] = now;
            MinimizeRequests++;
            PostMessage(window, WM_SYSCOMMAND, SC_MINIMIZE, IntPtr.Zero);
            Note(what + " held the foreground: asked to minimize itself");
        }

        static void Sweep(uint target, long elapsed) {
            IntPtr foreground = GetForegroundWindow();
            if (foreground != IntPtr.Zero) {
                uint foregroundOwner;
                GetWindowThreadProcessId(foreground, out foregroundOwner);
                if (foregroundOwner != target) lastOther = foreground;
            }
            EnumWindows(delegate(IntPtr window, IntPtr parameter) {
                uint owner;
                uint windowThread = GetWindowThreadProcessId(window, out owner);
                if (owner != target || !IsWindowVisible(window)) return true;
                Rect rect;
                if (!GetWindowRect(window, out rect)) return true;
                string type = Text(window, true);
                bool active = window == foreground;
                if (seen.Add(window)) {
                    WindowsSeen++;
                    Note(String.Format("new window \"{0}\" class {1} at {2},{3} ({4}x{5}){6}", Text(window, false), type, rect.Left, rect.Top, rect.Right - rect.Left, rect.Bottom - rect.Top, active ? ", active" : ""));
                }
                if (active) { if (elapsed > 0) FocusedMilliseconds += elapsed; }
                if (type == ConsoleClass) {
                    // The client's log console: not needed on screen at all.
                    if (active) { FocusTakes++; AskToMinimize(window, "log console"); }
                    else { ShowWindowAsync(window, SW_HIDE); ConsolesHidden++; Note("log console hidden"); }
                    return true;
                }
                bool parked = rect.Left <= Park + 4000 && rect.Top <= Park + 4000;
                if (active) {
                    FocusTakes++;
                    if (!parked) { SetWindowPos(window, HWND_BOTTOM, Park, Park, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS); Moves++; }
                    // The calls below can themselves wait on a busy window thread; count that time too.
                    Stopwatch held = Stopwatch.StartNew();
                    if (GiveFocusBack(window, windowThread)) Note("window was active: focus handed back");
                    else AskToMinimize(window, "window");
                    FocusedMilliseconds += held.ElapsedMilliseconds;
                } else if (IsIconic(window)) {
                    // Minimized (by the request above, or by itself): bring it back off screen, not activated.
                    ShowWindowAsync(window, SW_SHOWNOACTIVATE);
                    Moves++;
                } else if (!parked) {
                    SetWindowPos(window, HWND_BOTTOM, Park, Park, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS);
                    Moves++;
                }
                string wanted = label;
                // Windows PowerShell passes $null for a string as an empty string, which once
                // blanked the game window's title; an empty label means no label.
                if (!String.IsNullOrEmpty(wanted)) {
                    string title = Text(window, false);
                    if (title.StartsWith("Spectre", StringComparison.Ordinal) && title != wanted) SetWindowText(window, wanted);
                }
                return true;
            }, IntPtr.Zero);
        }
    }

    public static class Desktop {
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Bounds rect);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
        [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref MonitorInfo info);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int capacity);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
        [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput info);
        [StructLayout(LayoutKind.Sequential)] struct Bounds { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential)] struct MonitorInfo { public int Size; public Bounds Monitor; public Bounds Work; public uint Flags; }
        [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint Size; public uint Time; }

        // The process whose window covers a whole monitor in the foreground (a
        // game or a full-screen video), or null. An unattended session is not
        // started on top of one.
        public static string FullScreenForeground() {
            IntPtr window = GetForegroundWindow();
            if (window == IntPtr.Zero) return null;
            StringBuilder name = new StringBuilder(64);
            GetClassName(window, name, name.Capacity);
            string type = name.ToString();
            if (type == "Progman" || type == "WorkerW" || type == "Shell_TrayWnd") return null;
            Bounds rect;
            if (!GetWindowRect(window, out rect)) return null;
            MonitorInfo info = new MonitorInfo();
            info.Size = Marshal.SizeOf(typeof(MonitorInfo));
            if (!GetMonitorInfo(MonitorFromWindow(window, 2), ref info)) return null;
            if (rect.Left > info.Monitor.Left || rect.Top > info.Monitor.Top || rect.Right < info.Monitor.Right || rect.Bottom < info.Monitor.Bottom) return null;
            uint owner;
            GetWindowThreadProcessId(window, out owner);
            try { using (Process p = Process.GetProcessById((int)owner)) { return p.ProcessName; } }
            catch (Exception) { return "unknown"; }
        }

        // The name of the process whose window is in the foreground.
        public static string ForegroundProcess() {
            IntPtr window = GetForegroundWindow();
            if (window == IntPtr.Zero) return "(none)";
            uint owner;
            GetWindowThreadProcessId(window, out owner);
            try { using (Process p = Process.GetProcessById((int)owner)) { return p.ProcessName; } }
            catch (Exception) { return "unknown"; }
        }

        // Seconds since the person last used the keyboard or mouse.
        public static double IdleSeconds() {
            LastInput info = new LastInput();
            info.Size = (uint)Marshal.SizeOf(typeof(LastInput));
            if (!GetLastInputInfo(ref info)) return -1;
            return unchecked((uint)Environment.TickCount - info.Time) / 1000.0;
        }
    }
}
