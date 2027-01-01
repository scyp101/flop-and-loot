using System.Text.Json;

namespace FlopAndLoot;

/// <summary>What the app itself has to remember. The page keeps its own settings.</summary>
internal class Settings
{
    // A debug build has its own name and settings, so it can run next to an installed copy.
#if DEBUG
    public const string Name = "FlopAndLootDev", Title = "Flop & Loot Dev";
#else
    public const string Name = "FlopAndLoot", Title = "Flop & Loot";
#endif
    /// <summary>Where backups go unless the player picks a folder. Null for the usual place. Only a debug build can be told otherwise.</summary>
#if DEBUG
    public static readonly string? Backups = Environment.GetEnvironmentVariable("FLOP_AND_LOOT_BACKUPS");
#else
    public static readonly string? Backups = null;
#endif
    public static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Name);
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
        Core.FileActions.WriteText(FilePath, JsonSerializer.Serialize(this));
    }
}
