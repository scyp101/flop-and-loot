using System.Text.RegularExpressions;
using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Model;

namespace FlopAndLoot.Core;

/// <summary>
/// What the save says about a character besides the collection. TraitPoints, PowerLevel and ItemLevel are -1 when the save has none.
/// Hours is the time played with this character. Bag holds the consumables with their count, Materials what vendors take, by item class,
/// Levels the level of each weapon, mod and mutator, Cass what Cass has for sale, Log every quest and event, finished or not. It never goes into a party file.
/// </summary>
public record Facts(int TraitPoints, int PowerLevel, int ItemLevel, double Hours, Dictionary<string, int> Bag, List<Material> Materials, Dictionary<string, int> Levels, List<string> Cass, List<Finished> Log, List<Feat> Feats)
{
    private static readonly string[] Upgraded = ["Weapon_", "MetaGem_"], Usable = ["Consumable_"];
    private static readonly Dictionary<string, string> Names = new() { ["Material_Scraps"] = "Scrap", ["Material_ShinningEssenceEcho"] = "Shining Essence Echo" };
    private static readonly Dictionary<string, string> Worlds = new() { ["World_Fae"] = "Losomn", ["World_DLC1"] = "Losomn", ["World_Jungle"] = "Yaesha", ["World_DLC2"] = "Yaesha", ["World_Nerud"] = "N'Erud", ["World_DLC3"] = "N'Erud", ["World_Labyrinth"] = "Labyrinth", ["World_Root"] = "Root Earth" };

    public static Facts Read(Character c, IReadOnlyDictionary<string, string> idByClass)
    {
        Dictionary<string, int> bag = [], levels = [];
        List<Material> materials = [];
        foreach (InventoryItem item in c.Profile.Inventory)
        {
            string type = SaveReader.ClassName(item.ProfileId);
            if (idByClass.TryGetValue(type, out string? id))
            {
                // An item without a count is a single one. A count of 0 is a used-up one that stays in the list.
                if (Usable.Any(id.StartsWith)) bag[id] = bag.GetValueOrDefault(id) + (item.Quantity ?? 1);
                if (Upgraded.Any(id.StartsWith) && item.Level > 0) levels[id] = Math.Max(levels.GetValueOrDefault(id), item.Level.Value);
            }
            if (type.StartsWith("Material_") && !type.Contains("PrismaticStone") && !type.Contains("HiddenContainer") && (item.Quantity ?? 1) > 0)
            {
                string plain = type.EndsWith("_C") ? type[..^2] : type;
                materials.Add(new Material(Names.GetValueOrDefault(plain) ?? item.LootItem?.Name ?? Spaced(plain["Material_".Length..]), item.Quantity ?? 1));
            }
        }
        return new Facts(c.Profile.LastSavedTraitPoints, c.Profile.PowerLevel, c.Profile.ItemLevel, Math.Round(c.Save.Playtime?.TotalHours ?? 0, 1), bag, materials, levels,
            c.Save.CassShop.Select(x => idByClass.GetValueOrDefault(SaveReader.ClassName(x.Properties.GetValueOrDefault("ProfileId", "")))).OfType<string>().Distinct().ToList(), Quests(c, idByClass), Achievements(c));
    }

    /// <summary>
    /// The log of the game names a quest by its id, but only for worlds this character hosted. Boss Rush keeps its own entries, which say nothing about a story.
    /// A boss beaten in the session of someone else shows in two other places: the game counts a kill for 20 of them, and each boss drops
    /// a material of its own, which the player still holds or made a weapon or mod from.
    /// </summary>
    private static List<Finished> Quests(Character c, IReadOnlyDictionary<string, string> idByClass)
    {
        HashSet<string> done = c.Save.QuestCompletedLog.Select(x => "Quest_" + x).ToHashSet(), own = c.Profile.Inventory.Select(x => SaveReader.ClassName(x.ProfileId)).ToHashSet(), kills = c.Profile.Objectives.Where(x => x.Progress > 0).Select(x => x.Id).ToHashSet();
        bool Owned(Dictionary<string, string> x) => own.Contains(SaveReader.ClassName(x.GetValueOrDefault("ProfileId", "")));
        HashSet<string> beaten = Beaten(kills, own);
        // For the rest: an item that only drops there and that the player has.
        Dictionary<string, string> souvenirs = ItemDb.Db.Where(x => x.GetValueOrDefault("DropReference", "").StartsWith("Quest_") && !Starting.Contains(x["Id"]) && x.GetValueOrDefault("Type") != "challenge" && Owned(x))
            .Select(x => (Quest: x["DropReference"], Id: idByClass.GetValueOrDefault(SaveReader.ClassName(x["ProfileId"])))).Where(x => x.Id != null).GroupBy(x => x.Quest).ToDictionary(x => x.Key, x => x.First().Id!);
        return ItemDb.Db.Where(x => x.GetValueOrDefault("Type") == "quest" && !x["Id"].EndsWith("_BR") && x.GetValueOrDefault("Name") != null && Worlds.ContainsKey(x.GetValueOrDefault("World", "")))
            .Select(x => new Finished(Tidy(x["Name"]), Worlds[x["World"]], x.GetValueOrDefault("Subtype", ""), Tidy(x.GetValueOrDefault("EventLocation", "")), done.Contains(x["Id"]) || beaten.Contains(x["Id"]["Quest_".Length..]), !done.Contains(x["Id"]) && beaten.Contains(x["Id"]["Quest_".Length..]), souvenirs.GetValueOrDefault(x["Id"]["Quest_".Length..], ""))).Distinct().ToList();
    }

