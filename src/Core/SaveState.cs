namespace FlopAndLoot.Core;

/// <summary>What the page needs to know about the saves. Serialized to JSON as is.</summary>
public record SaveState(DateTime SavedAt, int ActiveCharacter, List<CharacterState> Characters);

/// <summary>Has lists what matters for requirements, Progress the count of finished biomes: see <see cref="Requirements"/>.</summary>
public record CharacterState(string Name, bool Hardcore, List<string> Obtained, Dictionary<string, int> Levels, List<string> Has, Dictionary<string, int> Progress, string ActiveRoll, List<RollState> Rolls);

/// <summary>
/// One rolled world: the campaign or the adventure of a character. QuestItems are held in this world,
/// Challenges can be finished in it. Both only list what a requirement asks for. BiomesLeft counts unfinished worlds.
/// </summary>
public record RollState(string Mode, string Difficulty, string? CurrentPlace, List<Drop> Drops, List<string> QuestItems, List<string> Challenges, int BiomesLeft);

/// <summary>
/// One item that can drop in this roll. State is "open", "blocked" (something it needs is missing)
/// or "done" (already taken, or its choice was used up). Personal items are ones a vendor sells only to the
/// owner of the save, because that account earned them once.
/// </summary>
public record Drop(string Item, string World, string Place, string Source, string State, bool ReadyToCraft, bool Personal);
