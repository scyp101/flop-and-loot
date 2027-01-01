using System.Text.RegularExpressions;

namespace FlopAndLoot.Core;

/// <summary>
/// Keeps a co-op group up to date through a folder that all of them share, such as one of Google Drive. Every player has one file in it,
/// named by a random id, so two players with the same name never write to the same file. Only that own file is ever written, and nothing is deleted.
/// </summary>
public static partial class PartySync
{
    public const int MaxFiles = 200;

    /// <summary>Changed: partners with something new. Seen: every other player in the folder. TooMany: more than fit in a group, so none were
    /// taken and the player has to choose. Problems: files that could not be used, in plain words.</summary>
    public record Result(bool Written, List<string> Changed, List<string> Seen, bool TooMany, List<string> Problems);

    [GeneratedRegex("^[a-z0-9]{6,16}$")]
    private static partial Regex Id();

    public static string FileName(string id) => $"group {id}{PartyFile.Extension}";

    public static Result Run(string folder, string id, PartyFile mine, PartyStore group, IReadOnlyCollection<string> skip)
    {
        if (!Id().IsMatch(id)) throw new ArgumentException("Unknown id.");
        if (!Directory.Exists(folder)) throw new DirectoryNotFoundException("The shared folder is not there right now. Your group keeps the files from before.");

        // Written in place and not through a second file: a cloud drive would sync that one too. A reader that sees half a file tries again later.
        string own = Path.Combine(folder, FileName(id)), text = mine.ToJson();
        bool write = !File.Exists(own) || File.ReadAllText(own) != text;
        if (write) File.WriteAllText(own, text);

        List<PartyFile> found = [];
        List<string> problems = [];
        foreach (FileInfo f in new DirectoryInfo(folder).EnumerateFiles("*" + PartyFile.Extension).OrderBy(x => x.Name).Take(MaxFiles))
        {
            if (f.Name.Equals(FileName(id), StringComparison.OrdinalIgnoreCase)) continue;
            try
            {
                if (f.Length > PartyFile.MaxBytes) throw new InvalidDataException("That file is too big to be a party file.");
                PartyFile other = PartyFile.Parse(File.ReadAllText(f.FullName));
                if (Same(other.Player, mine.Player)) problems.Add($"{f.Name}: it has your own name on it.");
                else found.Add(other);
            }
            catch (Exception e) when (e is InvalidDataException or IOException or UnauthorizedAccessException) { problems.Add($"{f.Name}: {e.Message}"); }
        }

        // One file for each player: the one from the newest save.
        List<PartyFile> newest = found.GroupBy(x => x.Player, StringComparer.OrdinalIgnoreCase).Select(x => x.MaxBy(y => y.SavedAt)!).ToList();
        List<string> seen = newest.Select(x => x.Player).ToList();
        List<PartyFile> wanted = newest.Where(x => !skip.Any(y => Same(x.Player, y))).ToList(), had = group.List();
        if (wanted.Select(x => x.Player).Union(had.Select(x => x.Player), StringComparer.OrdinalIgnoreCase).Count() > PartyStore.MaxPartners)
            return new Result(write, [], seen, true, problems);

        List<string> changed = [];
        foreach (PartyFile f in wanted)
        {
            PartyFile? old = had.Find(x => Same(x.Player, f.Player));
            if (old != null && (old.SavedAt > f.SavedAt || old.ToJson() == f.ToJson())) continue;       // a file loaded by hand can be newer
            group.Add(f.ToJson(), mine.Player);
            changed.Add(f.Player);
        }
        return new Result(write, changed, seen, false, problems);
    }

    private static bool Same(string a, string b) => a.Equals(b, StringComparison.OrdinalIgnoreCase);
}
