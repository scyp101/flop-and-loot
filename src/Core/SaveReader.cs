using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Enums;
using lib.remnant2.analyzer.Model;
using lib.remnant2.analyzer.Model.Prism;
using lib.remnant2.saves.Model;
using lib.remnant2.saves.Model.Parts;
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
        // Feeding a fragment to a prism takes it out of the bag, but the player did find it.
        List<string> fed = c.Profile.Prisms.SelectMany(x => x.Feed).Select(x => FragmentId(x.LootItem)).OfType<string>().Distinct().ToList();
        List<string> obtained = c.Profile.Inventory
            .Select(x => IdByClass.Value.GetValueOrDefault(ClassName(x.ProfileId)))
            .OfType<string>().Concat(fed).Distinct().ToList();
        Dictionary<string, int> levels = [], fragments = [];
        foreach (InventoryItem item in c.Profile.Inventory)
            if (IdByClass.Value.GetValueOrDefault(ClassName(item.ProfileId)) is { } id)
            {
                if (id.StartsWith("Archetype_")) levels[id] = item.Level ?? 0;
                if (id.StartsWith("RelicFragment_")) fragments[id] = Math.Max(fragments.GetValueOrDefault(id), item.Level ?? 0);
            }
        List<RollState> rolls = [ReadRoll("Campaign", c.Save.Campaign, LitStones(c, "Quest_Campaign"))];
        if (c.Save.Adventure != null) rolls.Add(ReadRoll("Adventure", c.Save.Adventure, LitStones(c, "Quest_AdventureMode")));
        string name = string.Join(" / ", new[] { c.Profile.Archetype, c.Profile.SecondaryArchetype }.Where(x => !string.IsNullOrEmpty(x)));
        return new CharacterState(name.Length == 0 ? $"Character {c.Index + 1}" : name, c.Profile.IsHardcore, obtained, levels, Requirements.Has(c), Requirements.Progress(c),
            c.ActiveWorldSlot == WorldSlot.Adventure ? "Adventure" : "Campaign", rolls, c.Index, Loadouts(c.Profile),
            fragments, fed, c.Profile.Prisms.SelectMany(PrismGear).ToList(), Passed(c), Requirements.Unlocks(c), Worn(c.Profile),
            c.Profile.Prisms.Where(x => IdByClass.Value.ContainsKey(ClassName(x.Item.ProfileId))).Select(x => Prisms.Read(x, IdByClass.Value[ClassName(x.Item.ProfileId)])).ToList(),
            c.Save.ThaenFruit is { } t ? new Tree(t.GrowthStage, t.HasFruit, t.PickedCount, t.Timestamp) : null, Facts.Read(c, IdByClass.Value));
    }

    /// <summary>
    /// The game counts for every random event how often it was not in a roll since it last came up. A high count seems to raise the chance,
    /// but that is not certain. Only events that give an item of the list are kept.
    /// </summary>
    private static Dictionary<string, int> Passed(Character c)
    {
        Dictionary<string, int> events = [], items = [];
        Property? count = c.WorldSaveFile?.SaveData.Objects.Select(x => x.Properties?.Lookup.GetValueOrDefault("QuestFailCount")).FirstOrDefault(x => x != null);
        foreach ((object key, object value) in (count?.Value as MapProperty)?.Values ?? [])
            if (value is int n && n > 0) events[$"{key}".Split('.')[^1]] = n;
        foreach (Dictionary<string, string> item in ItemDb.Db)
            if (events.TryGetValue(item.GetValueOrDefault("DropReference", ""), out int n) || events.TryGetValue("Quest_Event_" + item["Id"], out n))
                items[item["Id"]] = n;
        return items;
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
                    gear.AddRange(PrismGear(prism));
            }
            if (gear.Count > 0) all.Add(gear);
        }
        return all;
    }

    /// <summary>The gear worn right now, in the order of a saved loadout: a weapon comes before its mod and mutator. What sits on a piece of gear names that piece.</summary>
    private static List<Gear> Worn(Profile profile)
    {
        List<Gear> gear = [];
        void Add(InventoryItem item, string? id)
        {
            if (id == null) return;
            gear.Add(new Gear(id, item.Level ?? 0));
            if (profile.Prisms.FirstOrDefault(x => ClassName(x.Item.ProfileId) == ClassName(item.ProfileId)) is { } prism) gear.AddRange(PrismGear(prism));
        }
        foreach (InventoryItem item in profile.Inventory.Where(x => x.IsEquipped && (int)x.EquippedSlot != LastUsed).OrderBy(x => x.IsTrait).ThenBy(x => (int)x.EquippedSlot is >= 21 and <= 22 ? -1 : 0).ThenBy(x => (int)x.EquippedSlot))
        {
            string? id = IdByClass.Value.GetValueOrDefault(ClassName(item.ProfileId));
            Add(item, id?.StartsWith("Engram_") == true ? "Archetype_" + id["Engram_".Length..] : id);
            if (item.Id != null && !item.IsTrait)
                foreach (InventoryItem on in profile.Inventory.Where(x => x.EquippedModItemId == item.Id)) Add(on, IdByClass.Value.GetValueOrDefault(ClassName(on.ProfileId)));
        }
        return gear;
    }
    private const int LastUsed = 16;                                          // the consumable used last, which is not worn

    /// <summary>The World Stones a player has lit, as area and stone. Null when the save has them in a place we do not know.</summary>
    private static HashSet<(string, string)>? LitStones(Character c, string quest)
    {
        IEnumerable<Actor> Actors(string key) => c.WorldSaveFile?.SaveData.Objects.FirstOrDefault(x => $"{x.KeySelector}".StartsWith(key) && x.Properties?.Contains("Blob") == true)
            ?.Properties!["Blob"].Get<PersistenceContainer>().Actors.Select(x => x.Value) ?? [];
        PropertyBag? roll = Actors("/Game/Maps/Main.Main:").LastOrDefault(x => $"{x}".StartsWith(quest))?.Archive.Objects[0].Properties;
        if (roll?.Contains("ID") != true) return null;
        HashSet<(string, string)> lit = [];
        bool any = false;
        foreach (Actor zone in Actors($"/Game/Quest_{roll["ID"].Get<int>()}_Container.").Concat(Actors("/Game/Quest_2_Container.")))   // 2 is Ward 13
            if (zone.Archive.Objects[0] is { Name: "ZoneActor", Properties: { } area } && area.Contains("ZoneLinks") && area.Contains("Label"))
                foreach (PropertyBag link in area["ZoneLinks"].Get<ArrayStructProperty>().Items.OfType<PropertyBag>())
                    if (link["Type"].ToStringValue() == "EZoneLinkType::Waypoint" && link.Contains("IsActive"))
                    {
                        any = true;
                        if (link["IsActive"].Get<byte>() != 0) lit.Add((area["Label"].ToStringValue()!, link["Label"].ToStringValue()!));
                    }
        return any ? lit : null;
    }

    /// <summary>The bonuses on one prism. One that is newer than the item list is left out.</summary>
    private static List<Gear> PrismGear(PrismData prism)
    {
        List<Gear> gear = [];
        foreach (PrismSlot slot in prism.Slots)
            try { gear.Add(new Gear(slot.LootItem.As<PrismSlotLootItem>()?.Fragment ?? slot.LootItem.Id, slot.Level, slot.LootItem.Name)); }
            catch (InvalidOperationException) { }
        return gear;
    }

    private static string? FragmentId(LootItem? item)
    {
        try { return (item?.As<PrismSlotLootItem>()?.Fragment ?? item?.Id) is { } id && id.StartsWith("RelicFragment_") ? id : null; }
        catch (InvalidOperationException) { return null; }
    }

    private static RollState ReadRoll(string mode, RolledWorld world, HashSet<(string, string)>? lit)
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
            world.Zones.Count(x => x is { Finished: false, CompletesBiome: true }), Places(world, lit), Quests(world),
            world.BloodMoon is { } m ? new Moon(m.CurrentChance, Ever(m.LastTriggeredTime), Ever(m.LastCheckTime)) : null, world.Playtime is { } played ? Math.Round(played.TotalHours, 1) : null);

        static DateTime? Ever(DateTime x) => x.Year < 2000 ? null : x;
    }

    /// <summary>Every area in travel order. The parser writes "x2" behind a neighbor that has two ways in, which is no part of its name.</summary>
    private static List<Place> Places(RolledWorld world, HashSet<(string, string)>? lit) => world.AllZones.SelectMany(zone => zone.Locations.Select(x => new Place(
        x.Name, x.World, zone.Story,
        x.Connections.Select(y => System.Text.RegularExpressions.Regex.Replace(y, @" x\d+$", "")).Distinct().ToList(),
        x.WorldStones,
        x.LootGroups.Where(y => Spot.Kinds.Contains(y.Type) && y.Name != null).Select(y => new Spot(y.Type, y.Name!)).Distinct().ToList(),
        x.Vendors,
        Found(x.TraitBook, x.TraitBookLooted), Found(x.Simulacrum, x.SimulacrumLooted), x.Bloodmoon, lit == null ? null : x.WorldStones.Where(y => lit.Contains((x.Name, y))).Distinct().ToList()))).ToList();

    private static List<QuestItem> Quests(RolledWorld world)
    {
        IEnumerable<QuestItem> held = world.QuestInventory.Select(x => new QuestItem(QuestName(x.ProfileId), "", "held"));
        IEnumerable<QuestItem> placed = world.AllZones.SelectMany(x => x.Locations).SelectMany(x => x.LootedMarkers.Select(y => new QuestItem(QuestName(y.ProfileId), x.Name, y.IsLooted ? "done" : "open")));
        return held.Concat(placed).Where(x => x.Name != "").Distinct().ToList();
    }

    private static readonly Lazy<Dictionary<string, string>> QuestNames = new(() => ItemDb.Db.Where(x => x["Id"].StartsWith("Quest_Item") && x.ContainsKey("ProfileId"))
        .DistinctBy(x => ClassName(x["ProfileId"])).ToDictionary(x => ClassName(x["ProfileId"]), x => x.GetValueOrDefault("Name") ?? System.Text.RegularExpressions.Regex.Replace(x["Id"].Split('_')[^1], "(?<=[a-z])(?=[A-Z])", " ")));
    private static string QuestName(string? profileId) => profileId == null ? "" : QuestNames.Value.GetValueOrDefault(ClassName(profileId), "");

    private static string Found(bool there, bool taken) => !there ? "" : taken ? "done" : "open";

    private static Drop ToDrop(LootItemExtended item, string world, string place, string source) =>
        new(item.Id, world, place, source,
            item.IsLooted ? "done" : item.IsPrerequisiteMissing ? "blocked" : "open", item.HasRequiredMaterial, item.IsVendoredAccountAward);

    // "Location" and "dungeon" groups are the place itself, so only name the smaller spots inside it.
    private static string SourceName(LootGroup group) =>
        group.Type == "World Drop" ? "World drop" : group.Name ?? "";
}
