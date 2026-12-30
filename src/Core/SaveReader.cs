using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Enums;
using lib.remnant2.analyzer.Model;
using lib.remnant2.analyzer.SaveLocation;

namespace FlopAndLoot.Core;

/// <summary>Turns a Remnant 2 save folder into a <see cref="SaveState"/>. Only ever reads.</summary>
public static class SaveReader
{
    // Several item types share a class with something the list does not track, so ids are matched by class name.
    private static readonly Lazy<Dictionary<string, string>> IdByClass = new(() =>
    {
        Dictionary<string, string> map = new(StringComparer.OrdinalIgnoreCase);
        foreach (Dictionary<string, string> item in ItemDb.Db)
            if (item.TryGetValue("ProfileId", out string? path))
                map.TryAdd(ClassName(path), item["Id"]);
        return map;
    });

    public static string ClassName(string path) => path[(path.LastIndexOf('.') + 1)..];

    /// <summary>The Saved Games folder, which the player can move in Windows. Null where it is not set.</summary>
    public static string? SavedGames()
    {
        if (!OperatingSystem.IsWindows()) return null;
        object? path = Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
            "{4C5C32FF-BB9D-43B0-B5B4-2D72E54EAAA4}", null);
        return path is string s && s.Length > 0 ? Environment.ExpandEnvironmentVariables(s) : null;
    }

    /// <summary>
    /// The save files of a folder by plain name ("profile", "save_0"). Steam uses those names on disk. The Xbox app
    /// keeps the same files under generated names, one level below "wgs", and lists them in containers.index.
    /// </summary>
    public static Dictionary<string, string> FindFiles(string folder)
    {
        if (File.Exists(Path.Combine(folder, "profile.sav")))
            return Directory.GetFiles(folder, "*.sav").ToDictionary(x => Path.GetFileNameWithoutExtension(x).ToLowerInvariant());

        string? index = Directory.GetFiles(folder, "containers.index")
            .Concat(Directory.GetDirectories(folder).SelectMany(x => Directory.GetFiles(x, "containers.index")))
            .MaxBy(File.GetLastWriteTimeUtc);
        if (index == null) return [];

        Dictionary<string, string> files = [];
        using FileStream list = File.Open(index, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
        foreach (WgsContainerEntry entry in WgsContainersIndex.Read(list).Containers)
        {
            string place = Path.Combine(Path.GetDirectoryName(index)!, entry.ContainerFolder.ToString("N").ToUpperInvariant());
            using FileStream container = File.Open(Path.Combine(place, $"container.{entry.ContainerId}"), FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            WgsBlob? data = WgsContainer.Read(container).Blobs.FirstOrDefault(x => x.Name == "Data");
            if (data != null) files[entry.Filename.ToLowerInvariant()] = Path.Combine(place, data.WgsFilename.ToString("N").ToUpperInvariant());
        }
        return files;
    }

    public static SaveState Read(string folder)
    {
        Dictionary<string, string> files = FindFiles(folder);
        if (!files.ContainsKey("profile")) throw new FileNotFoundException("There is no Remnant 2 save in that folder.");
        // The parser wants plain names, and a private copy also means the game never waits on this app.
        string copy = Directory.CreateTempSubdirectory("flop-and-loot").FullName;
        try
        {
            foreach ((string name, string path) in files)
                if (name == "profile" || name.StartsWith("save_"))
                {
                    using FileStream from = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
                    using FileStream to = File.Create(Path.Combine(copy, name + ".sav"));
                    from.CopyTo(to);
                }
            Dataset data = Analyzer.Analyze(copy);
            int active = data.Characters.FindIndex(x => x.Index == data.ActiveCharacterIndex);
            DateTime savedAt = files.Values.Select(File.GetLastWriteTime).Max();
            return new SaveState(savedAt, Math.Max(active, 0), data.Characters.Select(ReadCharacter).ToList());
        }
        finally { Directory.Delete(copy, true); }
    }

    private static CharacterState ReadCharacter(Character c)
    {
        List<string> obtained = c.Profile.Inventory
            .Select(x => IdByClass.Value.GetValueOrDefault(ClassName(x.ProfileId)))
            .OfType<string>().Distinct().ToList();
        Dictionary<string, int> levels = [];
        foreach (InventoryItem item in c.Profile.Inventory)
            if (IdByClass.Value.GetValueOrDefault(ClassName(item.ProfileId)) is { } id && id.StartsWith("Archetype_"))
                levels[id] = item.Level ?? 0;
        List<RollState> rolls = [ReadRoll("Campaign", c.Save.Campaign)];
        if (c.Save.Adventure != null) rolls.Add(ReadRoll("Adventure", c.Save.Adventure));
        string name = string.Join(" / ", new[] { c.Profile.Archetype, c.Profile.SecondaryArchetype }.Where(x => !string.IsNullOrEmpty(x)));
        return new CharacterState(name.Length == 0 ? $"Character {c.Index + 1}" : name, c.Profile.IsHardcore, obtained, levels, Requirements.Has(c), Requirements.Progress(c),
            c.ActiveWorldSlot == WorldSlot.Adventure ? "Adventure" : "Campaign", rolls);
    }

    private static RollState ReadRoll(string mode, RolledWorld world)
    {
        List<Drop> drops = [];
        foreach (Zone zone in world.AllZones)
            foreach (Location place in zone.Locations)
                foreach (LootGroup group in place.LootGroups)
                    foreach (LootItemExtended item in group.Items)
                        drops.Add(ToDrop(item, place.World, place.Name, SourceName(group)));
        foreach (LootGroup group in world.AdditionalItems)
            foreach (LootItemExtended item in group.Items)
                drops.Add(ToDrop(item, "Anywhere", group.Type == "Craftable" ? "Ready to craft" : "Any time", ""));

        string? stone = world.RespawnPoint?.Name;
        string? current = stone == null ? null : world.AllZones.SelectMany(x => x.Locations)
            .FirstOrDefault(x => x.Name == stone || x.WorldStones.Contains(stone))?.Name;
        return new RollState(mode, world.Difficulty, current, drops, Requirements.QuestItems(world), Requirements.Challenges(world),
            world.Zones.Count(x => x is { Finished: false, CompletesBiome: true }));
    }

    private static Drop ToDrop(LootItemExtended item, string world, string place, string source) =>
        new(item.Id, world, place, source,
            item.IsLooted ? "done" : item.IsPrerequisiteMissing ? "blocked" : "open", item.HasRequiredMaterial, item.IsVendoredAccountAward);

    // "Location" and "dungeon" groups are the place itself, so only name the smaller spots inside it.
    private static string SourceName(LootGroup group) =>
        group.Type == "World Drop" ? "World drop" : group.Name ?? "";
}
