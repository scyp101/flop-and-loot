using System.Security.Cryptography;
using System.Text.Json;

namespace FlopAndLoot.Core;

public record Update(string Version, string Page, string SetupUrl, string SumsUrl, string SetupName);

/// <summary>Finds and downloads a newer release from GitHub. Goes online only when it is called.</summary>
public class Updater(HttpClient http, Version current)
{
    public const string Repo = "scyp101/flop-and-loot";
    public const string Releases = $"https://github.com/{Repo}/releases";

    public async Task<Update?> Check()
    {
        using HttpRequestMessage ask = new(HttpMethod.Get, $"https://api.github.com/repos/{Repo}/releases/latest");
        ask.Headers.UserAgent.ParseAdd("flop-and-loot");
        ask.Headers.Accept.ParseAdd("application/vnd.github+json");
        using HttpResponseMessage answer = await http.SendAsync(ask);
        if (answer.StatusCode == System.Net.HttpStatusCode.NotFound) return null;          // no release yet
        answer.EnsureSuccessStatusCode();
        using JsonDocument json = JsonDocument.Parse(await answer.Content.ReadAsStringAsync());
        string name = json.RootElement.GetProperty("tag_name").GetString()!, tag = name.TrimStart('v');
        if (!Version.TryParse(tag, out Version? latest) || latest <= new Version(current.Major, current.Minor, Math.Max(current.Build, 0))) return null;

        Dictionary<string, string> files = json.RootElement.GetProperty("assets").EnumerateArray()
            .ToDictionary(x => x.GetProperty("name").GetString()!, x => x.GetProperty("browser_download_url").GetString()!);
        string setup = $"flop-and-loot_v{tag}_setup.exe";
        if (!files.TryGetValue(setup, out string? url) || !files.TryGetValue("SHA256SUMS.txt", out string? sums))
            throw new InvalidDataException("That release has no installer.");
        // Compared as a whole: an address that only starts right could still lead elsewhere through "..".
        if (url != $"{Releases}/download/{name}/{setup}" || sums != $"{Releases}/download/{name}/SHA256SUMS.txt")
            throw new InvalidDataException("Unexpected download address.");
        return new Update(tag, $"{Releases}/tag/{name}", url, sums, setup);
    }

    /// <summary>Downloads the installer and returns its path, but only if it matches the checksum of the release.</summary>
    public async Task<string> Download(Update update, string folder, Action<int>? progress = null)
    {
        string? expected = (await http.GetStringAsync(update.SumsUrl)).Split('\n')
            .Select(x => x.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .FirstOrDefault(x => x.Length == 2 && x[1] == update.SetupName)?[0];
        if (expected == null) throw new InvalidDataException("The release has no checksum for its installer.");

        Directory.CreateDirectory(folder);
        string path = Path.Combine(folder, update.SetupName);
        using (HttpResponseMessage answer = await http.GetAsync(update.SetupUrl, HttpCompletionOption.ResponseHeadersRead))
        {
            answer.EnsureSuccessStatusCode();
            long total = answer.Content.Headers.ContentLength ?? 0, done = 0;
            int shown = -1;
            await using Stream read = await answer.Content.ReadAsStreamAsync();
            await using FileStream write = File.Create(path);
            byte[] buffer = new byte[81920];
            for (int n; (n = await read.ReadAsync(buffer)) > 0;)
            {
                await write.WriteAsync(buffer.AsMemory(0, n));
                done += n;
                int percent = total > 0 ? (int)(100 * done / total) : 0;
                if (percent != shown) progress?.Invoke(shown = percent);
            }
        }
        string actual = Convert.ToHexString(SHA256.HashData(await File.ReadAllBytesAsync(path)));
        if (actual.Equals(expected, StringComparison.OrdinalIgnoreCase)) return path;
        File.Delete(path);
        throw new InvalidDataException("The download was damaged or changed. Nothing was installed.");
    }
}
