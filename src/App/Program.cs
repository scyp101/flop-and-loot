namespace FlopAndLoot;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        using Mutex one = new(true, "FlopAndLoot", out bool first);
        if (!first) { MessageBox.Show("Flop & Loot is already open.", "Flop & Loot"); return; }
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}
