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

    /// <summary>The words for requirements the item list names badly or not at all.</summary>
    private static readonly Dictionary<string, string> Plain = new()
    {
        [Shards] = "10 Corrupted Shards", ["AccountAward_DefeatAllBosses"] = "Defeat every world boss and miniboss", ["AccountAward_DefeatXWorldBosses"] = "Defeat more world bosses",
        ["AccountAward_FlopDodge"] = "Flop 100 times", ["AccountAward_HighFiveTeamate"] = "High five a teammate", ["BCD29B16-4AD4F664-467B11B8-40B71EC6"] = "Revive more allies",
        ["1856B8B3-49AA2901-48AE90B8-B3C89533"] = "Die to bosses 10 times on Apocalypse", ["D627C628-4F497780-F6BC269E-A815E1FC"] = "Break 15 statues",
    };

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

    /// <summary>The save counts the broken statues, but the item list does not say how many are asked for. Revived allies are only marked as done.</summary>
    private static readonly Dictionary<string, int> Goals = new() { ["D627C628-4F497780-F6BC269E-A815E1FC"] = 15 };

    /// <summary>Every challenge that unlocks an item, with the items.</summary>
    private static readonly List<(string Id, List<string> Gives)> Unlocking = Items.Values
        .Where(x => x.ContainsKey("Prerequisite") && x["Type"] is not ("challenge" or "achievement" or "award"))
        .SelectMany(x => Words(x["Prerequisite"]).Where(y => Items.TryGetValue(y, out Dictionary<string, string>? i) && (IsObjective(y) || i["Type"] == "award" && i.ContainsKey("Challenge"))).Select(y => (Challenge: y, Item: x["Id"])))
        .GroupBy(x => x.Challenge).Select(x => (x.Key, x.Select(y => y.Item).Distinct().ToList())).ToList();

    /// <summary>How far a character is with each challenge that unlocks an item. Awards count for the whole account.</summary>
    public static List<Challenge> Unlocks(Character c) => Unlocking.Select(x =>
    {
        bool award = Items[x.Id]["Type"] == "award", shared = award && c.ParentDataset.AccountAwards.Contains(x.Id);
        string[] steps = award ? Challenges(x.Id) : [x.Id];
        int Count(string id) => c.Profile.Objectives.Find(y => y.Id == id)?.Progress ?? 0;
        if (steps.Length > 1)
        {
            List<string> left = steps.Where(y => !c.Profile.IsObjectiveAchieved(y)).Select(y => Items[y]["Name"]).ToList();
            return new Challenge(x.Id, steps.Length - left.Count, steps.Length, shared ? [] : left, x.Gives, shared && left.Count > 0);
        }
        int goal = GoalOf(steps[0]);
        int have = goal == 1 ? c.Profile.IsObjectiveAchieved(steps[0]) ? 1 : 0 : Math.Min(goal, Count(steps[0]));
        return new Challenge(x.Id, have, goal, [], x.Gives, shared && have < goal);
    }).ToList();

    /// <summary>Challenges out of a party file. Only known ones, with the goal, the steps and the items from our own list. Null for a file from before challenges.</summary>
    public static List<Challenge>? CheckUnlocks(IEnumerable<Challenge>? list) => list?.Where(x => x != null).Take(200).DistinctBy(x => x.Id).Join(Unlocking, x => x.Id, x => x.Id, (x, known) =>
    {
        string[] steps = Items[x.Id]["Type"] == "award" ? Challenges(x.Id) : [x.Id];
        HashSet<string> names = steps.Select(y => Items[y]["Name"]).ToHashSet();
        int goal = steps.Length > 1 ? steps.Length : GoalOf(steps[0]);
        return new Challenge(x.Id, Math.Clamp(x.Have, 0, goal), goal, steps.Length > 1 ? (x.Left ?? []).Where(y => y != null && names.Contains(y)).Distinct().ToList() : [], known.Gives, x.Shared);
    }).ToList();

    private static int GoalOf(string id) => Items[id].TryGetValue("ChallengeCount", out string? n) ? int.Parse(n) : Goals.GetValueOrDefault(id, 1);

    public static List<string> QuestItems(RolledWorld world) => Held(world.QuestInventory);

    public static List<string> Challenges(RolledWorld world) => Asked.Where(x => IsObjective(x) && !Counted.Contains(x) && world.CanGetChallenge(x)).ToList();

    /// <summary>The items of a map that this player cannot get yet, because something they need is missing.</summary>
    public static List<string> Blocked(RollState map, CharacterState player) => [.. Missing(map, player).Keys];

    /// <summary>
    /// The same items, each with what is missing. The outer list holds alternatives, the inner list what one alternative still asks for:
    /// [[a, b], [c]] means "a and b, or c".
    /// </summary>
    public static Dictionary<string, List<List<Need>>> Missing(RollState map, CharacterState player)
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

        List<List<Need>> Lacks(string rule, Func<string, bool> check) =>
            rule.Split('|').Select(x => x.Split(',').Select(y => y.Trim()).Where(y => !check(y)).Select(Describe).ToList()).ToList();

        List<List<Need>> Why(string id)
        {
            if (!Special(id)) return id switch
            {
                "Ring_BandOfTheFanatic" => Lacks(Items[id]["Prerequisite"], Owned),
                "Amulet_OneTrueKingSigil" => [[Describe("Ring_FaelinsSigil")], [Describe("Ring_FaerinsSigil")]],
                "Amulet_EchoOfTheForest" => [[Describe(Memento)]],
                _ => [[Describe(Shards)]],
            };
            return Lacks(Items[id]["Prerequisite"], Can);
        }

        // "Any time" items are the same for every player. The other items without a place are ready to craft for one player only.
        return map.Drops.Where(x => (x.World != "Anywhere" || x.Place == AnyTime) && x.State != "done" && !x.Personal)
            .Select(x => x.Item).Distinct().Where(x => Items.ContainsKey(x) && !Free(x)).ToDictionary(x => x, Why);
    }

    /// <summary>
    /// The character with open and blocked worked out again. Of a rule like "a or b" the parser only looks at a,
    /// so it calls items blocked that the player can get with b.
    /// </summary>
    public static CharacterState Correct(CharacterState c) => c with
    {
        Rolls = c.Rolls.Select(map =>
        {
            Dictionary<string, List<List<Need>>> missing = Missing(map, c);
            return map with { Drops = map.Drops.Select(d => d.State == "blocked" && HasAlternatives(d.Item) && !missing.ContainsKey(d.Item) ? d with { State = "open" } : d).ToList() };
        }).ToList(),
    };

    public static bool HasAlternatives(string id) => Items.TryGetValue(id, out Dictionary<string, string>? item) && item.GetValueOrDefault("Prerequisite", "").Contains('|');

    public const string AnyTime = "Any time";

    /// <summary>What a requirement is called, for the player to read.</summary>
    private static Need Describe(string id)
    {
        if (Plain.TryGetValue(id, out string? text)) return new Need(id, text);
        string name = Items[id].GetValueOrDefault("Name", id).Replace('\uFFFD', '\'').Split(" - ")[0];
        if (name.StartsWith("Finish Campaign (")) name = $"Finish the campaign on {name["Finish Campaign (".Length..^1]}";
        return new Need(id, name);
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
