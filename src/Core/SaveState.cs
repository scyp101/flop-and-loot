namespace FlopAndLoot.Core;

/// <summary>
/// What the page needs to know about the saves. Serialized to JSON as is. Unread lists the places, from 0, of characters that
/// are not finished yet, so there is nothing to show for them.
/// </summary>
public record SaveState(DateTime SavedAt, int ActiveCharacter, List<CharacterState> Characters, List<int> Unread);

/// <summary>Has lists what matters for requirements, Progress the count of finished biomes: see <see cref="Requirements"/>.
/// Slot is the place in the game's character list, from 0. Loadouts are the ones saved in the game. Fragments holds the relic fragments
/// in the bag with their level, Fed the ones that went into a prism, Prism the bonuses on the character's prisms,
/// and Passed how often a random item was not in a roll since it last came up. Those five never go into a party file, and neither do Worn, the gear the character wears right now, Prisms, Tree and Facts.
/// Challenges is how far the character is with what unlocks items. It does go into a party file.</summary>
public record CharacterState(string Name, bool Hardcore, List<string> Obtained, Dictionary<string, int> Levels, List<string> Has, Dictionary<string, int> Progress, string ActiveRoll, List<RollState> Rolls, int Slot = 0, List<List<Gear>>? Loadouts = null,
    Dictionary<string, int>? Fragments = null, List<string>? Fed = null, List<Gear>? Prism = null, Dictionary<string, int>? Passed = null, List<Challenge>? Challenges = null, List<Gear>? Worn = null,
    List<PrismInfo>? Prisms = null, Tree? Tree = null, Facts? Facts = null);

/// <summary>The Thaen tree in Ward 13. Stage goes from 0 (planted) to 6 (Celestial Fruit). At is when it last grew, on the clock of the PC. Picked counts the harvests.</summary>
public record Tree(int Stage, bool Fruit, int Picked, DateTime At);

/// <summary>The Blood Moon of one map. Chance is the percentage for the next try. Last is when it last came up, Tried when the game last rolled for it. Null means never.</summary>
public record Moon(double Chance, DateTime? Last, DateTime? Tried);

/// <summary>One piece of a loadout with its level. Name is only set for what is inside the prism before it, where some parts have no id in the item list.</summary>
public record Gear(string Id, int Level, string? Name = null);

/// <summary>A challenge that unlocks items. Have of Goal is done. Left names the steps that are open, for challenges made of different steps, such as one per boss.
/// Shared is true when another character of the same account finished it: the items can then be bought by all of them.</summary>
public record Challenge(string Id, int Have, int Goal, List<string> Left, List<string> Gives, bool Shared);

/// <summary>Something an item asks for that a player lacks: an item, a quest item or a challenge.</summary>
public record Need(string Id, string Text);

/// <summary>
/// One rolled world: the campaign or the adventure of a character. QuestItems are held in this world,
/// Challenges can be finished in it. Both only list what a requirement asks for. BiomesLeft counts unfinished worlds.
/// Places is the map: every area with its neighbors. Party files from before 1.1.0 do not have it.
/// Moon is null when the map cannot have a Blood Moon, and in party files. Hours is the time played on this map, and never in party files.
/// Quests are the quest items the save knows about. Many are handed over by a person, and those only show once they are held.
/// </summary>
public record RollState(string Mode, string Difficulty, string? CurrentPlace, List<Drop> Drops, List<string> QuestItems, List<string> Challenges, int BiomesLeft, List<Place>? Places = null, List<QuestItem>? Quests = null, Moon? Moon = null, double? Hours = null);

/// <summary>A quest item of a map. State is "open" or "done" (taken) with the area it lies in, or "held" without an area.</summary>
public record QuestItem(string Name, string Place, string State);

/// <summary>
/// One area of a map. Story is the main story of its world in this map. Links are the names of the areas next to it.
/// Book (trait book) and Simulacrum are "" when there is none, else "open" or "done".
/// </summary>
public record Place(string Name, string World, string Story, List<string> Links, List<string> Stones, List<Spot> Spots, List<string> Vendors, string Book, string Simulacrum, bool BloodMoon, List<string>? Lit = null);

/// <summary>Something to find in an area. Type is one of <see cref="Kinds"/>.</summary>
public record Spot(string Type, string Name)
{
    public static readonly string[] Kinds = ["injectable", "boss", "miniboss", "overworld POI"];
}

/// <summary>
/// One item that can drop in this roll. State is "open", "blocked" (something it needs is missing)
/// or "done" (already taken, or its choice was used up). Personal items are ones a vendor sells only to the
/// owner of the save, because that account earned them once.
/// </summary>
public record Drop(string Item, string World, string Place, string Source, string State, bool ReadyToCraft, bool Personal);
