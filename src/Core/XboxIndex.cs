using System.Text;

namespace FlopAndLoot.Core;

/// <summary>
/// Reads the lists the Xbox app keeps of its save files. The save parser has a reader too, but it refuses files that are
/// new or not in the cloud yet, so one new character made the whole save unreadable. Layout after github.com/13xforever/wgs-exporter.
/// </summary>
public static class XboxIndex
{
    /// <summary>The save files that containers.index names, by plain name ("profile", "save_0"). Entries without a file are left out.</summary>
    public static Dictionary<string, string> Files(string index)
    {
        Dictionary<string, string> files = [];
        using BinaryReader r = Open(index);
        r.ReadInt32();
        int count = r.ReadInt32();
        r.ReadInt32();
        Text(r);
        r.ReadInt64();
        r.ReadInt32();
        Text(r);
        r.ReadInt32();
        for (int i = 0; i < count; i++)
        {
            r.ReadInt32();
            Text(r);
            string name = Text(r).ToLowerInvariant();
            Text(r);                                                          // the cloud revision, empty for a new file
            byte version = r.ReadByte();
            r.ReadInt32();                                                    // 1 in the cloud, 2 changed, 5 new
            string folder = Path.Combine(Path.GetDirectoryName(index)!, new Guid(r.ReadBytes(16)).ToString("N").ToUpperInvariant());
            r.ReadInt64();
            r.ReadInt64();
            r.ReadInt32();
            if (Data(Path.Combine(folder, $"container.{version}")) is { } blob && File.Exists(Path.Combine(folder, blob))) files[name] = Path.Combine(folder, blob);
        }
        return files;
    }

    /// <summary>The generated name of the file that holds the save itself.</summary>
    private static string? Data(string container)
    {
        if (!File.Exists(container)) return null;
        using BinaryReader r = Open(container);
        r.ReadInt32();
        for (int count = r.ReadInt32(); count > 0; count--)
        {
            string name = Encoding.Unicode.GetString(r.ReadBytes(128)).TrimEnd('\0');
            r.ReadBytes(16);
            string file = new Guid(r.ReadBytes(16)).ToString("N").ToUpperInvariant();
            if (name == "Data") return file;
        }
        return null;
    }

    private static BinaryReader Open(string path) => new(File.Open(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete));

    private static string Text(BinaryReader r)
    {
        int length = r.ReadInt32();
        if (length is < 0 or > 1000) throw new InvalidDataException("The Xbox save list has an unknown layout.");
        return Encoding.Unicode.GetString(r.ReadBytes(length * 2));
    }
}
