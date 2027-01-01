using System.Diagnostics;
using lib.remnant2.analyzer;
using lib.remnant2.analyzer.Engine.PrismPath;
using lib.remnant2.analyzer.Enums;
using lib.remnant2.analyzer.Model;
using lib.remnant2.analyzer.Model.Prism;
using lib.remnant2.analyzer.Model.Prism.Plan;

namespace FlopAndLoot.Core;

/// <summary>A bonus on a prism, or a fragment that was fed to it. Row is the game's own name of the bonus.</summary>
public record Segment(string Row, int Level);

/// <summary>One prism of a character. Id is its item id. Level is what the game shows. Experience is stored and not used yet, Needed is the cost of the next level.
/// Seed decides every choice to come. Next is the choice the game will offer now, as far as nothing else is fed first.</summary>
public record PrismInfo(string Id, int Level, long Experience, long Needed, int Seed, List<Segment> Slots, List<Segment> Fed, List<string> Next);

/// <summary>Something a prism can hold. Kind is "single", "fusion" or "legendary". Id is the item id of the fragment, or "". Parts are the two rows a fusion is made of.</summary>
public record PrismPart(string Row, string Name, string Kind, string Id, List<string> Parts);

/// <summary>One level of a plan: feed these fragments first, then take Pick out of Offer. Slots is the prism after it.</summary>
public record PlanStep(int Level, List<string> Feed, List<string> Offer, string Pick, long Cost, List<Segment> Slots);

/// <summary>State is "complete", "partial" (time ran out, the steps still work), "slow" (time ran out with nothing found), "none" (nothing found), "goal" (no prism can be like that), "blocked"
/// (this prism cannot get there any more) or "new" (the game gave it no seed yet). Reason says why for "goal" and "blocked". Missing is for "none": with these fragments too, there is a way.</summary>
public record PrismPlanned(string State, string Reason, List<PlanStep> Steps, long Cost, int Rerolls, List<string> Missing);

/// <summary>Works out how to level a prism to the bonuses a player wants. The choices are not random: the seed in the save decides them.</summary>
public static class Prisms
{
    private const double Budget = 15_000;                                     // milliseconds

    public static readonly Lazy<List<PrismPart>> Parts = new(() =>
    [
        .. PrismRollTable.Rolls.Select(x => Part(x.RowName, x.IsFusion ? "fusion" : "single", x.IsFusion ? [x.FusionPart1 ?? "", x.FusionPart2 ?? ""] : [])),
        .. PrismRollTable.Legendary.Select(x => Part(x.RowName, "legendary", [])),
    ]);

    private static PrismPart Part(string row, string kind, List<string> parts)
    {
        LootItem? item = ItemDb.GetPrismItemByRowName(row);
        return new PrismPart(row, item?.Name ?? row, kind, kind == "single" ? item?.As<PrismSlotLootItem>()?.Fragment ?? "" : "", parts);
    }

    internal static PrismInfo Read(PrismData x, string id)
    {
        List<string> next = [];
        try { if (x.CurrentSeed != 0) next = x.NextRoll.Select(y => y.RowName).ToList(); }     // 0: the game has not set it up yet
        catch (Exception e) when (e is InvalidOperationException or KeyNotFoundException or ArgumentException) { }     // a bonus from a newer game version
        return new PrismInfo(id, x.DisplayLevel, (long)x.PendingExperience, (long)(x.ExperienceRequiredForNextLevel ?? 0), x.CurrentSeed,
            x.Slots.Select(y => new Segment(y.RowName, y.Level)).ToList(), x.Feed.Select(y => new Segment(y.RowName, y.FedLevel)).ToList(), next);
    }

    /// <summary>Fragments is the bag of the character, as item id and level.</summary>
    public static PrismPlanned Plan(PrismInfo prism, IReadOnlyDictionary<string, int> fragments, IReadOnlyList<string> goal, double budget = Budget)
    {
        PrismGoal wanted = new(goal.Distinct().ToList());
        if (goal.Count == 0) return Stop("goal", "Empty");
        if (SolverInputValidator.GoalFault(wanted) is { } fault) return Stop("goal", $"{fault.Reason}");
        if (prism.Seed == 0) return Stop("new", "");
        PrismState start = new()
        {
            CurrentSeed = prism.Seed,
            Slots = prism.Slots.Select(x => new PrismSlot { RowName = x.Row, Level = x.Level }).ToList(),
            Feed = prism.Fed.Select(x => new PrismFeed { RowName = x.Row, FedLevel = x.Level }).ToList(),
        };
        if (SolverInputValidator.DeadReason(start, wanted) is { } dead) return Stop("blocked", $"{dead.Reason}");
        Dictionary<string, int> bag = Parts.Value.Where(x => fragments.ContainsKey(x.Id)).ToDictionary(x => x.Row, x => Math.Clamp(fragments[x.Id], 1, 31));
        PrismPlan plan = LexSolver.Plan(start, wanted, bag, budget);
        string state = plan.Outcome == PlanOutcome.Complete ? "complete" : plan.HasPlan ? "partial" : plan.Outcome == PlanOutcome.Incomplete ? "slow" : "none";
        return new PrismPlanned(state, "",
            plan.Steps.Select(x => new PlanStep(x.DisplayLevelAfter, x.Feeds.Select(y => y.RowName).ToList(), x.Offer.Select(y => y.RowName).ToList(), x.Pick, x.ExperienceCost,
                x.Segments.Select(y => new Segment(y.RowName, y.Level)).ToList())).ToList(), plan.TotalExperience, plan.LegendaryRerolls, state == "none" ? Missing() : []);

        static PrismPlanned Stop(string state, string reason) => new(state, reason, [], 0, 0, []);

        // The fewest fragments out of the bag that would help: start with all of them, and leave out each one that is not needed.
        List<string> Missing()
        {
            List<string> need = Parts.Value.Where(x => goal.Contains(x.Row)).SelectMany(x => x.Kind == "fusion" ? x.Parts : [x.Row])
                .Where(x => !bag.ContainsKey(x) && Parts.Value.First(y => y.Row == x).Id != "").Distinct().ToList();
            Stopwatch clock = Stopwatch.StartNew();
            if (need.Count == 0 || !Works(need)) return [];
            foreach (string row in need.ToList()) if (Works(need.Except([row]))) need.Remove(row);
            return need;

            // shortcut: the level of a fragment nobody has yet is a guess (a common one), the real plan is made once it is in the bag
            bool Works(IEnumerable<string> more) => budget - clock.ElapsedMilliseconds is > 0 and var left && LexSolver.Plan(start, wanted, bag.Concat(more.Select(x => KeyValuePair.Create(x, 15))).ToDictionary(), left).HasPlan;
        }
    }
}