    /// <summary>Weapons that lie in a quest area, but that a new character of some archetype already has. So owning one does not say the player was there.
    /// In order: Alchemist, Engineer (three), Summoner, Ritualist (two). The other archetypes start with weapons that no quest area has.</summary>
    public static readonly HashSet<string> Starting = ["Weapon_BoneChopper", "Weapon_PulseRifle", "Weapon_RuptureCannon", "Weapon_AtomSmasher", "Weapon_Crossbow", "Weapon_Sparkfire", "Weapon_RitualistScythe"];

    /// <summary>The bosses that a kill count or a material of theirs says are beaten. Kills holds the ids of the counts, own the item classes the player has.</summary>
    public static HashSet<string> Beaten(IReadOnlySet<string> kills, IReadOnlySet<string> own)
    {
        HashSet<string> beaten = [];
        foreach (Dictionary<string, string> x in ItemDb.Db)
        {
            string from = x.GetValueOrDefault("DropReference", "");
            // The kill of the Fae King counts for Faelin or Faerin, so it does not say which one.
            if (x.GetValueOrDefault("Type") == "challenge" && x["Name"].EndsWith("Defeat All Bosses") && !from.Contains('|') && kills.Contains(x["Id"]))
                beaten.Add(from switch { "World_Labyrinth" => "Quest_Story_Labyrinth", "Quest_RootEarth_TowerBoss" => "Quest_Earth_TowerBoss", _ => from });
            // The Red Prince gives the material of Blood Draw when he is paid, so that one is no proof. His kill has a count of its own.
            if (x["Id"] != "Mod_BloodDraw" && x.TryGetValue("Material", out string? material) && Regex.IsMatch(from, "^Quest_(Mini)?[Bb]oss_\\w+$") && (own.Contains(SaveReader.ClassName(x.GetValueOrDefault("ProfileId", ""))) || own.Contains(material + "_C"))) beaten.Add(from);
        }
        return beaten;
    }
    private static string Tidy(string name) => name switch { "I am legend" => "I Am Legend", "Butchers Quarter" => "Butcher's Quarter", "Gwentdil The Unburnt" => "Gwendil: The Unburnt", _ => Regex.Replace(name, "[\u2019\uFFFD]", "'") };

    /// <summary>The save only lists achievements that were started, so the rest comes from the parser's list with a count of 0.</summary>
    private static List<Feat> Achievements(Character c)
    {
        Dictionary<string, int> have = c.Profile.Objectives.Where(x => x.Type == "achievement").GroupBy(x => x.Id).ToDictionary(x => x.Key, x => x.Max(y => y.Progress));
        return ItemDb.Db.Where(x => x.GetValueOrDefault("Type") == "achievement").Select(x =>
        {
            string[] parts = x["Name"].Split(" - ", 2);
            string text = parts.Length > 1 ? parts[1] : "";
            int goal = Regex.Match(text, @"\d[\d,]*") is { Success: true } m ? int.Parse(m.Value.Replace(",", "")) : 1;
            return new Feat(parts[0], text, Math.Clamp(have.GetValueOrDefault(x["Id"]), 0, goal), goal);
        }).ToList();
    }

    private static string Spaced(string name) => Regex.Replace(name, "(?<=[a-z])(?=[A-Z])", " ").Replace(" Of ", " of ");
}

/// <summary>A material or currency with its count.</summary>
public record Material(string Name, int Count);

/// <summary>A quest, boss or side dungeon. Done: finished at least once. Kind is the parser's word: story, boss, miniboss, dungeon or special. Place is where a boss stands. Elsewhere: done, but not in a world of this character. Item is one the player has from it.</summary>
public record Finished(string Name, string World, string Kind, string Place, bool Done, bool Elsewhere, string Item);

/// <summary>An achievement: Have of Goal is done. The game counts per character, Steam and Xbox for the account.</summary>
public record Feat(string Name, string Text, int Have, int Goal);
