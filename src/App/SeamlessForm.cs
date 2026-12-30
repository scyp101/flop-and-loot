using System.Runtime.InteropServices;

namespace FlopAndLoot;

/// <summary>
/// A normal Windows window without the title bar, so the page reaches the top. Windows still draws the shadow and the
/// round corners, and still handles resizing, snapping with the Windows key and minimizing. The page draws the buttons.
/// </summary>
internal partial class SeamlessForm : Form
{
    private const int Edge = 5;                                               // height of the strip that resizes the window at the top

    protected SeamlessForm()
    {
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.FromArgb(0x5c, 0x0f, 0x1b);
        Padding = new Padding(0, Edge, 0, 0);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int dark = 1;
        _ = DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));         // DWMWA_USE_IMMERSIVE_DARK_MODE
        SetWindowPos(Handle, 0, 0, 0, 0, 0, 0x0037);                          // NOSIZE, NOMOVE, NOZORDER, NOACTIVATE, FRAMECHANGED
    }

    protected override void OnSizeChanged(EventArgs e)
    {
        Padding = new Padding(0, WindowState == FormWindowState.Maximized ? 0 : Edge, 0, 0);
        base.OnSizeChanged(e);
    }

    protected override void WndProc(ref Message m)
    {
        const int calcSize = 0x0083, hitTest = 0x0084;
        if (m.Msg == calcSize && m.WParam != 0)
        {
            int top = Marshal.ReadInt32(m.LParam, 4);                         // RECT.top of the whole window
            base.WndProc(ref m);
            // A maximized window hangs over the screen by the width of its frame, so keep that much out of sight.
            bool maximized = (GetWindowLong(Handle, -16) & 0x01000000) != 0;
            int dpi = GetDpiForWindow(Handle);
            Marshal.WriteInt32(m.LParam, 4, top + (maximized ? GetSystemMetricsForDpi(33, dpi) + GetSystemMetricsForDpi(92, dpi) : 0));
            return;
        }
        base.WndProc(ref m);
        if (m.Msg == hitTest && m.Result == 1 && WindowState == FormWindowState.Normal)
        {
            Point p = PointToClient(new Point((short)(m.LParam.ToInt64() & 0xffff), (short)(m.LParam.ToInt64() >> 16 & 0xffff)));
            if (p.Y < Edge) m.Result = p.X < 12 ? 13 : p.X > ClientSize.Width - 12 ? 14 : 12;   // top left, top right, top
        }
    }

    [LibraryImport("dwmapi.dll")] private static partial int DwmSetWindowAttribute(nint window, int attribute, ref int value, int size);
    [LibraryImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] private static partial bool SetWindowPos(nint window, nint after, int x, int y, int width, int height, uint flags);
    [LibraryImport("user32.dll", EntryPoint = "GetWindowLongW")] private static partial int GetWindowLong(nint window, int index);
    [LibraryImport("user32.dll")] private static partial int GetDpiForWindow(nint window);
    [LibraryImport("user32.dll")] private static partial int GetSystemMetricsForDpi(int index, int dpi);
}
