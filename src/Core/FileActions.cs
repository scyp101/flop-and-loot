using System.Text.RegularExpressions;

namespace FlopAndLoot.Core;

/// <summary>
/// The file actions the page may ask for. Reading is open, and so is making an empty folder. Writing files is limited to backup folders the app made itself
/// and, for a restore, to .sav files in a folder that already holds a profile.sav.
/// </summary>
public static partial class FileActions
{
    public record Entry(string Name, bool IsFile, bool IsDirectory);
    public record Info(long Size, double MtimeMs);

    [GeneratedRegex(@"^\d{4}-\d\d-\d\d \d\d\.\d\d - .+")]
    private static partial Regex BackupName();

    /// <summary>Paths may start with "~/". Saved Games and Documents can live elsewhere, so those two are looked up.</summary>
    public static string Full(string path)
    {
        string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        string p = path.Trim().Replace('\\', '/');
        if (p.StartsWith("~/Documents/", StringComparison.OrdinalIgnoreCase))
            return Path.GetFullPath(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), p[12..]));
        if (p.StartsWith("~/Saved Games/", StringComparison.OrdinalIgnoreCase))
            return Path.GetFullPath(Path.Combine(SaveReader.SavedGames() ?? Path.Combine(home, "Saved Games"), p[14..]));
        if (p.StartsWith("~/")) return Path.GetFullPath(Path.Combine(home, p[2..]));
        if (!Path.IsPathFullyQualified(path.Trim())) throw new ArgumentException("Use a full folder path.");
        return Path.GetFullPath(path.Trim());
    }

    public static Entry[] Readdir(string path) =>
        new DirectoryInfo(Existing(path)).GetFileSystemInfos().Select(x => new Entry(x.Name, x is FileInfo, x is DirectoryInfo)).ToArray();

    public static Info Stat(string path)
    {
        FileInfo f = new(Full(path));
        if (!f.Exists) throw new FileNotFoundException("ENOENT: " + path);
        return new Info(f.Length, (f.LastWriteTimeUtc - DateTime.UnixEpoch).TotalMilliseconds);
    }

    public static bool Exists(string path) => Path.Exists(Full(path));

    public static void Mkdir(string path) => Directory.CreateDirectory(Full(path));

    public static void CopyFile(string from, string to)
    {
        string source = Full(from), target = Full(to);
        bool restore = target.EndsWith(".sav", StringComparison.OrdinalIgnoreCase) && File.Exists(Path.Combine(Path.GetDirectoryName(target)!, "profile.sav"));
        if (!restore && !InBackup(target)) throw new UnauthorizedAccessException("Not allowed outside the backup and save folders.");
        // The game may have the save open, so ask for shared access. Keep the time, as a plain copy does.
        Replace(target, part =>
        {
            using (FileStream read = File.Open(source, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (FileStream write = File.Create(part))
            {
                read.CopyTo(write);
                write.Flush(true);
                if (write.Length != read.Length) throw new IOException("The file changed while it was copied. Try again.");
            }
            File.SetLastWriteTimeUtc(part, File.GetLastWriteTimeUtc(source));
        });
    }

    public static void WriteText(string path, string text) => Replace(path, part => File.WriteAllText(part, text));

    /// <summary>Writes a second file first and then puts it in place of the old one. When something fails halfway, the old file is still whole.</summary>
    private static void Replace(string target, Action<string> write)
    {
        string part = target + ".part";
        try { write(part); File.Move(part, target, true); }
        catch { File.Delete(part); throw; }
    }

    public static void Rename(string from, string to)
    {
        if (!IsBackup(from) || !IsBackup(to)) throw new UnauthorizedAccessException("Only backup folders can be renamed.");
        Directory.Move(Full(from), Full(to));
    }

    /// <summary>True when the last part of the path is a folder name this app gives to backups.</summary>
    public static bool IsBackup(string path) => BackupName().IsMatch(Path.GetFileName(Path.TrimEndingDirectorySeparator(Full(path))));

    private static bool InBackup(string path)
    {
        for (string? d = Path.GetDirectoryName(path); d != null; d = Path.GetDirectoryName(d))
            if (BackupName().IsMatch(Path.GetFileName(d))) return true;
        return false;
    }

    /// <summary>The full path of a folder that exists. Anything else, such as a program, is refused.</summary>
    public static string Existing(string path) => Directory.Exists(Full(path)) ? Full(path) : throw new DirectoryNotFoundException("ENOENT: " + path);
}
