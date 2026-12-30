using System.Text.Json;

namespace FlopAndLoot;

/// <summary>What the app itself has to remember. The page keeps its own settings.</summary>
internal class Settings
{
    public static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FlopAndLoot");
    private static readonly string FilePath = Path.Combine(Home, "settings.json");

    public bool AutoUpdate { get; set; }
    /// <summary>The last version whose installer was started. It is not started by itself again, so a failing one cannot loop.</summary>
    public string? TriedUpdate { get; set; }
    public Rectangle? Window { get; set; }
    public bool Maximized { get; set; }

    public static Settings Load()
    {
        try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath)) ?? new(); }
        catch (Exception) { return new(); }
    }

    public void Save()
    {
        Directory.CreateDirectory(Home);
        File.WriteAllText(FilePath, JsonSerializer.Serialize(this));
    }
}
