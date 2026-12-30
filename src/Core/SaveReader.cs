using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Enums;
using lib.remnant2.analyzer.Model;
using lib.remnant2.analyzer.Model.Prism;
using lib.remnant2.saves.Model;
using lib.remnant2.saves.Model.Properties;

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
        return index == null ? [] : XboxIndex.Files(index);
    }

    /// <summary>Reads a save. With asParsed, open and blocked stay exactly as the parser says, which only the tests want.</summary>
    public static SaveState Read(string folder, bool asParsed = false)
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
            (List<Character> found, int playing, List<int> unread) = Characters(copy);
            DateTime savedAt = files.Values.Select(File.GetLastWriteTime).Max();
            return new SaveState(savedAt, Math.Max(found.FindIndex(x => x.Index == playing), 0), found.Select(ReadCharacter).Select(x => asParsed ? x : Requirements.Correct(x)).ToList(), unread);
        }
        finally { Directory.Delete(copy, true); }
    }

    /// <summary>
    /// All characters of a save. The parser gives up on the whole save when one character is not finished, for example when the
    /// player left before choosing an archetype. Then each character is read by itself, and only the ones that fail are left out.
    /// </summary>
    private static (List<Character> Found, int Playing, List<int> Unread) Characters(string copy)
    {
        try
        {
            Dataset all = Analyzer.Analyze(copy);
            if (all.Characters.Count > 0) return (all.Characters, all.ActiveCharacterIndex, []);
        }
        catch (Exception e) when (e is not (IOException or OutOfMemoryException)) { }

        string profile = Path.Combine(copy, "profile.sav");
        byte[] original = File.ReadAllBytes(profile);
        List<Character> found = [];
        List<int> unread = [];
        int playing = 0;
        Exception? reason = null;
        for (int slot = 0; ; slot++)
        {
            SaveFile save = SaveFile.Read(original);
            List<ObjectProperty> slots = ((ArrayProperty)save.SaveData.Objects[0].Properties!.Lookup["Characters"].Value!).Items.Cast<ObjectProperty>().ToList();
            if (slot >= slots.Count) break;
            if (slots[slot].ClassName == null) continue;
            for (int other = 0; other < slots.Count; other++)
                if (other != slot) slots[other].ObjectIndex = -1;             // an empty place, in this temporary copy only
            SaveFile.Write(profile, save);
            try
            {
                Dataset one = Analyzer.Analyze(copy);
                playing = one.ActiveCharacterIndex;
                if (one.Characters.Count == 0) unread.Add(slot);
                found.AddRange(one.Characters);
            }
            catch (Exception e) when (e is not (IOException or OutOfMemoryException)) { reason = e; unread.Add(slot); }
        }
        if (found.Count == 0) throw new InvalidDataException("There is no character in this save that has started the game yet.", reason);
        return (found, playing, unread);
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
            c.ActiveWorldSlot == WorldSlot.Adventure ? "Adventure" : "Campaign", rolls, c.Index, Loadouts(c.Profile));
    }

    /// <summary>The loadouts saved in the game. They keep the level a fragment had back then, so its level comes from the inventory.</summary>
    private static List<List<Gear>> Loadouts(Profile profile)
    {
        List<List<Gear>> all = [];
        foreach (List<LoadoutRecord> loadout in profile.Loadouts ?? [])
        {
            List<Gear> gear = [];
            foreach (LoadoutRecord part in loadout)
            {
                if (string.IsNullOrEmpty(part.Id) || !IdByClass.Value.TryGetValue(ClassName(part.Id), out string? id)) continue;
                int level = id.StartsWith("RelicFragment_") ? profile.Inventory.Where(x => ClassName(x.ProfileId) == ClassName(part.Id)).Max(x => (int?)x.Level) ?? part.Level : part.Level;
                gear.Add(new Gear(id, level));
                if (profile.Prisms.FirstOrDefault(x => ClassName(x.Item.ProfileId) == ClassName(part.Id)) is { } prism)
                    foreach (PrismSlot slot in prism.Slots)
                    {
                        try { gear.Add(new Gear(slot.LootItem.As<PrismSlotLootItem>()?.Fragment ?? slot.LootItem.Id, slot.Level, slot.LootItem.Name)); }
                        catch (InvalidOperationException) { }                 // a bonus that is newer than the item list
                    }
            }
            if (gear.Count > 0) all.Add(gear);
        }
        return all;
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
                drops.Add(ToDrop(item, "Anywhere", group.Type == "Craftable" ? "Ready to craft" : Requirements.AnyTime, ""));

        string? stone = world.RespawnPoint?.Name;
        string? current = stone == null ? null : world.AllZones.SelectMany(x => x.Locations)
            .FirstOrDefault(x => x.Name == stone || x.WorldStones.Contains(stone))?.Name;
        return new RollState(mode, world.Difficulty, current, drops, Requirements.QuestItems(world), Requirements.Challenges(world),
            world.Zones.Count(x => x is { Finished: false, CompletesBiome: true }), Places(world));
    }

    /// <summary>Every area in travel order. The parser writes "x2" behind a neighbor that has two ways in, which is no part of its name.</summary>
    private static List<Place> Places(RolledWorld world) => world.AllZones.SelectMany(zone => zone.Locations.Select(x => new Place(
        x.Name, x.World, zone.Story,
        x.Connections.Select(y => System.Text.RegularExpressions.Regex.Replace(y, @" x\d+$", "")).Distinct().ToList(),
        x.WorldStones,
        x.LootGroups.Where(y => Spot.Kinds.Contains(y.Type) && y.Name != null).Select(y => new Spot(y.Type, y.Name!)).Distinct().ToList(),
        x.Vendors,
        Found(x.TraitBook, x.TraitBookLooted), Found(x.Simulacrum, x.SimulacrumLooted), x.Bloodmoon))).ToList();

    private static string Found(bool there, bool taken) => !there ? "" : taken ? "done" : "open";

    private static Drop ToDrop(LootItemExtended item, string world, string place, string source) =>
        new(item.Id, world, place, source,
            item.IsLooted ? "done" : item.IsPrerequisiteMissing ? "blocked" : "open", item.HasRequiredMaterial, item.IsVendoredAccountAward);

    // "Location" and "dungeon" groups are the place itself, so only name the smaller spots inside it.
    private static string SourceName(LootGroup group) =>
        group.Type == "World Drop" ? "World drop" : group.Name ?? "";
}
