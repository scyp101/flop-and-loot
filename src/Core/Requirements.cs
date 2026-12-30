using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Model;

namespace FlopAndLoot.Core;

/// <summary>
/// Works out which items of a map are blocked for a player who does not own that map. The save parser can only do
/// this for the owner, because it needs both save files. This does it from the short lists in a party file, by the
/// same rules (Analyzer.CheckPrerequisites and CustomScripts in lib.remnant2.analyzer). The tests compare the two.
/// </summary>
public static class Requirements
{
    private const string ShardId = "/Game/World_Base/Items/Materials/LumeniteCrystal/Material_CorruptedShard.Material_CorruptedShard_C";
    private const string TrinityId = "/Game/World_DLC2/Quests/Quest_Story_DLC2/Items/Quest_Hidden_Item_Trinity_Counter.Quest_Hidden_Item_Trinity_Counter_C";
    private const string Shards = "10 corrupted shards", Trinity2 = "2 trinity steps", Trinity3 = "3 trinity steps", Memento = "Quest_Item_Story_DwellsItem";

    private static readonly Dictionary<string, Dictionary<string, string>> Items = ItemDb.Db.ToDictionary(x => x["Id"]);

    /// <summary>Every id that some requirement asks for.</summary>
    private static readonly HashSet<string> Asked = Items.Values.Where(x => x.ContainsKey("Prerequisite")).SelectMany(x => Words(x["Prerequisite"]))
        .Append(Memento).ToHashSet().SelectMany(x => Items[x]["Type"] == "award" ? Challenges(x).Append(x) : [x]).ToHashSet();

    /// <summary>Challenges that count finished worlds. Here the player's own progress matters, not the map alone.</summary>
    private static readonly HashSet<string> Counted = Asked.Where(x => IsObjective(x) && Items[x].TryGetValue("Name", out string? name) && (name.EndsWith(" Biomes") || name.EndsWith(" World Bosses"))).ToHashSet();

    private static readonly HashSet<string> Known = [.. Asked, Shards, Trinity2, Trinity3];

    public static bool IsKnown(string id) => Known.Contains(id);

    /// <summary>What a character already has, out of everything that requirements ask for.</summary>
    public static List<string> Has(Character c)
    {
        List<string> has = Held(c.Profile.Inventory);
        has.AddRange(c.ParentDataset.AccountAwards.Where(Asked.Contains));
        has.AddRange(Asked.Where(x => IsObjective(x) && c.Profile.IsObjectiveAchieved(x)));
        if (c.Profile.Inventory.Any(x => x.ProfileId == ShardId && x.Quantity >= 10)) has.Add(Shards);
        int steps = c.Profile.Inventory.Where(x => x.ProfileId == TrinityId).Select(x => x.Quantity ?? 1).FirstOrDefault();
        if (steps >= 2) has.Add(Trinity2);
        if (steps >= 3) has.Add(Trinity3);
        return has.Distinct().ToList();
    }

    public static Dictionary<string, int> Progress(Character c) =>
        Counted.ToDictionary(x => x, x => c.Profile.Objectives.Find(y => y.Id == x)?.Progress ?? 0);

    public static List<string> QuestItems(RolledWorld world) => Held(world.QuestInventory);

    public static List<string> Challenges(RolledWorld world) => Asked.Where(x => IsObjective(x) && !Counted.Contains(x) && world.CanGetChallenge(x)).ToList();

    /// <summary>The items of a map that this player cannot get yet, because something they need is missing.</summary>
    public static List<string> Blocked(RollState map, CharacterState player)
    {
        HashSet<string> mine = [.. player.Has], held = [.. map.QuestItems], challenges = [.. map.Challenges];
        HashSet<string> there = map.Drops.Where(x => x.World != "Anywhere" && x.State != "done").Select(x => x.Item).ToHashSet();
        Dictionary<string, bool> known = [];

        bool Finish(string id) => mine.Contains(id) || (Counted.Contains(id)
            ? player.Progress.GetValueOrDefault(id) + map.BiomesLeft >= int.Parse(Items[id]["ChallengeCount"])
            : challenges.Contains(id));
        bool Owned(string id) => mine.Contains(id) || held.Contains(id);

        bool Special(string id) => id switch
        {
            // The ritualist set must be there before the ring can be reached.
            "Ring_BandOfTheFanatic" => Test(Items[id]["Prerequisite"], Owned),
            // One map gives only one of the two sigils, so the other one must be there already.
            "Amulet_OneTrueKingSigil" => Owned("Ring_FaelinsSigil") || Owned("Ring_FaerinsSigil"),
            "Amulet_EchoOfTheForest" => mine.Contains(Trinity3) || mine.Contains(Trinity2) && (held.Contains(Memento) || there.Contains(Memento)),
            _ => !id.StartsWith("Weapon_Corrupted") || mine.Contains(Shards),
        };

        bool Can(string id)
        {
            if (Owned(id)) return true;
            string type = Items[id]["Type"];
            if (type == "award") return Challenges(id).All(Finish);
            if (IsObjective(id)) return Finish(id);
            return there.Contains(id) && Free(id);
        }

        bool Free(string id)
        {
            if (known.TryGetValue(id, out bool free)) return free;
            known[id] = false;                                                // stops a loop, should the list ever hold one
            return known[id] = Special(id) && (!Items[id].TryGetValue("Prerequisite", out string? rule) || Test(rule, Can));
        }

        return map.Drops.Where(x => x.World != "Anywhere" && x.State != "done" && !x.Personal).Select(x => x.Item).Distinct().Where(x => Items.ContainsKey(x) && !Free(x)).ToList();
    }

    /// <summary>"a, b | c" means (a and b) or c.</summary>
    private static bool Test(string rule, Func<string, bool> check) =>
        rule.Split('|').Any(x => x.Split(',').All(y => check(y.Trim())));

    private static IEnumerable<string> Words(string rule) => rule.Split('|', ',').Select(x => x.Trim());

    private static string[] Challenges(string award) => Items[award]["Challenge"].Split(',').Select(x => x.Trim()).ToArray();

    private static bool IsObjective(string id) => Items[id]["Type"] is "challenge" or "achievement";

    private static List<string> Held(IEnumerable<InventoryItem> inventory)
    {
        HashSet<string> paths = inventory.Where(x => x.Quantity is null or > 0).Select(x => x.ProfileId.ToLowerInvariant()).ToHashSet();
        return Asked.Where(x => Items[x].TryGetValue("ProfileId", out string? path) && paths.Contains(path.ToLowerInvariant())).ToList();
    }
}
