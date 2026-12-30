namespace FlopAndLoot;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        using Mutex one = new(true, Settings.Name, out bool first);
        if (!first) { MessageBox.Show($"{Settings.Title} is already open.", Settings.Title); return; }
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}
