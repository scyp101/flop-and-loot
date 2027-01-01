namespace FlopAndLoot.Core;

/// <summary>The party files of the current co-op group, at most two besides the player. Kept in the app's own folder.</summary>
public class PartyStore(string folder)
{
    public const int MaxPartners = 2;
    private const string Prefix = "partner ";                                 // Windows keeps names like CON and NUL for itself

    public List<PartyFile> List()
    {
        List<PartyFile> found = [];
        if (Directory.Exists(folder))
            foreach (string path in Directory.GetFiles(folder, "*.json").Order())
                try { found.Add(PartyFile.Parse(File.ReadAllText(path))); }
                catch (Exception e) when (e is InvalidDataException or IOException) { }   // from an older version: the player loads a new one
        return found.Take(MaxPartners).ToList();
    }

    /// <summary>Adds a partner. A newer file from the same player replaces the old one.</summary>
    public PartyFile Add(string text, string me)
    {
        PartyFile file = PartyFile.Parse(text);
        if (Same(file.Player, PartyFile.CleanName(me)))
            throw new InvalidDataException($"That file has your own name on it ({file.Player}). Ask the sender to change their name in Co-op and export again.");
        if (List().Count(x => !Same(x.Player, file.Player)) >= MaxPartners)
            throw new InvalidDataException("You already have two partners. Remove one first.");
        Directory.CreateDirectory(folder);
        FileActions.WriteText(Path.Combine(folder, Prefix + file.Player + ".json"), file.ToJson());   // Windows sees "Ann" and "ann" as one name, so this replaces the old file
        return file;
    }

    public void Remove(string player)
    {
        if (!Directory.Exists(folder)) return;
        foreach (string path in Directory.GetFiles(folder, "*.json"))
            if (Same(Path.GetFileNameWithoutExtension(path), Prefix + player)) File.Delete(path);
    }

    private static bool Same(string a, string b) => a.Equals(b, StringComparison.OrdinalIgnoreCase);
}
