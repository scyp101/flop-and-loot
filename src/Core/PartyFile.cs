using System.Text;
using System.Text.Json;
using lib.remnant2.analyzer;

namespace FlopAndLoot.Core;

/// <summary>
/// The file players send each other in co-op: who sent it, what one character has and, if the sender wants, that
/// character's maps. A file with maps lets the others track what they need in the sender's world.
/// It holds no save file, no account id and no folder path. Files come from other people, so Parse trusts nothing.
/// </summary>
public record PartyFile(string Kind, int Format, string Player, DateTime SavedAt, CharacterState Character)
{
    public const string Extension = ".floploot", KindName = "Flop & Loot party file";
    public const int CurrentFormat = 1, MaxBytes = 4_000_000, MaxName = 24;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { MaxDepth = 16 };
    private static readonly HashSet<string> Ids = ItemDb.Db.Select(x => x["Id"]).ToHashSet();

    public static PartyFile Create(string player, SaveState state, int character, bool maps) =>
        new(KindName, CurrentFormat, CleanName(player), state.SavedAt, state.Characters[character] with { Loadouts = null, Fragments = null, Fed = null, Prism = null, Passed = null, Worn = null, Prisms = null, Tree = null, Facts = null, Rolls = maps ? state.Characters[character].Rolls.Select(x => x with { Moon = null, Hours = null }).ToList() : [] });

    public string ToJson() => JsonSerializer.Serialize(this, Json);

    /// <summary>For example "Alex - Gunslinger Ritualist - 778 items - with map - 2026-12-30 14.39.floploot".</summary>
    public string FileName(int items) => $"{Player} - {CleanName(Character.Name.Replace(" / ", " "), 40)} - {items} items - {(Character.Rolls.Count > 0 ? "with map" : "items only")} - {SavedAt:yyyy-MM-dd HH.mm}{Extension}";

    /// <summary>A name that is safe in a file name on every system. Empty when nothing usable is left.</summary>
    public static string CleanName(string? name, int max = MaxName)
    {
        IEnumerable<char> safe = (name ?? "").Normalize(NormalizationForm.FormC)
            .Select(x => char.IsControl(x) || char.IsSurrogate(x) || char.GetUnicodeCategory(x) == System.Globalization.UnicodeCategory.Format || "\\/:*?\"<>|".Contains(x) ? ' ' : x);
        string clean = string.Join(' ', new string(safe.ToArray()).Split(' ', StringSplitOptions.RemoveEmptyEntries));
        return (clean.Length > max ? clean[..max] : clean).Trim(' ', '.');
    }

    public static PartyFile Parse(string text)
    {
        if (text.Length > MaxBytes) throw new InvalidDataException("That file is too big to be a party file.");
        PartyFile? f;
        try { f = JsonSerializer.Deserialize<PartyFile>(text, Json); }
        catch (JsonException) { f = null; }
        if (f?.Kind != KindName) throw new InvalidDataException("That is not a Flop & Loot party file. Nice try, Nightweaver.");
        if (f.Format != CurrentFormat) throw new InvalidDataException("That file comes from another version of Flop & Loot. Both of you need the newest one.");
        CharacterState? c = f.Character;
        string player = CleanName(f.Player);
        if (player == "" || c?.Obtained == null || c.Rolls == null) throw new InvalidDataException("That party file is not complete.");

        return new PartyFile(KindName, CurrentFormat, player, f.SavedAt, new CharacterState(
            Archetypes(c.Name), c.Hardcore,
            Items(c.Obtained),
            (c.Levels ?? []).Where(x => Ids.Contains(x.Key)).ToDictionary(x => x.Key, x => Math.Clamp(x.Value, 0, 10)),
            Asked(c.Has),
            (c.Progress ?? []).Where(x => Requirements.IsKnown(x.Key)).ToDictionary(x => x.Key, x => Math.Clamp(x.Value, 0, 100000)),
            c.ActiveRoll == "Adventure" ? "Adventure" : "Campaign",
            c.Rolls.Where(x => x?.Drops != null && x.Mode is "Campaign" or "Adventure").DistinctBy(x => x.Mode).Select(x => new RollState(
                x.Mode, CleanName(x.Difficulty), x.CurrentPlace == null ? null : Line(x.CurrentPlace),
                x.Drops.Where(d => d?.Item != null && Ids.Contains(d.Item) && d.State is "open" or "blocked" or "done").Take(5000)
                    .Select(d => new Drop(d.Item, Line(d.World), Line(d.Place), Line(d.Source), d.State, d.ReadyToCraft, d.Personal)).ToList(),
                Asked(x.QuestItems), Asked(x.Challenges), Math.Clamp(x.BiomesLeft, 0, 10), Places(x.Places), Quests(x.Quests))).ToList(),
            Math.Clamp(c.Slot, 0, 4), Challenges: Requirements.CheckUnlocks(c.Challenges)));
    }

    /// <summary>"Hunter / Gunslinger". The slash stays, although it is not safe in a player name.</summary>
    private static string Archetypes(string? name) => string.Join(" / ", (name ?? "").Split('/').Select(x => CleanName(x, 20)).Where(x => x != "").Take(2));

    private static List<Place>? Places(IEnumerable<Place>? list) => list?.Where(x => !string.IsNullOrEmpty(x?.Name)).DistinctBy(x => Line(x.Name)).Take(100).Select(x => new Place(
        Line(x.Name), Line(x.World), Line(x.Story), Lines(x.Links), Lines(x.Stones),
        (x.Spots ?? []).Where(y => y != null && Spot.Kinds.Contains(y.Type)).Take(20).Select(y => new Spot(y.Type, Line(y.Name))).ToList(),
        Lines(x.Vendors), Found(x.Book), Found(x.Simulacrum), x.BloodMoon, x.Lit == null ? null : Lines(x.Lit).Intersect(Lines(x.Stones)).ToList())).ToList();
    private static List<QuestItem>? Quests(IEnumerable<QuestItem>? list) => list?.Where(x => !string.IsNullOrEmpty(x?.Name) && x.State is "open" or "done" or "held").Take(200).Select(x => new QuestItem(Line(x.Name), Line(x.Place), x.State)).ToList();
    private static List<string> Lines(IEnumerable<string>? list) => (list ?? []).Where(x => !string.IsNullOrEmpty(x)).Take(20).Select(Line).ToList();
    private static string Found(string? text) => text is "open" or "done" ? text : "";
    private static List<string> Items(IEnumerable<string>? list) => (list ?? []).Where(x => x != null && Ids.Contains(x)).Distinct().ToList();
    private static List<string> Asked(IEnumerable<string>? list) => (list ?? []).Where(x => x != null && Requirements.IsKnown(x)).Distinct().ToList();
    private static string Line(string? text) => text is null ? "" : text.Length > 80 ? text[..80] : text;
}
